/*
 * 마시멜로 아케이드 - 탈락자 휴게실 (오른쪽 패널의 작은 휴게실, Canvas 2D. 코드 안 이름은 jail 그대로)
 * 탈락한 사람만 들어와 스킬 4종을 무제한으로 쓰며 논다. 판정은 서버(별도 sandbox 경기), 여기서는 보간·그리기만 한다.
 * 10×6 칸(오른쪽 패널에 맞춘 가로형), 캐릭터 크기는 패널 공간에 맞춰 조절. 소파·러그·화분·스탠드·빈백은 장식(충돌 없음), 아늑한 분위기.
 */
(function (root) {
  'use strict';
  var A = root.CJ_ART, CFG = root.CJ_CONFIG, CONST = root.CJ_CONST;
  var JW = CFG.JAIL.W, JH = CFG.JAIL.H;
  var cv = null, ctx = null, T = 36, PADT = 22, bg = null;
  var players = {}, info = {}, myId = null, running = false, lastFrame = 0;
  var cache = {};

  function tex(key, make) { return cache[key] || (cache[key] = make()); }

  function rrp(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // 아늑한 휴게실 배경: 줄무늬 벽지 · 원목 마루 · 소파 · 둥근 러그 · 화분 · 스탠드 · 액자 (모두 장식, 충돌 없음)
  function background(w, h) {
    var c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
    var g = c.getContext('2d'); g.scale(2, 2);
    var wallH = PADT + 6, floorY = PADT, fh = JH * T;
    // 벽지 (크림 바탕 + 연분홍 세로 줄무늬) + 걸레받이
    g.fillStyle = '#FBF0E4'; g.fillRect(0, 0, w, wallH);
    g.fillStyle = 'rgba(246,200,196,0.35)'; for (var sx = 0; sx < w; sx += 12) g.fillRect(sx, 0, 5, wallH);
    // 원목 마루 (긴 널판을 엇갈려)
    for (var y = 0; y < JH * 2; y++) {
      var py = floorY + y * T / 2, off = (y % 2) * T * 0.9;
      g.fillStyle = y % 2 ? '#EFD3AE' : '#EAC9A0'; g.fillRect(0, py, w, T / 2);
      g.fillStyle = 'rgba(150,100,60,0.14)'; g.fillRect(0, py + T / 2 - 1, w, 1);
      for (var px = -off; px < w; px += T * 1.8) g.fillRect(px, py, 1, T / 2);
    }
    g.fillStyle = '#E8C9A8'; g.fillRect(0, floorY - 2, w, 4); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, floorY - 2, w, 1);
    // 액자 두 개 (벽)
    [[w * 0.42, '#BFE3C7'], [w * 0.58, '#CFE2F7']].forEach(function (f, i) {
      g.fillStyle = '#C99B6E'; rrp(g, f[0] - 9, 4, 18, 13, 2); g.fill();
      g.fillStyle = f[1]; g.fillRect(f[0] - 7, 6, 14, 9);
      g.fillStyle = i ? '#FFD45C' : '#FF9AAE'; g.beginPath(); g.arc(f[0] + (i ? 3 : -2), 9.5, 2.2, 0, 7); g.fill();
    });
    // 둥근 러그 (가운데)
    var rx = w / 2, ry = floorY + fh * 0.58, rw = Math.min(w * 0.3, T * 3.2), rh = rw * 0.42;
    g.fillStyle = '#F6C9CF'; g.beginPath(); g.ellipse(rx, ry, rw, rh, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.ellipse(rx, ry, rw - 5, rh - 4, 0, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(232,150,165,0.35)'; g.beginPath(); g.ellipse(rx, ry, rw * 0.55, rh * 0.55, 0, 0, 7); g.fill();
    // 소파 (왼쪽 벽 앞, 민트)
    var sx0 = 6, sy0 = floorY + 2, sw = T * 2.6, sh = T * 0.9;
    g.fillStyle = 'rgba(60,40,30,0.12)'; rrp(g, sx0 + 3, sy0 + sh - 2, sw, 6, 3); g.fill();
    g.fillStyle = '#8FD3BE'; rrp(g, sx0, sy0 - 6, sw, sh * 0.6, 7); g.fill(); // 등받이
    g.fillStyle = '#A8E0CE'; rrp(g, sx0 + 4, sy0 + sh * 0.35, sw - 8, sh * 0.45, 5); g.fill(); // 방석
    g.fillStyle = '#7CC4AE'; rrp(g, sx0 - 2, sy0 + sh * 0.1, 7, sh * 0.75, 3.5); g.fill(); rrp(g, sx0 + sw - 5, sy0 + sh * 0.1, 7, sh * 0.75, 3.5); g.fill(); // 팔걸이
    g.fillStyle = '#FFD9A8'; rrp(g, sx0 + sw * 0.62, sy0 - 2, 10, 9, 3); g.fill(); // 쿠션
    // 화분 (오른쪽 위 구석)
    var px0 = w - 16, py0 = floorY + T * 0.75;
    g.fillStyle = 'rgba(60,40,30,0.12)'; g.beginPath(); g.ellipse(px0 + 2, py0 + 1, 8, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = '#F2A98E'; g.beginPath(); g.moveTo(px0 - 7, py0 - 10); g.lineTo(px0 + 7, py0 - 10); g.lineTo(px0 + 5, py0); g.lineTo(px0 - 5, py0); g.closePath(); g.fill();
    [[-6, -16, -0.5], [6, -16, 0.5], [0, -20, 0], [-3, -13, -0.9], [3, -13, 0.9]].forEach(function (l) { g.fillStyle = '#6CC17E'; g.beginPath(); g.ellipse(px0 + l[0], py0 + l[1], 3.4, 7, l[2], 0, 7); g.fill(); });
    // 스탠드 조명 (오른쪽 아래) — 은은한 불빛
    var lx = w - 20, ly = floorY + fh - 8;
    var glow = g.createRadialGradient(lx, ly - T * 1.1, 0, lx, ly - T * 1.1, T * 1.6); glow.addColorStop(0, 'rgba(255,226,150,0.35)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(lx, ly - T * 1.1, T * 1.6, 0, 7); g.fill();
    g.strokeStyle = '#B98A62'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly - T * 1.05); g.stroke();
    g.fillStyle = '#B98A62'; g.beginPath(); g.ellipse(lx, ly, 5, 1.8, 0, 0, 7); g.fill();
    g.fillStyle = '#FFE7B0'; g.beginPath(); g.moveTo(lx - 7, ly - T * 1.05); g.lineTo(lx + 7, ly - T * 1.05); g.lineTo(lx + 4, ly - T * 1.05 - 9); g.lineTo(lx - 4, ly - T * 1.05 - 9); g.closePath(); g.fill();
    // 빈백 (왼쪽 아래)
    var bx = 16, by = floorY + fh - 10;
    g.fillStyle = 'rgba(60,40,30,0.12)'; g.beginPath(); g.ellipse(bx + 2, by + 3, 12, 3, 0, 0, 7); g.fill();
    g.fillStyle = '#C9B6EC'; g.beginPath(); g.ellipse(bx, by - 3, 11, 8, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(bx - 3, by - 6, 4, 2.5, -0.4, 0, 7); g.fill();
    return c;
  }

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    // 오른쪽 패널의 남은 공간(너비·높이)에 맞춰 칸 크기를 정한다
    var box = cv.parentElement, bw = (box && box.clientWidth) || 300, bh = (box && box.clientHeight) || 300;
    T = Math.max(8, Math.floor(Math.min((bw - 8) / JW, (bh - PADT - 8) / JH)));
    var w = JW * T, h = PADT + JH * T + 4;
    cv.width = Math.round(w * 2); cv.height = Math.round(h * 2); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    bg = background(w, h);
  }

  function setRoster(list, me) { // 경기 참가자 정보 (닉네임·색)
    info = {}; myId = me;
    (list || []).forEach(function (p) { info[p.id] = p; });
    players = {};
  }

  function snap(jl) {
    var seen = {};
    (jl || []).forEach(function (s) {
      seen[s.id] = 1;
      var p = players[s.id];
      if (!p) p = players[s.id] = { x: s.x, y: s.y, face: null, faceUntil: 0, bub: null, walk: 0 };
      p.tx = s.x; p.ty = s.y; p.s = s;
    });
    for (var id in players) if (!seen[id]) delete players[id];
    if (!running && Object.keys(players).length) { running = true; lastFrame = performance.now(); requestAnimationFrame(frame); }
  }

  function events(evs) {
    evs.forEach(function (e) {
      var p = players[e.pid] || players[e.a];
      var now = performance.now();
      if (e.e === 'use' && p && (e.slot === 1 || e.slot === 3)) { p.face = 'angry'; p.faceUntil = now + 500; }
      else if (e.e === 'piggy' && p) { p.face = 'joy'; p.faceUntil = now + 500; }
      else if (e.e === 'roast' && p) { p.face = 'tense'; p.faceUntil = now + 300; }
    });
  }

  function bubble(id, text) {
    var p = players[id];
    if (!p) return false;
    var chars = Array.from(String(text));
    p.bub = { t: chars.length > CFG.BUBBLE_CHARS ? chars.slice(0, CFG.BUBBLE_CHARS).join('') + '…' : chars.join(''), until: performance.now() + CFG.BUBBLE_MS };
    return true;
  }
  function has(id) { return !!players[id]; }

  function bodyTex(lv, frame) { return tex('b' + lv + frame, function () { return A.marshmallowBodyCanvas(frame, 2, lv); }); }
  function eyeTex(expr) { return tex('e' + expr, function () { return A.marshmallowEyesCanvas(expr, 2); }); }

  function frame(now) {
    if (!cv || !Object.keys(players).length) { running = false; if (ctx && bg) draw(now, []); return; }
    var dt = Math.min(50, now - lastFrame); lastFrame = now;
    var list = [];
    for (var id in players) {
      var p = players[id], k = Math.min(1, dt / 1000 * 14);
      var ox = p.x, oy = p.y;
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
      var moving = Math.abs(p.x - ox) + Math.abs(p.y - oy) > 0.002;
      p.walk = moving ? p.walk + dt : 0;
      list.push(p);
    }
    draw(now, list);
    requestAnimationFrame(frame);
  }

  function draw(now, list) {
    var w = cv.width / 2, h = cv.height / 2;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(bg, 0, 0, w, h);
    list.sort(function (a, b) { return (a.s.pg ? 1 : 0) - (b.s.pg ? 1 : 0) || a.y - b.y; });
    var sc = T / 48 * 0.93 * 1.25; // 칸보다 조금 크게 (최대 4명 안팎이 들어오는 공간이라 잘 보이게)
    var labels = [];
    list.forEach(function (p) {
      var s = p.s, cx = (p.x + 0.5) * T, cy = PADT + (p.y + 0.5) * T + T * 0.38;
      var expr = 'normal', sx = 1, sy = 1, off = 0, rot = 0, frameName = 'idle';
      if (s.air) { expr = 'surprised'; off = -T * 0.5; rot = (now / 4) % 360; }
      else if (s.st > 0) expr = 'dizzy';
      else if (s.fl > 0) expr = 'flat';
      if (s.pg) off -= T * 0.82;
      if (p.walk > 0 && !s.air) frameName = Math.floor(p.walk / 110) % 2 ? 'w1' : 'w2';
      if (s.pg) frameName = 'seat';
      if (p.face && now < p.faceUntil && !s.air && !(s.st > 0) && !(s.fl > 0)) expr = p.face;
      var lv = Math.max(0, Math.min(3, s.rs | 0));
      if (expr === 'normal' && lv > 0) expr = ['normal', 'roast1', 'roast2', 'angry'][lv];
      // 그림자 (납작해지기는 그림자 없음)
      if (!(s.fl > 0) && !s.pg) { ctx.fillStyle = 'rgba(60,60,80,0.18)'; ctx.beginPath(); ctx.ellipse(cx, cy + 1, T * 0.33, T * 0.1, 0, 0, Math.PI * 2); ctx.fill(); }
      var info0 = info[s.id] || {};
      ctx.save(); ctx.translate(cx, cy + off); ctx.rotate(rot * Math.PI / 180); ctx.scale(sc * sx, sc * sy);
      if (s.fl > 0) ctx.drawImage(tex('f' + lv, function () { return A.marshmallowFlatCanvas(lv); }), -29, -60.8, 58, 62);
      else { var b = bodyTex(lv, frameName), e = eyeTex(expr); ctx.drawImage(b, -29, -60.8, 58, 62); ctx.drawImage(e, s.f === 3 ? -31 : s.f === 4 ? -27 : -29, -60.8, 58, 62); }
      ctx.restore();
      if (s.st > 0) { ctx.fillStyle = '#FFD54A'; for (var i = 0; i < 3; i++) { var a = now / 300 + i * 2.1; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * T * 0.3, cy + off - T * 1.25 + Math.sin(a) * 3, 2.2, 0, Math.PI * 2); ctx.fill(); } }
      labels.push({ p: p, x: cx, y: cy + off - T * 1.32, nick: info0.nick || '', color: info0.color, team: info0.team });
    });
    // 닉네임 · 말풍선 (철창 앞)
    ctx.font = '700 11px Pretendard, "Malgun Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    labels.forEach(function (l) {
      var mine = l.p.s.id === myId, tw = ctx.measureText(l.nick).width + 10;
      ctx.fillStyle = mine ? 'rgba(99,134,90,0.92)' : 'rgba(81,67,56,0.75)';
      rrect(l.x - tw / 2, l.y - 15, tw, 15, 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(l.nick, l.x, l.y - 2);
    });
    // 말풍선: 겹치면 가장 최근에 말한 사람이 위로
    labels.filter(function (l) { return l.p.bub && now < l.p.bub.until; }).sort(function (a, b) { return a.p.bub.until - b.p.bub.until; }).forEach(function (l) {
      var bb = l.p.bub;
      {
        ctx.font = '12px Pretendard, "Malgun Gothic", sans-serif';
        var bw = Math.min(w - 8, ctx.measureText(bb.t).width + 14), bx = Math.max(4 + bw / 2, Math.min(w - 4 - bw / 2, l.x));
        var by = Math.max(18, l.y - 18);
        var edge = l.team ? CONST.TEAM_COLORS[l.team] : CONST.PLAYER_COLORS[(l.color | 0) % CONST.PLAYER_COLORS.length];
        ctx.save(); ctx.shadowColor = 'rgba(40,25,60,0.22)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5;
        ctx.fillStyle = '#FFFFFF'; rrect(bx - bw / 2, by - 18, bw, 18, 7); ctx.fill(); ctx.restore();
        ctx.strokeStyle = edge; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#2E2340'; ctx.fillText(bb.t, bx, by - 3);
        ctx.font = '700 11px Pretendard, "Malgun Gothic", sans-serif';
      }
    });
  }
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function clear() { players = {}; if (ctx && bg) draw(performance.now(), []); }

  root.CJ_JAIL = { init: init, setRoster: setRoster, snap: snap, events: events, bubble: bubble, has: has, clear: clear };
})(typeof self !== 'undefined' ? self : this);
