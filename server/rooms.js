'use strict';
/*
 * 방 관리: 방 만들기 / 초대 코드로 입장 / 재접속 토큰으로 원래 방 찾기
 * 방마다 Lobby 하나(대기실 + 경기)를 두고, 마지막 인원이 나가면 방을 지운다.
 * 초대 링크: https://주소/?room=코드
 */
const crypto = require('crypto');
const CONFIG = require('../shared/config');
const { Lobby, Bucket } = require('./lobby');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 0/O/1/I 제외
const CODE_RE = /^[A-Z0-9]{5}$/;

class RoomManager {
  constructor(io, opts = {}) {
    this.io = io;
    this.opts = opts;
    this.rooms = new Map();
    this.maxRooms = opts.maxRooms || CONFIG.MAX_ROOMS;
    this.lastRoom = null;
    io.on('connection', (s) => this.onConnection(s));
  }

  newCode() {
    for (let k = 0; k < 50; k++) {
      let c = '';
      const b = crypto.randomBytes(5);
      for (let i = 0; i < 5; i++) c += CODE_CHARS[b[i] % CODE_CHARS.length];
      if (!this.rooms.has(c)) return c;
    }
    return null;
  }
  create() {
    if (this.rooms.size >= this.maxRooms) return null;
    const code = this.newCode();
    if (!code) return null;
    const lobby = new Lobby(this.io, this.opts, code, (l) => this.remove(l));
    this.rooms.set(code, lobby);
    this.lastRoom = lobby;
    return lobby;
  }
  remove(lobby) {
    if (this.rooms.get(lobby.roomId) !== lobby) return;
    lobby.reset();
    this.rooms.delete(lobby.roomId);
    if (this.lastRoom === lobby) this.lastRoom = null;
  }
  get(code) { return typeof code === 'string' ? this.rooms.get(code.trim().toUpperCase()) || null : null; }
  findByToken(token) {
    if (typeof token !== 'string') return null;
    for (const l of this.rooms.values()) if (l.members.some(m => m.token === token)) return l;
    return null;
  }
  stats() {
    let members = 0, playing = 0;
    for (const l of this.rooms.values()) { members += l.members.length; if (l.game) playing++; }
    return { rooms: this.rooms.size, members, playing };
  }

  onConnection(socket) {
    socket.data.memberId = null;
    socket.data.roomId = null;
    const bucket = new Bucket(CONFIG.RATE.lobby);
    const attached = new Set(); // 이 소켓에 핸들러를 붙인 방 (중복 등록 방지)
    const ack = (cb, v) => { if (typeof cb === 'function') cb(v); };
    const current = () => {
      const l = socket.data.roomId && this.rooms.get(socket.data.roomId);
      const m = l && socket.data.memberId && l.member(socket.data.memberId);
      return m && m.socket === socket ? l : null;
    };
    const enter = (lobby, fn) => {
      if (!attached.has(lobby)) { attached.add(lobby); lobby.onConnection(socket); }
      return fn();
    };

    // data: { nickname, room?: 초대 코드, create?: true }
    socket.on('join', (data, cb) => {
      if (!bucket.take()) return ack(cb, { ok: false, error: 'rate' });
      const cur = current();
      if (cur) return ack(cb, { ok: true, id: socket.data.memberId, room: cur.roomId });
      data = data || {};
      let lobby = null, created = false;
      if (data.room) {
        if (!CODE_RE.test(String(data.room).trim().toUpperCase())) return ack(cb, { ok: false, error: 'noRoom' });
        lobby = this.get(data.room);
        if (!lobby) return ack(cb, { ok: false, error: 'noRoom' });
      } else {
        lobby = this.create(); created = true;
        if (!lobby) return ack(cb, { ok: false, error: 'roomsFull' });
      }
      const r = enter(lobby, () => lobby.join(socket, data.nickname));
      if (!r.ok && created) this.remove(lobby); // 닉네임 오류 등으로 입장 실패 → 빈 방 삭제
      ack(cb, r);
    });
    socket.on('rtt', (cb) => { if (typeof cb === 'function') cb(); }); // 왕복 시간 측정 (응답만 즉시)
    socket.on('resume', (data, cb) => {
      if (!bucket.take()) return ack(cb, { ok: false, error: 'rate' });
      const lobby = this.findByToken(data && data.token);
      if (!lobby) return ack(cb, { ok: false, error: 'reconnectFail' });
      ack(cb, enter(lobby, () => lobby.resume(socket, data.token)));
    });
  }
}

module.exports = { RoomManager, CODE_RE };
