/*
 * 마시멜로 아케이드 - 맵 정의 (17 x 13 = 221칸, 크레이지아케이드 15x13에서 가로 2칸 넓힘)
 *
 * 레이아웃 기호
 *   @ : 시작 지점 (항상 빈칸)        _ : 시작 안전 공간 (항상 빈칸)        , : 통로 (구조물 없음)
 *   . : 무작위 구조물 후보 (상자 대부분 + 가끔 부서지는 입체 물건 / 이동형, 일부는 빈칸으로 남김)
 *   o : 부서지는 입체 물건 자리 (종류만 무작위)      p : 밀 수 있는 물건 자리 (종류만 무작위)
 *   대문자 : 고정·파괴 불가 (같은 글자가 사각형으로 모이면 한 덩어리: 2x2 장치, 3x3 가운데 조형물)
 *   소문자 : clusters 에 적힌 위치 고정·파괴 가능 구조물 (책상·화이트보드·매대·카페 테이블, 칸마다 부서짐)
 *   fixedMovables 에 적힌 소문자 : 위치가 정해진 밀 수 있는 물건 (카페 의자)
 * 고정 배치는 180도 회전 대칭 (시작 위치 공평성). 상자·입체 물건 종류는 경기마다 무작위.
 * 시작 위치 6곳: 네 모서리 + 위·아래 가운데 (constants.START_POSITIONS)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CJ_MAPS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var MAPS = {
    office: {
      id: 'office',
      layout: [
        '@__...__@__...__@',
        '_.CC..p._.p..JJ._',
        '_.CC.,dd_..,.JJ..',
        '.,...ww...o....,.',
        '.dd..p.o.o.p..dd.',
        'PP.p...MMM...p.,.',
        'PP,p..oMMMo..p,PP',
        '.,.p...MMM...p.PP',
        '.dd..p.o.o.p..dd.',
        '.,....o...ww...,.',
        '..JJ.,.._dd,.CC._',
        '_.JJ..p._.p..CC._',
        '@__...__@__...__@'
      ],
      legend: { C: 'of_copier', J: 'of_dispenser', P: 'of_bigplant', M: 'of_meeting' }, // 복합기·정수기(기믹, 2x2) / 큰 화분(2x2) / 회의 테이블(3x3)
      devices: { C: 'copier', J: 'dispenser' },
      clusters: { d: 'of_desk', w: 'of_whiteboard' }, // 2칸 책상 / 2칸 화이트보드 (칸마다 부서짐)
      blocks: ['box_white', 'box_kraft', 'box_blue', 'box_yellow'], // 그림 없는 2.5D 상자
      props: ['of_monitor', 'of_jug', 'of_plant', 'of_binder', 'of_mug', 'of_calendar', 'of_trash', 'of_lamp'] // 부서지는 입체 물건
    },
    mart: {
      id: 'mart',
      layout: [
        '@__...__@__...__@',
        '_.RR..p._.p..OO._',
        '_.RR.,.._..,.OO..',
        '.,....o...o....,.',
        '.sss.p.o.o.p.sss.',
        'KK.p...III...p.,.',
        'KK,p..oIIIo..p,KK',
        '.,.p...III...p.KK',
        '.sss.p.o.o.p.sss.',
        '.,....o...o....,.',
        '..OO.,.._..,.RR._',
        '_.OO..p._.p..RR._',
        '@__...__@__...__@'
      ],
      legend: { R: 'mt_fridge', O: 'mt_soda', K: 'mt_checkout', I: 'mt_island' }, // 냉장고·탄산음료 기계(기믹, 2x2) / 계산대(2x2) / 과일 섬 매대(3x3)
      devices: { R: 'fridge', O: 'soda' },
      clusters: { s: 'mt_stand' }, // 3칸 매대 (칸마다 과일 한 종류)
      blocks: ['box_yellow2', 'box_kraft2', 'box_green', 'box_cream'],
      props: ['mt_melon', 'mt_cans', 'mt_carton', 'mt_bread', 'mt_banana', 'mt_pineapple', 'mt_chips']
    },
    cafe: {
      id: 'cafe',
      layout: [
        '@__...__@__...__@',
        '_.XX..p._.p..QQ._',
        '_.XX.,.._..,.QQ..',
        '.,...hth..o....,.',
        '...p..o...o..p...',
        'VV.p...GGG...p.,.',
        'VV,p..oGGGo..p,VV',
        '.,.p...GGG...p.VV',
        '...p..o...o..p...',
        '.,....o..hth...,.',
        '..QQ.,.._..,.XX._',
        '_.QQ..p._.p..XX._',
        '@__...__@__...__@'
      ],
      legend: { X: 'cf_mixer', V: 'cf_oven', Q: 'cf_coffee', G: 'cf_bigcup' }, // 반죽기·오븐(기믹, 2x2) / 커피머신(2x2) / 큰 커피잔(3x3)
      devices: { X: 'mixer', V: 'oven' },
      clusters: { t: 'cf_table' }, // 카페 테이블 (부서짐)
      fixedMovables: { h: 'cf_chair' }, // 테이블 옆 카페 의자 (밀기)
      blocks: ['box_pink', 'box_wood', 'box_lilac', 'box_brown'],
      props: ['cf_cake', 'cf_latte', 'cf_cream', 'cf_cupcake', 'cf_macaron', 'cf_croissant', 'cf_teapot', 'cf_donut']
    },
    xmas: {
      id: 'xmas',
      layout: [
        '@__...__@__...__@',
        '_.N..p.._..p..N._',
        '_....,.._..,.....',
        '.,....o...o....,.',
        '...p..o...o..p...',
        'FF.p...TTT...p.,.',
        'FF,p..oTTTo..p,FF',
        '.,.p...TTT...p.FF',
        '...p..o...o..p...',
        '.,....o...o....,.',
        '.....,.._..,...._',
        '_.N..p.._..p..N._',
        '@__...__@__...__@'
      ],
      legend: { F: 'xm_fireplace', T: 'xm_tree', N: 'xm_reindeer' }, // 벽난로(2x2) / 큰 트리(3x3) / 루돌프
      devices: {},
      clusters: {},
      blocks: ['xm_snowbox', 'xm_gift_red', 'xm_gift_green', 'xm_gift_blue'],
      blockWeights: [6, 1.4, 1.3, 1.3], // 하얀 눈 상자 약 60%
      props: ['xm_house', 'xm_ornament', 'xm_bell', 'xm_candle', 'xm_ginger', 'xm_cocoa', 'xm_wreath', 'xm_globe']
    },
    // 탈락자 휴게실: 탈락한 사람만 들어가는 10x6 빈 공간 (코드 이름 jail). 소파·러그 등은 장식이라 충돌 없음
    jail: {
      id: 'jail',
      layout: ['__________', '__________', '__________', '__________', '__________', '__________'],
      legend: {}, devices: {}, clusters: {}, blocks: ['box_white'], props: []
    }
  };

  // 레이아웃을 해석하여 고정 구조물 격자와 가구 목록을 만든다.
  function parse(mapId) {
    var def = MAPS[mapId];
    var H = def.layout.length, W = def.layout[0].length;
    var walls = [], candidates = [], propCells = [], movCells = [], fixedMov = [], seen = [], furniture = [], clusterCells = [];
    var fixedCells = 0, y, x, y0;
    var fm = def.fixedMovables || {};
    for (y = 0; y < H; y++) {
      walls.push([]); seen.push([]);
      for (x = 0; x < W; x++) {
        var ch = def.layout[y][x];
        var wall = /[A-Z]/.test(ch);
        walls[y].push(wall);
        if (wall) fixedCells++; // 기믹 장치도 고정·파괴 불가 구조물
        seen[y].push(false);
        if (ch === '.') candidates.push([x, y, 1]);
        else if (ch === 'o') propCells.push([x, y]);
        else if (ch === 'p') movCells.push([x, y]);
        else if (fm[ch]) fixedMov.push([x, y, fm[ch]]);
        else if (/[a-z]/.test(ch)) clusterCells.push([x, y, def.clusters[ch]]);
      }
    }
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        var c = def.layout[y][x];
        if (!/[A-Z]/.test(c) || seen[y][x]) continue;
        var w = 1, h = 1;
        while (x + w < W && def.layout[y][x + w] === c && !seen[y][x + w]) w++;
        var ok = true;
        while (ok && y + h < H) {
          for (var k = 0; k < w; k++) if (def.layout[y + h][x + k] !== c || seen[y + h][x + k]) { ok = false; break; }
          if (ok) h++;
        }
        for (var yy = y; yy < y + h; yy++) for (var xx = x; xx < x + w; xx++) seen[yy][xx] = true;
        // 2x2·3x3 고정 구조물: 그림은 2·3줄 높이 그대로지만 맨 윗줄은 충돌 없음 (뒤로 지나갈 수 있는 상자 후보 칸)
        // → 2x2는 아랫줄 2칸, 3x3은 아래 2줄 6칸만 막힘. (y·h = 실제로 차지하는 칸, vh = 그림 높이 칸 수, 그림의 아래 끝은 같음)
        var vh = h;
        if (w >= 2 && h >= 2) {
          for (var bx = x; bx < x + w; bx++) { walls[y][bx] = false; fixedCells--; candidates.push([bx, y, 1]); }
          y0 = y; y = y + 1; h = h - 1;
        }
        furniture.push({ type: def.legend[c], x: x, y: y, w: w, h: h, vh: vh, device: (def.devices && def.devices[c]) || null });
        if (vh !== h) y = y0;
      }
    }
    var clusterKinds = [];
    for (var ck in def.clusters) if (clusterKinds.indexOf(def.clusters[ck]) < 0) clusterKinds.push(def.clusters[ck]);
    // blockTypes: 상자 종류 → 입체 물건 종류 → 위치 고정 구조물 종류 순 (blocks[y][x]는 이 목록의 번호)
    var props = def.props || [];
    var blockTypes = def.blocks.concat(props, clusterKinds);
    return { id: mapId, W: W, H: H, walls: walls, candidates: candidates, propCells: propCells, movCells: movCells, fixedMov: fixedMov,
      furniture: furniture, fixedCells: fixedCells, clusterCells: clusterCells,
      smallBlockTypes: def.blocks.length, boxWeights: def.blockWeights || null, propStart: def.blocks.length, propTypes: props.length,
      blockTypes: blockTypes, clusterKinds: clusterKinds, gimmick: mapId };
  }

  // 시작 지점별 안전 공간: 시작칸 + 가로/세로로 2칸씩
  function safeCells(sx, sy, W, H) {
    var cells = [[sx, sy]];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      for (var i = 1; i <= 2; i++) {
        var x = sx + d[0] * i, y = sy + d[1] * i;
        if (x >= 0 && y >= 0 && x < W && y < H) cells.push([x, y]);
      }
    });
    return cells;
  }

  return { MAPS: MAPS, parse: parse, safeCells: safeCells };
});
