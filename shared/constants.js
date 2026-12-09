/*
 * 마시멜로 아케이드 (크레이지 집현동) - 공통 상수 (맵, 게임 모드, 아이템 정의)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CJ_CONST = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // 캐릭터: 모든 플레이어가 같은 마시멜로를 사용한다 (캐릭터 선택 없음, 닉네임으로만 구분)

  var MODES = {
    solo:     { id: 'solo', teams: 0, min: 2, max: 6 },
    team22:   { id: 'team22', teams: 2, perTeam: 2, exact: 4 },
    team33:   { id: 'team33', teams: 2, perTeam: 3, exact: 6 }
  };

  // 인원별 가능한 게임 모드: 팀전은 정원보다 사람이 적으면 빈자리를 AI가 채운다
  //  (개인전 AI 상대는 접속자가 1명일 때만)
  function modesForCount(n) {
    var out = ['solo'];
    ['team22', 'team33'].forEach(function (id) { if (n >= 1 && n <= MODES[id].exact) out.push(id); });
    return out;
  }

  var TEAM_IDS = ['A', 'B', 'C'];
  var TEAM_COLORS = { A: '#FF6B6B', B: '#4DA3FF', C: '#5BD16E' };
  // 개인 식별 색 6종 (빨강·파랑·초록·노랑·보라·분홍): 슬롯 상단 띠·발밑 링(개인전)·채팅 닉네임. TEXT는 글자용 진한 색
  var PLAYER_COLORS = ['#E5534B', '#3D86DB', '#3FA66A', '#E3B21F', '#8F63D2', '#E0609A'];
  var PLAYER_TEXT = ['#B9372F', '#2A67B0', '#2B7E4E', '#9A720A', '#6E44B0', '#B83F75'];

  var START_POSITIONS = [ // 17 x 13: 네 모서리 + 위·아래 가운데
    [0, 0], [16, 12], [16, 0], [0, 12], [8, 0], [8, 12]
  ];

  var ITEMS = {
    balloon:  { kind: 'upgrade' },  // 즉시 적용
    water:    { kind: 'upgrade' },
    coffee:   { kind: 'upgrade' },
    needle:   { kind: 'held' },     // 감금 중 Shift
    umbrella: { kind: 'auto' },     // 물줄기 1회 자동 방어 (기존 안전모)
    glove:    { kind: 'passive' },  // 물풍선 쪽으로 이동하면 자동으로 밀어냄 (기존 실내화), 경기 끝까지 유지
    ride:     { kind: 'ride' },     // 맵별 전용 탈것, 획득 즉시 자동 탑승
    coupon_throw: { kind: 'coupon', slot: 1 }, // 1: 냅다 던지기
    coupon_piggy: { kind: 'coupon', slot: 2 }, // 2: 어부바
    coupon_roast: { kind: 'coupon', slot: 3 }, // 3: 노릇노릇
    coupon_flat:  { kind: 'coupon', slot: 4 }  // 4: 납작해지기
  };

  // 맵별 전용 탈것 (능력치 동일, 외형만 다름)
  var RIDES = { office: 'chair', mart: 'cart', cafe: 'cup', xmas: 'sled' };
  // 이동형 구조물: 모두 밀 수 있고 물풍선으로 파괴 가능 (배정된 아이템을 품고 함께 이동)
  var MOVABLES = { // 맵별 밀 수 있는 물건 (밀기·파괴 가능)
    office: ['officechair', 'drawer'],      // 사무용 의자 / 바퀴 서랍장
    mart:   ['mt_rice', 'mt_basket'],       // 쌀 포대 / 장바구니
    cafe:   ['cf_flour', 'cf_milkcan'],     // 밀가루 포대 / 우유 통 (카페 의자는 레이아웃 고정 위치)
    xmas:   ['xm_snowman', 'xm_sack']       // 눈사람 / 선물 자루
  };
  var EXTRA_MOVABLES = ['cf_chair'];
  var MOVABLE_TYPES = [];
  Object.keys(MOVABLES).forEach(function (m) { MOVABLES[m].forEach(function (t) { if (MOVABLE_TYPES.indexOf(t) < 0) MOVABLE_TYPES.push(t); }); });
  EXTRA_MOVABLES.forEach(function (t) { if (MOVABLE_TYPES.indexOf(t) < 0) MOVABLE_TYPES.push(t); });

  var DIRS = {
    0: [0, 0],
    1: [0, -1], // up
    2: [0, 1],  // down
    3: [-1, 0], // left
    4: [1, 0]   // right
  };

  // 쿠폰 기술 슬롯: 숫자 1~4 위치 고정. 해당 쿠폰을 가지고 있을 때만 그 기술을 쓸 수 있다 (null = 아직 기술 없음)
  var COUPON_SLOTS = ['coupon_throw', 'coupon_piggy', 'coupon_roast', 'coupon_flat'];

  var BOT_NAMES = ['AI 1', 'AI 2', 'AI 3', 'AI 4', 'AI 5'];

  return {
    MODES: MODES,
    modesForCount: modesForCount,
    TEAM_IDS: TEAM_IDS,
    TEAM_COLORS: TEAM_COLORS, PLAYER_COLORS: PLAYER_COLORS, PLAYER_TEXT: PLAYER_TEXT,
    START_POSITIONS: START_POSITIONS,
    ITEMS: ITEMS,
    COUPON_SLOTS: COUPON_SLOTS,
    RIDES: RIDES,
    MOVABLES: MOVABLES,
    MOVABLE_TYPES: MOVABLE_TYPES,
    DIRS: DIRS,
    BOT_NAMES: BOT_NAMES,
    MAP_IDS: ['office', 'mart', 'cafe', 'xmas'],
    VOTE_IDS: ['office', 'mart', 'cafe', 'xmas', 'random']
  };
});
