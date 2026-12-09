/*
 * 크레이지 집현동 - 클라이언트 앱 (화면 전환, 접속/재접속, 대기실, HUD, 입력, 설정)
 */
(function () {
  'use strict';
  var MSG = window.CJ_MSG, CONST = window.CJ_CONST, CFG = window.CJ_CONFIG, ART = window.CJ_ART, AU = window.CJ_AUDIO, GAME = window.CJ_GAME;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var state = {
    screen: 'entry', myId: null, lobby: null, game: null, snap: null, result: null,
    spectating: false, gfx: 'normal', resultLeft: 0, connected: false
  };
  var TOKEN_KEY = 'cj_token';

  // ---------------- 스테이지 축소 (종횡비 유지) ----------------
  // 대기실은 1280×720, 게임 화면은 1280×800 비율 고정으로 화면에 맞춰 확대·축소
  function fit() {
    var W = window.innerWidth, H = window.innerHeight, st = $('#stage');
    var s, sw = 1280, sh = 800;
    if (state && state.screen === 'lobby') { s = Math.min(W / 1280, H / 720); sh = 720; } // 대기실: 1280×720 좌표 그대로 비율 유지 (남는 곳은 같은 배경)
    else s = Math.min(W / 1280, H / 800);
    st.style.width = sw + 'px'; st.style.height = sh + 'px';
    st.style.transform = 'scale(' + s + ')';
    st.style.left = Math.round((W - sw * s) / 2) + 'px';
    st.style.top = Math.round((H - sh * s) / 2) + 'px';
  }
  window.addEventListener('resize', fit);

  // ---------------- 공통 문구 ----------------
  $$('[data-msg]').forEach(function (e) { var v = MSG[e.getAttribute('data-msg')]; if (typeof v === 'string') e.textContent = v; });
  $('#nick-input').placeholder = MSG.nicknamePlaceholder;
  $$('[data-chat-input]').forEach(function (i) { i.placeholder = i.id === 'lobby-chat-input' ? MSG.lobbyChatPlaceholder : MSG.chatPlaceholder; });

  // 최초 접속 화면과 대기실에 동일한 SVG 로고
  window.CJ_LOGO.mount($('#logo-small'));
  window.CJ_LOGO.mount($('#lobby-logo'));
  if (document.fonts && document.fonts.load) document.fonts.load('20px Jua', '마시멜로 아케이드 크레이지 집현동'); // 게임 화면 라벨이 그려지기 전에 글꼴을 미리 받음

  // 모든 플레이어 공통 마시멜로 (표정만 다름)
  var mmCache = {};
  function mmCanvas(expr) {
    var k = expr || 'normal';
    if (!mmCache[k]) mmCache[k] = ART.marshmallowCanvas(k, 'idle');
    var src = mmCache[k], c = document.createElement('canvas');
    c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }
  var itemCanvasCache = {};
  function itemCanvas(t) {
    var src = itemCanvasCache[t] || (itemCanvasCache[t] = ART.itemCanvas(t));
    var c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c;
  }

  // 전체화면 (게임 화면 우측 상단 버튼)
  $('#fs-btn').onclick = function () {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { /* 지원하지 않는 브라우저 */ }
  };
  document.addEventListener('fullscreenchange', function () { fit(); });

  // 최초 화면 마시멜로 + 조작 안내
  $('#entry-help-btn').onclick = function () { $('#entry-help').classList.toggle('hidden'); };
  MSG.controls.forEach(function (c) {
    var d = el('div'); d.appendChild(el('kbd', null, c[0])); d.appendChild(el('span', null, c[1])); $('#help-grid').appendChild(d);
    var k = el('kbd', null, c[0]); $('#hud-keys').appendChild(k); $('#hud-keys').appendChild(el('span', null, c[1])); // 설정 창에 조작 안내
  });

  // ---------------- 토스트 / 안내 ----------------
  var toastLast = {};
  function toast(key, params) {
    var text = MSG[key] ? MSG.format(MSG[key], params) : key;
    var now = Date.now();
    if (toastLast[text] && now - toastLast[text] < 1500) return; // 도배 방지
    toastLast[text] = now;
    var box = $('#toasts');
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var t = el('div', 'toast', text);
    box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, key === 'holdFull' ? 1000 : 2200);
  }
  var annTimer = null;
  // 큰 글자(카운트다운·START)만 맵 위에 잠깐 표시하고, 상태 안내 문구는 우측 채팅 패널의 시스템 메시지로 보낸다 (맵을 가리지 않음)
  function announce(big, mid, kind, midKind) {
    var a = $('#announce');
    void mid; void midKind; // 게임 중 상태 설명 문구는 표시하지 않음 (고정 채팅창 삭제)
    if (!big) return;
    a.innerHTML = '';
    a.appendChild(el('div', 'big', big));
    clearTimeout(annTimer);
    annTimer = setTimeout(function () { a.innerHTML = ''; }, 900);
  }

  var topTimer = null, lastTop = { t: '', at: 0 };
  // 기믹 안내: 실제 발생 약 1초 전 상단 중앙에 작은 문장만 2초 (상자·위치·방향 안내 없음). 겹치면 새 문구로 교체
  function announceTop(text) {
    var now = Date.now();
    if (lastTop.t === text && now - lastTop.at < 1500) return;
    lastTop = { t: text, at: now };
    var box = $('#announce-top'); box.textContent = text; box.classList.add('on');
    clearTimeout(topTimer); topTimer = setTimeout(function () { box.classList.remove('on'); }, 2000);
  }

  // ---------------- 화면 전환 ----------------
  function show(screen) {
    state.screen = screen;
    ['entry', 'lobby', 'game'].forEach(function (s) { $('#screen-' + s).classList.toggle('hidden', s !== screen); });
    $('#stage-wrap').classList.toggle('on-entry', screen === 'entry'); // 타이틀 화면은 창 여백까지 배경 이미지로 채움
    $('#stage-wrap').classList.toggle('on-lobby', screen === 'lobby');
    if (screen !== 'lobby') closeGuide();
    if (screen === 'game') GAME.wake(); else GAME.sleep();
    if (screen === 'entry') { AU.playBgm('lobby'); setTimeout(function () { $('#nick-input').focus(); }, 50); }
    if (screen === 'lobby') { AU.playBgm('lobby'); AU.setHurry(false); setTimeout(focusLobbyChat, 60); }
    fit();
  }

  // ---------------- 오디오 / 그래픽 설정 ----------------
  function refreshAudioUI() {
    var s = AU.settings;
    $('#entry-bgm').textContent = '♪ ' + MSG.bgm; $('#entry-bgm').classList.toggle('off', s.bgmMute);
    $('#entry-sfx').textContent = '♬ ' + MSG.sfx; $('#entry-sfx').classList.toggle('off', s.sfxMute);
    $('#set-bgm').value = Math.round(s.bgm * 100); $('#set-sfx').value = Math.round(s.sfx * 100);
    $('#set-bgm-mute').checked = s.bgmMute; $('#set-sfx-mute').checked = s.sfxMute;
    $$('[data-gfx]').forEach(function (b) { b.classList.toggle('sel', b.getAttribute('data-gfx') === state.gfx); });
  }
  $('#entry-bgm').onclick = function () { AU.unlock(); AU.set('bgmMute', !AU.settings.bgmMute); refreshAudioUI(); };
  $('#entry-sfx').onclick = function () { AU.unlock(); AU.set('sfxMute', !AU.settings.sfxMute); refreshAudioUI(); AU.sfx('click'); };
  $('#set-bgm').oninput = function () { AU.set('bgm', this.value / 100); };
  $('#set-sfx').oninput = function () { AU.set('sfx', this.value / 100); };
  $('#set-bgm-mute').onchange = function () { AU.set('bgmMute', this.checked); };
  $('#set-sfx-mute').onchange = function () { AU.set('sfxMute', this.checked); };
  $$('[data-gfx]').forEach(function (b) {
    b.onclick = function () { state.gfx = b.getAttribute('data-gfx'); GAME.setGfx(state.gfx); try { localStorage.setItem('cj_gfx', state.gfx); } catch (e) { /* 무시 */ } refreshAudioUI(); };
  });
  try { state.gfx = localStorage.getItem('cj_gfx') || 'normal'; } catch (e) { /* 무시 */ }
  GAME.setGfx(state.gfx);

  function toggleSettings(open) {
    var m = $('#settings');
    if (open == null) open = m.classList.contains('hidden');
    m.classList.toggle('hidden', !open);
    refreshAudioUI();
  }
  document.addEventListener('click', function (e) {
    AU.unlock(); // 브라우저 자동재생 제한: 최초 클릭 후 활성화
    var t = e.target.closest('[data-action]');
    if (!t) { if (e.target.closest('button')) AU.sfx('click'); return; }
    AU.sfx('click');
    var a = t.getAttribute('data-action');
    if (a === 'settings') toggleSettings(true);
    if (a === 'close-settings') toggleSettings(false);
    if (a === 'leave') { $('#confirm-leave').classList.add('hidden'); leave(); }
    if (a === 'leave-ask') $('#confirm-leave').classList.remove('hidden');
    if (a === 'leave-no') { $('#confirm-leave').classList.add('hidden'); focusLobbyChat(); }
    if (a === 'abort') $('#confirm-abort').classList.remove('hidden');
    if (a === 'abort-no') $('#confirm-abort').classList.add('hidden');
    if (a === 'abort-yes') { $('#confirm-abort').classList.add('hidden'); socket.emit('game:abort'); }
  });

  // ---------------- 소켓 ----------------
  var socket = io({ transports: ['websocket', 'polling'], reconnectionDelay: 800, reconnectionDelayMax: 4000, timeout: 10000 });
  var everConnected = false, slowTimer = null;
  function connectOverlay(text, retry) {
    $('#connect').classList.toggle('hidden', !text);
    $('#connect-text').textContent = text || '';
    $('#connect-retry').classList.toggle('hidden', !retry);
  }
  function startConnecting() {
    connectOverlay(everConnected ? MSG.reconnecting : MSG.connecting, false);
    clearTimeout(slowTimer);
    // 무료 서버 절전 해제 대기 등 연결 지연 안내
    slowTimer = setTimeout(function () { if (!socket.connected) connectOverlay(MSG.connectSlow, true); }, 6000);
  }
  $('#connect-retry').onclick = function () { startConnecting(); socket.connect(); };
  startConnecting();

  // ?debug=1: 화면 왼쪽 아래에 진단 숫자 (초당 화면 수 · 느린 프레임 · 렌더러 · 왕복 시간 · 상태 도착 간격)
  if (/[?&]debug=1/.test(location.search)) (function () {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:9999;background:rgba(20,15,30,.78);color:#fff;font:12px/1.45 monospace;padding:6px 9px;border-radius:8px;pointer-events:none;white-space:pre';
    document.body.appendChild(box);
    var fr = [], last = performance.now();
    (function tick() { var n = performance.now(); fr.push(n - last); last = n; if (fr.length > 240) fr.shift(); requestAnimationFrame(tick); })();
    setInterval(function () {
      var d = GAME.debugInfo ? GAME.debugInfo() : {}, s2 = fr.slice().sort(function (a, b) { return a - b; });
      var avg = fr.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, fr.length);
      box.textContent = 'FPS ' + (1000 / avg).toFixed(0) + '  느린프레임(95%) ' + (s2[Math.floor(s2.length * 0.95)] || 0).toFixed(0) + 'ms  최대 ' + (s2[s2.length - 1] || 0).toFixed(0) + 'ms\n' +
        '렌더러 ' + d.renderer + '  그래픽 ' + state.gfx + '  객체 ' + d.objs + '\n' +
        '왕복 ' + Math.round(state.rtt || 0) + 'ms (최근 ' + Math.round(state.rttLast || 0) + ')  상태 간격 최대 ' + d.gap + 'ms  늦게 온 정도(90%) ' + d.late + 'ms  따라가기 지연 ' + d.delay + 'ms';
    }, 500);
  })();

  // 결과 이미지 미리 불러오기 (경기 끝나고 늦게 뜨지 않게)
  var RESULT_ART = { win: 'assets/result_win.webp', lose: 'assets/result_lose.webp', draw: 'assets/result_draw.webp' };
  [RESULT_ART.win, RESULT_ART.lose, RESULT_ART.draw].forEach(function (u) { var im = new Image(); im.src = u; });

  // 왕복 시간 측정: 2초마다 (내 캐릭터 위치 보정에 사용)
  state.rtt = 0;
  setInterval(function () {
    if (!socket.connected) return;
    var t0 = performance.now();
    socket.emit('rtt', function () { var v = performance.now() - t0; state.rtt = state.rtt ? state.rtt * 0.7 + v * 0.3 : v; state.rttLast = v; });
  }, 2000);
  socket.on('connect', function () {
    clearTimeout(slowTimer);
    state.connected = true;
    var token = sessionStorage.getItem(TOKEN_KEY);
    if (token) {
      socket.emit('resume', { token: token }, function (r) {
        connectOverlay(null);
        if (r && r.ok) { state.myId = r.id; if (r.room) setInvite(r.room); if (state.screen === 'entry') show('lobby'); refreshLobby(); }
        else {
          sessionStorage.removeItem(TOKEN_KEY);
          state.myId = null; state.game = null; GAME.clear();
          show('entry');
          if (everConnected || token) $('#entry-error').textContent = MSG.reconnectFail;
        }
        everConnected = true;
      });
    } else {
      connectOverlay(null);
      everConnected = true;
      if (state.screen !== 'entry') show('entry');
    }
  });
  socket.on('disconnect', function (reason) {
    state.connected = false;
    if (reason === 'io client disconnect') return;
    toast('disconnected');
    startConnecting();
  });
  socket.io.on('reconnect_failed', function () { connectOverlay(MSG.disconnected, true); });

  $('#entry-form').onsubmit = function (e) {
    e.preventDefault();
    AU.unlock();
    var nick = $('#nick-input').value.trim();
    if (!/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]{2,10}$/.test(nick)) { $('#entry-error').textContent = MSG.badNick; return; }
    if (!socket.connected) { startConnecting(); return; }
    var req = inviteCode ? { nickname: nick, room: inviteCode } : { nickname: nick, create: true };
    socket.emit('join', req, function (r) {
      if (!r || !r.ok) {
        $('#entry-error').textContent = MSG[r && r.error] || MSG.disconnected;
        if (r && r.error === 'noRoom') setInvite(null); // 없는 방 → 다음 입장은 새 방 만들기
        return;
      }
      if (r.room) setInvite(r.room);
      $('#entry-error').textContent = '';
      state.myId = r.id;
      sessionStorage.setItem(TOKEN_KEY, r.token);
      if (state.screen === 'entry') show('lobby');
      refreshLobby();
    });
  };

  // 초대 코드: 주소의 ?room=코드 (입장 후에는 주소에 현재 방 코드를 남겨 새로고침·공유가 쉽도록)
  var inviteCode = null;
  function setInvite(code) {
    inviteCode = code && /^[A-Z0-9]{5}$/.test(code) ? code : null;
    try { var u = new URL(location.href); if (inviteCode) u.searchParams.set('room', inviteCode); else u.searchParams.delete('room'); history.replaceState(null, '', u.toString()); } catch (e) { /* 무시 */ }
    var er = $('#entry-room');
    if (er) { er.textContent = inviteCode ? MSG.format(MSG.inviteRoom, { code: inviteCode }) : ''; er.classList.toggle('hidden', !inviteCode); }
    var btn = document.querySelector('.title-start span[data-msg]');
    if (btn) btn.textContent = inviteCode ? MSG.enterRoom : MSG.enter;
    var rp = $('#room-pill');
    if (rp) rp.title = inviteCode ? MSG.format(MSG.roomCode, { code: inviteCode }) : '';
    var rc = $('#room-code-v'); if (rc) rc.textContent = inviteCode || '-----';
  }
  try { setInvite((new URL(location.href).searchParams.get('room') || '').trim().toUpperCase()); } catch (e) { /* 무시 */ }
  $('#room-code').onclick = function () { // 방 코드만 복사
    if (!inviteCode) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inviteCode).then(function () { toast('roomCodeCopied'); }, function () {});
  };
  $('#room-pill').onclick = function () {
    if (!inviteCode) return;
    var u = new URL(location.href); u.search = '?room=' + inviteCode; u.hash = '';
    var done = function () { toast('inviteCopied'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u.toString()).then(done, function () { window.prompt(MSG.format(MSG.roomCode, { code: inviteCode }), u.toString()); });
    else window.prompt(MSG.format(MSG.roomCode, { code: inviteCode }), u.toString());
  };

  function leave() {
    socket.emit('leave');
    setInvite(null);
    sessionStorage.removeItem(TOKEN_KEY);
    state.myId = null; state.game = null; state.lobby = null;
    GAME.clear();
    toggleSettings(false);
    $('#result').classList.add('hidden');
    show('entry');
  }

  socket.on('kicked', function () {
    sessionStorage.removeItem(TOKEN_KEY);
    state.myId = null; state.game = null; GAME.clear();
    show('entry');
    $('#entry-error').textContent = MSG.kicked;
  });
  socket.on('toast', function (t) { toast(t.key, t.params); if (t.key === 'itemUnusable') AU.sfx('fail'); });

  // ---------------- 채팅 ----------------
  var CHAT_MAX_DOM = 80; // 최근 메시지만 렌더링 (DOM 부하 방지)
  function charColorOf(id) {
    var pools = [];
    if (state.lobby) pools = pools.concat(state.lobby.members);
    if (state.game) pools = pools.concat(state.game.players);
    var m = pools.find(function (x) { return x.id === id; });
    return m && m.color != null ? CONST.PLAYER_TEXT[m.color] : '#514338'; // 개인 식별 색 (진한 글자색)
  }
  function nearBottom(log) { return log.scrollHeight - log.scrollTop - log.clientHeight < 30; }
  // 시스템 메시지(클라이언트 전용 안내: 감금·구출·기믹 등)는 게임 채팅 패널에만
  function addSys(text, cls) { addChat({ sys: true, text: text, cls: cls, local: true }); }
  function addChat(m) {
    if (!m.sys && !m.local && !m.history && state.screen === 'game') { if (!(window.CJ_JAIL && CJ_JAIL.has(m.id) && CJ_JAIL.bubble(m.id, m.text))) GAME.bubble(m.id, m.text, m.team); } // 머리 위 말풍선: 생존자는 메인 맵, 탈락자는 탈락자 휴게실
    [['#lobby-chat-log', '#lobby-new-msg']].forEach(function (pair) {
      if (m.local && pair[0] === '#lobby-chat-log') return;
      if (m.team && pair[0] === '#lobby-chat-log') return;
      var log = $(pair[0]), badge = $(pair[1]);
      var stick = nearBottom(log);
      var line = el('div', m.sys ? 'sys' + (m.cls ? ' ' + m.cls : '') : (m.team ? 'team' : '') + (m.id === state.myId ? ' mine' : ''));
      if (m.sys) line.textContent = m.text;
      else {
        if (m.team) line.appendChild(el('span', 'tag', MSG.teamChat));
        var b = el('span', 'nick' + (m.id === state.myId ? ' me' : ''), m.nick); // textContent로만 표시 (스크립트 실행 방지)
        b.style.color = charColorOf(m.id);
        line.appendChild(b); line.appendChild(document.createTextNode(m.text));
      }
      log.appendChild(line);
      while (log.children.length > CHAT_MAX_DOM) log.removeChild(log.firstChild);
      if (stick || m.id === state.myId) { log.scrollTop = log.scrollHeight; badge.classList.add('hidden'); }
      else badge.classList.remove('hidden'); // 이전 채팅을 읽는 중이면 강제로 내리지 않음
    });
  }
  [['#lobby-chat-log', '#lobby-new-msg']].forEach(function (pair) {
    var log = $(pair[0]), badge = $(pair[1]);
    log.addEventListener('scroll', function () { if (nearBottom(log)) badge.classList.add('hidden'); });
    badge.onclick = function () { log.scrollTop = log.scrollHeight; badge.classList.add('hidden'); };
  });
  socket.on('chat:history', function (list) { $('#lobby-chat-log').innerHTML = ''; (list || []).forEach(function (m) { m.history = true; addChat(m); }); });
  socket.on('chat', addChat);
  var composeEnterAt = 0;
  // 팀 채팅: 팀전 경기 중 채팅 입력칸 왼쪽 버튼 또는 Tab으로 전체/팀 전환
  var chatTeam = false;
  function teamChatAvailable() { return state.screen === 'game' && state.game && CONST.MODES[state.game.mode] && CONST.MODES[state.game.mode].teams && !state.spectating; }
  function refreshScope() {
    var b = $('#chat-scope'); if (!b) return;
    var on = teamChatAvailable();
    b.classList.toggle('hidden', !on);
    if (!on) chatTeam = false;
    b.classList.toggle('team', chatTeam); b.textContent = chatTeam ? MSG.teamChat : MSG.allChat;
  }
  $('#chat-scope').onclick = function () { chatTeam = !chatTeam; refreshScope(); $('#game-chat-input').focus(); };
  $('#game-chat-input').addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); if (teamChatAvailable()) { chatTeam = !chatTeam; refreshScope(); } } });
  $$('[data-chat]').forEach(function (f) {
    var input = f.querySelector('input');
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) composeEnterAt = performance.now(); // 한글 조합 확정용 Enter
    });
    f.onsubmit = function (e) {
      e.preventDefault();
      if (performance.now() - composeEnterAt < 40) return; // 조합 중 Enter로 잘못 전송되지 않도록
      var text = input.value.trim().slice(0, CFG.CHAT_MAX);
      var team = f.querySelector('.chat-scope') && chatTeam && teamChatAvailable();
      if (text) socket.emit('chat', team ? { text: text, team: true } : { text: text });
      input.value = '';
      // 경기 중: 보낸 뒤에도 채팅창을 열어 두어 Enter 없이 이어서 입력. 빈 채로 Enter면 닫고 게임 조작으로 복귀 (방향키는 언제든 바로 이동)
      if (state.screen === 'game' && !text) input.blur();
    };
  });

  // ---------------- 대기실 ----------------
  var mapThumbs = {};
  // 로비 채팅: 다른 입력 요소·모달을 쓰는 중이 아니면 입력창 포커스 유지 (연속 입력)
  function focusLobbyChat() {
    if (state.screen !== 'lobby') return;
    var ae = document.activeElement;
    if (ae && ae !== document.body && ae.tagName === 'INPUT' && ae.id !== 'lobby-chat-input') return;
    if (document.querySelector('.modal:not(.hidden)')) return;
    var inp = $('#lobby-chat-input'); if (inp && ae !== inp) inp.focus({ preventScroll: true });
  }
  var MAP_LIST = CONST.MAP_IDS.slice(), browse = 0, lastLobby = null;
  function buildLobbyStatic() {
    // 맵: 큰 미리보기(화살표로 넘겨 보기만) + 썸네일 4개(누르면 바로 투표)
    try { $('#map-big-img').appendChild(document.createElement('canvas')); } catch (e) { /* 무시 */ }
    MAP_LIST.forEach(function (id, i) {
      var b = el('button', 'lth'); b.dataset.id = id;
      try { b.appendChild(ART.mapBanner(id, 202, 104, true)); } catch (e) { b.appendChild(el('div')); }
      b.appendChild(el('span', null, MSG.maps[id].name));
      var ck = el('i', 'ck'); ck.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; b.appendChild(ck);
      b.onclick = function () { browse = i; showBig(); vote(id); };
      $('#map-pick').appendChild(b);
    });
    $('#map-prev').onclick = function (e) { e.stopPropagation(); browse = (browse + MAP_LIST.length - 1) % MAP_LIST.length; showBig(); };
    $('#map-next').onclick = function (e) { e.stopPropagation(); browse = (browse + 1) % MAP_LIST.length; showBig(); };
    $('#map-big').onclick = function () { vote(MAP_LIST[browse]); };
    $('#map-random').onclick = function () { vote('random'); };
    ['solo', 'team22', 'team33'].forEach(function (m) {
      var b = el('button', 'lmb'); b.dataset.id = m;
      b.appendChild(el('span', 'mi')); b.appendChild(el('span', null, MSG.modes[m]));
      b.onclick = function () { socket.emit('lobby:mode', { mode: m }); setTimeout(focusLobbyChat, 0); };
      $('#mode-pick').appendChild(b);
    });
    // 가이드
    $('#guide-btn').onclick = openGuide;
    $('#guide-close').onclick = closeGuide;
    $('#guide').onclick = function (e) { if (e.target === $('#guide')) closeGuide(); };
  }
  function vote(id) { // 선택 = 비공개 투표 + 준비 완료, 같은 것을 다시 누르면 취소
    var l = state.lobby; if (!l || l.phase !== 'lobby') return;
    socket.emit('lobby:vote', { mapId: id }); setTimeout(focusLobbyChat, 0);
  }
  var bigCache = {};
  function showBig() {
    var id = MAP_LIST[browse], box = $('#map-big-img');
    if (!bigCache[id]) { try { bigCache[id] = ART.mapBanner(id, 444, 154); } catch (e) { bigCache[id] = document.createElement('canvas'); } }
    box.innerHTML = ''; box.appendChild(bigCache[id]);
    $('#map-big-name').textContent = MSG.maps[id].name;
    var myVote = state.lobby && state.lobby.myVote;
    $('#map-big').classList.toggle('voted', myVote === id);
    $('#map-mine').classList.toggle('hidden', myVote !== id);
    $$('.lth').forEach(function (b) { b.classList.toggle('view', b.dataset.id === id); });
  }
  // ---------- 아이템·스킬 가이드 (펼친 책) ----------
  var guideBuilt = false;
  function skillArt(type) { // 가이드 전용 스킬 그림 74×74: 실제 마시멜로로 그림 (입 없음)
    var S = 74, r = 3, k = document.createElement('canvas'); k.width = S * r; k.height = S * r; var x = k.getContext('2d'); x.scale(r, r);
    var BG = { coupon_throw: '#FFDCC8', coupon_piggy: '#D3ECCB', coupon_roast: '#F6E2A4', coupon_flat: '#CFE6F7' }[type];
    x.beginPath(); x.arc(37, 37, 35, 0, 7); x.fillStyle = BG; x.fill();
    x.save(); x.beginPath(); x.arc(37, 37, 35, 0, 7); x.clip();
    var mm = function (expr, frame, cx, footY, sc, rot) { var c = ART.marshmallowCanvas(expr, frame, 4, 0); x.save(); x.translate(cx, footY); x.rotate(rot || 0); x.scale(sc, sc); x.drawImage(c, -29, -60.8, 58, 62); x.restore(); };
    var lines = function (arr, col) { x.strokeStyle = col; x.lineWidth = 2; x.lineCap = 'round'; arr.forEach(function (l) { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); }); };
    if (type === 'coupon_throw') { lines([[9, 48, 21, 43], [11, 56, 23, 51], [13, 40, 22, 36]], 'rgba(200,120,80,.7)'); mm('surprised', 'idle', 41, 60, 0.8, 0.42); }
    else if (type === 'coupon_piggy') { mm('normal', 'idle', 37, 71, 0.76, 0); mm('joy', 'seat', 37, 37.5, 0.6, 0); }
    else if (type === 'coupon_roast') {
      var b = ART.marshmallowBodyCanvas('idle', 4, 0), t = document.createElement('canvas'); t.width = b.width; t.height = b.height; var tc = t.getContext('2d'); tc.drawImage(b, 0, 0);
      tc.globalCompositeOperation = 'source-atop'; var gr = tc.createLinearGradient(0, t.height * 0.2, 0, t.height * 0.62); gr.addColorStop(0, 'rgba(205,135,62,.95)'); gr.addColorStop(0.55, 'rgba(232,180,110,.55)'); gr.addColorStop(1, 'rgba(240,205,150,0)'); tc.fillStyle = gr; tc.fillRect(0, 0, t.width, t.height);
      x.save(); x.translate(38, 70); x.scale(0.88, 0.88); x.drawImage(t, -29, -60.8, 58, 62); x.drawImage(ART.marshmallowEyesCanvas('tense', 4), -29, -60.8, 58, 62); x.restore();
      x.strokeStyle = 'rgba(232,120,50,.75)'; x.lineWidth = 1.8; x.lineCap = 'round';
      [30, 39, 48].forEach(function (px, j) { var py = 21 - (j === 1 ? 3 : 0); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px - 3, py - 4, px, py - 8); x.quadraticCurveTo(px + 3, py - 12, px, py - 15); x.stroke(); });
    } else { lines([[6, 40, 16, 40], [4, 48, 14, 48], [8, 56, 16, 55]], 'rgba(80,140,200,.65)'); var f = ART.marshmallowFlatCanvas(0); x.drawImage(f, 39 - 29 * 1.38, 66 - 60.8 * 1.38, 58 * 1.38, 62 * 1.38); }
    x.restore(); return k;
  }
  function buildGuide() {
    if (guideBuilt) return; guideBuilt = true;
    var l1 = ART.marshmallowCanvas('joy', 'idle', 4), l2 = ART.marshmallowCanvas('star', 'idle', 4);
    l1.className = 'b-mm l'; l2.className = 'b-mm r'; $('#guide-mm-l').replaceWith(l1); $('#guide-mm-r').replaceWith(l2);
    MSG.guideItemList.forEach(function (it) {
      var r = el('div', 'b-row'), ic = document.createElement('canvas'); ic.width = ic.height = 138; ic.className = 'ic';
      var g = ic.getContext('2d'); g.scale(3, 3); var z = it[0] === 'ride' ? 1.2 : 1.42;
      g.drawImage(ART.itemCanvas(it[0] === 'ride' ? 'ride_chair' : it[0]), 23 - 20 * z, 23.5 - 21 * z, 40 * z, 42 * z);
      r.appendChild(ic);
      var nb = el('div', 'nmb', it[1]); if (it[3]) nb.appendChild(el('span', 'b-key sh', it[3])); r.appendChild(nb);
      r.appendChild(el('div', 'ds', it[2])); $('#guide-items').appendChild(r);
    });
    MSG.guideSkillList.forEach(function (sk, i) {
      var r = el('div', 'b-row'); r.appendChild(el('div', 'b-key', String(i + 1)));
      var im = skillArt(sk[0]); im.className = 'si'; r.appendChild(im);
      r.appendChild(el('div', 'nmb', sk[1])); r.appendChild(el('div', 'ds', sk[2])); $('#guide-skills').appendChild(r);
    });
  }
  function openGuide() { buildGuide(); $('#guide').classList.remove('hidden'); }
  function closeGuide() { var gd = $('#guide'); if (gd) gd.classList.add('hidden'); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#guide').classList.contains('hidden')) { closeGuide(); e.stopPropagation(); } }, true);
  // 툴팁이 화면 밖으로 나가지 않게 좌우 보정
  function placeTip(host, tip) {
    tip.style.left = '50%'; tip.style.transform = 'translateX(-50%)';
    var st = $('#stage').getBoundingClientRect(), r = tip.getBoundingClientRect(), k = st.width / $('#stage').offsetWidth;
    if (r.left < st.left + 6) tip.style.transform = 'translateX(calc(-50% + ' + ((st.left + 6 - r.left) / k) + 'px))';
    else if (r.right > st.right - 6) tip.style.transform = 'translateX(calc(-50% - ' + ((r.right - st.right + 6) / k) + 'px))';
  }
  buildLobbyStatic();

  // 대기실 상태가 입장 응답보다 먼저 도착하는 경우를 위해 저장된 상태로 다시 그린다
  function refreshLobby() {
    var l = state.lobby;
    if (!l || !state.myId) return;
    var me = l.members.find(function (m) { return m.id === state.myId; });
    if (me) renderLobby(l, me);
  }
  socket.on('lobby', function (l) {
    state.lobby = l;
    if (!state.myId) return;
    var me = l.members.find(function (m) { return m.id === state.myId; });
    if (!me) return;
    if (l.phase === 'lobby' && state.screen === 'game') { returnToLobby(); return; } // 재접속 대기 중 경기가 끝난 경우 포함
    if (state.screen === 'entry') show('lobby');
    renderLobby(l, me);
  });

  // 경기에 실제로 들어갈 자리 (사람 + 자동으로 채워질 AI). 서버의 시작 규칙과 동일
  function plannedSeats(l, mode) {
    var players = l.members.filter(function (m) { return m.role === 'player'; });
    var def = CONST.MODES[mode], seats = [];
    if (def.teams) {
      CONST.TEAM_IDS.slice(0, def.teams).forEach(function (t, ti) {
        var hs = players.filter(function (m) { return m.team === t; });
        for (var i = 0; i < def.perTeam; i++) seats.push({ team: t, human: hs[i] || null, ai: !hs[i] });
      });
      var extra = players.filter(function (m) { return !m.team || CONST.TEAM_IDS.slice(0, def.teams).indexOf(m.team) < 0; });
      extra.forEach(function (m) { var s0 = seats.find(function (x) { return x.ai; }); if (s0) { s0.ai = false; s0.human = m; } });
    } else {
      players.forEach(function (m) { seats.push({ human: m, ai: false }); });
      var lo = players.length <= 1 ? 1 : 0, hi = Math.max(0, 6 - players.length);
      var nb = Math.max(lo, Math.min(hi, l.botCount | 0));
      for (var i = 0; i < nb; i++) seats.push({ human: null, ai: true });
    }
    return seats;
  }
  var CROWN = '<svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#B0741A"/></svg>';
  function padStyle(d, base) {
    d.style.background = 'radial-gradient(ellipse 60% 55% at 50% 40%,' + mix(base, 0.62) + ',' + mix(base, 0.38) + ')';
    d.style.boxShadow = '0 5px 0 ' + darken(base, 0.12) + ', 0 8px 10px rgba(80,50,100,.12)';
  }
  function darken(hex, k) { var c = hex.replace('#', ''), r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16); return 'rgb(' + Math.round(r * (1 - k)) + ',' + Math.round(g * (1 - k)) + ',' + Math.round(b * (1 - k)) + ')'; }
  var stageMM = {};
  function stageChar(expr, ghost) { // 무대 위 마시멜로 (약 74×86) / 빈자리 점선 실루엣
    var key = ghost ? '_ghost' : expr;
    if (!stageMM[key]) {
      var k = document.createElement('canvas'), S = 1.9, r = 3; k.width = Math.round(58 * S * r); k.height = Math.round(62 * S * r);
      var x = k.getContext('2d'); x.scale(S * r, S * r);
      if (ghost) { x.setLineDash([2.2, 2]); x.lineWidth = 1; x.strokeStyle = 'rgba(185,150,175,.85)'; x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); if (x.roundRect) x.roundRect(9.65, 13.9, 38.7, 44.5, 12); else x.rect(9.65, 13.9, 38.7, 44.5); x.fill(); x.stroke(); }
      else x.drawImage(ART.marshmallowCanvas(expr, 'idle', 4), 0, 0, 58, 62);
      stageMM[key] = k;
    }
    var src = stageMM[key], c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = 'ch'; return c;
  }
  function renderLobby(l, me) {
    lastLobby = l;
    var players = l.members.filter(function (m) { return m.role === 'player'; });
    var isHost = l.hostId === state.myId, def = CONST.MODES[l.mode];
    var seats = plannedSeats(l, l.mode), usedColors = players.map(function (m) { return m.color; });
    var freeCol = [0, 1, 2, 3, 4, 5].filter(function (c) { return usedColors.indexOf(c) < 0; });
    var stage = $('#slots'); stage.innerHTML = '';
    // 6칸 자리: 개인전 = 사람 → 관전·대기 → AI → 빈자리 / 팀전 = 윗줄 레드팀, 아랫줄 블루팀
    var cells = [];
    if (def.teams) {
      var per = def.perTeam;
      CONST.TEAM_IDS.slice(0, 2).forEach(function (t, row) {
        var ts = seats.filter(function (x) { return x.team === t; });
        for (var c = 0; c < 3; c++) cells[row * 3 + c] = c < per ? (ts[c] ? { seat: ts[c], team: t } : { empty: true, team: t }) : { off: true };
      });
    } else {
      var list = players.slice(); l.members.forEach(function (m) { if (m.role !== 'player') list.push(m); });
      var aiN = seats.filter(function (x) { return x.ai; }).length;
      for (var i = 0; i < 6; i++) cells[i] = list[i] ? { human: list[i] } : (i - list.length < aiN ? { ai: i - list.length } : { empty: true });
    }
    var aiNo = 0, myTeam = me && me.team;
    cells.forEach(function (cl, i) {
      var col = i % 3, row = (i / 3) | 0, d = el('div', 'lslot');
      d.style.left = (28 + col * 229) + 'px'; d.style.top = (16 + row * 172) + 'px';
      if (cl.off) { d.classList.add('off'); stage.appendChild(d); return; }
      var human = cl.human || (cl.seat && cl.seat.human), isAi = cl.ai != null || (cl.seat && cl.seat.ai);
      var pad = el('div', 'pad');
      if (cl.empty) { d.classList.add('empty'); pad.style.background = 'rgba(255,255,255,.55)'; pad.style.border = '1.5px dashed rgba(200,160,185,.9)'; d.appendChild(pad); d.appendChild(stageChar(null, true)); d.appendChild(el('div', 'nm', MSG.emptySlot)); stage.appendChild(d); return; }
      var base = cl.team ? CONST.TEAM_COLORS[cl.team] : (human ? CONST.PLAYER_COLORS[human.color | 0] : CONST.PLAYER_COLORS[freeCol[aiNo] != null ? freeCol[aiNo] : 0]);
      padStyle(pad, base); d.appendChild(pad);
      var ready = isAi || (human && human.ready), conn = !human || human.connected !== false;
      d.appendChild(stageChar(ready ? (i % 2 ? 'star' : 'joy') : 'normal'));
      var stTxt = !conn ? MSG.reconnectingMember : human && human.role === 'spectator' ? MSG.spectating : ready ? MSG.ready : MSG.picking;
      d.appendChild(el('div', 'st ' + (!conn ? 'off' : ready ? 'ready' : 'wait'), stTxt));
      var nm = el('div', 'nm');
      if (human && human.isHost) { var hb = el('span', 'bdg host'); hb.innerHTML = CROWN; hb.appendChild(document.createTextNode(MSG.host)); nm.appendChild(hb); }
      if (isAi) nm.appendChild(el('span', 'bdg ai', 'AI'));
      if (!(human && human.isHost) && !isAi) nm.classList.add('plain');
      var name = human ? human.nick : (CONST.BOT_NAMES[aiNo] || ('AI ' + (aiNo + 1)));
      var ns = el('span', 'n', name); ns.title = name; if (cl.team) ns.style.color = cl.team === CONST.TEAM_IDS[0] ? '#C2413F' : '#2F6FB8'; nm.appendChild(ns);
      d.appendChild(nm);
      if (isAi) aiNo++;
      if (human && human.id === state.myId) d.classList.add('me');
      if (isHost && human && human.id !== state.myId && l.phase === 'lobby') {
        (function (id) { var kb = el('button', 'kick', '✕'); kb.title = MSG.kick; kb.onclick = function () { socket.emit('lobby:kick', { id: id }); }; d.appendChild(kb); })(human.id);
      }
      stage.appendChild(d);
    });
    if (def.teams) { // 줄마다 팀 이름표: 내 팀 / 이 팀으로 (자리가 꽉 차면 누를 수 없음)
      CONST.TEAM_IDS.slice(0, 2).forEach(function (t, row) {
        var tg = el('div', 'tteam'); tg.style.top = (12 + row * 172) + 'px'; tg.style.color = row ? '#2F6FB8' : '#C2413F';
        var hd = el('b'); var dot = el('i'); dot.style.background = CONST.TEAM_COLORS[t]; hd.appendChild(dot); hd.appendChild(document.createTextNode(MSG.teamNames[t])); tg.appendChild(hd);
        if (myTeam === t) { var mt = el('span', 'mine2', MSG.teamMine); mt.style.background = row ? '#DDEBFA' : '#FFE3E3'; tg.appendChild(mt); }
        else if (me && me.role === 'player') {
          var full = players.filter(function (m) { return m.team === t; }).length >= def.perTeam;
          var mv = el('button', 'mv', MSG.teamMove); mv.disabled = full || l.phase !== 'lobby';
          mv.onclick = function () { socket.emit('lobby:team', { team: t }); setTimeout(focusLobbyChat, 0); };
          tg.appendChild(mv);
        }
        stage.appendChild(tg);
      });
    }
    // 맵: 내 투표만 표시 (다른 사람 선택·득표수 비공개)
    var mv0 = l.myVote;
    if (mv0 && MAP_LIST.indexOf(mv0) >= 0 && lastVote !== mv0) browse = MAP_LIST.indexOf(mv0);
    lastVote = mv0;
    $$('.lth').forEach(function (b) { b.classList.toggle('voted', b.dataset.id === mv0); b.disabled = l.phase !== 'lobby'; });
    $('#map-random').classList.toggle('sel', mv0 === 'random');
    $('#map-big').classList.toggle('dis', l.phase !== 'lobby');
    showBig();
    // 게임 모드: 버튼마다 실제로 들어갈 인원 미리보기
    $$('.lmb').forEach(function (b) {
      var mode = b.dataset.id, ok = l.availableModes.indexOf(mode) >= 0, md = CONST.MODES[mode];
      b.disabled = !ok || !isHost || l.phase !== 'lobby';
      b.classList.toggle('sel', mode === l.mode);
      var ss = plannedSeats(l, mode).map(function (x) {
        var c = md.teams ? CONST.TEAM_COLORS[x.team] : (x.human ? CONST.PLAYER_COLORS[x.human.color | 0] : '#B9A68D');
        return { c: c, ai: x.ai };
      });
      var key = JSON.stringify(ss);
      if (b.dataset.k !== key) { b.dataset.k = key; var sl = b.querySelector('.mi'); sl.innerHTML = ''; var ic = ART.modeIcon(ss.slice(0, 6), md.teams ? md.perTeam : null); ic.style.height = '30px'; sl.appendChild(ic); }
    });
    // AI 참가 인원: 개인전만 조절, 팀전은 빈자리를 자동으로 채움
    var bp = $('#bot-pick'); bp.innerHTML = '';
    var range = l.botRange || [1, 5], aiCount = seats.filter(function (x) { return x.ai; }).length;
    var lab = el('div', 'lb-l', MSG.aiCountLabel); lab.appendChild(el('small', null, def.teams ? MSG.aiTeamFill : MSG.aiSoloHint)); bp.appendChild(lab);
    var step = el('div', 'step');
    var minus = el('button', 'lpm'), plus = el('button', 'lpm');
    minus.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>'; plus.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg>';
    minus.setAttribute('aria-label', 'AI 줄이기'); plus.setAttribute('aria-label', 'AI 늘리기');
    if (def.teams) { minus.disabled = plus.disabled = true; }
    else {
      minus.disabled = !isHost || l.botCount <= range[0] || l.phase !== 'lobby'; plus.disabled = !isHost || l.botCount >= range[1] || l.phase !== 'lobby';
      minus.onclick = function () { socket.emit('lobby:bots', { count: l.botCount - 1 }); setTimeout(focusLobbyChat, 0); };
      plus.onclick = function () { socket.emit('lobby:bots', { count: l.botCount + 1 }); setTimeout(focusLobbyChat, 0); };
    }
    step.appendChild(minus); step.appendChild(el('span', 'lnum', String(def.teams ? aiCount : l.botCount))); step.appendChild(plus); bp.appendChild(step);
    // 게임 시작: 방장만 (전원 준비 불필요). 다른 참가자는 같은 자리에 '게임 시작 대기 중'
    var mb = $('#main-btn');
    var teamOk = !def.teams || (players.length <= def.exact && CONST.TEAM_IDS.slice(0, def.teams).every(function (t) { return players.filter(function (m) { return m.team === t; }).length <= def.perTeam; }));
    var PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>';
    if (isHost) {
      mb.classList.remove('wait'); mb.innerHTML = PLAY; mb.appendChild(document.createTextNode(MSG.start + '!'));
      mb.disabled = l.phase !== 'lobby' || !teamOk;
      mb.onclick = function () { closeGuide(); socket.emit('lobby:start'); };
    } else {
      mb.classList.add('wait'); mb.textContent = l.phase !== 'lobby' ? MSG.inProgress : MSG.waitStart;
      mb.disabled = true; mb.onclick = null;
    }
    focusLobbyChat();
  }
  var lastVote = null;
  function mix(hex, k) {
    var c = hex.replace('#', ''), r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    return 'rgb(' + Math.round(r + (255 - r) * k) + ',' + Math.round(g + (255 - g) * k) + ',' + Math.round(b + (255 - b) * k) + ')';
  }
  var prevHostWas = null;

  // ---------------- 게임 ----------------
  socket.on('game:init', function (init) {
    closeGuide();
    state.game = init;
    state.result = null;
    var mine = init.players.find(function (p) { return p.id === state.myId; });
    state.spectating = !mine || (init.snap.p.find(function (p) { return p.id === state.myId; }) || {}).s === 'dead';
    $('#result').classList.add('hidden');
    $('#spectate-badge').classList.toggle('hidden', !state.spectating);
    $('#hud-time').classList.remove('hurry');
    show('game');
    var rv = $('#reveal');
    if (init.snap.ph === 'loading') {
      // 선정된 맵의 썸네일과 이름을 짧게 표시 (득표 정보는 공개하지 않음)
      rv.innerHTML = '';
      var box = el('div', 'reveal-box');
      try { box.appendChild(ART.mapPreview(init.mapId, 400)); } catch (e) { /* 무시 */ }
      box.appendChild(el('div', 'rv-title', MSG.format(MSG.mapChosen, { map: MSG.maps[init.mapId].name })));
      box.appendChild(el('div', 'rv-sub', MSG.loading));
      rv.appendChild(box);
      rv.classList.remove('hidden');
    } else rv.classList.add('hidden');
    $('#abort-btn span').textContent = MSG.abort;
    $('#abort-btn').classList.toggle('hidden', !(init.soloAI && mine));
    $('#exit-btn span').textContent = MSG.leave;
    refreshScope();
    GAME.setup(init, state.myId, function () { socket.emit('game:loaded'); });
    if (!jailReady) { CJ_JAIL.init($('#jail-canvas')); jailReady = true; }
    CJ_JAIL.setRoster(init.players, state.myId); CJ_JAIL.snap(init.snap.jl);
    requestAnimationFrame(function () { CJ_JAIL.init($('#jail-canvas')); }); // 화면이 보인 뒤 패널 크기에 맞춰 다시 잡음
    var em = $('#jail-empty-mm'); if (em && !em.dataset.done) { var mc = mmCanvas('joy'); mc.id = 'jail-empty-mm'; mc.dataset.done = '1'; em.replaceWith(mc); }
    AU.playBgm(init.mapId);
    AU.setHurry(init.snap.tl <= CFG.HURRY_MS && init.snap.ph === 'playing');
    $('#hud-map').textContent = MSG.maps[init.mapId].name;
    $('#hud-mode').textContent = init.soloAI && init.mode === 'solo' ? MSG.soloAi : MSG.modes[init.mode] + (init.soloAI ? ' · AI' : '');
    buildPlayerCards(init);
    updateHud(init.snap);
  });
  socket.on('game:snap', function (s) {
    state.snap = s;
    if (s.ph !== 'loading') $('#reveal').classList.add('hidden');
    GAME.snap(s); updateHud(s); CJ_JAIL.snap(s.jl);
  });
  var jailReady = false;
  socket.on('game:aborted', function () {
    toast('abortDone'); toast('returnLobby');
    $('#confirm-abort').classList.add('hidden');
    returnToLobby();
  });
  socket.on('game:ev', function (evs) { // 탈락자 휴게실 이벤트는 휴게실 화면으로만
    var main = [], jail = [];
    evs.forEach(function (e) { (e.jail ? jail : main).push(e); });
    if (main.length) GAME.events(main);
    if (jail.length) CJ_JAIL.events(jail);
  });

  var cards = {};
  // 플레이어 목록: 항상 6칸(인원이 적어도 패널 크기 고정), 작은 아이콘 · 닉네임 · 팀 색 · 상태
  function buildPlayerCards(init) {
    var box = $('#hud-players'); box.innerHTML = ''; cards = {};
    for (var i = 0; i < 6; i++) {
      var p = init.players[i];
      if (!p) { box.appendChild(el('div', 'prow empty')); continue; }
      var c = el('div', 'prow' + (p.id === state.myId ? ' me' : ''));
      c.appendChild(mmCanvas('normal'));
      var td = el('i', 'team-dot'); td.style.background = p.team ? CONST.TEAM_COLORS[p.team] : CONST.PLAYER_COLORS[(p.color != null ? p.color : i) % CONST.PLAYER_COLORS.length]; c.appendChild(td);
      var pn = el('span', 'pn', p.nick); pn.title = p.nick; c.appendChild(pn);
      var ps = el('span', 'ps'); c.appendChild(ps);
      box.appendChild(c);
      cards[p.id] = { el: c, ps: ps, last: '' };
    }
  }

  var lastSlotsKey = '', lastStatsKey = '', lastCouponKey = '';
  function updateHud(s) {
    if (!s || !state.game) return;
    var t = Math.ceil(s.tl / 1000);
    $('#hud-time').textContent = Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
    $('#hud-time').classList.toggle('hurry', s.ph === 'playing' && s.tl <= CFG.HURRY_MS);
    var alive = s.p.filter(function (p) { return p.s !== 'dead'; }).length;
    $('#hud-alive').textContent = MSG.hudAlive + ' ' + alive + ' / ' + s.p.length;
    var jn = (s.jl || []).length; $('#jail-count').textContent = jn + '명'; $('#jail-empty').classList.toggle('hidden', jn > 0);
    s.p.forEach(function (p) {
      var c = cards[p.id]; if (!c) return;
      var txt = p.s === 'dead' ? MSG.elimShort : p.s === 'trapped' ? MSG.trappedShort : !p.cn ? MSG.reconnectingMember : MSG.alive;
      var key = p.s + txt + p.cn;
      if (key !== c.last) {
        c.last = key;
        c.el.classList.toggle('dead', p.s === 'dead'); c.el.classList.toggle('trapped', p.s === 'trapped');
        c.ps.textContent = txt; c.ps.className = 'ps ' + (p.s === 'dead' ? 'out' : p.s === 'trapped' ? 'trap' : !p.cn ? 'wait' : 'alive');
      }
    });
    var me = s.p.find(function (p) { return p.id === state.myId; });
    if (me && me.s === 'dead' && !state.spectating) { state.spectating = true; $('#spectate-badge').classList.remove('hidden'); }
    if (me) {
      var used = s.b.filter(function (b) { return b[4] === me.id; }).length;
      var flatOrFrozen = (me.fl > 0) || (me.fz > 0) || me.st > 0;
      var sk = [me.mb - used, me.mb, me.pw, me.sp].join('|');
      if (sk !== lastStatsKey) {
        lastStatsKey = sk;
        var st = $('#hud-stats'); st.innerHTML = '';
        st.appendChild(slot('balloon', (me.mb - used) + '/' + me.mb, null, MSG.balloonsLabel, MSG.items.balloon.desc, true, me.mb >= CFG.BALLOONS_MAX));
        st.appendChild(slot('water', String(me.pw), null, MSG.powerLabel, MSG.items.water.desc, true, me.pw >= CFG.POWER_MAX));
        st.appendChild(slot('coffee', me.sp.toFixed(1), null, MSG.speedLabel, MSG.items.coffee.desc, true, me.sp >= CFG.SPEED_MAX - 1e-6));
      }
      var hk = [me.nd, me.um, me.gl, me.rd, me.s].join('|');
      if (hk !== lastSlotsKey) {
        lastSlotsKey = hk;
        var box = $('#hud-held'); box.innerHTML = '';
        var ride = CONST.RIDES[state.game.mapId];
        box.appendChild(slot('needle', '×' + me.nd, 'Shift', MSG.items.needle.name, MSG.items.needle.desc, me.nd > 0 && me.s === 'trapped' || me.nd > 0 && me.s === 'alive', me.nd >= CFG.NEEDLE_MAX));
        box.appendChild(slot('umbrella', me.um ? '1' : '0', null, MSG.items.umbrella.name, MSG.items.umbrella.desc, !!me.um, !!me.um));
        box.appendChild(slot('glove', '×' + (me.gl | 0), null, MSG.items.glove.name, MSG.items.glove.desc, !!me.gl, (me.gl | 0) >= CFG.GLOVE_MAX));
        box.appendChild(slot('ride_' + ride, me.rd ? 'ON' : '-', null, MSG.rides[ride], MSG.items.ride.desc, !!me.rd));
      }
      // 탈락자 휴게실: 스킬 4종 무제한 (∞)
      var jme = (s.jl || []).find(function (p) { return p.id === state.myId; });
      // 숫자 1~4 스킬 (위치 고정: 숫자키 · 아이콘 · 보유 수량, 지금 쓸 수 없으면 흐리게)
      var src = jme || me, srcFlat = jme ? (jme.fl > 0 || jme.st > 0 || !!jme.air || !!jme.pg) : flatOrFrozen;
      var ck = (src.cp || []).join('|') + '|' + (src.cc || []).join('') + srcFlat + me.s + (jme ? 'J' : '');
      if (ck !== lastCouponKey) {
        lastCouponKey = ck;
        var cb = $('#hud-coupons'); cb.innerHTML = '';
        CONST.COUPON_SLOTS.forEach(function (t, i) {
          var n = (src.cp || [])[i] || 0, inf = n < 0, cool = !!(src.cc || [])[i];
          var usable = (inf || n > 0) && !srcFlat && (jme ? true : me.s === 'alive');
          var d = slot(t, inf ? '∞' : '×' + n, String(i + 1), MSG.items[t].name, MSG.items[t].desc, usable && !cool, !inf && n >= CFG.COUPON_MAX[t]);
          if (cool && usable) d.classList.add('cool'); // 재사용 대기: 보유량 0(흐림)과 구분되는 시계 표시
          cb.appendChild(d);
        });
      }
    } else if (lastSlotsKey !== 'spec') {
      lastSlotsKey = 'spec'; lastStatsKey = ''; lastCouponKey = '';
      $('#hud-stats').innerHTML = ''; $('#hud-held').innerHTML = ''; $('#hud-coupons').innerHTML = '';
      $('#hud-stats').appendChild(el('div', 'bslot', MSG.spectating));
    }
  }
  // 하단 슬롯 하나: 아이콘 · 수량/수치 · 단축키, 마우스를 올리면 상세 설명
  // atMax: 최대치 도달 시 숫자 색상 변경
  function slot(icon, value, key, name, desc, on, atMax) {
    var d = el('div', 'bslot' + (on ? '' : ' off') + (atMax ? ' max' : ''));
    if (key) d.appendChild(el('kbd', null, key));
    d.appendChild(itemCanvas(icon));
    d.appendChild(el('span', 'v', value));
    d.onmouseenter = function () { var tip = el('div', 'slot-tip'); tip.appendChild(el('b', null, name)); tip.appendChild(document.createTextNode(desc)); var inf = MSG.items[icon] || (icon.indexOf('ride_') === 0 ? MSG.items.ride : null); if (inf && inf.max) tip.appendChild(el('em', null, (inf.key ? '사용키 ' + inf.key + ' · ' : '') + inf.max)); d.appendChild(tip); };
    d.onmouseleave = function () { var tip = d.querySelector('.slot-tip'); if (tip) tip.remove(); };
    return d;
  }

  socket.on('game:end', function (r) {
    state.result = r;
    GAME.end(r);
    var me = r.players.find(function (p) { return p.id === state.myId; });
    var M = MSG.maps[r.mapId];
    var outcome = r.outcome === 'draw' ? 'draw' : (me && r.winnerIds.indexOf(me.id) >= 0 ? 'win' : (me ? 'lose' : 'spec'));
    AU.setHurry(false);
    AU.sfx(outcome === 'win' ? 'win' : outcome === 'lose' ? 'lose' : 'draw');
    var main = outcome === 'win' ? MSG.win : outcome === 'lose' ? MSG.lose : outcome === 'draw' ? MSG.draw : (r.winnerTeam ? MSG.format(MSG.teamWin, { team: MSG.teamNames[r.winnerTeam] }) : MSG.gameOver);
    // 결과: 승리·패배·무승부는 이미지 한 장만 (순위표 없음), 그 밖(관전 등)은 짧은 문구만
    var box;
    if (RESULT_ART[outcome]) {
      box = el('div', 'result-solo');
      var img = el('img', 'result-art ' + outcome); img.src = RESULT_ART[outcome]; img.alt = main; img.draggable = false;
      box.appendChild(img);
    } else {
      box = el('div', 'result-box result-text theme-' + r.mapId);
      box.appendChild(el('div', 'result-main', main));
    }
    var res = $('#result'); res.innerHTML = ''; res.appendChild(box);
    setTimeout(function () { if (state.result === r) res.classList.remove('hidden'); }, 900);
  });
  socket.on('lobby:return', returnToLobby);
  function returnToLobby() {
    $('#reveal').classList.add('hidden'); $('#abort-btn').classList.add('hidden');
    state.result = null; state.game = null; state.spectating = false;
    $('#result').classList.add('hidden');
    GAME.clear();
    lastSlotsKey = ''; lastStatsKey = ''; lastCouponKey = '';
    show('lobby');
    refreshLobby();
  }

  // ---------------- 입력 ----------------
  var held = []; // 누른 순서 (가장 최근 방향 우선)
  var TURN_BUFFER_MS = 150, bufDir = 0, bufUntil = 0;
  var spaceDown = false, spaceKey = null;
  function buffered() { var cur = held.length ? held[held.length - 1] : 0; return bufDir && cur && bufDir !== cur && performance.now() < bufUntil ? bufDir : 0; }
  var KEYMAP = { ArrowUp: 1, KeyW: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, ArrowRight: 4, KeyD: 4 };
  function chatFocused() { var a = document.activeElement; return a && a.tagName === 'INPUT'; }
  function inGame() { return state.screen === 'game' && state.game && !state.result; }
  window.addEventListener('keydown', function (e) {
    AU.unlock();
    if (e.code === 'Escape') {
      if (chatFocused()) { document.activeElement.value = ''; document.activeElement.blur(); return; } // 채팅 입력 취소
      if (state.screen !== 'entry') toggleSettings();
      return;
    }
    if (state.screen !== 'game') return;
    if (e.code === 'Enter') {
      var gi = $('#game-chat-input');
      if (!chatFocused()) { e.preventDefault(); held = []; gi.focus(); } // 이동 입력 초기화 후 채팅
      return;
    }
    // 채팅 입력 중 방향키: 채팅창을 닫고(쓰던 글은 남겨 둠, 다시 Enter면 이어 쓰기) 바로 이동
    if (chatFocused() && document.activeElement.id === 'game-chat-input' && /^Arrow/.test(e.code) && inGame()) document.activeElement.blur();
    if (chatFocused()) return; // 채팅 입력 중 이동/공격 차단 (WASD·Space 등은 글자 입력)
    var d = KEYMAP[e.code];
    if (d) { e.preventDefault(); held = held.filter(function (x) { return x !== d; }); held.push(d); return; }
    if (!inGame()) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { spaceDown = true; spaceKey = null; } return; } // 한 번 누르면 1개, 길게 누르면 지나가는 칸마다 자동 설치 (autoPlace)
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) { socket.emit('act', { type: 'use' }); return; } // 압정 (감금 시)
    var fk = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4 }[e.code];
    if (fk) { e.preventDefault(); if (!e.repeat) socket.emit('act', { type: 'skill', slot: fk }); return; } // 숫자 1~4 쿠폰 (길게 눌러도 반복 사용 없음)
  });
  window.addEventListener('keyup', function (e) {
    if (e.code === 'Space') spaceDown = false;
    var d = KEYMAP[e.code];
    if (d) {
      // 방향 전환 입력 유예: 짧게 눌렀다 뗀 방향은 0.15초 동안 기억해, 진입 가능한 순간 꺾는다
      if (held.length > 1 && held[held.length - 1] === d) { bufDir = d; bufUntil = performance.now() + TURN_BUFFER_MS; }
      held = held.filter(function (x) { return x !== d; });
    }
  });
  // 포커스를 잃으면 이동 입력 초기화
  window.addEventListener('blur', function () { held = []; spaceDown = false; });
  document.addEventListener('visibilitychange', function () {
    held = [];
    if (!document.hidden && state.screen === 'game' && socket.connected) socket.emit('sync'); // 브라우저 복귀 시 전체 동기화
  });

  GAME.boot('phaser-root', {
    inputDir: function () { return buffered() || (held.length ? held[held.length - 1] : 0); },
    inputDir2: function () { if (buffered()) return held[held.length - 1]; return held.length > 1 ? held[held.length - 2] : 0; }, // 선입력용 이전 방향
    turnDone: function (dir) { if (dir === bufDir) bufDir = 0; },
    // Space를 누르고 있는 동안 새 칸에 들어설 때마다 설치 요청 (같은 칸 중복·최대 개수 초과는 서버가 거절, 실패 시 미차감)
    autoPlace: function (cx, cy) {
      if (!spaceDown || chatFocused() || !inGame()) return;
      var k = cx + ',' + cy;
      if (k === spaceKey) return;
      spaceKey = k; socket.emit('act', { type: 'place' });
    },
    canControl: function () { return !chatFocused() && inGame(); },
    rtt: function () { return state.rtt || 0; },
    send: function (ev, data) { if (socket.connected) socket.emit(ev, data); },
    announce: announce,
    announceTop: announceTop,
    onSpectate: function () { state.spectating = true; $('#spectate-badge').classList.remove('hidden'); },
    onHurry: function () { $('#hud-time').classList.add('hurry'); },
    onAutoLow: function () { state.gfx = 'low'; try { localStorage.setItem('cj_gfx', 'low'); } catch (e) { /* 무시 */ } refreshAudioUI(); toast('autoLow'); }
  });

  fit();
  refreshAudioUI();
  show('entry');
})();
