// Computer players for Classic. They see what everybody at the table can see, and they want a fair price.
import { PLACES, SETS, SPACES, N, FEE } from './data.js'; import { BOTS } from '../cards.js';
const AWAY = { risk: .1, greed: .85, deal: 1.25, away: 1 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), WAYS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1], RAIL = [0, 185, 450, 780, 1180], WIRE = [0, 130, 320];
const who = p => BOTS.find(b => b.n === p.bot) || AWAY;
// About how many trips around the board are left in this game.
const laps = G => { const s = G.s; return s.limit ? clamp((s.limit - s.clock) / (G.alive().length * 40), .3, 5) : 5; };
// What owning a whole district is worth to someone with that much cash: rent from everybody else, if they can afford to build.
const boon = (G, d, cash) => { const c = SETS[d].c.map(k => PLACES[k]), rent = c.reduce((a, q) => a + q.rent[3], 0), foes = G.alive().length - 1; return c[0].price + foes * .07 * rent * laps(G) * clamp(cash / (9 * c[0].up), .25, 1); };
// Everything player j would have if they owned just the places own() says, with that much cash.
export const estate = (G, j, own, cash) => {
  const O = G.s.O; let v = cash; for (let d = 0; d < 8; d++) { const L = SETS[d].c.filter(own), n = L.length; if (!n) continue; const price = L.reduce((a, k) => a + PLACES[k].price - (O[k].m ? G.half(k) : 0), 0); v += d === 6 ? RAIL[n] - L.reduce((a, k) => a + (O[k].m ? 90 : 0), 0) : d === 7 ? WIRE[n] - L.reduce((a, k) => a + (O[k].m ? 70 : 0), 0) : n === 3 ? price + boon(G, d, cash) : n === 2 ? price * 1.2 + boon(G, d, cash) * .12 : price; } return v;
};
// How much better (or worse) off player i is after a trade, counting what the other side could do to them with it.
export const swing = (G, i, j, get, give) => {
  const O = G.s.O, P = G.s.P, mine = k => O[k].o === i, his = k => O[k].o === j, m2 = k => mine(k) && !give.c.includes(k) || get.c.includes(k), h2 = k => his(k) && !get.c.includes(k) || give.c.includes(k), ci = P[i].cash + get.cash - give.cash, cj = P[j].cash - get.cash + give.cash; let v = estate(G, i, m2, ci) - estate(G, i, mine, P[i].cash) + (get.keep - give.keep) * 45, foes = G.alive().length - 1;
  // Helping someone finish a district costs you. The longer the evening gets, the less anybody minds.
  for (let d = 0; d < 6; d++) if (SETS[d].c.every(h2) && !SETS[d].c.every(his)) v -= boon(G, d, cj) * 1.15 / foes * clamp(1 - (G.s.clock - 1500) / 4500, .3, 1); if (ci < 120) v -= (120 - ci) * .8; return v;
};
// Cash worth keeping for the rent that could come up on the next roll or two.
const cushion = (G, i, b) => { const s = G.s, at = s.P[i].at; let avg = 0, top = 0; for (let n = 2; n < 13; n++) { const q = SPACES[(at + n) % N]; if (q.k !== 'place') continue; const o = s.O[q.c].o; if (o < 0 || o === i) continue; const r = G.rentOf(q.c, n); avg += r * WAYS[n] / 36; top = Math.max(top, r); } return Math.max(50, Math.min(700, avg * 1.6 + top * .3)) * (1.35 - b.risk * .7); };
// What a place on the market is worth to player i, including keeping it away from someone who needs it.
const want = (G, i, c) => { const O = G.s.O, cash = G.s.P[i].cash; let v = estate(G, i, k => O[k].o === i || k === c, cash) - estate(G, i, k => O[k].o === i, cash); const d = PLACES[c].d; if (d < 6) for (const j of G.alive()) if (j !== i && G.has(j, d) === 2) v += boon(G, d, G.s.P[j].cash) * .4; return v; };
export function think(G, i, dt) {
  const s = G.s, p = s.P[i], b = who(p), r = G.rnd, act = m => G.act(i, m), later = (a, c = 0) => { p.bt = a + r() * c; }; if (p.bk !== s.n) { p.bk = s.n; p.plan = -1; p.bt = { roll: .5 + r() * .7, buy: 1.5 + r() * 1.2, auction: .9 + r() * 2.4, debt: 1.6 + r(), card: 5.2 }[s.ph] || 9e9; if (b.away) p.bt += s.ph === 'roll' ? 2 : 1; }
  p.bt -= dt; if (p.bt <= 0) { p.bt = 9e9; decide(); if (s.ph === 'end' || p.out) return; }
  p.bm = (p.bm == null ? 3 + r() * 4 : p.bm) - dt; if (p.bm <= 0) { p.bm = .7 + r() * .9; if (!['dice', 'move', 'card', 'intro', 'bust', 'auction'].includes(s.ph) && !(s.ph === 'debt' && s.owe[0].from === i)) manage(); }
  function decide() {
    const cash = p.cash; switch (s.ph) {
      case 'roll': { if (s.turn !== i) return; if (p.jail) { // out quickly while there is still something to buy; later, Security is the cheapest hotel in town
          const open = s.O.filter(x => x.o < 0).length, risky = cushion(G, i, b) > 260; if ((open > 5 || !risky) && p.jail < 3 || p.jail === 3) { if (p.keep.length) return act({ a: 'keep' }); if (open > 5 && cash > FEE + 150) return act({ a: 'fee' }); } }
        act({ a: 'roll', v: .35 + r() * .5 }); break; }
      case 'card': if (s.card.i === i) act({ a: 'ok' }); break;
      case 'buy': { if (s.turn !== i) return; const c = s.show.c, cost = PLACES[c].price, v = want(G, i, c), left = cash - cost, keep = Math.max(cushion(G, i, b) * .5, 90 + 130 * (1.3 - b.greed)); if (left < 0) { if (v > cost * 2 && G.most(i) > cost + 80 && !b.away) { G.raise(i, cost); act({ a: p.cash >= cost ? 'buy' : 'pass' }); } else act({ a: 'pass' }); return; } act({ a: left >= keep || v > cost * 1.6 ? 'buy' : 'pass' }); break; }
      case 'auction': { const q = s.auc; if (q.out.includes(i)) return; if (q.by === i) return later(.8, 1.2); if (p.plan < 0) { const v = want(G, i, q.c); p.plan = Math.max(0, Math.min(cash - cushion(G, i, b) * (v > PLACES[q.c].price * 1.8 ? .25 : .6), v * (.72 + r() * .3) * (b.greed + .1))); } const gap = p.plan - q.bid; if (gap < 10) return act({ a: 'out' }); act({ a: 'bid', n: q.n, up: gap > 220 && r() < .5 ? 100 : gap > 70 && r() < .75 ? 50 : 10 }); later(.9, 1.7); break; }
      case 'debt': { const d = s.owe[0]; if (d.from !== i) return; if (!G.raise(i, d.amt)) act({ a: 'bust' }); break; }
    }
  }
  // Someone whose phone went to sleep only gets their turns covered. Trades wait for them, and nobody spends their money on stars unless they've been gone a while.
  function manage() {
    if (b.away && !(p.awol > 90)) return; const o = !b.away && s.offers.find(q => q.to === i && q.st === 'open'); if (o) { // think it over for a moment, then answer. A near miss from a person gets a price.
      if (o.t < 1.6 + r() * 1.5) return; const v = swing(G, i, o.from, o.give, o.get), size = o.give.cash + o.get.cash + [...o.give.c, ...o.get.c].reduce((a, k) => a + PLACES[k].price, 0), need = (15 + size * .04) * b.deal; act({ a: 'answer', id: o.id, y: v >= need });
      if (v < need && !s.P[o.from].bot && s.P[o.from].on && !o.back) { const more = Math.ceil((need - v) * 1.08 / 10) * 10, give = { ...o.get }, get = { ...o.give, cash: o.give.cash + more }; if (give.cash) { const cut = Math.min(give.cash, more); give.cash -= cut; get.cash -= cut; } if (more < 1600 && get.cash <= G.spare(o.from) && (get.c.length || give.c.length)) { act({ a: 'offer', to: o.from, give, get }); const q = s.offers[s.offers.length - 1]; if (q.from === i) q.back = 1; } } return; }
    const cash = G.spare(i), keep = cushion(G, i, b), L = G.mine(i), ripe = L.filter(k => !G.canBuild(i, k)).map(k => { const c = PLACES[k], l = s.O[k].l; return { k, v: (c.rent[l + 1] - c.rent[l]) / c.up * (l < 3 ? 1.6 : 1) }; }).sort((a, c) => c.v - a.v)[0];
    if (ripe && cash - PLACES[ripe.k].up >= keep) { act({ a: 'build', k: ripe.k }); p.bm = .45 + r() * .4; return; } if (b.away) return;
    const pawned = L.filter(k => s.O[k].m).sort((a, c) => (G.full(i, PLACES[c].d) ? 1 : 0) - (G.full(i, PLACES[a].d) ? 1 : 0) || PLACES[c].price - PLACES[a].price)[0]; if (pawned != null && cash - G.lift(pawned) >= keep + (G.full(i, PLACES[pawned].d) ? 0 : 160)) return act({ a: 'unmort', k: pawned }); if (s.clock > (p.nx || 0) && s.O.filter(x => x.o < 0).length < 4) { p.nx = s.clock + (p.nx ? 70 + r() * 80 : 30 + r() * 120); propose(cash, keep); }
  }
  // Look for places that would finish a district, or get closer to one, and work out what their owner might take for them.
  function propose(cash, keep) {
    let best = null; for (let d = 0; d < 6; d++) {
      const n = G.has(i, d); if (!n || n === 3) continue; const rest = SETS[d].c.filter(k => s.O[k].o !== i && s.O[k].o >= 0); if (rest.length + n < 3) continue;
      const goals = rest.map(k => [k]); if (rest.length === 2 && s.O[rest[0]].o === s.O[rest[1]].o) goals.push(rest); for (const L of goals) {
        const j = s.O[L[0]].o, hum = !s.P[j].bot && s.P[j].on, key = L.join() + ':' + j; if (p.no[key] > s.lap || hum && s.offers.some(o => o.to === j && o.st === 'open')) continue;
        const mine = G.mine(i).filter(k => PLACES[k].d !== d && G.bare(PLACES[k].d) && !(PLACES[k].d < 6 && G.full(i, PLACES[k].d))), sides = [[], ...mine.map(k => [k])]; if (mine.length < 7) mine.forEach((a, x) => mine.slice(x + 1).forEach(c => sides.push([a, c])));
        for (const c of sides) { const get = { cash: 0, c: L, keep: 0 }, give = { cash: 0, c, keep: 0 }, size = [...L, ...c].reduce((a, k) => a + PLACES[k].price, 0), ask = (15 + size * .05) * (hum ? 1.6 : 1.2); let pay = 0, h = swing(G, j, i, give, get); for (let t = 0; t < 5 && h < ask; t++) { pay += Math.ceil((ask - h) / 10) * 10; h = swing(G, j, i, { ...give, cash: pay }, get); } if (h < ask || pay > cash - keep * .6) continue; if (pay) give.cash = pay; else { const extra = Math.min(Math.floor((h - ask) * .4 / 10) * 10, G.spare(j) - 150); if (extra >= 20) get.cash = extra; } const v = swing(G, i, j, get, give); if (v > (25 + size * .05) * b.deal && (!best || v > best.v)) best = { v, j, key, give, get }; }
      }
    }
    if (best) { p.no[best.key] = s.lap + 6; act({ a: 'offer', to: best.j, give: best.give, get: best.get }); }
  }
}
