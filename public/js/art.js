/*
 * 크레이지 집현동 - 절차적 2.5D 장난감 그래픽 (Canvas 2D)
 * 모든 그래픽은 최초 로딩 시 한 번 그려서 텍스처로 재사용한다.
 * 향후 PNG/WebP 에셋으로 교체할 때는 같은 키로 이미지를 등록하면 된다.
 * 광원: 화면 좌측 상단 / 그림자: 우측 하단
 */
(function (root) {
  'use strict';
  var R = 2; // 내부 해상도 배율 (선명도)
  var T = 48;

  // ---------- 공통 도우미 ----------
  function canvas(w, h, r) {
    r = r || R;
    var c = document.createElement('canvas');
    c.width = Math.ceil(w * r); c.height = Math.ceil(h * r);
    var ctx = c.getContext('2d');
    ctx.scale(r, r);
    c.logicalW = w; c.logicalH = h;
    return { c: c, ctx: ctx };
  }
  function hexToRgb(h) {
    if (h.indexOf('rgb') === 0) return h.replace(/[^\d,.]/g, '').split(',').slice(0, 3).map(Number);
    h = h.replace('#', '');
    return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
  }
  function shade(hex, a) {
    var c = hexToRgb(hex);
    var t = a < 0 ? 0 : 255, p = Math.abs(a);
    return 'rgb(' + c.map(function (v) { return Math.round((t - v) * p + v); }).join(',') + ')';
  }
  function rgba(hex, a) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2); }
  function lin(ctx, x0, y0, x1, y1, stops) { var g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rad(ctx, x, y, r, stops, x0, y0) { var g = ctx.createRadialGradient(x0 != null ? x0 : x, y0 != null ? y0 : y, 0, x, y, r); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function fillWith(ctx, style) { ctx.fillStyle = style; ctx.fill(); }
  // 구 형태 (방사형 그라데이션 + 하이라이트 + 반사광)
  function sphere(ctx, x, y, r, base, opts) {
    opts = opts || {};
    ell(ctx, x, y, r, r * (opts.squash || 1));
    fillWith(ctx, rad(ctx, x, y, r * 1.05, [[0, shade(base, 0.55)], [0.45, base], [1, shade(base, -0.28)]], x - r * 0.42, y - r * 0.45));
    // 반사광
    ctx.save(); ell(ctx, x, y, r, r * (opts.squash || 1)); ctx.clip();
    ell(ctx, x + r * 0.35, y + r * 0.62, r * 0.65, r * 0.32, -0.4);
    ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fill();
    ctx.restore();
    ell(ctx, x - r * 0.38, y - r * 0.42, r * 0.32, r * 0.2, -0.7);
    ctx.fillStyle = 'rgba(255,255,255,' + (opts.gloss != null ? opts.gloss : 0.6) + ')'; ctx.fill();
  }
  // 2.5D 상자: (x,y)~(x+w,y+d) 바닥 점유, 높이 h
  function box(ctx, x, y, w, d, h, top, front, r, opts) {
    opts = opts || {};
    r = r == null ? 6 : r;
    // 앞면
    rr(ctx, x, y + d - h - r, w, h + r, r);
    fillWith(ctx, lin(ctx, 0, y + d - h, 0, y + d, [[0, shade(front, 0.08)], [1, shade(front, -0.18)]]));
    // 윗면
    rr(ctx, x, y - h, w, d, r);
    fillWith(ctx, lin(ctx, x, y - h, x + w * 0.6, y + d - h, [[0, shade(top, 0.22)], [1, top]]));
    // 윗면 모서리 하이라이트
    ctx.save();
    rr(ctx, x + 1, y - h + 1, w - 2, d - 2, Math.max(1, r - 1));
    ctx.strokeStyle = 'rgba(255,255,255,' + (opts.rim != null ? opts.rim : 0.45) + ')'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    // 앞면 상단 경계 음영
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(x + r * 0.5, y + d - h, w - r, 1.5);
  }
  function softShadow(ctx, x, y, w, d, r, a) {
    ctx.save();
    if ('filter' in ctx) ctx.filter = 'blur(3px)';
    rr(ctx, x + 3, y + 4, w, d, r);
    ctx.fillStyle = 'rgba(40,30,60,' + (a || 0.16) + ')'; ctx.fill();
    ctx.restore();
  }
  function star(ctx, x, y, r1, r2, n) {
    ctx.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var r = i % 2 ? r2 : r1, a = -Math.PI / 2 + i * Math.PI / n;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
  }
  function seeded(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // ======================================================================
  // 캐릭터: 모든 플레이어 공통 마시멜로 (머리·몸통 구분 없는 말랑한 둥근 사각 몸 + 아주 작은 발 두 개)
  // 몸통과 눈을 별도 텍스처로 만들어 겹쳐 그린다 → 몸 변형(Squash & Stretch)은 이미지 배율로, 감정은 눈 텍스처 교체로 표현.
  // 좌표계 58x62, 발밑 기준점 y=60.8 (탈것·말풍선·라벨 위치와 호환)
  // ======================================================================
  var CH_W = 58, CH_H = 62, CX = 29;
  var MM = { body: '#FFF9F1', side: '#F2E4D2', toast: '226,190,148', line: '#6B4E3D', eye: '#3B2A22', foot: '#F2DEC4' };
  var SKIN_L = MM.body, SKIN_D = MM.side, INK = MM.eye; // 탈것 손잡이 등에서 쓰는 손 색 = 마시멜로 색
  // 말랑한 네모: 몸통 너비 = 한 칸의 75% (화면 배율 0.93 기준 약 38.7), 가로:세로 = 1:1.15, 눈은 바닥에서 60% 지점
  var MM_L = 9.65, MM_R = 48.35, MM_BOT = 58.4, MM_TOP = MM_BOT - (MM_R - MM_L) * 1.15, EYE_GAP = 8.4;
  var EYE_RATIO = 0.44, EYE_Y = MM_BOT - (MM_BOT - MM_TOP) * EYE_RATIO; // 바닥에서 몸통 높이의 비율 지점
  function setEyeRatio(v) { EYE_RATIO = v; EYE_Y = MM_BOT - (MM_BOT - MM_TOP) * v; } // 미리보기·조정용
  // dent: 충돌 지점 국소 변형 'l' | 'r' | 't' | 'b' + 세기(약 0.12 / 0.22). 실제 충돌체는 변하지 않음
  // 매끈한 둥근 사각형 (윗면·옆면은 아주 완만한 볼록, 울퉁불퉁한 어깨·봉긋한 정수리 없음)
  function mmPath(ctx, dent, amt) {
    var l = MM_L, r = MM_R, t = MM_TOP, b = MM_BOT, k = 13, q = k * 0.55, W0 = r - l, H0 = b - t;
    var dl = dent === 'l' ? W0 * amt : 0, dr = dent === 'r' ? W0 * amt : 0, dt = dent === 't' ? H0 * amt : 0, db = dent === 'b' ? H0 * amt * 0.35 : 0;
    var my = (t + b) / 2, bb = b - db;
    ctx.beginPath();
    ctx.moveTo(l + k, t);
    ctx.bezierCurveTo(CX - 6, t - 0.8 + dt * 0.7, CX + 6, t - 0.8 + dt * 0.7, r - k, t);         // 윗면 (위쪽 충돌 시 눌림)
    ctx.bezierCurveTo(r - k + q, t, r, t + k - q, r, t + k);                                         // 오른쪽 위 모서리
    ctx.bezierCurveTo(r + 0.9 - dr * 0.9, my - 4, r + 0.9 - dr * 0.9, my + 4, r, bb - k);            // 오른쪽 옆면 (옆 충돌 시 안쪽으로 접힘)
    ctx.bezierCurveTo(r, bb - k + q, r - k + q, bb, r - k, bb);                                      // 오른쪽 아래 모서리
    ctx.bezierCurveTo(CX + 6, bb + 0.6, CX - 6, bb + 0.6, l + k, bb);                                // 아랫면
    ctx.bezierCurveTo(l + k - q, bb, l, bb - k + q, l, bb - k);                                      // 왼쪽 아래 모서리
    ctx.bezierCurveTo(l - 0.9 + dl * 0.9, my + 4, l - 0.9 + dl * 0.9, my - 4, l, t + k);             // 왼쪽 옆면
    ctx.bezierCurveTo(l, t + k - q, l + k - q, t, l + k, t);                                         // 왼쪽 위 모서리
    ctx.closePath();
  }
  // 굽기 단계별 색 (0 = 원래 색, 3 = 진하게 탄 갈색). [위, 가운데, 아래, 발]
  var ROAST = [
    ['#FFFCF6', MM.body, '#FBEDE3', MM.foot],
    ['#FBE7C8', '#F1D2A6', '#E7BF8F', '#EBCDA5'],
    ['#EBB980', '#D99E62', '#C6874D', '#D4A06C'],
    ['#B97A4B', '#9E6037', '#874B2B', '#A36A42']
  ];
  function mmFoot(ctx, x, y, lv) { // 동글동글한 작은 발 (너비 = 몸통의 약 27%, 노출 높이 = 몸통의 약 10%)
    ell(ctx, x, y, (MM_R - MM_L) * 0.135, 3.1); ctx.fillStyle = ROAST[lv || 0][3]; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = MM.line; ctx.stroke();
  }
  // frame: 'idle' | 'w1' | 'w2' (걷기: 발을 번갈아 앞으로), lv: 굽기 단계 0~3, dent: 국소 변형 (예: 'l1' 약하게 / 'l2' 강하게)
  function marshmallowBodyCanvas(frame, r, lv, dent) {
    var dSide = dent ? dent[0] : null, dAmt = dent ? (dent[1] === '2' ? 0.22 : 0.12) : 0;
    lv = Math.max(0, Math.min(3, lv | 0));
    var k = canvas(CH_W, CH_H, r), ctx = k.ctx, col = ROAST[lv];
    var fl = 0, fr = 0;
    if (frame === 'w1') { fl = -1.6; fr = 0.4; } else if (frame === 'w2') { fl = 0.4; fr = -1.6; }
    if (frame !== 'seat') { mmFoot(ctx, CX - 8, 59.6 + fl, lv); mmFoot(ctx, CX + 8, 59.6 + fr, lv); } // 탑승 중에는 발을 완전히 숨김
    mmPath(ctx, dSide, dAmt);
    ctx.fillStyle = lin(ctx, 0, MM_TOP, 0, MM_BOT, [[0, col[0]], [0.55, col[1]], [1, col[2]]]); ctx.fill();
    ctx.save(); mmPath(ctx, dSide, dAmt); ctx.clip();
    // 옆면의 아주 옅은 그늘 + 가장자리의 은은한 토스트색 그라데이션 (볼터치 없음)
    ctx.fillStyle = lin(ctx, MM_L, 0, MM_L + 7, 0, [[0, 'rgba(232,214,192,0.55)'], [1, 'rgba(232,214,192,0)']]); ctx.fillRect(MM_L - 2, MM_TOP, 9, 46);
    ctx.fillStyle = lin(ctx, MM_R, 0, MM_R - 7, 0, [[0, 'rgba(232,214,192,0.55)'], [1, 'rgba(232,214,192,0)']]); ctx.fillRect(MM_R - 7, MM_TOP, 9, 46);
    if (lv < 2) {
      ctx.fillStyle = lin(ctx, 0, MM_BOT - 12, 0, MM_BOT + 1, [[0, 'rgba(' + MM.toast + ',0)'], [1, 'rgba(' + MM.toast + ',0.34)']]); ctx.fillRect(MM_L - 2, MM_BOT - 12, 48, 14);
      ctx.fillStyle = lin(ctx, 0, MM_TOP - 1, 0, MM_TOP + 6, [[0, 'rgba(' + MM.toast + ',0.22)'], [1, 'rgba(' + MM.toast + ',0)']]); ctx.fillRect(MM_L - 2, MM_TOP - 2, 48, 8);
    }
    if (lv) { // 구워진 자국: 윗면과 모서리가 더 진하게
      ctx.fillStyle = lin(ctx, 0, MM_TOP - 1, 0, MM_TOP + 9, [[0, 'rgba(90,50,25,' + (0.18 * lv) + ')'], [1, 'rgba(90,50,25,0)']]); ctx.fillRect(MM_L - 2, MM_TOP - 2, 48, 12);
    }
    // 보송한 무광 질감: 강한 반사광 대신 넓고 옅은 밝은 면
    ell(ctx, CX - 6, MM_TOP + 8, 14, 6, -0.15); ctx.fillStyle = 'rgba(255,255,255,' + (lv ? 0.12 : 0.32) + ')'; ctx.fill();
    ctx.restore();
    mmPath(ctx, dSide, dAmt); ctx.lineWidth = 1.15; ctx.lineJoin = 'round'; ctx.strokeStyle = MM.line; ctx.stroke();
    return k.c;
  }
  // 눈만으로 감정 표현 (입·코·눈썹 없음)
  // 기본 세로 타원 / 깜빡임 / 눈웃음 / 놀람(동그랗게 커짐) / 찡그림(><) / 강하게 찡그림 / 공격적 / 소용돌이(기절) / 불안(갇힘)
  // / 납작 / X자(탈락) / 처짐(패배) / 굽기 1·2단계 기본 눈 (3단계는 공격적인 눈)
  var MM_EXPRS = ['normal', 'blink', 'joy', 'star', 'surprised', 'tense', 'tense2', 'angry', 'tired', 'dizzy', 'faint', 'flat', 'xeye', 'sad', 'roast1', 'roast2'];
  var NEW_EYES = { joy: 1, star: 1, surprised: 1, tense: 1 };
  function mmEye(ctx, x, y, expr, s) { // s: -1 왼쪽 눈, 1 오른쪽 눈
    var c = MM.eye;
    var z = NEW_EYES[expr] ? 1.22 : 1.12; // 새로 그린 눈(눈웃음·초롱초롱·놀람·찡그림·불안)은 조금 더 크게
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.translate(-x, -y);
    ctx.fillStyle = c; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 1.1;
    switch (expr) {
      case 'blink': ctx.beginPath(); ctx.moveTo(x - 1.7, y + 0.6); ctx.lineTo(x + 1.7, y + 0.6); ctx.stroke(); break;
      case 'joy': ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(x, y + 1.4, 2.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); break; // 부드러운 반달 눈웃음
      case 'star': ell(ctx, x, y, 2.35, 2.95); ctx.fill(); eyeHi(ctx, x - s * 0.7, y - 1.1, 1.05); eyeHi(ctx, x + s * 0.8, y + 1.15, 0.5); break; // 초롱초롱 (별 대신 흰 하이라이트)
      case 'surprised': ell(ctx, x, y, 2.2, 2.6); ctx.fill(); eyeHi(ctx, x - s * 0.6, y - 0.9, 0.7); break;
      case 'tense': ctx.lineWidth = 1.45; ctx.beginPath(); ctx.moveTo(x + s * 1.9, y - 1.9); ctx.quadraticCurveTo(x - s * 0.6, y - 0.2, x - s * 1.6, y); ctx.quadraticCurveTo(x - s * 0.6, y + 0.2, x + s * 1.9, y + 1.9); ctx.stroke(); break;
      case 'angry':
        // 눈 안쪽(얼굴 가운데 쪽)이 낮게 깎인 눈 = 화남
        ctx.save(); ctx.beginPath(); ctx.moveTo(x - s * 3, y + 0.4); ctx.lineTo(x + s * 3, y - 3.6); ctx.lineTo(x + s * 3, y + 4); ctx.lineTo(x - s * 3, y + 4); ctx.closePath(); ctx.clip();
        ell(ctx, x, y + 0.3, 2, 2.7); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.moveTo(x - s * 2.6, y + 0.1); ctx.lineTo(x + s * 2.4, y - 2.9); ctx.stroke(); break;
      case 'tired':
        ctx.save(); ctx.beginPath(); ctx.rect(x - 3, y, 6, 4); ctx.clip(); ell(ctx, x, y, 1.9, 2.4); ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.moveTo(x - 2.3, y); ctx.lineTo(x + 2.3, y); ctx.stroke(); break;
      case 'dizzy':
        ctx.lineWidth = 0.9; ctx.beginPath();
        for (var a = 0; a <= Math.PI * 4.2; a += 0.25) { var rr2 = 0.25 + a * 0.19; var px2 = x + Math.cos(a * s) * rr2, py2 = y + Math.sin(a * s) * rr2; if (a === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2); }
        ctx.stroke(); break;
      case 'faint': ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 2.4, y + 0.4); ctx.lineTo(x + 2.4, y + 0.4); ctx.stroke(); break;
      case 'tense2': ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x + s * 2.3, y - 2.6); ctx.lineTo(x - s * 2, y); ctx.lineTo(x + s * 2.3, y + 2.6); ctx.stroke(); break;
      case 'flat': ell(ctx, x, y + 0.6, 2.6, 0.9); ctx.fill(); break;
      case 'xeye': ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x + 2, y + 2); ctx.moveTo(x + 2, y - 2); ctx.lineTo(x - 2, y + 2); ctx.stroke(); break;
      case 'sad': // 바깥쪽이 처진 눈
        ctx.save(); ctx.beginPath(); ctx.moveTo(x - s * 3, y - 3.4); ctx.lineTo(x + s * 3, y - 0.8); ctx.lineTo(x + s * 3, y + 4); ctx.lineTo(x - s * 3, y + 4); ctx.closePath(); ctx.clip();
        ell(ctx, x, y + 0.3, 1.9, 2.6); ctx.fill(); ctx.restore(); break;
      case 'roast1': ell(ctx, x, y, 2.05, 2.95); ctx.fill(); break; // 약간 커진 놀란 눈
      case 'roast2': // 거의 일자, 바깥쪽 끝이 약 5도 올라감
        ctx.save(); ctx.translate(x, y); ctx.rotate(-s * 5 * Math.PI / 180); ell(ctx, 0, 0.3, 2.3, 0.85); ctx.fill(); ctx.restore(); break;
      default: // 기본: 단순한 짙은 갈색 세로 타원 눈 (반짝임 없음)
        ell(ctx, x, y, 1.75, 2.75); ctx.fill();
    }
    ctx.restore();
  }
  function eyeHi(ctx, x, y, r) { var f = ctx.fillStyle; ctx.fillStyle = '#FFFFFF'; ell(ctx, x, y, r, r); ctx.fill(); ctx.fillStyle = f; }
  function marshmallowEyesCanvas(expr, r) {
    var k = canvas(CH_W, CH_H, r), ctx = k.ctx;
    mmEye(ctx, CX - EYE_GAP, EYE_Y, expr, -1); mmEye(ctx, CX + EYE_GAP, EYE_Y, expr, 1);
    if (expr === 'surprised') { // 놀람: 머리 위 작은 느낌표
      ctx.save(); ctx.translate(CX + 17, MM_TOP - 1); ctx.rotate(0.18);
      ctx.fillStyle = '#F2A23A'; rr(ctx, -1.6, -11.5, 3.2, 8, 1.6); ctx.fill(); ell(ctx, 0, -0.9, 1.7, 1.7); ctx.fill();
      ctx.restore();
    }
    return k.c;
  }
  // 납작해지기: 바닥에 거의 두께 없이 퍼진 비대칭 타원 (너비 = 타일 95% ≈ 캔버스 49, 약 12도 기울기, 발·입체 그림자 없음)
  function marshmallowFlatCanvas(lv) {
    lv = Math.max(0, Math.min(3, lv | 0));
    var k = canvas(CH_W, CH_H), ctx = k.ctx, col = ROAST[lv];
    ctx.save(); ctx.translate(CX, 54); ctx.rotate(-12 * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(-24.5, 0.5);
    ctx.bezierCurveTo(-24.5, -6.5, -12, -8.6, -1, -8);
    ctx.bezierCurveTo(9, -7.6, 18, -8.4, 23.5, -3.4);
    ctx.bezierCurveTo(26, -0.6, 23, 4.8, 14, 6.4);
    ctx.bezierCurveTo(5, 8.2, -6, 7.4, -15, 6.6);
    ctx.bezierCurveTo(-21.5, 6, -24.5, 4.2, -24.5, 0.5);
    ctx.closePath();
    fillWith(ctx, lin(ctx, 0, -8, 0, 7, [[0, col[0]], [0.6, col[1]], [1, col[2]]]));
    ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(107,78,61,0.55)'; ctx.stroke();
    ell(ctx, -6, -4.5, 9, 2, -0.05); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
    ctx.fillStyle = MM.eye; ell(ctx, -5.2, -0.6, 2.8, 0.85); ctx.fill(); ell(ctx, 5.6, -0.9, 2.8, 0.85); ctx.fill(); // 가로로 눌린 눈
    ctx.restore();
    return k.c;
  }
  // DOM UI(대기실·결과 화면)용 합성 이미지
  function marshmallowCanvas(expr, frame, r, lv) {
    var k = canvas(CH_W, CH_H, r || 3);
    var b = marshmallowBodyCanvas(frame || 'idle', r || 3, lv), e = marshmallowEyesCanvas(expr || 'normal', r || 3);
    k.ctx.drawImage(b, 0, 0, CH_W, CH_H); k.ctx.drawImage(e, 0, 0, CH_W, CH_H);
    return k.c;
  }
  // 팀전 머리띠: 몸통과 같은 크기·기준점의 투명 그림 (몸통 모양으로 잘라 몸 밖으로 안 삐져나옴, 오른쪽에 작은 리본 꽁다리)
  function headbandCanvas(color) {
    var k = canvas(CH_W, CH_H), ctx = k.ctx; // 몸통 텍스처와 같은 해상도(R)
    ctx.drawImage(marshmallowBodyCanvas('idle', null, 0), 0, 0, CH_W, CH_H); // 몸통 모양 = 자르는 틀
    ctx.globalCompositeOperation = 'source-in';
    ctx.beginPath(); ctx.moveTo(0, 17.2); ctx.quadraticCurveTo(29, 21.2, 58, 17.2); ctx.lineTo(58, 26.8); ctx.quadraticCurveTo(29, 30.8, 0, 26.8); ctx.closePath(); // 띠 두께 약 9.5px
    fillWith(ctx, lin(ctx, 0, 17, 0, 30, [[0, shade(color, 0.25)], [1, shade(color, -0.12)]]));
    ctx.globalCompositeOperation = 'source-over';
    // 띠 아래·위 얇은 선 (몸통 위에서만 보이게 틀로 다시 자름)
    var ln = canvas(CH_W, CH_H), lc = ln.ctx;
    lc.drawImage(marshmallowBodyCanvas('idle', null, 0), 0, 0, CH_W, CH_H); lc.globalCompositeOperation = 'source-in';
    lc.strokeStyle = shade(color, -0.4); lc.lineWidth = 0.9;
    lc.beginPath(); lc.moveTo(0, 17.2); lc.quadraticCurveTo(29, 21.2, 58, 17.2); lc.stroke();
    lc.beginPath(); lc.moveTo(0, 26.8); lc.quadraticCurveTo(29, 30.8, 58, 26.8); lc.stroke();
    ctx.drawImage(ln.c, 0, 0, CH_W, CH_H);
    // 작은 리본 꽁다리 (몸 오른쪽 가장자리 밖으로 살짝)
    ctx.beginPath(); ctx.moveTo(47.5, 20.2); ctx.quadraticCurveTo(51.8, 17, 54.4, 18.9); ctx.quadraticCurveTo(51.9, 21.6, 54, 25.4); ctx.quadraticCurveTo(50.6, 25.4, 47.5, 25); ctx.closePath();
    ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = shade(color, -0.4); ctx.stroke();
    return k.c;
  }
  // 어지러움 상태: 머리 위를 도는 작은 별
  function dizzyStarCanvas() {
    var k = canvas(10, 10), ctx = k.ctx;
    star(ctx, 5, 5, 4.2, 1.9, 5); ctx.fillStyle = '#FFD54A'; ctx.fill(); ctx.lineWidth = 0.8; ctx.strokeStyle = '#D79A2A'; ctx.stroke();
    return k.c;
  }

  // ======================================================================
  // 탈것 (캐릭터와 같은 58x62 좌표계, 발밑 기준점 동일) — back: 캐릭터 뒤 / front: 캐릭터 앞
  // ======================================================================
  // 탈것 전체 너비 = 한 칸의 95% (화면 배율 0.93 기준 약 49), 마시멜로는 좌석·바구니·잔 안에 들어가 몸통 하단 약 40%가 가려짐, 발은 숨김
  var RIDE_LIFT = { chair: 12, cart: 15, cup: 14, sled: 13 }; // 눈(바닥에서 44%)이 탈것 위로 보이도록 (몸통 하단 약 35~38% 가림)
  var RW = 49; // 탈것 너비 (캔버스 단위)
  function wheel(ctx, x, y, r, c) { ell(ctx, x, y, r, r * 0.9); ctx.fillStyle = c || '#3A3F4D'; ctx.fill(); ell(ctx, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); }
  function snowflake(ctx, x, y, r) {
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    for (var a = 0; a < 3; a++) { var c = Math.cos(a * Math.PI / 3) * r, s0 = Math.sin(a * Math.PI / 3) * r; ctx.beginPath(); ctx.moveTo(x - c, y - s0); ctx.lineTo(x + c, y + s0); ctx.stroke(); }
  }
  function drawRide(ctx, type, dir, layer) {
    var cx = CX, side = dir === 'side', up = dir === 'up';
    var hw = side ? 0.86 : 1, W2 = RW / 2 * hw, L = cx - W2, R2 = cx + W2;
    if (type === 'chair') { // 집현동: 사무용 의자 (등받이·좌석·팔걸이·바퀴)
      var C1 = '#9C88EC', C2 = '#7A64D2';
      var backrest = function (y0) { rr(ctx, cx - W2 * 0.8, y0, W2 * 1.6, 30, 10); fillWith(ctx, lin(ctx, 0, y0, 0, y0 + 30, [[0, shade(C1, 0.18)], [1, C2]])); ctx.fillStyle = 'rgba(255,255,255,0.25)'; rr(ctx, cx - W2 * 0.6, y0 + 3, W2 * 0.7, 3, 1.5); ctx.fill(); };
      if (layer === 'back') { if (!up) backrest(6); return; }
      // 바퀴 다리 (5개)
      ctx.fillStyle = '#4A4F5E'; ctx.fillRect(cx - 1.6, 49, 3.2, 6);
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#4A4F5E'; ctx.lineCap = 'round';
      [[-1, 0], [1, 0], [-0.45, 1], [0.45, 1]].forEach(function (d) { ctx.beginPath(); ctx.moveTo(cx, 54.5); ctx.lineTo(cx + d[0] * W2 * 0.75, 56.5 + d[1] * 1.6); ctx.stroke(); });
      wheel(ctx, cx - W2 * 0.75, 58.4, 2.2); wheel(ctx, cx + W2 * 0.75, 58.4, 2.2); wheel(ctx, cx - W2 * 0.34, 60, 2.2); wheel(ctx, cx + W2 * 0.34, 60, 2.2);
      if (up) { backrest(14); return; }
      // 좌석 (몸통 하단을 가림)
      rr(ctx, L + 3, 31, W2 * 2 - 6, 19, 8); fillWith(ctx, lin(ctx, 0, 31, 0, 50, [[0, shade(C1, 0.22)], [1, C2]]));
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, L + 9, 33, W2 * 2 - 18, 2.4, 1.2); ctx.fill();
      // 팔걸이 (팔처럼 보이지 않게 좌석과 붙은 통통한 받침)
      if (!side) { [L - 1, R2 - 8].forEach(function (x0) { rr(ctx, x0, 25, 9, 21, 4.5); fillWith(ctx, lin(ctx, x0, 0, x0 + 8, 0, [[0, shade(C1, 0.1)], [1, shade(C2, -0.05)]])); }); }
      else { rr(ctx, cx - 3, 28, 10, 15, 4); fillWith(ctx, lin(ctx, 0, 28, 0, 43, [[0, shade(C1, 0.1)], [1, C2]])); }
    } else if (type === 'cart') { // 마트: 쇼핑카트 (바구니 안에 탑승, 빨간 손잡이·바퀴)
      var bx0 = L + 1, bx1 = R2 - 1, top = 28, bot = 52;
      if (layer === 'back') {
        // 손잡이 (뒤쪽)
        ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = '#B9C2CF';
        ctx.beginPath(); ctx.moveTo(bx1 - 2, top); ctx.lineTo(bx1 + 1, 17); ctx.stroke();
        rr(ctx, bx1 - 9, 14.5, 13, 4.2, 2.1); ctx.fillStyle = '#F2607A'; ctx.fill();
        // 바구니 뒤쪽 벽
        rr(ctx, bx0 + 2, top - 2, bx1 - bx0 - 4, 4, 2); ctx.fillStyle = '#C7CFDB'; ctx.fill();
        return;
      }
      wheel(ctx, bx0 + 6, 58.6, 2.6, '#F2607A'); wheel(ctx, bx1 - 6, 58.6, 2.6, '#F2607A');
      ctx.fillStyle = '#9AA6B6'; ctx.fillRect(bx0 + 4, 54, bx1 - bx0 - 8, 2);
      ctx.beginPath(); ctx.moveTo(bx0, top); ctx.lineTo(bx1, top); ctx.lineTo(bx1 - 3, bot); ctx.lineTo(bx0 + 3, bot); ctx.closePath();
      ctx.fillStyle = 'rgba(214,222,234,0.92)'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#A9B4C4'; ctx.stroke();
      ctx.strokeStyle = 'rgba(150,162,182,0.95)'; ctx.lineWidth = 1;
      for (var i = 1; i < 6; i++) { var gx = bx0 + i * (bx1 - bx0) / 6; ctx.beginPath(); ctx.moveTo(gx, top + 1); ctx.lineTo(gx - (gx - cx) * 0.12, bot - 1); ctx.stroke(); }
      [36, 44].forEach(function (yy) { ctx.beginPath(); ctx.moveTo(bx0 + 1.5, yy); ctx.lineTo(bx1 - 1.5, yy); ctx.stroke(); });
      rr(ctx, bx0 - 1, top - 1.4, bx1 - bx0 + 2, 3, 1.5); ctx.fillStyle = '#E8EDF3'; ctx.fill();
      if (up) { rr(ctx, cx - 7, 30, 14, 4.2, 2.1); ctx.fillStyle = '#F2607A'; ctx.fill(); }
    } else if (type === 'cup') { // 카페: 커피잔 (잔 안에 탑승, 받침 접시·손잡이·원두)
      var cw = RW * hw - 9, ctop = 29, cbot = 56;
      if (layer === 'back') {
        ell(ctx, cx, ctop, cw / 2, 4.2); ctx.fillStyle = '#E9DCCB'; ctx.fill();
        ell(ctx, cx, ctop + 0.4, cw / 2 - 2, 3); ctx.fillStyle = '#8A5434'; ctx.fill();
        return;
      }
      ell(ctx, cx, 58.6, RW * hw / 2, 3.4); ctx.fillStyle = '#EADBC6'; ctx.fill(); // 받침 접시
      ell(ctx, cx, 57.8, RW * hw / 2 - 2, 2.6); ctx.fillStyle = '#FFF8EE'; ctx.fill();
      if (!up) { ctx.beginPath(); ctx.arc(cx + cw / 2 + 1, 41, 5.5, -1.25, 1.25); ctx.lineWidth = 3; ctx.strokeStyle = '#F4E8D8'; ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - cw / 2, ctop); ctx.lineTo(cx + cw / 2, ctop); ctx.bezierCurveTo(cx + cw / 2, cbot - 6, cx + cw / 2 - 6, cbot, cx, cbot); ctx.bezierCurveTo(cx - cw / 2 + 6, cbot, cx - cw / 2, cbot - 6, cx - cw / 2, ctop); ctx.closePath();
      fillWith(ctx, lin(ctx, cx - cw / 2, 0, cx + cw / 2, 0, [[0, '#FFFDF8'], [0.6, '#FBF1E4'], [1, '#E9D6BE']]));
      ctx.save(); ctx.clip(); ctx.fillStyle = '#9A6440'; ctx.fillRect(cx - cw / 2, ctop + 4.5, cw, 2.6); ctx.restore();
      if (!up) { ell(ctx, cx, 46, 4, 3, 0.4); ctx.fillStyle = '#7A4A2E'; ctx.fill(); ctx.strokeStyle = '#4E2E1C'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(cx - 2.2, 44.4); ctx.quadraticCurveTo(cx, 46, cx + 2.2, 47.6); ctx.stroke(); }
      ell(ctx, cx - cw / 2 + 5, 41, 1.6, 4, 0.15); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    } else if (type === 'sled') { // 크리스마스: 썰매 (좌석 안에 탑승, 금색 장식·눈 결정, 금색 날)
      if (layer === 'back') {
        if (!up) { rr(ctx, L + 5, 15, W2 * 2 - 10, 20, 7); fillWith(ctx, lin(ctx, 0, 15, 0, 35, [[0, '#F06A6A'], [1, '#C93D45']])); ctx.lineWidth = 2.2; ctx.strokeStyle = '#F2C14E'; ctx.beginPath(); ctx.moveTo(L + 7, 16.5); ctx.quadraticCurveTo(cx, 12, R2 - 7, 16.5); ctx.stroke(); }
        return;
      }
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#F2C14E'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(L + 2, 58.5); ctx.lineTo(R2 - 4, 58.5); ctx.quadraticCurveTo(R2 + 1.5, 58.5, R2, 53.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L + 2, 58.5); ctx.quadraticCurveTo(L - 1.5, 58, L, 55); ctx.stroke();
      ctx.fillStyle = '#F2C14E'; ctx.fillRect(L + 9, 51, 2, 7); ctx.fillRect(R2 - 11, 51, 2, 7);
      rr(ctx, L + 1, 30, W2 * 2 - 2, 23, 8); fillWith(ctx, lin(ctx, 0, 30, 0, 53, [[0, '#F47272'], [1, '#CC3F48']]));
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#F2C14E'; ctx.beginPath(); ctx.moveTo(L + 2, 32); ctx.bezierCurveTo(L + 10, 28, cx - 6, 34, cx, 31); ctx.bezierCurveTo(cx + 6, 34, R2 - 10, 28, R2 - 2, 32); ctx.stroke();
      if (!up) snowflake(ctx, cx, 43, 4.4);
    }
  }
  // 탈것 파괴 파편 (충돌 판정 없음, 약 1초 후 제거) i: 0~2
  function ridePieceCanvas(type, i) {
    var k = canvas(22, 22), ctx = k.ctx;
    if (type === 'chair') {
      if (i === 0) { rr(ctx, 2, 3, 18, 14, 5); fillWith(ctx, lin(ctx, 0, 3, 0, 17, [[0, '#B4A4F2'], [1, '#7A64D2']])); }
      else { wheel(ctx, 11, 11, 5); }
    } else if (type === 'cart') {
      if (i === 0) { rr(ctx, 2, 4, 18, 13, 2); ctx.fillStyle = 'rgba(214,222,234,0.95)'; ctx.fill(); ctx.strokeStyle = '#A9B4C4'; ctx.lineWidth = 1; for (var g = 1; g < 4; g++) { ctx.beginPath(); ctx.moveTo(2 + g * 4.5, 4); ctx.lineTo(2 + g * 4.5, 17); ctx.stroke(); } ctx.strokeRect(2, 4, 18, 13); }
      else { wheel(ctx, 11, 11, 5, '#F2607A'); }
    } else if (type === 'cup') {
      if (i === 0) { ctx.beginPath(); ctx.moveTo(3, 5); ctx.lineTo(18, 7); ctx.lineTo(14, 18); ctx.lineTo(5, 15); ctx.closePath(); fillWith(ctx, lin(ctx, 0, 5, 22, 18, [[0, '#FFFDF8'], [1, '#E3CDB2']])); }
      else if (i === 1) { ell(ctx, 11, 13, 9, 4); ctx.fillStyle = 'rgba(122,74,46,0.85)'; ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(6, 4); ctx.lineTo(16, 8); ctx.lineTo(9, 17); ctx.closePath(); ctx.fillStyle = '#F6ECDF'; ctx.fill(); }
    } else {
      if (i === 0) { rr(ctx, 2, 5, 18, 12, 5); fillWith(ctx, lin(ctx, 0, 5, 0, 17, [[0, '#F47272'], [1, '#CC3F48']])); snowflake(ctx, 11, 11, 3); }
      else { ctx.lineWidth = 2.4; ctx.strokeStyle = '#F2C14E'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(3, 15); ctx.lineTo(16, 15); ctx.quadraticCurveTo(20, 15, 19, 10); ctx.stroke(); }
    }
    return k.c;
  }
  function rideCanvas(type, dir, layer) {
    var k = canvas(CH_W, CH_H);
    drawRide(k.ctx, type, dir, layer);
    return k.c;
  }
  // 아이템 아이콘용 미니 탈것
  function rideIcon(ctx, type, cx, cy) {
    ctx.save(); ctx.translate(cx - 29 * 0.62, cy - 56 * 0.62); ctx.scale(0.62, 0.62);
    drawRide(ctx, type, 'down', 'back'); drawRide(ctx, type, 'down', 'front');
    if (type === 'chair') { rr(ctx, CX - 9.5, 35, 19, 17, 6); ctx.fillStyle = '#4A5A80'; ctx.fill(); drawRide(ctx, type, 'down', 'front'); }
    ctx.restore();
  }

  // ---------- 기믹 연출 텍스처 ----------
  function sprayCanvas() { // 정수기 분출: 피해 물줄기와 구분되는 점선형 물보라
    var k = canvas(T, T), ctx = k.ctx;
    var rnd = seeded(21);
    for (var i = 0; i < 16; i++) { ell(ctx, 6 + rnd() * 36, 8 + rnd() * 32, 1.5 + rnd() * 2.6, 1.5 + rnd() * 2.6); ctx.fillStyle = 'rgba(120,205,255,' + (0.45 + rnd() * 0.4) + ')'; ctx.fill(); }
    rr(ctx, 4, 4, T - 8, T - 8, 10); ctx.strokeStyle = 'rgba(120,205,255,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
    return k.c;
  }
  function splashBigCanvas() {
    var k = canvas(150, 130), ctx = k.ctx;
    var rnd = seeded(77);
    ell(ctx, 75, 96, 66, 26); ctx.fillStyle = rad(ctx, 75, 96, 66, [[0, 'rgba(150,220,255,0.75)'], [1, 'rgba(150,220,255,0)']]); ctx.fill();
    // 왕관 모양 물기둥
    for (var i = 0; i < 9; i++) {
      var a = -Math.PI / 2 + (i - 4) * 0.32, len = 54 + rnd() * 26, w = 9 + rnd() * 5;
      ctx.save(); ctx.translate(75, 92); ctx.rotate(a + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(-w * 0.6, -len * 0.6, 0, -len); ctx.quadraticCurveTo(w * 0.6, -len * 0.6, w, 0); ctx.closePath();
      fillWith(ctx, lin(ctx, 0, 0, 0, -len, [[0, 'rgba(70,170,250,0.85)'], [0.6, 'rgba(140,215,255,0.9)'], [1, 'rgba(255,255,255,0.95)']]));
      ell(ctx, 0, -len - 4, w * 0.55, w * 0.55); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
      ctx.restore();
    }
    for (var j = 0; j < 22; j++) { var r = 2 + rnd() * 5; ell(ctx, 10 + rnd() * 130, 6 + rnd() * 90, r, r); ctx.fillStyle = j % 3 ? 'rgba(120,205,255,0.85)' : 'rgba(255,255,255,0.95)'; ctx.fill(); }
    ell(ctx, 75, 90, 30, 14); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    return k.c;
  }
  // 정수기 특수 물줄기 한 칸 (가로 방향, 세로는 회전해서 재사용). 일반 물줄기와 구분되도록 넓은 하늘색 띠 + 흰 심
  function jetCanvas() {
    var k = canvas(T, T), ctx = k.ctx;
    ctx.fillStyle = lin(ctx, 0, 6, 0, T - 6, [[0, 'rgba(90,185,255,0)'], [0.2, 'rgba(90,185,255,0.75)'], [0.5, 'rgba(225,246,255,0.95)'], [0.8, 'rgba(90,185,255,0.75)'], [1, 'rgba(90,185,255,0)']]);
    ctx.fillRect(0, 6, T, T - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(0, T / 2 - 2.5, T, 5);
    var rnd = seeded(5);
    for (var i = 0; i < 6; i++) { ell(ctx, rnd() * T, 8 + rnd() * (T - 16), 2 + rnd() * 2, 1.5 + rnd()); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
    return k.c;
  }
  function glowCanvas(color) {
    var k = canvas(96, 96), ctx = k.ctx;
    ell(ctx, 48, 48, 46, 40); ctx.fillStyle = rad(ctx, 48, 48, 46, [[0, rgba(color, 0.75)], [0.6, rgba(color, 0.35)], [1, rgba(color, 0)]]); ctx.fill();
    return k.c;
  }

  // ======================================================================
  // 물풍선 / 물줄기 / 감금 물방울
  // ======================================================================
  function balloonCanvas() {
    // 동그란 물풍선 (이전보다 15% 크게) + 몸통에 붙은 작은 꼭다리를 10° 살짝 기울임
    var k = canvas(52, 56), ctx = k.ctx;
    var cx = 26, cy = 32, r = 19;
    ell(ctx, cx, cy, r, r * 0.97);
    fillWith(ctx, rad(ctx, cx, cy, r * 1.05, [[0, 'rgba(235,250,255,0.96)'], [0.35, 'rgba(140,220,255,0.88)'], [0.8, 'rgba(50,170,240,0.9)'], [1, 'rgba(30,130,215,0.95)']], cx - r * 0.36, cy - r * 0.42));
    // 내부 반사광
    ctx.save(); ell(ctx, cx, cy, r, r * 0.97); ctx.clip();
    ell(ctx, cx + r * 0.3, cy + r * 0.55, r * 0.66, r * 0.3, -0.5); ctx.fillStyle = 'rgba(200,245,255,0.35)'; ctx.fill();
    ctx.restore();
    ell(ctx, cx - r * 0.4, cy - r * 0.42, r * 0.33, r * 0.2, -0.7); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    ell(ctx, cx + r * 0.06, cy - r * 0.7, r * 0.1, r * 0.066); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    // 꼭다리: 몸통에서 바로 올라오는 잘록한 목 + 그 위에 붙은 동그란 매듭 (떨어지지 않게 겹쳐 그림)
    var t = 0.17, s = 1.05;
    ctx.save(); ctx.translate(cx + Math.sin(t) * r * 0.94, cy - Math.cos(t) * r * 0.94); ctx.rotate(t);
    ctx.beginPath(); ctx.moveTo(-3.4 * s, 2.4 * s); ctx.quadraticCurveTo(-1.1 * s, 0, -1.3 * s, -2.2 * s); ctx.lineTo(1.3 * s, -2.2 * s); ctx.quadraticCurveTo(1.1 * s, 0, 3.4 * s, 2.4 * s); ctx.closePath();
    fillWith(ctx, lin(ctx, 0, -2.4 * s, 0, 2.4 * s, [[0, '#6CC8FA'], [1, '#2E9BE0']]));
    ell(ctx, 0, -2.9 * s, 2.3 * s, 1.5 * s); ctx.fillStyle = '#3FA6E8'; ctx.fill();
    ell(ctx, -0.7 * s, -3.3 * s, 0.8 * s, 0.45 * s); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.restore();
    return k.c;
  }

  function flameCanvas(kind) {
    var k = canvas(T, T), ctx = k.ctx;
    var core = 'rgba(255,255,255,0.95)';
    if (kind === 'center') {
      ell(ctx, 24, 24, 21, 21);
      fillWith(ctx, rad(ctx, 24, 24, 22, [[0, core], [0.35, 'rgba(190,240,255,0.95)'], [0.75, 'rgba(70,190,250,0.85)'], [1, 'rgba(60,170,245,0)']]));
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4 + 0.3;
        ell(ctx, 24 + Math.cos(a) * 15, 24 + Math.sin(a) * 15, 4.5, 4.5);
        ctx.fillStyle = 'rgba(210,245,255,0.8)'; ctx.fill();
      }
      ell(ctx, 18, 18, 4, 2.6, -0.6); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    } else {
      var tip = kind === 'tip';
      ctx.beginPath();
      if (tip) { ctx.moveTo(0, 9); ctx.lineTo(26, 9); ctx.quadraticCurveTo(46, 9, 46, 24); ctx.quadraticCurveTo(46, 39, 26, 39); ctx.lineTo(0, 39); ctx.closePath(); }
      else rr(ctx, -6, 9, 60, 30, 13);
      fillWith(ctx, lin(ctx, 0, 9, 0, 39, [[0, 'rgba(90,195,250,0.75)'], [0.3, 'rgba(180,238,255,0.92)'], [0.5, core], [0.7, 'rgba(180,238,255,0.92)'], [1, 'rgba(70,175,240,0.8)']]));
      // 거품
      var rnd = seeded(kind === 'tip' ? 7 : 3);
      for (var j = 0; j < 7; j++) {
        ell(ctx, rnd() * 44 + 2, 12 + rnd() * 24, 1.2 + rnd() * 2.2, 1.2 + rnd() * 2.2);
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(0, 14, tip ? 30 : 48, 2);
    }
    return k.c;
  }

  function bubbleCanvas() {
    var k = canvas(64, 64), ctx = k.ctx;
    ell(ctx, 32, 32, 29, 29);
    fillWith(ctx, rad(ctx, 32, 32, 30, [[0, 'rgba(225,248,255,0.12)'], [0.68, 'rgba(160,228,255,0.2)'], [0.9, 'rgba(95,195,250,0.72)'], [1, 'rgba(255,255,255,0.85)']], 24, 22)); // 투명 물막: 중앙 약 12%, 가장자리 약 75%
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke();
    ell(ctx, 20, 18, 8, 4.5, -0.7); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    ell(ctx, 45, 47, 5, 2.2, -0.7); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
    ell(ctx, 30, 9, 1.8, 1.2); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    return k.c;
  }

  // ======================================================================
  // 아이템 (공통 토큰 + 장난감 오브젝트)
  // ======================================================================
  var ITEM_TINT = { balloon: '#BFE8FF', water: '#C9F1FF', coffee: '#F5DEC4', needle: '#FFD1D6', umbrella: '#FFF0B8', glove: '#FFD6D6', ride: '#E7DDFF', coupon_throw: '#FFD9D0', coupon_piggy: '#FFDCEB', coupon_roast: '#FFE6C7', coupon_flat: '#DDF3FF' };

  function drawItemObject(ctx, type, cx, cy) {
    if (type.indexOf('ride_') === 0) { rideIcon(ctx, type.slice(5), cx, cy + 2); return; }
    switch (type) {
      case 'coupon_throw': case 'coupon_piggy': case 'coupon_roast': case 'coupon_flat': { // 쿠폰 4종: 같은 쿠폰 모양 + 기술 아이콘
        var cw = 22, ch = 14, x0 = cx - cw / 2, y0 = cy - ch / 2 + 1;
        var cc = { coupon_throw: ['#FF9E8F', '#F26F64', '#C9514A'], coupon_piggy: ['#FFC2DA', '#F78BB5', '#C95B88'], coupon_roast: ['#FFC98A', '#EE9B47', '#BE6E25'], coupon_flat: ['#A8DCFF', '#6BB8F0', '#3F8CC9'] }[type];
        ctx.save(); ctx.translate(cx, cy + 1); ctx.rotate(-0.12); ctx.translate(-cx, -cy - 1);
        ctx.beginPath(); ctx.moveTo(x0 + 2, y0); ctx.lineTo(x0 + cw - 2, y0); ctx.quadraticCurveTo(x0 + cw, y0, x0 + cw, y0 + 2);
        ctx.lineTo(x0 + cw, y0 + ch / 2 - 2); ctx.arc(x0 + cw, y0 + ch / 2, 2, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(x0 + cw, y0 + ch - 2);
        ctx.quadraticCurveTo(x0 + cw, y0 + ch, x0 + cw - 2, y0 + ch); ctx.lineTo(x0 + 2, y0 + ch); ctx.quadraticCurveTo(x0, y0 + ch, x0, y0 + ch - 2);
        ctx.lineTo(x0, y0 + ch / 2 + 2); ctx.arc(x0, y0 + ch / 2, 2, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(x0, y0 + 2); ctx.quadraticCurveTo(x0, y0, x0 + 2, y0); ctx.closePath();
        fillWith(ctx, lin(ctx, 0, y0, 0, y0 + ch, [[0, cc[0]], [1, cc[1]]]));
        ctx.lineWidth = 0.9; ctx.strokeStyle = cc[2]; ctx.stroke();
        ctx.setLineDash([1.2, 1.2]); ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + 2); ctx.lineTo(x0 + 6, y0 + ch - 2); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke(); ctx.setLineDash([]);
        var mini = function (mx, my, w, h, eyes) { rr(ctx, mx, my, w, h, 1.6); ctx.fillStyle = '#FFF8EE'; ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = '#5A4436'; ctx.stroke(); if (eyes) { ctx.fillStyle = '#3B2A22'; ell(ctx, mx + w * 0.33, my + h * 0.5, 0.35, 0.6); ctx.fill(); ell(ctx, mx + w * 0.67, my + h * 0.5, 0.35, 0.6); ctx.fill(); } };
        if (type === 'coupon_throw') { // 던지는 궤적 + 마시멜로
          ctx.beginPath(); ctx.moveTo(x0 + 9, y0 + ch - 3.5); ctx.quadraticCurveTo(x0 + 13, y0 + 1, x0 + 17, y0 + 4.5); ctx.lineWidth = 0.9; ctx.strokeStyle = '#FFFFFF'; ctx.setLineDash([1.4, 1]); ctx.stroke(); ctx.setLineDash([]);
          mini(x0 + 15.2, y0 + 4.2, 5.2, 5, true);
        } else if (type === 'coupon_piggy') { // 머리 위에 올라탄 마시멜로
          mini(x0 + 11, y0 + 7.4, 6.4, 5.4, true); mini(x0 + 11.8, y0 + 2.2, 4.8, 4.6, true);
        } else if (type === 'coupon_flat') { // 납작해진 마시멜로 + 화살표
          rr(ctx, x0 + 10, y0 + ch - 5.2, 10, 2.8, 1.4); ctx.fillStyle = '#FFF8EE'; ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = '#5A4436'; ctx.stroke();
          ctx.fillStyle = '#3B2A22'; ell(ctx, x0 + 13.5, y0 + ch - 3.8, 0.6, 0.35); ctx.fill(); ell(ctx, x0 + 16.5, y0 + ch - 3.8, 0.6, 0.35); ctx.fill();
          ctx.beginPath(); ctx.moveTo(x0 + 15, y0 + 1.5); ctx.lineTo(x0 + 15, y0 + 6); ctx.moveTo(x0 + 12.8, y0 + 4); ctx.lineTo(x0 + 15, y0 + 6.4); ctx.lineTo(x0 + 17.2, y0 + 4); ctx.lineWidth = 1.1; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
        } else { // 토치 불꽃 + 구워진 마시멜로
          mini(x0 + 14.6, y0 + 5, 5.6, 5.6, true); rr(ctx, x0 + 14.6, y0 + 5, 5.6, 2, 1); ctx.fillStyle = 'rgba(150,80,30,0.6)'; ctx.fill();
          ctx.beginPath(); ctx.moveTo(x0 + 10.5, y0 + ch - 2.5); ctx.quadraticCurveTo(x0 + 8, y0 + 6, x0 + 11, y0 + 2.5); ctx.quadraticCurveTo(x0 + 11.5, y0 + 6, x0 + 13.2, y0 + 5); ctx.quadraticCurveTo(x0 + 13.8, y0 + 9, x0 + 10.5, y0 + ch - 2.5); ctx.fillStyle = '#FFE36B'; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = '#E2702A'; ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'balloon': { // 반투명 하늘색 물풍선
        ell(ctx, cx, cy + 1, 9.5, 9.3);
        fillWith(ctx, rad(ctx, cx, cy + 1, 10, [[0, 'rgba(225,246,255,0.75)'], [0.6, 'rgba(120,200,245,0.82)'], [1, 'rgba(60,160,225,0.95)']], cx - 3.5, cy - 3));
        ell(ctx, cx - 3.6, cy - 2.6, 2.6, 1.6, -0.7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 1.8, cy - 7.8); ctx.quadraticCurveTo(cx, cy - 10.5, cx + 1.8, cy - 7.8); ctx.fillStyle = '#4AA8E0'; ctx.fill();
        break;
      }
      case 'water': {
        rr(ctx, cx - 7.5, cy - 6, 15, 16, 5);
        fillWith(ctx, lin(ctx, cx - 8, 0, cx + 8, 0, [[0, 'rgba(160,225,255,0.95)'], [0.4, 'rgba(225,248,255,0.95)'], [1, 'rgba(90,180,240,0.95)']]));
        ctx.save(); rr(ctx, cx - 7.5, cy - 6, 15, 16, 5); ctx.clip();
        ctx.beginPath(); ctx.moveTo(cx - 8, cy - 1); ctx.quadraticCurveTo(cx - 3, cy - 3, cx, cy - 1); ctx.quadraticCurveTo(cx + 4, cy + 1, cx + 8, cy - 1); ctx.lineTo(cx + 8, cy + 11); ctx.lineTo(cx - 8, cy + 11); ctx.closePath();
        ctx.fillStyle = 'rgba(40,150,230,0.55)'; ctx.fill(); ctx.restore();
        rr(ctx, cx - 3.5, cy - 10.5, 7, 5, 1.5); ctx.fillStyle = '#2E86DE'; ctx.fill();
        rr(ctx, cx - 4.5, cy - 7, 9, 2, 1); ctx.fillStyle = '#1F6DBA'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(cx - 5.5, cy - 4, 1.8, 11);
        break;
      }
      case 'coffee': { // 투명 컵 · 얼음 · 빨대 · 컵 홀더
        ctx.lineWidth = 1.3; ctx.strokeStyle = '#6FA36A'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + 1.5, cy - 4); ctx.lineTo(cx + 4.5, cy - 13); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 6.5, cy - 5); ctx.lineTo(cx + 6.5, cy - 5); ctx.lineTo(cx + 5, cy + 10); ctx.lineTo(cx - 5, cy + 10); ctx.closePath();
        ctx.fillStyle = 'rgba(235,245,250,0.55)'; ctx.fill(); ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(150,170,185,0.8)'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 6, cy - 1); ctx.lineTo(cx + 6, cy - 1); ctx.lineTo(cx + 5, cy + 10); ctx.lineTo(cx - 5, cy + 10); ctx.closePath(); ctx.fillStyle = 'rgba(122,74,46,0.85)'; ctx.fill();
        [[-2.5, 0.5], [1.8, 1.5]].forEach(function (c) { rr(ctx, cx + c[0] - 1.6, cy + c[1] - 1.6, 3.2, 3.2, 0.8); ctx.fillStyle = 'rgba(240,250,255,0.85)'; ctx.fill(); });
        ctx.beginPath(); ctx.moveTo(cx - 5.8, cy + 2.5); ctx.lineTo(cx + 5.8, cy + 2.5); ctx.lineTo(cx + 5.4, cy + 6.5); ctx.lineTo(cx - 5.4, cy + 6.5); ctx.closePath(); ctx.fillStyle = '#D8B58C'; ctx.fill();
        rr(ctx, cx - 7, cy - 6.4, 14, 2, 1); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
        break;
      }
      case 'needle': { // 분홍색 머리 + 짧은 은색 핀
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.5);
        rr(ctx, -0.8, 1, 1.6, 9, 0.8); fillWith(ctx, lin(ctx, -1, 0, 1, 0, [[0, '#F4F7FA'], [1, '#98A3B0']]));
        ctx.beginPath(); ctx.moveTo(-0.8, 10); ctx.lineTo(0, 12.5); ctx.lineTo(0.8, 10); ctx.closePath(); ctx.fillStyle = '#98A3B0'; ctx.fill();
        ell(ctx, 0, -2, 6.5, 2.6); fillWith(ctx, lin(ctx, 0, -5, 0, 1, [[0, '#FFB3C7'], [1, '#E9779A']]));
        rr(ctx, -3, -1.5, 6, 3.6, 1.5); ctx.fillStyle = '#E9779A'; ctx.fill();
        ell(ctx, -2.2, -3, 2, 0.8); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
        ctx.restore();
        break;
      }
      case 'umbrella': { // 노란 우산 (접힌 모습 + 손잡이)
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.5);
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(5.5, -4, 4.2, 6); ctx.lineTo(-4.2, 6); ctx.quadraticCurveTo(-5.5, -4, 0, -12); ctx.closePath();
        fillWith(ctx, lin(ctx, -5, 0, 5, 0, [[0, '#FFE680'], [0.5, '#FFD230'], [1, '#E9A912']]));
        ctx.strokeStyle = 'rgba(200,140,10,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 5.5); ctx.stroke();
        rr(ctx, -3, 2.5, 6, 2, 1); ctx.fillStyle = '#FF8FA3'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#8A5A3C'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 10); ctx.arc(-2.4, 10, 2.4, 0, Math.PI); ctx.stroke();
        ell(ctx, -1.8, -4, 1.2, 4, 0.1); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
        ctx.restore();
        break;
      }
      case 'glove': { // 빨간 권투장갑
        ctx.save(); ctx.translate(cx, cy + 1); ctx.rotate(-0.25);
        rr(ctx, -6, 5, 12, 6, 2.5); fillWith(ctx, lin(ctx, 0, 5, 0, 11, [[0, '#FFFFFF'], [1, '#DDE2EA']]));
        ell(ctx, 0.5, -2, 9, 8.5); fillWith(ctx, rad(ctx, 0.5, -2, 10, [[0, '#FF9A9A'], [0.5, '#F2484D'], [1, '#C42A33']], -2.5, -5));
        ell(ctx, -7.5, 1, 3.6, 4.4, -0.4); fillWith(ctx, rad(ctx, -7.5, 1, 4.5, [[0, '#FF8A8A'], [1, '#C9343C']], -8.5, -0.5));
        ctx.strokeStyle = 'rgba(150,20,30,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0.5, -2, 5, 0.9, 2.3); ctx.stroke();
        ell(ctx, -2.5, -6, 3, 1.6, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
        ctx.restore();
        break;
      }
    }
  }

  // 일반 아이템: 원형 배경 없이 물체 자체 (작은 바닥 그림자) / 스킬: 작은 파스텔 원형 배경 + 스킬 그림
  var SKILL_BG = { coupon_throw: '#FFDCC8', coupon_piggy: '#D3ECCB', coupon_roast: '#F6E2A4', coupon_flat: '#CFE6F7' };
  function miniMM(ctx, x, y, w, h, rot, eyes, col) { // 아이콘용 작은 마시멜로 (x, y = 바닥 중심)
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    rr(ctx, -w / 2, -h, w, h, Math.min(w, h) * 0.36); fillWith(ctx, lin(ctx, 0, -h, 0, 0, [[0, col ? shade(col, 0.15) : '#FFFDF8'], [1, col || '#F4E6D4']]));
    ctx.lineWidth = 1.15; ctx.strokeStyle = '#6B4A36'; ctx.stroke(); // 진한 외곽선 (밝은 바탕에서도 또렷하게)
    ctx.fillStyle = '#3B2A22';
    if (eyes === 'flat') { ell(ctx, -w * 0.18, -h * 0.5, w * 0.08, 0.35); ctx.fill(); ell(ctx, w * 0.18, -h * 0.5, w * 0.08, 0.35); ctx.fill(); }
    else if (eyes === 'joy') { ctx.lineWidth = 0.7; ctx.strokeStyle = '#3B2A22'; [-1, 1].forEach(function (sx) { ctx.beginPath(); ctx.moveTo(sx * w * 0.18 - 1, -h * 0.55 + 0.5); ctx.lineTo(sx * w * 0.18, -h * 0.55 - 0.6); ctx.lineTo(sx * w * 0.18 + 1, -h * 0.55 + 0.5); ctx.stroke(); }); }
    else { ell(ctx, -w * 0.17, -h * 0.58, 0.55, 0.85); ctx.fill(); ell(ctx, w * 0.17, -h * 0.58, 0.55, 0.85); ctx.fill(); }
    ctx.restore();
  }
  function skillArt(ctx, type, cx, cy) {
    if (type === 'coupon_throw') { // 공중에서 회전하는 마시멜로 + 이동선
      ctx.strokeStyle = '#D0582E'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      [[-11, 3, -4, 5], [-12, 7, -5, 8.5], [-10, -1, -4, 1.5]].forEach(function (l) { ctx.beginPath(); ctx.moveTo(cx + l[0], cy + l[1]); ctx.lineTo(cx + l[2], cy + l[3]); ctx.stroke(); });
      miniMM(ctx, cx + 3, cy + 7, 11, 12.5, 0.55, 'normal');
    } else if (type === 'coupon_piggy') { // 위아래로 포개진 마시멜로 두 개
      miniMM(ctx, cx, cy + 10, 12, 11.5, 0, 'normal'); miniMM(ctx, cx, cy - 1, 10.5, 9.5, 0, 'joy');
    } else if (type === 'coupon_roast') { // 노릇하게 구워진 마시멜로 + 열기
      miniMM(ctx, cx + 2, cy + 9, 12, 13, 0, 'normal', '#D9934E');
      ctx.strokeStyle = '#E0601E'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      [-9, -5.5].forEach(function (x) { ctx.beginPath(); ctx.moveTo(cx + x, cy + 7); ctx.quadraticCurveTo(cx + x - 2, cy + 3, cx + x, cy); ctx.quadraticCurveTo(cx + x + 2, cy - 3, cx + x, cy - 6); ctx.stroke(); });
    } else { // 바닥에 아주 얇게 퍼진 마시멜로
      ctx.save(); ctx.translate(cx, cy + 4); ctx.rotate(-0.2);
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.bezierCurveTo(-12, -4, -4, -4.6, 1, -4); ctx.bezierCurveTo(8, -3.6, 12.5, -2, 12, 0.6); ctx.bezierCurveTo(11.5, 3, 4, 3.6, -1, 3.4); ctx.bezierCurveTo(-8, 3.2, -12, 2.6, -12, 0); ctx.closePath();
      fillWith(ctx, lin(ctx, 0, -4, 0, 3.6, [[0, '#FFFDF8'], [1, '#F1E2CF']])); ctx.lineWidth = 1.15; ctx.strokeStyle = '#6B4A36'; ctx.stroke();
      ctx.fillStyle = '#3B2A22'; ell(ctx, -2.6, -0.6, 1.3, 0.4); ctx.fill(); ell(ctx, 2.6, -0.6, 1.3, 0.4); ctx.fill();
      ctx.restore();
    }
  }
  function itemCanvas(type) {
    var k = canvas(40, 42), ctx = k.ctx;
    if (SKILL_BG[type]) { // 스킬 쿠폰: 아이보리 바탕 + 금색 테두리 + 노란 빛 + 반짝이 2개 (바닥 위에서 잘 보이도록)
      ell(ctx, 20, 38, 12, 2.8); ctx.fillStyle = 'rgba(60,40,30,0.2)'; ctx.fill();
      ell(ctx, 20, 20, 19.5, 19.5); fillWith(ctx, rad(ctx, 20, 20, 19.5, [[0.7, 'rgba(255,215,80,0)'], [0.84, 'rgba(255,205,60,0.6)'], [1, 'rgba(255,200,60,0)']]));
      ell(ctx, 20, 20, 16.5, 16.5); fillWith(ctx, lin(ctx, 0, 3, 0, 37, [[0, '#FFE68A'], [0.5, '#F5BE2A'], [1, '#D99A12']]));
      ell(ctx, 20, 20, 14.4, 14.4); fillWith(ctx, rad(ctx, 20, 20, 15, [[0, '#FFFFFF'], [0.75, '#FFF6E0'], [1, shade('#FFF6E0', -0.06)]], 16, 14));
      skillArt(ctx, type, 20, 19);
      [[33, 7, 3.4], [7, 30, 2.4]].forEach(function (sp) { var x = sp[0], y = sp[1], r = sp[2]; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fillStyle = '#FFF6B0'; ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = '#E9A91E'; ctx.stroke(); });
      return k.c;
    }
    ell(ctx, 20, 36.5, 9, 2.4); ctx.fillStyle = 'rgba(60,40,30,0.16)'; ctx.fill(); // 작은 바닥 그림자
    var z = type.indexOf('ride_') === 0 ? 1 : 1.3;
    ctx.save(); ctx.translate(20, 21); ctx.scale(z, z); ctx.translate(-20, -21); // 맵에서 타일 너비의 약 55~60%
    drawItemObject(ctx, type, 20, 20);
    ctx.restore();
    return k.c;
  }
  // ---------- 캐릭터 장비 (우산·권투장갑) ----------
  // 우산: open=false 몸 뒤에 접힌 노란 우산 / open=true 펼쳐진 반원 우산
  function umbrellaCanvas(open) {
    var k = canvas(56, 56), ctx = k.ctx;
    if (!open) {
      ctx.save(); ctx.translate(28, 30); ctx.rotate(0.35);
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(7, -6, 5.2, 10); ctx.lineTo(-5.2, 10); ctx.quadraticCurveTo(-7, -6, 0, -20); ctx.closePath();
      fillWith(ctx, lin(ctx, -6, 0, 6, 0, [[0, '#FFE680'], [0.5, '#FFD230'], [1, '#E9A912']]));
      ctx.strokeStyle = 'rgba(200,140,10,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 9); ctx.stroke();
      rr(ctx, -4, 4, 8, 2.4, 1.2); ctx.fillStyle = '#FF8FA3'; ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#8A5A3C'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 15); ctx.arc(-3, 15, 3, 0, Math.PI); ctx.stroke();
      ell(ctx, -2.4, -6, 1.4, 6, 0.1); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
      ctx.restore();
      return k.c;
    }
    ctx.beginPath(); ctx.moveTo(4, 30); ctx.quadraticCurveTo(28, -2, 52, 30);
    for (var i = 0; i < 4; i++) { var x0 = 52 - i * 12; ctx.quadraticCurveTo(x0 - 6, 25, x0 - 12, 30); }
    ctx.closePath();
    fillWith(ctx, rad(ctx, 28, 24, 30, [[0, '#FFF3B5'], [0.5, '#FFD230'], [1, '#E9A912']], 22, 12));
    ctx.strokeStyle = 'rgba(200,140,10,0.5)'; ctx.lineWidth = 1;
    [16, 28, 40].forEach(function (x) { ctx.beginPath(); ctx.moveTo(28, 9); ctx.quadraticCurveTo(x, 18, x, 29); ctx.stroke(); });
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#8A5A3C'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(28, 28); ctx.lineTo(28, 46); ctx.arc(25, 46, 3, 0, Math.PI); ctx.stroke();
    ell(ctx, 20, 14, 6, 2.4, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    return k.c;
  }
  // 권투장갑 (오른쪽을 향함, 회전해서 사용)
  function gloveCanvas() {
    var k = canvas(34, 26), ctx = k.ctx;
    rr(ctx, 1, 8, 10, 10, 3); fillWith(ctx, lin(ctx, 0, 8, 0, 18, [[0, '#FFFFFF'], [1, '#D9DFE8']]));
    ell(ctx, 20, 13, 12, 10.5); fillWith(ctx, rad(ctx, 20, 13, 13, [[0, '#FF9A9A'], [0.5, '#F2484D'], [1, '#C42A33']], 16, 8));
    ell(ctx, 16, 21, 5, 3.4, 0.2); fillWith(ctx, rad(ctx, 16, 21, 5, [[0, '#FF8A8A'], [1, '#C9343C']]));
    ell(ctx, 18, 7, 4, 2, -0.3); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    return k.c;
  }


  // ======================================================================
  // 가구 / 장애물
  // ======================================================================
  var FURN_H = { desk: 18, dispenser: 12, shelf: 22, checkout: 18, coffeemachine: 16, cafecounter: 18, xmastree: 14, fireplace: 20,
    meeting: 14, plantpot: 10, copierx: 20, milkshelf: 22, freezer: 14, fridge: 24, sodastand: 16, breadcase: 18, wallshelf: 20, mixer: 14, oven: 20, reindeer: 6, iceblock: 14 };
  var EXTRA = 30; // 위쪽 소품 여유 공간

  function monitor(ctx, x, y, w, screen) {
    rr(ctx, x + w / 2 - 2, y - 2, 4, 6, 1); ctx.fillStyle = '#CBD2DA'; ctx.fill();
    ell(ctx, x + w / 2, y + 4.5, 6, 1.8); ctx.fillStyle = '#B8C0CA'; ctx.fill();
    rr(ctx, x, y - 17, w, 15, 2.5); ctx.fillStyle = '#3A4150'; ctx.fill();
    rr(ctx, x + 1.6, y - 15.4, w - 3.2, 11.8, 1.6);
    fillWith(ctx, lin(ctx, x, y - 15, x + w, y - 4, [[0, shade(screen, 0.35)], [1, screen]]));
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 3, y - 13.5, w * 0.35, 1.4); ctx.fillRect(x + 3, y - 11, w * 0.5, 1.2);
  }
  function mug(ctx, x, y, c) {
    rr(ctx, x - 3, y - 6, 6, 6.5, 1.6); ctx.fillStyle = c || '#FFFFFF'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3.4, y - 3, 1.8, -1.2, 1.2); ctx.strokeStyle = c || '#FFFFFF'; ctx.lineWidth = 1.2; ctx.stroke();
    ell(ctx, x, y - 6, 3, 1); ctx.fillStyle = '#8A5A3C'; ctx.fill();
  }
  function ballOrn(ctx, x, y, r, c) { ell(ctx, x, y, r, r); fillWith(ctx, rad(ctx, x, y, r, [[0, '#FFFFFF'], [0.35, c], [1, shade(c, -0.25)]], x - r * 0.4, y - r * 0.4)); }
  function bread(ctx, x, y, w, h, c) {
    ell(ctx, x, y, w, h); fillWith(ctx, rad(ctx, x, y, w, [[0, shade(c, 0.35)], [0.6, c], [1, shade(c, -0.22)]], x - w * 0.3, y - h * 0.5));
    ctx.strokeStyle = 'rgba(255,240,210,0.7)'; ctx.lineWidth = 0.9;
    for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * w * 0.4 - 1.5, y - h * 0.4); ctx.lineTo(x + i * w * 0.4 + 1.5, y + h * 0.2); ctx.stroke(); }
  }
  function cake(ctx, x, y, s, top) {
    rr(ctx, x - 6 * s, y - 7 * s, 12 * s, 8 * s, 2.5 * s); ctx.fillStyle = '#FFF4E6'; ctx.fill();
    rr(ctx, x - 6 * s, y - 7 * s, 12 * s, 3 * s, 1.5 * s); ctx.fillStyle = top; ctx.fill();
    ell(ctx, x, y - 8 * s, 1.8 * s, 1.8 * s); ctx.fillStyle = '#F2484D'; ctx.fill();
  }

  var FURN = {
    // ---------- 사무실 ----------
    desk: function (ctx, W, D, H, opt) {
      box(ctx, 0, 0, W, D, H, '#EED6AE', '#E8E2D6', 8);
      rr(ctx, 6, D - H + 3, W - 12, H - 6, 3); ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fill();
      var n = Math.round(W / T);
      for (var i = 0; i < n; i++) {
        var bx = i * T;
        monitor(ctx, bx + 10, 8 - H + 6, 28, i % 2 ? '#7FD6C2' : '#86C6F0');
        rr(ctx, bx + 13, 24 - H + 2, 22, 6, 2); ctx.fillStyle = '#FAFBFC'; ctx.fill();
        ctx.fillStyle = '#D5DBE2'; for (var k = 0; k < 4; k++) ctx.fillRect(bx + 15 + k * 5, 26 - H + 2, 3.5, 1.2);
        if ((i + (opt.seed || 0)) % 2 === 0) mug(ctx, bx + 40, 30 - H + 4, '#FFFFFF');
        else { rr(ctx, bx + 37, 22 - H + 4, 7, 7, 1); ctx.fillStyle = '#FFE066'; ctx.fill(); }
        rr(ctx, bx + 30, -H - 8, 5, 5, 0.8); ctx.fillStyle = i % 2 ? '#FFB3C7' : '#FFE873'; ctx.fill();
      }
    },
    dispenser: function (ctx, W, D, H) { // 사무실 정수기 (후반 기믹 장치, 파괴 불가)
      box(ctx, 9, 6, W - 18, D - 8, H, '#F7FAFD', '#D7E2EE', 7);
      rr(ctx, 14, D - 2 - H + 6, 9, 5, 2); ctx.fillStyle = '#5AB8E6'; ctx.fill();
      rr(ctx, W - 23, D - 2 - H + 6, 9, 5, 2); ctx.fillStyle = '#FF8A5B'; ctx.fill();
      rr(ctx, 15, D - 2 - H + 18, W - 30, 4, 2); ctx.fillStyle = '#B9C6D6'; ctx.fill();
      rr(ctx, 13, -H - 14, W - 26, 18, 8);
      fillWith(ctx, lin(ctx, 13, 0, W - 13, 0, [[0, 'rgba(120,205,255,0.95)'], [0.45, 'rgba(225,248,255,0.95)'], [1, 'rgba(60,165,235,0.95)']]));
      ctx.save(); rr(ctx, 13, -H - 14, W - 26, 18, 8); ctx.clip(); ctx.fillStyle = 'rgba(40,150,230,0.35)'; ctx.fillRect(13, -H - 6, W - 26, 10); ctx.restore();
      rr(ctx, W / 2 - 4, -H - 17, 8, 4, 2); ctx.fillStyle = '#2E86DE'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(16, -H - 11, 2, 10);
    },
    // ---------- 마트 ----------
    shelf: function (ctx, W, D, H) { // 진열 선반 (파괴 불가)
      box(ctx, 2, 6, W - 4, D - 10, H, '#F4F6FA', '#DCE2EC', 8);
      var cols = ['#FF8FA3', '#FFD45C', '#7ED7C1', '#8EC5FF', '#C7A6FF', '#FFAE6B'];
      for (var r = 0; r < 2; r++) {
        var y = D - 4 - H + 3 + r * (H - 3) / 2;
        rr(ctx, 5, y + (H - 3) / 2 - 3, W - 10, 2, 1); ctx.fillStyle = '#C3CCDA'; ctx.fill();
        for (var i = 0; i < Math.floor((W - 12) / 9); i++) { rr(ctx, 7 + i * 9, y + 1, 7, (H - 3) / 2 - 4, 2); ctx.fillStyle = cols[(i + r * 2) % cols.length]; ctx.fill(); }
      }
      for (var j = 0; j < Math.floor((W - 12) / 9); j++) { rr(ctx, 7 + j * 9, 4 - H, 7, 10, 2.5); ctx.fillStyle = cols[(j + 3) % cols.length]; ctx.fill(); ell(ctx, 9 + j * 9, 6 - H, 1.2, 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill(); }
      rr(ctx, W / 2 - 14, -H - 10, 28, 9, 4); ctx.fillStyle = '#FF7A8A'; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALE', W / 2, -H - 5.5);
    },
    checkout: function (ctx, W, D, H) { // 계산대 (파괴 불가)
      box(ctx, 3, 6, W - 6, D - 8, H, '#FFF3DC', '#FFC27A', 7);
      rr(ctx, 6, -H + 8, W - 12, 8, 3); ctx.fillStyle = '#3A4150'; ctx.fill();
      rr(ctx, 8, -H + 10, W - 16, 4, 2); ctx.fillStyle = '#8EE0C8'; ctx.fill();
      rr(ctx, W - 20, -H - 12, 14, 14, 3); ctx.fillStyle = '#5A6476'; ctx.fill();
      rr(ctx, W - 18, -H - 10, 10, 6, 1.5); ctx.fillStyle = '#9DF0D0'; ctx.fill();
      rr(ctx, 8, D - 2 - H + 5, W - 16, 4, 2); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    },
    // ---------- 카페 ----------
    coffeemachine: function (ctx, W, D, H) { // 커피머신 (후반 기믹 장치, 파괴 불가)
      box(ctx, 5, 6, W - 10, D - 8, H, '#F2E8DE', '#D9C6B4', 7);
      rr(ctx, 9, -H - 14, W - 18, 22, 6); fillWith(ctx, lin(ctx, 0, -H - 14, 0, -H + 8, [[0, '#FF9FB0'], [1, '#E96D86']]));
      rr(ctx, 13, -H - 10, W - 26, 6, 3); ctx.fillStyle = '#FFE9EE'; ctx.fill();
      ell(ctx, 16, -H - 7, 1.6, 1.6); ctx.fillStyle = '#7ED7C1'; ctx.fill(); ell(ctx, 22, -H - 7, 1.6, 1.6); ctx.fillStyle = '#FFD45C'; ctx.fill();
      rr(ctx, W / 2 - 3, -H + 2, 6, 6, 2); ctx.fillStyle = '#5A4436'; ctx.fill();
      mug(ctx, W / 2, D - 6 - H + 12, '#FFFFFF');
    },
    cafecounter: function (ctx, W, D, H) { // 카페 카운터 (파괴 불가)
      box(ctx, 1, 4, W - 2, D - 6, H, '#F6E3C8', '#D7A97C', 8);
      for (var x = 6; x < W - 6; x += 8) { rr(ctx, x, D - 2 - H + 3, 5, H - 6, 2); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill(); }
      var n = Math.round(W / T);
      for (var i = 0; i < n; i++) {
        var bx = i * T;
        ell(ctx, bx + 16, 14 - H, 9, 4); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        bread(ctx, bx + 16, 11 - H, 6, 4, '#E6A55E');
        cake(ctx, bx + 34, 20 - H, 1, i % 2 ? '#FFB3C7' : '#9EDFC8');
      }
    },
    // ---------- 크리스마스 ----------
    xmastree: function (ctx, W, D, H) { // 크리스마스트리 (파괴 불가)
      ell(ctx, W / 2, D - 6, 16, 6); ctx.fillStyle = '#C97A4A'; ctx.fill();
      rr(ctx, W / 2 - 9, D - 16 - H + 10, 18, 12, 3); ctx.fillStyle = '#E86A6A'; ctx.fill();
      [[D - 12 - H, 20], [D - 22 - H, 16], [D - 31 - H, 11]].forEach(function (l, i) {
        ctx.beginPath(); ctx.moveTo(W / 2, l[0] - 14); ctx.quadraticCurveTo(W / 2 + l[1] * 0.4, l[0] - 8, W / 2 + l[1], l[0] + 4);
        ctx.quadraticCurveTo(W / 2, l[0] + 9, W / 2 - l[1], l[0] + 4); ctx.quadraticCurveTo(W / 2 - l[1] * 0.4, l[0] - 8, W / 2, l[0] - 14); ctx.closePath();
        fillWith(ctx, lin(ctx, W / 2 - l[1], 0, W / 2 + l[1], 0, [[0, '#8FE0A0'], [0.5, '#4FBF73'], [1, '#2E9B58']]));
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(W / 2 - l[1] * 0.8, l[0] + 2); ctx.quadraticCurveTo(W / 2, l[0] + 6, W / 2 + l[1] * 0.8, l[0] + 1); ctx.stroke();
        ballOrn(ctx, W / 2 - l[1] * 0.5, l[0] + 2, 2.4, ['#FF6B6B', '#FFD45C', '#7FB8FF'][i]);
        ballOrn(ctx, W / 2 + l[1] * 0.45, l[0] - 1, 2.2, ['#FFD45C', '#FF9FD0', '#FF6B6B'][i]);
      });
      star(ctx, W / 2, D - 48 - H, 6, 2.6, 5); ctx.fillStyle = '#FFE066'; ctx.fill(); ctx.strokeStyle = '#E9A912'; ctx.lineWidth = 0.8; ctx.stroke();
    },
    // ---------- 추가 가구 / 기믹 장치 (예전 그림, mapart.js에 같은 종류가 있으면 그쪽이 우선) ----------
    meeting: function (ctx, W, D, H) { // 사무실 회의 테이블 (2x2) + 의자
      box(ctx, 6, 8, W - 12, D - 16, H, '#F3E1C2', '#D9B98E', 14);
      for (var i = 0; i < 2; i++) { rr(ctx, 14 + i * 40, 18 - H, 22, 14, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.fillStyle = '#C9D2DE'; ctx.fillRect(17 + i * 40, 22 - H, 16, 1.2); ctx.fillRect(17 + i * 40, 26 - H, 10, 1.2); }
      mug(ctx, W / 2, D / 2 - H + 4, '#FFFFFF');
      ell(ctx, W / 2 + 14, D / 2 - H + 10, 6, 4); ctx.fillStyle = '#9EDFC8'; ctx.fill();
      [[4, D / 2], [W - 4, D / 2]].forEach(function (c) { rr(ctx, c[0] - 5, c[1] - 9, 10, 16, 4); ctx.fillStyle = '#5C7BC4'; ctx.fill(); });
    },
    plantpot: function (ctx, W, D, H) { // 큰 화분
      ell(ctx, W / 2, D - 8, 13, 5); ctx.fillStyle = '#B9744A'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(W / 2 - 13, D - 22); ctx.lineTo(W / 2 + 13, D - 22); ctx.lineTo(W / 2 + 10, D - 8); ctx.lineTo(W / 2 - 10, D - 8); ctx.closePath();
      fillWith(ctx, lin(ctx, W / 2 - 13, 0, W / 2 + 13, 0, [[0, '#F7F1E8'], [1, '#CDBBA4']]));
      [[-10, -30, 9], [10, -32, 9], [0, -42, 10], [-4, -24, 7], [7, -22, 7]].forEach(function (l) { ell(ctx, W / 2 + l[0], D + l[1], l[2], l[2] * 0.85); fillWith(ctx, rad(ctx, W / 2 + l[0], D + l[1], l[2], [[0, '#9BE08C'], [1, '#3DA55A']], W / 2 + l[0] - 2, D + l[1] - 3)); });
    },
    copierx: function (ctx, W, D, H) { // 기믹 장치: 대형 복합기 (분홍 상태등)
      box(ctx, 3, 4, W - 6, D - 6, H, '#F4F6FA', '#D3D9E2', 8);
      rr(ctx, 7, -H + 4, W - 14, 12, 3); ctx.fillStyle = '#5D6B80'; ctx.fill();
      rr(ctx, 9, -H + 6, 16, 4, 1.5); ctx.fillStyle = '#9DF0D0'; ctx.fill();
      ell(ctx, W - 12, -H + 8, 2.4, 2.4); ctx.fillStyle = '#FF7A9A'; ctx.fill();
      rr(ctx, 9, D - 4 - H + 4, W - 18, 5, 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      rr(ctx, 9, D - 4 - H + 11, W - 18, 3, 1.5); ctx.fillStyle = '#C9D2DE'; ctx.fill();
      rr(ctx, 12, -H - 10, W - 24, 10, 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); // 위쪽 종이
    },
    milkshelf: function (ctx, W, D, H) { // 우유·식품 진열대 (냉장)
      box(ctx, 2, 6, W - 4, D - 10, H, '#EAF6FF', '#BFE0F5', 8);
      for (var i = 0; i < Math.floor((W - 10) / 9); i++) { var x = 6 + i * 9; rr(ctx, x, -H + 2, 7, 11, 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); rr(ctx, x + 1, -H + 7, 5, 3, 1); ctx.fillStyle = i % 2 ? '#5AA9F0' : '#FF8FA3'; ctx.fill(); }
      rr(ctx, 5, D - 4 - H + 4, W - 10, H - 7, 3); ctx.fillStyle = 'rgba(150,210,255,0.35)'; ctx.fill();
    },
    freezer: function (ctx, W, D, H) { // 냉동식품 진열대 (유리 뚜껑)
      box(ctx, 4, 6, W - 8, D - 8, H - 4, '#FFFFFF', '#CFE4F2', 7);
      rr(ctx, 7, -H + 7, W - 14, D - 14, 4); ctx.fillStyle = 'rgba(170,220,255,0.55)'; ctx.fill();
      for (var i = 0; i < 3; i++) { rr(ctx, 10 + i * 10, -H + 10, 8, 6, 1.5); ctx.fillStyle = ['#FFB347', '#FF8FA3', '#9EDFC8'][i]; ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(10, -H + 9); ctx.lineTo(18, -H + 20); ctx.stroke();
    },
    fridge: function (ctx, W, D, H) { // 기믹 장치: 대형 냉장고 (하늘색, 성에)
      box(ctx, 5, 4, W - 10, D - 6, H, '#E8F6FF', '#A9D6F2', 8);
      rr(ctx, 9, D - 2 - H + 3, W - 18, H - 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
      rr(ctx, W - 14, D - 2 - H + 6, 3, H - 12, 1.5); ctx.fillStyle = '#7FAFD6'; ctx.fill();
      rr(ctx, 9, -H - 16, W - 18, 20, 5); fillWith(ctx, lin(ctx, 0, -H - 16, 0, -H + 4, [[0, '#FFFFFF'], [1, '#CFEAFB']]));
      star(ctx, W / 2, -H - 6, 5, 2, 6); ctx.fillStyle = '#7FC4F0'; ctx.fill();
    },
    sodastand: function (ctx, W, D, H) { // 기믹 장치: 탄산음료 진열대 (병들)
      box(ctx, 4, 6, W - 8, D - 8, H - 6, '#FFF1E0', '#E8B98A', 7);
      [['#C98B5A', 10], ['#FF7A7A', 20], ['#8EE07A', 30]].forEach(function (b) {
        rr(ctx, b[1], -H - 6, 8, 18, 3); fillWith(ctx, lin(ctx, b[1], 0, b[1] + 8, 0, [[0, shade(b[0], 0.25)], [1, b[0]]]));
        rr(ctx, b[1] + 2, -H - 10, 4, 5, 1.5); ctx.fillStyle = '#F2484D'; ctx.fill();
        ell(ctx, b[1] + 2.5, -H - 2, 1, 3); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
      });
    },
    breadcase: function (ctx, W, D, H) { // 베이커리 진열대 (유리)
      box(ctx, 2, 6, W - 4, D - 10, H, '#FFF3E2', '#E3BE92', 8);
      rr(ctx, 5, -H + 3, W - 10, D - 16, 4); ctx.fillStyle = 'rgba(210,240,255,0.4)'; ctx.fill();
      for (var i = 0; i < Math.round(W / T) * 2; i++) bread(ctx, 14 + i * 20, 12 - H, 6, 4, i % 2 ? '#E6A55E' : '#D98C46');
    },
    wallshelf: function (ctx, W, D, H) { // 카페 벽 선반 (원두 봉투·병)
      box(ctx, 2, 8, W - 4, D - 12, H, '#E7C9A6', '#C79C70', 6);
      for (var i = 0; i < Math.floor((W - 10) / 11); i++) { rr(ctx, 6 + i * 11, -H - 2, 9, 12, 2); ctx.fillStyle = ['#8A5A3C', '#FFFFFF', '#C98B5A'][i % 3]; ctx.fill(); }
    },
    mixer: function (ctx, W, D, H) { // 기믹 장치: 대형 반죽기 (민트 스탠드 믹서)
      if (W >= 80) { // 2칸짜리 대형 반죽기: 낮고 넓은 몸체 + 큰 볼 + 볼 위로 뻗은 머리
        box(ctx, 3, 8, W - 6, D - 10, 12, '#C4EEE1', '#7FCDB5', 10);
        var bx = W * 0.4, by = D - 24;
        ctx.beginPath(); ctx.moveTo(bx - 22, by - 9); ctx.quadraticCurveTo(bx - 21, by + 10, bx, by + 11); ctx.quadraticCurveTo(bx + 21, by + 10, bx + 22, by - 9); ctx.closePath();
        fillWith(ctx, lin(ctx, bx - 22, 0, bx + 22, 0, [[0, '#FFFFFF'], [0.5, '#E3E9F0'], [1, '#B9C4D3']]));
        ell(ctx, bx, by - 9, 22, 8); ctx.fillStyle = '#C9D2DE'; ctx.fill();
        ell(ctx, bx, by - 8, 19.5, 6.6); fillWith(ctx, rad(ctx, bx, by - 8, 20, [[0, '#FFF8E8'], [1, '#F1DDBB']], bx - 5, by - 11));
        ctx.strokeStyle = 'rgba(200,160,110,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(bx + 1, by - 8, 9, 3, 0, 0.3, 5.2); ctx.stroke();
        rr(ctx, W * 0.7, -H - 2, 15, D - 10 + H - 6, 7); fillWith(ctx, lin(ctx, W * 0.7, 0, W * 0.7 + 15, 0, [[0, '#B8EEDD'], [1, '#79C7AE']]));
        rr(ctx, bx - 8, -H - 10, W * 0.7 + 15 - (bx - 8), 15, 7.5); fillWith(ctx, lin(ctx, 0, -H - 10, 0, -H + 5, [[0, '#C8F3E6'], [1, '#83D1B8']]));
        ell(ctx, W * 0.7 + 7.5, -H + 18, 3, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, W * 0.7 + 7.5, -H + 18, 1.4, 1.4); ctx.fillStyle = '#5A8F80'; ctx.fill();
        ctx.strokeStyle = '#AEB9C8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, -H + 5); ctx.lineTo(bx, by - 18); ctx.quadraticCurveTo(bx + 6, by - 15, bx, by - 12); ctx.stroke();
        return;
      }
      ell(ctx, W / 2, D - 8, 16, 6); ctx.fillStyle = '#7FCDB5'; ctx.fill();
      rr(ctx, W / 2 - 16, D - 16, 32, 10, 5); fillWith(ctx, lin(ctx, 0, D - 16, 0, D - 6, [[0, '#A9E8D6'], [1, '#6DBFA6']]));
      ell(ctx, W / 2, D - 20, 13, 9); fillWith(ctx, lin(ctx, W / 2 - 13, 0, W / 2 + 13, 0, [[0, '#FFFFFF'], [1, '#D3DCE6']]));
      ell(ctx, W / 2, D - 26, 12, 4); ctx.fillStyle = '#FFF4DC'; ctx.fill(); // 반죽
      rr(ctx, W / 2 + 10, -H - 4, 8, D - 6, 4); ctx.fillStyle = '#8FD9C2'; ctx.fill();
      rr(ctx, W / 2 - 10, -H - 10, 28, 12, 6); fillWith(ctx, lin(ctx, 0, -H - 10, 0, -H + 2, [[0, '#B8EEDD'], [1, '#7FCDB5']]));
      ctx.strokeStyle = '#B9C4D3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 2, -H + 2); ctx.lineTo(W / 2 - 2, D - 26); ctx.stroke();
    },
    oven: function (ctx, W, D, H) { // 기믹 장치: 베이커리 오븐 (문은 맵 안쪽을 향함)
      box(ctx, 3, 4, W - 6, D - 6, H, '#F2D3C2', '#D79B82', 8);
      rr(ctx, 8, D - 2 - H + 3, W - 16, H - 7, 4); ctx.fillStyle = '#5A3A2E'; ctx.fill();
      rr(ctx, 11, D - 2 - H + 6, W - 22, H - 13, 3); fillWith(ctx, lin(ctx, 0, D - H, 0, D, [[0, '#FFB86B'], [1, '#FF7A4A']]));
      rr(ctx, 12, D - 2 - H + 1, W - 24, 2.4, 1.2); ctx.fillStyle = '#E8E0D8'; ctx.fill();
      ell(ctx, 12, -H + 8, 2.6, 2.6); ctx.fillStyle = '#5A3A2E'; ctx.fill(); ell(ctx, 20, -H + 8, 2.6, 2.6); ctx.fill();
    },
    reindeer: function (ctx, W, D, H) { // 루돌프 장식 (둥근 몸 + 빨간 코, 뿔은 단순한 곡선)
      ell(ctx, W / 2, D - 10, 14, 9); fillWith(ctx, rad(ctx, W / 2, D - 10, 15, [[0, '#E2B68A'], [1, '#B98656']], W / 2 - 4, D - 14));
      ell(ctx, W / 2, D - 26, 10, 9); fillWith(ctx, rad(ctx, W / 2, D - 26, 11, [[0, '#E9C29A'], [1, '#B98656']], W / 2 - 3, D - 30));
      ctx.strokeStyle = '#8A5A3C'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W / 2 - 5, D - 33); ctx.quadraticCurveTo(W / 2 - 12, D - 42, W / 2 - 8, D - 46); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2 + 5, D - 33); ctx.quadraticCurveTo(W / 2 + 12, D - 42, W / 2 + 8, D - 46); ctx.stroke();
      ell(ctx, W / 2, D - 22, 3, 2.6); ctx.fillStyle = '#F2484D'; ctx.fill();
      ell(ctx, W / 2 - 4, D - 28, 1.2, 1.6); ctx.fillStyle = '#3B2A22'; ctx.fill(); ell(ctx, W / 2 + 4, D - 28, 1.2, 1.6); ctx.fill();
      rr(ctx, W / 2 - 9, D - 19, 18, 3, 1.5); ctx.fillStyle = '#4FBF73'; ctx.fill();
    },
    iceblock: function (ctx, W, D, H) { // 얼음 덩어리
      box(ctx, 3, 6, W - 6, D - 10, H, '#E6F6FF', '#A9D6F2', 10, { rim: 0.8 });
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(10, -H + 8); ctx.lineTo(22, -H + 18); ctx.moveTo(W - 20, -H + 6); ctx.lineTo(W - 12, -H + 16); ctx.stroke();
      for (var i = 0; i < 4; i++) { ell(ctx, 12 + i * (W - 24) / 3, -H + 2, 5, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    },
    fireplace: function (ctx, W, D, H) { // 벽난로 (파괴 불가)
      box(ctx, 2, 6, W - 4, D - 10, H, '#F7E3D3', '#E7B9A0', 8);
      rr(ctx, W / 2 - 18, D - 4 - H + 4, 36, H - 6, 10); ctx.fillStyle = '#5A3A2E'; ctx.fill();
      ell(ctx, W / 2, D - 6, 12, 4); ctx.fillStyle = 'rgba(255,170,90,0.6)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(W / 2 - 8, D - 6); ctx.quadraticCurveTo(W / 2 - 6, D - 18, W / 2, D - 22); ctx.quadraticCurveTo(W / 2 + 6, D - 16, W / 2 + 8, D - 6); ctx.closePath();
      fillWith(ctx, lin(ctx, 0, D - 22, 0, D - 6, [[0, '#FFE680'], [1, '#FF8A5B']]));
      [W / 2 - 26, W / 2 + 20].forEach(function (x, i) { rr(ctx, x, -H + 8, 7, 12, 2); ctx.fillStyle = i ? '#7FD3A0' : '#FF7A7A'; ctx.fill(); rr(ctx, x, -H + 8, 7, 3, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill(); });
      ctx.strokeStyle = '#4FBF73'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6, -H + 4); ctx.quadraticCurveTo(W / 2, -H + 12, W - 6, -H + 4); ctx.stroke();
      for (var i = 0; i < 5; i++) ballOrn(ctx, 10 + i * (W - 20) / 4, -H + 6 + Math.sin(i / 4 * Math.PI) * 4, 1.8, ['#FF6B6B', '#FFD45C', '#7FB8FF'][i % 3]);
    }
  };

  // 17x13 맵의 새 2.5D 구조물 그림 (public/js/mapart.js) — 등록된 종류는 그쪽 그림을 쓴다
  var MA = root.CJ_MAPART || null;
  if (MA) for (var mf in MA.FURN) FURN_H[mf] = MA.FURN[mf].h;
  function furnitureCanvas(type, w, h, seed) {
    if (MA && MA.FURN[type]) {
      var NF = MA.FURN[type], NW = w * T, ND = h * T, NH = NF.h, PADX = 24;
      var nk = canvas(NW + PADX * 2, EXTRA + NH + ND + 10), nctx = nk.ctx;
      nctx.translate(PADX, EXTRA + NH + (NF.off || 0));
      NF.fn(nctx);
      nk.c.footX = PADX; nk.c.footY = EXTRA + NH + ND;
      return nk.c;
    }
    var W = w * T, D = h * T, H = FURN_H[type] || 20;
    var k = canvas(W + 10, EXTRA + H + D + 8), ctx = k.ctx;
    ctx.translate(3, EXTRA + H);
    softShadow(ctx, 0, 0, W, D, 10, 0.2);
    FURN[type](ctx, W, D, H, { seed: seed || 0 });
    k.c.footX = 3; k.c.footY = EXTRA + H + D; // 바닥 점유 영역 좌하단 (논리 좌표)
    return k.c;
  }

  // ---------- 구조물 (고정 파괴형 + 이동형) ----------
  var BLOCK_H = 17;
  function pot(ctx) {
    ell(ctx, 24, 40, 11, 4); ctx.fillStyle = '#B9744A'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 24); ctx.lineTo(34, 24); ctx.lineTo(31.5, 40); ctx.lineTo(16.5, 40); ctx.closePath();
    fillWith(ctx, lin(ctx, 14, 0, 34, 0, [[0, '#F7F1E8'], [0.6, '#E9DCCB'], [1, '#CDBBA4']]));
    ell(ctx, 24, 24, 10, 3.2); ctx.fillStyle = '#8A5A3A'; ctx.fill();
    ctx.fillStyle = 'rgba(120,200,180,0.55)'; ctx.fillRect(15, 29, 18, 2.4);
  }
  function leafMonstera(ctx, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ell(ctx, 0, 0, 7, 5.5); fillWith(ctx, rad(ctx, 0, 0, 7, [[0, '#86D97A'], [1, '#2E8B4E']], -2, -2));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke();
    ctx.restore();
  }
  function crate(ctx, top, front, slot) { // 플라스틱 상자 (손잡이 구멍)
    box(ctx, 5, 8, 38, 34, BLOCK_H - 2, top, front, 6);
    rr(ctx, 18, 42 - BLOCK_H + 6, 12, 4, 2); ctx.fillStyle = slot || 'rgba(0,0,0,0.25)'; ctx.fill();
  }
  function bow(ctx, x, y, c) {
    ell(ctx, x - 4, y, 4, 2.8, -0.4); ctx.fillStyle = c; ctx.fill();
    ell(ctx, x + 4, y, 4, 2.8, 0.4); ctx.fill();
    ell(ctx, x, y, 1.8, 1.8); ctx.fillStyle = shade(c, -0.2); ctx.fill();
  }
  var BLOCKS = {
    // ===== 사무실 =====
    paperbox: function (ctx) { // 고정: A4 박스
      box(ctx, 4, 6, 40, 38, BLOCK_H, '#FFFFFF', '#E8ECF2', 6);
      rr(ctx, 12, 44 - BLOCK_H + 4, 24, 10, 3); ctx.fillStyle = '#5AA9F0'; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('A4', 24, 44 - BLOCK_H + 9.5);
    },
    parcel: function (ctx) { // 고정: 택배 상자
      box(ctx, 4, 6, 40, 38, BLOCK_H, '#E6B97E', '#D19E5E', 6);
      ctx.fillStyle = 'rgba(255,240,200,0.6)'; ctx.fillRect(21, 6 - BLOCK_H, 6, 38); ctx.fillRect(21, 44 - BLOCK_H, 6, BLOCK_H);
      rr(ctx, 8, 44 - BLOCK_H + 5, 10, 7, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    },
    cabinet1: function (ctx) { // 고정: 서류 캐비닛
      box(ctx, 6, 6, 36, 36, BLOCK_H + 8, '#DCE6F2', '#B7C7DB', 6);
      for (var i = 0; i < 2; i++) { var y = 42 - BLOCK_H - 8 + 4 + i * 12; rr(ctx, 10, y, 28, 10, 2.5); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); rr(ctx, 20, y + 4, 8, 2, 1); ctx.fillStyle = '#7F8EA6'; ctx.fill(); }
      rr(ctx, 12, 6 - BLOCK_H - 8 + 6, 24, 8, 2); ctx.fillStyle = '#FFE873'; ctx.fill();
    },
    copier: function (ctx) { // 고정: 복합기
      box(ctx, 4, 6, 40, 36, BLOCK_H + 4, '#F2F4F7', '#D3D9E2', 7);
      rr(ctx, 8, 6 - BLOCK_H - 4 + 4, 32, 14, 3); ctx.fillStyle = '#5D6B80'; ctx.fill();
      rr(ctx, 10, 6 - BLOCK_H - 4 + 6, 18, 4, 1.5); ctx.fillStyle = '#9DF0D0'; ctx.fill();
      rr(ctx, 10, 42 - BLOCK_H - 4 + 6, 28, 5, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ell(ctx, 35, 6 - BLOCK_H - 4 + 8, 1.6, 1.6); ctx.fillStyle = '#6CF28F'; ctx.fill();
    },
    drawer: function (ctx) { // 이동: 바퀴 서랍
      [12, 36].forEach(function (x) { wheel(ctx, x, 44, 2.6); });
      box(ctx, 8, 8, 32, 32, BLOCK_H + 6, '#E4ECF5', '#B9C8DA', 6);
      for (var i = 0; i < 3; i++) { var y = 40 - BLOCK_H - 6 + 3 + i * 7.6; rr(ctx, 11, y, 26, 6.2, 2); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill(); rr(ctx, 20, y + 2.4, 8, 1.6, 0.8); ctx.fillStyle = '#7F8EA6'; ctx.fill(); }
    },
    monstera: function (ctx) { pot(ctx); [[-8, -14, -0.6], [7, -16, 0.5], [0, -22, 0], [-4, -8, -0.3], [9, -8, 0.4]].forEach(function (l) { leafMonstera(ctx, 24 + l[0], 22 + l[1], l[2]); }); },
    papers: function (ctx) { // 이동: 서류 더미
      for (var i = 0; i < 6; i++) {
        var y = 40 - i * 4.2, o = (i % 3 - 1) * 1.6;
        rr(ctx, 6 + o, y - 26, 36, 26, 3); ctx.fillStyle = i % 2 ? '#F6F7FA' : '#FFFFFF'; ctx.fill();
        ctx.fillStyle = 'rgba(120,130,150,0.18)'; ctx.fillRect(6 + o, y - 1.6, 36, 1.6);
      }
      rr(ctx, 9, -8, 30, 24, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.fillStyle = '#CDD5E0'; for (var j = 0; j < 4; j++) ctx.fillRect(13, -3 + j * 4.2, j === 3 ? 12 : 22, 1.3);
      rr(ctx, 30, -10, 4, 8, 1.5); ctx.fillStyle = '#4C8DF6'; ctx.fill();
    },
    storagebox: function (ctx) { // 이동: 수납상자
      crate(ctx, '#BFEFE2', '#8FD6C3', 'rgba(40,110,95,0.55)');
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; rr(ctx, 12, 12 - BLOCK_H + 6, 10, 14, 2); ctx.fill();
      ctx.fillStyle = '#FFD45C'; rr(ctx, 24, 13 - BLOCK_H + 6, 11, 12, 2); ctx.fill();
    },
    officechair: function (ctx) { // 이동: 사무 의자 (PC 의자)
      ell(ctx, 24, 43, 13, 3.4); ctx.fillStyle = '#9AA3B5'; ctx.fill();
      [12, 36, 18, 30].forEach(function (x, i) { wheel(ctx, x, 43 + (i > 1 ? 2 : 0), 2); });
      ctx.fillStyle = '#B8C0CE'; ctx.fillRect(22.6, 30, 2.8, 12);
      rr(ctx, 9, 22, 30, 11, 5); fillWith(ctx, lin(ctx, 0, 22, 0, 33, [[0, '#86A3E6'], [1, '#5C7BC4']]));
      rr(ctx, 12, -2, 24, 24, 8); fillWith(ctx, lin(ctx, 0, -2, 0, 22, [[0, '#9DB6F0'], [1, '#5C7BC4']]));
      ell(ctx, 18, 4, 4, 2, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
    },
    // ===== 마트 =====
    tissuepile: function (ctx) { // 고정: 휴지 묶음
      for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) {
        var x = 11 + c * 13 - r * 0, y = 36 - r * 14;
        ell(ctx, x, y, 6.5, 3); ctx.fillStyle = '#E3E8EF'; ctx.fill();
        rr(ctx, x - 6.5, y - 13, 13, 13, 0); fillWith(ctx, lin(ctx, x - 6.5, 0, x + 6.5, 0, [[0, '#FFFFFF'], [1, '#E3E8EF']]));
        ell(ctx, x, y - 13, 6.5, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, x, y - 13, 2, 1); ctx.fillStyle = '#C9D2DE'; ctx.fill();
      }
      rr(ctx, 4, 14, 40, 8, 3); ctx.fillStyle = 'rgba(130,200,255,0.45)'; ctx.fill();
    },
    eggcrate: function (ctx) { // 고정: 달걀판 상자
      box(ctx, 4, 8, 40, 36, BLOCK_H - 4, '#FFF1D6', '#E9C99A', 6);
      for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++) { ell(ctx, 10 + c * 9.5, 8 - BLOCK_H + 4 + 8 + r * 10, 4, 4.6); fillWith(ctx, rad(ctx, 10 + c * 9.5, 8 - BLOCK_H + 12 + r * 10, 5, [[0, '#FFFFFF'], [1, '#F4DDBE']], 9 + c * 9.5, 8 - BLOCK_H + 10 + r * 10)); }
    },
    fruitstand: function (ctx) { // 이동: 과일 진열대
      box(ctx, 4, 12, 40, 30, BLOCK_H - 4, '#E6B97E', '#C99559', 5);
      var fr = [['#FF6B6B', 5], ['#FFB347', 5], ['#9BE07A', 4.6], ['#FF6B6B', 5], ['#FFE066', 4.6], ['#FFB347', 5]];
      fr.forEach(function (f, i) { var x = 12 + (i % 3) * 12, y = 12 - BLOCK_H + 10 + Math.floor(i / 3) * 9; ballOrn(ctx, x, y, f[1], f[0]); if (f[0] === '#FF6B6B') { ctx.fillStyle = '#4FBF73'; ell(ctx, x + 1, y - f[1], 1.6, 0.9, 0.5); ctx.fill(); } });
    },
    milkcrate: function (ctx) { // 이동: 우유 상자
      crate(ctx, '#BFE3FF', '#7FBDF0');
      for (var i = 0; i < 3; i++) { var x = 11 + i * 10; rr(ctx, x, 8 - BLOCK_H - 6, 8, 12, 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.beginPath(); ctx.moveTo(x, 8 - BLOCK_H - 6); ctx.lineTo(x + 4, 8 - BLOCK_H - 10); ctx.lineTo(x + 8, 8 - BLOCK_H - 6); ctx.fillStyle = '#FFFFFF'; ctx.fill(); rr(ctx, x + 1, 8 - BLOCK_H - 2, 6, 3, 1); ctx.fillStyle = '#5AA9F0'; ctx.fill(); }
    },
    snackrack: function (ctx) { // 이동: 과자 진열대 (작은 선반)
      box(ctx, 7, 10, 34, 30, BLOCK_H + 8, '#FFF4F6', '#FFC2CF', 6);
      var cols = ['#FFD45C', '#FF8FA3', '#8EC5FF', '#7ED7C1'];
      for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) { rr(ctx, 10 + c * 10, 40 - BLOCK_H - 8 + 3 + r * 11, 8, 9, 2.5); ctx.fillStyle = cols[(r + c) % 4]; ctx.fill(); }
      for (var j = 0; j < 3; j++) { rr(ctx, 10 + j * 10, 10 - BLOCK_H - 8 + 4, 8, 10, 3); ctx.fillStyle = cols[(j + 2) % 4]; ctx.fill(); }
    },
    grocerybox: function (ctx) { // 이동: 장바구니 상자
      crate(ctx, '#FFD9A8', '#F2A65A');
      ballOrn(ctx, 15, 6 - BLOCK_H + 4, 5, '#FF6B6B');
      rr(ctx, 22, 2 - BLOCK_H, 8, 14, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); rr(ctx, 22, 6 - BLOCK_H, 8, 4, 1); ctx.fillStyle = '#7ED7C1'; ctx.fill();
      ell(ctx, 34, 8 - BLOCK_H + 3, 5, 3.4, -0.5); ctx.fillStyle = '#FFE066'; ctx.fill();
    },
    // ===== 카페·베이커리 =====
    floursack: function (ctx) { // 고정: 밀가루 포대
      ctx.beginPath(); ctx.moveTo(8, 42); ctx.quadraticCurveTo(4, 20, 10, 0); ctx.quadraticCurveTo(24, -6, 38, 0); ctx.quadraticCurveTo(44, 20, 40, 42); ctx.quadraticCurveTo(24, 46, 8, 42); ctx.closePath();
      fillWith(ctx, rad(ctx, 24, 18, 30, [[0, '#FFFDF8'], [0.7, '#F3EADB'], [1, '#D9C9AE']], 18, 10));
      ctx.strokeStyle = '#C9B48F'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(12, 2); ctx.quadraticCurveTo(24, 6, 36, 2); ctx.stroke();
      ell(ctx, 24, 24, 8, 6); ctx.fillStyle = '#FFC2CF'; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('밀', 24, 24.5);
    },
    beanbox: function (ctx) { // 고정: 원두 상자
      box(ctx, 4, 8, 40, 36, BLOCK_H, '#C9966A', '#A8744A', 6);
      ctx.fillStyle = 'rgba(255,240,210,0.35)'; for (var i = 0; i < 3; i++) ctx.fillRect(4, 44 - BLOCK_H + 3 + i * 5, 40, 1.2);
      for (var j = 0; j < 7; j++) { ell(ctx, 10 + (j % 4) * 9 + (j > 3 ? 4 : 0), 8 - BLOCK_H + 10 + (j > 3 ? 10 : 0), 3.4, 2.4, 0.5); ctx.fillStyle = '#6E4732'; ctx.fill(); }
    },
    breadstand: function (ctx) { // 이동: 빵 진열대
      box(ctx, 5, 12, 38, 30, BLOCK_H - 3, '#F6E3C8', '#D7A97C', 6);
      bread(ctx, 15, 12 - BLOCK_H + 10, 7, 5, '#E6A55E'); bread(ctx, 33, 12 - BLOCK_H + 10, 7, 5, '#D98C46');
      ell(ctx, 24, 12 - BLOCK_H + 20, 8, 5); fillWith(ctx, rad(ctx, 24, 12 - BLOCK_H + 20, 8, [[0, '#FFE2A8'], [1, '#D9953F']], 22, 12 - BLOCK_H + 17));
    },
    cakestand: function (ctx) { // 이동: 케이크 진열대 (유리 돔)
      box(ctx, 7, 14, 34, 28, BLOCK_H - 6, '#FFFFFF', '#F2D4DC', 6);
      cake(ctx, 24, 14 - BLOCK_H + 6 + 12, 1.7, '#FFB3C7');
      ctx.beginPath(); ctx.moveTo(9, 14 - BLOCK_H + 6 + 14); ctx.quadraticCurveTo(9, -10, 24, -10); ctx.quadraticCurveTo(39, -10, 39, 14 - BLOCK_H + 6 + 14); ctx.closePath();
      ctx.fillStyle = 'rgba(210,240,255,0.32)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
      ell(ctx, 16, -2, 2.4, 5, 0.3); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    },
    cookiebox: function (ctx) { // 이동: 쿠키 상자
      box(ctx, 6, 10, 36, 32, BLOCK_H - 3, '#BFE8D9', '#86CDB3', 8);
      for (var i = 0; i < 4; i++) { var x = 14 + (i % 2) * 20, y = 10 - BLOCK_H + 3 + 9 + Math.floor(i / 2) * 11; ell(ctx, x, y, 6, 4.5); ctx.fillStyle = '#E8B070'; ctx.fill(); ctx.fillStyle = '#6E4732'; ell(ctx, x - 2, y - 1, 1, 0.8); ctx.fill(); ell(ctx, x + 2, y + 1, 1, 0.8); ctx.fill(); }
      bow(ctx, 24, 10 - BLOCK_H + 3 + 4, '#FF8FA3');
    },
    // ===== 메종쇼당 (한 칸에 물건 하나: 크고 단순하게) =====
    cf_cake: function (ctx) { // 파괴 가능: 딸기 생크림 케이크 (접시 위 홀케이크 하나)
      ell(ctx, 24, 30, 19, 8); ctx.fillStyle = '#E9D9CC'; ctx.fill(); ell(ctx, 24, 28.5, 19, 8); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(9, 8); ctx.lineTo(9, 24); ctx.ellipse(24, 24, 15, 6.5, 0, Math.PI, 0, true); ctx.lineTo(39, 8); ctx.closePath();
      fillWith(ctx, lin(ctx, 9, 0, 39, 0, [[0, '#FFFDF8'], [1, '#F3E3D6']]));
      ctx.save(); ctx.clip(); ctx.fillStyle = '#FFB7C8'; ctx.fillRect(8, 15, 32, 3.4); ctx.restore();
      ell(ctx, 24, 8, 15, 6.5); fillWith(ctx, rad(ctx, 24, 8, 16, [[0, '#FFFFFF'], [1, '#FBEFE6']], 20, 6));
      [[14, 7], [24, 4], [34, 7], [19, 11], [29, 11]].forEach(function (q) { ell(ctx, q[0], q[1], 2.6, 2.2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = 'rgba(220,190,170,0.6)'; ctx.lineWidth = 0.7; ctx.stroke(); });
      ell(ctx, 24, 7.5, 4.6, 4); fillWith(ctx, rad(ctx, 24, 7.5, 5, [[0, '#FF7A80'], [1, '#D8343F']], 22.5, 6)); // 딸기
      ctx.fillStyle = '#5DBB63'; ctx.beginPath(); ctx.moveTo(21.5, 4.2); ctx.lineTo(24, 2.2); ctx.lineTo(26.5, 4.2); ctx.lineTo(24, 5.2); ctx.closePath(); ctx.fill();
      ell(ctx, 22.4, 6.4, 1.2, 0.8); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    },
    cf_bread: function (ctx) { // 파괴 가능: 바구니 위 큼직한 깜파뉴 하나
      ctx.beginPath(); ctx.moveTo(6, 18); ctx.lineTo(42, 18); ctx.lineTo(38, 34); ctx.quadraticCurveTo(24, 38, 10, 34); ctx.closePath();
      fillWith(ctx, lin(ctx, 0, 18, 0, 36, [[0, '#E2B57E'], [1, '#B98550']]));
      ctx.strokeStyle = 'rgba(120,80,40,0.35)'; ctx.lineWidth = 1; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(8 + i * 0.8, 23 + i * 4.5); ctx.lineTo(40 - i * 0.8, 23 + i * 4.5); ctx.stroke(); }
      ell(ctx, 24, 18, 18, 5); ctx.fillStyle = '#EBC48E'; ctx.fill();
      ell(ctx, 24, 12, 15.5, 11); fillWith(ctx, rad(ctx, 24, 12, 17, [[0, '#F7CF8A'], [0.65, '#DE9A50'], [1, '#B8702F']], 19, 6));
      ctx.strokeStyle = 'rgba(255,235,190,0.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      [[-7, 0], [0, -2], [7, 0]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(24 + q[0] - 3, 8 + q[1]); ctx.lineTo(24 + q[0] + 3, 15 + q[1]); ctx.stroke(); });
      ell(ctx, 18, 6, 4, 2, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    },
    cf_drink: function (ctx) { // 파괴 가능: 아이스 라테 한 잔 (크게)
      ell(ctx, 24, 33, 10, 3.4); ctx.fillStyle = 'rgba(80,50,30,0.14)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -6); ctx.lineTo(35, -6); ctx.lineTo(32, 32); ctx.quadraticCurveTo(24, 35, 16, 32); ctx.closePath();
      ctx.save(); ctx.clip();
      ctx.fillStyle = lin(ctx, 0, -6, 0, 34, [[0, '#FFF8EE'], [0.42, '#F4E2CC'], [0.55, '#C99567'], [1, '#8E5A36']]); ctx.fillRect(10, -8, 28, 44);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; [[18, 8, 4], [27, 13, 3.6], [21, 19, 3.4]].forEach(function (q) { rr(ctx, q[0], q[1], q[2], q[2], 1); ctx.fill(); }); // 얼음
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(15, -6, 3, 40);
      ctx.restore();
      ctx.strokeStyle = 'rgba(150,120,100,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(13, -6); ctx.lineTo(16, 32); ctx.moveTo(35, -6); ctx.lineTo(32, 32); ctx.stroke();
      ell(ctx, 24, -6, 12, 3.6); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = 'rgba(150,120,100,0.4)'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(24, -6, 11, 7, 0, Math.PI, 0); ctx.fillStyle = 'rgba(235,245,255,0.75)'; ctx.fill(); ctx.strokeStyle = 'rgba(160,180,200,0.6)'; ctx.stroke(); // 돔 뚜껑
      ctx.strokeStyle = '#FF8FA8'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(31, -22); ctx.stroke();
    },
    cf_cream: function (ctx) { // 파괴 가능: 생크림 볼 (뾰족한 크림 한 덩이)
      ctx.beginPath(); ctx.moveTo(7, 16); ctx.quadraticCurveTo(8, 34, 24, 35); ctx.quadraticCurveTo(40, 34, 41, 16); ctx.closePath();
      fillWith(ctx, lin(ctx, 7, 0, 41, 0, [[0, '#D8EEFA'], [1, '#9FCDEB']]));
      ell(ctx, 24, 16, 17, 6); ctx.fillStyle = '#C3E2F5'; ctx.fill();
      ell(ctx, 24, 15, 14.5, 4.8); ctx.fillStyle = '#FFFDF8'; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = 'rgba(200,180,165,0.7)'; ctx.lineWidth = 0.9;
      [[24, 12, 11, 5], [24, 6, 8, 4.2], [24, 1, 5.2, 3.4]].forEach(function (q) { ell(ctx, q[0], q[1], q[2], q[3]); ctx.fill(); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(20, -1); ctx.quadraticCurveTo(24, -4, 25, -9); ctx.quadraticCurveTo(27, -3, 28.5, -1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ell(ctx, 20, 4, 2.2, 1.2, -0.4); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      ell(ctx, 12, 24, 2.4, 4, 0.3); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
    },
    cf_flour: function (ctx) { // 이동: 밀가루 포대 (글자 없이 밀 이삭 그림 하나)
      ctx.beginPath(); ctx.moveTo(9, 36); ctx.quadraticCurveTo(5, 14, 11, -4); ctx.quadraticCurveTo(24, -9, 37, -4); ctx.quadraticCurveTo(43, 14, 39, 36); ctx.quadraticCurveTo(24, 40, 9, 36); ctx.closePath();
      fillWith(ctx, rad(ctx, 24, 12, 30, [[0, '#FFFDF8'], [0.7, '#F3EADB'], [1, '#D9C9AE']], 18, 4));
      ctx.strokeStyle = '#C9B48F'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(13, -2); ctx.quadraticCurveTo(24, 2, 35, -2); ctx.stroke();
      ctx.strokeStyle = '#D9A75C'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(24, 28); ctx.lineTo(24, 10); ctx.stroke();
      ctx.fillStyle = '#E8B86A'; [[-1, 12], [1, 15], [-1, 18], [1, 21]].forEach(function (q) { ell(ctx, 24 + q[0] * 3.2, q[1], 2.6, 1.5, q[0] * 0.6); ctx.fill(); });
    },
    cf_bean: function (ctx) { // 이동: 원두 자루 (위가 열린 마대 + 원두)
      ctx.beginPath(); ctx.moveTo(9, 36); ctx.quadraticCurveTo(4, 16, 9, 2); ctx.lineTo(39, 2); ctx.quadraticCurveTo(44, 16, 39, 36); ctx.quadraticCurveTo(24, 40, 9, 36); ctx.closePath();
      fillWith(ctx, rad(ctx, 24, 16, 28, [[0, '#E3C49C'], [1, '#B48A5E']], 18, 10));
      ctx.strokeStyle = 'rgba(110,75,40,0.25)'; ctx.lineWidth = 0.8; for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(8, 8 + i * 5); ctx.lineTo(40, 8 + i * 5); ctx.stroke(); }
      ell(ctx, 24, 2, 15, 5); ctx.fillStyle = '#C79F70'; ctx.fill(); ell(ctx, 24, 2, 12.5, 3.8); ctx.fillStyle = '#5E3A26'; ctx.fill();
      ctx.fillStyle = '#7A4B30'; [[18, 1], [23, 0], [28, 1.5], [21, 3], [26, 3.4]].forEach(function (q) { ell(ctx, q[0], q[1], 2.3, 1.6, 0.5); ctx.fill(); });
    },
    cf_macaron: function (ctx) { // 파괴 가능: 마카롱 탑 (파스텔 마카롱 4단)
      ell(ctx, 24, 33, 14, 5); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = 'rgba(200,180,170,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
      ['#B9E3C6', '#FFC7D6', '#FFE29A', '#CDB8F0'].forEach(function (c, i) {
        var y = 28 - i * 9, w = 12 - i * 1.4;
        ell(ctx, 24, y + 2, w, 3.6); ctx.fillStyle = shade(c, -0.18); ctx.fill();
        ell(ctx, 24, y, w, 3.6); ctx.fillStyle = c; ctx.fill();
        ctx.fillStyle = '#FFF8EE'; ctx.fillRect(24 - w + 1, y - 3.6, (w - 1) * 2, 1.6);
        ell(ctx, 24, y - 4, w, 3.4); fillWith(ctx, rad(ctx, 24, y - 4, w, [[0, shade(c, 0.35)], [1, c]], 21, y - 6));
      });
    },
    cf_donut: function (ctx) { // 파괴 가능: 접시 위 큰 딸기 도넛
      ell(ctx, 24, 28, 19, 8); ctx.fillStyle = '#E9D9CC'; ctx.fill(); ell(ctx, 24, 26.5, 19, 8); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ell(ctx, 24, 20, 16, 9); fillWith(ctx, lin(ctx, 0, 11, 0, 29, [[0, '#F2C489'], [1, '#C98A4C']]));
      ell(ctx, 24, 17, 15, 8); fillWith(ctx, rad(ctx, 24, 17, 15, [[0, '#FFC6D6'], [1, '#F48FB0']], 20, 13));
      ell(ctx, 24, 17, 5, 2.6); ctx.fillStyle = '#E2B17A'; ctx.fill(); ell(ctx, 24, 18, 4, 1.8); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      [['#FFFFFF', 14, 15, 0.4], ['#FFE066', 31, 13, -0.6], ['#8FD3FF', 18, 21, 1.1], ['#FFFFFF', 30, 21, 0.2], ['#9EE59B', 24, 11, -0.2]].forEach(function (q) { ctx.save(); ctx.translate(q[1], q[2]); ctx.rotate(q[3]); rr(ctx, -2, -0.7, 4, 1.4, 0.7); ctx.fillStyle = q[0]; ctx.fill(); ctx.restore(); });
    },
    cf_cupcake: function (ctx) { // 파괴 가능: 체리 컵케이크 하나 (크게)
      ctx.beginPath(); ctx.moveTo(11, 14); ctx.lineTo(37, 14); ctx.lineTo(33, 34); ctx.quadraticCurveTo(24, 37, 15, 34); ctx.closePath();
      fillWith(ctx, lin(ctx, 11, 0, 37, 0, [[0, '#9ED8F0'], [1, '#6FB8DD']]));
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(13.5 + i * 4.2, 15); ctx.lineTo(16 + i * 3.2, 34); ctx.stroke(); }
      ctx.fillStyle = '#FFF6EE'; ctx.strokeStyle = 'rgba(220,170,180,0.7)'; ctx.lineWidth = 0.9;
      [[24, 12, 15, 6], [24, 5, 11.5, 5.5], [24, -1, 7.5, 4.6]].forEach(function (q) { ell(ctx, q[0], q[1], q[2], q[3]); fillWith(ctx, rad(ctx, q[0], q[1], q[2], [[0, '#FFFFFF'], [1, '#FFD9E2']], q[0] - 3, q[1] - 2)); ctx.stroke(); });
      ctx.strokeStyle = '#4E8A3E'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(25, -8); ctx.quadraticCurveTo(27, -14, 31, -15); ctx.stroke();
      ell(ctx, 24, -6, 4, 3.8); fillWith(ctx, rad(ctx, 24, -6, 4, [[0, '#FF7A80'], [1, '#C8262F']], 22.6, -7.4));
    },
    cf_jar: function (ctx) { // 파괴 가능: 쿠키 유리병
      rr(ctx, 10, 4, 28, 31, 9); ctx.fillStyle = 'rgba(220,240,250,0.55)'; ctx.fill();
      [[18, 28], [29, 27], [23, 21], [16, 18], [30, 17]].forEach(function (q) { ell(ctx, q[0], q[1], 5.6, 4.2); ctx.fillStyle = '#E3A762'; ctx.fill(); ctx.fillStyle = '#6E4732'; ell(ctx, q[0] - 1.5, q[1] - 1, 1, 0.8); ctx.fill(); ell(ctx, q[0] + 2, q[1] + 1, 1, 0.8); ctx.fill(); });
      rr(ctx, 10, 4, 28, 31, 9); ctx.strokeStyle = 'rgba(140,175,195,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
      rr(ctx, 13, 7, 4, 22, 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
      rr(ctx, 12, -2, 24, 7, 3); fillWith(ctx, lin(ctx, 0, -2, 0, 5, [[0, '#FFB3C4'], [1, '#E88AA2']]));
      ell(ctx, 24, -3, 4, 2.4); ctx.fillStyle = '#F7A2B6'; ctx.fill();
    },
    cf_milk: function (ctx) { // 이동: 우유 통 (스테인리스)
      ctx.beginPath(); ctx.moveTo(13, 34); ctx.lineTo(12, 12); ctx.quadraticCurveTo(13, 4, 18, 2); ctx.lineTo(18, -4); ctx.lineTo(30, -4); ctx.lineTo(30, 2); ctx.quadraticCurveTo(35, 4, 36, 12); ctx.lineTo(35, 34); ctx.quadraticCurveTo(24, 37, 13, 34); ctx.closePath();
      fillWith(ctx, lin(ctx, 12, 0, 36, 0, [[0, '#FFFFFF'], [0.45, '#E2E8EF'], [1, '#A9B6C6']]));
      ctx.fillStyle = '#8FC7EA'; ctx.fillRect(12.5, 18, 23, 6);
      ell(ctx, 24, -4, 7, 2.4); ctx.fillStyle = '#C9D3DE'; ctx.fill();
      ctx.strokeStyle = '#A9B6C6'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(12, 8, 3, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.beginPath(); ctx.arc(36, 8, 3, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    },
    // ===== B동 902호 (한 칸 한 물건) =====
    of_monitor: function (ctx) { // 파괴 가능: 받침대 위 모니터
      rr(ctx, 14, 31, 20, 5, 2.5); ctx.fillStyle = '#B8C3D1'; ctx.fill(); ctx.fillStyle = '#C9D2DE'; ctx.fillRect(22, 18, 4, 14);
      rr(ctx, 6, -6, 36, 26, 4); ctx.fillStyle = '#4C5668'; ctx.fill();
      rr(ctx, 8.5, -3.5, 31, 21, 2.5); fillWith(ctx, lin(ctx, 0, -4, 0, 18, [[0, '#9FE0FF'], [1, '#5DB2F0']]));
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; rr(ctx, 12, 0, 12, 3, 1.5); ctx.fill(); rr(ctx, 12, 6, 18, 2.4, 1.2); ctx.fill(); rr(ctx, 12, 11, 9, 2.4, 1.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.moveTo(26, -3.5); ctx.lineTo(39.5, -3.5); ctx.lineTo(39.5, 4); ctx.lineTo(30, 17.5); ctx.lineTo(22, 17.5); ctx.closePath(); ctx.fill();
    },
    of_jug: function (ctx) { // 파괴 가능: 정수기 생수통
      ctx.beginPath(); ctx.moveTo(12, 34); ctx.lineTo(11, 8); ctx.quadraticCurveTo(12, 0, 19, -2); ctx.lineTo(19, -9); ctx.lineTo(29, -9); ctx.lineTo(29, -2); ctx.quadraticCurveTo(36, 0, 37, 8); ctx.lineTo(36, 34); ctx.quadraticCurveTo(24, 37, 12, 34); ctx.closePath();
      fillWith(ctx, lin(ctx, 11, 0, 37, 0, [[0, 'rgba(170,220,250,0.95)'], [1, 'rgba(90,170,230,0.95)']]));
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(11.5, 12, 25, 2); ctx.fillRect(11.5, 24, 25, 2);
      rr(ctx, 14, 2, 4, 28, 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
      rr(ctx, 18, -12, 12, 5, 2); ctx.fillStyle = '#3D86DB'; ctx.fill();
    },
    of_plant: function (ctx) { // 파괴 가능: 작은 화분 (둥근 다육이)
      ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(36, 16); ctx.lineTo(33, 35); ctx.quadraticCurveTo(24, 37, 15, 35); ctx.closePath(); fillWith(ctx, lin(ctx, 12, 0, 36, 0, [[0, '#FFB8A0'], [1, '#E58A6E']]));
      rr(ctx, 10, 13, 28, 6, 3); ctx.fillStyle = '#F7A68B'; ctx.fill(); ell(ctx, 24, 14, 12, 3); ctx.fillStyle = '#8A5A3C'; ctx.fill();
      [[-9, 6, 7, -0.6], [9, 6, 7, 0.6], [-4, 0, 7, -0.25], [4, 0, 7, 0.25], [0, -4, 6, 0]].forEach(function (q) { ell(ctx, 24 + q[0], 10 + q[1] - 6, 4.6, q[2], q[3]); fillWith(ctx, lin(ctx, 0, q[1] - 6, 0, q[1] + 10, [[0, '#9FE3A6'], [1, '#4FAF68']])); });
    },
    of_binder: function (ctx) { // 파괴 가능: 세워 둔 파일 바인더 3권
      ['#7FB8FF', '#FFC86B', '#FF9AAE'].forEach(function (c, i) {
        var x = 9 + i * 10.5;
        rr(ctx, x, -6 + (i === 1 ? 3 : 0), 10, 40 - (i === 1 ? 3 : 0), 2.5); fillWith(ctx, lin(ctx, x, 0, x + 10, 0, [[0, shade(c, 0.15)], [1, shade(c, -0.15)]]));
        rr(ctx, x + 2, 4 + (i === 1 ? 3 : 0), 6, 8, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ell(ctx, x + 5, 26, 2, 2); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
      });
    },
    // ===== 싱싱장터 (한 칸 한 물건) =====
    mt_melon: function (ctx) { // 파괴 가능: 큰 수박
      ell(ctx, 24, 33, 15, 4); ctx.fillStyle = 'rgba(60,40,30,0.14)'; ctx.fill();
      ell(ctx, 24, 17, 18, 16); fillWith(ctx, rad(ctx, 24, 17, 19, [[0, '#8EDB79'], [0.7, '#4DA84A'], [1, '#2F7A33']], 18, 9));
      ctx.save(); ell(ctx, 24, 17, 18, 16); ctx.clip(); ctx.strokeStyle = '#2B6B2E'; ctx.lineWidth = 2.6;
      [-12, -5, 2, 9, 16].forEach(function (x) { ctx.beginPath(); ctx.moveTo(24 + x, 0); ctx.bezierCurveTo(24 + x + 4, 10, 24 + x - 4, 22, 24 + x + 1, 34); ctx.stroke(); }); ctx.restore();
      ell(ctx, 17, 8, 5, 3, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
    },
    mt_ramen: function (ctx) { // 파괴 가능: 라면 박스
      box(ctx, 5, 8, 38, 34, BLOCK_H + 2, '#FFE08A', '#F2B84B', 5);
      rr(ctx, 9, 8 + 34 - BLOCK_H - 2 + 3, 30, BLOCK_H - 6, 3); ctx.fillStyle = '#E8473E'; ctx.fill();
      ctx.strokeStyle = '#FFE9A8'; ctx.lineWidth = 1.4; for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(13 + i * 8, 8 + 34 - BLOCK_H + 6); ctx.quadraticCurveTo(15 + i * 8, 8 + 34 - BLOCK_H + 9, 13 + i * 8, 8 + 34 - BLOCK_H + 12); ctx.stroke(); }
      ctx.fillStyle = 'rgba(160,110,60,0.3)'; ctx.fillRect(22, 8 - BLOCK_H - 2, 4, 34);
    },
    mt_soda: function (ctx) { // 파괴 가능: 캔 음료 6개 묶음
      for (var r = 0; r < 2; r++) for (var c = 0; c < 3; c++) {
        var x = 12 + c * 12, y = 6 + r * 13, col = ['#FF6B6B', '#5AB6F0', '#7ED37A'][c];
        rr(ctx, x - 5.5, y - 4, 11, 22, 4); fillWith(ctx, lin(ctx, x - 5.5, 0, x + 5.5, 0, [[0, shade(col, 0.3)], [1, shade(col, -0.2)]]));
        ell(ctx, x, y - 4, 5.5, 2); ctx.fillStyle = '#E6EBF0'; ctx.fill(); ell(ctx, x, y - 4, 2, 0.9); ctx.fillStyle = '#AAB4BF'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(x - 5.5, y + 5, 11, 3);
      }
      rr(ctx, 5, 24, 38, 10, 3); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    },
    mt_rice: function (ctx) { // 이동: 쌀 포대
      ctx.beginPath(); ctx.moveTo(8, 35); ctx.quadraticCurveTo(4, 14, 9, -2); ctx.quadraticCurveTo(24, -7, 39, -2); ctx.quadraticCurveTo(44, 14, 40, 35); ctx.quadraticCurveTo(24, 39, 8, 35); ctx.closePath();
      fillWith(ctx, rad(ctx, 24, 12, 30, [[0, '#FFFFFF'], [0.7, '#EEF2F5'], [1, '#C9D3DC']], 18, 4));
      rr(ctx, 13, 10, 22, 14, 4); ctx.fillStyle = '#7ED37A'; ctx.fill();
      ctx.fillStyle = '#FFFFFF'; [[-3, 15], [0, 13], [3, 15], [0, 18]].forEach(function (q) { ell(ctx, 24 + q[0], q[1] + 1, 1.6, 2.4); ctx.fill(); });
      ctx.strokeStyle = '#C9B48F'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(12, 0); ctx.quadraticCurveTo(24, 4, 36, 0); ctx.stroke();
    },
    // ===== 크리스마스 (한 칸 한 물건) =====
    xm_house: function (ctx) { // 파괴 가능: 생강빵 과자집
      rr(ctx, 9, 12, 30, 23, 3); fillWith(ctx, lin(ctx, 0, 12, 0, 35, [[0, '#D99A5E'], [1, '#B8743C']]));
      rr(ctx, 20, 22, 8, 13, 3); ctx.fillStyle = '#8A4E2A'; ctx.fill();
      rr(ctx, 12, 16, 6, 6, 1.5); ctx.fillStyle = '#FFE38A'; ctx.fill(); rr(ctx, 30, 16, 6, 6, 1.5); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5, 14); ctx.lineTo(24, -6); ctx.lineTo(43, 14); ctx.closePath(); fillWith(ctx, lin(ctx, 0, -6, 0, 14, [[0, '#FFFFFF'], [1, '#F2F6FA']]));
      ctx.strokeStyle = '#FF8FA8'; ctx.lineWidth = 1.4; ctx.setLineDash([2.5, 2.5]); ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(24, -3); ctx.lineTo(40, 12); ctx.stroke(); ctx.setLineDash([]);
      [['#F2484D', 13, 29], ['#7ED37A', 35, 29], ['#5AB6F0', 24, 5]].forEach(function (q) { ell(ctx, q[1], q[2], 2.2, 2.2); ctx.fillStyle = q[0]; ctx.fill(); });
    },
    xm_orn: function (ctx) { // 파괴 가능: 커다란 트리 장식 공
      ell(ctx, 24, 34, 13, 3.6); ctx.fillStyle = 'rgba(60,50,80,0.14)'; ctx.fill();
      sphere(ctx, 24, 17, 16, '#F2484D', { gloss: 0.55 });
      ctx.save(); ell(ctx, 24, 17, 16, 16); ctx.clip(); ctx.fillStyle = 'rgba(255,230,150,0.9)'; ctx.fillRect(6, 13, 36, 3); ctx.fillRect(6, 20, 36, 1.6); ctx.restore();
      rr(ctx, 19, -2, 10, 5, 1.5); fillWith(ctx, lin(ctx, 19, 0, 29, 0, [[0, '#FFE79A'], [1, '#D9A93A']]));
      ctx.strokeStyle = '#D9A93A'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(24, -4, 2.6, Math.PI, 0); ctx.stroke();
    },
    xm_bell: function (ctx) { // 파괴 가능: 황금 종 (리본)
      ell(ctx, 24, 34, 12, 3.4); ctx.fillStyle = 'rgba(60,50,80,0.14)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.quadraticCurveTo(12, 2, 12, 18); ctx.quadraticCurveTo(12, 26, 7, 30); ctx.lineTo(41, 30); ctx.quadraticCurveTo(36, 26, 36, 18); ctx.quadraticCurveTo(36, 2, 24, 0); ctx.closePath();
      fillWith(ctx, lin(ctx, 8, 0, 40, 0, [[0, '#FFF0A8'], [0.45, '#F5C842'], [1, '#C9901E']]));
      ell(ctx, 24, 31, 4, 3); ctx.fillStyle = '#B9801A'; ctx.fill();
      ell(ctx, 18, 10, 2.4, 6, 0.2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
      bow(ctx, 24, -1, '#F2484D'); ctx.fillStyle = '#4FA35A'; ell(ctx, 17, 1, 4, 2, 0.4); ctx.fill(); ell(ctx, 31, 1, 4, 2, -0.4); ctx.fill(); bow(ctx, 24, -1, '#F2484D');
    },
    xm_snow: function (ctx) { // 이동: 눈더미 (작은 눈사람 머리 없이 둥근 눈덩이 둘)
      ell(ctx, 24, 34, 17, 4); ctx.fillStyle = 'rgba(80,110,150,0.16)'; ctx.fill();
      ell(ctx, 17, 22, 12, 11); fillWith(ctx, rad(ctx, 17, 22, 13, [[0, '#FFFFFF'], [1, '#D3E4F4']], 13, 16));
      ell(ctx, 31, 18, 10, 10); fillWith(ctx, rad(ctx, 31, 18, 11, [[0, '#FFFFFF'], [1, '#CFE1F2']], 28, 13));
      ell(ctx, 24, 28, 15, 7); fillWith(ctx, rad(ctx, 24, 28, 15, [[0, '#FFFFFF'], [1, '#D9E8F6']], 20, 25));
    },
    cafetable: function (ctx) { // 이동: 카페 테이블 + 의자
      ell(ctx, 24, 42, 8, 2.6); ctx.fillStyle = '#B39478'; ctx.fill();
      ctx.fillStyle = '#C9A989'; ctx.fillRect(22.5, 22, 3, 20);
      ell(ctx, 24, 20, 17, 7); ctx.fillStyle = '#C49470'; ctx.fill();
      ell(ctx, 24, 18, 17, 7); fillWith(ctx, rad(ctx, 24, 18, 18, [[0, '#FFF4E6'], [1, '#EBD3B8']], 18, 15));
      mug(ctx, 24, 19, '#FFFFFF');
    },
    // ===== 크리스마스 =====
    giftbox: function (ctx) { // 고정: 큰 선물 상자
      box(ctx, 5, 6, 38, 38, BLOCK_H + 2, '#FF8A8A', '#E85D63', 6);
      ctx.fillStyle = '#FFE066'; ctx.fillRect(21, 6 - BLOCK_H - 2, 6, 38); ctx.fillRect(21, 44 - BLOCK_H - 2, 6, BLOCK_H + 2); ctx.fillRect(5, 24 - BLOCK_H - 2, 38, 5);
      bow(ctx, 24, 6 - BLOCK_H - 2 + 2, '#FFE066');
    },
    decobox: function (ctx) { // 고정: 장식 보관함
      box(ctx, 4, 8, 40, 36, BLOCK_H, '#C5E8FF', '#8DC6EE', 6);
      for (var i = 0; i < 4; i++) ballOrn(ctx, 11 + i * 9, 8 - BLOCK_H + 14, 3.6, ['#FF6B6B', '#FFD45C', '#7FD3A0', '#FF9FD0'][i]);
      rr(ctx, 10, 44 - BLOCK_H + 4, 28, 7, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      star(ctx, 24, 44 - BLOCK_H + 7.5, 3, 1.3, 5); ctx.fillStyle = '#FFD45C'; ctx.fill();
    },
    snowman: function (ctx) { // 이동: 눈사람
      ell(ctx, 24, 32, 13, 11); fillWith(ctx, rad(ctx, 24, 32, 14, [[0, '#FFFFFF'], [1, '#D5E6F4']], 19, 26));
      ell(ctx, 24, 12, 9.5, 9); fillWith(ctx, rad(ctx, 24, 12, 10, [[0, '#FFFFFF'], [1, '#D5E6F4']], 20, 8));
      ell(ctx, 20.5, 11, 1.2, 1.6); ctx.fillStyle = '#3B2A22'; ctx.fill(); ell(ctx, 27.5, 11, 1.2, 1.6); ctx.fill();
      ctx.beginPath(); ctx.moveTo(24, 13); ctx.lineTo(30, 14.5); ctx.lineTo(24, 15.5); ctx.closePath(); ctx.fillStyle = '#FF9F45'; ctx.fill();
      rr(ctx, 14, 19, 20, 4, 2); ctx.fillStyle = '#FF6B6B'; ctx.fill(); rr(ctx, 28, 20, 4, 9, 2); ctx.fill();
      rr(ctx, 16, 0, 16, 4, 2); ctx.fillStyle = '#5A6476'; ctx.fill(); rr(ctx, 19, -8, 10, 9, 2); ctx.fill();
    },
    candycane: function (ctx) { // 이동: 사탕지팡이 화분
      box(ctx, 10, 26, 28, 16, 8, '#FFFFFF', '#E3E8EF', 5);
      [[18, -0.15], [30, 0.15]].forEach(function (cc) {
        ctx.save(); ctx.translate(cc[0], 26); ctx.rotate(cc[1]);
        ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#FFFFFF';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.arc(-5, -24, 5, 0, Math.PI, true); ctx.stroke();
        ctx.setLineDash([3, 3]); ctx.strokeStyle = '#F2484D'; ctx.lineWidth = 5; ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      });
    },
    wintergift: function (ctx) { // 이동: 작은 선물 꾸러미
      box(ctx, 8, 14, 32, 28, BLOCK_H - 3, '#9EDFC8', '#68C2A4', 6);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(21.5, 14 - BLOCK_H + 3, 5, 28); ctx.fillRect(21.5, 42 - BLOCK_H + 3, 5, BLOCK_H - 3);
      box(ctx, 14, 4, 20, 14, 8, '#FFB3C7', '#F28BA6', 4);
      bow(ctx, 24, 4 - 8 + 1, '#FF6B6B');
    },
    ornamentbox: function (ctx) { // 이동: 오너먼트 상자
      crate(ctx, '#E7DDFF', '#B9A6EE');
      [[14, '#FF6B6B'], [24, '#FFD45C'], [34, '#7FB8FF']].forEach(function (o) { ballOrn(ctx, o[0], 8 - BLOCK_H + 2, 5, o[1]); rr(ctx, o[0] - 1.5, 8 - BLOCK_H - 4.5, 3, 2, 0.8); ctx.fillStyle = '#E9B949'; ctx.fill(); });
    }
  };


  // ---------- 위치·형태 고정 대형·중형 구조물 (타일별 파괴, 이웃 타일과 이어 그리는 오토타일) ----------
  // mask: 같은 구조물 이웃 연결 비트 (1 위, 2 오른쪽, 4 아래, 8 왼쪽)
  var CLUSTER = {
    workdesk:   { h: 18, top: '#F2E2C6', front: '#D6B990', deco: 'desk' },
    partition:  { h: 28, top: '#B9CCDA', front: '#97AEC2', deco: 'fabric' },
    filecab:    { h: 22, top: '#E3E8EE', front: '#BFC9D4', deco: 'drawers' },
    meettable:  { h: 16, top: '#E6CDA8', front: '#C49E73', deco: 'meeting' },
    bigshelf:   { h: 26, top: '#FFFFFF', front: '#EBCF9A', deco: 'products' },
    producebed: { h: 16, top: '#BFE3A0', front: '#9DC77B', deco: 'fruit' },
    drinkshelf: { h: 24, top: '#E8F5FF', front: '#B9D8EE', deco: 'bottles' },
    goodsbox:   { h: 18, top: '#EBC895', front: '#CFA46A', deco: 'tape' },
    counter:    { h: 20, top: '#F7F1EA', front: '#B98A62', deco: 'counter' },
    breadrow:   { h: 18, top: '#F5E4C8', front: '#C99B6E', deco: 'bread' },
    cakecase:   { h: 20, top: '#EAF6FB', front: '#E7C9D6', deco: 'cake' },
    tablegrp:   { h: 15, top: '#EBD0AC', front: '#C79F75', deco: 'cups' },
    giftarea:   { h: 16, top: '#F9E8F0', front: '#E2B6CA', deco: 'gifts' },
    treebig:    { h: 14, top: '#7CC48A', front: '#4F9A62', deco: 'tree' },
    candyrow:   { h: 16, top: '#FFF5F7', front: '#F2C2CE', deco: 'candy' },
    decostack:  { h: 18, top: '#E4DBFF', front: '#B7A6EC', deco: 'orn' }
  };
  function cornerPath(ctx, x0, y0, x1, y1, r) { // r: [좌상, 우상, 우하, 좌하]
    ctx.beginPath();
    ctx.moveTo(x0 + r[0], y0);
    ctx.lineTo(x1 - r[1], y0); if (r[1]) ctx.arcTo(x1, y0, x1, y0 + r[1], r[1]);
    ctx.lineTo(x1, y1 - r[2]); if (r[2]) ctx.arcTo(x1, y1, x1 - r[2], y1, r[2]);
    ctx.lineTo(x0 + r[3], y1); if (r[3]) ctx.arcTo(x0, y1, x0, y1 - r[3], r[3]);
    ctx.lineTo(x0, y0 + r[0]); if (r[0]) ctx.arcTo(x0, y0, x0 + r[0], y0, r[0]);
    ctx.closePath();
  }
  function clusterDeco(ctx, d, rnd, cx, cy) {
    var i, c;
    switch (d) {
      case 'desk':
        if (rnd() < 0.45) monitor(ctx, cx - 9, cy + 4, 18, '#7FC8F8');
        else { rr(ctx, cx - 11, cy - 4, 15, 11, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.fillStyle = 'rgba(120,140,170,0.5)'; for (i = 0; i < 3; i++) ctx.fillRect(cx - 9, cy - 1 + i * 2.6, 10, 1); }
        if (rnd() < 0.5) { ell(ctx, cx + 9, cy + 4, 3.4, 3.4); ctx.fillStyle = ['#FF8FA3', '#7FB8FF', '#FFD45C'][Math.floor(rnd() * 3)]; ctx.fill(); }
        break;
      case 'fabric':
        ctx.fillStyle = 'rgba(255,255,255,0.25)'; for (i = 0; i < 4; i++) ctx.fillRect(cx - 16, cy - 8 + i * 5, 32, 1.2);
        break;
      case 'drawers': break;
      case 'meeting':
        if (rnd() < 0.6) { ell(ctx, cx - 5, cy, 4, 3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, cx - 5, cy - 0.5, 2.6, 1.8); ctx.fillStyle = '#8A5A3C'; ctx.fill(); }
        if (rnd() < 0.5) { rr(ctx, cx + 1, cy - 6, 11, 8, 1); ctx.fillStyle = '#FFF6B8'; ctx.fill(); }
        break;
      case 'products':
        for (i = 0; i < 4; i++) { c = ['#FF8A8A', '#FFC86B', '#8FD3FF', '#9EE59B', '#D9A8FF'][Math.floor(rnd() * 5)]; rr(ctx, cx - 17 + i * 9, cy - 10 + (i % 2) * 2, 7, 11, 1.5); ctx.fillStyle = c; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(cx - 16 + i * 9, cy - 8 + (i % 2) * 2, 5, 2); }
        break;
      case 'fruit':
        for (i = 0; i < 6; i++) { c = ['#FF6B6B', '#FFA52E', '#FFE066', '#8ED16A'][Math.floor(rnd() * 4)]; ballOrn(ctx, cx - 12 + (i % 3) * 12 + rnd() * 3, cy - 6 + Math.floor(i / 3) * 10 + rnd() * 2, 4.6, c); }
        break;
      case 'bottles':
        for (i = 0; i < 4; i++) { c = ['#FFFFFF', '#FFD9E4', '#D9F0FF', '#FFF2B8'][Math.floor(rnd() * 4)]; rr(ctx, cx - 15 + i * 8, cy - 12, 6, 16, 2); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = 'rgba(80,120,160,0.35)'; ctx.lineWidth = 0.8; ctx.stroke(); rr(ctx, cx - 14 + i * 8, cy - 14, 4, 3, 1); ctx.fillStyle = '#5AA9F0'; ctx.fill(); }
        break;
      case 'tape':
        ctx.fillStyle = 'rgba(160,110,60,0.35)'; ctx.fillRect(cx - 3, cy - 14, 6, 28);
        break;
      case 'counter': // 카운터 윗면은 대부분 비워 두고 가끔 커피잔 하나
        if (rnd() < 0.3) { ell(ctx, cx, cy + 1, 6, 4.4); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, cx, cy + 0.4, 4.2, 2.8); ctx.fillStyle = '#A0643C'; ctx.fill(); }
        break;
      case 'bread': // 진열대 한 칸에 크루아상 하나
        ctx.save(); ctx.translate(cx, cy + 1); ctx.rotate(-0.12);
        ctx.beginPath(); ctx.moveTo(-14, 3); ctx.quadraticCurveTo(-10, -9, 0, -9); ctx.quadraticCurveTo(10, -9, 14, 3); ctx.quadraticCurveTo(8, 1, 0, 2); ctx.quadraticCurveTo(-8, 1, -14, 3); ctx.closePath();
        fillWith(ctx, rad(ctx, 0, -4, 15, [[0, '#F9D08C'], [0.7, '#E09C52'], [1, '#B8702F']], -3, -7));
        ctx.strokeStyle = 'rgba(255,235,190,0.8)'; ctx.lineWidth = 1.4; [-6, 0, 6].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x - 1.5, -8); ctx.quadraticCurveTo(x + 1, -4, x - 1, 1); ctx.stroke(); });
        ctx.restore();
        break;
      case 'cake': // 쇼케이스 한 칸에 조각 케이크 하나
        ctx.beginPath(); ctx.moveTo(cx - 10, cy - 4); ctx.lineTo(cx + 9, cy - 9); ctx.lineTo(cx + 9, cy + 3); ctx.lineTo(cx - 10, cy + 7); ctx.closePath(); ctx.fillStyle = '#FFF8F0'; ctx.fill();
        ctx.fillStyle = '#FFB7C8'; ctx.beginPath(); ctx.moveTo(cx - 10, cy + 1); ctx.lineTo(cx + 9, cy - 4); ctx.lineTo(cx + 9, cy - 2); ctx.lineTo(cx - 10, cy + 3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 10, cy - 4); ctx.lineTo(cx + 9, cy - 9); ctx.lineTo(cx + 13, cy - 6); ctx.lineTo(cx - 6, cy - 1); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.strokeStyle = 'rgba(210,180,160,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
        ell(ctx, cx + 3, cy - 9, 3.2, 2.8); fillWith(ctx, rad(ctx, cx + 3, cy - 9, 3.4, [[0, '#FF7A80'], [1, '#D8343F']], cx + 2, cy - 10));
        break;
      case 'cups':
        ell(ctx, cx, cy, 5.5, 4); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, cx, cy - 0.5, 3.6, 2.4); ctx.fillStyle = '#8A5A3C'; ctx.fill();
        break;
      case 'gifts':
        for (i = 0; i < 2; i++) { c = ['#FF6B8B', '#6FC3FF', '#FFD45C', '#9EE59B'][Math.floor(rnd() * 4)]; var gx = cx - 13 + i * 14, gy = cy - 8 + (i % 2) * 5; rr(ctx, gx, gy, 11, 10, 1.5); ctx.fillStyle = c; ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(gx + 4.5, gy, 2, 10); ctx.fillRect(gx, gy + 4, 11, 2); }
        break;
      case 'tree':
        ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 12, cy + 4); ctx.lineTo(cx - 12, cy + 4); ctx.closePath();
        fillWith(ctx, lin(ctx, cx, cy - 22, cx, cy + 4, [[0, '#6CD58A'], [1, '#2F8B52']]));
        for (i = 0; i < 3; i++) ballOrn(ctx, cx - 6 + i * 6, cy - 6 + (i % 2) * 6, 2.2, ['#FF6B6B', '#FFD45C', '#7FB8FF'][i]);
        break;
      case 'candy':
        for (i = 0; i < 2; i++) { var sx = cx - 7 + i * 13; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(sx, cy + 6); ctx.lineTo(sx, cy - 8); ctx.arc(sx + 4, cy - 8, 4, Math.PI, 0); ctx.stroke(); ctx.setLineDash([2.4, 2.4]); ctx.strokeStyle = '#F2484D'; ctx.stroke(); ctx.setLineDash([]); }
        break;
      case 'orn':
        for (i = 0; i < 3; i++) ballOrn(ctx, cx - 10 + i * 10, cy - 2, 4, ['#FF6B6B', '#FFD45C', '#7FB8FF', '#9EE59B'][Math.floor(rnd() * 4)]);
        break;
    }
  }
  function clusterCanvas(kind, mask, seed) {
    var K = CLUSTER[kind] || CLUSTER.goodsbox, h = K.h;
    var k = canvas(T + 10, EXTRA + h + T + 8), ctx = k.ctx;
    ctx.translate(3, EXTRA + h);
    var up = mask & 1, rt = mask & 2, dn = mask & 4, lf = mask & 8, P = 4, RAD = 7;
    var x0 = lf ? 0 : P, x1 = rt ? T : T - P, y0 = up ? 0 : P, y1 = dn ? T : T - P;
    if (!dn) softShadow(ctx, x0, y1 - 8, x1 - x0, 8, 4, 0.16);
    // 앞면 (아래쪽이 이어지지 않을 때만)
    if (!dn) {
      cornerPath(ctx, x0, y1 - h - 2, x1, y1, [0, 0, rt ? 0 : RAD, lf ? 0 : RAD]);
      fillWith(ctx, lin(ctx, 0, y1 - h, 0, y1, [[0, shade(K.front, 0.08)], [1, shade(K.front, -0.2)]]));
      if (K.deco === 'drawers') { ctx.fillStyle = 'rgba(80,95,115,0.35)'; ctx.fillRect(x0 + 8, y1 - h + 6, x1 - x0 - 16, 1.6); ctx.fillRect(x0 + 8, y1 - h + 13, x1 - x0 - 16, 1.6); }
    }
    // 윗면
    cornerPath(ctx, x0, y0 - h, x1, y1 - h, [up || lf ? 0 : RAD, up || rt ? 0 : RAD, dn || rt ? 0 : RAD, dn || lf ? 0 : RAD]);
    fillWith(ctx, lin(ctx, 0, y0 - h, T * 0.6, y1 - h, [[0, shade(K.top, 0.16)], [1, K.top]]));
    // 테두리 하이라이트 (이어지지 않은 쪽만)
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    if (!up) ctx.fillRect(x0 + (lf ? 0 : RAD), y0 - h + 1, x1 - x0 - (lf ? 0 : RAD) - (rt ? 0 : RAD), 1.6);
    ctx.fillStyle = 'rgba(60,40,50,0.10)';
    if (!rt) ctx.fillRect(x1 - 1.6, y0 - h + (up ? 0 : RAD), 1.6, y1 - y0 - (up ? 0 : RAD) - (dn ? 0 : RAD));
    clusterDeco(ctx, K.deco, seeded(seed * 97 + mask * 13 + kind.length), T / 2, (y0 + y1) / 2 - h);
    k.c.footX = 3; k.c.footY = EXTRA + h + T;
    return k.c;
  }
  var CLUSTER_KINDS = Object.keys(CLUSTER);
  if (MA) for (var mc in MA.CLUSTERS) CLUSTER_KINDS.push(mc);
  // 여러 칸 구조물의 idx 번째 칸 (전체 그림에서 그 칸 부분만 잘라 씀 → 한 칸이 부서져도 나머지 그림은 그대로)
  function clusterPieceCanvas(kind, idx) {
    var NC = MA.CLUSTERS[kind], k = canvas(T + 24, EXTRA + BLOCK_H + T + 8), ctx = k.ctx;
    ctx.translate(12, EXTRA + BLOCK_H);
    ctx.save();
    ctx.beginPath(); ctx.rect(idx === 0 ? -12 : 0, -(EXTRA + BLOCK_H), (idx === 0 ? 12 : 0) + T + (idx === NC.len - 1 ? 12 : 0), EXTRA + BLOCK_H + T + 8); ctx.clip();
    ctx.translate(-idx * T, 0);
    NC.fn(ctx);
    ctx.restore();
    k.c.footX = 12; k.c.footY = EXTRA + BLOCK_H + T;
    return k.c;
  }

  function blockCanvas(type) {
    if (MA && MA.BLOCKS[type]) { // 꽉 찬 2.5D 상자 / 1.3배 입체 물건: 좌우로 조금 넘칠 수 있어 여유를 둔다
      var nb = canvas(T + 24, EXTRA + BLOCK_H + T + 8), bctx = nb.ctx;
      bctx.translate(12, EXTRA + BLOCK_H);
      MA.BLOCKS[type](bctx);
      nb.c.footX = 12; nb.c.footY = EXTRA + BLOCK_H + T;
      return nb.c;
    }
    var k = canvas(T + 10, EXTRA + BLOCK_H + T + 8), ctx = k.ctx;
    ctx.translate(3, EXTRA + BLOCK_H);
    softShadow(ctx, 4, 6, 40, 38, 10, 0.18);
    (BLOCKS[type] || BLOCKS.parcel)(ctx);
    k.c.footX = 3; k.c.footY = EXTRA + BLOCK_H + T;
    return k.c;
  }

  // ======================================================================
  // 바닥 / 무대 배경 (맵 4종: 파스텔 톤, 맵마다 색·바닥·장식이 다름)
  // ======================================================================
  var MAP_THEME = {
    office: { frame: '#B9D9CF', frameD: '#8DBBAE', bg1: '#EEF6F2', bg2: '#D9EBE4', wall: '#D9E2EC', scratch: '#7D8DA3', peel: '#F4F7FA' },
    mart: { frame: '#FFD08A', frameD: '#E9A95A', bg1: '#FFF9E8', bg2: '#FFEFC9', wall: '#F4E3C2', scratch: '#A88A5C', peel: '#FFF8EA' },
    cafe: { frame: '#E9B99A', frameD: '#C98F6B', bg1: '#FFF3EA', bg2: '#F8DECD', wall: '#EBCDB4', scratch: '#8A5A3C', peel: '#FFF4EA' },
    xmas: { frame: '#A9D3F0', frameD: '#7DB1DA', bg1: '#EAF5FF', bg2: '#CFE6FA', wall: '#DDEBF7', scratch: '#6E8CB0', peel: '#FFFFFF' }
  };

  function floorCanvas(mapId, W, H) {
    var k = canvas(W * T, H * T, 1), ctx = k.ctx;
    if (MA && W >= 15) { MA.floor(ctx, mapId, W, H, T); return k.c; }
    var x, y, rnd = seeded(mapId.length * 31 + 7);
    if (mapId === 'office') { // 회청색 카펫 타일 + 민트 통로선
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#D9E1E8' : '#D0D9E2';
        ctx.fillRect(x * T, y * T, T, T);
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(x * T, y * T, T, 1.5); ctx.fillRect(x * T, y * T, 1.5, T);
      }
      for (var i = 0; i < 900; i++) { ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(90,100,120,0.07)'; ctx.fillRect(rnd() * W * T, rnd() * H * T, 1.4, 1.4); }
      ctx.fillStyle = 'rgba(120,210,190,0.22)'; ctx.fillRect(Math.floor(W / 2) * T + 18, 0, 12, H * T); ctx.fillRect(0, Math.floor(H / 2) * T + 18, W * T, 12);
    } else if (mapId === 'mart') { // 크림·연노랑 체크 타일
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#FFFDF5' : '#FFF1CC';
        ctx.fillRect(x * T, y * T, T, T);
        ctx.fillStyle = 'rgba(230,190,120,0.25)'; ctx.fillRect(x * T, y * T + T - 1.5, T, 1.5); ctx.fillRect(x * T + T - 1.5, y * T, 1.5, T);
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x * T + 4, y * T + 4, T - 14, 2);
      }
      ctx.fillStyle = 'rgba(255,120,140,0.16)'; [2.5, H - 3.5].forEach(function (r) { ctx.fillRect(0, r * T + 20, W * T, 8); });
    } else if (mapId === 'cafe') { // 연한 원목 마루: 긴 널판을 엇갈려 깔고 색 차이를 아주 작게 (차분하게)
      ctx.fillStyle = '#EED6B8'; ctx.fillRect(0, 0, W * T, H * T);
      var PH = T / 2;
      for (y = 0; y < H * 2; y++) {
        var px0 = -((y * 37) % 96);
        while (px0 < W * T) {
          var pl = 96 + Math.floor(rnd() * 3) * 24, tone = 0.985 + rnd() * 0.03;
          ctx.fillStyle = 'rgb(' + Math.round(238 * tone) + ',' + Math.round(214 * tone) + ',' + Math.round(184 * tone) + ')';
          ctx.fillRect(px0, y * PH, pl, PH);
          ctx.fillStyle = 'rgba(150,100,60,0.10)'; ctx.fillRect(px0 + pl - 1, y * PH, 1, PH); // 널판 끝 이음매
          px0 += pl;
        }
        ctx.fillStyle = 'rgba(150,100,60,0.10)'; ctx.fillRect(0, y * PH + PH - 1, W * T, 1); // 널판 사이 줄
        ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(0, y * PH, W * T, 1);
      }
    } else { // 크리스마스: 눈 덮인 바닥 (하늘빛 흰색 + 눈 결정)
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#F7FBFF' : '#EAF3FC';
        ctx.fillRect(x * T, y * T, T, T);
      }
      for (var s = 0; s < 220; s++) { ell(ctx, rnd() * W * T, rnd() * H * T, 1 + rnd() * 2.4, 0.8 + rnd() * 1.6); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); }
      for (var f = 0; f < 26; f++) {
        var fx = rnd() * W * T, fy = rnd() * H * T;
        ctx.strokeStyle = 'rgba(150,190,230,0.35)'; ctx.lineWidth = 1;
        for (var a = 0; a < 3; a++) { ctx.beginPath(); ctx.moveTo(fx + Math.cos(a * 1.05) * 5, fy + Math.sin(a * 1.05) * 5); ctx.lineTo(fx - Math.cos(a * 1.05) * 5, fy - Math.sin(a * 1.05) * 5); ctx.stroke(); }
      }
    }
    if (mapId !== 'cafe') sprinkles(ctx, W, H, false);
    return k.c;
  }

  var MX = 22, MY = 22, MW = 17 * T, MH = 13 * T; // 맵(17x13). 화면에서는 카메라 확대로 크게 표시
  function windowFrame(ctx, x, y, w, h, sky) {
    rr(ctx, x, y, w, h, 16); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    rr(ctx, x + 10, y + 10, w - 20, h - 20, 10); ctx.fillStyle = lin(ctx, 0, y, 0, y + h, sky); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w / 2 - 2, y + 10, 4, h - 20);
  }
  function stageCanvas(mapId) {
    var k = canvas(1280, 800, 1), ctx = k.ctx;
    var th = MAP_THEME[mapId], i, rnd = seeded(41);
    ctx.fillStyle = lin(ctx, 0, 0, 0, 800, [[0, th.bg1], [1, th.bg2]]); ctx.fillRect(0, 0, 1280, 800);
    // 화면 대부분은 맵과 우측 패널이 덮으므로 배경은 맵별 은은한 무늬만 (가벼운 정적 이미지 1장)
    var pat = { office: 'rgba(255,255,255,0.35)', mart: 'rgba(255,160,180,0.18)', cafe: 'rgba(255,255,255,0.3)', xmas: 'rgba(255,255,255,0.8)' }[mapId];
    for (i = 0; i < 140; i++) { ell(ctx, rnd() * 1280, rnd() * 800, 2 + rnd() * 3, 2 + rnd() * 3); ctx.fillStyle = pat; ctx.fill(); }
    // 디오라마 받침대 (가장자리를 말랑한 마시멜로처럼 몽글몽글하게)
    ctx.save();
    ctx.shadowColor = 'rgba(30,20,50,0.3)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    rr(ctx, MX - 8, MY - 8, MW + 16, MH + 16, 18); ctx.fillStyle = th.frame; ctx.fill();
    ctx.restore();
    var puffs = [], pz;
    for (pz = MX + 4; pz <= MX + MW - 4; pz += 26) { puffs.push([pz, MY - 8]); puffs.push([pz, MY + MH + 8]); }
    for (pz = MY + 10; pz <= MY + MH - 6; pz += 26) { puffs.push([MX - 8, pz]); puffs.push([MX + MW + 8, pz]); }
    puffs.forEach(function (q) { ell(ctx, q[0], q[1], 8, 8); ctx.fillStyle = th.frame; ctx.fill(); });
    puffs.forEach(function (q) { ell(ctx, q[0] - 3, q[1] - 4, 4, 2.4, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill(); });
    rr(ctx, MX - 8, MY + MH - 2, MW + 16, 14, 8); ctx.fillStyle = th.frameD; ctx.fill();
    rr(ctx, MX - 8, MY - 8, MW + 16, MH + 12, 18); ctx.fillStyle = th.frame; ctx.fill();
    rr(ctx, MX - 7, MY - 7, MW + 14, MH + 10, 17); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.1)'; ctx.fillRect(MX - 2, MY - 2, MW + 4, MH + 4);
    return k.c;
  }
  // 맵 테두리만 따로 (배경은 CSS로 처리해 매 프레임 그리는 큰 이미지를 줄임). 왼쪽 위 (FRAME_PAD, FRAME_PAD)가 맵 왼쪽 위
  var FRAME_PAD = 20;
  function frameCanvas(mapId) {
    var th = MAP_THEME[mapId], O = FRAME_PAD;
    var k = canvas(MW + O * 2, MH + O * 2 + 8, 1), ctx = k.ctx;
    ctx.save();
    ctx.shadowColor = 'rgba(30,20,50,0.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
    rr(ctx, O - 8, O - 8, MW + 16, MH + 16, 18); ctx.fillStyle = th.frame; ctx.fill();
    ctx.restore();
    var puffs = [], pz;
    for (pz = O + 4; pz <= O + MW - 4; pz += 26) { puffs.push([pz, O - 8]); puffs.push([pz, O + MH + 8]); }
    for (pz = O + 10; pz <= O + MH - 6; pz += 26) { puffs.push([O - 8, pz]); puffs.push([O + MW + 8, pz]); }
    puffs.forEach(function (q) { ell(ctx, q[0], q[1], 8, 8); ctx.fillStyle = th.frame; ctx.fill(); });
    puffs.forEach(function (q) { ell(ctx, q[0] - 3, q[1] - 4, 4, 2.4, -0.5); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill(); });
    rr(ctx, O - 8, O + MH - 2, MW + 16, 14, 8); ctx.fillStyle = th.frameD; ctx.fill();
    rr(ctx, O - 8, O - 8, MW + 16, MH + 12, 18); ctx.fillStyle = th.frame; ctx.fill();
    rr(ctx, O - 7, O - 7, MW + 14, MH + 10, 17); ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.clearRect(O, O, MW, MH); // 안쪽은 바닥이 채움
    return k.c;
  }
  // 바닥 위 아주 옅은 스프링클 무늬 (이동 판단을 방해하지 않도록 낮은 불투명도)
  function sprinkles(ctx, W, H, dark) {
    var rnd = seeded(77), cols = ['255,150,180', '120,200,190', '255,200,110', '170,150,230'];
    for (var i = 0; i < W * H * 0.6; i++) {
      var x = rnd() * W * T, y = rnd() * H * T, a = rnd() * Math.PI;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      rr(ctx, -2.6, -1, 5.2, 2, 1); ctx.fillStyle = 'rgba(' + cols[i % cols.length] + ',0.22)'; ctx.fill();
      ctx.restore();
    }
  }

  // ---------- 기믹 연출 텍스처 ----------
  function snowballCanvas() { // 크리스마스 거대 눈덩이
    var k = canvas(60, 60), ctx = k.ctx;
    ell(ctx, 30, 52, 22, 6); ctx.fillStyle = 'rgba(80,110,150,0.22)'; ctx.fill();
    ell(ctx, 30, 30, 24, 24); fillWith(ctx, rad(ctx, 30, 30, 26, [[0, '#FFFFFF'], [0.7, '#EAF3FC'], [1, '#A9C6E6']], 22, 20));
    ctx.lineWidth = 2; ctx.strokeStyle = '#8FB0D4'; ctx.stroke();
    var r = seeded(6); for (var i = 0; i < 10; i++) { ell(ctx, 12 + r() * 36, 12 + r() * 36, 2 + r() * 3, 1.5 + r() * 2); ctx.fillStyle = 'rgba(180,205,230,0.5)'; ctx.fill(); }
    ell(ctx, 21, 19, 7, 4, -0.6); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    return k.c;
  }
  function cartRunCanvas() { // 마트 폭주 쇼핑카트 (빈 카트, 크게)
    var k = canvas(60, 56), ctx = k.ctx;
    ctx.save(); ctx.translate(30 - CX * 1.4, 56 - 62 * 1.4 + 6); ctx.scale(1.4, 1.4);
    drawRide(ctx, 'cart', 'down', 'back'); drawRide(ctx, 'cart', 'down', 'front');
    ctx.restore();
    ballOrn(ctx, 24, 24, 4, '#FF6B6B'); ballOrn(ctx, 33, 25, 4, '#FFD45C');
    return k.c;
  }
  function steamCanvas() { // 커피머신 과열 증기
    var k = canvas(32, 32), ctx = k.ctx;
    [[16, 20, 9], [10, 13, 6], [21, 10, 7]].forEach(function (p) { ell(ctx, p[0], p[1], p[2], p[2]); fillWith(ctx, rad(ctx, p[0], p[1], p[2], [[0, 'rgba(255,255,255,0.85)'], [1, 'rgba(255,255,255,0)']])); });
    return k.c;
  }
  function coffeeCanvas() { // 뜨거운 커피 분출 칸 (물줄기 위에 덧그림)
    var k = canvas(T, T), ctx = k.ctx;
    rr(ctx, 3, 3, T - 6, T - 6, 14); fillWith(ctx, rad(ctx, 24, 24, 28, [[0, 'rgba(255,230,200,0.85)'], [0.5, 'rgba(196,128,80,0.65)'], [1, 'rgba(150,90,50,0)']]));
    var r = seeded(9); for (var i = 0; i < 6; i++) { ell(ctx, 8 + r() * 32, 8 + r() * 32, 2 + r() * 2, 2 + r() * 2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill(); }
    return k.c;
  }
  function sodaCanvas() { // 탄산 물줄기 칸 (연한 갈색 + 거품, 일반 물줄기 위에 덧그림)
    var k = canvas(T, T), ctx = k.ctx, r = seeded(13);
    rr(ctx, 2, 6, T - 4, T - 12, 14); fillWith(ctx, lin(ctx, 0, 6, 0, T - 6, [[0, 'rgba(214,160,110,0.5)'], [0.5, 'rgba(240,205,160,0.85)'], [1, 'rgba(200,140,90,0.5)']]));
    for (var i = 0; i < 10; i++) { ell(ctx, 6 + r() * 36, 10 + r() * 28, 1.6 + r() * 3, 1.6 + r() * 3); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
    return k.c;
  }
  function heatCanvas2() { // 오븐 열기 칸
    var k = canvas(T, T), ctx = k.ctx;
    rr(ctx, 2, 8, T - 4, T - 16, 14); fillWith(ctx, lin(ctx, 0, 8, 0, T - 8, [[0, 'rgba(255,170,90,0)'], [0.5, 'rgba(255,150,80,0.6)'], [1, 'rgba(255,120,60,0)']]));
    ctx.strokeStyle = 'rgba(255,230,180,0.85)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (var i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(8 + i * 14, 34); ctx.quadraticCurveTo(4 + i * 14, 26, 8 + i * 14, 20); ctx.quadraticCurveTo(12 + i * 14, 14, 8 + i * 14, 10); ctx.stroke(); }
    return k.c;
  }
  function iceCanvas() { // 동결: 마시멜로를 감싸는 투명한 얼음
    var k = canvas(60, 62), ctx = k.ctx;
    rr(ctx, 4, 8, 52, 52, 10); fillWith(ctx, lin(ctx, 4, 8, 56, 60, [[0, 'rgba(225,245,255,0.55)'], [1, 'rgba(150,205,240,0.45)']]));
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(20, 14); ctx.moveTo(10, 22); ctx.lineTo(12, 30); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, 46); ctx.lineTo(50, 40); ctx.strokeStyle = 'rgba(180,220,245,0.9)'; ctx.stroke();
    return k.c;
  }
  function warnCanvas(color) { // 기믹 경고 칸 (점선 테두리 + 옅은 채움)
    var k = canvas(T, T), ctx = k.ctx;
    rr(ctx, 4, 4, T - 8, T - 8, 10); ctx.fillStyle = rgba(color, 0.22); ctx.fill();
    ctx.setLineDash([5, 4]); ctx.lineWidth = 2.4; ctx.strokeStyle = rgba(color, 0.85); ctx.stroke(); ctx.setLineDash([]);
    return k.c;
  }

  // ---------- 점진적 흔적 (데칼) : 맵 재질별 색, 단계 1~3 ----------
  // kind: 'wall' 긁힘→금→벗겨짐 / 'floor' 바닥 긁힘 / 'scuff' 밀린 자국
  function decalCanvas(mapId, kind, stage, seed) {
    var th = MAP_THEME[mapId] || MAP_THEME.office;
    var k = canvas(T, T), ctx = k.ctx, r = seeded(seed || 1);
    ctx.lineCap = 'round';
    if (kind === 'scuff') {
      ctx.strokeStyle = rgba(th.scratch, 0.22); ctx.lineWidth = 3;
      for (var i = 0; i < 2; i++) { ctx.beginPath(); ctx.moveTo(6, 18 + i * 12); ctx.lineTo(42, 16 + i * 12 + r() * 4); ctx.stroke(); }
      return k.c;
    }
    var n = kind === 'floor' ? 2 + stage : 1 + stage * 2;
    ctx.strokeStyle = rgba(th.scratch, 0.25 + stage * 0.12); ctx.lineWidth = 1.2;
    for (var j = 0; j < n; j++) { var x = 8 + r() * 30, y = 8 + r() * 30, a = r() * Math.PI; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (6 + r() * 6), y + Math.sin(a) * (6 + r() * 6)); ctx.stroke(); }
    if (stage >= 2) { // 금
      ctx.strokeStyle = rgba(th.scratch, 0.5); ctx.lineWidth = 1.4;
      ctx.beginPath(); var cx = 14 + r() * 20, cy = 14 + r() * 20; ctx.moveTo(cx, cy);
      for (var q = 0; q < 4; q++) { cx += (r() - 0.5) * 12; cy += 3 + r() * 5; ctx.lineTo(cx, cy); } ctx.stroke();
    }
    if (stage >= 3 && kind === 'wall') { // 벗겨짐
      ctx.beginPath(); var px = 12 + r() * 18, py = 12 + r() * 16;
      ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 14, py - 4, px + 16, py + 8); ctx.quadraticCurveTo(px + 6, py + 16, px - 2, py + 9); ctx.closePath();
      ctx.fillStyle = rgba(th.peel, 0.85); ctx.fill(); ctx.strokeStyle = rgba(th.scratch, 0.45); ctx.lineWidth = 1; ctx.stroke();
    }
    return k.c;
  }

  // ---------- 효과 텍스처 ----------
  function fxCanvas(type, color) {
    var k = canvas(16, 16), ctx = k.ctx;
    if (color && (type === 'star' || type === 'confetti' || type === 'food' || type === 'bean')) {
      if (type === 'star') star(ctx, 8, 8, 7, 3, 5); else if (type === 'food') ell(ctx, 8, 8, 4, 3.4); else if (type === 'bean') ell(ctx, 8, 8, 3.6, 2.6, 0.5); else rr(ctx, 3, 5, 10, 6, 1.5);
      ctx.fillStyle = color; ctx.fill();
      return k.c;
    }
    if (type === 'paper') { ctx.save(); ctx.translate(8, 8); ctx.rotate(0.3); rr(ctx, -5, -6.5, 10, 13, 1); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.fillStyle = '#C8D0DC'; ctx.fillRect(-3, -3, 6, 1); ctx.fillRect(-3, 0, 6, 1); ctx.restore(); }
    else if (type === 'feather') { ell(ctx, 8, 8, 6, 5); fillWith(ctx, rad(ctx, 8, 8, 6, [[0, '#FFFFFF'], [1, 'rgba(255,240,245,0.4)']])); }
    else if (type === 'star') { star(ctx, 8, 8, 7, 3, 5); ctx.fillStyle = '#FFE66B'; ctx.fill(); }
    else if (type === 'confetti') { rr(ctx, 3, 5, 10, 6, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    else if (type === 'drop') { ell(ctx, 8, 8, 5, 5); fillWith(ctx, rad(ctx, 8, 8, 5, [[0, '#FFFFFF'], [0.5, '#BFEFFF'], [1, 'rgba(80,190,250,0.6)']], 6.5, 6.5)); }
    else if (type === 'leaf') { ctx.save(); ctx.translate(8, 8); ctx.rotate(0.6); ell(ctx, 0, 0, 6, 3.4); ctx.fillStyle = '#5DBB63'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(-5, -0.3, 10, 0.6); ctx.restore(); }
    else if (type === 'soil') { ell(ctx, 8, 8, 3.5, 3); ctx.fillStyle = '#8A5A3A'; ctx.fill(); }
    else if (type === 'shard') { ctx.beginPath(); ctx.moveTo(3, 4); ctx.lineTo(13, 6); ctx.lineTo(7, 13); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = 'rgba(150,160,180,0.5)'; ctx.lineWidth = 0.6; ctx.stroke(); }
    else if (type === 'puff') { ell(ctx, 8, 8, 7, 7); fillWith(ctx, rad(ctx, 8, 8, 7, [[0, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']])); }
    else if (type === 'key') { rr(ctx, 4, 4, 8, 8, 2); ctx.fillStyle = '#E3E8EF'; ctx.fill(); ctx.strokeStyle = '#9AA6B8'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.fillStyle = '#5D6B80'; ctx.fillRect(7, 7, 2, 2); }
    else if (type === 'carrot') { ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(13, 9); ctx.lineTo(3, 11); ctx.closePath(); ctx.fillStyle = '#FF9F45'; ctx.fill(); }
    else if (type === 'ribbon') { ctx.strokeStyle = '#FF6F91'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(3, 10); ctx.quadraticCurveTo(6, 2, 9, 8); ctx.quadraticCurveTo(12, 14, 14, 5); ctx.stroke(); }
    else if (type === 'cream') { ell(ctx, 8, 9, 5, 3.6); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ell(ctx, 8, 6.5, 3, 2.4); ctx.fill(); ell(ctx, 6.5, 8, 1.2, 0.8); ctx.fillStyle = 'rgba(255,190,200,0.8)'; ctx.fill(); }
    else if (type === 'snow') { ell(ctx, 8, 8, 4.5, 4.5); fillWith(ctx, rad(ctx, 8, 8, 5, [[0, '#FFFFFF'], [1, 'rgba(210,230,250,0.8)']], 6.5, 6.5)); }
    else if (type === 'candy') { ctx.save(); ctx.translate(8, 8); ctx.rotate(0.6); rr(ctx, -6, -1.8, 12, 3.6, 1.8); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.fillStyle = '#F2484D'; ctx.fillRect(-3.5, -1.8, 2, 3.6); ctx.fillRect(1.5, -1.8, 2, 3.6); ctx.restore(); }
    else if (type === 'egg') { ell(ctx, 8, 8, 4, 5); fillWith(ctx, rad(ctx, 8, 8, 5, [[0, '#FFFFFF'], [1, '#F4DDBE']], 7, 6)); }
    else if (type === 'spark') { ell(ctx, 8, 8, 7, 7); fillWith(ctx, rad(ctx, 8, 8, 7, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']])); }
    return k.c;
  }
  function shadowCanvas() {
    var k = canvas(40, 14), ctx = k.ctx;
    ell(ctx, 20, 7, 18, 6); fillWith(ctx, rad(ctx, 20, 7, 18, [[0, 'rgba(30,20,50,0.38)'], [1, 'rgba(30,20,50,0)']]));
    return k.c;
  }
  function ringCanvas(color) {
    color = color || '#FFFFFF';
    var k = canvas(48, 20), ctx = k.ctx;
    ell(ctx, 24, 10, 20, 7.5); ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
    ell(ctx, 24, 10, 20, 7.5); ctx.lineWidth = 2.6; ctx.strokeStyle = color; ctx.stroke();
    ell(ctx, 24, 10, 20, 7.5); ctx.fillStyle = rgba(color, 0.28); ctx.fill();
    return k.c;
  }
  function arrowCanvas() {
    var k = canvas(18, 16), ctx = k.ctx;
    ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(16, 3); ctx.lineTo(9, 13); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    ctx.fillStyle = lin(ctx, 0, 3, 0, 13, [[0, '#FFE45C'], [1, '#FF9F1C']]); ctx.fill();
    return k.c;
  }
  function litCanvas(color) {
    color = color || '#FFFFFF';
    var k = canvas(T, T), ctx = k.ctx;
    rr(ctx, 3, 3, T - 6, T - 6, 7); fillWith(ctx, rad(ctx, 24, 24, 30, [[0, 'rgba(255,255,255,0.95)'], [0.45, rgba(color, 0.85)], [1, rgba(color, 0.45)]]));
    rr(ctx, 3, 3, T - 6, T - 6, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
    return k.c;
  }
  // ---------- 맵 썸네일 (실제 맵을 축소) ----------
  function mapPreview(mapId, width) {
    var maps = root.CJ_MAPS;
    var m = maps.parse(mapId);
    var full = document.createElement('canvas');
    full.width = m.W * T + 24; full.height = m.H * T + 24 + EXTRA;
    var ctx = full.getContext('2d');
    var th = MAP_THEME[mapId];
    ctx.fillStyle = th.frame; rr(ctx, 0, EXTRA - 12, full.width, full.height - EXTRA + 12, 18); ctx.fill();
    ctx.drawImage(floorCanvas(mapId, m.W, m.H), 12, EXTRA);
    var rnd = seeded(mapId.length * 13);
    var items = [];
    var movs = root.CJ_CONST.MOVABLES[mapId];
    var put = function (x, y, t) { items.push({ y: y + 1, draw: function () { var b = cachedBlock(t); ctx.drawImage(b, 12 + x * T - b.footX, EXTRA + (y + 1) * T - b.footY, b.logicalW, b.logicalH); } }); };
    m.candidates.forEach(function (c) {
      var safe = false;
      root.CJ_CONST.START_POSITIONS.forEach(function (s) { maps.safeCells(s[0], s[1], m.W, m.H).forEach(function (q) { if (q[0] === c[0] && q[1] === c[1]) safe = true; }); });
      if (safe || rnd() < 0.12) return;
      put(c[0], c[1], rnd() < 0.1 && m.propTypes ? m.blockTypes[m.propStart + Math.floor(rnd() * m.propTypes)] : m.blockTypes[Math.floor(rnd() * m.smallBlockTypes)]);
    });
    (m.propCells || []).forEach(function (c) { put(c[0], c[1], m.blockTypes[m.propStart + Math.floor(rnd() * m.propTypes)]); });
    (m.movCells || []).forEach(function (c) { put(c[0], c[1], movs[Math.floor(rnd() * movs.length)]); });
    (m.fixedMov || []).forEach(function (c) { put(c[0], c[1], c[2]); });
    var cset = {}; m.clusterCells.forEach(function (c) { cset[c[0] + ',' + c[1]] = c[2]; });
    m.clusterCells.forEach(function (c) {
      items.push({ y: c[1] + 1, draw: function () {
        var b;
        if (MA && MA.CLUSTERS[c[2]]) { var idx = 0; while (cset[(c[0] - idx - 1) + ',' + c[1]] === c[2]) idx++; b = clusterPieceCanvas(c[2], idx % MA.CLUSTERS[c[2]].len); }
        else b = clusterCanvas(c[2], 0, c[0] * 31 + c[1] * 17);
        ctx.drawImage(b, 12 + c[0] * T - b.footX, EXTRA + (c[1] + 1) * T - b.footY, b.logicalW, b.logicalH);
      } });
    });
    m.furniture.forEach(function (f, i) {
      items.push({ y: f.y + f.h, draw: function () { var fc = furnitureCanvas(f.type, f.w, f.vh || f.h, i); ctx.drawImage(fc, 12 + f.x * T - fc.footX, EXTRA + (f.y + f.h) * T - fc.footY, fc.logicalW, fc.logicalH); } });
    });
    items.sort(function (a, b) { return a.y - b.y; }).forEach(function (it) { it.draw(); });
    var out = document.createElement('canvas');
    var h = Math.round(width * full.height / full.width);
    out.width = width * 2; out.height = h * 2;
    var o = out.getContext('2d');
    o.imageSmoothingQuality = 'high';
    o.drawImage(full, 0, 0, out.width, out.height);
    return out;
  }

  // ---------- 로비 맵 콘셉트 일러스트 (2:1, 실제 맵 배치·구조물 위치를 보여 주지 않는 분위기 장면) ----------
  // 같은 시점·광원·질감: 벽 띠 + 바닥 + 기존 소품 에셋을 크게 배치 + 마시멜로 2~3명
  function modeIcon(seats, split) {
    var n = seats.length, gap = split != null ? 8 : 0, cw = 15, Wd = n * cw + gap + 2, Hh = 26;
    var k = canvas(Wd, Hh, 3), ctx = k.ctx, body = marshmallowBodyCanvas('idle', 3, 0), eyes = marshmallowEyesCanvas('normal', 3);
    seats.forEach(function (st, i) {
      var x = 1 + i * cw + (split != null && i >= split ? gap : 0), sc = 0.27;
      ell(ctx, x + cw / 2, 23.5, 6, 1.8); ctx.fillStyle = st.c; ctx.fill(); // 발밑 링
      ctx.globalAlpha = st.ai ? 0.55 : 1;
      ctx.drawImage(body, x + cw / 2 - CH_W * sc / 2, 24 - 60.8 * sc, CH_W * sc, CH_H * sc);
      ctx.drawImage(eyes, x + cw / 2 - CH_W * sc / 2, 24 - 60.8 * sc, CH_W * sc, CH_H * sc);
      ctx.globalAlpha = 1;
      if (st.ai) { rr(ctx, x + cw / 2 - 5, 0, 10, 6.5, 2); ctx.fillStyle = '#6E6480'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AI', x + cw / 2, 3.4); }
    });
    if (split != null) { ctx.fillStyle = '#B9A68D'; ctx.fillRect(1 + split * cw + gap / 2 - 0.5, 8, 1, 14); }
    return k.c;
  }
  var blockCache = {};
  function cachedBlock(t) { return blockCache[t] || (blockCache[t] = blockCanvas(t)); }

  // ---------- 맵 색감 보정 (선명하게): 채도·대비를 조금 올리고, 이미 진한 색보다 흐린 파스텔을 더 살림 ----------
  // 바닥은 넓어서 살짝만, 구조물·가구는 조금 더 → 구조물이 바닥 위로 또렷하게 떠 보이도록 균형
  var TONE_ON = (function () { try { return !/[?&]tone=0/.test(root.location.search); } catch (e) { return true; } })(); // 기본 켬 (?tone=0이면 원래 색으로 비교)
  // 눈이 편한 중간 세기 (원래보다 약 35% 진하게): 흐린 파스텔은 살리고 이미 진한 색은 덜 올려 형광처럼 튀지 않게
  // 바닥은 넓어서 살짝만, 구조물·가구는 조금 더 → 구조물이 바닥 위로 또렷하게
  var TONE = { floor: { sat: 1.1, vib: 0.2, con: 1.03, lum: 0 }, obj: { sat: 1.17, vib: 0.38, con: 1.05, lum: 0 }, frame: { sat: 1.12, vib: 0.24, con: 1.04, lum: 0 } };
  var toneCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function toneCanvas(src, kind) {
    if (!TONE_ON || !src || !src.getContext) return src;
    var hit = toneCache && toneCache.get(src); if (hit) return hit;
    var o = TONE[kind], w = src.width, h = src.height;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(src, 0, 0);
    var im = g.getImageData(0, 0, w, h), d = im.data;
    for (var i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      var r = d[i], gg = d[i + 1], b = d[i + 2];
      var L = 0.299 * r + 0.587 * gg + 0.114 * b, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), ch = (mx - mn) / 255;
      var k = o.sat * (1 + o.vib * (1 - ch)); // 흐린 색일수록 더 많이
      k = 1 + (k - 1) * (1 - ch * 0.85); // 이미 진한 색은 덜 올림 (형광처럼 튀지 않게)
      r = L + (r - L) * k; gg = L + (gg - L) * k; b = L + (b - L) * k;
      r = (r - 140) * o.con + 140 + o.lum * 255; gg = (gg - 140) * o.con + 140 + o.lum * 255; b = (b - 140) * o.con + 140 + o.lum * 255;
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = gg < 0 ? 0 : gg > 255 ? 255 : gg; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    g.putImageData(im, 0, 0);
    for (var key in src) if (Object.prototype.hasOwnProperty.call(src, key)) c[key] = src[key]; // footX·logicalW 등 그대로
    if (toneCache) toneCache.set(src, c);
    return c;
  }
  function toned(fn, kind) { return function () { return toneCanvas(fn.apply(null, arguments), kind); }; }
  // 입체 물건·밀기 물건 2.5D 두께 테두리 (기본 켬, ?plump=0이면 예전 그림): 어둡게 한 판을 아래로 겹쳐 옆면처럼 + 옅은 윤곽
  var DEPTH_OL = (function () { try { return !/[?&]plump=0/.test(root.location.search); } catch (e) { return true; } })();
  var olCache = {};
  function depthOutline(src) {
    var c = document.createElement('canvas'); c.width = src.width; c.height = src.height; var g = c.getContext('2d');
    // 윤곽용 실루엣 (반투명 갈색): 진한 부분만 (옅은 바닥 그림자는 제외)
    var s = document.createElement('canvas'); s.width = src.width; s.height = src.height; var sg = s.getContext('2d'); sg.drawImage(src, 0, 0);
    var id = sg.getImageData(0, 0, s.width, s.height), d = id.data;
    for (var i = 0; i < d.length; i += 4) { var on = d[i + 3] > 150; d[i] = 0x5A; d[i + 1] = 0x3E; d[i + 2] = 0x30; d[i + 3] = on ? 95 : 0; }
    sg.putImageData(id, 0, 0);
    // 두께 판: 물건을 어둡게 한 그림 (진한 부분만)
    var dk = document.createElement('canvas'); dk.width = src.width; dk.height = src.height; var dg = dk.getContext('2d');
    dg.filter = 'brightness(0.72) saturate(1.15)'; dg.drawImage(src, 0, 0); dg.filter = 'none';
    var did = dg.getImageData(0, 0, dk.width, dk.height), dd = did.data; for (var j = 3; j < dd.length; j += 4) dd[j] = dd[j] > 150 ? 255 : 0; dg.putImageData(did, 0, 0);
    var depth = 3.2 * R / 2, ring = function (oy) { for (var a = 0; a < 12; a++) { var an = a / 12 * Math.PI * 2; g.drawImage(s, Math.cos(an) * 1.4, Math.sin(an) * 1.4 + oy); } };
    ring(depth);                                             // 두께 아래쪽 윤곽
    for (var dy = depth; dy > 0; dy -= 0.8) g.drawImage(dk, 0, dy); // 두께(옆면)
    ring(0);                                                 // 윗면 윤곽
    g.drawImage(src, 0, 0);
    for (var key in src) if (Object.prototype.hasOwnProperty.call(src, key)) c[key] = src[key];
    return c;
  }
  // 상자(box_·눈 상자·선물 상자)는 그대로, 입체 물건·밀기 물건(of_·mt_·cf_·xm_)만 두께 테두리
  function blockOut(t) { var b = toneCanvas(cachedBlock(t), 'obj'); if (DEPTH_OL && (/^(of|mt|cf|xm)_/.test(t) || t === 'officechair' || t === 'drawer') && !/^xm_(snowbox|gift)/.test(t)) return olCache[t] || (olCache[t] = depthOutline(b)); return b; }

  root.CJ_ART = {
    R: R, T: T, MX: MX, MY: MY, MW: MW, MH: MH, CH_W: CH_W, CH_H: CH_H, EXTRA: EXTRA,
    FURN_H: FURN_H, BLOCK_H: BLOCK_H, MAP_THEME: MAP_THEME, BLOCK_TYPES: Object.keys(BLOCKS),
    marshmallowBodyCanvas: marshmallowBodyCanvas, headbandCanvas: headbandCanvas, setEyeRatio: setEyeRatio, marshmallowFlatCanvas: marshmallowFlatCanvas, marshmallowEyesCanvas: marshmallowEyesCanvas, marshmallowCanvas: marshmallowCanvas, dizzyStarCanvas: dizzyStarCanvas, MM_EXPRS: MM_EXPRS, MM_TOP: MM_TOP,
    rideCanvas: rideCanvas, ridePieceCanvas: ridePieceCanvas, RIDE_LIFT: RIDE_LIFT, umbrellaCanvas: umbrellaCanvas, gloveCanvas: gloveCanvas,
    splashBigCanvas: splashBigCanvas, jetCanvas: jetCanvas, sprayCanvas: sprayCanvas, glowCanvas: glowCanvas,
    snowballCanvas: snowballCanvas, sodaCanvas: sodaCanvas, heatCanvas2: heatCanvas2, iceCanvas: iceCanvas, cartRunCanvas: cartRunCanvas, steamCanvas: steamCanvas, coffeeCanvas: coffeeCanvas, warnCanvas: warnCanvas, decalCanvas: decalCanvas,
    balloonCanvas: balloonCanvas, flameCanvas: flameCanvas, bubbleCanvas: bubbleCanvas,
    itemCanvas: itemCanvas, furnitureCanvas: toned(furnitureCanvas, 'obj'), blockCanvas: blockOut, clusterCanvas: clusterCanvas, CLUSTER_KINDS: CLUSTER_KINDS,
    clusterPieceCanvas: toned(clusterPieceCanvas, 'obj'), NEW_CLUSTERS: MA ? MA.CLUSTERS : {}, MAPART: MA,
    floorCanvas: toned(floorCanvas, 'floor'), stageCanvas: stageCanvas, frameCanvas: toned(frameCanvas, 'frame'), FRAME_PAD: FRAME_PAD, toneCanvas: toneCanvas, TONE_ON: TONE_ON,
    fxCanvas: fxCanvas, shadowCanvas: shadowCanvas, ringCanvas: ringCanvas, arrowCanvas: arrowCanvas, litCanvas: litCanvas,
    mapPreview: toned(mapPreview, 'obj'), modeIcon: modeIcon
  };
})(typeof self !== 'undefined' ? self : this);
