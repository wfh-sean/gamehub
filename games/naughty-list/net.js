// Replaces the PC server and socket.io. The TV page runs the room; phones talk to it through the shelf's relays.
// Everything between a phone and the TV is encrypted, because people type real secrets into this one.
import { Link, party, rid } from '../../hub/kit.js';
const enc = new TextEncoder(), dec = new TextDecoder(), C = crypto.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = b => { let s = ''; b = new Uint8Array(b); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pair = async () => { const k = await C.generateKey(EC, false, ['deriveKey']); return { k, pub: b64(await C.exportKey('raw', k.publicKey)) }; };
const shared = async (me, pub) => C.deriveKey({ name: 'ECDH', public: await C.importKey('raw', un(pub), EC, false, []) }, me.k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const lock = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await C.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))); };
const open = async (key, s) => { const [iv, d] = s.split('.'); return JSON.parse(dec.decode(await C.decrypt({ name: 'AES-GCM', iv: un(iv) }, key, un(d)))); };
const queue = () => { let q = Promise.resolve(); return f => q = q.then(f).catch(e => console.warn('link', e && e.message)); };
const emitter = () => { const L = {}; return { on: (ev, f) => (L[ev] = L[ev] || []).push(f), fire: (ev, d) => (L[ev] || []).forEach(f => f(d)) }; };
export { party, rid };

// The family file is stored encrypted; the words in the private link open it.
export const openFamily = async (box, words) => { const [salt, iv, d] = box.split('.').map(un), base = await C.importKey('raw', enc.encode(words), 'PBKDF2', false, ['deriveKey']), key = await C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); return dec.decode(await C.decrypt({ name: 'AES-GCM', iv }, key, d)); };

// TV side. onPhone(sock) gets a socket-like object for every phone.
export async function hostNet(ns, hooks) {
  const me = await pair(), socks = new Map(), rooms = {};
  const link = new Link(ns, party.code, 'tv' + rid(8), true, (f, m) => {
    if (!/^[\w-]{4,16}$/.test(f)) return; let s = socks.get(f);
    if (m.k === 'hi' && typeof m.pub === 'string') { if (!s) { if (socks.size > 23) return; socks.set(f, s = phone(f)); } s.t = Date.now(); s.in(async () => { if (s.pub !== m.pub) { s.key = await shared(me, m.pub); s.pub = m.pub; s.done = new Map(); s.sent = ''; } link.send({ k: 'ok', to: f, pub: me.pub }); }); return; }
    if (!s || !s.pub) return s || link.send({ k: 'who', to: f }); if (m.k !== 'x') return;
    s.in(async () => {
      let o; try { o = await open(s.key, m.d); } catch (e) { return link.send({ k: 'who', to: f }); } s.t = Date.now(); if (!s.up) { s.up = true; }
      if (o.t === 'hb') { if (o.q < s.q && s.last) s.raw(s.last); return; }
      if (o.t !== 'e') return; if (o.z && s.done.has(o.z)) { const v = s.done.get(o.z); return v && s.raw({ t: 'a', z: o.z, v }); }
      if (o.z) s.done.set(o.z, 0); const v = await hooks.event(s, o.ev, o.p || {}) || { ok: true }; if (o.z) { s.done.set(o.z, v); if (s.done.size > 60) s.done.delete(s.done.keys().next().value); s.raw({ t: 'a', z: o.z, v }); }
    });
  }, up => hooks.status(up));
  const phone = id => { const out = queue(); const s = { id, data: {}, q: 0, in: queue(), done: new Map(), up: true, sent: '', join: r => (rooms[r] = rooms[r] || new Set()).add(id), leave: r => rooms[r] && rooms[r].delete(id), raw: o => out(async () => link.send({ k: 'x', to: id, d: await lock(s.key, o) })),
    emit(ev, d) { if (ev === 'p:state') { const same = JSON.stringify({ ...d, now: 0, remaining: d.paused ? d.remaining : 0 }); if (same === s.sent) return; s.sent = same; s.last = { t: 's', q: ++s.q, ev, p: d }; return s.raw(s.last); } s.raw({ t: 's', ev, p: d }); } }; return s; };
  setInterval(() => { const n = Date.now(); socks.forEach(s => { if (s.up && n - s.t > 13000) { s.up = false; hooks.gone(s); } }); }, 2000);
  return { link, socks };
}

// Phone side: looks like a socket.io client to the game's own code.
export function phoneSocket(ns) {
  const E = emitter(), want = new Map(), out = queue(), inn = queue(); let me, key, pub, z = Date.now(), q = 0, heard = 0, up = false, base = rid(4);
  const raw = o => out(async () => { if (key) link.send({ k: 'x', d: await lock(key, o) }); }), hi = async () => { me = me || await pair(); link.send({ k: 'hi', pub: me.pub }); };
  const link = new Link(ns, party.code, party.id, false, (f, m) => {
    if (m.to !== party.id) return; if (m.k === 'who') { key = null; pub = ''; return hi(); }
    if (m.k === 'ok') return inn(async () => { heard = Date.now(); if (pub === m.pub && up) return; const fresh = pub !== m.pub; pub = m.pub; key = await shared(me, m.pub); if (fresh) q = 0; up = true; E.fire('connect'); });
    if (m.k === 'x') inn(async () => { if (!key) return; let o; try { o = await open(key, m.d); } catch (e) { key = null; pub = ''; return hi(); } heard = Date.now(); if (!up) { up = true; E.fire('connect'); } if (o.t === 'a') { const w = want.get(o.z); if (w) { want.delete(o.z); w.ack(o.v); } } if (o.t === 's') { if (o.q) { if (o.q <= q) return; q = o.q; } E.fire(o.ev, o.p); } });
  }, on => { if (on) hi(); else if (up) { up = false; E.fire('disconnect'); } });
  setInterval(() => { if (!key) return hi(); raw({ t: 'hb', q }); if (heard && Date.now() - heard > 11000) { if (up) { up = false; E.fire('disconnect'); } hi(); } else if (heard && Date.now() - heard > 7000) hi(); }, 3500);
  setInterval(() => want.forEach(w => { if (Date.now() - w.t > 1100) { w.t = Date.now(); raw(w.o); } }), 400);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hi(); });
  // Taps during a minigame stream fast, so only the last one is worth resending.
  return { on: E.on, emit(ev, p, ack) { const id = base + (z++).toString(36), o = { t: 'e', z: id, ev, p }, live = ev === 'p:mg' && p && p.progress != null && !p.done; if (live) { o.z = 0; raw(o); return ack && ack({ ok: true }); } want.set(id, { o, t: Date.now(), ack: ack || (() => { }) }); raw(o); } };
}
