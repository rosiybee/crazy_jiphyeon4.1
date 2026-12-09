'use strict';
// 규칙 기반 AI (1인 AI 대전). 일반 플레이어와 동일한 입력 경로를 사용한다.
// 구조물 위치는 매 판단(약 0.15초)마다 최신 격자를 그대로 읽으므로, 밀린 구조물·부서진 소품이 즉시 경로에 반영된다.
const CONFIG = require('../shared/config');
const C = require('./collision');
const { DIRS4 } = require('./balloon');
const { gimmickThreats } = require('./gimmicks');
const Physics = require('./physics');

const DIR_CODE = [1, 2, 3, 4]; // DIRS4 순서: 상 하 좌 우

function blastCells(g, x, y, power) {
  const cells = [[x, y]];
  for (const [dx, dy] of DIRS4) {
    for (let i = 1; i <= power; i++) {
      const cx = x + dx * i, cy = y + dy * i;
      if (!C.inBounds(g, cx, cy) || g.walls[cy][cx]) break;
      const mv = C.movableAt(g, cx, cy);
      if (mv) { cells.push([cx, cy]); break; } // 이동형 구조물은 모두 부서지며 물줄기를 멈춤
      cells.push([cx, cy]);
      if (g.blocks[cy][cx] !== null || g.balloonAt.has(C.key(g, cx, cy))) break;
    }
  }
  return cells;
}

// 각 칸에 물줄기가 도달하기까지 남은 시간(ms). Infinity = 안전
function dangerMap(g, extra) {
  const N = g.W * g.H;
  const d = new Float64Array(N).fill(Infinity);
  const list = [];
  // 기믹 경고 구간(정수기 물줄기·커피 분출) 반영
  const th = gimmickThreats(g);
  for (const b of g.balloonAt.values()) {
    let t = Math.max(0, b.explodeAt - g.now);
    if (th.balloons.has(b.id)) t = Math.min(t, th.balloons.get(b.id));
    list.push({ x: b.x, y: b.y, power: b.power, t });
  }
  if (extra) list.push(extra);
  const at = new Map(list.map(b => [C.key(g, b.x, b.y), b]));
  // 연쇄 폭발 근사: 몇 차례 전파
  for (let pass = 0; pass < 3; pass++) {
    for (const b of list) {
      for (const [x, y] of blastCells(g, b.x, b.y, b.power)) {
        const o = at.get(C.key(g, x, y));
        if (o && o.t > b.t) o.t = b.t;
      }
    }
  }
  for (const b of list) for (const [x, y] of blastCells(g, b.x, b.y, b.power)) {
    const k = C.key(g, x, y);
    if (b.t < d[k]) d[k] = b.t;
  }
  for (const k of g.flames.keys()) d[k] = 0;
  for (const [k, t] of th.cells) if (t < d[k]) d[k] = t;
  return d;
}

function bfs(g, sx, sy, passable) {
  const N = g.W * g.H;
  const prev = new Int32Array(N).fill(-2);
  const dist = new Int32Array(N).fill(-1);
  const start = C.key(g, sx, sy);
  const q = [start];
  prev[start] = -1; dist[start] = 0;
  for (let qi = 0; qi < q.length; qi++) {
    const k = q[qi];
    const x = k % g.W, y = (k / g.W) | 0;
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy;
      if (!C.inBounds(g, nx, ny)) continue;
      const nk = C.key(g, nx, ny);
      if (prev[nk] !== -2) continue;
      if (!passable(nx, ny, nk, dist[k] + 1)) continue;
      prev[nk] = k; dist[nk] = dist[k] + 1;
      q.push(nk);
    }
  }
  return { prev, dist, order: q };
}

function pathTo(prev, start, goal) {
  const path = [];
  let k = goal;
  while (k !== start && k >= 0) { path.push(k); k = prev[k]; }
  return path.reverse();
}

class Bot {
  constructor(id, lv) {
    this.id = id;
    this.lv = Object.assign({}, CONFIG.BOT, lv || {}); // 난이도 값 (테스트에서 다른 값으로 비교 가능)
    this.nextThink = 0;
    this.path = [];
    this.wait = 0;
    this.alertAt = 0; // 위험을 알아채는 시각 (그 전까지는 하던 대로 움직임)
  }

  update(g) {
    const p = g.byId.get(this.id);
    if (!p || p.state === 'dead' || g.phase !== 'playing') { if (p) p.dir = 0; return; }
    if (g.humansOutAt && !this.wrapped) { this.wrapped = true; Object.assign(this.lv, CONFIG.BOT_WRAPUP); } // 사람이 모두 탈락: 마무리 모드
    if (g.now >= this.nextThink) {
      this.nextThink = g.now + this.lv.thinkMs + Math.floor(g.rng() * this.lv.thinkJitterMs);
      this.think(g, p);
    }
    this.follow(g, p);
  }

  follow(g, p) {
    while (this.path.length) {
      const k = this.path[0];
      const tx = k % g.W, ty = (k / g.W) | 0;
      const dx = tx - p.x, dy = ty - p.y;
      if (Math.abs(dx) < 0.06 && Math.abs(dy) < 0.06) { this.path.shift(); continue; }
      if (Math.abs(dx) >= 0.06 && Math.abs(dy) < 0.5) { p.dir = dx > 0 ? 4 : 3; return; }
      p.dir = dy > 0 ? 2 : 1;
      return;
    }
    p.dir = 0;
  }

  isEnemy(g, p, q) { return q !== p && q.state !== 'dead' && !g.isAlly(p, q); }

  think(g, p) {
    const cx = Math.round(p.x), cy = Math.round(p.y);
    const start = C.key(g, cx, cy);
    const danger = dangerMap(g);
    const speed = Math.max(0.5, g.speedOf(p));
    const msPerCell = 1000 / speed;

    const flat = Physics.isFlat(g, p);
    if (p.state === 'trapped') {
      // 압정(Shift)으로만 자가 탈출 가능
      if (p.needles > 0) g.queueAction(p.id, { type: 'use' });
      this.path = [];
      return;
    }
    if (p.rideOn) { // 머리 위에 올라타 있는 동안: 아무 조작도 할 수 없음 (자발적 하차 없음)
      this.path = []; return;
    }
    if (p.air || g.now < p.stunUntil) { this.path = []; return; } // 던져지는 중·기절 중
    if (!flat) {
      // 1 냅다 던지기: 업고 있으면 머리 위 상대를 던지고, 아니면 가까운 상대를 가끔 던짐 (아군은 던지지 않음)
      if (p.coupons.coupon_throw > 0) {
        if (p.carrying) { if (g.rng() < 0.2 * this.lv.skill) g.queueAction(p.id, { type: 'skill', slot: 1 }); }
        else {
          const t = Physics.findThrowTarget(g, p);
          if (t && this.isEnemy(g, p, t) && g.rng() < 0.35 * this.lv.skill) g.queueAction(p.id, { type: 'skill', slot: 1 });
        }
      }
      // 3 노릇노릇: 가까운 상대를 구움
      if (p.coupons.coupon_roast > 0) {
        const t = Physics.findRoastTarget(g, p);
        if (t && this.isEnemy(g, p, t) && g.rng() < 0.3 * this.lv.skill) g.queueAction(p.id, { type: 'skill', slot: 3 });
      }
      // 2 어부바: 가끔 상대에게 올라탐
      if (p.coupons.coupon_piggy > 0 && !p.carrying) {
        const t = Physics.findPiggyTarget(g, p);
        if (t && this.isEnemy(g, p, t) && g.rng() < 0.15 * this.lv.skill) g.queueAction(p.id, { type: 'skill', slot: 2 });
      }
    }

    const margin = g.rng() < this.lv.riskyDodge ? 40 : this.lv.dodgeMarginMs; // 가끔 아슬아슬하게 지나가다 맞음
    const walk = (x, y, k, steps) => {
      if (C.isSolid(g, x, y)) return false;
      if (g.balloonAt.has(k) && k !== start) return false;
      const t = danger[k];
      if (t < 0) return false;
      if (t !== Infinity && t < steps * msPerCell + margin) return false;
      return true;
    };

    // 1) 위험하면 가장 가까운 안전한 칸으로 회피 (단, 위험을 알아채기까지 약간의 반응 시간)
    if (danger[start] === Infinity) this.alertAt = 0;
    else if (!this.alertAt) { const [a, b] = this.lv.reactMs; this.alertAt = (this.lv.freeze && g.rng() < this.lv.freeze) ? Infinity : g.now + a + g.rng() * (b - a); } // freeze: 마무리 모드에서 아예 못 알아채고 맞음
    if (danger[start] !== Infinity && g.now < this.alertAt) return; // 아직 못 알아챔: 하던 대로 계속
    if (danger[start] !== Infinity) {
      const r = bfs(g, cx, cy, walk);
      let best = -1;
      for (const k of r.order) if (danger[k] === Infinity) { best = k; break; }
      this.path = best >= 0 ? pathTo(r.prev, start, best) : [];
      // 피할 곳이 없고 곧 물줄기가 오면 납작해지기(4)로 버팀
      if (best < 0 && !flat && p.coupons.coupon_flat > 0 && danger[start] < 900) g.queueAction(p.id, { type: 'skill', slot: 4 });
      return;
    }

    const safeWalk = (x, y, k) => !C.isSolid(g, x, y) && !(g.balloonAt.has(k) && k !== start) && danger[k] === Infinity;
    const r = bfs(g, cx, cy, safeWalk);

    // 2) 팀전: 갇힌 아군에게 닿아 구조 (가까우면 다른 일보다 우선)
    for (const q of g.players) {
      if (q === p || q.state !== 'trapped' || !g.isAlly(p, q)) continue;
      const k = C.key(g, Math.round(q.x), Math.round(q.y));
      if (r.dist[k] >= 0 && r.dist[k] <= 10) { this.path = pathTo(r.prev, start, k); return; }
    }

    // 2-1) 물풍선 설치 판단 (납작해진 동안은 설치 불가)
    let active = 0;
    for (const b of g.balloonAt.values()) if (b.owner === p.id) active++;
    if (!flat && active < p.maxBalloons && !g.balloonAt.has(start)) {
      const blast = blastCells(g, cx, cy, p.power);
      const hitsBlock = blast.some(([x, y]) => g.blocks[y][x] !== null || (C.movableAt(g, x, y) && C.movableAt(g, x, y).breakable));
      const hitsEnemy = g.players.some(q => this.isEnemy(g, p, q) && blast.some(([x, y]) => Math.abs(q.x - x) < 0.6 && Math.abs(q.y - y) < 0.6))
        || (this.lv.placeNear && g.rng() < this.lv.placeNear && g.players.some(q => this.isEnemy(g, p, q) && Math.abs(q.x - cx) + Math.abs(q.y - cy) <= 3)); // 마무리 모드: 상대가 가까우면 일단 놓음
      if ((hitsBlock && g.rng() < this.lv.placeBlock) || (hitsEnemy && g.rng() < this.lv.placeEnemy)) {
        const d2 = dangerMap(g, { x: cx, y: cy, power: p.power, t: CONFIG.FUSE_MS });
        const walk2 = (x, y, k, steps) => {
          if (C.isSolid(g, x, y) || g.balloonAt.has(k) || d2[k] < 0) return false;
          const t = d2[k];
          return t === Infinity || t > steps * msPerCell + 400;
        };
        const r2 = bfs(g, cx, cy, walk2);
        let esc = -1;
        for (const k of r2.order) if (d2[k] === Infinity) { esc = k; break; }
        const careless = g.rng() < this.lv.badPlace; // 가끔 피할 곳을 제대로 안 보고 놓음
        if (careless || (esc >= 0 && r2.dist[esc] * msPerCell < CONFIG.FUSE_MS - 700)) {
          g.queueAction(p.id, { type: 'place' });
          this.path = esc >= 0 ? pathTo(r2.prev, start, esc) : [];
          return;
        }
      }
    }

    // 3) 가까운 아이템
    let goal = -1;
    for (const k of r.order) {
      if (r.dist[k] > this.lv.itemRange) break;
      if (g.items.has(k)) { goal = k; break; }
    }
    // 4) 장애물 옆 또는 상대방 근처로 이동
    if (goal < 0) {
      const enemies = g.players.filter(q => this.isEnemy(g, p, q));
      let bestScore = -Infinity;
      for (const k of r.order) {
        if (k === start) continue;
        const x = k % g.W, y = (k / g.W) | 0;
        let s = -r.dist[k] * 0.6;
        for (const [dx, dy] of DIRS4) {
          const nx = x + dx, ny = y + dy;
          if (C.inBounds(g, nx, ny) && (g.blocks[ny][nx] !== null || (C.movableAt(g, nx, ny) && C.movableAt(g, nx, ny).breakable))) s += 2;
        }
        for (const q of enemies) {
          const md = Math.abs(q.x - x) + Math.abs(q.y - y);
          s += Math.max(0, 6 - md) * (q.state === 'trapped' ? this.lv.chaseTrapped : this.lv.chase);
          if (this.lv.seek) s -= md * this.lv.seek / enemies.length; // 마무리 모드: 멀리 있어도 상대 쪽으로
        }
        s += g.rng() * 1.2;
        if (s > bestScore) { bestScore = s; goal = k; }
      }
    }
    this.path = goal >= 0 ? pathTo(r.prev, start, goal).slice(0, 6) : [];
    // 갈 곳이 마땅치 않으면 인접한 이동형 구조물을 유효한 공간으로 밀어 길을 만든다
    if (this.path.length <= 1 && g.rng() < 0.5) {
      for (const [dx, dy] of DIRS4) {
        const mx = cx + dx, my = cy + dy;
        if (C.movableAt(g, mx, my) && g.canPushTo(mx + dx, my + dy) && danger[C.key(g, mx, my)] === Infinity) { this.path = [C.key(g, mx, my)]; break; }
      }
    }
  }
}

module.exports = { Bot, dangerMap, blastCells };
