'use strict';
/*
 * 맵별 후반 기믹 (종료 90초 전부터, 서버 판정). 같은 종류 장치 2대가 번갈아 발동
 * 각 기믹은 독립 타이머로 작동하고(같은 맵의 두 기믹이 동시에 활성일 수 있음), 시작 시각은 최소 GIMMICK_MIN_GAP_MS 간격.
 * 경고선·경고 문구·카운트다운은 없다. 장치가 흔들리는 예고(windup) 동안의 장치 연출만으로 발동을 알린다.
 *
 *  사무실  copier    복합기 오작동   반경 안 물풍선 즉시 폭발(일반 연쇄 규칙). 종이는 연출만(피해·충돌 없음)
 *          dispenser 정수기 폭발     8방향 물줄기(일반 물줄기 규칙: 구조물에 막히고 첫 파괴 가능 구조물을 부숨) + 반경 안 물풍선 폭발
 *  마트    fridge    냉장고 고장     반경 안(고정 가구 뒤는 안전) 마시멜로 동결 2초: 이동·설치·아이템·쿠폰 불가, 물풍선에는 맞음
 *          soda      탄산음료 폭발   십자 방향 물줄기 (일반 물줄기 규칙)
 *  카페    mixer     폭주 반죽기     반경 안 마시멜로를 끌어당겨 1초 회전 → 바깥으로 약 3칸 튕겨 남 → 착지 후 2초 기절
 *          oven      오븐 과열       전방 열기: 닿은 마시멜로 굽기 1단계 상승(최대 3), 5초 감속
 *  크리스마스 snowball 거대 눈덩이   지름 3칸, 맵 가장자리에서 등장해 초당 5칸. 파괴 가능 구조물 파괴, 마시멜로를 밀고 2초 기절
 *                                     (탈것 탑승 중이면 탈것만 파괴, 우산 방어 불가, 납작해지기는 통과), 고정 가구·경계에 부딪히면 부서짐
 * 기믹은 직접 감금·탈락시키지 않는다(물줄기는 기존 피격 판정을 그대로 사용).
 */
const CONFIG = require('../shared/config');
const C = require('./collision');
const { DIRS4 } = require('./balloon');
const Physics = require('./physics');


function createGimmick(g) {
  const list = (CONFIG.GIMMICKS[g.mapId] || []).map(cfg => ({
    cfg, id: cfg.id, phase: 'off', nextAt: 0, windEnd: 0, fires: 0, lastStart: -1e9, turn: 0,
    devices: cfg.device ? g.map.furniture.filter(f => f.device === cfg.device) : [],
    device: null
  }));
  for (const it of list) it.device = it.devices[0] || null;
  return { type: list.length ? g.mapId : null, list, phase: 'off', roller: null, fires: 0 };
}
function startGimmick(g) { g.gimmick.phase = g.gimmick.type ? 'off' : 'none'; }
function stopGimmick(g) {
  const gm = g.gimmick;
  if (!gm.type) return;
  gm.phase = 'done'; gm.roller = null;
  for (const it of gm.list) it.phase = 'done';
}

const center = f => [f.x + (f.w - 1) / 2, f.y + (f.h - 1) / 2];
const alive = g => g.players.filter(p => p.state !== 'dead');

// 다음 발동 예약: 범위 안 무작위 시각 중 같은 맵 다른 기믹과 시작 간격이 GIMMICK_MIN_GAP_MS 이상인 시각을 고름
// (범위 안에서 찾지 못하면 겹치는 기믹 바로 뒤로 미룸)
function clashOf(g, it, t) { return g.gimmick.list.find(o => o !== it && o.phase !== 'done' && Math.abs(o.nextAt - t) < CONFIG.GIMMICK_MIN_GAP_MS); }
function schedule(g, it, base, range) {
  let t = base;
  if (range) {
    for (let k = 0; k < 10; k++) { const c = base + range[0] + g.rng() * (range[1] - range[0]); if (!clashOf(g, it, c)) { it.nextAt = c; return; } }
    t = base + range[0] + g.rng() * (range[1] - range[0]);
  }
  for (let guard = 0; guard < 4; guard++) { const c = clashOf(g, it, t); if (!c) break; t = c.nextAt + CONFIG.GIMMICK_MIN_GAP_MS; }
  it.nextAt = t;
}

// 고정 가구(파괴 불가)만 시야를 막는 직선 확인 (냉기·흡입·열기용)
function losWalls(g, ax, ay, bx, by, dev) { // dev: 장치 자신의 칸은 가리지 않음 (2x2 장치)
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
  for (let i = 1; i < n; i++) {
    const x = Math.round(ax + (bx - ax) * i / n), y = Math.round(ay + (by - ay) * i / n);
    if ((x === Math.round(ax) && y === Math.round(ay)) || (x === Math.round(bx) && y === Math.round(by))) continue;
    if (dev && x >= dev.x && x < dev.x + dev.w && y >= dev.y && y < dev.y + dev.h) continue;
    if (C.isWall(g, x, y)) return false;
  }
  return true;
}
// 장치 영역(가로세로 여러 칸일 수 있음)에서 대상까지의 거리
function distToDevice(f, x, y) {
  const dx = Math.max(f.x - x, 0, x - (f.x + f.w - 1)), dy = Math.max(f.y - y, 0, y - (f.y + f.h - 1));
  return Math.hypot(dx, dy);
}

// 반경 안 모든 물풍선 즉시 폭발 (벽과 무관, 일반 연쇄 폭발 처리로 넘김)
function detonateRadius(g, f, r) {
  const ids = [];
  for (const b of g.balloonAt.values()) if (distToDevice(f, b.x, b.y) <= r + 1e-9) { b.explodeAt = Math.min(b.explodeAt, g.now); ids.push(b.id); }
  return ids;
}

// 구조물 파괴 (일반 물줄기와 같은 처리: 이벤트 + 배정 아이템 등장)
function breakAt(g, x, y, by) {
  const k = C.key(g, x, y);
  if (g.blocks[y][x] !== null) {
    const type = g.blocks[y][x];
    g.blocks[y][x] = null;
    g.emit({ e: 'block', x, y, type, by });
    g.structureBroken(x, y, g.blockItems.get(k)); g.blockItems.delete(k);
    return true;
  }
  const m = C.movableAt(g, x, y);
  if (m) {
    g.movables.delete(k);
    g.emit({ e: 'mbreak', id: m.id, x, y, type: m.type, by });
    g.structureBroken(x, y, m.items);
    return true;
  }
  return false;
}
// 물줄기 광선: 일반 물풍선 규칙 (고정 가구·경계에서 정지, 파괴 가능 구조물은 부수고 그 칸에서 정지, 물풍선은 즉시 폭발)
// limit(dx,dy,i): 해당 거리까지 뻗을지 (원형 반경 제한용)
function rayFlames(g, ox, oy, dirs, len, by, limit) {
  const cells = [];
  for (const [dx, dy] of dirs) {
    for (let i = 1; i <= len; i++) {
      if (limit && !limit(dx, dy, i)) break;
      const x = ox + dx * i, y = oy + dy * i;
      if (C.isWall(g, x, y)) break;
      if (breakAt(g, x, y, by)) { cells.push([x, y]); break; }
      cells.push([x, y]);
      const b = g.balloonAt.get(C.key(g, x, y));
      if (b) { b.explodeAt = Math.min(b.explodeAt, g.now); break; }
    }
  }
  const until = g.now + CONFIG.FLAME_MS;
  for (const [x, y] of cells) {
    const k = C.key(g, x, y), f = g.flames.get(k);
    if (!f || f.until < until) g.flames.set(k, { until, owner: null, gim: true });
    else f.gim = true;
  }
  return cells;
}
// 원형 물 (정수기): 반경 안 각 칸까지 직선으로 퍼짐. 고정 구조물에 막히고, 파괴 가능 구조물은 부수고 그 너머로는 가지 않음
function discFlames(g, f, r, by) {
  const [ox, oy] = deviceOrigin(f), cells = [], broken = new Set();
  const targets = [];
  for (let y = Math.floor(oy - r); y <= oy + r; y++) for (let x = Math.floor(ox - r); x <= ox + r; x++) {
    if (!C.inBounds(g, x, y) || (x === ox && y === oy)) continue;
    if (distToDevice(f, x, y) > r + 1e-9 || insideDevice(f, x, y)) continue;
    targets.push([x, y, Math.hypot(x - ox, y - oy)]);
  }
  targets.sort((a, b) => a[2] - b[2]); // 가까운 칸부터: 앞 칸이 부서진 구조물이면 뒤 칸은 막힘
  const solidNow = new Set();
  for (const [x, y] of targets) {
    // 장치 테두리에서 대상 칸까지의 직선 경로 확인
    const n = Math.ceil(Math.hypot(x - ox, y - oy) * 3);
    let ok = true;
    for (let i = 1; i < n; i++) {
      const tx = Math.round(ox + (x - ox) * i / n), ty = Math.round(oy + (y - oy) * i / n);
      if ((tx === x && ty === y) || insideDevice(f, tx, ty)) continue;
      if (C.isWall(g, tx, ty) || solidNow.has(tx + ',' + ty)) { ok = false; break; }
    }
    if (!ok || C.isWall(g, x, y)) continue;
    if (C.isSolid(g, x, y) && !g.balloonAt.has(C.key(g, x, y))) { solidNow.add(x + ',' + y); breakAt(g, x, y, by); broken.add(x + ',' + y); }
    cells.push([x, y]);
  }
  const until = g.now + CONFIG.FLAME_MS;
  for (const [x, y] of cells) {
    const k = C.key(g, x, y), fl = g.flames.get(k);
    if (!fl || fl.until < until) g.flames.set(k, { until, owner: null, gim: true }); else fl.gim = true;
  }
  return cells;
}
function insideDevice(f, x, y) { return x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h; }
// 장치 정면 방향 (맵 안쪽, 가까운 축)
function deviceFacing(g, f) {
  if (f.face) return f.face;
  const [cx, cy] = center(f), mx = (g.W - 1) / 2, my = (g.H - 1) / 2;
  const dx = mx - cx, dy = my - cy;
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
}
// 장치의 바깥 테두리에서 광선을 쏘는 시작점 (1칸 장치는 장치 칸 자체)
function deviceOrigin(f) { return [Math.round(center(f)[0]), Math.round(center(f)[1])]; }
// 장치의 한쪽 면(d 방향)에 붙은 장치 칸들: 여기서 바깥으로 광선을 쏜다 (2x2 장치면 2줄)
function edgeStarts(f, d) {
  const out = [];
  if (d[0]) { const x = d[0] > 0 ? f.x + f.w - 1 : f.x; for (let y = f.y; y < f.y + f.h; y++) out.push([x, y]); }
  else { const y = d[1] > 0 ? f.y + f.h - 1 : f.y; for (let x = f.x; x < f.x + f.w; x++) out.push([x, y]); }
  return out;
}

// 기믹 대상이 될 수 있는 마시멜로 (공중·머리 위·감금 제외). 납작해지기는 기믹을 막지 못함
function affectable(g, p) { return p.state === 'alive' && !p.air && !p.rideOn; }

// ---------- 발동 ----------
function fire(g, it) {
  const cfg = it.cfg, f = it.device;
  const ev = { e: 'gimmick', phase: 'fire', type: g.mapId, id: it.id };
  if (it.id === 'copier') {
    ev.n = detonateRadius(g, f, cfg.radius).length;
  } else if (it.id === 'dispenser') {
    detonateRadius(g, f, cfg.radius);
    ev.cells = discFlames(g, f, cfg.radius, 'gimmick');
  } else if (it.id === 'soda') {
    ev.cells = [];
    for (const d of DIRS4) for (const [sx, sy] of edgeStarts(f, d)) ev.cells.push(...rayFlames(g, sx, sy, [d], cfg.range, 'gimmick'));
  } else if (it.id === 'fridge') {
    const hit = [];
    for (const p of g.players) {
      if (!affectable(g, p)) continue;
      if (distToDevice(f, p.x, p.y) > cfg.radius + 1e-9) continue;
      const [cx, cy] = center(f);
      if (!losWalls(g, cx, cy, p.x, p.y, f)) continue;
      if (Physics.isFrozen(g, p) || g.now < (p.freezeImmuneUntil || 0)) continue; // 동결 중첩 방지 (지속시간 합산 없음)
      Physics.cancelFlat(g, p);
      if (p.carrying) { const r = g.byId.get(p.carrying); if (r) Physics.endPiggy(g, r, 'fall', 0); }
      p.frozenUntil = g.now + cfg.freezeMs; p.freezeImmuneUntil = p.frozenUntil + cfg.immuneMs;
      p.dir = 0; p.kbx = p.kby = 0; p.pushKey = null;
      hit.push(p.id);
      g.emit({ e: 'freeze', pid: p.id, ms: cfg.freezeMs });
    }
    ev.hit = hit;
  } else if (it.id === 'mixer') {
    const [cx, cy] = center(f), hit = [];
    const used = new Set();
    for (const p of g.players) {
      if (!affectable(g, p) || p.state === 'trapped' || Physics.isFlat(g, p)) continue; // 납작해지기는 반죽기에 끌려가지 않음
      if (distToDevice(f, p.x, p.y) > cfg.radius + 1e-9 || !losWalls(g, cx, cy, p.x, p.y, f)) continue;
      if (Physics.isStunned(g, p) || g.now < (p.gStunImmuneUntil || 0)) continue;
      if (p.carrying) { const r = g.byId.get(p.carrying); if (r) Physics.endPiggy(g, r, 'fall', 0); } // 위 마시멜로는 불이익 없이 떨어짐
      // 튕겨 나갈 방향: 반죽기 → 마시멜로 (가까운 축)
      let dx = p.x - cx, dy = p.y - cy;
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dx = 1;
      const d = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
      // 반죽기 바로 옆 빈 칸으로 끌려옴 (막히면 제자리에서 회전)
      // 장치 바깥 테두리에 붙은 칸 (2x2 장치도 장치 안으로 들어가지 않게)
      const clampv = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const sx = d[0] ? (d[0] > 0 ? f.x + f.w : f.x - 1) : clampv(Math.round(p.x), f.x, f.x + f.w - 1);
      const sy = d[1] ? (d[1] > 0 ? f.y + f.h : f.y - 1) : clampv(Math.round(p.y), f.y, f.y + f.h - 1);
      const k = sx + ',' + sy;
      if (!used.has(k) && !C.isSolid(g, sx, sy)) { p.x = sx; p.y = sy; used.add(k); }
      p.air = { by: null, mixer: true, phase: 'grab', t0: g.now, grabMs: cfg.spinMs, dx: d[0], dy: d[1], scale: 1, prog: 0, mStart: 0, dist: cfg.dist, stunMs: cfg.stunMs };
      p.dir = 0; p.kbx = p.kby = 0; p.pushKey = null;
      p.gStunImmuneUntil = g.now + cfg.spinMs + 4000;
      hit.push(p.id);
      g.emit({ e: 'grab', pid: p.id, by: 'mixer', x: p.x, y: p.y, ms: cfg.spinMs });
    }
    ev.hit = hit;
  } else if (it.id === 'oven') {
    // 오븐 문이 맵 안쪽을 향함: 전방 range칸 × 너비 width칸 (각 줄은 고정 구조물에서 멈춤)
    const d = deviceFacing(g, f), cells = [];
    // 오븐 앞면 칸마다 한 줄씩 (2x2 오븐이면 너비 2). 1칸 장치면 width 설정만큼 가운데 정렬
    let starts = edgeStarts(f, d);
    if (starts.length === 1 && (cfg.width || 1) > 1) {
      const [ox, oy] = starts[0], half = Math.floor(cfg.width / 2); starts = [];
      for (let o = -half; o <= half; o++) starts.push([ox + (d[1] ? o : 0), oy + (d[0] ? o : 0)]);
    }
    for (const [lx, ly] of starts) {
      for (let i = 1; i <= cfg.range; i++) {
        const x = lx + d[0] * i, y = ly + d[1] * i;
        if (C.isWall(g, x, y)) break; // 열기는 파괴 가능 구조물은 지나가고 고정 구조물에서 멈춤
        cells.push([x, y]);
      }
    }
    const set = new Set(cells.map(c => c[0] + ',' + c[1]));
    const RS = CONFIG.ROAST, hit = [];
    for (const p of g.players) {
      if (p.state === 'dead' || p.air || p.rideOn) continue;
      if (!set.has(Math.round(p.x) + ',' + Math.round(p.y))) continue;
      p.roast = Math.min(RS.MAX_LEVEL, p.roast + 1); // 한 번의 분출당 1단계, 최대 3단계
      p.slowUntil = g.now + RS.SLOW_MS; // 납작해진 상태는 유지하고 굽기만 적용
      hit.push(p.id);
      g.emit({ e: 'roast', pid: p.id, by: 'oven', lv: p.roast, ms: RS.SLOW_MS });
    }
    ev.cells = cells; ev.dir = d; ev.hit = hit;
  }
  if (f) ev.at = [f.x, f.y, f.w, f.h];
  g.emit(ev);
}

// ---------- 거대 눈덩이 ----------
function spawnSnowball(g, cfg) {
  const half = (cfg.size - 1) / 2, opts = [];
  const ps = alive(g);
  for (const kind of ['row', 'col']) {
    const len = kind === 'row' ? g.H : g.W;
    for (let c = half; c < len - half; c++) for (const fwd of [true, false]) {
      // 등장 가장자리 3칸 안(띠 범위)에 마시멜로가 있으면 그 자리에서는 생성하지 않음
      const near = ps.some(p => {
        const along = kind === 'row' ? p.x : p.y, perp = kind === 'row' ? p.y : p.x;
        const edge = fwd ? along < 3 : along > (kind === 'row' ? g.W : g.H) - 4;
        return edge && Math.abs(perp - c) <= half + 1;
      });
      if (near) continue;
      // 띠 안에 있는 마시멜로 수 + 고정 가구 없이 길게 갈 수 있는 거리
      let run = 0;
      const L = kind === 'row' ? g.W : g.H;
      for (let i = 0; i < L; i++) {
        const a = fwd ? i : L - 1 - i;
        let wall = false;
        for (let o = -half; o <= half; o++) { const x = kind === 'row' ? a : c + o, y = kind === 'row' ? c + o : a; if (C.isWall(g, x, y)) wall = true; }
        if (wall) break; run++;
      }
      if (run < 4) continue;
      const inBand = ps.filter(p => Math.abs((kind === 'row' ? p.y : p.x) - c) <= half + 0.5).length;
      opts.push({ kind, c, fwd, score: inBand * 3 + run * 0.2 + g.rng() * 2 });
    }
  }
  if (!opts.length) return null;
  opts.sort((a, b) => b.score - a.score);
  const o = opts[0];
  const L = o.kind === 'row' ? g.W : g.H;
  const d = o.kind === 'row' ? [o.fwd ? 1 : -1, 0] : [0, o.fwd ? 1 : -1];
  const front = o.fwd ? -1 : L; // 맵 바로 바깥에서 굴러 들어옴
  return { kind: o.kind, c: o.c, d, front, half, nextStep: g.now, cfg, hit: new Set() };
}
// 눈덩이의 앞쪽 칸(지름만큼) 목록
function frontCells(g, r, front) {
  const out = [];
  for (let o = -r.half; o <= r.half; o++) out.push(r.kind === 'row' ? [front, r.c + o] : [r.c + o, front]);
  return out;
}
function rollerHitPlayers(g, r) {
  const cfg = r.cfg;
  const cx = r.kind === 'row' ? r.front - r.d[0] * r.half : r.c, cy = r.kind === 'row' ? r.c : r.front - r.d[1] * r.half;
  for (const p of g.players) {
    if (p.state !== 'alive' || p.air || p.rideOn) continue;
    if (Physics.isFlat(g, p)) continue; // 납작해지기: 눈덩이가 그대로 지나감 (밀림·반동·기절 없음)
    const along = (p.x - cx) * r.d[0] + (p.y - cy) * r.d[1];
    const perp = Math.abs((p.x - cx) * r.d[1] - (p.y - cy) * r.d[0]);
    if (perp > r.half + 0.6 || along < -r.half - 0.2 || along > r.half + 0.8) continue;
    p.kbx = r.d[0] * cfg.push; p.kby = r.d[1] * cfg.push; p.ctrlLockUntil = g.now + 200;
    if (p.carrying) { const top = g.byId.get(p.carrying); if (top) Physics.endPiggy(g, top, 'fall', 0); }
    if (r.hit.has(p.id)) continue; // 같은 눈덩이에는 한 번만 영향 (이후 접촉은 밀기만)
    r.hit.add(p.id);
    if (g.now < (p.gStunImmuneUntil || 0) || Physics.isStunned(g, p)) continue; // 기절 중첩 방지 (밀기만)
    if (p.ride) { // 탈것 파괴 + 강제 하차 + 기절 (별도 하차 무적 없음, 우산 미소모)
      p.ride = false;
      g.emit({ e: 'rideBreak', pid: p.id, x: p.x, y: p.y, by: 'snowball' });
    }
    p.stunUntil = g.now + cfg.stunMs; p.gStunImmuneUntil = p.stunUntil + cfg.immuneMs;
    g.emit({ e: 'stun', pid: p.id, x: p.x, y: p.y, ms: cfg.stunMs, by: 'snowball' });
  }
}
function updateRoller(g, it) {
  const r = g.gimmick.roller, stepMs = 1000 / r.cfg.cellsPerSec;
  while (g.now >= r.nextStep) {
    r.nextStep += stepMs;
    const nf = r.front + (r.kind === 'row' ? r.d[0] : r.d[1]);
    const cells = frontCells(g, r, nf);
    if (cells.some(([x, y]) => C.isWall(g, x, y))) { // 고정 가구·경계에 부딪혀 부서짐
      const cx = r.kind === 'row' ? r.front - r.d[0] * r.half : r.c, cy = r.kind === 'row' ? r.c : r.front - r.d[1] * r.half;
      g.emit({ e: 'gimmick', phase: 'end', type: 'xmas', id: 'snowball', x: cx, y: cy });
      g.gimmick.roller = null; it.phase = 'idle';
      return;
    }
    for (const [x, y] of cells) {
      breakAt(g, x, y, 'snowball');
      const b = g.balloonAt.get(C.key(g, x, y));
      if (b) b.explodeAt = Math.min(b.explodeAt, g.now); // 길 위의 물풍선은 눈덩이에 터짐
    }
    r.front = nf;
  }
  rollerHitPlayers(g, r);
}

function updateGimmick(g) {
  const gm = g.gimmick;
  if (!gm.type || g.phase !== 'playing' || gm.phase === 'done') return;
  const now = g.now;
  if (gm.phase === 'off') {
    if (g.timeLeft() > CONFIG.GIMMICK_START_MS) return;
    gm.phase = 'on';
    const F = CONFIG.GIMMICK_FIRST_MS;
    gm.list.forEach((it, i) => { it.phase = 'idle'; schedule(g, it, now + F[0] + g.rng() * (F[1] - F[0]) + i * CONFIG.GIMMICK_MIN_GAP_MS); });
  }
  for (const it of gm.list) {
    // 눈덩이처럼 예고 시간이 없는 기믹: 약 1초 전 안내 문구용 이벤트 (위치·방향 정보 없음)
    if (it.phase === 'idle' && it.cfg.notice && it.warnedAt !== it.nextAt && now >= it.nextAt - it.cfg.notice) {
      it.warnedAt = it.nextAt;
      g.emit({ e: 'gimmick', phase: 'soon', type: g.mapId, id: it.id });
    }
    if (it.phase === 'idle' && now >= it.nextAt) {
      if (it.id === 'snowball') {
        if (gm.roller) { schedule(g, it, now + 1000); continue; }
        const r = spawnSnowball(g, it.cfg);
        if (!r) { schedule(g, it, now + CONFIG.GIMMICK_RETRY_MS); continue; }
        gm.roller = r; it.phase = 'active'; it.fires++; gm.fires++; it.lastStart = now;
        schedule(g, it, now, it.cfg.every);
        g.emit({ e: 'gimmick', phase: 'fire', type: 'xmas', id: 'snowball', lane: [r.kind, r.c, r.d[0], r.d[1]] });
        continue;
      }
      if (!it.devices.length) { it.phase = 'done'; continue; }
      it.device = it.devices[it.turn++ % it.devices.length]; // 같은 종류 장치가 번갈아 발동
      it.phase = 'wind'; it.windEnd = now + it.cfg.windup; it.lastStart = now;
      g.emit({ e: 'gimmick', phase: 'wind', type: g.mapId, id: it.id, at: [it.device.x, it.device.y, it.device.w, it.device.h], ms: it.cfg.windup });
    } else if (it.phase === 'wind' && now >= it.windEnd) {
      fire(g, it);
      it.fires++; gm.fires++;
      it.phase = 'idle';
      schedule(g, it, it.lastStart, it.cfg.every);
    } else if (it.phase === 'active' && it.id === 'snowball') {
      if (gm.roller) updateRoller(g, it); else it.phase = 'idle';
    }
  }
}

// AI 회피용: 곧 물줄기·열기가 생길 칸(key → 남은 ms)
function gimmickThreats(g) {
  const gm = g.gimmick, balloons = new Map(), cells = new Map();
  if (!gm.type || g.phase !== 'playing') return { balloons, cells };
  const add = (x, y, t) => { if (!C.inBounds(g, x, y)) return; const k = C.key(g, x, y); if (!cells.has(k) || cells.get(k) > t) cells.set(k, t); };
  for (const it of gm.list) {
    if (it.phase !== 'wind' || !it.device) continue;
    const left = Math.max(0, it.windEnd - g.now), [ox, oy] = deviceOrigin(it.device);
    if (it.id === 'soda') {
      for (const [dx, dy] of DIRS4) for (let i = 1; i <= it.cfg.range; i++) { const x = ox + dx * i, y = oy + dy * i; if (C.isWall(g, x, y)) break; add(x, y, left); if (C.isSolid(g, x, y)) break; }
    }
    if (it.id === 'dispenser') {
      const r = it.cfg.radius;
      for (let y = oy - r; y <= oy + r; y++) for (let x = ox - r; x <= ox + r; x++) if (distToDevice(it.device, x, y) <= r) add(x, y, left);
    }
    if (it.id === 'copier' || it.id === 'dispenser') for (const b of g.balloonAt.values()) if (distToDevice(it.device, b.x, b.y) <= it.cfg.radius) balloons.set(b.id, left);
  }
  const r = gm.roller;
  if (r) {
    const L = r.kind === 'row' ? g.W : g.H, stepMs = 1000 / r.cfg.cellsPerSec;
    for (let i = 0; i < L; i++) {
      const a = r.front + (r.kind === 'row' ? r.d[0] : r.d[1]) * i;
      for (let o = -r.half; o <= r.half; o++) { const x = r.kind === 'row' ? a : r.c + o, y = r.kind === 'row' ? r.c + o : a; add(x, y, i * stepMs + 200); }
    }
  }
  return { balloons, cells };
}

function gimmickSnapshot(g) {
  const gm = g.gimmick;
  if (!gm.type) return null;
  const s = { type: gm.type, phase: gm.phase };
  if (gm.phase === 'off') s.left = Math.max(0, g.timeLeft() - CONFIG.GIMMICK_START_MS);
  s.w = gm.list.filter(it => it.phase === 'wind' && it.device).map(it => [it.device.x, it.device.y]); // 예고 중인 장치 (흔들림 연출용)
  const r = gm.roller;
  if (r) {
    const cx = r.kind === 'row' ? r.front - r.d[0] * r.half : r.c, cy = r.kind === 'row' ? r.c : r.front - r.d[1] * r.half;
    s.roller = [cx, cy, r.d[0], r.d[1], r.cfg.size];
  }
  return s;
}

module.exports = { discFlames, deviceFacing, createGimmick, startGimmick, stopGimmick, updateGimmick, gimmickSnapshot, gimmickThreats, rayFlames, losWalls };
