// The room that used to live in server.js, now inside the TV page.
import { hostNet, openFamily, party } from './net.js'; import qrcode from 'qrcode-generator'; import FAMILY from './family.enc'; import room from './game/room.js'; import './files.js';
const { Room } = room, mode = window.NL_MODE, code = party.code, NS = (mode === 'board' ? 'north-pole-party' : 'naughty-list') + '-v1', local = {}, on = {}; let net, R, unlocking = null;
window.__qr = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createDataURL(8, 8); }; window.__noNet = () => { };
const io = { to: r => ({ emit(ev, d) { if (r === 'host:' + code) { const c = JSON.parse(JSON.stringify(d)); Promise.resolve().then(() => { (local[ev] || []).forEach(f => f(c)); if (ev === 'host:state') watch(c); }); } else { const s = net.socks.get(r); if (s) s.emit(ev, d); } } }), sockets: { sockets: { get: id => net.socks.get(id) } } };
// Wins go on the shelf's scoreboard.
let paid = 0; const watch = s => { if (s.phase === 'final' && paid !== s.phaseId) { paid = s.phaseId; (s.data.winners || []).forEach(id => { const p = R.players.get(id); if (p && p.socketId) party.won(p.socketId); }); } };
const unlock = words => unlocking = unlocking || openFamily(FAMILY, words).then(t => { window.NL_FAMILY = t; R.content = R.loadAll(); R.familyOn = true; R.sync(); return true; }, () => { unlocking = null; return false; });
const host = { 'host:create': (_, ack) => ack({ ok: true, code, hostToken: R.hostToken }), 'host:settings': s => R.updateSettings(s), 'host:start': (_, ack) => ack && ack(R.start()), 'host:skip': () => R.skip(), 'host:ready': d => R.hostReady(d.phaseId), 'host:done': d => R.hostDone(d.phaseId), 'host:kick': d => R.kick(d.playerId), 'host:lobby': () => R.toLobby() };
window.io = () => ({ on: (ev, f) => { (local[ev] = local[ev] || []).push(f); }, emit(ev, p, ack) { const f = host[ev]; if (f) Promise.resolve().then(() => { f(p || {}, ack || (() => { })); if (ev === 'host:create') { R.hostJoin({ id: 'tv', join() { } }); } }); } });
const V = f => (r, p, a) => p.vip ? f(r, a) || { ok: true } : { ok: false, error: 'Only the first player can do that.' }, phone = {
  'p:start': V(r => r.start()), 'p:settings': V((r, a) => r.updateSettings(a)), 'p:lobby': V(r => { if (r.st.name === 'final') r.toLobby(); }), 'p:skip': V((r, a) => { if (r.st.id === a.phaseId && !r.st.input && r.st.name !== 'final') r.skip(); }),
  'p:intake': (r, p, a) => r.intakeAnswer(p, a.qid, a.text), 'p:intakeSwap': (r, p, a) => r.intakeSwap(p, a.qid), 'p:vote': (r, p, a) => r.vote(p, a.targetId), 'p:lie': (r, p, a) => r.submitLie(p, a.text), 'p:pick': (r, p, a) => r.submitPick(p, a.choiceId), 'p:quip': (r, p, a) => r.quipAnswer(p, a.idx, a.text), 'p:safety': r => ({ ok: true, text: r.safetyQuip() }), 'p:quipVote': (r, p, a) => r.quipVote(p, a.side), 'p:drawing': (r, p, a) => r.submitDrawing(p, a.strokes), 'p:board': (r, p, a) => r.boardAction(p, a), 'p:mg': (r, p, a) => r.mgAction(p, a),
};
export const ready = (async () => {
  net = await hostNet(NS, {
    status: up => { const e = document.querySelector('#net'); if (e) e.hidden = up; }, gone: s => R.playerLeave(s),
    async event(s, ev, a) {
      if (ev === 'p:family') { const ok = await unlock(String(a.words || '')); return { ok, error: ok ? '' : 'Those words didn\u2019t work.' }; }
      if (ev === 'p:join') { if (a.words) await unlock(String(a.words)); return R.playerJoin(s, a); }
      const p = R.players.get(s.data.playerId); if (!p || p.socketId !== s.id) return { ok: false, error: 'You are not in a game.', gone: true }; return phone[ev] ? phone[ev](R, p, a) : { ok: false };
    },
  });
  R = new Room(code, io); R.settings.mode = mode; window.__R = R;
  if (mode === 'board') await new Promise(r => { const s = document.createElement('script'); s.src = '/north-pole-party/three.js'; s.onload = s.onerror = r; document.head.append(s); });
})();
