'use strict';
// 한 경기의 서버 권위 시뮬레이션 (마시멜로 아케이드)
const CONFIG = require('../shared/config');
const CONST = require('../shared/constants');
const MAPS = require('../shared/maps');
const MOVE = require('../shared/movement');
const C = require('./collision');
const Balloon = require('./balloon');
const Items = require('./items');
const Gimmicks = require('./gimmicks');
const Physics = require('./physics');

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * 시작 위치: 매 경기 무작위.
 * 인원별로 서로 멀리 떨어진 배치 후보 중 하나를 고르고, 맵 대칭(좌우·상하·180도 회전)을 무작위로 적용한다.
 * 모든 맵이 180도 회전 대칭이므로 어느 시작 위치도 유불리가 없다.
 */
const START_SETS = {
  1: [[0], [1], [2], [3], [4], [5]],
  2: [[0, 1], [2, 3], [4, 5]],
  3: [[0, 1, 4], [2, 3, 5], [0, 2, 5], [1, 3, 4]],
  4: [[0, 1, 2, 3]],
  5: [[0, 1, 2, 3, 4], [0, 1, 2, 3, 5]],
  6: [[0, 1, 2, 3, 4, 5]]
};
function pickStarts(n, rng) {
  rng = rng || Math.random;
  const sets = START_SETS[n] || START_SETS[6];
  const set = sets[Math.floor(rng() * sets.length) % sets.length];
  const fx = rng() < 0.5, fy = rng() < 0.5;
  const W = Math.max(...CONST.START_POSITIONS.map(s => s[0])), H = Math.max(...CONST.START_POSITIONS.map(s => s[1])); // 맵 크기 - 1
  return set.map(i => { const [x, y] = CONST.START_POSITIONS[i]; return [fx ? W - x : x, fy ? H - y : y]; });
}

// 팀전 시작 위치: 같은 팀이 한쪽에 모이지 않도록 교차 배치 (팀 안의 순서는 무작위)
function assignStarts(participants, mode, rng) {
  rng = rng || Math.random;
  const n = participants.length;
  const starts = pickStarts(n, rng);
  const modeDef = CONST.MODES[mode];
  if (!modeDef || !modeDef.teams) {
    const order = participants.map((p, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const res = new Array(n);
    order.forEach((pi, si) => { res[pi] = starts[si]; });
    return res;
  }
  // 팀별로 번갈아 꺼내기
  const byTeam = {};
  participants.forEach((p, i) => { (byTeam[p.team] = byTeam[p.team] || []).push(i); });
  for (const t in byTeam) { const a = byTeam[t]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }
  const teams = Object.keys(byTeam).sort();
  if (rng() < 0.5) teams.reverse();
  const order = [];
  let added = true;
  while (added) {
    added = false;
    for (const t of teams) { const i = byTeam[t].shift(); if (i !== undefined) { order.push(i); added = true; } }
  }
  const res = new Array(n);
  order.forEach((pi, si) => { res[pi] = starts[si]; });
  return res;
}

class Game {
  constructor(opts) {
    this.mapId = opts.mapId;
    this.mode = opts.mode;
    this.teamMode = !!(CONST.MODES[this.mode] && CONST.MODES[this.mode].teams);
    this.seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 2 ** 31);
    this.rng = mulberry32(this.seed);
    this.map = MAPS.parse(this.mapId);
    this.W = this.map.W; this.H = this.map.H;
    this.walls = this.map.walls;
    this.dt = 1000 / CONFIG.TICK_RATE;
    this.now = 0;
    this.seq = 0;
    this.events = [];
    this.balloonAt = new Map();
    this.flames = new Map();
    this.items = new Map();
    this.pendingItems = [];
    // 'loading': 클라이언트 로딩 완료를 기다리는 단계 (시간이 흐르지 않음)
    this.phase = opts.startPhase === 'loading' ? 'loading' : 'countdown';
    this.countdownLen = opts.countdownMs != null ? opts.countdownMs : CONFIG.COUNTDOWN_MS;
    this.countdownEnd = this.countdownLen;
    this.matchEnd = this.countdownEnd + (opts.matchMs != null ? opts.matchMs : CONFIG.MATCH_MS);
    this.hurrySent = false;
    this.result = null;

    this.rideType = CONST.RIDES[this.mapId];
    this.deathDrops = [];

    const starts = assignStarts(opts.participants, this.mode, this.rng);
    this.players = opts.participants.map((pp, i) => this.makePlayer(pp, starts[i]));
    this.byId = new Map(this.players.map(p => [p.id, p]));
    // blockDensity: 0이면 구조물 없이(테스트용), 그 외에는 구조물 비율 규칙으로 배치
    this.generateStructures(opts.blockDensity === 0 ? 0 : 1);
    // sandbox: 탈락자 휴게실처럼 승패·아이템·기믹 없이 이동·충돌·스킬만 도는 공간
    this.sandbox = !!opts.sandbox;
    if (this.sandbox) { this.blockItems = new Map(); this.unspawned = []; this.itemPoolTotal = 0; this.lateNext = Infinity; this.throwDist = CONFIG.JAIL.THROW_DIST; }
    else Items.assignItems(this);
    this.gimmick = Gimmicks.createGimmick(this);
    // 탈락자 휴게실: 탈락한 사람(AI 제외)만 들어가 스킬 4종을 무제한으로 쓰며 노는 별도 공간 (메인 경기에 영향 없음)
    this.jail = this.sandbox || opts.noJail ? null : new Game({ mapId: 'jail', mode: 'solo', participants: [], seed: this.seed + 1, blockDensity: 0, sandbox: true, matchMs: 1e9, countdownMs: 0 });
    this.jailQueue = [];
  }

  // ---------- 탈락자 휴게실 ----------
  sendToJail(p) {
    if (!this.jail || p.isBot || this.jail.byId.has(p.id)) return;
    this.jailQueue.push({ id: p.id, at: this.now + CONFIG.JAIL.ENTER_MS });
  }
  updateJail() {
    const J = this.jail;
    if (!J) return;
    while (this.jailQueue.length && this.jailQueue[0].at <= this.now) {
      const q = this.jailQueue.shift(), p = this.byId.get(q.id);
      if (!p || J.byId.has(p.id) || J.players.length >= CONFIG.MAX_PARTICIPANTS) continue;
      const free = [];
      for (let y = 1; y < J.H - 1; y++) for (let x = 1; x < J.W - 1; x++) if (!J.players.some(o => Math.abs(o.x - x) < 1 && Math.abs(o.y - y) < 1)) free.push([x, y]);
      const at = free.length ? free[Math.floor(J.rng() * free.length)] : [1, 1];
      const jp = J.makePlayer({ id: p.id, nick: p.nick, team: null, color: p.color }, at);
      jp.roast = p.roast; // 구워진 외형은 유지, 감속은 초기화
      jp.connected = p.connected;
      for (const t of CONST.COUPON_SLOTS) jp.coupons[t] = Infinity; // 스킬 4종 무제한 (기존 재사용 대기·상태 제한은 그대로)
      J.players.push(jp); J.byId.set(jp.id, jp);
      this.emit({ e: 'jailIn', pid: p.id });
    }
    J.phase = this.phase === 'ended' ? 'ended' : 'playing';
    J.tick();
    for (const ev of J.takeEvents()) { ev.jail = 1; this.events.push(ev); }
  }

  makePlayer(pp, start) {
    return {
      id: pp.id, nick: pp.nick, team: pp.team || null, isBot: !!pp.isBot, color: pp.color | 0, // 개인 식별 색 (0~5)
      x: start[0], y: start[1], sx: start[0], sy: start[1],
      dir: 0, facing: 2, state: 'alive', connected: true,
      maxBalloons: CONFIG.BALLOONS_START, power: CONFIG.POWER_START, speed: CONFIG.SPEED_START,
      umbrella: false, needles: 0, glove: 0, ride: false,
      coupons: Object.fromEntries(CONST.COUPON_SLOTS.map(t => [t, 0])), // 숫자 1~4 쿠폰 보유 수량
      cpAt: -1e9, cpLast: {},                                          // 쿠폰 공통·종류별 쿨타임 기준 시각
      rideOn: null, rideUntil: 0, carrying: null,   // 어부바: 올라탄 대상 / 끝나는 시각 / 업고 있는 마시멜로
      roast: 0, slowUntil: 0,       // 노릇노릇: 굽기 단계(경기 끝까지 색 유지) / 감속 종료 시각
      flatUntil: 0,                 // 납작해지기 종료 시각
      kbx: 0, kby: 0, ctrlLockUntil: 0, mvx: 0, mvy: 0, // 기믹이 밀어낸 반동 속도(칸/초) / 이번 틱 조작 이동량
      air: null, stunUntil: 0, protectUntil: 0,        // 냅다 던지기: 공중 상태 / 기절 종료 / 재던짐 보호 종료
      frozenUntil: 0, freezeImmuneUntil: 0, gStunImmuneUntil: 0, // 냉장고 동결 / 동결·기믹 기절 재적용 방지
      pushKey: null, pushSince: 0, pushNext: 0, bumped: false,
      trapEnd: 0, trapBy: null, invUntil: 0, graceUntil: 0,
      kills: 0, rescues: 0, elimAt: null, actions: []
    };
  }

  /*
   * 구조물 배치 (17x13, 판의 약 70%가 구조물)
   *   대문자(고정·파괴 불가) / 소문자(위치 고정·파괴 가능) / o(부서지는 입체 물건) / p·고정 의자(밀기)는 레이아웃 그대로.
   *   '.' 후보 칸: CONFIG.STRUCTURE.empty 만큼 빈칸으로 남기고, 나머지는 입체 물건(prop 비율) 또는 상자.
   */
  generateStructures(scale) {
    this.movables = new Map();
    this.blocks = [];
    for (let y = 0; y < this.H; y++) this.blocks.push(new Array(this.W).fill(null));
    if (!scale) return;
    const ST = CONFIG.STRUCTURE, M = this.map, rng = this.rng;
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pickBox = () => {
      const w = M.boxWeights;
      if (!w) return Math.floor(rng() * M.smallBlockTypes);
      let r = rng() * w.reduce((s, v) => s + v, 0);
      for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) return i; }
      return w.length - 1;
    };
    const pickProp = () => M.propTypes ? M.propStart + Math.floor(rng() * M.propTypes) : pickBox();
    const types = CONST.MOVABLES[this.mapId] || [];
    let bag = [];
    const nextMov = () => { if (!bag.length) bag = shuffle(types.slice()); return bag.pop(); };
    const addMov = (x, y, type) => this.movables.set(y * this.W + x, { id: ++this.seq, x, y, type, breakable: true, lastMove: -1, items: null });
    for (const [x, y, kind] of M.clusterCells) this.blocks[y][x] = M.blockTypes.indexOf(kind);
    for (const [x, y] of M.propCells) this.blocks[y][x] = pickProp();
    for (const [x, y] of M.movCells) addMov(x, y, nextMov());
    for (const [x, y, type] of M.fixedMov) addMov(x, y, type);
    const safe = new Set();
    for (const [sx, sy] of CONST.START_POSITIONS) for (const [x, y] of MAPS.safeCells(sx, sy, this.W, this.H)) safe.add(y * this.W + x);
    const cand = shuffle(M.candidates.filter(([x, y]) => !safe.has(y * this.W + x)).map(([x, y]) => ({ x, y })));
    const nEmpty = Math.round(cand.length * ST.empty), nMov = Math.round(cand.length * ST.movable);
    const nProp = Math.round(cand.length * ST.prop);
    cand.forEach((c, i) => {
      if (i < nEmpty) return;
      if (i < nEmpty + nMov) { addMov(c.x, c.y, nextMov()); return; }
      this.blocks[c.y][c.x] = i < nEmpty + nMov + nProp ? pickProp() : pickBox();
    });
  }

  // 구조물 파괴 시 배정된 아이템 등장 (balloon.js·기믹에서 호출)
  structureBroken(x, y, list) { Items.onStructureBroken(this, x, y, list); }

  // 로딩 완료 후 3초 카운트다운 시작
  beginCountdown() {
    if (this.phase !== 'loading') return;
    const matchLen = this.matchEnd - this.countdownEnd;
    this.countdownEnd = this.now + this.countdownLen;
    this.matchEnd = this.countdownEnd + matchLen;
    this.phase = 'countdown';
  }

  emit(ev) { this.events.push(ev); }
  takeEvents() { const e = this.events; this.events = []; return e; }



  isAlly(a, b) { return this.teamMode && a.team && a.team === b.team; }

  timeLeft() {
    if (this.phase === 'countdown' || this.phase === 'loading') return this.matchEnd - this.countdownEnd;
    return Math.max(0, this.matchEnd - this.now);
  }

  // ---------- 입력 ----------
  // dir: 가장 최근 방향키, dir2: 함께 누르고 있는 이전 방향키 (선입력용, 없으면 0)
  setInput(id, dir, dir2, stopAt) {
    const p = this.byId.get(id);
    if (!p) return;
    if (p.state === 'dead' && this.jail && this.jail.byId.has(id)) { this.jail.setInput(id, dir, dir2, stopAt); return; } // 탈락자 휴게실 조작
    dir = dir | 0; dir2 = dir2 | 0;
    if (dir < 0 || dir > 4) dir = 0;
    if (dir2 < 0 || dir2 > 4 || !dir) dir2 = 0;
    p.dir = dir; p.dir2 = dir2;
    if (!dir && stopAt) this.syncStop(p, stopAt);
  }

  // 멈춤 위치 맞추기: '멈춤' 입력은 네트워크 지연만큼 늦게 도착해 서버 캐릭터가 조금 더 가서 멈춤 →
  // 화면에서 멈춘 자리(1칸 이내, 벽·구조물·물풍선과 겹치지 않는 곳)를 그대로 쓰면 멈춘 뒤 밀리지 않음
  syncStop(p, at) {
    const x = +at[0], y = +at[1];
    if (!isFinite(x) || !isFinite(y)) return;
    if (p.state !== 'alive' || p.air || p.rideOn || p.kbx || p.kby || this.now < p.ctrlLockUntil || this.now < p.stunUntil || this.now < (p.frozenUntil || 0)) return;
    if (Math.abs(x - p.x) + Math.abs(y - p.y) > CONFIG.STOP_SYNC_MAX) return;
    if (Math.abs(x - p.x) > 1e-3 && Math.abs(y - p.y) > 1e-3 && Math.abs(x - p.x) + Math.abs(y - p.y) > 0.5) return; // 대각선으로 멀리 떨어진 자리는 무시
    const half = p.ride ? CONFIG.RIDE_HITBOX / 2 : C.HALF, blocked = C.blockedFor(this, p);
    for (let cy = Math.round(y - half); cy <= Math.round(y + half); cy++) for (let cx = Math.round(x - half); cx <= Math.round(x + half); cx++) {
      if (MOVE.overlapsCell(x, y, half - 0.002, cx, cy) && blocked(cx, cy)) return;
    }
    p.x = Math.round(x * 1000) / 1000; p.y = Math.round(y * 1000) / 1000;
    if (p.state === 'alive') Items.tryPickup(this, p);
  }

  queueAction(id, action) {
    const p0 = this.byId.get(id);
    if (p0 && p0.state === 'dead' && this.jail && this.jail.byId.has(id)) { if (action.type === 'skill') this.jail.queueAction(id, action); return; }
    if (this.sandbox && action.type !== 'skill') return; // 탈락자 휴게실: 물풍선·아이템 없음
    const p = this.byId.get(id);
    if (!p || p.actions.length > 8) return;
    p.actions.push(action);
  }

  setConnected(id, on) {
    if (this.jail) this.jail.setConnected(id, on);
    const p = this.byId.get(id);
    if (!p) return;
    p.connected = on;
    if (!on) { p.dir = 0; p.actions.length = 0; }
  }

  // 30초 초과 미접속 → 탈락
  forfeit(id) {
    const p = this.byId.get(id);
    if (p && p.state !== 'dead' && this.phase !== 'ended') {
      this.eliminate(p, null, 'leave');
      this.checkEnd();
      this.flushDeathDrops();
    }
  }

  // ---------- 메인 틱 ----------
  tick() {
    if (this.phase === 'ended' || this.phase === 'loading') return;
    this.now += this.dt;

    if (this.phase === 'countdown') {
      if (this.now >= this.countdownEnd) {
        this.phase = 'playing';
        Gimmicks.startGimmick(this);
        this.emit({ e: 'start' });
      }
      for (const p of this.players) p.actions.length = 0;
      return;
    }

    // 1. 행동 처리 (설치/아이템)
    for (const p of this.players) {
      if (p.state === 'dead') { p.actions.length = 0; continue; }
      for (const a of p.actions) {
        if (a.type === 'place') { if (!this.sandbox) Balloon.placeBalloon(this, p); }
        else if (a.type === 'use') Items.useItem(this, p); // Shift: 압정
        else if (a.type === 'skill') Items.useCoupon(this, p, a.slot); // 숫자 1~4: 쿠폰
      }
      p.actions.length = 0;
    }

    // 2. 이동 (조작) → 잡아던지기 진행 → 충돌 반동 → 캐릭터끼리 충돌
    for (const p of this.players) this.movePlayer(p);
    Physics.updateThrows(this);
    Physics.updateKnockback(this);
    Physics.updatePiggy(this); // 위 마시멜로는 아래 마시멜로 위치를 따라감
    Physics.updateFlat(this);   // 납작해지기 종료 시 안전한 칸으로 복원

    // 3. 물풍선 통과 권한 갱신 (한 번 빠져나오면 재진입 불가)
    for (const b of this.balloonAt.values()) {
      for (const id of b.passers) {
        const p = this.byId.get(id);
        if (!p || p.state === 'dead' || !MOVE.overlapsCell(p.x, p.y, C.HALF, b.x, b.y)) b.passers.delete(id);
      }
    }

    // 4. 기믹
    if (!this.sandbox) Gimmicks.updateGimmick(this);

    // 5. 폭발 / 물줄기 / 아이템
    Balloon.updateFlames(this);
    Balloon.processExplosions(this);
    Items.updatePendingItems(this);
    Items.updateLateSpawn(this);
    Items.updateItemExpiry(this);
    for (const p of this.players) if (p.state === 'alive') Items.tryPickup(this, p);

    // 6. 피격
    for (const p of this.players) {
      if (p.state === 'dead') continue;
      const f = this.flames.get(C.key(this, Math.round(p.x), Math.round(p.y)));
      if (f) this.hit(p, f.owner, f.gim);
    }

    // 8. 접촉 판정 (구출 우선) 및 감금 시간 경과
    this.resolveContacts();

    if (this.sandbox) { for (const p of this.players) for (const t of CONST.COUPON_SLOTS) p.coupons[t] = Infinity; return; } // 탈락자 휴게실: 승패 판정 없음
    // 9. 종료 임박 안내
    if (!this.hurrySent && this.timeLeft() <= CONFIG.HURRY_MS) {
      this.hurrySent = true;
      this.emit({ e: 'hurry' });
    }

    // 10. 승패 판정 (같은 틱의 모든 판정 이후)
    this.checkEnd();

    // 11. 탈락자 아이템 흩뿌리기 (경기가 끝났으면 생략)
    this.flushDeathDrops();
    // 12. 탈락자 휴게실
    this.updateJail();
  }

  flushDeathDrops() {
    if (!this.deathDrops.length) return;
    const list = this.deathDrops; this.deathDrops = [];
    if (this.phase === 'ended') return;
    for (const d of list) Items.scatterOnDeath(this, d);
  }

  // 이동속도: 기본(아메리카노 반영, 상한 5) / 탈것 고정 5 → 노릇노릇 감속(단계별 고정 배율) → 납작해지기 1.2배
  speedOf(p) {
    if (p.state === 'trapped') return p.speed * CONFIG.TRAP_SPEED_RATIO;
    let v = p.ride ? CONFIG.RIDE_SPEED : p.speed;
    v *= Physics.roastSlow(this, p);
    if (Physics.isFlat(this, p)) v *= CONFIG.FLAT.SPEED;
    return v;
  }

  movePlayer(p) {
    p.mvx = p.mvy = 0;
    if (p.state === 'dead' || !p.connected) { p.pushKey = null; return; }
    if (!p.dir) { p.pushKey = null; this.alignStop(p); return; }
    // 던져지는 중·기절 중에는 이동 불가, 튕겨난 직후 잠깐은 반동이 조작보다 우선
    if (p.air || p.rideOn || Physics.isStunned(this, p) || Physics.isFrozen(this, p) || this.now < p.ctrlLockUntil) { p.pushKey = null; return; }
    p.facing = p.dir;
    const ox = p.x, oy = p.y;
    const dist = this.speedOf(p) * this.dt / 1000;
    // 빠른 이동(탈것 최대 초당 8칸)에서도 벽·물풍선을 통과하거나 아이템·구조물을 건너뛰지 않도록 잘게 나눠 판정
    const n = Math.max(1, Math.ceil(dist / CONFIG.MOVE_SUBSTEP));
    const blocked = C.blockedFor(this, p);
    for (let i = 0; i < n; i++) {
      const np = MOVE.step2(p, p.dir, p.dir2 || 0, dist / n, p.ride ? CONFIG.RIDE_HITBOX / 2 : C.HALF, blocked);
      p.x = Math.round(np.x * 1000) / 1000;
      p.y = Math.round(np.y * 1000) / 1000;
      p.facing = np.dir;
      if (p.state === 'alive') { Items.tryPickup(this, p); this.contact(p); }
    }
    p.mvx = p.x - ox; p.mvy = p.y - oy;
  }

  // 정지 시 칸 중앙 정렬: 반동·강제 이동 중에는 생략
  alignStop(p) {
    if (p.air || p.rideOn || p.kbx || p.kby || this.now < p.ctrlLockUntil) return;
    if (Math.abs(p.x - Math.round(p.x)) < 1e-3 && Math.abs(p.y - Math.round(p.y)) < 1e-3) return;
    const np = MOVE.align(p, this.dt);
    p.x = Math.round(np.x * 1000) / 1000; p.y = Math.round(np.y * 1000) / 1000;
    if (p.state === 'alive') Items.tryPickup(this, p);
  }

  // 진행 방향 바로 앞 칸과의 접촉: 실내화 자동 걷어차기 / 이동형 구조물 밀기
  contact(p) {
    const d = CONST.DIRS[p.dir];
    const horiz = d[0] !== 0;
    const cx = Math.round(p.x), cy = Math.round(p.y);
    const tx = cx + d[0], ty = cy + d[1];
    const along = horiz ? (tx - p.x) * d[0] : (ty - p.y) * d[1];
    const perp = horiz ? Math.abs(p.y - cy) : Math.abs(p.x - cx);
    if (along > CONFIG.KICK_REACH || perp > CONFIG.ALIGN_TOL || !C.inBounds(this, tx, ty)) { p.pushKey = null; return; }
    const k = C.key(this, tx, ty);
    if (Physics.isFlat(this, p)) { p.pushKey = null; return; } // 납작해진 동안은 통과만 (밀기·권투장갑 없음)
    // 권투장갑: 막혀 있는 물풍선(설치 직후 자기 물풍선 위에서는 통과 권한이 있어 발동하지 않음). 소모되지 않는 패시브
    const b = this.balloonAt.get(k);
    // 권투장갑: 실제로 밀어냈을 때만 1개 소모, 이동 중인 물풍선에는 발동하지 않음
    if (b && !b.passers.has(p.id) && p.glove > 0 && b.lastKick !== this.now && !(b.slideUntil > this.now)) {
      if (Items.kickBalloon(this, b, d)) { p.glove--; this.emit({ e: 'use', pid: p.id, type: 'glove', x: tx, y: ty }); }
      return;
    }
    const m = this.movables.get(k);
    if (!m) { p.pushKey = null; return; }
    if (p.pushKey !== k) { p.pushKey = k; p.pushSince = this.now; p.bumped = false; if (!(p.pushChainDir === p.dir && this.now < p.pushChainUntil)) return; }
    const chained = p.pushChainDir === p.dir && this.now < p.pushChainUntil;
    if ((!chained && this.now - p.pushSince < CONFIG.PUSH_DELAY_MS) || this.now < p.pushNext) return;
    if (m.lastMove === this.now) return; // 같은 틱에 먼저 승인된 이동만 적용
    const nx = tx + d[0], ny = ty + d[1];
    if (this.canPushTo(nx, ny)) {
      this.movables.delete(k);
      m.x = nx; m.y = ny; m.lastMove = this.now;
      this.movables.set(C.key(this, nx, ny), m);
      p.pushNext = this.now + (p.ride ? CONFIG.PUSH_INTERVAL_RIDE_MS : CONFIG.PUSH_INTERVAL_MS);
      p.pushKey = null;
      // 같은 방향으로 계속 누르면 첫 접촉 지연 없이 0.25초 간격으로 이어서 민다
      p.pushChainDir = p.dir; p.pushChainUntil = this.now + 700;
      this.emit({ e: 'mmove', id: m.id, from: [tx, ty], to: [nx, ny], by: p.id });
    } else if (!p.bumped) {
      p.bumped = true;
      this.emit({ e: 'mbump', id: m.id });
    }
  }

  // 구조물을 밀어 넣을 수 있는 칸 (연쇄 밀기 불가, 캐릭터/물풍선/아이템 불가)
  canPushTo(x, y) {
    if (C.isSolid(this, x, y)) return false;
    const k = C.key(this, x, y);
    if (this.balloonAt.has(k) || this.items.has(k)) return false;
    if (C.overlappingPlayers(this, x, y).size) return false;
    return true;
  }

  // 물 공격 (일반 물풍선·복합기가 터뜨린 물풍선·정수기·탄산 모두 같음). 납작해지기는 막지 못함:
  // 탈것 → 우산 순서로 먼저 막고(납작해지기 유지), 막을 게 없으면 납작해지기를 즉시 풀고 감금
  hit(p, owner, gim) {
    void gim;
    if (p.state !== 'alive') return; // 감금 중 재피격 시 시간 초기화 금지
    if (Physics.immuneInAir(this, p)) return; // 붙잡혀 들려 있거나 날아가는 중 · 머리 위
    if (this.now < p.invUntil || this.now < p.graceUntil) return; // 무적이면 탈것/안전모 미소모
    if (p.ride) { // 탈것 방어 우선 → 파괴 후 1.5초 무적 (같은 폭발에서 우산 동시 소모 방지)
      p.ride = false;
      p.invUntil = this.now + CONFIG.RIDE_BREAK_INV_MS;
      this.emit({ e: 'rideBreak', pid: p.id, x: p.x, y: p.y });
      return;
    }
    if (p.umbrella) { // 우산: 1회 방어 후 날아가 소멸, 1.5초 물 공격 무적
      p.umbrella = false;
      p.graceUntil = this.now + CONFIG.UMBRELLA_GRACE_MS;
      this.emit({ e: 'umbrella', pid: p.id });
      return;
    }
    if (Physics.isFlat(this, p)) Physics.cancelFlat(this, p); // 즉시 해제 → 구조물 안이면 다음 처리에서 안전한 칸으로 복귀
    p.state = 'trapped';
    p.air = null; p.stunUntil = 0; p.frozenUntil = 0; p.kbx = p.kby = 0; // 반동·구르기·기절·동결 중 피격 → 기존 감금으로 전환
    p.trapEnd = this.now + (this.humansOutAt && p.isBot ? CONFIG.WRAPUP_TRAP_MS : CONFIG.TRAP_MS); // 마무리 모드: AI는 금방 탈락
    p.trapBy = owner;
    this.emit({ e: 'trap', pid: p.id });
  }

  eliminate(p, killer, reason) {
    if (p.state === 'dead') return;
    p.state = 'dead';
    p.elimAt = this.now;
    this.deathDrops.push(Items.collectDeathItems(this, p)); // 최종 탈락 순간에 한 번만 수집 (감금만으로는 드롭 없음)
    if (killer && killer !== p && !this.isAlly(killer, p)) killer.kills++;
    this.emit({ e: 'elim', pid: p.id, by: killer ? killer.id : null, reason, x: p.x, y: p.y });
    this.sendToJail(p);
  }

  resolveContacts() {
    const trapped = this.players.filter(p => p.state === 'trapped');
    if (!trapped.length) return;
    const actives = this.players.filter(p => p.state === 'alive' && !p.air && !p.rideOn); // 공중·머리 위에 있는 동안은 접촉 판정 없음
    const decisions = [];
    for (const t of trapped) {
      let rescuer = null, killer = null;
      for (const a of actives) {
        if (Math.abs(a.x - t.x) >= CONFIG.CONTACT_DIST || Math.abs(a.y - t.y) >= CONFIG.CONTACT_DIST) continue;
        if (this.isAlly(a, t)) { rescuer = rescuer || a; } else { killer = killer || a; }
      }
      if (rescuer) decisions.push(['rescue', t, rescuer]);      // 아군 구출 우선
      else if (killer) decisions.push(['kill', t, killer]);
      else if (this.now >= t.trapEnd) decisions.push(['timeout', t, null]);
    }
    for (const [kind, t, other] of decisions) {
      if (kind === 'rescue') {
        t.state = 'alive';
        t.invUntil = Math.max(t.invUntil, this.now + CONFIG.RESCUE_INVINCIBLE_MS);
        other.rescues++;
        this.emit({ e: 'rescue', pid: t.id, by: other.id });
      } else if (kind === 'kill') {
        this.eliminate(t, other, 'pop');
      } else {
        const owner = this.byId.get(t.trapBy);
        this.eliminate(t, owner && owner !== t && !this.isAlly(owner, t) ? owner : null, 'timeout');
      }
    }
  }

  checkEnd() {
    if (this.phase === 'ended') return;
    // 사람이 있던 경기에서 사람이 모두 탈락하면: AI 마무리 모드 + 남은 시간을 최대 WRAPUP_MS로 (탈락자 휴게실에서 오래 기다리지 않게, 따로 안내 창은 띄우지 않음)
    if (this.phase === 'playing' && !this.humansOutAt && this.players.some(p => !p.isBot) && this.players.every(p => p.isBot || p.state === 'dead')) {
      this.humansOutAt = this.now;
      if (this.matchEnd - this.now > CONFIG.WRAPUP_MS) this.matchEnd = this.now + CONFIG.WRAPUP_MS;
      for (const p of this.players) if (p.isBot && p.state === 'trapped') p.trapEnd = Math.min(p.trapEnd, this.now + CONFIG.WRAPUP_TRAP_MS);
    }
    const alive = this.players.filter(p => p.state !== 'dead'); // 감금 상태도 생존자
    const timeUp = this.phase === 'playing' && this.now >= this.matchEnd;

    if (this.teamMode) {
      const teams = [...new Set(alive.map(p => p.team))];
      if (teams.length === 0) return this.finish('draw', [], null);
      if (teams.length === 1) return this.finish('win', alive.map(p => p.id), teams[0]);
      if (timeUp) {
        const counts = {};
        for (const p of alive) counts[p.team] = (counts[p.team] || 0) + 1;
        const max = Math.max(...Object.values(counts));
        const top = Object.keys(counts).filter(t => counts[t] === max);
        if (top.length === 1) return this.finish('win', alive.filter(p => p.team === top[0]).map(p => p.id), top[0]);
        return this.finish('draw', [], null);
      }
    } else {
      if (alive.length === 0) return this.finish('draw', [], null);
      if (alive.length === 1 && this.players.length > 1) return this.finish('win', [alive[0].id], null);
      if (timeUp) {
        if (alive.length === 1) return this.finish('win', [alive[0].id], null);
        return this.finish('draw', [], null);
      }
    }
  }

  finish(outcome, winnerIds, winnerTeam) {
    this.phase = 'ended';
    Gimmicks.stopGimmick(this); // 승패 확정 즉시 기믹·타이머 중단
    const ranks = this.computeRanks(outcome, winnerIds);
    this.result = {
      outcome, winnerIds, winnerTeam, mapId: this.mapId, mode: this.mode,
      players: this.players.map(p => ({
        id: p.id, nick: p.nick, team: p.team, isBot: p.isBot, color: p.color,
        rank: ranks.get(p.id), kills: p.kills, rescues: p.rescues, alive: p.state !== 'dead'
      })).sort((a, b) => a.rank - b.rank)
    };
    this.emit({ e: 'end' });
  }

  computeRanks(outcome, winnerIds) {
    const ranks = new Map();
    const win = new Set(winnerIds);
    const score = p => win.has(p.id) ? Infinity : (p.state !== 'dead' ? this.now + 1 : p.elimAt);
    if (this.teamMode) {
      // 팀 단위 순위: 승리팀 → 생존자 수 → 마지막 탈락 시각
      const teams = {};
      for (const p of this.players) {
        const t = teams[p.team] = teams[p.team] || { alive: 0, last: -1, win: false };
        if (p.state !== 'dead') t.alive++;
        t.last = Math.max(t.last, score(p));
        if (win.has(p.id)) t.win = true;
      }
      const key = t => (t.win ? 1e15 : 0) + t.alive * 1e9 + t.last;
      for (const p of this.players) {
        const mine = key(teams[p.team]);
        let r = 1;
        for (const k in teams) if (key(teams[k]) > mine) r++;
        ranks.set(p.id, r);
      }
      return ranks;
    }
    for (const p of this.players) {
      const s = score(p);
      let r = 1;
      for (const q of this.players) if (score(q) > s) r++; // 동시 탈락은 공동 순위
      ranks.set(p.id, r);
    }
    return ranks;
  }

  // ---------- 직렬화 ----------
  playerState(p) {
    return {
      id: p.id,
      x: p.x, y: p.y, f: p.facing, s: p.state,
      tl: p.state === 'trapped' ? Math.max(0, p.trapEnd - this.now) : 0,
      inv: this.now < p.invUntil ? 1 : 0,
      um: p.umbrella ? 1 : 0, gl: p.glove | 0,
      rd: p.ride ? 1 : 0, nd: p.needles, cp: CONST.COUPON_SLOTS.map(t => p.coupons[t] === Infinity ? -1 : p.coupons[t]), // -1 = 무제한 (탈락자 휴게실)
      cc: CONST.COUPON_SLOTS.map(t => this.now < p.cpAt + CONFIG.COUPON_CD_MS || this.now < (p.cpLast[t] == null ? -1e9 : p.cpLast[t]) + CONFIG.COUPON_SAME_CD_MS ? 1 : 0), // 재사용 대기 중
      fl: Math.max(0, p.flatUntil - this.now),
      pg: p.rideOn || 0, pt: p.rideOn ? Math.max(0, p.rideUntil - this.now) : 0,
      rs: p.roast, sw: this.now < p.slowUntil ? 1 : 0, // sw = 구워져 느려진 상태 ('sl'은 삭제된 슬롯 선택 기능 키라 사용하지 않음)
      kb: p.kbx || p.kby ? 1 : 0,
      air: p.air ? p.air.phase : 0,
      st: Math.max(0, p.stunUntil - this.now),
      fz: Math.max(0, (p.frozenUntil || 0) - this.now),
      mb: p.maxBalloons, pw: p.power, sp: p.speed, ms: Math.round(this.speedOf(p) * 100) / 100,
      cn: p.connected ? 1 : 0
    };
  }

  snapshot() {
    const balloons = [];
    for (const b of this.balloonAt.values()) balloons.push([b.id, b.x, b.y, Math.max(0, b.explodeAt - this.now), b.owner]);
    const items = [];
    for (const it of this.items.values()) items.push(it.n > 1 ? [it.id, it.x, it.y, it.type, it.n] : [it.id, it.x, it.y, it.type]);
    return {
      t: this.now,
      ph: this.phase,
      cd: this.phase === 'countdown' ? Math.max(0, this.countdownEnd - this.now) : 0,
      tl: this.timeLeft(),
      p: this.players.map(p => this.playerState(p)),
      b: balloons,
      it: items,
      g: Gimmicks.gimmickSnapshot(this),
      mv: [...this.movables.values()].map(m => [m.id, m.x, m.y]),
      ih: Items.stillHidden(this), // 아직 등장하지 않은 신규 아이템 수
      jl: this.jail && this.jail.players.length ? this.jail.players.map(p => this.jail.playerState(p)) : undefined // 탈락자 휴게실
    };
  }

  // 경기 시작/재동기화용 전체 상태 (고정 맵 정보 포함)
  fullState() {
    const flames = [];
    for (const [k, f] of this.flames) flames.push([k % this.W, Math.floor(k / this.W), Math.max(0, f.until - this.now)]);
    return {
      mapId: this.mapId, mode: this.mode, seed: this.seed, rideType: this.rideType,
      // 이동형 구조물 종류는 경기 중 바뀌지 않으므로 시작 시 한 번만 보낸다 (스냅샷에는 위치만)
      movTypes: Object.fromEntries([...this.movables.values()].map(m => [m.id, m.type])),
      W: this.W, H: this.H,
      blocks: this.blocks,
      players: this.players.map(p => ({ id: p.id, nick: p.nick, team: p.team, isBot: p.isBot, color: p.color, kills: p.kills })),
      flames,
      snap: this.snapshot()
    };
  }
}

module.exports = { Game, mulberry32, pickStarts, assignStarts };
