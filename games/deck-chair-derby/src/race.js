import { RIDES, PIECES, mix, one } from './data.js';
export const SEG = 12.5, BASE = 3.55;
export const makeCourse = rule => { const n = rule === 'sprint' ? 5 : 8, kinds = ['deck', 'wet', 'pool', 'stairs', 'crowd', 'ramp'], pick = mix(kinds).concat(mix(kinds)).slice(0, n), used = {}; let a = mix(pick); for (let i = 1; i < n; i++) if (a[i] === a[i - 1]) { const j = a.findIndex((k, q) => k !== a[i] && a[q - 1] !== a[i] && a[q + 1] !== a[i]); if (j >= 0) [a[i], a[j]] = [a[j], a[i]]; }
  return a.map(k => { const o = mix(PIECES.filter(p => p[1] === k && !used[p[0]]))[0]; used[o[0]] = 1; return { n: o[0], k: rule === 'wax' && k === 'deck' ? 'wet' : rule === 'party' && k === 'crowd' ? 'pool' : k }; }); };
const PK = { grip: ['wet', .22], arms: ['pool', .3], lanyard: ['crowd', .25], knees: ['stairs', .25] };
export const mult = (r, k) => { let m = RIDES[r.ride][k]; for (const i of r.it || []) if (PK[i] && PK[i][0] === k) m += PK[i][1]; return m * (1 + (r.it && r.it.includes('hat') ? .03 : 0) + (r.fx && r.fx.includes('espresso') ? .06 : 0)); };
export const guess = (r, course) => course.reduce((s, p) => s + SEG / BASE / mult(r, p.k), 0) * (r.ride === 'cart' ? 1.1 : r.ride === 'flip' ? 1.03 : 1);
export const odds = (rs, course, rule) => { if (rule === 'long') return rs.map(() => 5); const w = rs.map(r => Math.exp((rule === 'last' ? 1 : -1) * guess(r, course) / 1.9)), s = w.reduce((a, b) => a + b); return w.map(x => Math.max(2, Math.min(rs.length > 7 ? 8 : 6, Math.round(.88 * s / x)))); };
export class Race {
  constructor(rs, course, rule) {
    this.course = course; this.rule = rule; this.len = course.length * SEG; this.t = 0; this.ev = []; this.order = []; this.tilt = null; this.over = false; this.tilts = (rule === 'rough' ? [.18, .4, .62, .82] : one([[.4], [.55], [.3, .7]])).map(x => x * this.len); this.gulls = Array.from({ length: rule === 'gulls' ? 6 : 1 }, () => 5 + Math.random() * 18).sort((a, b) => a - b); this.half = '';
    this.R = rs.map((r, i) => ({ ...r, i, x: r.fx && r.fx.includes('early') ? 4 : 0, v: 0, e: 1, h: 0, st: '', until: 0, ns: 1, taps: 0, naps: 0, hits: 0, sh: r.fx && r.fx.includes('brolly') ? 2 : 0, done: 0 }));
  }
  by(id) { return this.R.find(r => r.id === id); }
  rank() { return this.order.concat(this.R.filter(r => !r.done).sort((a, b) => b.x - a.x)); }
  kind(r) { return this.course[Math.max(0, Math.min(this.course.length - 1, Math.floor(r.x / SEG)))].k; }
  say(t, r, o) { this.ev.push({ t, id: r && r.id, by: o && o.id }); }
  hit(r, st, s, t, by) { if (!r || r.done) return false; r.hits++; if (r.sh > 0) { r.sh--; this.say('block', r); return false; } r.st = st; r.until = this.t + s; this.say(t, r, by); return true; }
  tap(id, n) { const r = this.by(id); if (!r || r.done || r.st === 'nap' || this.rule === 'quiet' || this.t < 0) return; n = Math.min(n, 8); r.taps += n; r.h = Math.min(1, r.h + n * .13); r.e -= n * .021; if (r.e <= 0) { r.naps++; r.st = 'nap'; r.h = 0; r.e = .55; r.until = this.t + (this.rule === 'buzz' ? 3.6 : 2.6) * (r.it.includes('pillow') ? .5 : 1); this.say('nap', r); } }
  vote(id, v) { if (this.tilt && this.by(id)) this.tilt.votes[id] = v ? 1 : 0; }
  use(id, it) {
    const r = this.by(id); if (!r || r.done || this.t < 1) return false; const live = this.R.filter(q => !q.done && q !== r).sort((a, b) => b.x - a.x), top = live[0], ahead = live.filter(q => q.x > r.x).pop() || top; if (!top) return false;
    if (it === 'colada') this.hit(ahead, 'spin', 1.5, 'colada', r); if (it === 'conga') this.hit(top, 'drag', 1.8, 'conga', r); if (it === 'gull') this.hit(top, 'gull', 1.7, 'gull', r); if (it === 'page') this.hit(top, 'turn', 1.7, 'page', r);
    if (it === 'photo') { const a = live.filter(q => q.x > r.x); this.say('photo', r); (a.length ? a : [top]).forEach(q => this.hit(q, 'pose', 1.4, '', r)); } if (it === 'whistle') { this.say('whistle', r); live.forEach(q => this.hit(q, 'walk', 2.2, '', r)); }
    if (it === 'rope') { if (ahead.x > r.x) { const x = Math.min(ahead.x, r.x + 14); ahead.x = Math.max(r.x, ahead.x - 14); r.x = x; ahead.hits++; } this.say('rope', r, ahead); } if (it === 'cannon') { r.x = Math.min(this.len - .5, r.x + 6); r.st = ''; this.say('cannon', r); } return true;
  }
  step(d) {
    if (this.over) return; this.t += d; if (this.t < 0) return; const live = this.R.filter(r => !r.done), lead = Math.max(...this.R.map(r => r.x)), low = Math.min(...live.map(r => r.x));
    if (this.tilts.length && lead > this.tilts[0] && !this.tilt) { this.tilts.shift(); this.tilt = { t: 0, dir: Math.random() < .5 ? -1 : 1, votes: {} }; this.say('tilt'); }
    if (this.tilt && !this.tilt.out && (this.tilt.t += d) > 3.4) { const v = Object.values(this.tilt.votes), w = v.filter(x => x).length, f = v.length - w; this.tilt.out = w > f ? 'worse' : f > w ? 'fixed' : 'none'; this.say(this.tilt.out); if (w > f) live.forEach(r => { if (!r.it.includes('legs')) { r.go = low + (r.x - low) * .4; r.hits++; } }); if (w === f) live.forEach(r => !r.it.includes('legs') && this.hit(r, 'spin', .9, '')); }
    if (this.tilt && this.tilt.out && (this.tilt.t += d) > 4.6) { this.tilt = null; live.forEach(r => r.go = null); }
    while (this.gulls.length && this.t > this.gulls[0]) { this.gulls.shift(); this.hit(Math.random() < .5 ? live.slice().sort((a, b) => b.x - a.x)[0] : one(live), 'gull', 1.5, 'gull'); }
    for (const r of live) {
      const k = this.kind(r); if (r.cpu && this.rule !== 'quiet' && Math.random() < d * (r.e > .3 ? 4 : .4)) this.tap(r.id, 1);
      if (r.st && this.t > r.until) r.st = ''; r.h *= Math.exp(-1.15 * d); if (r.h < .12) r.e = Math.min(1, r.e + .055 * d); r.ns += (1 - r.ns) * d * .5 + (Math.random() - .5) * Math.sqrt(d) * .3; r.ns = Math.max(.76, Math.min(1.24, r.ns));
      if (!r.st && k === 'wet' && r.ride === 'flip' && !r.it.includes('grip') && Math.random() < d * .22) { r.st = 'spin'; r.until = this.t + 1; r.hits++; this.say('slip', r); }
      let v = BASE * mult(r, k) * (1 + r.h * (this.rule === 'buzz' ? .45 : .19)) * r.ns * (1 + (this.rule === 'last' ? 0 : Math.min(.13, (lead - r.x) * .009))); const s = r.st; if (s === 'nap' || s === 'spin' || s === 'pose') v = 0; if (s === 'gull') v *= .25; if (s === 'walk') v *= .4; if (s === 'drag') v = -2.6; if (s === 'turn') v = -2;
      r.v += (v - r.v) * Math.min(1, d * (r.ride === 'cart' && v > r.v ? .9 : 4)); r.x = Math.max(0, r.x + r.v * d); if (r.go != null && r.x > r.go) r.x += (r.go - r.x) * Math.min(1, d * 3);
      if (!this.half && r.x > this.len / 2) { this.half = r.id; }
      if (r.x >= this.len) { r.x = this.len; r.done = this.t; this.order.push(r); this.say(this.order.length === 1 ? 'first' : 'finish', r); this.end = Math.min(this.end || 1e9, this.t + (this.order.length === 1 ? 11 : 7)); }
    }
    if (this.t > (this.end || 75) || !this.R.some(r => !r.done)) { this.order = this.rank(); this.over = true; }
  }
}
export const mission = (m, race, id) => { const o = race.order.map(r => r.id), i = o.indexOf(id), j = o.indexOf(m.x), r = race.by(id); return { behind: i === j + 1, beat: i < j, next: Math.abs(i - j) === 1, half: race.half === id, third: i === 2, hurt: r.hits > 1, nap: r.naps > 0 && i < o.length - 1, tapper: r.taps >= 50 && !r.naps, flop: i === o.length - 1 }[m.k]; };
