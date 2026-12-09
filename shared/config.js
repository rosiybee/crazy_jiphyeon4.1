/*
 * 크레이지 집현동 - 공통 설정 파일
 * 능력치, 아이템 확률, 경기 시간, 기믹 주기 등 모든 밸런스 수치를 이곳에서 변경합니다.
 * 서버(Node.js)와 브라우저 양쪽에서 동일하게 사용됩니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CJ_CONFIG = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    // ---- 서버/네트워크 ----
    MAX_ROOMS: 40,             // 동시에 열 수 있는 방 수
    MAX_MEMBERS: 6,            // 참가자 + 관전자 + 재접속 예약 슬롯 합계 상한
    MAX_PARTICIPANTS: 6,       // 경기 참가 캐릭터 상한 (AI 포함)
    TICK_RATE: 30,             // 서버 시뮬레이션 초당 횟수
    SNAPSHOT_RATE: 20,         // 서버 상태 전송 초당 횟수
    RECONNECT_GRACE_MS: 30000, // 재접속 허용 시간
    INTERP_DELAY_MS: 100,      // 다른 캐릭터 위치 보간 지연

    // ---- 맵 ----
    // '.' 후보 칸 처리 비율: 빈칸으로 남김 / 밀 수 있는 물건 / 부서지는 입체 물건 / 나머지는 상자
    // 레이아웃의 고정 구조물·o·p 칸과 합치면 판의 약 70%가 구조물 (상자 약 70% · 입체 물건 약 15% · 밀기 약 15%)
    STRUCTURE: { empty: 0.12, movable: 0.03, prop: 0.08 },

    // ---- 기본 능력치 ----
    BALLOONS_START: 1,
    BALLOONS_MAX: 8,
    POWER_START: 1,
    POWER_MAX: 7,
    SPEED_START: 3.0,          // 칸/초
    SPEED_MAX: 5.0,
    SPEED_STEP: 0.5,

    // ---- 물풍선 ----
    FUSE_MS: 3000,
    FLAME_MS: 500,
    TRAP_MS: 6000,
    TRAP_SPEED_RATIO: 0.2,
    RESCUE_INVINCIBLE_MS: 1500,
    UMBRELLA_GRACE_MS: 1500,   // 우산 방어 후 물 공격 무적
    RIDE_HITBOX: 0.8,          // 탈것 탑승 시 충돌 범위 (초기값, 1칸 통로·밀집 충돌 테스트로 조정)
    HITBOX: 0.7,               // 캐릭터 실제 충돌 범위 (타일 단위)
    STOP_SYNC_MAX: 1.5,        // 멈춤 입력에 실린 '화면에서 멈춘 자리'를 받아들이는 최대 거리(칸, 직선 방향만 · 탈것 속도 + 큰 지연 대비)
    CONTACT_DIST: 0.6,         // 구출/탈락 접촉 판정 거리

    // ---- 경기 ----
    COUNTDOWN_MS: 3000,
    MATCH_MS: 180000,
    HURRY_MS: 30000,           // 종료 임박 안내 시점 (남은 시간)
    RESULT_MS: 5000,

    // ---- 아이템: 한 판의 신규 아이템 총량을 미리 정하고, 파괴 가능한 구조물에 무작위 배정 ----
    ITEM_POOL_6: {      // 종류별 수량 (기본 60 + 쿠폰 20 = 80 → 기본:쿠폰 = 75:25, 17x13 맵 기준)
      balloon: 16, water: 14, coffee: 11, needle: 5, umbrella: 4, glove: 6, ride: 4,
      coupon_throw: 5, coupon_piggy: 5, coupon_roast: 5, coupon_flat: 5
    },
    ITEM_TOTALS: { 2: 80, 3: 80, 4: 80, 5: 80, 6: 80 }, // 참가 인원(AI 포함)별 신규 아이템 총량 — 인원과 상관없이 80개 (부서지는 구조물의 약 38%에서 나옴)
    DROP_COUNT_WEIGHTS: [40, 50, 8, 2], // 구조물 하나에 들어가는 개수 0/1/2/3개 기준 확률(%) — 아이템 든 구조물 약 50%, 대부분 1개씩
    LATE_SPAWN_MS: 90000, // 종료 90초 전부터 구조물에 배정하지 못한 아이템(보통 0개)만 빈 바닥에 순차 생성
    ITEM_FIELD_MS: 45000,
    PICKUP_CENTER: 0.22, // 아이템 칸 중앙에서 이 거리(칸) 안으로 들어와야 획득
    ITEM_KICK_DIST: 2,   // 보유 한도가 찬 아이템을 바라보는 방향으로 차는 거리
    FULL_TOAST_MS: 2000, // '보유 한도가 꽉 찼어요!' 재표시 최소 간격
    START_GUARANTEE: ['balloon', 'balloon', 'water', 'water', 'coffee'], // 시작 위치마다 주변 구조물에 똑같이 넣는 아이템 (초반 성장용)
    SKILL_MIN_START_DIST: 5, // 스킬 쿠폰은 모든 시작 위치에서 5칸 이상 떨어진 안쪽 구조물에만 (안쪽으로 파고들수록 기술 습득)
    START_GUARANTEE_DIST: 3,
    GLOVE_MAX: 3,
    NEEDLE_MAX: 3,      // 압정 최대 보유
    COUPON_MAX: { coupon_throw: 3, coupon_piggy: 3, coupon_roast: 3, coupon_flat: 3 },
    COUPON_CD_MS: 1000,       // 쿠폰 공통 쿨타임
    COUPON_SAME_CD_MS: 3000,  // 같은 쿠폰 재사용 쿨타임
    DEATH_SCATTER_R: 7,       // 탈락 시 흩뿌리기: 탈락 위치 반경 7칸 안의 빈 칸에 무작위
    DEATH_SCATTER_LAND_MS: 1000, // 흩뿌린 아이템이 착지해 획득 가능해지기까지
    RIDE_SPEED: 5,      // 탈것 탑승 이동속도 (칸/초, 아메리카노와 무관한 고정값)
    MOVE_SUBSTEP: 0.2,  // 빠른 이동 시 한 번에 판정하는 최대 이동 거리(칸) — 벽·물풍선·아이템 건너뛰기 방지
    RIDE_BREAK_INV_MS: 1500,
    KICK_REACH: 0.9,    // 물풍선/구조물에 '닿았다'고 보는 진행축 거리
    ALIGN_TOL: 0.3,     // 진행 방향 정렬 허용 오차

    // ---- 마시멜로끼리 충돌 (말랑한 튕김) ----
    BUMP: {               // 마시멜로끼리는 부딪히지 않음. 아래 값은 기믹이 밀어낸 반동이 멈추는 방식에만 쓰임
      FRICTION: 9,         // 반동 감속 (클수록 빨리 멈춤, 1/초)
      STOP: 0.35           // 이 속도 아래면 반동 종료
    },

    // ---- 1 냅다 던지기 쿠폰 ----
    THROW: {
      RANGE: 3,            // 대상 탐색 범위 (칸)
      DIST: 5,             // 던지는 거리 (칸)
      GRAB_MS: 260,        // 붙잡아 들어 올리는 시간
      FLY_MS: 300,         // 공중 회전 약 0.3초
      BOUNCES: 3,          // 바닥 반동 횟수 (2~3)
      BOUNCE_MS: 220,      // 첫 반동 길이 (이후 반동은 점점 짧아짐, 착지·반동 합계 약 0.6초)
      ROLL_MS: 150,        // 마지막에 데굴데굴 구르는 시간
      WALL_LOSS: 0.5,      // 벽에 부딪혀 튕길 때 남은 이동 거리 배율
      STUN_MS: 2000,       // 착지 후 어지러움(스턴) 시간: 이동·물풍선 설치 불가
      PROTECT_MS: 2000     // 기절이 끝난 뒤 다시 던져지지 않는 보호 시간
    },

    // ---- 2 어부바 쿠폰 ----
    PIGGY: {
      RANGE: 3,            // 올라탈 대상 탐색 범위 (칸)
      MS: 10000,           // 머리 위에 얹혀 있는 시간
      DISMOUNT_INV_MS: 1500 // 아래 마시멜로가 물줄기에 맞아 내려올 때 위 마시멜로의 무적 시간
    },

    // ---- 3 노릇노릇 쿠폰 ----
    ROAST: {
      RANGE: 3,            // 토치질 대상 탐색 범위 (칸)
      MAX_LEVEL: 3,        // 탄 정도 단계 (맞을 때마다 +1, 경기 끝까지 색 유지)
      SLOW_MS: 5000,       // 맞은 뒤 이동속도 감소 시간 (추가로 맞으면 갱신)
      SLOW_BY_LEVEL: [0.85, 0.70, 0.55] // 굽기 단계별 이동속도 배율 (곱셈 중첩 없음)
    },

    // ---- 4 납작해지기 쿠폰 ----
    FLAT: {
      MS: 3000,            // 지속시간
      SPEED: 1.2           // 현재 정상 이동속도의 배율
    },

    // ---- 이동형 구조물 ----
    PUSH_DELAY_MS: 80,      // 접촉 후 첫 밀기까지 (스치기만 해도 밀리는 오작동 방지용 짧은 지연)
    PUSH_INTERVAL_MS: 250,  // 연속 밀기 간격
    PUSH_INTERVAL_RIDE_MS: 150, // 탈것 탑승 중 연속 밀기 간격

    // ---- 후반전 특수 기믹 (종료 90초 전부터) ----
    GIMMICK_START_MS: 90000,
    GIMMICK_RETRY_MS: 500,  // 유효 대상이 없을 때 재탐색 간격
    // 점진적 흔적(클라이언트 전용) 상한: 칸 단위 흔적 스프라이트 수 / 정적 레이어에 그려 넣는 횟수
  DECAL_MAX: 140,
  STATIC_DRAW_MAX: 600,

  // ---- 맵별 후반 기믹 (GIMMICK_START_MS = 종료 90초 전부터, 각 기믹 독립 작동) ----
  // every: 발동 간격 범위(ms, 범위 안에서 무작위) / windup: 장치가 흔들리는 예고 시간(경고선·문구 없음)
  // 범위 수치는 17x13 맵 기준 (2x2 장치는 장치 가장자리에서부터 잼)
  GIMMICK_MIN_GAP_MS: 3000,     // 같은 맵의 두 기믹 발동 시작 최소 간격
  GIMMICK_FIRST_MS: [2000, 5000], // 활성화 후 첫 발동까지 (범위 안 무작위)
  GIMMICKS: {
    // 같은 종류 장치 2대가 번갈아 발동 (동일 종류 동시 발동 없음)
    office: [
      { id: 'copier', device: 'copier', every: [12000, 16000], windup: 1000, radius: 6 },        // 복합기 오작동: 반경 6칸 물풍선 즉시 폭발
      { id: 'dispenser', device: 'dispenser', every: [16000, 20000], windup: 1000, radius: 4 }   // 정수기 폭발: 원형 반경 4칸 물 + 물풍선 폭발
    ],
    mart: [
      { id: 'fridge', device: 'fridge', every: [14000, 16000], windup: 1000, radius: 7, freezeMs: 2000, immuneMs: 0 }, // 냉장고 고장: 반경 7칸 빙결 2초
      { id: 'soda', device: 'soda', every: [12000, 16000], windup: 1000, range: 6 }              // 탄산음료 폭발: 십자 각 6칸
    ],
    cafe: [
      { id: 'mixer', device: 'mixer', every: [16000, 20000], windup: 1000, radius: 4, spinMs: 1000, dist: 4, stunMs: 2000 }, // 폭주 반죽기: 반경 4칸, 4칸 던짐
      { id: 'oven', device: 'oven', every: [10000, 14000], windup: 1000, range: 5, width: 2 }   // 오븐 과열: 전방 5칸 × 너비 2칸 (오븐 앞면 너비)
    ],
    xmas: [
      { id: 'snowball', every: [8000, 12000], windup: 0, notice: 1000, size: 3, cellsPerSec: 5, push: 5, stunMs: 2000, immuneMs: 1000 } // 거대 눈덩이: 너비 3칸, 초당 5칸
    ]
  },

    // ---- 경기 시작 연출 ----
    REVEAL_MS: 1600,           // 선정된 맵 표시 최소 시간
    LOAD_TIMEOUT_MS: 8000,     // 클라이언트 로딩 완료 대기 상한 (무한 대기 방지)

    // ---- 탈락자 휴게실 ----
    JAIL: { W: 10, H: 6, ENTER_MS: 900, THROW_DIST: 3 }, // 탈락 연출 후 휴게실로 이동 (오른쪽 패널에 맞춘 가로형 10x6), 좁은 공간에 맞춘 던지기 거리

    // ---- AI ----
    BOT_THINK_MS: 150,         // AI 경로 탐색 주기 (아래 BOT 난이도의 thinkMs가 우선)
    // AI 난이도 (보통 사람 수준): 반응이 늦고, 가끔 위험을 못 알아채거나 아슬아슬하게 지나가다 맞고, 부주의하게 물풍선을 놓음
    BOT: {
      thinkMs: 300, thinkJitterMs: 150, // 판단 주기
      reactMs: [250, 650],    // 물줄기 위험을 알아채기까지 걸리는 시간 (무작위)
      freeze: 0.08,           // 가끔 위험을 아예 못 알아채고 맞는 확률
      dodgeMarginMs: 300,     // 피할 때 물줄기 도착 전 여유 (작을수록 아슬아슬하게 지나감)
      riskyDodge: 0.2,        // 가끔 여유를 거의 두지 않고 지나가다 맞는 확률
      badPlace: 0.1,          // 피할 곳을 제대로 확인하지 않고 물풍선을 놓는 확률
      placeBlock: 0.45, placeEnemy: 0.4, // 상자 옆 / 상대가 물줄기 안에 있을 때 물풍선 놓을 확률
      chase: 0.4, chaseTrapped: 1.0,     // 상대·갇힌 상대에게 다가가는 정도
      itemRange: 5,           // 주우러 가는 아이템 거리(칸)
      skill: 0.4,             // 스킬 사용 확률 배율
    },
    // 사람이 모두 탈락하면: AI가 서두르고 부주의해져 자연스럽게 서로 탈락, 남은 시간도 최대 WRAPUP_MS로 줄임
    BOT_WRAPUP: { thinkMs: 200, reactMs: [700, 1300], riskyDodge: 0.6, badPlace: 0.5, placeBlock: 0.9, placeEnemy: 1, placeNear: 0.6, freeze: 0.5, seek: 0.6, chase: 3, chaseTrapped: 4, itemRange: 2 },
    WRAPUP_MS: 10000,      // 사람이 모두 탈락한 뒤 남은 시간 최대값
    WRAPUP_TRAP_MS: 1500,  // 그때 AI가 물방울에 갇히면 탈락까지 걸리는 시간
    MAX_BOTS: 5,
    DEFAULT_BOTS: 3,           // 1인 플레이 기본 AI 상대 수

    // ---- 빈도 제한 ----
    RATE: {
      input: { capacity: 40, perSec: 40 },
      action: { capacity: 12, perSec: 8 },
      chat: { capacity: 4, perSec: 1 },
      lobby: { capacity: 15, perSec: 6 }
    },
    CHAT_MAX: 100,
    BUBBLE_CHARS: 20,          // 머리 위 말풍선 최대 글자 수 (채팅창은 CHAT_MAX까지)
    BUBBLE_MS: 3000            // 말풍선 표시 시간
  };
});
