import { WHY, GIFTS, DEER, TREAT, REG, TW, SX, GY, clamp, pick, mix, rnd, sin, abs, max, min, hypot, PI } from './data.js';
export const LEGS = 4, LEN = 72, fall = (y, to) => (-80 + Math.sqrt(6400 + 1700 * max(0, to - y))) / 850, beam = a => (125 - a * 150) * PI / 180;
const HAZ = { geese: [75, -150, 1], drone: [55, -90, 1], blow: [92, -40, 1], plane: [88, -330, 0], cloud: [105, -20, 0], tall: [60, 0, 0] }, S0 = () => ({ good: 0, wrong: 0, miss: 0, hit: 0, shot: 0, ff: 0, wild: 0, fed: 0, yuck: 0, fix: 0, lit: 0, cold: 0, read: 0 });
export class Engine {
  constructor(old) { this.g = old || { ph: 'lobby', P: [], left: 0, uid: 1 }; this.on = () => { }; }
  by(id) { return this.g.P.find(p => p.id === id); }
  crew() { return this.g.P.filter(p => !p.off); }
  who(j) { return this.g.P.find(p => !p.off && p.job.includes(j)); }
  add(id, n) { const g = this.g, c = [0, 1, 2, 3, 4, 5, 6, 7].find(i => !g.P.some(p => p.c === i)) || 0, p = { id, n, c, job: [], s: S0(), off: false }; g.P.push(p); return p; }
  phase(ph, left) { this.g.ph = ph; this.g.left = left; this.on({ k: 'phase', ph }); }
  start() { const g = this.g, R = mix(['burbs', 'city', 'farm', 'beach', 'ski']), T = mix(Object.keys(TW).filter(k => k !== 'none')); g.P = g.P.filter(p => !p.off); g.P.forEach(p => { p.s = S0(); p.job = []; }); Object.assign(g, { legs: [0, 1, 2, 3].map(i => ({ r: i > 2 ? 'home' : R[i], tw: i ? T[i] : 'none' })), leg: -1, score: 0, good: 0, all: 0, best: 0, res: [], y: 340, dist: 0, v: 0 }); this.phase('how', 15); }
  // Everybody gets a different job from last time where possible. Reins and cannon stay single when they can.
  deal() {
    const g = this.g, P = mix(this.crew()), n = P.length; if (!n) return; const J = n === 1 ? ['reins', 'gifts'] : n === 2 ? ['reins', 'gifts', 'cannon', 'list'] : n === 3 ? ['reins', 'gifts', 'cannon', 'list', 'deer', 'fix'] : ['reins', 'cannon', 'gifts', 'list', 'lamp', 'deer', 'fix', 'stove']; let best, bs = 1e9;
    for (let t = 0; t < 60; t++) { const Q = mix(P), a = Q.map(() => []); J.forEach((j, i) => a[i < n ? i : n * 2 - 1 - i].push(j)); let s = 0; Q.forEach((p, i) => { a[i].forEach(j => { if (p.job.includes(j)) s += 3; }); if (n > 1 && a[i].includes('gifts') && a[i].includes('list')) s += 9; }); if (s < bs) { bs = s; best = Q.map((p, i) => [p, a[i]]); } }
    g.P.forEach(p => p.job = []); best.forEach(([p, a]) => p.job = a); g.pump = 0; g.has = J; if (!J.includes('fix')) g.brk = null;
  }
  nextLeg() {
    const g = this.g, i = ++g.leg, L = g.legs[i], n = this.crew().length; this.deal(); const H = []; let x = 2300, no = 2 + (rnd() * 6 | 0), last = ''; g.v0 = (n < 3 ? 285 : 315) + i * 18;
    const end = g.v0 * LEN + SX - 900; while (x < end) { let k; do k = pick(Object.keys(GIFTS)); while (k === last); last = k; H.push({ i: g.uid++, x, no, k, why: pick(WHY[k]), cy: L.r === 'city' ? 610 + rnd() * 90 : 640 + rnd() * 55, sd: rnd() * 1e6 | 0 }); no += 2 + (rnd() * 4 | 0); x += 1230 + rnd() * 330 - i * 45; }
    Object.assign(g, { H, Z: [], F: [], B: [], K: [], D: DEER.map(() => ({ m: .7 + rnd() * .3, w: '' })), brk: null, bt: 12, hp: 5, dist: 0, t: 0, y: 340, ty: .4, lamp: .15, heat: .6, pump: 0, inv: 3, hz: 7, kt: 14, streak: 0, swap: 0, sw: L.tw === 'quick' ? 17 : LEN / 2, fog: 0, cool: 0, smoke: 0, wind: 0, lg: 0, s0: g.score }); g.P.forEach(p => p.l = { ...p.s }); this.phase('brief', 9);
  }
  endLeg(crash) { const g = this.g, all = g.H.filter(h => !crash || h.x < g.dist + SX + 200 || 1).length; g.good += g.lg; g.all += all; g.res.push([g.lg, all, crash ? 1 : 0]); g.v = 0; this.phase('review', 12); }
  stars() { const g = this.g, r = g.good / max(1, g.all); return r >= .8 ? 5 : r >= .62 ? 4 : r >= .42 ? 3 : r >= .22 ? 2 : 1; }
  st(j, k) { const p = this.who(j); if (p) p.s[k]++; return p; }
  step(dt) {
    const g = this.g; if (g.ph === 'lobby' || g.ph === 'end') return; if (g.ph !== 'fly') { if ((g.left -= dt) <= 0) this.skip(); return; }
    const L = g.legs[g.leg], has = j => g.has.includes(j); g.t += dt; if (g.swap > 0) { g.swap -= dt; if (g.swap <= 0) { this.deal(); g.inv = 2.5; this.on({ k: 'dealt' }); } } else if ((g.sw -= dt) <= 0 && g.t < LEN - 9 && this.crew().length > 1) { g.sw = L.tw === 'quick' ? 17 : 1e9; g.swap = 3; this.on({ k: 'swap' }); }
    const slow = g.swap > 0 ? .4 : 1, d = dt * slow, sad = has('deer') ? g.D.filter(x => x.m < .22).length : 0; g.v = g.v0 * slow * (1 - sad * .05); g.dist += g.v * dt; g.inv -= dt; g.cool -= dt; g.smoke -= dt;
    let a = L.tw === 'flip' ? 1 - g.ty : g.ty, wob = sad * 22 * sin(g.t * 3.1) + (L.tw === 'nog' ? 75 * sin(g.t * .9) + 30 * sin(g.t * 2.3) : 0); g.y += (clamp(140 + a * 470 + wob, 110, 640) - g.y) * min(1, d * (g.brk && g.brk.k === 'runner' ? 1.1 : 3.6)); g.wind = L.tw === 'wind' ? 190 * sin(g.t * .7) + 90 * sin(g.t * 1.7) : 0;
    // Fog rolls in and out only when somebody is on the light.
    const f = has('lamp') && (L.r === 'home' ? sin(g.t * .33) > -.1 : sin(g.t * .3 + 4) > .35) ? 1 : 0; g.fog += (f - g.fog) * d * .8;
    if ((g.hz -= d) <= 0 && g.t < LEN - 5) { const n = this.crew().length, k = pick(has('cannon') ? ['geese', 'geese', 'drone', 'drone', 'blow', 'plane', 'tall', L.r === 'home' ? 'cloud' : 'blow'] : ['geese', 'plane', 'tall', 'blow']), h = HAZ[k]; g.hz = (n < 2 ? 6.4 : n < 3 ? 5.2 : n < 5 ? 4.3 : 3.7) - g.leg * .28 + rnd() * 1.4; g.Z.push({ i: g.uid++, k, r: h[0], x: k === 'plane' ? 3100 : 2300, y: k === 'tall' ? 400 + rnd() * 90 : clamp(g.y + (rnd() - .5) * 260, 150, 600), a: rnd() * 6, t: 0 }); this.on({ k: 'warn', z: k }); }
    if ((g.kt -= d) <= 0) { g.kt = 13 + rnd() * 8; g.K.push({ x: 2100, y: 170 + rnd() * 400 }); }
    for (const z of g.Z) { z.t += d; z.x += (HAZ[z.k][1] - g.v0 * slow) * dt; if (z.k === 'geese') z.y += sin(z.t * 2 + z.a) * 55 * d; if (z.k === 'blow') z.y += sin(z.t * 1.1 + z.a) * 80 * d; if (z.k === 'drone' && z.x > SX + 420) z.y += clamp(g.y - z.y, -75, 75) * d; if (!z.dead && g.inv <= 0 && g.swap <= 0 && this.touch(z)) this.hit(z); }
    g.Z = g.Z.filter(z => z.x > -400 && !z.dead); for (const k of g.K) { k.x -= (g.v0 * slow - 30) * dt; if (abs(k.y - g.y) < 85 && k.x < SX + 400 && k.x > SX - 200) { k.got = 1; g.hp = min(5, g.hp + 1); g.score += 50; this.on({ k: 'cocoa' }); } } g.K = g.K.filter(k => !k.got && k.x > -100);
    for (const b of g.B) { b.t += dt; if (b.t < b.T) continue; const z = g.Z.find(z => z.i === b.z), p = this.by(b.by); b.done = 1; if (z) { z.dead = 1; g.score += 25; if (p) p.s.shot++; this.on({ k: 'pop', z: z.k, x: z.x, y: z.y }); } else if (b.d >= 0) { g.D[b.d].m = max(.1, g.D[b.d].m - .5); if (p) p.s.ff++; this.on({ k: 'ff', d: b.d }); } else { if (p) p.s.wild++; this.on({ k: 'puff', x: b.tx, y: b.ty }); } } g.B = g.B.filter(b => !b.done);
    for (const f of g.F) { f.vy += 850 * dt; f.y += f.vy * dt; f.x += (f.vx + g.wind) * dt; const h = g.H.find(h => !h.got && abs(h.x - f.x) < 112 && f.y >= h.cy && f.y < h.cy + 90); if (h) { f.done = 1; this.land(h, f); } else if (f.y > GY - 10) { f.done = 1; g.streak = 0; const p = this.by(f.by); if (p) p.s.miss++; this.on({ k: 'miss', x: f.x }); } } g.F = g.F.filter(f => !f.done);
    if (has('lamp')) { const t = beam(g.lamp), ox = SX - 60, oy = g.y + 40; for (const h of g.H) { const sx = h.x - g.dist; if (h.got || h.lit >= 1 || sx < 60 || sx > 1500) continue; if (abs(Math.atan2(h.cy - oy, sx - ox) - t) < .17) { h.lit = (h.lit || 0) + dt * 2.6; if (h.lit >= 1) { this.st('lamp', 'lit'); this.on({ k: 'lit' }); } } } }
    if (has('deer')) for (const x of g.D) { x.m = max(0, x.m - d * (.03 + .008 * (x.m * 97 % 1))); if (x.m < .62 && !x.w) x.w = pick(Object.keys(TREAT)); }
    if (has('fix') && !g.brk && (g.bt -= d) <= 0 && g.swap <= 0) this.snap();
    if (has('stove')) { g.heat = clamp(g.heat + d * (g.pump ? .17 : -.055) * (1 + .5 * sin(g.t * .8))); if (g.heat > .97) { g.heat = .55; g.smoke = 3.5; this.st('stove', 'cold'); this.on({ k: 'smoke' }); } if (g.heat < .2 && !g.icy) { g.icy = 1; this.st('stove', 'cold'); this.on({ k: 'cold' }); } if (g.heat > .32) g.icy = 0; } else g.icy = 0;
    if (g.t >= LEN) this.endLeg(0);
  }
  skip() { const g = this.g; if (g.ph === 'how') this.nextLeg(); else if (g.ph === 'brief') this.phase('fly', LEN); else if (g.ph === 'review') { if (g.leg < LEGS - 1) this.nextLeg(); else this.phase('end', 0); } }
  touch(z) { const g = this.g, l = SX - 150, r = SX + 390; if (z.k === 'tall') return z.x > l - 30 && z.x < r + 30 && g.y + 45 > z.y; const x = clamp(z.x, l, r), y = clamp(z.y, g.y - 38, g.y + 38); return hypot(z.x - x, z.y - y) < z.r * .72; }
  hit(z) { const g = this.g; if (z.k !== 'tall' && z.k !== 'cloud') z.dead = 1; g.hp--; g.inv = 2; g.streak = 0; this.st('reins', 'hit'); this.on({ k: 'hit', z: z.k }); if (g.hp <= 0) { this.on({ k: 'crash' }); return this.endLeg(1); } if (g.has.includes('fix') && !g.brk) this.snap(); }
  snap() { const g = this.g; g.brk = { i: g.uid++, k: pick(['runner', 'sack', 'cannon']), how: pick(['tap', 'scrub', 'order']) }; g.bt = 13 + rnd() * 8; this.on({ k: 'brk' }); }
  land(h, f) {
    const g = this.g, p = this.by(f.by), ok = h.k === f.k; h.got = ok ? 2 : 1; let n = 20; if (ok) { g.lg++; g.streak++; g.best = max(g.best, g.streak); n = (100 + min(5, g.streak - 1) * 20) * (h.lit >= 1 ? 2 : 1); if (p) p.s.good++; this.st('list', 'read'); } else { g.streak = 0; if (p) p.s.wrong++; } g.score += n; this.on({ k: ok ? 'good' : 'wrong', x: h.x, y: h.cy, n, w: h.k, f: f.k, lit: h.lit >= 1 });
  }
  jam() { const g = this.g; return g.smoke > 0 ? 'Smoke! Wait' : g.brk && g.brk.k === 'sack' ? 'Stuck' : ''; }
  input(p, m) {
    const g = this.g, J = p.job, num = v => clamp(+v || 0); if (g.ph !== 'fly') return;
    if (m.k === 'y' && J.includes('reins')) g.ty = num(m.v); if (m.k === 'lamp' && J.includes('lamp')) g.lamp = num(m.v); if (m.k === 'pump' && J.includes('stove')) g.pump = m.v ? 1 : 0; if (g.swap > 0) return;
    if (m.k === 'drop' && J.includes('gifts') && GIFTS[m.v] && !this.jam() && g.F.length < 4) { g.F.push({ x: g.dist + SX - 60 - g.v * .16, y: g.y + 30, vx: g.v * .5, vy: 80, k: m.v, by: p.id }); this.on({ k: 'drop' }); }
    if (m.k === 'shoot' && J.includes('cannon') && g.cool <= 0 && !(g.brk && g.brk.k === 'cannon')) { let tx = num(m.x) * 1920, ty = num(m.y) * 960, b, bd = 300; g.cool = .35; for (const z of g.Z) { if (!HAZ[z.k][2] || z.x > 1990) continue; const d = hypot(z.x - tx, z.y - ty); if (d < bd) { bd = d; b = z; } } const d = !b && abs(ty - g.y) < 70 && tx > SX + 130 && tx < SX + 430 ? clamp((tx - SX - 130) / 75 | 0, 0, 3) : -1; if (b) { tx = b.x - 90; ty = b.y; } g.B.push({ x: SX - 120, y: g.y - 60, tx, ty, t: 0, T: max(.12, hypot(tx - SX, ty - g.y) / 1900), z: b ? b.i : 0, d, by: p.id }); this.on({ k: 'shoot' }); }
    if (m.k === 'feed' && J.includes('deer') && g.D[m.d]) { const x = g.D[m.d]; if (!x.w) return; if (x.w === m.v) { x.m = 1; x.w = ''; p.s.fed++; this.on({ k: 'fed', d: m.d }); } else { x.m = max(0, x.m - .15); p.s.yuck++; this.on({ k: 'yuck', d: m.d }); } }
    if (m.k === 'fixed' && J.includes('fix') && g.brk && g.brk.i === m.i) { g.brk = null; g.bt = 11 + rnd() * 8; p.s.fix++; g.score += 30; this.on({ k: 'fixed' }); }
  }
  // A phone went quiet: everybody still here gets fresh jobs.
  drop(p) { p.off = true; const g = this.g, had = p.job.length; p.job = []; if (!had || !this.crew().length) return; if (g.ph === 'brief') this.deal(); if (g.ph === 'fly' && !(g.swap > 0)) { g.swap = 3; this.on({ k: 'swap' }); } }
  // Who did what this leg, for the performance review.
  blame() {
    const g = this.g, s = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), o = []; for (const p of g.P) { const a = p.s, b = p.l || S0(), d = k => a[k] - b[k], add = (w, t, bad) => w > 0 && o.push([w, p, t, bad]); add(d('hit') * 3, d('hit') > 2 ? `hit ${d('hit')} things. In the sky. Which is mostly empty.` : `hit ${s(d('hit'), 'thing')} while steering.`, 1); add(d('ff') * 5, `shot our own reindeer ${d('ff') > 1 ? d('ff') + ' times' : 'once'}.`, 1); add(d('wrong') * 2.5, `delivered ${s(d('wrong'), 'wrong gift')}.`, 1); add(d('miss') * 1.8, `threw ${s(d('miss'), 'gift')} into a yard.`, 1); add(d('yuck') * 1.6, `fed a reindeer the wrong thing ${d('yuck') > 1 ? d('yuck') + ' times' : 'once'}.`, 1); add(d('cold') * 2.4, `lost control of a stove ${d('cold') > 1 ? d('cold') + ' times' : 'once'}.`, 1); add(d('wild') * .8, `missed ${s(d('wild'), 'shot')}.`, 1); add(d('good') * .9, `landed ${s(d('good'), 'perfect drop')}.`); add(d('shot') * 1.1, `shot down ${s(d('shot'), 'problem')}.`); add(d('lit') * .7, `lit up ${s(d('lit'), 'house')}.`); add(d('fix') * 1.5, `fixed ${s(d('fix'), 'breakdown')}.`); add(d('fed') * .6, `kept the reindeer fed.`); add(d('read') * .7, `read the list like a pro.`); }
    const seen = {}; return o.sort((a, b) => b[0] - a[0]).filter(([, p]) => (seen[p.id] = (seen[p.id] || 0) + 1) < (g.P.length < 4 ? 3 : 2)).slice(0, 5).map(([, p, t, bad]) => ({ id: p.id, t, bad }));
  }
  awards() {
    const T = [['ff', 'Banned from the Barn', 'shot the reindeer', 5], ['hit', 'Worst Pilot Alive', 'hit everything', 1.6], ['wrong', 'Return Department', 'wrong gifts', 2], ['miss', 'Lawn Decorator', 'gifts in yards', 1.5], ['good', 'Chimney Sniper', 'perfect drops', .9], ['shot', 'Goose\u2019s Worst Enemy', 'things shot down', 1.2], ['fix', 'Duct Tape Hero', 'repairs', 1.5], ['fed', 'Reindeer Whisperer', 'treats served', .7], ['lit', 'Head of Lighting', 'houses lit', .8], ['cold', 'Stove Hazard', 'stove incidents', 2], ['read', 'Loudest Reader', 'right gifts called', .6], ['wild', 'Shooting at Nothing', 'missed shots', .7], ['yuck', 'Bad Waiter', 'orders wrong', 1]], P = this.g.P.slice(), out = [], used = {};
    const all = []; P.forEach(p => T.forEach(t => all.push([p.s[t[0]] * t[3], p, t]))); all.sort((a, b) => b[0] - a[0]).forEach(([w, p, t]) => { if (w > 0 && !used[p.id] && !used[t[0]]) { used[p.id] = used[t[0]] = 1; out.push({ id: p.id, t: t[1], d: `${p.s[t[0]]} ${t[2]}`.replace(/^\d+ (shot the|hit every)/, '$1') }); } }); P.forEach(p => used[p.id] || out.push({ id: p.id, t: 'Technically Present', d: 'was on the sleigh' })); return out;
  }
}
