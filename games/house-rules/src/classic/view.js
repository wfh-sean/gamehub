// What a phone gets to see in a Classic game. Everything is on the table, so everybody sees the same things, except trades that are not theirs.
import { SETS } from './data.js'; import { POT } from './engine.js';
export function view(G, i, extra = {}) {
  const s = G.s, P = s.P, ph = s.ph, live = !P[i].out, v = { mode: 'classic', ph, n: s.n, remaining: +Math.max(0, s.T).toFixed(1), T0: s.T0, i, turn: s.turn, P: P.map((p, j) => ({ n: p.n, c: p.c, b: p.bot ? 1 : 0, off: p.on ? 0 : 1, cash: p.cash, at: p.at, jail: p.jail, keep: p.keep.length, out: p.out, w: ph === 'end' ? 0 : G.worth(j) })), ...extra };
  if (ph === 'end') return { ...v, over: s.over };
  Object.assign(v, { O: s.O.map(x => [x.o, x.l, x.m]), dbl: s.dbl, dice: s.dice, pot: s.jack ? s.pot : -1, bank: [s.bank.st, s.bank.top], left: s.limit ? Math.max(0, Math.ceil((s.limit - s.clock) / 60)) : -1, limit: s.limit / 60, final: s.final ? 1 : 0, heat: s.heat, log: s.log.slice(-7), show: s.show });
  // Why a star can or can't be added or sold, for the districts this player owns in full.
  if (live) { v.can = {}; for (let d = 0; d < 6; d++) if (G.full(i, d)) SETS[d].c.forEach(c => { v.can[c] = [G.canBuild(i, c), G.canSell(i, c)]; }); v.offers = s.offers.filter(o => o.to === i && o.st === 'open' || o.from === i).slice(-5).map(o => ({ id: o.id, from: o.from, to: o.to, give: o.give, get: o.get, st: o.st, back: o.back ? 1 : 0 })); v.spare = G.spare(i); }
  if (ph === 'auction' || ph === 'sold') { const a = s.auc; v.auc = { c: a.c, bid: a.bid, by: a.by, n: a.n, out: a.out.includes(i) ? 1 : 0, left: P.filter((p, j) => !p.out && !a.out.includes(j)).length }; }
  if (ph === 'card') v.card = s.card; if (ph === 'move') v.mv = { i: s.mv.i, n: s.mv.n, to: s.mv.to };
  if (ph === 'debt') { const d = s.owe[0]; v.owe = { from: d.from, to: d.to, amt: d.amt, pot: d.to === POT ? 1 : 0, most: G.most(d.from) }; } return v;
}
