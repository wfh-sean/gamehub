// Small things that repeat: palms, lamps, cars, people, cacti, and the real-size stuff left on the table.
import { Kit, K, plan, rng, TAU } from './kit.js'; import SG from './signs.json';
export const sg = SG, sign = (id, e = .8, o = {}) => ({ k: K.SIGN, e: Math.min(.98, e), r: .4, c: '#ffffff', ...o });
const P = (c, r = .6, o) => ({ k: K.PAINT, c, r, ...o }), M = (c, r = .3) => ({ k: K.METAL, c, r }), NE = (c, e = 0) => ({ k: K.NEON, c, e });
export const palm = () => { const k = new Kit(); palmInto(k); return k.done(); }, car = () => { const k = new Kit(); carInto(k, '#ffffff'); return k.done(); };
export function palmInto(k) {
  const bend = .16, H = 1.15, T = []; for (let i = 0; i <= 6; i++) { const t = i / 6; T.push([bend * t * t, H * t, 0]); } k.tube(T, .042, P('#8a6b4c', .95), { seg: 6, r1: .026 }); k.sph(bend, H, 0, .06, P('#7a5a34', .9), { seg: 7 });
  for (let f = 0; f < 11; f++) { const a = f / 11 * TAU + (f % 2) * .2, L = .5 + (f % 3) * .05, up = f % 2 ? .2 : .36, m = { k: K.LEAF, c: f % 3 ? '#5f8f35' : '#4b7a2c', r: .8 }, n = 5; let A, B; for (let i = 0; i <= n; i++) { const t = i / n, d = t * L, y = H + up * t - .62 * t * t, w = .075 * Math.sin(Math.min(1, t * 1.35 + .14) * Math.PI * .86) + .006, cx = Math.cos(a), sz = Math.sin(a), x = bend + cx * d, z = sz * d, a1 = k.v(x - sz * w, y - w * .55, z + cx * w, 0, 1, 0, m), mid = k.v(x, y, z, 0, 1, 0, m), b1 = k.v(x + sz * w, y - w * .55, z - cx * w, 0, 1, 0, m); if (i) { k.q(A[0], a1, mid, A[1]); k.q(A[1], mid, b1, A[2]); if (k.two) { k.q(A[0], A[1], mid, a1); k.q(A[1], A[2], b1, mid); } } A = [a1, mid, b1]; } }
}
export function lamp() { const k = new Kit(); k.cyl(0, 0, 0, .035, .022, .82, P('#23262c', .4), { seg: 7 }); k.box(0, .82, 0, .34, .025, .035, P('#23262c', .4)); for (const s of [-1, 1]) k.sph(s * .15, .79, 0, .042, { k: K.NEON, c: '#ffd9a0' }, { seg: 8 }); return k.done(); }
export function carInto(k, c) {
  const body = P(c, .18), dark = { ...P('#14181e', .08), e: 1 }; k.box(0, .045, 0, .2, .075, .46, body, { b: .025 }); k.box(0, .115, -.02, .165, .06, .24, { ...dark, top: body }, { b: .022 });
  for (const x of [-.095, .095]) for (const z of [-.14, .14]) k.at(x, .05, z, { rz: Math.PI / 2 }, () => k.cyl(0, -.015, 0, .048, .048, .03, { ...P('#111214', .7), e: 1 }, { seg: 9 }));
  for (const x of [-.066, .066]) { k.box(x, .068, .23, .036, .024, .012, NE('#fff2d0')); k.box(x, .074, -.23, .044, .02, .012, NE('#ff2a1c')); }
}
export function person() { const k = new Kit(); k.lathe(0, 0, 0, [[.02, 0], [.034, .02], [.03, .075], [.042, .13], [.022, .152]], P('#ffffff', .8), { seg: 6 }); k.sph(0, .172, 0, .025, { ...P('#c99a78', .7), e: 1 }, { seg: 6 }); return k.done(); }
export function cactus() { const k = new Kit(), m = P('#4c7a3c', .9); k.lathe(0, 0, 0, [[.05, 0], [.06, .2], [.055, .42], [.03, .5], [0, .52]], m, { seg: 8 }); for (const [s, y, h] of [[1, .2, .2], [-1, .13, .26]]) { k.tube([[s * .04, y, 0], [s * .12, y + .01, 0], [s * .145, y + .06, 0], [s * .145, y + h, 0]], .034, m, { seg: 6 }); k.sph(s * .145, y + h, 0, .034, m, { seg: 6 }); } return k.done(); }
// A low tub of flowers, for where a palm would be in the way.
export function tub() { const k = new Kit(); k.lathe(0, 0, 0, [[.2, 0], [.29, .17], [.25, .19], [0, .17]], P('#efe6d4', .6), { seg: 12 }); k.sph(0, .17, 0, .21, { k: K.LEAF, c: '#4f7d33', r: .9 }, { seg: 8, sy: .5 }); ['#ff6f91', '#ffd04a', '#ffffff', '#ff8a3a', '#ff6f91', '#c86bff', '#ffd04a'].forEach((c, i) => { const a = i * .9, d = i ? .15 : 0; k.sph(Math.cos(a) * d, .25 + (i ? 0 : .03), Math.sin(a) * d, .055, { ...P(c, .8), e: 1 }, { seg: 6 }); }); return k.done(); }
export function shrub() { const k = new Kit(), m = { k: K.LEAF, c: '#4f7d33', r: .9 }; k.sph(0, .06, 0, .1, m, { seg: 7, sy: .8 }); k.sph(.08, .05, .03, .075, m, { seg: 6, sy: .8 }); k.sph(-.06, .045, .05, .07, m, { seg: 6, sy: .8 }); return k.done(); }
// Real-size things on the table. A poker chip is as wide as a small casino, which is what sells the scale.
export function tabletop(k) {
  const Y = -1.6, r = rng(12); k.mat(0, Y, 10, 420, 300, { k: K.WOOD, c: '#ffffff', r: .4 });
  k.box(0, Y, -3, 77, .1, 52, { k: K.FELT, c: '#1f5a3c', r: 1 }, { b: .04 }); for (const s of [-1, 1]) { k.box(s * 37.6, Y + .1, -3, .12, .015, 50.6, P('#c9a24a', .7)); k.box(0, Y + .1, -3 + s * 25.2, 75.3, .015, .12, P('#c9a24a', .7)); }
  const chip = (x, z, n, c, f) => { for (let i = 0; i < n; i++) { const dx = (r() - .5) * .16, dz = (r() - .5) * .16, a = r() * TAU, y = Y + .1 + i * .19; k.at(x + dx, y, z + dz, { ry: a }, () => { k.lathe(0, 0, 0, [[1.12, 0], [1.15, .03], [1.15, .16], [1.12, .185], [0, .185]], P(c, .45), { seg: 28, sharp: .9 }); for (let j = 0; j < 8; j++) k.at(0, .095, 0, { ry: j * TAU / 8 }, () => k.box(0, -.066, 1.143, .3, .132, .03, P('#f2ead8', .5), { b: .004 })); if (i === n - 1) k.mat(0, .19, 0, 2.2, 2.2, sign(0, .1, { r: .5 }), SG['chip' + f]); }); } };
  chip(-41.5, 14, 9, '#b0222a', 0); chip(-39.6, 16.3, 5, '#173f78', 1); chip(-42.6, 17.4, 3, '#1f7a45', 2); chip(41.8, -6.5, 7, '#26222a', 3); chip(43.4, -4, 11, '#b0222a', 0); chip(41.2, -3.3, 2, '#1f7a45', 2); chip(-20.5, 22.6, 1, '#b0222a', 0); chip(-18.3, 23.2, 2, '#173f78', 1);
  [[0, .16, 39.6, 15.6], [4, -.12, 42.2, 16.8]].forEach(([c, a, x, z], i) => k.at(x, Y + .1 + i * .03, z, { ry: a }, () => { k.box(0, 0, 0, 3.15, .025, 4.45, P('#fbf8ef', .5), { b: .01 }); k.mat(0, .028, 0, 3.1, 4.4, sign(0, .1, { r: .45 }), SG['card' + (c === 0 ? 3 : 4)]); }));
  for (const [x, z, a, b] of [[36.2, 21.8, .5, 0], [38.3, 20.6, 1.1, 1]]) k.at(x, Y + .1, z, { ry: a }, () => die(k, 1.0, '#c81e26', b ? 5 : 6));
}
// Pips on the three faces you can see. top: number facing up.
export function die(k, s, c, top = 5, m = {}) {
  k.box(0, 0, 0, s, s, s, { ...P(c, .12), ...m }, { b: s * .1 }); const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }, order = { 1: [2, 3], 2: [1, 3], 3: [1, 2], 4: [1, 2], 5: [1, 3], 6: [2, 3] }[top], dot = P('#fffdf5', .3), q = s * .26, r = s * .088, face = (n, fn) => pips[n].forEach(([a, b]) => fn(a * q, b * q));
  face(top, (a, b) => k.lathe(a, s - .002, b, [[r, 0], [r * .9, .012 * s], [0, .014 * s]], dot, { seg: 12 })); [[0, order[0]], [Math.PI / 2, order[1]], [-Math.PI / 2, 7 - order[1]], [Math.PI, 7 - order[0]]].forEach(([ry, n]) => k.at(0, s / 2, 0, { ry }, () => face(n, (a, b) => k.at(a, b, s / 2 - .002, { rx: Math.PI / 2 }, () => k.lathe(0, 0, 0, [[r, 0], [r * .9, .012 * s], [0, .014 * s]], dot, { seg: 12 })))));
}
