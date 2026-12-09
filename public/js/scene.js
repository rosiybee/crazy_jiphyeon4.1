/*
 * 마시멜로 아케이드 - Phaser 게임 화면
 * 서버 권위 상태를 렌더링하고, 본인 캐릭터는 클라이언트 예측 / 다른 캐릭터는 위치 보간을 사용한다.
 */
(function (root) {
  'use strict';
  var A = root.CJ_ART, CFG = root.CJ_CONFIG, CONST = root.CJ_CONST, MOVE = root.CJ_MOVE, MAPS = root.CJ_MAPS, MSG = root.CJ_MSG;
  var T = 48, MX = A.MX, MY = A.MY, R = A.R;
  var HALF = CFG.HITBOX / 2;
  // 맵 확대: 그래픽은 한 칸 48px 기준으로 그리고, 카메라로 1.16배 확대해 화면에서는 한 칸 약 56px로 보이게 한다.
  // 화면 왼쪽 위 (SCREEN_X, SCREEN_Y)에 맵 왼쪽 위가 오도록 기본 스크롤을 맞춘다.
  var ZOOM = 1.16, SCREEN_X = 26, SCREEN_Y = 30; // 17x13 맵을 1.16배로 키워 화면 왼쪽에 꽉 차게 (한 칸 약 56px)
  var BASE_SX = MX - SCREEN_X / ZOOM, BASE_SY = MY - SCREEN_Y / ZOOM;
  var CHAR_SCALE = 0.93 / R; // 캐릭터 높이 약 1.2타일 (충돌 범위는 설정값 그대로)
  var DIRNAME = { 1: 'up', 2: 'down', 3: 'side', 4: 'side' };
  // 파괴 효과 (구조물 종류별 파편). fx 종류 + 색(파편 tint 텍스처 이름)
  var BLOCK_FX = {
    // 상자 (맵별 색만 다름)
    box_white: ['paper', 'shard'], box_kraft: ['paper', 'confetti'], box_blue: ['paper', 'shard'], box_yellow: ['paper', 'confetti'],
    box_yellow2: ['paper', 'confetti'], box_kraft2: ['paper', 'food'], box_green: ['leaf', 'paper'], box_cream: ['paper', 'egg'],
    box_pink: ['paper', 'confetti'], box_wood: ['crumb', 'paper'], box_lilac: ['paper', 'confetti'], box_brown: ['bean', 'paper'],
    xm_snowbox: ['snow', 'snow'], xm_gift_red: ['ribbon', 'confetti'], xm_gift_green: ['ribbon', 'confetti'], xm_gift_blue: ['ribbon', 'confetti'],
    // 사무실
    of_monitor: ['shard', 'spark'], of_jug: ['drop', 'drop'], of_plant: ['leaf', 'soil'], of_binder: ['paper', 'paper'],
    of_mug: ['shard', 'drop'], of_calendar: ['paper', 'confetti'], of_trash: ['paper', 'shard'], of_lamp: ['spark', 'shard'],
    officechair: ['spark', 'shard'], drawer: ['paper', 'shard'], of_desk: ['paper', 'key'], of_whiteboard: ['paper', 'confetti'],
    // 마트
    mt_melon: ['food', 'leaf'], mt_cans: ['drop', 'confetti'], mt_carton: ['drop', 'paper'], mt_bread: ['crumb', 'paper'],
    mt_banana: ['food', 'leaf'], mt_pineapple: ['food', 'leaf'], mt_chips: ['crumb', 'confetti'],
    mt_rice: ['puff', 'paper'], mt_basket: ['shard', 'food'], mt_stand: ['food', 'leaf'],
    // 카페
    cf_cake: ['cream', 'food'], cf_latte: ['drop', 'bean'], cf_cream: ['cream', 'cream'], cf_cupcake: ['cream', 'crumb'],
    cf_macaron: ['crumb', 'confetti'], cf_croissant: ['crumb', 'crumb'], cf_teapot: ['shard', 'drop'], cf_donut: ['crumb', 'confetti'],
    cf_flour: ['puff', 'puff'], cf_milkcan: ['drop', 'shard'], cf_chair: ['shard', 'spark'], cf_table: ['crumb', 'drop'],
    // 크리스마스
    xm_house: ['crumb', 'candy'], xm_ornament: ['shard', 'star'], xm_bell: ['star', 'spark'], xm_candle: ['spark', 'star'],
    xm_ginger: ['crumb', 'candy'], xm_cocoa: ['drop', 'cream'], xm_wreath: ['leaf', 'star'], xm_globe: ['snow', 'shard'],
    xm_snowman: ['snow', 'carrot'], xm_sack: ['ribbon', 'confetti']
  };

  // 남는 파편(바닥에 잠깐 머물다 정적 흔적으로 전환되는 조각) 종류
  var DEBRIS = { paper: 1, leaf: 1, soil: 1, shard: 1, confetti: 1, food: 1, crumb: 1, bean: 1, snow: 1, candy: 1, egg: 1, feather: 1, key: 1, carrot: 1, ribbon: 1, cream: 1 };
  var FOOD = ['#FF6B6B', '#FFA52E', '#8ED16A', '#F2725B', '#FFD45C'];
  var CRUMB = ['#E6A55E', '#F2C98A', '#D98C46', '#FFE2A8', '#C27A3A'];
  var BEAN = ['#6E4732', '#8A5A3C', '#5A3A2A', '#7A4E36', '#6E4732'];
  var PARTY = ['#FF6FB5', '#5FD3FF', '#FFE66B', '#9DFF7A', '#B794FF'];

  // GPU 가속이 없는 사무실 PC에서는 소프트웨어 WebGL(SwiftShader 등)이 Canvas보다 훨씬 느리다.
  function pickRenderer() {
    var q = location.search;
    if (/renderer=canvas/.test(q)) return Phaser.CANVAS;
    if (/renderer=webgl/.test(q)) return Phaser.WEBGL;
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return Phaser.CANVAS;
      var info = gl.getExtension('WEBGL_debug_renderer_info');
      var name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(name)) return Phaser.CANVAS;
      return Phaser.AUTO;
    } catch (e) { return Phaser.CANVAS; }
  }

  function px(x) { return MX + x * T + T / 2; }
  function py(y) { return MY + y * T + T / 2; }

  var G = {
    scene: null, ready: false, pendingInit: null, gfx: 'normal',
    hooks: {}, // main.js 콜백: input(), canControl(), send(ev, data), onLocal(...)
    boot: function (parent, hooks) {
      G.hooks = hooks;
      var config = {
        type: pickRenderer(), // WebGL 불가 또는 소프트웨어 WebGL이면 Canvas로 대체
        parent: parent, width: 1000, height: 800, // 맵 영역만 캔버스로 (우측 패널은 HTML) → 매 프레임 지우고 그리는 픽셀 수 감소
        backgroundColor: '#FFF7EA',
        scale: { mode: Phaser.Scale.NONE },
        render: { antialias: true, powerPreference: 'default', transparent: false }, // 불투명 캔버스가 합성 비용이 낮음
        fps: { target: 60, smoothStep: true },
        input: { keyboard: false, mouse: false, touch: false, gamepad: false },
        audio: { noAudio: true },
        banner: false,
        scene: [GameScene]
      };
      G.game = new Phaser.Game(config);
    },
    setup: function (init, myId, onLoaded) {
      if (!G.ready) { G.pendingInit = [init, myId, onLoaded]; return; }
      G.scene.setupWorld(init, myId);
      if (onLoaded) onLoaded(); // 맵 텍스처/객체 생성 완료 → 서버에 로딩 완료 알림
    },
    snap: function (s) { if (G.scene && G.scene.world) G.scene.onSnap(s); },
    events: function (evs) { if (G.scene && G.scene.world) G.scene.onEvents(evs); },
    end: function (result) { if (G.scene && G.scene.world) G.scene.onEnd(result); },
    clear: function () { if (G.scene) G.scene.clearWorld(); },
    setGfx: function (m) { G.gfx = m; },
    // ?debug=1 표시용 진단 값 (gapMax는 읽을 때마다 초기화)
    debugInfo: function () {
      var w = G.scene && G.scene.world, gm = G.game;
      var r = { renderer: gm && gm.renderer ? (gm.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas') : '-', delay: 0, gap: 0, late: 0, objs: G.scene ? G.scene.children.list.length : 0 };
      if (w) {
        r.delay = Math.round(w.interpDelay || CFG.INTERP_DELAY_MS); r.gap = Math.round(w.gapMax || 0); w.gapMax = 0;
        var sl = (w.lates || []).slice().sort(function (a, b) { return a - b; }); r.late = Math.round(sl[Math.floor(sl.length * 0.9)] || 0);
      }
      return r;
    },
    bubble: function (id, text, team) { if (G.scene && G.scene.world) G.scene.bubble(id, text, team); },
    // 게임 화면이 아닐 때는 렌더링 루프를 멈춰 저사양 PC 부하를 줄인다
    wantSleep: false,
    sleep: function () { G.wantSleep = true; if (G.ready && G.game.loop.running) G.game.loop.sleep(); },
    wake: function () { G.wantSleep = false; if (G.ready && !G.game.loop.running) G.game.loop.wake(); },
    charCanvas: null
  };

  class GameScene extends Phaser.Scene {
    constructor() { super('game'); }

    create() {
      this.objs = [];
      this.world = null;
      this.pool = { flame: [], fx: [] };
      this.shakeX = 0; this.shakeY = 0;
      this.cameras.main.setOrigin(0, 0).setZoom(ZOOM).setScroll(BASE_SX, BASE_SY);
      this.makeCommonTextures();
      G.scene = this; G.ready = true;
      if (G.pendingInit) { var p = G.pendingInit; G.pendingInit = null; this.setupWorld(p[0], p[1]); if (p[2]) p[2](); }
      if (G.wantSleep) setTimeout(function () { if (G.wantSleep) G.game.loop.sleep(); }, 0);
    }

    tex(key, c) { if (!this.textures.exists(key)) this.textures.addCanvas(key, c); return key; }

    makeCommonTextures() {
      var self = this;
      // 공통 마시멜로: 굽기 단계(0~3) × 발 프레임 + 감정별 눈 (모든 플레이어가 같은 텍스처를 공유)
      [0, 1, 2, 3].forEach(function (lv) { ['idle', 'w1', 'w2', 'seat'].forEach(function (fr) { self.tex('mm_b' + lv + '_' + fr, A.marshmallowBodyCanvas(fr, null, lv)); }); self.tex('mm_flat' + lv, A.marshmallowFlatCanvas(lv)); });
      A.MM_EXPRS.forEach(function (e) { self.tex('mme_' + e, A.marshmallowEyesCanvas(e)); });
      this.tex('dzstar', A.dizzyStarCanvas());
      this.tex('balloon', A.balloonCanvas());
      this.tex('bubble', A.bubbleCanvas());
      ['center', 'arm', 'tip'].forEach(function (k) { self.tex('fl_' + k, A.flameCanvas(k)); });
      Object.keys(CONST.ITEMS).forEach(function (t) { if (t !== 'ride') self.tex('it_' + t, A.itemCanvas(t)); });
      Object.keys(CONST.RIDES).forEach(function (m) { var r = CONST.RIDES[m]; self.tex('it_ride_' + r, A.itemCanvas('ride_' + r)); });
      this.tex('spray', A.sprayCanvas());
      this.tex('glow_blue', A.glowCanvas('#4FC3F7')); this.tex('glow_red', A.glowCanvas('#FF8A5B')); this.tex('glow_white', A.glowCanvas('#FFFFFF'));
      this.tex('um_closed', A.umbrellaCanvas(false)); this.tex('um_open', A.umbrellaCanvas(true)); this.tex('glove', A.gloveCanvas());
      this.tex('snowball', A.snowballCanvas()); this.tex('soda_fx', A.sodaCanvas()); this.tex('heat_fx', A.heatCanvas2()); this.tex('ice', A.iceCanvas()); this.tex('cartrun', A.cartRunCanvas()); this.tex('steam', A.steamCanvas()); this.tex('coffee_fx', A.coffeeCanvas());
      this.tex('warn_blue', A.warnCanvas('#4FA8E8')); this.tex('warn_brown', A.warnCanvas('#B9774A')); this.tex('warn_yellow', A.warnCanvas('#F2A53A')); this.tex('warn_ice', A.warnCanvas('#6E9FD6'));
      ['paper', 'feather', 'star', 'confetti', 'drop', 'spark', 'leaf', 'soil', 'shard', 'puff', 'snow', 'candy', 'egg', 'key', 'carrot', 'ribbon', 'cream'].forEach(function (t) { self.tex('fx_' + t, A.fxCanvas(t)); });
      FOOD.forEach(function (c, i) { self.tex('fx_food_' + i, A.fxCanvas('food', c)); });
      CRUMB.forEach(function (c, i) { self.tex('fx_crumb_' + i, A.fxCanvas('food', c)); });
      BEAN.forEach(function (c, i) { self.tex('fx_bean_' + i, A.fxCanvas('bean', c)); });
      this.tex('shadow', A.shadowCanvas());
      this.tex('ring', A.ringCanvas('#FFD84D'));
      Object.keys(CONST.TEAM_COLORS).forEach(function (t) { self.tex('ring_' + t, A.ringCanvas(CONST.TEAM_COLORS[t])); self.tex('band_' + t, A.headbandCanvas(CONST.TEAM_COLORS[t])); }); // 팀 링·머리띠
      PARTY.forEach(function (c, i) { self.tex('lit_' + i, A.litCanvas(c)); self.tex('fx_star_' + i, A.fxCanvas('star', c)); self.tex('fx_confetti_' + i, A.fxCanvas('confetti', c)); });
      this.tex('arrow', A.arrowCanvas());
      this.tex('splash_big', A.splashBigCanvas()); this.tex('jet', A.jetCanvas());
    }

    makeMapTextures(mapId, parsed) {
      var self = this;
      this.tex('frame_' + mapId, A.frameCanvas(mapId));
      this.tex('floor_' + mapId, A.floorCanvas(mapId, parsed.W, parsed.H));
      parsed.blockTypes.slice(0, parsed.propStart + parsed.propTypes).forEach(function (b) { self.tex('b_' + b, A.blockCanvas(b)); }); // 상자 + 입체 물건
      // 현재 맵의 탈것/이동형 구조물만 생성
      var ride = CONST.RIDES[mapId];
      ['down', 'side', 'up'].forEach(function (d) { ['back', 'front'].forEach(function (l) { self.tex('ride_' + ride + '_' + d + '_' + l, A.rideCanvas(ride, d, l)); }); });
      CONST.MOVABLES[mapId].forEach(function (t) { self.tex('mv_' + t, A.blockCanvas(t)); });
      // 점진적 흔적 텍스처 (맵 재질 색, 단계별 몇 가지 변형)
      ['wall', 'floor'].forEach(function (kind) { [1, 2, 3].forEach(function (st) { [0, 1, 2].forEach(function (v) { self.tex('dc_' + mapId + '_' + kind + st + '_' + v, A.decalCanvas(mapId, kind, st, v * 17 + st * 5 + 3)); }); }); });
      this.tex('dc_' + mapId + '_scuff', A.decalCanvas(mapId, 'scuff', 1, 9));
    }

    keep(o) { this.objs.push(o); return o; }

    clearWorld() {
      // 기믹 오브젝트(바닥 효과·경고·청소기)는 별도 목록이라 함께 정리해야 다음 경기/다른 맵에 남지 않는다
      var w = this.world;
      if (w && w.gimmick) { this.gimmickObjs(w.gimmick); if (w.gimmick.roller) w.gimmick.roller.img.destroy(); w.gimmick = null; }
      if (this.cameras && this.cameras.main) this.cameras.main.setScroll(BASE_SX, BASE_SY);
      this.shakeUntil = 0;
      this.tweens.killAll();
      this.time.removeAllEvents();
      this.objs.forEach(function (o) { if (o && o.destroy) o.destroy(); });
      this.objs = [];
      this.pool = { flame: [], fx: [] };
      this.world = null;
    }

    // ------------------------------------------------------------------
    setupWorld(init, myId) {
      this.clearWorld();
      var self = this;
      var parsed = MAPS.parse(init.mapId);
      this.makeMapTextures(init.mapId, parsed);
      var w = this.world = {
        mapId: init.mapId, mode: init.mode, parsed: parsed, W: parsed.W, H: parsed.H,
        walls: parsed.walls, blocks: init.blocks.map(function (r) { return r.slice(); }),
        myId: myId, info: {}, players: {}, balloons: {}, items: {}, blockSprites: [],
        snaps: [], offs: [], lates: [], clockOff: null, interpDelay: null, hist: [], latest: null, me: null, sentDir: -1,
        furn: [], furnByPos: {}, gimmick: null, lastCount: null, ended: false,
        rideType: CONST.RIDES[init.mapId], movables: {}, movTypes: init.movTypes || {}, floats: {},
        // 점진적 흔적: 칸별 단계(최대 3) + 스프라이트(단계 올라가면 텍스처만 교체) / 정적 레이어(밀린 자국·파편)
        dWall: {}, dFloor: {}, dCount: 0, breakNear: {}, staticN: 0
      };
      init.players.forEach(function (p) { w.info[p.id] = p; });

      // 저사양 최적화: 배경은 CSS, 바닥·테두리·구조물·바닥 흔적은 한 장의 정적 레이어(RenderTexture)에 모아 그린다.
      // 매 프레임 그리는 이미지 수가 구조물 수(약 100개)에서 1장으로 줄고, 구조물이 부서지거나 밀릴 때만 다시 그린다.
      var sg = document.getElementById('screen-game'); if (sg) sg.setAttribute('data-map', init.mapId);
      this.cameras.main.setBackgroundColor(A.MAP_THEME[init.mapId].bg1); // 단색 배경 (무늬 없이 가볍게)
      w.LX = MX - A.FRAME_PAD; w.LY = MY - A.FRAME_PAD - 50; // 맨 윗줄 구조물이 위로 솟는 높이만큼 여유
      w.layer = this.keep(this.add.renderTexture(w.LX, w.LY, A.MW + A.FRAME_PAD * 2, A.MH + A.FRAME_PAD * 2 + 58).setOrigin(0, 0).setDepth(-900));
      w.marks = this.make.renderTexture({ x: 0, y: 0, width: A.MW, height: A.MH }, false); // 밀린 자국·파편 누적 (화면에는 레이어를 통해서만 표시)
      this.objs.push(w.marks);
      if (!this.stamp) this.stamp = this.make.image({ x: 0, y: 0, key: 'balloon', add: false });
      w.layerDirty = true; w.layerAt = 0;

      // 고정 가구 (바닥 접촉 Y 기준 깊이 정렬)
      parsed.furniture.forEach(function (f, i) {
        var vh = f.vh || f.h; // 그림 높이(칸): 2x2 구조물은 바닥 1줄 + 뒤쪽 1줄 높이
        var key = 'f_' + f.type + '_' + f.w + 'x' + vh + '_' + (i % 2);
        var c = self.textures.exists(key) ? null : A.furnitureCanvas(f.type, f.w, vh, i % 2);
        if (c) self.tex(key, c);
        var src = self.textures.get(key).getSourceImage();
        // 기울어짐 연출을 위해 기준점을 바닥 중앙에 둠 (화면 위치는 이전과 동일)
        var img = self.keep(self.add_image(MX + f.x * T - src.footX + src.logicalW / 2, MY + (f.y + f.h) * T, key)
          .setOrigin(0.5, src.footY / src.logicalH).setScale(1 / R).setDepth(MY + (f.y + f.h - 0.3) * T)); // 바닥 아래 끝 기준 앞뒤 정렬: 뒤쪽 줄의 캐릭터·물풍선은 구조물 뒤로 가려짐
        var fo = { img: img, f: f, x0: img.x, tilt: 0, breaks: 0 };
        for (var fy = f.y; fy < f.y + f.h; fy++) for (var fx = f.x; fx < f.x + f.w; fx++) w.furnByPos[fx + ',' + fy] = fo;
        w.furn.push(fo);
      });

      // 파괴 가능 구조물(고정) 텍스처 준비 — 화면에는 정적 레이어로 그림
      parsed.blockTypes.slice(0, parsed.propStart + parsed.propTypes).forEach(function (b) { if (!self.textures.exists('b_' + b)) self.tex('b_' + b, A.blockCanvas(b)); });
      w.clSet = {}; parsed.clusterCells.forEach(function (c) { w.clSet[c[0] + ',' + c[1]] = c[2]; }); // 여러 칸 구조물의 원래 칸 (몇 번째 칸인지 계산용)
      w.staticRT = w.marks;

      // 환경 효과: 카페 커피머신의 김 / 크리스마스 벽난로 불빛 (캐릭터·이동 공간을 가리지 않도록 낮은 투명도)
      var srcType = { cafe: ['cf_coffee'], xmas: ['xm_fireplace'] }[init.mapId];
      if (srcType) {
        var sources = parsed.furniture.filter(function (f) { return srcType.indexOf(f.type) >= 0; });
        this.time.addEvent({ delay: 900, loop: true, callback: function () {
          if (G.gfx === 'low' || !self.world || !sources.length) return;
          var f = sources[Math.floor(Math.random() * sources.length)];
          var sx = MX + (f.x + f.w / 2) * T + (Math.random() - 0.5) * f.w * 16;
          var sy = MY + (f.y + f.h - (f.vh || f.h)) * T - (A.FURN_H[f.type] || 16) + 8;
          var puff = self.add.image(sx, sy, init.mapId === 'cafe' ? 'fx_puff' : 'fx_spark').setScale(0.6 / R).setAlpha(0).setDepth(MY + (f.y + f.h) * T + 1);
          self.tweens.add({ targets: puff, y: sy - 18, alpha: { from: 0.4, to: 0 }, scale: 1.2 / R, duration: 1400, ease: 'Sine.out', onComplete: function () { puff.destroy(); } });
        } });
      }

      // 크리스마스 트리 전구 반짝임: 트리 그림 위에 전구 빛만 덧그림 (약 12fps, 그래픽 '낮음'이면 꺼진 전구 그림 그대로)
      var trees = init.mapId === 'xmas' && A.MAPART && A.MAPART.treeBulbs ? w.furn.filter(function (fo) { return fo.f.type === 'xm_tree'; }) : [];
      if (trees.length) {
        var TB = A.MAPART.treeBulbs(), tg = this.add.graphics(), t0 = performance.now();
        tg.setDepth(trees[0].img.depth + 0.0001); this.objs.push(tg);
        var col = function (h) { return parseInt(h.slice(1), 16); };
        var drawTB = function () {
          tg.clear();
          if (G.gfx === 'low') return;
          var ms = performance.now() - t0;
          trees.forEach(function (fo) {
            var TF = A.MAPART.TREE_TF, ox = MX + fo.f.x * T + TF.tx + (fo.img.x - fo.x0), oy = MY + (fo.f.y + fo.f.h - (fo.f.vh || fo.f.h)) * T + TF.ty; // xm_tree 그림 배치(TREE_TF)와 같은 좌표
            TB.forEach(function (b) {
              var v = 0.5 + 0.5 * Math.sin(ms * b.f + b.p), x = ox + b.u * TF.sx, y = oy + b.v * TF.sy, c = col(b.c);
              tg.fillStyle(c, 0.10 + 0.30 * v * v); tg.fillCircle(x, y, 4.5 + 2 * v); // 은은한 빛
              tg.fillStyle(c, 0.35 + 0.65 * v); tg.fillCircle(x, y, 2.7);
              tg.fillStyle(0xFFFFFF, 0.25 + 0.6 * v); tg.fillCircle(x - 0.8, y - 0.9, 0.9);
            });
          });
        };
        drawTB();
        this.time.addEvent({ delay: 80, loop: true, callback: drawTB });
      }

      // 이동형 구조물
      (init.snap.mv || []).forEach(function (m) { self.makeMovable(m[0], m[1], m[2]); });

      // 플레이어
      init.players.forEach(function (p) { self.makePlayer(p); });
      // 화염 (재동기화)
      (init.flames || []).forEach(function (f) { self.spawnFlame(f[0], f[1], 'center', 0, f[2]); });
      this.onSnap(init.snap);
      var mine = init.snap.p.find(function (p) { return p.id === myId; });
      w.me = mine ? { x: mine.x, y: mine.y } : null;
    }

    add_image(x, y, key) { return this.add.image(x, y, key); }

    // 파괴 가능 고정 구조물 텍스처 키: 대형·중형(위치 고정)은 같은 종류 이웃과 이어지는 오토타일
    blockKey(x, y) {
      var w = this.world, bt = w.blocks[y][x], kind = w.parsed.blockTypes[bt];
      if (A.NEW_CLUSTERS[kind]) { // 책상·화이트보드·매대·카페 테이블: 원래 레이아웃 기준 몇 번째 칸인지로 그림 조각을 고름
        var len = A.NEW_CLUSTERS[kind].len, idx = 0;
        while (w.clSet[(x - idx - 1) + ',' + y] === kind) idx++;
        idx = idx % len;
        var nkey = 'n_' + kind + '_' + idx;
        if (!this.textures.exists(nkey)) this.tex(nkey, A.clusterPieceCanvas(kind, idx));
        return nkey;
      }
      if (bt < w.parsed.smallBlockTypes || A.CLUSTER_KINDS.indexOf(kind) < 0) return 'b_' + kind;
      var same = function (nx, ny) { return nx >= 0 && ny >= 0 && nx < w.W && ny < w.H && w.blocks[ny][nx] === bt; };
      var mask = (same(x, y - 1) ? 1 : 0) | (same(x + 1, y) ? 2 : 0) | (same(x, y + 1) ? 4 : 0) | (same(x - 1, y) ? 8 : 0);
      var v = (x * 7 + y * 3) % 4, key = 'c_' + kind + '_' + mask + '_' + v;
      if (!this.textures.exists(key)) this.tex(key, A.clusterCanvas(kind, mask, x * 31 + y * 17));
      return key;
    }

    makeBlock(x, y, type) {
      var w = this.world;
      var key = 'b_' + w.parsed.blockTypes[type];
      var src = this.textures.get(key).getSourceImage();
      var img = this.add.image(MX + x * T - src.footX, MY + (y + 1) * T - src.footY, key).setOrigin(0, 0).setScale(1 / R).setDepth(-845 + y * 0.01);
      this.objs.push(img);
      return img;
    }

    makeMovable(id, x, y) {
      var w = this.world, type = w.movTypes[id] || CONST.MOVABLES[w.mapId][0], key = 'mv_' + type;
      if (!this.textures.exists(key)) this.tex(key, A.blockCanvas(type));
      var src = this.textures.get(key).getSourceImage();
      w.movables[id] = { id: id, x: x, y: y, type: type, key: key, fx: src.footX, fy: src.footY, moving: false };
      w.layerDirty = true;
    }
    // 잠깐 쓰는 구조물 스프라이트 (밀리는 중·부서지는 중에만 존재)
    tempStructure(key, x, y) {
      var src = this.textures.get(key).getSourceImage();
      var img = this.add.image(MX + x * T - src.footX, MY + (y + 1) * T - src.footY, key).setOrigin(0, 0).setScale(1 / R).setDepth(MY + (y + 1) * T);
      this.objs.push(img);
      return img;
    }
    dropTemp(img) { var i = this.objs.indexOf(img); if (i >= 0) this.objs.splice(i, 1); img.destroy(); }
    placeMovable(m, x, y, tween) {
      var self = this, w = this.world, ox = m.x, oy = m.y;
      m.x = x; m.y = y;
      if (!tween) { w.layerDirty = true; return; }
      if (m.tmp) { this.tweens.killTweensOf(m.tmp); this.dropTemp(m.tmp); }
      m.moving = true; w.layerDirty = true; // 레이어에서 빼고 임시 스프라이트로 미끄러지는 모습
      var img = m.tmp = this.tempStructure(m.key, ox, oy);
      this.tweens.add({ targets: img, x: MX + x * T - m.fx, y: MY + (y + 1) * T - m.fy, duration: 170, ease: 'Quad.out', onUpdate: function () { img.setDepth(-845 + (img.y + m.fy) * 0.0001); },
        onComplete: function () { if (m.tmp === img) m.tmp = null; self.dropTemp(img); m.moving = false; if (self.world === w) w.layerDirty = true; } });
    }
    // 정적 레이어 다시 그리기: 테두리 → 바닥 → 바닥 흔적 → 자국·파편 → 구조물(아래 줄일수록 나중에)
    redrawLayer() {
      var w = this.world, L = w.layer, st = this.stamp, LX = w.LX, LY = w.LY;
      L.clear();
      L.drawFrame('frame_' + w.mapId, undefined, MX - A.FRAME_PAD - LX, MY - A.FRAME_PAD - LY);
      L.drawFrame('floor_' + w.mapId, undefined, MX - LX, MY - LY);
      for (var k in w.dFloor) {
        var d = w.dFloor[k];
        st.setTexture(d.key).setOrigin(0.5, 0.5).setScale(1 / R).setAlpha(0.85);
        L.draw(st, px(d.x) - LX, py(d.y) - LY);
      }
      st.setAlpha(1);
      L.draw(w.marks, MX - LX, MY - LY);
      var list = [], x, y;
      for (y = 0; y < w.H; y++) for (x = 0; x < w.W; x++) if (w.blocks[y][x] !== null && !(w.breaking && w.breaking[y * w.W + x])) list.push({ key: this.blockKey(x, y), x: x, y: y });
      for (var id in w.movables) { var m = w.movables[id]; if (!m.moving) list.push({ key: m.key, x: m.x, y: m.y }); }
      list.sort(function (a, b) { return a.y - b.y || a.x - b.x; });
      st.setOrigin(0, 0).setScale(1 / R);
      for (var i = 0; i < list.length; i++) {
        var it = list[i], src = this.textures.get(it.key).getSourceImage();
        st.setTexture(it.key);
        L.draw(st, MX + it.x * T - src.footX - LX, MY + (it.y + 1) * T - src.footY - LY);
      }
      this.furnOccluders(list);
      w.cellItem = {}; for (var ci = 0; ci < list.length; ci++) w.cellItem[list[ci].x + ',' + list[ci].y] = list[ci];
      this.clearCharOccluders();
      w.layerDirty = false; w.layerAt = performance.now();
    }
    // 캐릭터 바로 앞줄(아래 칸)의 상자·입체 물건·밀기 물건은 캐릭터보다 앞에 한 번 더 그려, 뒷줄에 선 캐릭터의 발이 앞 물건 뒤로 숨게 함
    // (맵 전체를 낱개 그림으로 만들지 않고, 캐릭터 주변 몇 칸만 덧그려 가볍게)
    clearCharOccluders() {
      var w = this.world, self = this;
      for (var k in (w.cocc || {})) self.dropTemp(w.cocc[k]);
      w.cocc = {};
    }
    updateCharOccluders() {
      var w = this.world, self = this;
      if (!w.cellItem) return;
      var need = {};
      for (var id in w.players) {
        var pv = w.players[id];
        if (pv.rx == null || !pv.cont.visible) continue;
        var cx = Math.round(pv.rx), rows = [Math.floor(pv.ry) + 1, Math.round(pv.ry) + 1];
        for (var ri = 0; ri < 2; ri++) for (var x = cx - 1; x <= cx + 1; x++) {
          var k = x + ',' + rows[ri];
          if (w.cellItem[k]) need[k] = w.cellItem[k];
        }
      }
      w.cocc = w.cocc || {};
      for (var k2 in w.cocc) if (!need[k2]) { self.dropTemp(w.cocc[k2]); delete w.cocc[k2]; }
      for (var k3 in need) {
        if (w.cocc[k3]) continue;
        var it = need[k3], src = this.textures.get(it.key).getSourceImage();
        var img = this.add.image(MX + it.x * T - src.footX, MY + (it.y + 1) * T - src.footY, it.key).setOrigin(0, 0).setScale(1 / R).setDepth(MY + (it.y + 0.2) * T);
        this.objs.push(img); w.cocc[k3] = img;
      }
    }
    // 고정 구조물 바로 앞줄의 상자·밀기 물건은 구조물 그림 위에 한 번 더 그려, 구조물 아랫부분이 앞 상자 뒤로 숨게 함
    furnOccluders(list) {
      var w = this.world, self = this;
      (w.occ || []).forEach(function (o) { self.dropTemp(o); });
      w.occ = [];
      if (!w.furnFront) {
        w.furnFront = {};
        w.furn.forEach(function (fo) {
          var f = fo.f, fy = f.y + f.h;
          if (fy >= w.H) return;
          for (var x = f.x - 1; x <= f.x + f.w; x++) {
            if (x < 0 || x >= w.W || w.furnByPos[x + ',' + fy]) continue;
            var k = x + ',' + fy, d = fo.img.depth + 0.001;
            if (!w.furnFront[k] || w.furnFront[k] < d) w.furnFront[k] = d;
          }
        });
      }
      list.forEach(function (it) {
        var d = w.furnFront[it.x + ',' + it.y];
        if (d === undefined) return;
        var src = self.textures.get(it.key).getSourceImage();
        var img = self.add.image(MX + it.x * T - src.footX, MY + (it.y + 1) * T - src.footY, it.key).setOrigin(0, 0).setScale(1 / R).setDepth(d);
        self.objs.push(img); w.occ.push(img);
      });
    }

    makePlayer(p) {
      var w = this.world;
      var cont = this.add.container(0, 0);
      var shadow = this.add.image(0, 2, 'shadow').setScale(1 / R);
      // 팀 마커는 미리 색칠한 텍스처 사용 (Canvas 렌더러는 틴트를 지원하지 않음)
      var ring = this.add.image(0, 2, p.team ? 'ring_' + p.team : 'ring').setScale(1 / R).setVisible(!!p.team); // 팀전에서만 팀 색 링
      var bodyImg = this.add.image(0, 1, 'mm_b0_idle').setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE);
      var eyesImg = this.add.image(0, 1, 'mme_normal').setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE);
      var umbrella = this.add.image(23, -34, 'um_closed').setScale(0.72 / R).setVisible(false); // 몸 뒤에 접힌 우산
      var bubble = this.add.image(0, -24, 'bubble').setScale(1 / R).setVisible(false);
      var ice = this.add.image(0, 1, 'ice').setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE).setVisible(false); // 동결 얼음
      var stars = [0, 1, 2].map(function () { return this.add.image(0, 0, 'dzstar').setScale(1 / R).setVisible(false); }, this);
      var rk = 'ride_' + w.rideType + '_down_';
      var rideBack = this.add.image(0, 1, rk + 'back').setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE).setVisible(false);
      var rideFront = this.add.image(0, 1, rk + 'front').setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE).setVisible(false);
      var band = p.team ? this.add.image(0, 1, 'band_' + p.team).setOrigin(0.5, 60.8 / A.CH_H).setScale(CHAR_SCALE) : null; // 팀전 머리띠 (몸통과 함께 움직임)
      cont.add([shadow, ring, umbrella, rideBack, bodyImg, eyesImg].concat(band ? [band] : []).concat([rideFront, ice, bubble]).concat(stars));
      // 닉네임: 배경 없이 외곽선 글자로 머리 위에 (나는 노랑, 팀전은 팀 색, 그 외 흰색)
      var labCol = p.id === w.myId ? '#FFE45C' : p.team ? ({ A: '#FF6B6B', B: '#5AA8FF', C: '#5BD16E' }[p.team] || '#FFFFFF') : '#FFFFFF'; // 팀전: 진한 팀 색
      var label = this.add.text(0, 0, p.nick, {
        fontFamily: 'Jua, Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', fontSize: '14px', resolution: 2,
        color: labCol, stroke: '#3A2C55', strokeThickness: 4
      }).setOrigin(0.5, 1).setDepth(9000);
      var timer = this.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '14px', fontStyle: 'bold', color: '#1E7FD0', stroke: '#FFFFFF', strokeThickness: 4, resolution: 2 }).setOrigin(0.5, 1).setDepth(9002).setVisible(false);
      var arrow = null;
      if (p.id === w.myId) {
        arrow = this.add.image(0, 0, 'arrow').setScale(1 / R).setDepth(9001);
      }
      [cont, label, timer].forEach(this.keep.bind(this));
      if (arrow) this.objs.push(arrow);
      w.players[p.id] = {
        id: p.id, info: p, cont: cont, body: bodyImg, eyes: eyesImg, band: band, stars: stars, sq: { x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0 }, hop: 0, rideBack: rideBack, rideFront: rideFront, shadow: shadow, ring: ring, umbrella: umbrella, bubble: bubble, ice: ice, label: label, timer: timer, arrow: arrow,
        rx: null, ry: null, lastX: 0, lastY: 0, facing: 2, state: 'alive', walkT: 0, moving: false,
        blinkAt: 2000 + Math.random() * 3000, deadAt: 0, winner: false, trapLeft: 0, inv: 0
      };
    }

    // ------------------------------------------------------------------
    onSnap(s) {
      var w = this.world, self = this;
      // 도착 시각이 아니라 서버가 보낸 시각(s.t)으로 줄 세움: 네트워크가 들쭉날쭉해도 간격이 고르게 유지됨
      var arr = performance.now(), off = arr - s.t;
      w.offs.push(off); if (w.offs.length > 60) w.offs.shift();
      var mo = Infinity; for (var oi = 0; oi < w.offs.length; oi++) if (w.offs[oi] < mo) mo = w.offs[oi];
      if (w.clockOff == null || mo < w.clockOff || w.offs.length >= 60) w.clockOff = mo; // 가장 빨리 도착한 경우 기준 (최근 3초 창)
      var lateMs = off - w.clockOff; // 이번 상태가 평소보다 늦게 온 정도
      w.lates.push(lateMs); if (w.lates.length > 60) w.lates.shift();
      var sl = w.lates.slice().sort(function (a, b) { return a - b; }), p90 = sl[Math.floor(sl.length * 0.9)] || 0;
      var want = Math.max(CFG.INTERP_DELAY_MS, Math.min(260, 1000 / CFG.SNAPSHOT_RATE + 20 + p90)); // 따라가는 지연: 기본 0.1초, 흔들리면 최대 0.26초까지 자동으로 늘림
      w.interpDelay = w.interpDelay == null ? want : (want > w.interpDelay ? want : w.interpDelay + (want - w.interpDelay) * 0.05);
      if (w.lastArr) { var gap = arr - w.lastArr; w.gapMax = Math.max(w.gapMax || 0, gap); }
      w.lastArr = arr; w.lastSnapAt = arr;
      w.snaps.push({ st: s.t, s: s });
      if (w.snaps.length > 40) w.snaps.shift();
      w.latest = s;
      // 플레이어 상태
      s.p.forEach(function (ps) {
        var pv = w.players[ps.id];
        if (!pv) return;
        if (ps.s === 'dead' && pv.state !== 'dead') { pv.deadAt = performance.now(); }
        if (ps.s === 'trapped' && pv.state !== 'trapped') pv.trapAt0 = performance.now();
        if (ps.s === 'alive' && pv.state === 'trapped') pv.reliefUntil = performance.now() + 500; // 구출/압정 탈출: 눈웃음 0.5초
        if (pv.wasStun && !ps.st && ps.s === 'alive') self.setFace(pv, 'angry', 900); // 기절에서 깨어나면 잠깐 화난 눈
        pv.wasStun = ps.st > 0;
        pv.state = ps.s; pv.trapLeft = ps.tl; pv.trapAt = performance.now(); pv.inv = ps.inv; pv.serverFacing = ps.f;
        pv.hasUmbrella = !!ps.um && ps.s !== 'dead';
        pv.riding = !!ps.rd && ps.s !== 'dead';
      });
      // 물풍선 동기화
      var seen = {};
      s.b.forEach(function (b) {
        seen[b[0]] = 1;
        var bs = w.balloons[b[0]];
        if (!bs) bs = self.makeBalloon(b[0], b[1], b[2]);
        bs.explodeAt = performance.now() + b[3];
        if (!bs.moving && (bs.cx !== b[1] || bs.cy !== b[2])) { bs.cx = b[1]; bs.cy = b[2]; bs.img.setPosition(px(b[1]), py(b[2])); }
      });
      Object.keys(w.balloons).forEach(function (id) { if (!seen[id]) self.removeBalloon(id); });
      // 아이템 동기화
      var seenI = {};
      s.it.forEach(function (it) { seenI[it[0]] = 1; var o = w.items[it[0]]; if (!o) self.makeItem(it[0], it[1], it[2], it[3], false, it[4] || 1); else if ((it[4] || 1) !== o.n) self.setItemCount(o, it[4] || 1); });
      Object.keys(w.items).forEach(function (id) { if (!seenI[id]) self.removeItem(id, false); });
      // 이동형 구조물 (서버 확정 위치)
      if (s.mv) {
        var seenM = {};
        s.mv.forEach(function (m) { seenM[m[0]] = 1; var o = w.movables[m[0]]; if (!o) self.makeMovable(m[0], m[1], m[2]); else if (!o.moving && (o.x !== m[1] || o.y !== m[2])) self.placeMovable(o, m[1], m[2], true); });
        Object.keys(w.movables).forEach(function (id) { if (!seenM[id]) { delete w.movables[id]; w.layerDirty = true; } });
      }
      // 기믹
      this.updateGimmick(s.g);
      // 카운트다운
      if (s.ph === 'countdown') {
        var n = Math.ceil(s.cd / 1000);
        if (n !== w.lastCount && n >= 1 && n <= 3) { w.lastCount = n; G.hooks.announce(String(n), null, 'big'); root.CJ_AUDIO.sfx('count'); }
      }
    }

    makeBalloon(id, x, y) {
      var w = this.world;
      var img = this.add.image(px(x), py(y), 'balloon').setOrigin(0.5, 0.82).setScale(0.95 / R).setDepth(py(y) - 1);
      this.objs.push(img);
      var b = w.balloons[id] = { id: id, img: img, cx: x, cy: y, explodeAt: performance.now() + CFG.FUSE_MS, moving: false, born: performance.now() };
      return b;
    }
    removeBalloon(id) {
      var b = this.world.balloons[id];
      if (!b) return;
      this.tweens.killTweensOf(b.img);
      b.img.destroy();
      delete this.world.balloons[id];
    }

    // from/ms: 탈락자 주변으로 흩뿌려지는 아이템 (포물선으로 날아가 착지)
    makeItem(id, x, y, type, pop, n, from, ms) {
      var w = this.world, self = this;
      var img = this.add.image(px(x), py(y) + 4, type === 'ride' ? 'it_ride_' + w.rideType : 'it_' + type).setOrigin(0.5, 0.86).setScale(0.95 / R).setDepth(py(y) - 2);
      this.objs.push(img);
      var it = w.items[id] = { img: img, x: x, y: y, type: type, phase: Math.random() * 6, n: 1, badge: null, flying: false };
      if (n > 1) this.setItemCount(it, n);
      if (from) {
        it.flying = true;
        var sx = px(from[0]), sy = py(from[1]) - 20, tx = px(x), ty = py(y) + 4, o = { t: 0 };
        var h = 46 + Math.random() * 22, dur = Math.max(250, ms || 450);
        img.setPosition(sx, sy).setDepth(9100).setScale(0.6 / R);
        this.tweens.add({ targets: o, t: 1, duration: dur, ease: 'Sine.inOut', onUpdate: function () {
          img.setPosition(sx + (tx - sx) * o.t, sy + (ty - sy) * o.t - Math.sin(o.t * Math.PI) * h).setScale((0.6 + 0.35 * o.t) / R);
        }, onComplete: function () {
          it.flying = false; img.setDepth(py(y) - 2);
          self.tweens.add({ targets: img, scaleY: 0.75 / R, duration: 80, yoyo: true }); // 통통 착지
        } });
        return;
      }
      if (pop) { img.setScale(0.2 / R); this.tweens.add({ targets: img, scale: 0.95 / R, duration: 260, ease: 'Back.out' }); }
    }
    setItemCount(it, n) {
      it.n = n;
      if (n <= 1) { if (it.badge) { it.badge.destroy(); it.badge = null; } return; }
      if (!it.badge) {
        it.badge = this.add.text(0, 0, '', { fontFamily: 'sans-serif', fontSize: '12px', fontStyle: 'bold', color: '#FFFFFF', backgroundColor: 'rgba(255,111,145,0.95)', padding: { x: 4, y: 1 } }).setOrigin(0.5).setDepth(9060);
        this.objs.push(it.badge);
      }
      it.badge.setText('×' + n);
    }
    removeItem(id, sparkle) {
      var it = this.world.items[id];
      if (!it) return;
      if (sparkle) this.burst(px(it.x), py(it.y) - 10, 'spark', 5, 0xFFFFFF);
      this.tweens.killTweensOf(it.img);
      it.img.destroy();
      if (it.badge) it.badge.destroy();
      delete this.world.items[id];
    }

    // ------------------------------------------------------------------
    onEvents(evs) {
      var w = this.world, self = this, me = w.myId, AU = root.CJ_AUDIO, M = MSG.maps[w.mapId];
      evs.forEach(function (e) {
        switch (e.e) {
          case 'start':
            G.hooks.announce(MSG.countdown[3], M.start, 'big', 'info');
            AU.sfx('go');
            break;
          case 'place': {
            var b = w.balloons[e.id] || self.makeBalloon(e.id, e.x, e.y);
            b.img.setScale(0.5 / R);
            self.tweens.add({ targets: b.img, scale: 0.95 / R, duration: 280, ease: 'Back.out' });
            var pv = w.players[e.owner]; if (pv) { pv.hop = 220; self.squash(pv, 0, 1, 1.4); } // 물풍선 설치: 몸이 순간적으로 들썩
            AU.sfx('place');
            break;
          }
          case 'boom':
            self.removeBalloon(e.id);
            self.explode(e);
            self.boomMarks(e);
            AU.sfx('boom');
            break;
          case 'block': {
            var bt = w.blocks[e.y][e.x], bkey = bt !== null ? self.blockKey(e.x, e.y) : null;
            w.blocks[e.y][e.x] = null; w.layerDirty = true;
            if (bt !== null && G.gfx !== 'low') { // 부서지는 순간만 임시 스프라이트로 납작해지며 사라짐
              var s = self.tempStructure(bkey, e.x, e.y);
              self.tweens.add({ targets: s, alpha: 0, scaleY: 0.4 / R, y: s.y + 14, duration: 180, onComplete: function () { self.dropTemp(s); } });
            }
            self.breakFx(e.x, e.y, w.parsed.blockTypes[e.type]);
            AU.sfx('block');
            break;
          }
          case 'item': if (!w.items[e.id]) self.makeItem(e.id, e.x, e.y, e.type, true, e.n || 1, e.from, e.ms); break;
          case 'itemN': { var iN = w.items[e.id]; if (iN) self.setItemCount(iN, e.n); break; }
          case 'scatter': if (e.n) { self.burst(px(e.x), py(e.y) - 20, 'star', 6, null); AU.sfx('pickup'); } break;
          case 'itemGone': self.removeItem(e.id, false); break;
          case 'itemKick': { // 보유 한도가 찬 아이템을 발로 참
            var ik = w.items[e.id];
            if (ik) { ik.x = e.to[0]; ik.y = e.to[1]; ik.tweening = true; self.tweens.add({ targets: ik.img, x: px(e.to[0]), y: py(e.to[1]) + 4, duration: 180, ease: 'Quad.out', onComplete: function () { ik.tweening = false; ik.img.setDepth(py(ik.y) - 2); } }); }
            break;
          }
          case 'pickup': {
            self.removeItem(e.id, true);
            if (e.type === 'ride' && w.players[e.pid]) w.players[e.pid].hopUntil = performance.now() + 500; // 통통 뛰며 탑승
            if (e.pid === me) AU.sfx('pickup');
            if (w.players[e.pid]) self.setFace(w.players[e.pid], 'joy', 300); // 획득: 짧은 눈웃음
            break;
          }
          case 'rideBreak':
            if (w.players[e.pid]) self.setFace(w.players[e.pid], 'surprised', 300);
            self.rideBreakFx(e.pid, e.x, e.y);
            if (w.players[e.pid]) w.players[e.pid].riding = false;
            AU.sfx('helmet');
            if (e.pid === me) self.shake(3.5, 170);
            break;
          case 'mmove': { var mo = w.movables[e.id]; if (mo) self.placeMovable(mo, e.to[0], e.to[1], true); self.scuff(e.from, e.to); AU.sfx('push'); break; }
          case 'mbump': break; // (저사양 최적화) 막힌 구조물 흔들림 연출 생략
          case 'mbreak': { // 가벼운 소품이 물줄기에 부서짐
            var mbk = w.movables[e.id];
            if (mbk) {
              delete w.movables[e.id]; w.layerDirty = true;
              if (mbk.tmp) { self.tweens.killTweensOf(mbk.tmp); self.dropTemp(mbk.tmp); }
              if (G.gfx !== 'low') { var mi = self.tempStructure(mbk.key, mbk.x, mbk.y); self.tweens.add({ targets: mi, alpha: 0, scaleY: 0.4 / R, y: mi.y + 14, duration: 180, onComplete: function () { self.dropTemp(mi); } }); }
            }
            self.breakFx(e.x, e.y, e.type);
            AU.sfx('block');
            break;
          }
          case 'mgone': { if (w.movables[e.id]) { delete w.movables[e.id]; w.layerDirty = true; } break; }
          case 'trap':
            AU.sfx('trap');
            break;
          case 'rescue': // 물막이 터지며 구조자·구조된 캐릭터 모두 눈웃음 0.5초
            if (w.players[e.by]) self.setFace(w.players[e.by], 'joy', 500);
            AU.sfx('rescue');
            self.burstAtPlayer(e.pid, 'drop', 10);
            break;
          case 'escape':
            if (w.players[e.pid]) w.players[e.pid].reliefUntil = performance.now() + 500;
            AU.sfx(e.flat ? 'flat' : 'escape');
            self.burstAtPlayer(e.pid, 'drop', 10);
            break;
          case 'flat': { var fv = w.players[e.pid]; if (fv) { fv.flatAt = performance.now() + CFG.INTERP_DELAY_MS; } if (!e.escape) AU.sfx('flat'); break; }
          case 'flatEnd': { var fe = w.players[e.pid]; if (fe) { fe.hop = 220; self.stretch(fe, 0, 1, 3.2); self.setFace(fe, 'surprised', 500); } AU.sfx('unflat'); break; }
          case 'wallhit': { self.wallMark(e.x, e.y, e.dx, e.dy, 1); if (e.pid === me) self.shake(3, 160); break; }
          case 'rpush': { var rp = w.players[e.pid]; if (rp) { self.squash(rp, e.dx, e.dy, 3); self.setFace(rp, 'surprised', 500); } if (e.pid === me) self.shake(2, 110); break; }
          case 'elim':
            self.burst(px(e.x), py(e.y) - 22, 'drop', 14, null);
            if (e.pid === me) { G.hooks.announce(MSG.eliminated); G.hooks.onSpectate(); } // 본인에게만 '탈락!'
            AU.sfx('elim');
            break;
          case 'umbrella': self.umbrellaPop(e.pid); if (w.players[e.pid]) self.setFace(w.players[e.pid], 'surprised', 300); AU.sfx('umbrella'); break;
          case 'use': {
            var uv = w.players[e.pid];
            if (e.slot) { AU.sfx('coupon'); if (uv && (e.slot === 1 || e.slot === 3)) self.setFace(uv, 'angry', 500); } // 공격 쿠폰: 공격적인 눈
            else if (e.type === 'glove') { self.glovePunch(e.pid, e.x, e.y); AU.sfx('poing'); }
            else AU.sfx('use');
            break;
          }
          case 'grab': {
            var gv = w.players[e.pid];
            if (gv) { gv.throwT0 = null; gv.lastArc = null; gv.spin = 0; gv.mixer = e.by === 'mixer'; self.squash(gv, 0, 1, -2.4); }
            var thv = w.players[e.by]; // 던지는 쪽: 팔 없이 몸을 압축했다가 팽창하며 던짐
            if (thv && e.by !== 'mixer') { self.squash(thv, 0, 1, 2.6); self.time.delayedCall(260, function () { if (thv.sq) self.stretch(thv, 0, 1, 2.2); }); }
            AU.sfx('grab');
            break;
          }
          case 'throw': {
            var tv = w.players[e.pid];
            if (tv) { tv.throwT0 = performance.now() + CFG.INTERP_DELAY_MS; tv.throwDir = (e.dx || e.dy) < 0 ? -1 : 1; tv.lastArc = 0; }
            AU.sfx('throw');
            break;
          }
          case 'tbounce': { var bv = w.players[e.pid]; if (bv) { self.squash(bv, 1, 0, 3); bv.throwDir = -(bv.throwDir || 1); } AU.sfx('boing', 0.7); self.burst(px(e.x), py(e.y) - 18, 'star', 4, null); if (e.wall) self.wallMark(Math.round(e.x), Math.round(e.y), e.dx || 0, e.dy || 0, 1); break; }
          case 'stun': { var sv = w.players[e.pid]; if (sv) { sv.stunAt = performance.now() + CFG.INTERP_DELAY_MS; sv.spin = 0; self.squash(sv, 0, 1, 3.5); } AU.sfx('dizzy'); if (e.pid === me) self.shake(4 + Math.random(), 150 + Math.random() * 50); break; }
          case 'piggy': {
            var pa = w.players[e.pid], pb = w.players[e.on];
            if (pb) { self.squash(pb, 0, 1, 2.6); self.setFace(pb, 'surprised', 700); }
            if (pa) { pa.pgAt = performance.now() + CFG.INTERP_DELAY_MS; self.setFace(pa, 'joy', 800); } // 올라탄 쪽(스킬 사용자): 착지 후 눈웃음 0.5초
            if (pb) self.time.delayedCall(300 + CFG.INTERP_DELAY_MS, function () { if (pb.sq) self.squash(pb, 0, 1, 1.4); }); // 착지 순간 아래 마시멜로 0.15초 눌림
            AU.sfx('piggy');
            break;
          }
          case 'piggyEnd': { var pe = w.players[e.pid]; if (pe) { pe.hop = 220; if (e.reason === 'hit' || e.reason === 'fall') self.setFace(pe, 'surprised', 600); } break; }
          case 'roast': {
            var rv = w.players[e.pid];
            if (rv) { self.setFace(rv, 'tense', 400); self.squash(rv, 0, 1, 1.2); } // 구워지는 순간 찡그린 눈
            self.burstAtPlayer(e.pid, 'spark', 7); self.burstAtPlayer(e.pid, 'puff', 4);
            AU.sfx('torch');
            if (e.pid === me) G.hooks.announce(null, MSG.roasted, 'mid', 'warn');
            break;
          }
          case 'bmove': self.moveBalloon(e); break;
          case 'gimmick':
            if ((e.phase === 'wind' || e.phase === 'soon') && MSG.gimmicks[e.id]) G.hooks.announceTop(MSG.gimmicks[e.id]); // 발생 약 1초 전 짧은 문장만 (사전 흔들림·경고선 없음)
            if (e.phase === 'fire') self.gimmickFire(e); // 경고·안내 문구 없음 (연출만)
            break;
          case 'freeze': { var fz = w.players[e.pid]; if (fz) { self.squash(fz, 0, 1, 1.5); } if (e.pid === me) G.hooks.announce(null, MSG.frozen, 'mid', 'info'); break; }
          case 'hurry': G.hooks.announce(null, M.hurry, 'mid', 'warn'); AU.setHurry(true); G.hooks.onHurry(); break;
        }
      });
    }

    explode(e) {
      var self = this;
      var cx = e.x, cy = e.y;
      var maxIn = {};
      e.cells.forEach(function (c) {
        var dx = Math.sign(c[0] - cx), dy = Math.sign(c[1] - cy), d = Math.abs(c[0] - cx) + Math.abs(c[1] - cy);
        var k = dx + ',' + dy;
        if (d > 0 && (!maxIn[k] || maxIn[k] < d)) maxIn[k] = d;
      });
      e.cells.forEach(function (c) {
        var dx = Math.sign(c[0] - cx), dy = Math.sign(c[1] - cy), d = Math.abs(c[0] - cx) + Math.abs(c[1] - cy);
        if (d === 0) { self.spawnFlame(c[0], c[1], 'center', 0, e.ms); return; }
        var ang = dx > 0 ? 0 : dx < 0 ? 180 : dy > 0 ? 90 : -90;
        self.spawnFlame(c[0], c[1], d === maxIn[dx + ',' + dy] ? 'tip' : 'arm', ang, e.ms);
      });
      this.burst(px(cx), py(cy) - 8, 'drop', G.gfx === 'low' ? 3 : 8, null);
    }

    spawnFlame(x, y, kind, ang, ms) {
      var img = this.pool.flame.pop();
      if (!img || !img.scene) { img = this.add.image(0, 0, 'fl_' + kind); this.objs.push(img); }
      img.setTexture('fl_' + kind).setPosition(px(x), py(y)).setAngle(ang).setScale(0.6 / R).setAlpha(1).setVisible(true).setDepth(py(y) - 3);
      var self = this;
      this.tweens.add({ targets: img, scale: 1.02 / R, duration: 90, ease: 'Quad.out' });
      this.tweens.add({ targets: img, alpha: 0, delay: Math.max(0, ms - 170), duration: 170, onComplete: function () { img.setVisible(false); self.pool.flame.push(img); } });
    }

    moveBalloon(e) {
      var b = this.world.balloons[e.id];
      if (!b) return;
      b.moving = true; b.cx = e.to[0]; b.cy = e.to[1];
      this.tweens.killTweensOf(b.img);
      b.img.setScale(0.95 / R);
      var dist = Math.abs(e.to[0] - e.from[0]) + Math.abs(e.to[1] - e.from[1]);
      var dur = e.kind === 'push' ? 200 : 70 * dist + 60;
      var self = this;
      if (e.kind === 'throw') {
        var sx = px(e.from[0]), sy = py(e.from[1]), tx = px(e.to[0]), ty = py(e.to[1]);
        var o = { t: 0 };
        this.tweens.add({ targets: o, t: 1, duration: dur, ease: 'Sine.inOut', onUpdate: function () {
          b.img.setPosition(sx + (tx - sx) * o.t, sy + (ty - sy) * o.t - Math.sin(o.t * Math.PI) * 46);
          b.img.setDepth(9100);
        }, onComplete: function () { b.moving = false; b.img.setDepth(py(b.cy) - 1); self.tweens.add({ targets: b.img, scaleY: 0.75 / R, duration: 70, yoyo: true }); } });
      } else {
        this.tweens.add({ targets: b.img, x: px(e.to[0]), y: py(e.to[1]), duration: dur, ease: e.kind === 'kick' ? 'Quad.out' : 'Sine.inOut',
          onUpdate: function () { b.img.setDepth(b.img.y - 1); }, onComplete: function () { b.moving = false; } });
      }
    }

    burst(x, y, kind, n, tint) {
      if (G.gfx === 'low') n = Math.min(n, 3);
      for (var i = 0; i < n; i++) {
        var img = this.pool.fx.pop();
        if (!img || !img.scene) { img = this.add.image(0, 0, 'fx_' + kind); this.objs.push(img); }
        var tk = kind === 'food' ? 'fx_food_' + (i % FOOD.length) : kind === 'crumb' ? 'fx_crumb_' + (i % CRUMB.length) : kind === 'bean' ? 'fx_bean_' + (i % BEAN.length) : (kind === 'confetti' || (kind === 'star' && !tint)) ? 'fx_' + kind + '_' + (i % PARTY.length) : 'fx_' + kind;
        img.setTexture(tk).setPosition(x, y).setScale((0.6 + Math.random() * 0.5) / R).setAlpha(1).setAngle(Math.random() * 360).setVisible(true).setDepth(9050);
        var a = Math.random() * Math.PI * 2, d = 18 + Math.random() * 26;
        var self = this;
        this.tweens.add({ targets: img, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7 - 10, angle: img.angle + 180, alpha: 0,
          duration: 420 + Math.random() * 260, ease: 'Quad.out', onComplete: function (tw, targets) { targets[0].setVisible(false); self.pool.fx.push(targets[0]); } });
      }
    }
    burstAtPlayer(id, kind, n) {
      var pv = this.world.players[id];
      if (pv && pv.rx != null) this.burst(px(pv.rx), py(pv.ry) - 24, kind, n, null);
    }
    playerText(id, text, color) {
      var w = this.world, pv = w.players[id];
      if (!pv || pv.rx == null) return;
      var n = w.floats[id] = (w.floats[id] || 0) + 1;
      var lift = pv.riding ? (A.RIDE_LIFT[w.rideType] || 0) : 0;
      var t = this.add.text(px(pv.rx), py(pv.ry) - 78 - lift - (n - 1) * 17, text, {
        fontFamily: '"Jua","Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif', fontSize: '15px', fontStyle: 'bold',
        color: color, stroke: '#FFFFFF', strokeThickness: 5, resolution: 2 }).setOrigin(0.5).setDepth(9200);
      this.objs.push(t);
      this.burst(px(pv.rx), py(pv.ry) - 40, 'spark', 3, null);
      this.tweens.add({ targets: t, y: t.y - 22, alpha: { from: 1, to: 0 }, duration: 1500, ease: 'Quad.out', onComplete: function () { t.destroy(); w.floats[id] = Math.max(0, (w.floats[id] || 1) - 1); } });
    }
    floatText(x, y, text, color) {
      var t = this.add.text(px(x), py(y) - 40, text, { fontFamily: 'sans-serif', fontSize: '15px', fontStyle: 'bold', color: color, stroke: '#FFFFFF', strokeThickness: 4 }).setOrigin(0.5).setDepth(9200);
      this.objs.push(t);
      this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, duration: 900, ease: 'Quad.out', onComplete: function () { t.destroy(); } });
    }

    // ---------- 점진적 흔적 (클라이언트 전용, 서버 이벤트로만 결정) ----------
    // 벽(맵 경계·고정 가구) 근처 폭발: 긁힘→금→벗겨짐 / 구조물 파괴: 파편 + 바닥 긁힘 / 밀기: 밀린 자국 / 탈것 벽 충돌: 작은 흠집
    isWallCell(x, y) { var w = this.world; return x < 0 || y < 0 || x >= w.W || y >= w.H || !!w.walls[y][x]; }
    wallMark(x, y, dx, dy, inc) {
      if (this.noWear()) return;
      var w = this.world;
      if (!dx && !dy) return;
      var wx = x + dx, wy = y + dy;
      if (!this.isWallCell(wx, wy)) return;
      var k = wx + ',' + wy + ',' + dx + ',' + dy, d = w.dWall[k];
      if (!d) {
        if (w.dCount >= CFG.DECAL_MAX) return; // 흔적 개수 상한 (저사양 보호)
        w.dCount++;
        // 경계 밖이면 테두리에 걸쳐서, 고정 가구면 그 칸 앞면에 표시
        var ox = MX + x * T + T / 2 + dx * T * 0.62, oy = MY + y * T + T / 2 + dy * T * 0.62 - (dy < 0 ? 6 : 0);
        var outside = wx < 0 || wy < 0 || wx >= w.W || wy >= w.H;
        var fo = outside ? null : w.furnByPos[wx + ',' + wy];
        var depth = outside ? -870 : (fo ? fo.img.depth + 0.005 : -849);
        d = w.dWall[k] = { lv: 0, img: this.keep(this.add.image(ox, oy, 'dc_' + w.mapId + '_wall1_0').setScale(0.7 / R).setAngle(dx ? 90 : 0).setDepth(depth).setAlpha(0.9)) };
      }
      if (d.lv >= 3) return;
      d.lv = Math.min(3, d.lv + (inc || 1));
      d.img.setTexture('dc_' + w.mapId + '_wall' + d.lv + '_' + ((((wx * 7 + wy * 3) % 3) + 3) % 3));
    }
    // 크리스마스 맵: 깨끗한 눈밭 유지 — 바닥 얼룩·바닥 파편·벽 그을림·밀기 긁힘·가구 기울어짐 같은 누적 자국 없음 (순간 효과는 그대로)
    noWear() { return this.world.mapId === 'xmas'; }
    floorMark(x, y) {
      if (this.noWear()) return;
      var w = this.world, k = x + ',' + y, d = w.dFloor[k];
      if (!d) {
        if (w.dCount >= CFG.DECAL_MAX) return;
        w.dCount++;
        d = w.dFloor[k] = { lv: 0, x: x, y: y, key: '' };
      }
      if (d.lv >= 3) return;
      d.lv++;
      d.key = 'dc_' + w.mapId + '_floor' + d.lv + '_' + ((x * 5 + y) % 3);
      w.layerDirty = true;
    }
    boomMarks(e) {
      var self = this;
      e.cells.forEach(function (c) { for (var i = 0; i < 4; i++) { var d = [[1, 0], [-1, 0], [0, 1], [0, -1]][i]; self.wallMark(c[0], c[1], d[0], d[1], 1); } });
    }
    scuff(from, to) {
      if (this.noWear()) return;
      var w = this.world;
      if (!w.staticRT || w.staticN > CFG.STATIC_DRAW_MAX) return;
      w.staticN++;
      var ang = from[0] !== to[0] ? 0 : 90;
      var img = this.make.image({ x: (from[0] + to[0]) / 2 * T + T / 2, y: (from[1] + to[1]) / 2 * T + T / 2, key: 'dc_' + w.mapId + '_scuff', add: false }).setScale(1 / R).setAngle(ang);
      w.staticRT.draw(img); img.destroy(); w.layerDirty = true;
    }
    // 구조물 파괴: 튀는 파편 + 바닥 긁힘 + 근처 고정 가구 흔들림/기울어짐 (반복되면 더 기울어짐)
    breakFx(x, y, type) {
      var w = this.world, self = this;
      var kinds = BLOCK_FX[type] || ['spark'];
      kinds.forEach(function (k, i) { self.burst(px(x), py(y) - 10, k, i ? 4 : 7, k === 'star' ? 1 : null); });
      this.floorMark(x, y);
      if (G.gfx !== 'low') this.debris(x, y, kinds[0]);
      w.furn.forEach(function (fo) {
        var f = fo.f;
        var dx = Math.max(f.x - x, 0, x - (f.x + f.w - 1)), dy = Math.max(f.y - y, 0, y - (f.y + f.h - 1));
        if (dx + dy > 2) return;
        fo.breaks++;
        var target = self.noWear() ? 0 : fo.breaks >= 6 ? 7 : fo.breaks >= 3 ? 3.5 : 0; // 크리스마스: 흔들리기만 하고 기울어진 채 남지 않음
        var sign = ((f.x + f.y) % 2 ? 1 : -1);
        self.tweens.add({ targets: fo.img, angle: sign * (target + 2), duration: 70, yoyo: false, onComplete: function () { self.tweens.add({ targets: fo.img, angle: sign * target, duration: 180, ease: 'Back.out' }); } });
      });
    }
    // 바닥에 남는 파편: 잠깐 튀었다가 1.5초 뒤 정적 레이어에 그려 넣고 스프라이트는 반납 (충돌 없음)
    debris(x, y, kind) {
      var w = this.world, self = this;
      if (!DEBRIS[kind] || !w.staticRT || w.staticN > CFG.STATIC_DRAW_MAX) return;
      for (var i = 0; i < 3; i++) {
        var tk = kind === 'food' ? 'fx_food_' + i : kind === 'crumb' ? 'fx_crumb_' + i : kind === 'bean' ? 'fx_bean_' + i : kind === 'confetti' ? 'fx_confetti_' + i : 'fx_' + kind;
        var a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 16;
        var tx = x * T + T / 2 + Math.cos(a) * d, ty = y * T + T / 2 + Math.sin(a) * d * 0.7 + 8;
        var img = this.add.image(px(x), py(y) - 8, tk).setScale(0.55 / R).setDepth(-860).setAngle(Math.random() * 360);
        (function (img, tx, ty) {
          self.tweens.add({ targets: img, x: MX + tx, y: MY + ty, duration: 300, ease: 'Quad.out', onComplete: function () {
            self.time.delayedCall(1500, function () {
              if (!self.world || self.world !== w || !img.scene) return;
              w.staticN++;
              img.setPosition(tx, ty).setAlpha(0.75);
              if (self.noWear()) { img.destroy(); return; } // 크리스마스: 바닥에 남기지 않고 사라짐
              w.staticRT.draw(img); img.destroy(); w.layerDirty = true;
            });
          } });
        })(img, tx, ty);
      }
    }
    // 화면 흔들림: 직접 관련된 본인에게만, 닉네임·타이머 라벨은 반대로 보정해 고정
    shake(px2, ms) {
      if (G.gfx === 'low') px2 *= 0.6;
      var now = performance.now();
      if (now < (this.shakeUntil || 0) && px2 <= (this.shakeAmp || 0)) return; // 더 약한 흔들림은 무시 (누적 방지)
      this.shakeAmp = px2; this.shakeUntil = now + ms; this.shakeMs = ms;
    }
    // 우산 방어: 펼쳐짐 → 물방울 → 뒤집혀 날아가 사라짐
    // 탈것 파괴: 탈것별 파편이 흩어졌다가 약 1초 뒤 사라짐 (충돌 판정 없음, 조작 지연 없음)
    rideBreakFx(id, ex, ey) {
      var w = this.world, pv = w.players[id], self = this, type = w.rideType;
      var x = pv ? px(pv.rx) : px(ex), y = pv ? py(pv.ry) : py(ey);
      for (var i = 0; i < 3; i++) {
        var key = 'rpiece_' + type + '_' + i;
        if (!this.textures.exists(key)) this.tex(key, A.ridePieceCanvas(type, i));
        var pc = this.add.image(x, y - 10, key).setScale(1 / R).setDepth(y + 5);
        this.objs.push(pc);
        var dx = (i - 1) * 26 + (Math.random() - 0.5) * 10, dy = 8 + Math.random() * 8;
        this.tweens.add({ targets: pc, x: x + dx, y: y + dy, angle: (Math.random() - 0.5) * 200, duration: 420, ease: 'Quad.out' });
        this.tweens.add({ targets: pc, alpha: 0, delay: 750, duration: 250, onComplete: (function (o) { return function () { o.destroy(); }; })(pc) });
      }
      if (type === 'cup') this.burst(x, y - 8, 'drop', G.gfx === 'low' ? 3 : 8, null);
      else this.burst(x, y - 14, 'spark', G.gfx === 'low' ? 3 : 6, null);
    }

    umbrellaPop(id) {
      var pv = this.world.players[id], self = this;
      if (!pv || pv.rx == null) return;
      pv.hasUmbrella = false; pv.umbrella.setVisible(false);
      var x = px(pv.rx), y = py(pv.ry) - 52;
      var u = this.add.image(x, y, 'um_open').setScale(0.4 / R).setDepth(9150);
      this.objs.push(u);
      this.tweens.add({ targets: u, scale: 1 / R, duration: 120, ease: 'Back.out', onComplete: function () {
        self.burst(x, y + 6, 'drop', 8, null);
        self.tweens.add({ targets: u, y: y - 50, x: x + 30, angle: 200, alpha: 0, scaleY: -0.8 / R, duration: 520, ease: 'Quad.in', onComplete: function () { u.destroy(); } });
      } });
      this.setFace(pv, 'surprised', 500);
    }
    // 권투장갑: 마시멜로 쪽에서 빨간 장갑이 튀어나와 물풍선을 밀어냄 (캐릭터에는 판정 없음)
    glovePunch(id, bx, by) {
      var pv = this.world.players[id], self = this;
      if (!pv || pv.rx == null || bx == null) return;
      var dx = Math.sign(bx - Math.round(pv.rx)), dy = Math.sign(by - Math.round(pv.ry));
      var sx = px(pv.rx) + dx * 10, sy = py(pv.ry) - 20 + dy * 6;
      var gl = this.add.image(sx, sy, 'glove').setScale(0.5 / R).setAngle(dx < 0 ? 180 : dy < 0 ? -90 : dy > 0 ? 90 : 0).setDepth(9120);
      this.objs.push(gl);
      this.tweens.add({ targets: gl, x: sx + dx * 26, y: sy + dy * 22, scale: 1 / R, duration: 90, ease: 'Back.out', yoyo: true, hold: 80, onComplete: function () { gl.destroy(); } });
      this.squash(pv, dx, dy, 1.6);
    }

    // ---------- 후반전 맵별 기믹 연출 (서버 상태·이벤트 기반, 경고선·경고 문구 없음) ----------
    gimmickObjs(st) { var self = this; st.objs.forEach(function (o) { self.tweens.killTweensOf(o); o.destroy(); }); st.objs = []; if (st.shook) { st.shook.forEach(function (f) { self.tweens.killTweensOf(f.img); f.img.x = f.x0; f.img.setAngle(f.ang0 || 0); }); st.shook = null; } }
    deviceOf(id, at) { var w = this.world; return w.furn.find(function (fo) { return fo.f.device === id && (!at || (fo.f.x === at[0] && fo.f.y === at[1])); }); }
    // 예고(windup): 장치만 덜덜 흔들림 + 장치별 작은 연출
    deviceWind(id, ms, at) {
      var fo = this.deviceOf(id, at), self = this, st = this.world.gimmick || (this.world.gimmick = { objs: [], key: '' });
      if (!fo) return;
      st.shook = st.shook || [];
      if (!st.shook.some(function (o) { return o.img === fo.img; })) st.shook.push({ img: fo.img, x0: fo.x0, ang0: fo.img.angle });
      var reps = Math.max(2, Math.round(ms / 90));
      this.tweens.add({ targets: fo.img, x: fo.x0 + 2.5, duration: 45, yoyo: true, repeat: reps, onComplete: function () { fo.img.x = fo.x0; } });
      var cx = MX + (fo.f.x + fo.f.w / 2) * T, cy = MY + fo.f.y * T - 6;
      if (G.gfx === 'low') return;
      var kind = { copier: 'paper', dispenser: 'drop', fridge: 'snow', soda: 'drop', mixer: 'puff', oven: 'puff' }[id];
      var t = this.time.addEvent({ delay: 220, repeat: Math.floor(ms / 220) - 1, callback: function () { if (self.world) self.burst(cx, cy, kind, 2, kind === 'snow' ? 1 : null); } });
      void t;
    }
    updateGimmick(g) {
      var w = this.world, self = this;
      if (!g) return;
      var st = w.gimmick || (w.gimmick = { objs: [], key: '' });
      // 거대 눈덩이: 지름 3칸, 서버 위치를 부드럽게 따라감
      if (g.roller) {
        var ro = st.roller;
        if (!ro || !ro.img.scene) {
          var sc = g.roller[4] * T / 60 / R * 1.05; // 지름 size칸
          ro = st.roller = { img: this.add.image(px(g.roller[0]), py(g.roller[1]), 'snowball').setOrigin(0.5, 0.6).setScale(sc), x: g.roller[0], y: g.roller[1], spin: 0 };
          this.objs.push(ro.img);
          root.CJ_AUDIO.sfx('snowball');
        }
        ro.tx = g.roller[0]; ro.ty = g.roller[1]; ro.dx = g.roller[2]; ro.dy = g.roller[3];
      } else if (st.roller) {
        var old = st.roller.img; st.roller = null;
        this.burst(old.x, old.y - 10, 'snow', G.gfx === 'low' ? 5 : 16, 1);
        this.tweens.add({ targets: old, alpha: 0, scaleX: old.scaleX * 1.3, scaleY: old.scaleY * 0.4, duration: 260, onComplete: function () { old.destroy(); } });
      }
      st.g = g;
    }
    // 장치 위치 기준 주변 칸에 효과 타일을 잠깐 표시
    flashTiles(cells, key, ms) {
      var self = this;
      cells.forEach(function (c, i) {
        var t = self.add.image(px(c[0]), py(c[1]), key).setScale(0.5 / R).setDepth(py(c[1]) - 2).setAlpha(0.95);
        self.objs.push(t);
        self.tweens.add({ targets: t, scale: 1 / R, duration: 120, delay: i * 8, ease: 'Back.out' });
        self.tweens.add({ targets: t, alpha: 0, delay: ms - 160, duration: 200, onComplete: function () { t.destroy(); } });
      });
    }
    // 원형으로 퍼지는 파동 (냉기·종이 바람)
    ringWave(cx, cy, r, color, ms) {
      var g = this.add.graphics().setDepth(9300), o = { r: 6 };
      this.objs.push(g);
      this.tweens.add({ targets: o, r: r, duration: ms, ease: 'Quad.out', onUpdate: function () {
        var k = 1 - o.r / (r + 1);
        g.clear(); g.lineStyle(10 * k + 2, color, 0.55 * k + 0.1); g.strokeCircle(cx, cy, o.r);
        g.fillStyle(color, 0.08 * k); g.fillCircle(cx, cy, o.r);
      }, onComplete: function () { g.destroy(); } });
    }
    gimmickFire(e) {
      var w = this.world, self = this, AU = root.CJ_AUDIO, low = G.gfx === 'low';
      var f = e.at ? { x: e.at[0], y: e.at[1], w: e.at[2], h: e.at[3] } : null;
      var cx = f ? MX + (f.x + f.w / 2) * T : 0, cy = f ? MY + (f.y + f.h / 2) * T : 0;
      var cfg = (CFG.GIMMICKS[w.mapId] || []).find(function (c) { return c.id === e.id; }) || {};
      if (e.id === 'copier') { // 복사용지가 사방으로 분출 → 바닥에 종이 잔해(정적)
        this.ringWave(cx, cy, (cfg.radius + 0.5) * T, 0xFFFFFF, 420);
        for (var i = 0; i < (low ? 6 : 18); i++) {
          var a = Math.random() * Math.PI * 2, d = (1 + Math.random() * cfg.radius) * T;
          var gx = Math.round((cx - MX) / T - 0.5 + Math.cos(a) * d / T), gy = Math.round((cy - MY) / T - 0.5 + Math.sin(a) * d / T);
          if (gx >= 0 && gy >= 0 && gx < w.W && gy < w.H) this.debris(gx, gy, 'paper');
        }
        this.burst(cx, cy - 20, 'paper', low ? 4 : 12, null);
        AU.sfx('spray');
      } else if (e.id === 'dispenser') { // 물통이 터지며 8방향 물줄기 (실제 판정 칸과 같음)
        var sp = this.add.image(cx, cy - 18, 'splash_big').setOrigin(0.5, 0.75).setScale(0.4 / R).setDepth(9300);
        this.objs.push(sp);
        this.tweens.add({ targets: sp, scale: 1.1 / R, duration: 240, ease: 'Back.out' });
        this.tweens.add({ targets: sp, alpha: 0, delay: 380, duration: 300, onComplete: function () { sp.destroy(); } });
        (e.cells || []).forEach(function (c) {
          var dx = c[0] - f.x, dy = c[1] - f.y, diag = dx && dy;
          var ang = Math.atan2(dy, dx) * 180 / Math.PI;
          var beam = self.add.image(px(c[0]), py(c[1]), 'jet').setScale((diag ? 1.42 : 1.02) / R, 0.9 / R).setAngle(ang).setDepth(9250).setAlpha(0);
          self.objs.push(beam);
          var dd = Math.max(Math.abs(dx), Math.abs(dy));
          self.tweens.add({ targets: beam, alpha: 1, delay: dd * 25, duration: 80 });
          self.tweens.add({ targets: beam, alpha: 0, delay: dd * 25 + CFG.FLAME_MS - 120, duration: 200, onComplete: function () { beam.destroy(); } });
        });
        this.burst(cx, cy - 30, 'drop', low ? 4 : 12, null);
        AU.sfx('geyser');
      } else if (e.id === 'soda') { // 부풀었다 펑: 연한 갈색 거품 물줄기
        this.flashTiles(e.cells || [], 'soda_fx', CFG.FLAME_MS);
        this.burst(cx, cy - 24, 'drop', low ? 4 : 10, null);
        AU.sfx('geyser');
      } else if (e.id === 'fridge') { // 냉기 파동 + 눈송이
        this.ringWave(cx, cy, (cfg.radius + 0.5) * T, 0xA9DCFF, 520);
        this.burst(cx, cy - 20, 'snow', low ? 5 : 14, 1);
        AU.sfx('freeze');
      } else if (e.id === 'mixer') { // 밀가루·반죽이 튀는 효과
        this.burst(cx, cy - 16, 'puff', low ? 4 : 12, null);
        this.burst(cx, cy - 16, 'cream', low ? 2 : 6, null);
        AU.sfx('mixer');
      } else if (e.id === 'oven') { // 문이 열리며 전방 열기
        this.flashTiles(e.cells || [], 'heat_fx', 650);
        this.burst(cx, cy - 10, 'puff', low ? 3 : 8, null);
        AU.sfx('oven');
      }
    }

    // 머리 위 채팅 말풍선: 캐릭터당 1개(새 채팅이면 교체), 최대 20자, 3초 뒤 서서히 사라짐, 맵 밖으로 나가지 않게 보정
    bubble(id, text, team) {
      var pv = this.world.players[id];
      if (!pv || pv.state === 'dead') return;
      var chars = Array.from(String(text));
      var t = chars.length > CFG.BUBBLE_CHARS ? chars.slice(0, CFG.BUBBLE_CHARS).join('') + '…' : chars.join('');
      if (pv.bub) { this.tweens.killTweensOf(pv.bub.cont); pv.bub.cont.destroy(); pv.bub = null; }
      // D안: 불투명 바탕 + 말한 사람 색의 얇은 테두리(1.5px) + 옅은 그림자, 글자 12px 그대로
      var inf = pv.info || {};
      var edge = team ? 0x7FCBA4 : Phaser.Display.Color.HexStringToColor(inf.team ? CONST.TEAM_COLORS[inf.team] : CONST.PLAYER_COLORS[(inf.color | 0) % CONST.PLAYER_COLORS.length]).color;
      var fill = team ? 0xE6F8EE : 0xFFFFFF;
      var txt = this.add.text(0, 0, t, { fontFamily: 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', fontSize: '12px', color: team ? '#1F6B4A' : '#2E2340', resolution: 2, wordWrap: { width: 150, useAdvancedWrap: true } }).setOrigin(0.5, 1);
      var bw = Math.min(160, txt.width + 14), bh = txt.height + 8;
      var g = this.add.graphics();
      this.bubZ = (this.bubZ || 0) + 1; // 겹치면 가장 최근에 말한 사람 말풍선이 위로
      var cont = this.add.container(0, 0, [g, txt]).setDepth(9150 + this.bubZ * 0.001);
      this.objs.push(cont);
      pv.bub = { cont: cont, g: g, txt: txt, bw: bw, bh: bh, fill: fill, edge: edge, flip: null, w: bw, h: bh + 6, until: performance.now() + CFG.BUBBLE_MS };
      this.drawBubble(pv.bub, false);
    }
    // flip=true: 말풍선을 캐릭터 아래에 두고 꼬리를 위(마시멜로 쪽)로
    drawBubble(b, flip, tx) {
      tx = Math.round(tx || 0);
      if (b.flip === flip && b.tx === tx) return;
      b.flip = flip; b.tx = tx;
      var g = b.g, bw = b.bw, bh = b.bh, fill = b.fill, edge = b.edge, d = flip ? -1 : 1;
      var y0 = flip ? 6 : -bh - 6; // 몸통 윗변
      g.clear();
      g.fillStyle(0x28193C, 0.07); g.fillRoundedRect(-bw / 2 - 1, y0 + 1, bw + 2, bh + 2, 10); // 옅은 그림자
      g.fillStyle(0x28193C, 0.10); g.fillRoundedRect(-bw / 2, y0 + 1.5, bw, bh, 9);
      if (!flip) { g.fillStyle(0x28193C, 0.10); g.fillTriangle(tx - 5, -5.5, tx + 5, -5.5, tx, 1.5); }
      g.fillStyle(fill, 1); g.fillRoundedRect(-bw / 2, y0, bw, bh, 9);
      g.lineStyle(1.5, edge, 1); g.strokeRoundedRect(-bw / 2, y0, bw, bh, 9);
      g.fillStyle(fill, 1); g.fillTriangle(tx - 5, -7 * d, tx + 5, -7 * d, tx, 0);
      g.lineStyle(1.5, edge, 1); g.lineBetween(tx - 5, -6.5 * d, tx, 0); g.lineBetween(tx + 5, -6.5 * d, tx, 0);
      g.fillStyle(fill, 1); g.fillRect(tx - 4.2, flip ? 5.6 : -7.6, 8.4, 2); // 꼬리와 몸통 이음새 가리기
      b.txt.setPosition(0, flip ? 6 + bh - 4 : -10);
    }
    updateBubble(pv, x, y, top, below, kx, ky) {
      var b = pv.bub;
      if (!b) return;
      var now = performance.now();
      if (now > b.until || pv.state === 'dead') {
        if (!b.fading) { b.fading = true; var c = b.cont; this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: function () { c.destroy(); if (pv.bub === b) pv.bub = null; } }); }
      }
      var bx = Math.max(MX + b.w / 2 + 2, Math.min(MX + A.MW - b.w / 2 - 2, x));
      var by = top - 18; // 닉네임 위
      var flip = below || by - b.h < MY; // 맵 위쪽 끝: 캐릭터 발밑 닉네임 아래에, 꼬리는 위로
      if (flip) by = y + 30 + (pv.arrow ? 24 : 0);
      // 맵 끝에서 말풍선이 안쪽으로 밀려도 꼬리는 말한 마시멜로를 가리키게
      var tx = Math.max(-b.w / 2 + 11, Math.min(b.w / 2 - 11, x - bx));
      this.drawBubble(b, flip, tx);
      b.cont.setPosition(bx + kx, by + ky);
    }

    onEnd(result) {
      var w = this.world;
      w.ended = true;
      (result.winnerIds || []).forEach(function (id) { if (w.players[id]) w.players[id].winner = true; });
      if ((result.winnerIds || []).length) for (var lid in w.players) if (!w.players[lid].winner) w.players[lid].loser = true; // 무승부면 기본 눈
    }

    // ------------------------------------------------------------------
    // 위치 보정: 보정한 자리가 구조물·벽과 겹치면 그 대신 서버의 현재 위치(항상 유효) 쪽으로 당김 → 구조물 위로 파고들지 않음
    nudgeMe(dx, dy, srv, k) {
      var w = this.world, me = w.me, nx = me.x + dx, ny = me.y + dy;
      if (this.overlapsSolid(srv.x, srv.y)) { me.x = nx; me.y = ny; return; } // 서버 위치가 내 화면에선 막힌 칸 = 내 화면 정보가 늦은 것(곧 부서질 상자 등): 그대로 보정
      if (this.overlapsSolid(nx, ny)) { nx = me.x + (srv.x - me.x) * k; ny = me.y + (srv.y - me.y) * k; if (this.overlapsSolid(nx, ny) && !this.overlapsSolid(me.x, me.y)) return; } // 이미 겹쳐 있으면 서버 쪽으로 빠져나옴
      me.x = nx; me.y = ny;
    }
    overlapsSolid(x, y) {
      var h = HALF - 0.02, x0 = Math.round(x - h), x1 = Math.round(x + h), y0 = Math.round(y - h), y1 = Math.round(y + h);
      for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
        if (!MOVE.overlapsCell(x, y, h, xx, yy)) continue;
        var w = this.world;
        if (xx < 0 || yy < 0 || xx >= w.W || yy >= w.H || w.walls[yy][xx]) return true;
        if (w.meFlat) continue;
        if (w.blocks[yy][xx] !== null) return true;
        for (var mid in w.movables) { var mm = w.movables[mid]; if (mm.x === xx && mm.y === yy) return true; }
      }
      return false;
    }
    blockedLocal(x, y) {
      var w = this.world;
      if (x < 0 || y < 0 || x >= w.W || y >= w.H) return true;
      if (w.walls[y][x]) return true;
      if (w.meFlat) return false; // 납작해진 동안: 고정 가구·경계만 막힘 (서버와 동일)
      if (w.blocks[y][x] !== null) return true;
      for (var mid in w.movables) { var mm = w.movables[mid]; if (mm.x === x && mm.y === y) return true; }
      for (var id in w.balloons) {
        var b = w.balloons[id];
        if (b.cx === x && b.cy === y) return !(w.me && MOVE.overlapsCell(w.me.x, w.me.y, HALF, x, y));
      }
      return false;
    }

    interpPos(id, renderT) {
      var snaps = this.world.snaps;
      var a = null, b = null;
      var co = this.world.clockOff || 0;
      for (var i = snaps.length - 1; i >= 0; i--) {
        if (snaps[i].st + co <= renderT) { a = snaps[i]; b = snaps[i + 1] || null; break; }
      }
      if (!a) a = snaps[0];
      var pa = a && a.s.p.find(function (p) { return p.id === id; });
      if (!pa) return null;
      if (!b) return { x: pa.x, y: pa.y };
      var pb = b.s.p.find(function (p) { return p.id === id; });
      if (!pb) return { x: pa.x, y: pa.y };
      var k = Math.max(0, Math.min(1, (renderT - a.st - co) / Math.max(1, b.st - a.st)));
      return { x: pa.x + (pb.x - pa.x) * k, y: pa.y + (pb.y - pa.y) * k };
    }

    update(time, delta) {
      var w = this.world;
      if (!w || !w.latest) return;
      var dt = Math.min(delta, 50);
      var now = performance.now();
      var s = w.latest;
      var myState = s.p.find(function (p) { return p.id === w.myId; });
      if (w.layerDirty && now - w.layerAt > (G.gfx === 'low' ? 150 : 60)) this.redrawLayer(); // 바뀐 뒤 한 번에 모아서 다시 그림
      // 프레임 저하 감지: 3초 평균이 약 35fps 아래면 장식 효과부터 줄이는 저사양 모드로 자동 전환 (판정·조작에는 영향 없음)
      if (G.gfx !== 'low' && !G.autoLowDone) {
        this.fpsAcc = (this.fpsAcc || 0) + delta; this.fpsN = (this.fpsN || 0) + 1;
        if (this.fpsAcc > 3000) {
          if (this.fpsAcc / this.fpsN > 28) { G.autoLowDone = true; G.gfx = 'low'; if (G.hooks.onAutoLow) G.hooks.onAutoLow(); }
          this.fpsAcc = 0; this.fpsN = 0;
        }
      }
      // ---- 화면 흔들림 (세계만 흔들고 라벨은 drawPlayer에서 보정) ----
      var cam = this.cameras.main;
      if (this.shakeUntil && now < this.shakeUntil) {
        var amp = this.shakeAmp * ((this.shakeUntil - now) / this.shakeMs);
        this.shakeX = Math.round((Math.random() * 2 - 1) * amp); this.shakeY = Math.round((Math.random() * 2 - 1) * amp);
      } else { this.shakeX = 0; this.shakeY = 0; }
      if (cam.scrollX !== BASE_SX + this.shakeX / ZOOM || cam.scrollY !== BASE_SY + this.shakeY / ZOOM) cam.setScroll(BASE_SX + this.shakeX / ZOOM, BASE_SY + this.shakeY / ZOOM);

      // ---- 본인 캐릭터: 클라이언트 예측 ----
      var myDir = 0;
      if (myState && w.me) {
        var forced = myState.kb || myState.air || myState.st > 0 || myState.pg; // 튕겨나는 중·던져지는 중·기절·어부바: 서버 위치를 그대로 따름
        w.meFlat = myState.fl > 0;
        var jailed = (s.jl || []).some(function (q) { return q.id === w.myId; }); // 탈락자 휴게실에서는 휴게실 캐릭터를 조작
        var canMove = s.ph === 'playing' && (myState.s !== 'dead' || jailed) && myState.cn && !w.ended && G.hooks.canControl();
        myDir = canMove ? G.hooks.inputDir() : 0;
        var myDir2 = canMove ? G.hooks.inputDir2() : 0;
        if (myDir !== w.sentDir || myDir2 !== w.sentDir2) {
          w.sentDir = myDir; w.sentDir2 = myDir2;
          var msg = myDir2 ? { d: myDir, d2: myDir2 } : { d: myDir };
          if (!myDir && w.me) { msg.at = [Math.round(w.me.x * 1000) / 1000, Math.round(w.me.y * 1000) / 1000]; w.stopAt = now; } // 멈춘 자리도 함께 보냄 (서버가 늦게 받아 더 가지 않도록)
          G.hooks.send('input', msg);
        }
        if (myDir && !forced && !jailed) {
          var np = MOVE.step2(w.me, myDir, myDir2, myState.ms * dt / 1000, myState.rd ? CFG.RIDE_HITBOX / 2 : HALF, this.blockedLocal.bind(this));
          w.me.x = np.x; w.me.y = np.y; w.myFacing = np.dir;
          if (np.dir === myDir && G.hooks.turnDone) G.hooks.turnDone(np.dir); // 유예 입력으로 꺾었으면 해제
        }
        if (canMove && !jailed && G.hooks.autoPlace) G.hooks.autoPlace(Math.round(w.me.x), Math.round(w.me.y));
        // 서버 위치는 '왕복 시간 전의 내 입력'까지 반영된 위치 → 그때의 내 예측 위치와 비교해야 움직이는 중에 뒤로 당겨지지 않음
        w.hist.push({ t: now, x: w.me.x, y: w.me.y }); while (w.hist.length && w.hist[0].t < now - 1500) w.hist.shift();
        var rtt = (G.hooks.rtt && G.hooks.rtt()) || 0;
        var lagT = (w.lastSnapAt || now) - rtt - 1000 / CFG.TICK_RATE, hp = w.hist[0];
        for (var hi = w.hist.length - 1; hi >= 0; hi--) if (w.hist[hi].t <= lagT) { hp = w.hist[hi]; break; }
        var ex = myState.x - hp.x, ey = myState.y - hp.y, err = Math.sqrt(ex * ex + ey * ey); // 같은 시점끼리 비교한 실제 어긋남
        var cx = myState.x - w.me.x, cy = myState.y - w.me.y, cur = Math.sqrt(cx * cx + cy * cy);
        if (myDir) w.moveAt = now;
        var settled = now - (w.moveAt || 0) > rtt + 150; // 멈춘 뒤 서버가 따라올 시간이 지났는지
        if (forced) { var kf = Math.min(1, dt / 1000 * 22); w.me.x += (myState.x - w.me.x) * kf; w.me.y += (myState.y - w.me.y) * kf; w.hist.length = 0; } // 튕김·던짐 등: 지연 없이 서버 최신 위치를 부드럽게 따름 (끝난 뒤 옛 위치에서 다시 출발하며 당겨지지 않게)
        else if (cur > 2 || err > 1.2 || myState.s === 'dead' || s.ph !== 'playing') { w.me.x = myState.x; w.me.y = myState.y; w.hist.length = 0; }
        else if (!myDir) { var al = MOVE.align(w.me, dt); w.me.x = al.x; w.me.y = al.y; if (settled) { var k1 = Math.min(1, dt / 1000 * 9); this.nudgeMe(cx * k1, cy * k1, myState, k1); } } // 정지 시 칸 중앙 정렬, 서버가 따라온 뒤에만 서버 위치로 맞춤
        else if (err > 0.3) { var k2 = Math.min(1, dt / 1000 * 6); this.nudgeMe(ex * k2, ey * k2, myState, k2); } // 진짜로 어긋났을 때만 어긋난 만큼 천천히 보정
      }

      // ---- 모든 캐릭터 렌더링 ----
      var renderT = now - (w.interpDelay || CFG.INTERP_DELAY_MS);
      for (var id in w.players) {
        var pv = w.players[id];
        var ps = null;
        for (var j = 0; j < s.p.length; j++) if (s.p[j].id === id) { ps = s.p[j]; break; }
        if (!ps) continue;
        var pos, facing;
        if (id === w.myId && w.me && ps.s !== 'dead') { pos = w.me; facing = myDir ? (w.myFacing || myDir) : (w.myFacing || ps.f); }
        else { pos = this.interpPos(id, renderT) || ps; facing = ps.f; }
        if (pv.rx == null) { pv.rx = pos.x; pv.ry = pos.y; }
        var mdx = pos.x - pv.rx, mdy = pos.y - pv.ry;
        pv.moving = Math.abs(mdx) + Math.abs(mdy) > 0.0015 * dt / 16;
        pv.rx = pos.x; pv.ry = pos.y;
        if (facing) pv.facing = facing;
        this.drawPlayer(pv, ps, dt, now);
      }
      this.updateCharOccluders();

      // ---- 물풍선 / 아이템 애니메이션 ----
      for (var bid in w.balloons) {
        var b = w.balloons[bid];
        if (b.moving) continue;
        var left = Math.max(0, b.explodeAt - now);
        // 크기: 놓는 순간 0.26초 동안만 톡 커지며 나타나고 이후 같은 크기로 고정 (터지기 직전 커지지 않고 미세하게 말랑거리기만)
        var age = now - b.born, base = age < 260 ? 0.69 + 0.31 * (age / 260) : 1;
        var pul = left < 800 ? Math.sin(now * 0.03) * 0.025 : 0;
        b.img.setScale(0.95 * (base + pul) / R, 0.95 * (base - pul * 0.8) / R);
      }
      for (var iid in w.items) {
        var it = w.items[iid];
        if (it.flying) continue;
        if (!it.tweening) it.img.y = py(it.y) + 4; // 지속적인 바운스 없음
        if (it.badge) it.badge.setPosition(px(it.x) + 15, py(it.y) - 30);
      }
      // ---- 마트 카트 / 크리스마스 눈덩이 (칸 사이 보간) ----
      var gs = w.gimmick;
      if (gs && gs.roller) {
        var o = gs.roller, kk = Math.min(1, dt / 1000 * 16);
        o.x += (o.tx - o.x) * kk; o.y += (o.ty - o.y) * kk;
        o.img.setPosition(px(o.x), py(o.y) + 8).setDepth(py(o.y) + 3);
        if (w.mapId === 'xmas') { o.spin += dt * 0.5 * ((o.dx || o.dy) < 0 ? -1 : 1); o.img.setAngle(o.spin); }
        else o.img.setAngle(Math.sin(now / 50) * 2);
      }
    }

    // 마시멜로 그리기: 몸 텍스처(굽기 단계·발 프레임) + 눈 텍스처(감정)를 겹치고,
    // 몸 변형(Squash & Stretch)은 스프링으로 계산한 배율만 바꾼다. 판정 위치·충돌 범위는 그대로.
    // ------------------------------------------------------------------
    springStep(pv, dt) {
      var s = pv.sq, k = 260, c = 15, h = dt / 1000;
      s.vx += (-k * s.x - c * s.vx) * h; s.vy += (-k * s.y - c * s.vy) * h;
      s.x += s.vx * h; s.y += s.vy * h;
      s.vr += (-200 * s.r - 11 * s.vr) * h; s.r += s.vr * h; // 관성 흔들림(도)
      s.x = Math.max(-0.45, Math.min(0.45, s.x)); s.y = Math.max(-0.45, Math.min(0.45, s.y));
    }
    // 접촉·정지 방향으로 찌그러뜨리는 충격 (ax, ay: 화면 기준 방향, f: 세기)
    squash(pv, ax, ay, f) {
      var horiz = Math.abs(ax) >= Math.abs(ay);
      if (horiz) { pv.sq.vx -= f; pv.sq.vy += f * 0.8; } else { pv.sq.vy -= f; pv.sq.vx += f * 0.8; }
    }
    stretch(pv, ax, ay, f) { this.squash(pv, ax, ay, -f); }
    setFace(pv, expr, ms) { pv.face = expr; pv.faceUntil = performance.now() + ms; }

    drawPlayer(pv, ps, dt, now) {
      var w = this.world;
      var x = px(pv.rx), y = py(pv.ry);
      var dead = ps.s === 'dead', trapped = ps.s === 'trapped';
      var expr = 'normal', frame = 'idle';
      var offY = 0, rot = 0, sx = 1, sy = 1;
      this.springStep(pv, dt);
      var air = ps.air, stunned = ps.st > 0, onHead = !!ps.pg, flat = ps.fl > 0 && !dead, frozen = ps.fz > 0 && !dead && !trapped;

      if (dead) {
        var t = now - pv.deadAt;
        if (t > 1400) { pv.cont.setVisible(false); pv.label.setVisible(false); pv.timer.setVisible(false); if (pv.arrow) pv.arrow.setVisible(false); pv.stars.forEach(function (s) { s.setVisible(false); }); return; }
        expr = 'xeye';
        sx = sy = 1 - Math.min(1, t / 900) * 0.7; // 짧게 축소되며 사라짐
        pv.cont.setAlpha(1 - Math.max(0, (t - 600) / 800));
        pv.bubble.setVisible(false);
      } else {
        pv.cont.setVisible(true).setAlpha(ps.cn ? 1 : 0.55);
        pv.label.setVisible(true);
        if (w.ended && !pv.winner) {
          expr = pv.loser ? 'sad' : 'normal'; // 패배: 처진 눈 / 무승부: 기본 눈
        } else if (pv.winner) {
          expr = 'joy';
          var ph = (now / 420) % 1; offY = -Math.sin(ph * Math.PI) * 14; // 제자리에서 통통
          if (ph < 0.12) { sy = 1 - (0.12 - ph) * 1.6; sx = 1 + (0.12 - ph) * 1.3; }
        } else if (trapped) {
          expr = 'tense'; // 감금 내내 >< 꽉 감은 눈
          rot = Math.sin(now / 90) * 8; // 버둥거림
          offY = -6 + Math.sin(now / 300) * 2;
          sx = 1 + Math.sin(now / 110) * 0.05; sy = 1 - Math.sin(now / 110) * 0.05;
        } else if (frozen) { // 동결: 몸은 멈추고 얼음 안에서 눈만 두리번
          expr = 'normal'; pv.frozenEyes = Math.sin(now / 160) * 2.2; // 얼음 내부의 기본 눈
        } else if (air) {
          // 잡아던지기: 들어 올림 → 회전 비행 → 반동 → 데굴데굴 (반죽기는 제자리 회전)
          var tl = pv.throwT0 ? now - pv.throwT0 : 0, TH = CFG.THROW;
          if (air === 'grab' && pv.mixer) { expr = 'dizzy'; offY = -6 - Math.abs(Math.sin(now / 90)) * 4; pv.spin = (pv.spin || 0) + dt * 1.1; rot = pv.spin; }
          else if (air === 'grab' || !pv.throwT0) { expr = 'surprised'; offY = -44; rot = Math.sin(now / 60) * 10; sx = 0.92; sy = 1.08; }
          else {
            expr = 'surprised'; // 공중: 동그랗게 커진 눈
            var arcs = [[TH.FLY_MS, 52]], tt = 0, hh = 0;
            for (var i = 0; i < TH.BOUNCES; i++) arcs.push([TH.BOUNCE_MS * Math.pow(0.62, i), 52 * Math.pow(0.36, i + 1)]);
            var acc = 0, landing = 0;
            for (var a = 0; a < arcs.length; a++) {
              if (tl < acc + arcs[a][0]) { tt = (tl - acc) / arcs[a][0]; hh = arcs[a][1]; landing = a; break; }
              acc += arcs[a][0]; tt = -1;
            }
            if (tt >= 0) {
              offY = -Math.sin(tt * Math.PI) * hh;
              if (landing !== pv.lastArc) { pv.lastArc = landing; if (landing > 0) { this.squash(pv, 0, 1, 3.2 - landing * 0.6); root.CJ_AUDIO.sfx('land'); } }
              if (landing > 0) expr = 'tense'; // 착지: 찡그린 눈
            } else { if (pv.lastArc !== 'roll') { pv.lastArc = 'roll'; this.squash(pv, 0, 1, 1.6); } expr = 'tense'; }
            pv.spin = (pv.spin || 0) + dt * (tt >= 0 ? 0.9 : 0.55) * (pv.throwDir || 1);
            rot = pv.spin; // 공중 회전 + 바닥에서 구르기
          }
        } else if (flat) { // 납작해지기: 바닥에 붙은 납작한 마시멜로 (반투명, 이동 시 살짝 꿈틀)
          // 바닥에 거의 두께 없이 퍼진 형태: 너비 = 타일의 95% (몸 대비 약 127%), 약 12도 기울기, 흔들림 없음
          var fa = Math.min(1, (now - (pv.flatAt || 0)) / 150);
          expr = 'flat'; sx = 0.85 + 0.15 * fa; sy = 1.25 - 0.25 * fa; // 0.15초간 눌리며 옆으로 퍼짐 (전용 납작 텍스처)
        } else if (onHead) {
          // 어부바: 0.08초 압축 → 0.22초 포물선 점프 → 착지 (위 마시멜로 바운스 없음)
          var pj = now - (pv.pgAt || 0); expr = 'normal';
          if (pj < 80) { offY = 0; sy = 1 - 0.12 * (pj / 80); sx = 1 + 0.08 * (pj / 80); }
          else if (pj < 300) { var u = (pj - 80) / 220; offY = -40 * u - Math.sin(u * Math.PI) * 18; }
          else offY = -40;
        } else if (stunned) {
          expr = 'dizzy';
          var since = now - (pv.stunAt || now);
          sy = since < 300 ? 0.72 + since / 300 * 0.1 : 0.82 + Math.sin(now / 180) * 0.02; sx = 2 - sy; // 착지 직후 납작
          rot = Math.sin(now / 240) * 6;
        } else if (pv.reliefUntil && now < pv.reliefUntil) {
          expr = 'joy'; offY = -Math.abs(Math.sin(now / 120)) * 4;
        } else if (pv.moving) {
          pv.walkT += dt; pv.idleT = 0;
          // 보행: 몸통 높이는 일정하게, 두 발만 번갈아 움직임 (통통 튀기·기울기 없음)
          frame = Math.floor(pv.walkT / (ps.ms >= 4.4 ? 90 : 120)) % 2 ? 'w1' : 'w2';
          pv.wasMoving = true; pv.moveDirX = pv.facing === 3 ? -1 : pv.facing === 4 ? 1 : 0; pv.moveDirY = pv.facing === 1 ? -1 : pv.facing === 2 ? 1 : 0;
        } else {
          if (pv.wasMoving) { pv.wasMoving = false; this.stretch(pv, pv.moveDirX, pv.moveDirY, 2.6); } // 급정지: 진행 방향으로 늘어났다 복원
          pv.walkT = 0; pv.idleT = (pv.idleT || 0) + dt;
        }
        // 기본 눈 깜빡임: 약 0.1초, 3~7초 무작위 간격 (특수 상태에서는 깜빡이지 않음)
        if (expr === 'normal' && !frozen && !onHead) {
          pv.blinkAt -= dt;
          if (pv.blinkAt < 0) { expr = 'blink'; if (pv.blinkAt < -100) pv.blinkAt = 3000 + Math.random() * 4000; }
        }
        pv.lastFacing = pv.facing;
        // 우선순위: 탈락 > 갇힘 > 빙결·기절 > 특수 행동(공중·납작) > 순간 반응 > 기본 표정 (굽기 단계별 기본 눈)
        if (pv.face && now < pv.faceUntil && !trapped && !air && !stunned && !frozen && !flat && !w.ended) expr = pv.face;
        var rlv = ps.rs | 0;
        if ((expr === 'normal' || expr === 'blink') && rlv > 0 && !frozen) expr = expr === 'blink' ? 'blink' : ['normal', 'roast1', 'roast2', 'angry'][Math.min(3, rlv)];
        if (pv.hop > 0) { pv.hop -= dt; offY -= Math.sin((1 - pv.hop / 220) * Math.PI) * 5; } // 물풍선 설치: 살짝 들썩
      }
      if (pv.riding && !dead && !trapped) frame = 'seat'; // 탑승 중 보행 애니메이션 없음, 발 숨김
      if (onHead && !dead) frame = 'seat'; // 어부바 위 마시멜로: 발 완전히 숨김
      if (!dead && !onHead) { for (var cq = 0; cq < w.latest.p.length; cq++) if (w.latest.p[cq].pg === pv.id) { sy *= 0.95; sx *= 1.03; break; } } // 업고 있는 아래 마시멜로: 높이 -5%, 너비 +3% (판정 영향 없음)
      sx *= 1 + pv.sq.x; sy *= 1 + pv.sq.y; rot += pv.sq.r;
      var lv = Math.max(0, Math.min(3, ps.rs | 0));
      var bkey = flat ? 'mm_flat' + lv : 'mm_b' + lv + '_' + frame;
      if (pv.body.texture.key !== bkey) pv.body.setTexture(bkey);
      var ekey = 'mme_' + expr;
      if (pv.eyes.texture.key !== ekey) pv.eyes.setTexture(ekey);
      // 바라보는 방향으로 눈을 살짝 옮김 (뒤를 볼 때는 눈을 숨김)
      var back = pv.facing === 1 && !dead && !trapped && !air && !stunned && !pv.winner && expr === 'normal';
      var ex = frozen ? (pv.frozenEyes || 0) : pv.facing === 3 ? -2 : pv.facing === 4 ? 2 : 0;
      pv.ice.setVisible(frozen);
      var riding = pv.riding && !dead && !trapped;
      var lift = riding ? (A.RIDE_LIFT[w.rideType] || 0) * CHAR_SCALE * R : 0;
      if (frozen) pv.ice.setPosition(0, 1 - lift);
      var rideY = 1, rideRot = 0, dirName = DIRNAME[pv.facing] || 'down';
      if (riding) {
        var rk = 'ride_' + w.rideType + '_' + dirName + '_';
        if (pv.rideBack.texture.key !== rk + 'back') { pv.rideBack.setTexture(rk + 'back'); pv.rideFront.setTexture(rk + 'front'); }
        if (pv.moving) {
          offY = 0; rot = pv.sq.r;
          if (w.rideType === 'sojubox') rideY = 1 - Math.abs(Math.sin(now / 110)) * 3;
          else if (w.rideType === 'cart') rideY = 1 - Math.abs(Math.sin(now / 80)) * 0.8;
          else if (w.rideType === 'chair') { rideRot = Math.sin(now / 140) * 3; rot += rideRot; }
          else if (w.rideType === 'cup') { rideRot = Math.sin(now / 160) * 4; rot += rideRot; rideY = 1 - Math.abs(Math.sin(now / 160)) * 1.2; }
          else if (w.rideType === 'sled') rideY = 1 - Math.abs(Math.sin(now / 200)) * 0.6;
          offY = rideY - 1;
        }
        if (pv.hopUntil && now < pv.hopUntil) { var hp = -Math.abs(Math.sin((pv.hopUntil - now) / 500 * Math.PI)) * 8; rideY += hp; offY += hp; }
      }
      pv.rideBack.setVisible(riding).setFlipX(pv.facing === 3).setPosition(0, rideY).setAngle(rideRot);
      pv.rideFront.setVisible(riding).setFlipX(pv.facing === 3).setPosition(0, rideY).setAngle(rideRot);
      // 그림자: 공중에 뜰수록 작고 옅게
      var hgt = Math.max(0, -offY);
      pv.shadow.setScale((riding ? 1.25 : 1) * (1 - Math.min(0.45, hgt / 120)) / R, (1 - Math.min(0.45, hgt / 120)) / R).setAlpha(onHead || flat ? 0 : 1); // 납작해지기: 입체 그림자 없음
      pv.body.setPosition(0, 1 + offY - lift).setAngle(rot).setScale(CHAR_SCALE * sx, CHAR_SCALE * sy);
      pv.eyes.setPosition(ex * sx, 1 + offY - lift).setAngle(rot).setScale(CHAR_SCALE * sx, CHAR_SCALE * sy).setVisible(!back && !flat); // 납작: 눈은 납작 텍스처에 포함
      if (pv.band) pv.band.setPosition(0, 1 + offY - lift).setAngle(rot).setScale(CHAR_SCALE * sx, CHAR_SCALE * sy).setVisible(!flat && pv.body.visible); // 머리띠: 몸통과 똑같이 (납작해지면 숨김)
      // 우산: 몸 뒤에 접혀 있음 (바라보는 반대쪽으로 살짝 비켜서 보이게)
      var showUm = pv.hasUmbrella && !dead && !flat;
      pv.umbrella.setVisible(showUm);
      if (showUm) pv.umbrella.setPosition(pv.facing === 4 ? -23 : 23, -34 * sy + offY - lift).setFlipX(pv.facing === 4).setAngle((pv.facing === 4 ? -20 : 20) + rot * 0.6);
      pv.cont.setPosition(x, y).setDepth(onHead ? y + 2 : y);
      // 어지러움: 머리 위를 도는 별
      var showStars = (stunned || (air && air !== 'grab')) && !dead && !trapped;
      pv.stars.forEach(function (s, i) {
        s.setVisible(showStars);
        if (showStars) { var a2 = now / 260 + i * Math.PI * 2 / 3; s.setPosition(Math.cos(a2) * 15, -49 * sy + offY - lift + Math.sin(a2) * 4).setDepth(1); }
      });
      // 감금 물방울
      pv.bubble.setVisible(trapped);
      if (trapped) {
        var bs = 1 + Math.sin(now / (pv.moving ? 110 : 200)) * (pv.moving ? 0.05 : 0.025); // 이동 시 물막이 살짝 꿈틀
        pv.bubble.setPosition(0, -24 + offY * 0.5).setScale(0.79 * bs / R, 0.79 * (2 - bs) / R); // 물막 지름 = 타일의 95%
      }
      // 무적 표시 (부드러운 깜빡임)
      var al = ps.inv && !dead ? 0.65 + 0.35 * Math.abs(Math.sin(now / 160)) : 1;
      pv.body.setAlpha(al); pv.eyes.setAlpha(al); if (pv.band) pv.band.setAlpha(al);
      // 구워져 느려진 동안 김이 모락모락
      if (ps.sw && !dead && now - (pv.smokeAt || 0) > 420) { pv.smokeAt = now; this.burst(x + (Math.random() - 0.5) * 16, y - 40 + offY, 'puff', 1, null); }
      // 닉네임 라벨 (맨 윗줄에서는 상단 HUD와 겹치지 않도록 발밑에 표시)
      // 누군가를 업고 있으면 라벨을 위 마시멜로 위로 올림
      var carrying = false;
      for (var q = 0; q < w.latest.p.length; q++) if (w.latest.p[q].pg === pv.id) { carrying = true; break; }
      var top = y - 54 - lift + Math.min(0, offY) - (carrying ? 40 : 0) - (onHead ? 20 : 0); // 업힌 쪽 라벨은 업은 쪽 라벨 위에
      var kx = (this.shakeX || 0) / ZOOM, ky = (this.shakeY || 0) / ZOOM; // 화면 흔들림 보정: 닉네임·타이머·화살표는 고정
      // 닉네임: 항상 머리 위. 맨 윗줄에서는 위로 뒤집지 않고 맵 안쪽으로 조금 내려 마시멜로와 겹치게 (위치가 튀지 않음)
      var ly = Math.max(top + 4, MY + 18), clamped = ly > top + 4;
      pv.label.setOrigin(0.5, 1).setPosition(x + kx, ly + ky);
      this.updateBubble(pv, x, y, ly - 4, top < 56, kx, ky);
      if (pv.arrow) pv.arrow.setVisible(!dead && !clamped).setFlipY(false).setPosition(x + kx, ly - 20 - Math.abs(Math.sin(now / 260)) * 3 + ky); // 맨 윗줄에서는 노란 이름으로 충분해 화살표 숨김
      pv.timer.setVisible(false); // 감금 남은 시간 숫자는 표시하지 않음
    }
  }

  root.CJ_GAME = G;
})(typeof self !== 'undefined' ? self : this);
