/* 마시멜로 아케이드 - 대기실 맵 그림 (큰 미리보기·썸네일)
 * 벽(맵마다 다른 장식) + 원근 바닥 + 게임과 같은 2.5D 구조물·탈것·마시멜로 그림. art.js 다음에 불러온다. */
(function (root) {
  var A = root.CJ_ART;
  function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); }
  function lin(c, x0, y0, x1, y1, st) { var g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function seeded(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var TH = {
    office: { wall: ['#EAF1F7', '#D6E3EE'], floor: ['#D3DEE8', '#BCCBD9'], tile: 'rgba(255,255,255,0.45)', base: '#B8C7D6',
      props: [['f', 'of_copier', 2, 2, 0.09, 0.62, 1], ['c', 'of_desk', 2, 0, 0.42, 0.95, 1], ['c', 'of_whiteboard', 2, 0, 0.66, 0.9], ['f', 'of_dispenser', 2, 2, 0.90, 0.62, 1]],
      front: [['b', 'box_white', 0.70, 0.93, 0.95], ['b', 'box_blue', 0.80, 0.95, 0.95], ['b', 'of_monitor', 0.60, 0.95, 0.9], ['r', 'chair', 0.44, 0.985, 1.05, 1], ['m', 'joy', 0.44, 0.985, 1.05, 'chair', 1], ['m', 'star', 0.24, 0.99, 1.0, 0, 1], ['m', 'normal', 0.92, 0.99, 1.0]] },
    mart: { wall: ['#FFF4DC', '#FBE3B8'], floor: ['#FFF8EA', '#F1E2C4'], tile: 'rgba(225,190,130,0.28)', base: '#E9CC98',
      props: [['f', 'mt_fridge', 2, 2, 0.09, 0.6, 1], ['c', 'mt_stand', 3, 0, 0.40, 0.9, 1], ['f', 'mt_checkout', 2, 2, 0.66, 0.55], ['f', 'mt_soda', 2, 2, 0.90, 0.6, 1]],
      front: [['b', 'mt_melon', 0.68, 0.93, 0.95], ['b', 'box_yellow2', 0.92, 0.95, 0.9], ['b', 'mt_pineapple', 0.80, 0.95, 0.9], ['r', 'cart', 0.42, 0.99, 1.05, 1], ['m', 'joy', 0.42, 0.99, 1.05, 'cart', 1], ['m', 'star', 0.60, 1.0, 1.0, 0, 1], ['m', 'normal', 0.15, 1.0, 1.0]] },
    cafe: { wall: ['#F8E7D6', '#EDD1B6'], floor: ['#E7C29A', '#D2A67A'], tile: 'rgba(140,85,45,0.16)', base: '#C99A6E',
      props: [['f', 'cf_oven', 2, 2, 0.09, 0.6], ['f', 'cf_mixer', 2, 2, 0.30, 0.6, 1], ['c', 'cf_table', 1, 0, 0.50, 0.95], ['f', 'cf_coffee', 2, 2, 0.84, 0.6, 1]],
      front: [['b', 'cf_cake', 0.92, 0.95, 0.95], ['b', 'box_pink', 0.15, 0.95, 0.9], ['b', 'cf_latte', 0.78, 0.96, 0.9], ['r', 'cup', 0.60, 0.99, 1.05, 1], ['m', 'joy', 0.60, 0.99, 1.05, 'cup', 1], ['m', 'normal', 0.34, 1.0, 1.0, 0, 1]] },
    xmas: { wall: ['#2F3F6E', '#45588F'], floor: ['#F5F9FF', '#DDE9F7'], tile: 'rgba(150,185,225,0.30)', base: '#C9D9EE',
      props: [['f', 'xm_fireplace', 2, 2, 0.11, 0.62, 1], ['f', 'xm_tree', 3, 3, 0.36, 0.5, 1], ['f', 'xm_reindeer', 1, 1, 0.86, 0.9]],
      front: [['b', 'xm_gift_red', 0.46, 0.92, 1.0], ['b', 'xm_snowbox', 0.55, 0.95, 0.9], ['b', 'xm_snowman', 0.91, 0.94, 1.0], ['r', 'sled', 0.70, 0.99, 1.05, 1], ['m', 'joy', 0.70, 0.99, 1.05, 'sled', 1], ['m', 'star', 0.18, 1.0, 1.0, 0, 1]] }
  };

  // ---- 벽 장식 ----
  function wallDeco(c, id, W, wh, S, thumb) {
    var i, rnd = seeded(7);
    if (id === 'office') {
      // 넓은 창 + 도시 실루엣
      var wx = W * 0.30, ww = W * 0.40, wy = 8 * S, wht = wh - 16 * S;
      rr(c, wx, wy, ww, wht, 8 * S); c.fillStyle = '#FFFFFF'; c.fill();
      rr(c, wx + 4 * S, wy + 4 * S, ww - 8 * S, wht - 8 * S, 5 * S); c.fillStyle = lin(c, 0, wy, 0, wy + wht, [[0, '#BFE3FA'], [1, '#E9F6FF']]); c.fill();
      c.save(); c.clip();
      c.fillStyle = 'rgba(150,180,210,0.45)';
      for (i = 0; i < 10; i++) { var bw = ww / 10, bh = (0.25 + rnd() * 0.5) * wht; c.fillRect(wx + i * bw, wy + wht - bh, bw - 2 * S, bh); }
      ell(c, wx + ww * 0.22, wy + wht * 0.3, 14 * S, 5 * S); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
      ell(c, wx + ww * 0.75, wy + wht * 0.22, 10 * S, 4 * S); c.fill();
      c.restore();
      c.fillStyle = '#FFFFFF'; c.fillRect(wx + ww / 3, wy, 3 * S, wht); c.fillRect(wx + ww * 2 / 3, wy, 3 * S, wht);
      if (!thumb) {
        // 게시판 + 메모지
        var bx = W * 0.09, by = 10 * S; rr(c, bx, by, 44 * S, 30 * S, 4 * S); c.fillStyle = '#E3C7A0'; c.fill();
        ['#FFE680', '#FFC1D0', '#BDE7FF', '#C8F0C4'].forEach(function (col, k) { c.fillStyle = col; c.save(); c.translate(bx + 6 * S + (k % 2) * 18 * S, by + 4 * S + (k >> 1) * 12 * S); c.rotate((k % 2 ? 1 : -1) * 0.06); c.fillRect(0, 0, 13 * S, 10 * S); c.restore(); });
        // 벽시계
        ell(c, W * 0.83, 22 * S, 11 * S, 11 * S); c.fillStyle = '#FFFFFF'; c.fill(); c.lineWidth = 2 * S; c.strokeStyle = '#8FA6BC'; c.stroke();
        c.beginPath(); c.moveTo(W * 0.83, 22 * S); c.lineTo(W * 0.83, 15 * S); c.moveTo(W * 0.83, 22 * S); c.lineTo(W * 0.83 + 5 * S, 24 * S); c.lineWidth = 1.5 * S; c.strokeStyle = '#5B6F86'; c.stroke();
      }
      // 천장 조명
      [0.2, 0.5, 0.8].forEach(function (x) { c.fillStyle = 'rgba(255,255,255,0.8)'; rr(c, W * x - 16 * S, 0, 32 * S, 3 * S, 1.5 * S); c.fill(); });
    } else if (id === 'mart') {
      // 줄무늬 차양
      var n = Math.ceil(W / (18 * S)), aw = W / n, ah = 16 * S;
      for (i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#FFFFFF' : '#FF8C8C'; c.beginPath(); c.moveTo(i * aw, 0); c.lineTo((i + 1) * aw, 0); c.lineTo((i + 1) * aw, ah); c.arc(i * aw + aw / 2, ah, aw / 2, 0, Math.PI); c.closePath(); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,0.05)'; c.fillRect(0, ah + aw / 2, W, 2 * S);
      // 매달린 가격표 (글자 없이 동그라미·별 모양)
      if (!thumb) [0.40, 0.66].forEach(function (x, k) { c.strokeStyle = '#D9B47A'; c.lineWidth = 1 * S; c.beginPath(); c.moveTo(W * x, ah + 6 * S); c.lineTo(W * x, ah + 14 * S); c.stroke(); ell(c, W * x, ah + 23 * S, 11 * S, 11 * S); c.fillStyle = k ? '#FFD54F' : '#FF9DB4'; c.fill(); ell(c, W * x, ah + 23 * S, 7 * S, 7 * S); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill(); });
    } else if (id === 'cafe') {
      // 판벽 + 칠판 + 펜던트 조명 + 가랜드
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, wh * 0.62, W, 2 * S);
      for (i = 0; i < W; i += 14 * S) { c.fillStyle = 'rgba(160,110,70,0.10)'; c.fillRect(i, wh * 0.64, 1.2 * S, wh * 0.36); }
      if (!thumb) {
        var cx = W * 0.60, cw = 60 * S; rr(c, cx, 9 * S, cw, 34 * S, 4 * S); c.fillStyle = '#B98A5E'; c.fill(); rr(c, cx + 3 * S, 12 * S, cw - 6 * S, 28 * S, 3 * S); c.fillStyle = '#4C5A52'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.3 * S; c.lineCap = 'round';
        rr(c, cx + 10 * S, 20 * S, 9 * S, 11 * S, 2 * S); c.stroke(); c.beginPath(); c.arc(cx + 20 * S, 25.5 * S, 3 * S, -1.4, 1.4); c.stroke(); // 컵 낙서
        c.beginPath(); c.moveTo(cx + 28 * S, 21 * S); c.lineTo(cx + 50 * S, 21 * S); c.moveTo(cx + 28 * S, 27 * S); c.lineTo(cx + 46 * S, 27 * S); c.moveTo(cx + 28 * S, 33 * S); c.lineTo(cx + 48 * S, 33 * S); c.stroke();
      }
      // 가랜드
      c.strokeStyle = '#C49A72'; c.lineWidth = 1 * S; c.beginPath(); c.moveTo(0, 6 * S); c.quadraticCurveTo(W * 0.25, 16 * S, W * 0.5, 6 * S); c.quadraticCurveTo(W * 0.75, 16 * S, W, 6 * S); c.stroke();
      var cols = ['#FF9DB4', '#FFD27A', '#9ED8C8', '#F6B38A'];
      for (i = 0; i < 16; i++) { var t = (i + 0.5) / 16, x = t * W, seg = t < 0.5 ? t * 2 : (t - 0.5) * 2, y = 6 * S + 10 * S * 4 * seg * (1 - seg) * 0.5 + 0.5 * S; c.fillStyle = cols[i % 4]; c.beginPath(); c.moveTo(x - 4 * S, y); c.lineTo(x + 4 * S, y); c.lineTo(x, y + 8 * S); c.closePath(); c.fill(); }
    } else if (id === 'xmas') {
      // 밤하늘 창 + 눈 + 가랜드 전구
      var r2 = seeded(11);
      for (i = 0; i < 60; i++) { ell(c, r2() * W, r2() * wh, (0.8 + r2() * 1.3) * S, (0.8 + r2() * 1.3) * S); c.fillStyle = 'rgba(255,255,255,' + (0.5 + r2() * 0.5) + ')'; c.fill(); }
      ell(c, W * 0.62, 18 * S, 9 * S, 9 * S); c.fillStyle = '#FFF4C8'; c.fill(); ell(c, W * 0.62 + 4 * S, 15 * S, 8 * S, 8 * S); c.fillStyle = '#3A4B7E'; c.fill(); // 초승달
      c.strokeStyle = '#3E8A5A'; c.lineWidth = 5 * S; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 5 * S); c.quadraticCurveTo(W * 0.25, 18 * S, W * 0.5, 5 * S); c.quadraticCurveTo(W * 0.75, 18 * S, W, 5 * S); c.stroke();
      var lc = ['#FF6B6B', '#FFD45A', '#7FD0F5', '#FF9DB4'];
      for (i = 0; i < 14; i++) { var t2 = (i + 0.5) / 14, x2 = t2 * W, sg = t2 < 0.5 ? t2 * 2 : (t2 - 0.5) * 2, y2 = 5 * S + 13 * S * 4 * sg * (1 - sg) * 0.5 + 3 * S; ell(c, x2, y2, 2.2 * S, 2.8 * S); c.fillStyle = lc[i % 4]; c.fill(); }
      // 창틀 아래 눈 쌓임
      c.fillStyle = '#FFFFFF'; for (i = 0; i < W; i += 10 * S) { ell(c, i, wh, 8 * S, 4 * S); c.fill(); }
    }
  }

  function mapBanner(id, W, H, thumb) {
    var r = 3, k = document.createElement('canvas'); k.width = Math.round(W * r); k.height = Math.round(H * r);
    var c = k.getContext('2d'); c.scale(r, r);
    var th = TH[id], S = H / 154, wh = H * 0.46, i;
    // 벽
    c.fillStyle = lin(c, 0, 0, 0, wh, [[0, th.wall[0]], [1, th.wall[1]]]); c.fillRect(0, 0, W, wh);
    wallDeco(c, id, W, wh, S, thumb);
    // 바닥 (원근 타일)
    c.fillStyle = lin(c, 0, wh, 0, H, [[0, th.floor[0]], [1, th.floor[1]]]); c.fillRect(0, wh, W, H - wh);
    c.fillStyle = th.base; c.fillRect(0, wh - 2 * S, W, 4 * S);
    c.save(); c.beginPath(); c.rect(0, wh + 2 * S, W, H); c.clip();
    c.strokeStyle = th.tile; c.lineWidth = 1 * S;
    var vx = W / 2, vy = wh - H * 1.1;
    for (i = -14; i <= 14; i++) { var bx = W / 2 + i * 40 * S; c.beginPath(); c.moveTo(bx, H); c.lineTo(vx + (bx - vx) * ((wh - vy) / (H - vy)), wh); c.stroke(); }
    [0.2, 0.42, 0.68].forEach(function (f) { var y = wh + (H - wh) * f * f * 1.6; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); });
    if (id === 'cafe') { c.fillStyle = 'rgba(255,255,255,0.12)'; for (i = 0; i < 6; i++) c.fillRect(0, wh + i * 9 * S, W, 1 * S); }
    c.restore();
    // 벽 앞 소품 (기존 소품 에셋)
    var backY = H * 0.6;
    th.props.forEach(function (p, n) {
      if (thumb && !p[6]) return;
      var sc = p[5] * 0.78 * S, x = p[4] * W;
      if (p[0] === 'c') { // 여러 칸 구조물: 칸 조각을 이어 붙임
        for (var q = 0; q < p[2]; q++) { var pc = A.clusterPieceCanvas(p[1], q), pw = pc.logicalW * sc; c.drawImage(pc, x - p[2] * 48 * sc / 2 + q * 48 * sc - pc.footX * sc, backY + 4 * S - pc.footY * sc, pw, pc.logicalH * sc); }
        return;
      }
      var fc = A.furnitureCanvas(p[1], p[2], p[3], n);
      c.drawImage(fc, x - fc.logicalW * sc / 2, backY + 4 * S - fc.footY * sc, fc.logicalW * sc, fc.logicalH * sc);
    });
    // 바닥 은은한 빛
    var g = c.createRadialGradient(W / 2, H * 0.85, 0, W / 2, H * 0.85, W * 0.5); g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, wh, W, H - wh);
    // 앞줄: 구조물·탈것·마시멜로 (y 순)
    th.front.slice().sort(function (a, b) { return a[3] - b[3]; }).forEach(function (p) {
      if (thumb && !p[p[0] === 'm' ? 6 : 5]) return;
      var x = p[2] * W, y = H * (p[3] - 0.05), s = p[4] * 1.02 * S;
      if (p[0] === 'b') { var bc = A.blockCanvas(p[1]), bw = bc.logicalW * s * 0.8, bh = bc.logicalH * s * 0.8, fy = (bc.footY != null ? bc.footY : bc.logicalH) * s * 0.8; c.drawImage(bc, x - bw / 2, y - fy, bw, bh); }
      else if (p[0] === 'r') { var rc = A.rideCanvas(p[1], 'down', 'back'); c.drawImage(rc, x - 29 * s, y - 60.8 * s, 58 * s, 62 * s); }
      else {
        var lift = p[5] ? A.RIDE_LIFT[p[5]] : 0, body = A.marshmallowBodyCanvas(p[5] ? 'seat' : 'idle', 3, 0), eyes = A.marshmallowEyesCanvas(p[1], 3);
        if (!p[5]) { ell(c, x, y - 1 * S, 15 * s, 4 * s); c.fillStyle = 'rgba(60,40,30,0.14)'; c.fill(); }
        c.drawImage(body, x - 29 * s, y - (60.8 + lift) * s, 58 * s, 62 * s); c.drawImage(eyes, x - 29 * s, y - (60.8 + lift) * s, 58 * s, 62 * s);
        if (p[5]) c.drawImage(A.rideCanvas(p[5], 'down', 'front'), x - 29 * s, y - 60.8 * s, 58 * s, 62 * s);
      }
    });
    // 아래쪽 살짝 어둡게 (맵 이름 가독성)
    c.fillStyle = lin(c, 0, H * 0.7, 0, H, [[0, 'rgba(60,40,80,0)'], [1, 'rgba(60,40,80,0.16)']]); c.fillRect(0, H * 0.7, W, H * 0.3);
    return k;
  }
  A.mapBanner = mapBanner;
})(window);
