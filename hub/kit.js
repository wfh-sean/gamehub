const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const pkt = (h, body) => { let n = body.length; const l = []; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; l.push(d); } while (n);
  const o = new Uint8Array(1 + l.length + n + body.length); o[0] = h; o.set(l, 1); o.set(body, 1 + l.length); return o; };
export const rid = n => { let s = ''; const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const local = /^(localhost|127\.)/.test(location.hostname) && new URLSearchParams(location.search).get('relay');

export class Link {
  constructor(ns, room, me, isHost, onMsg, onStatus) {
    Object.assign(this, { me, onMsg, onStatus: onStatus || (() => {}) });
    const base = ns + '/' + room; this.out = base + (isHost ? '/d' : '/u'); this.inn = base + (isHost ? '/u' : '/d');
    this.seen = new Set(); this.q = []; this.n = 0; this.dead = false;
    this.c = (local ? local.split(',') : RELAYS).map(u => ({ u, up: false, wait: 800 })); this.c.forEach(c => this.open(c));
    this.ping = setInterval(() => this.c.forEach(c => { if (!c.up) return; if (Date.now() - c.last > 40000) { c.ws.close(); return; } this.raw(c, new Uint8Array([0xC0, 0])); }), 12000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.c.forEach(c => { if (!c.up && c.t) { clearTimeout(c.t); this.open(c); } }); });
  }
  get up() { return this.c.some(c => c.up); }
  open(c) {
    c.t = 0; let ws; try { ws = new WebSocket(c.u, 'mqtt'); } catch (e) { return; }
    c.ws = ws; c.buf = new Uint8Array(0); ws.binaryType = 'arraybuffer';
    const slow = setTimeout(() => { if (!c.up) ws.close(); }, 9000);
    ws.onopen = () => ws.send(pkt(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('hh' + rid(14))]));
    ws.onmessage = e => { c.last = Date.now(); const a = new Uint8Array(e.data), b = new Uint8Array(c.buf.length + a.length); b.set(c.buf); b.set(a, c.buf.length); c.buf = b; this.parse(c); };
    ws.onclose = () => { clearTimeout(slow); if (c.ws !== ws || this.dead) return; c.up = false; this.onStatus(this.up); c.wait = Math.min(c.wait * 1.6, 15000); c.t = setTimeout(() => this.open(c), c.wait); };
    ws.onerror = () => {};
  }
  parse(c) {
    for (;;) {
      const b = c.buf; if (b.length < 2) return; let i = 1, m = 1, n = 0, d;
      do { if (i >= b.length) return; d = b[i++]; n += (d & 127) * m; m *= 128; } while (d & 128);
      if (b.length < i + n) return; const p = b.subarray(i, i + n), t = b[0] >> 4; c.buf = b.slice(i + n);
      if (t === 2 && p[1] === 0) this.raw(c, pkt(0x82, [0, 1, ...str(this.inn), 0]));
      if (t === 9) { c.up = true; c.wait = 800; this.onStatus(true); this.q.splice(0).forEach(x => this.raw(c, x)); }
      if (t === 3) { const tl = p[0] * 256 + p[1]; let j; try { j = JSON.parse(dec.decode(p.subarray(2 + tl))); } catch (e) { continue; }
        if (!j || !j.i || this.seen.has(j.i)) continue; this.seen.add(j.i); if (this.seen.size > 900) this.seen = new Set([...this.seen].slice(-300));
        try { this.onMsg(j.f, j.m); } catch (e) { console.error(e); } }
    }
  }
  raw(c, x) { try { if (c.ws.readyState === 1) c.ws.send(x); } catch (e) {} }
  send(m) { const x = pkt(0x30, [...str(this.out), ...enc.encode(JSON.stringify({ i: this.me + (this.n++).toString(36) + rid(3), f: this.me, m }))]);
    const up = this.c.filter(c => c.up); if (up.length) up.forEach(c => this.raw(c, x)); else { this.q.push(x); if (this.q.length > 6) this.q.shift(); } }
}
// What the hub tells a game, read from its address. See ADDING-GAMES.md.
const q = new URLSearchParams(location.search);
export const party = { hub: q.has('hub'), tv: q.has('tv'), code: q.get('code') || q.get('r') || '', id: q.get('id') || '', name: q.get('n') || '', won: id => parent !== window && parent.postMessage({ hub: 'won', id }, location.origin), leave: () => parent !== window && parent.postMessage({ hub: 'leave' }, location.origin) };
// A game that can be finished another day says so while there is something to save. The hub then asks before it ends, and clears it if asked to.
export const saves = on => { if (parent !== window) parent.postMessage({ hub: 'saves', on: !!on }, location.origin); };
