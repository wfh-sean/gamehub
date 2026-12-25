// The gym: where everybody signs up, sleeps, counts the money and votes.
import { POSE, B, PI, rf, cl, mix, ss, walk, face, guard, effect, pick } from './kit.js'; import { PER, PINS, MEET, cash } from '../data.js';
import { POT } from '../stage/sets/gym.js';
export function gym(X) {
  const { S, cast, cam, cues, A } = X, M = cast.M, s = X.s; let mode = '', spots = {}, order = [], count = 0, shown = { n: 100, pot: 0 };
  const me = i => M[s().P[i].num] , seatX = (k, n) => (k - (n - 1) / 2) * 1.5;
  // Players stand in the front row, everybody else fills in behind them.
  const form = snap => { const P = s().P, F = P.filter(p => !p.gone).map(p => p.num).filter(Boolean), B2 = s().crowd, n = F.length; spots = {}; F.forEach((k, j) => { spots[k] = [seatX(j, n), -.9]; }); const per = 10; B2.forEach((k, j) => { const r = Math.floor(j / per), c = j % per; spots[k] = [(c - 4.5) * 1.5 + (r % 2 ? .4 : -.2), 1.5 + r * 1.42]; }); cast.all((o, k) => { const q = spots[k]; if (!q) { o.vis = false; return; } if (snap || !o.vis) { o.x = q[0] + rf(-.12, .12); o.z = q[1] + rf(-.12, .12); o.ry = PI + rf(-.12, .12); o.go = null; } else o.go = { x: q[0], z: q[1], v: rf(1.2, 1.7), ry: PI }; o.vis = true; o.y = 0; o.fx = null; }); };
  const board = X.board;
  const guards = () => cast.G.forEach((o, i) => { o.vis = i < 6; o.s = 1.05; const q = [[-5.6, -8.2, .5], [5.6, -8.2, -.5], [-15.4, -4, 1.2], [15.4, -4, -1.2], [-15.4, 6, 1.5], [15.4, 6, -1.5]][i]; if (q) { o.x = q[0]; o.z = q[1]; o.ry = q[2]; } });
  const C = {
    lobby: t => { const a = Math.sin(t * .07) * .55; return { p: [-4.9 + a * 1.6, 1.78 + Math.sin(t * .05) * .15, 8.4], t: [-3.9 + a * 2.1, 3.0, -8], f: 47, fo: 9.4, b: .03 }; },
    back: t => ({ p: [Math.sin(t * .1) * 1.6, 3.4 - t * .03, 16 - t * .16], t: [0, 4.5, -9], f: 48 }), pot: t => ({ p: [3.4 - t * .22, 1.35 + t * .05, -3.4 + t * .1], t: [0, 3.9, -9.4], f: 50 }), pot2: t => ({ p: [-2.7 + t * .12, 4.6, -5.0], t: [.1, 4.3, -9.2], f: 40 }), faces: t => ({ p: [-4.6 + t * .34, 1.95, -5.2], t: [.4 + t * .1, 1.15, 3], f: 44, fo: 4.6, b: .08 }), high: t => ({ p: [-7 + t * .3, 8.6, -7], t: [0, .4, 4.6], f: 50 }), wide: t => ({ p: [6.8 - t * .1, 2.5, -6.6], t: [-1.2, 1.5, 4], f: 50, fo: 8, b: .04 }),
    one: o => t => { const a = Math.sin(t * .5 + o.v * 6) * .1; return { p: [o.x + .55 - t * .07, 1.5, o.z - 2.15 + t * .05], t: [o.x + .34, 1.36, o.z], f: 40, fo: 2.15, b: .3 }; },
  };
  const show = {
    set: 'gym', form, C,
    enter(m) { mode = m; S.X.pot.place(POT); guards(); },
    lobby() { const P = s().P; cast.all((o, k) => { const p = P[k - 1]; o.vis = !!p; if (p) { cast.look(o, { n: 0, pin: PINS[p.c].c, fear: 0 }); } }); this.seats(true); shown = { n: P.length, pot: 0 }; S.X.pot.set([]); board(P.length, 0); cam.cut(C.lobby, 'lobby'); },
    seats(snap) { const n = s().P.length; for (let k = 1; k <= 8; k++) { const o = M[k], p = s().P[k - 1]; if (!p) { o.vis = false; continue; } const w = Math.ceil(n / 2), r = n > 4 && k > w ? 1 : 0, m = n > 4 ? (r ? n - w : w) : n, x = .2 + ((r ? k - w - 1 : k - 1) - (m - 1) / 2) * 1.05 + r * .5, z = 1.3 - r * 1.05; cast.look(o, { n: 0, pin: PINS[p.c].c }); if (!o.vis || snap) { o.vis = true; if (snap) { o.x = x; o.z = z; o.ry = 0; } else { o.x = x + 7; o.z = z - 3; o.ry = -1.2; } } if (Math.hypot(o.x - x, o.z - z) > .05) o.go = { x, z, v: 1.9, ry: 0 }; } board(n, 0); },
    crowd() { cast.all(o => cast.look(o, { n: o.i + 1 })); cast.pins(s().P); form(true); board(100, 0); S.X.pot.set([]); },
    potIs(k) { const L = s().out.slice(0, k); S.X.pot.set(L); shown = { n: 100 - L.length, pot: L.length * PER }; board(shown.n, shown.pot); },
    // Balls fall in one by one while the scoreboard counts.
    count(from) { const L = s().out.slice(from), gap = Math.min(.42, 4.6 / Math.max(1, L.length)); L.forEach((n, j) => cues.at(1.1 + j * gap, () => { S.X.pot.drop(n); shown.n = 100 - from - j - 1; shown.pot = (from + j + 1) * PER; board(shown.n, shown.pot); if (gap > .07 || j % 2 === 0) cues.at(.5, () => A.sfx('plink', n)); X.hud.pot(shown.pot, shown.n); })); return 1.1 + L.length * gap; },
    frame(dt, t) { if (mode === 'lobby') { cast.all((o, k) => { if (o.vis) walk(o, dt, q => { face(q, 0, dt); const w = (t * .35 + q.v * 5) % 6; w < .9 && q.v > .3 ? POSE.clap(q, t, q.v) : POSE.stand(q, t, q.v); }); }); } else cast.all(o => { if (!o.vis || effect(o, dt)) return; walk(o, dt, q => { face(q, q.look == null ? PI : q.look, dt, 3); if (q.act === 'cheer') POSE.cheer(q, t, q.v); else if (q.act === 'shock') POSE.shock(q, t, q.v); else POSE.stand(q, t, q.v); }); }); cast.G.forEach(o => { if (o.vis) guard(o, t, o.v); }); },
    act(f) { cast.all((o, k) => { o.act = f ? f(o, k) : ''; }); }, looks(f) { cast.all((o, k) => { o.look = f ? f(o, k) : null; }); }, player: me,
  }; return show;
}
