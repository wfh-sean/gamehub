// Classic rules: one turn at a time, two dice, buy or auction, rent, stars, trades, last one standing.
// Everything about a game is plain data in s, so it can be saved at any moment and picked up another day.
import { PLACES, SETS, SPACES, N, START, LATER, PAYDAY, FEE, TAX, STARS, TOPS, GUARD, RIDE, BILL } from './data.js'; import { DECKS, card } from './cards.js'; import { BOTS } from '../cards.js'; import { think } from './bots.js';
export const BANK = -1, POT = -2;
// How long to play. Seconds of real play; 0 means until one player is left.
export const LIMITS = { 45: 2700, 60: 3600, 90: 5400, 0: 0 };
export const fresh = (seed = Math.random() * 1e9 | 0) => ({ v: 2, mode: 'classic', ph: 'lobby', r: seed, P: [], O: PLACES.map(() => ({ o: -1, l: 0, m: 0 })), bank: { st: STARS, top: TOPS }, pot: 0, jack: 1, limit: LIMITS[60], fill: 4, pace: 1, turn: 0, first: 0, lap: 0, turns: 0, clock: 0, final: 0, heat: 1, dbl: 0, again: 0, dice: [1, 1], mv: null, show: null, card: null, auc: null, q: [], owe: [], offers: [], deck: { alley: [], lucky: [] }, log: [], ln: 0, gone: 0, mint: 0, n: 0, T: 0, T0: 1, age: 0, over: null });
// "Until one is left" can't go on forever: after 90 minutes every rent doubles, and again every 20 minutes after that.
// Three hours in, it's the last round no matter what.
const HEAT = [5400, 1200], LATE = 10800;
// How long one hop takes: a normal roll strolls, a trip around the board hurries.
export const hopT = n => Math.min(.23, 2.8 / Math.max(1, Math.abs(n))), moveT = n => .4 + Math.abs(n) * hopT(n);
const GET = { cash: 0, c: [], keep: 0 }, MOVING = ['dice', 'move', 'card'];
export function Game(s, say = () => { }) {
  const G = { s }, { P, O } = s;
  const rnd = G.rnd = () => { s.r = s.r + 0x6D2B79F5 | 0; let t = Math.imul(s.r ^ s.r >>> 15, 1 | s.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, int = n => Math.floor(rnd() * n), mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const live = G.live = i => !!P[i] && !P[i].out, alive = G.alive = () => P.map((_, i) => i).filter(live), away = i => P[i].bot || !P[i].on;
  // ---- who owns what ---------------------------------------------------------------------------------------
  const mine = G.mine = i => O.map((x, k) => x.o === i ? k : -1).filter(k => k >= 0), has = G.has = (i, d) => SETS[d].c.filter(k => O[k].o === i).length, full = G.full = (i, d) => has(i, d) === SETS[d].c.length, bare = G.bare = d => SETS[d].c.every(k => !O[k].l);
  const half = G.half = k => Math.floor(PLACES[k].price / 2), lift = G.lift = k => Math.ceil(half(k) * 1.1), worth = G.worth = i => P[i].cash + mine(i).reduce((a, k) => a + (O[k].m ? half(k) : PLACES[k].price) + O[k].l * PLACES[k].up, 0);
  // What the player could scrape together by selling every star and mortgaging everything.
  G.most = i => P[i].cash + mine(i).reduce((a, k) => a + (O[k].m ? 0 : half(k)) + O[k].l * PLACES[k].up / 2, 0);
  const spare = G.spare = i => P[i].cash - (s.ph === 'auction' && s.auc.by === i ? s.auc.bid : 0); // the top bid in an auction is spoken for
  const rentOf = G.rentOf = (k, sum = 7) => { const c = PLACES[k], x = O[k]; if (x.o < 0 || x.m) return 0; return s.heat * (c.k === 'station' ? RIDE[has(x.o, 6)] : c.k === 'util' ? sum * BILL[has(x.o, 7)] : x.l ? c.rent[x.l] : c.rent[0] * (full(x.o, c.d) ? 2 : 1)); };
  const note = (k, d = {}) => { s.log.push({ n: ++s.ln, k, ...d }); if (s.log.length > 14) s.log.shift(); };
  // ---- money -----------------------------------------------------------------------------------------------
  // The only place cash changes hands. s.mint is what the bank has handed out so far: all cash plus the Jackpot always adds up to it.
  const hand = (from, to, amt, why, c) => {
    if (from >= 0) { P[from].cash -= amt; if (why === 'rent') { P[from].st.paid += amt; if (amt > P[from].st.worst) P[from].st.worst = amt; } } else if (from === POT) s.pot -= amt; else s.mint += amt;
    if (to >= 0) { P[to].cash += amt; if (why === 'rent') P[to].st.rent += amt; } else if (to === POT) s.pot += amt; else s.mint -= amt;
    say('cash', { from, to, amt, why, c });
  };
  // Paid in full, or not at all: then it is a debt, and the game waits until it is settled.
  const pay = (from, to, amt, why, c) => { amt = Math.round(amt); if (amt <= 0) return; if (to === POT && !s.jack) to = BANK; if (from < 0 || P[from].cash >= amt && !s.owe.some(d => d.from === from)) return hand(from, to, amt, why, c); s.owe.push({ from, to, amt, why, c }); };
  const gain = (i, k) => { const d = PLACES[k].d; if (d < 6 && full(i, d)) { note('set', { i, d }); say('set', { i, d }); } }, give = (k, i) => { O[k].o = i; if (i >= 0) gain(i, k); };
  // ---- the shape of a turn ---------------------------------------------------------------------------------
  // Decisions follow the timer setting; things to watch only speed up on Fast.
  const go = (ph, T, watch) => { s.ph = ph; s.T = s.T0 = T * (watch ? s.pace < 1 ? .8 : 1 : s.pace); s.age = 0; s.n++; P.forEach(p => { p.ok = 0; }); say('ph', { ph }); };
  const show = (k, T, d) => { s.show = { k, i: s.turn, ...d }; go('land', T, 1); say('show', s.show); };
  // Over when one is left, or when the last real person is out: nobody wants to watch computers finish.
  const done = () => alive().length < 2 || s.hum && !P.some(p => !p.bot && !p.out);
  G.start = () => {
    s.hum = P.some(p => !p.bot) ? 1 : 0;
    while (P.length < Math.min(8, s.fill)) { const n = P.length; G.addBot(); if (P.length === n) break; }
    s.first = s.turn = int(P.length); P.forEach((p, i) => Object.assign(p, { cash: START + LATER * ((i - s.first + P.length) % P.length), at: 0, jail: 0, keep: [], out: 0, miss: 0, no: {}, st: { turns: 0, laps: 0, rent: 0, paid: 0, worst: 0, built: 0, deals: 0, won: 0, jail: 0, jack: 0, dbl: 0 } }));
    s.mint = P.reduce((a, p) => a + p.cash, 0); for (const d in s.deck) s.deck[d] = mix(DECKS[d].L.map((_, i) => i)); s.lap = 1; go('intro', 6, 1); say('intro', { i: s.first });
  };
  const begin = i => { s.turn = i; s.dbl = s.again = 0; s.turns++; P[i].st.turns++; ready(); };
  const ready = () => { const p = P[s.turn]; s.show = s.card = s.mv = null; s.again = 0; go('roll', p.miss > 1 ? 7 : 20); say('turn', { i: s.turn, dbl: s.dbl, jail: p.jail }); };
  const toss = (i, v = .6) => { s.dice = [1 + int(6), 1 + int(6)]; go('dice', 2.15, 1); say('dice', { i, d: s.dice, v }); };
  const thrown = () => {
    const i = s.turn, p = P[i], [a, b] = s.dice, two = a === b; if (two) p.st.dbl++;
    if (p.jail) {
      if (two) { p.jail = 0; note('free', { i }); say('free', { i, how: 'dbl' }); return walk(a + b); }
      if (p.jail < 3) { p.jail++; return show('stuck', 2.2); }
      p.jail = 0; note('free', { i }); say('free', { i, how: 'fee' }); s.q.push({ k: 'walk', n: a + b }); pay(i, POT, FEE, 'fee'); return run();
    }
    if (two && ++s.dbl > 2) return lock(i, 'dbl'); s.again = two ? 1 : 0; if (two) say('double', { i, n: s.dbl }); walk(a + b);
  };
  const walk = (n, o = {}) => { const i = s.turn, from = P[i].at; s.mv = { i, from, n, to: ((from + n) % N + N) % N, pay: n > 0 && from + n >= N ? 1 : 0, ...o }; go('move', moveT(n), 1); say('move', s.mv); };
  const arrive = () => { const m = s.mv, p = P[m.i]; p.at = m.to; if (m.pay) { p.st.laps++; hand(BANK, m.i, PAYDAY, 'payday'); } land(m.near); };
  const land = near => {
    const i = s.turn, at = P[i].at, sp = SPACES[at], sum = s.dice[0] + s.dice[1];
    if (sp.k === 'place') {
      const c = sp.c, x = O[c]; if (x.o < 0) { if (G.most(i) < PLACES[c].price) { s.q.unshift({ k: 'auction', c }); return show('poor', 2, { c }); } s.show = { k: 'buy', i, c }; go('buy', P[i].miss > 1 ? 7 : 25); return say('sale', { i, c }); } if (x.o === i) return show('own', 1.3, { c }); if (x.m) return show('mort', 2, { c, j: x.o });
      const amt = near === 'station' ? rentOf(c) * 2 : near === 'util' ? sum * BILL[2] * s.heat : rentOf(c, sum), j = x.o; note('rent', { i, j, a: amt, c }); show('rent', amt < 200 ? 2.7 : 3.6, { c, j, amt, l: x.l, x2: near ? 1 : 0 }); return pay(i, j, amt, 'rent', c);
    }
    if (sp.k === 'alley' || sp.k === 'lucky') { const id = s.deck[sp.k].shift(); s.card = { i, deck: sp.k, id }; s.show = null; note('card', { i, deck: sp.k, id }); go('card', 8); return say('card', s.card); }
    if (sp.k === 'tax') { note('tax', { i, a: TAX }); show('tax', 2.4, { amt: TAX }); return pay(i, POT, TAX, 'tax'); }
    if (sp.k === 'jackpot') { const amt = s.jack ? s.pot : 0; if (amt) { P[i].st.jack += amt; note('jack', { i, a: amt }); } show('jackpot', amt ? 4 : 2, { amt }); return pay(POT, i, amt, 'jackpot'); }
    if (sp.k === 'beep') return lock(i, 'beep'); show(sp.k, 1.4);
  };
  const lock = (i, why) => { const p = P[i], from = p.at; p.jail = 1; p.at = GUARD; p.st.jail++; s.again = 0; s.show = { k: 'jail', i, why, from }; note('jail', { i, why }); go('jail', 3.2, 1); say('jail', s.show); };
  // Do what the card on the table says.
  const play = () => {
    const { i, deck, id } = s.card, p = P[i], d = card(s.card).do; if (d.keep) { p.keep.push(deck); return show('kept', 1.4); } s.deck[deck].push(id);
    if (d.go != null) return walk((d.go - p.at + N) % N || N); if (d.back) return walk(-d.back); if (d.jail) return lock(i, 'card');
    if (d.near) { let n = 1; for (; n < N; n++) { const q = SPACES[(p.at + n) % N]; if (q.k === 'place' && PLACES[q.c].k === d.near) break; } return walk(n, { near: d.near }); }
    let amt = d.cash || 0; if (d.pay) amt = -d.pay; if (d.fix) amt = -mine(i).reduce((a, k) => a + (O[k].l === 5 ? d.fix[1] : O[k].l * d.fix[0]), 0); if (d.each) amt = d.each * (alive().length - 1);
    show('carded', 1.7, { amt }); if (d.each) alive().forEach(j => { if (j !== i) d.each > 0 ? pay(j, i, d.each, 'each') : pay(i, j, -d.each, 'each'); }); else amt > 0 ? pay(BANK, i, amt, 'card') : pay(i, POT, -amt, 'card');
  };
  // What comes next: settle debts, then whatever is waiting in line, then the end of the turn.
  const run = () => {
    if (s.owe.length) return owing(); s.auc = null; const t = s.q.shift(); if (t && t.k === 'auction') return O[t.c].o < 0 ? open(t.c) : run(); if (t && t.k === 'walk') return live(s.turn) ? walk(t.n) : run();
    const i = s.turn, p = P[i]; if (!live(i)) return next(); if (s.again && !p.jail) return ready();
    // Offer to build before the dice move on. Whoever says no isn't asked again until they have more to spend.
    if (!away(i) && p.miss < 2 && (p.nope == null || p.cash >= p.nope + 100) && mine(i).some(k => !canBuild(i, k) && p.cash >= PLACES[k].up)) { s.show = null; go('act', 25); return say('act', { i }); } next();
  };
  const next = () => {
    let j = s.turn, over = false; do { j = (j + 1) % P.length; if (j === s.first) over = true; } while (!live(j)); // everybody has had a turn once it comes back around to whoever went first
    if (over) { s.lap++; if (s.final && s.lap > s.final) return finale(); if (s.clock >= (s.limit || LATE) && !s.final) { s.final = s.lap; note('last'); say('last', {}); } }
    if (!s.limit && s.clock >= HEAT[0]) { const x = 2 ** Math.min(6, 1 + Math.floor((s.clock - HEAT[0]) / HEAT[1])); if (x > s.heat) { s.heat = x; note('heat', { x }); say('heat', { x }); } } begin(j);
  };
  // ---- auctions --------------------------------------------------------------------------------------------
  const open = c => { s.auc = { c, bid: 0, by: -1, n: 0, out: P.map((p, i) => i).filter(i => !live(i) || P[i].cash < 10) }; s.show = null; go('auction', 13); say('auction', { c }); };
  const hammer = () => { const a = s.auc; if (a.by >= 0) { hand(a.by, BANK, a.bid, 'auction', a.c); P[a.by].st.won++; note('won', { i: a.by, c: a.c, a: a.bid }); } else note('nosale', { c: a.c }); go('sold', a.by >= 0 ? 3 : 2.2, 1); say('sold', { c: a.c, i: a.by, bid: a.bid }); if (a.by >= 0) give(a.c, a.by); };
  // ---- debts and going broke -------------------------------------------------------------------------------
  const owing = () => { const d = s.owe[0]; if (!d) return run(); if (!live(d.from) || d.to >= 0 && !live(d.to)) { s.owe.shift(); return owing(); } if (P[d.from].cash >= d.amt) return settle(); s.show = null; go('debt', 75); say('short', { ...d }); };
  const settle = () => { const d = s.owe.shift(); hand(d.from, d.to, d.amt, d.why, d.c); say('settled', d); owing(); };
  const bust = i => {
    const p = P[i], d = s.owe.find(q => q.from === i), to = d && d.to >= 0 && live(d.to) ? d.to : -1, L = mine(i); L.forEach(k => { const x = O[k], up = PLACES[k].up; if (x.l) { hand(BANK, i, x.l * up / 2, 'sell'); x.l === 5 ? s.bank.top++ : s.bank.st += x.l; x.l = 0; } });
    if (p.cash) hand(i, to >= 0 ? to : s.jack ? POT : BANK, p.cash, 'bust'); p.out = ++s.gone; p.jail = 0; s.owe = s.owe.filter(q => q.from !== i && q.to !== i); s.offers.forEach(o => { if (o.st === 'open' && (o.from === i || o.to === i)) o.st = 'dead'; });
    p.keep.forEach(k => to >= 0 ? P[to].keep.push(k) : back(k)); p.keep = []; note('bust', { i, j: to }); s.show = { k: 'bust', i, j: to, c: L.length }; const last = done();
    L.forEach(k => { if (to >= 0) give(k, to); else { O[k] = { o: -1, l: 0, m: 0 }; if (!last) s.q.push({ k: 'auction', c: k }); } }); go('bust', last ? 4 : 5, 1); say('bust', { i, to, L, last });
  };
  const back = deck => s.deck[deck].push(DECKS[deck].L.findIndex(c => c.do.keep)); // a get-out card goes to the bottom of its deck
  // Sell and mortgage for someone until they can pay. Lone places go first, the best casinos last.
  G.raise = (i, need) => {
    for (let n = 0; n < 200 && P[i].cash < need; n++) {
      const w = need - P[i].cash, L = mine(i), loose = L.filter(k => !O[k].m && bare(PLACES[k].d)), odd = loose.filter(k => PLACES[k].d > 5 || !full(i, PLACES[k].d)), pick = A => A.slice().sort((a, b) => half(a) - half(b)).find(k => half(k) >= w) ?? A.sort((a, b) => half(b) - half(a))[0]; let k = pick(odd); if (k != null) { mort(i, k); continue; }
      const built = L.filter(q => O[q].l && O[q].l === Math.max(...SETS[PLACES[q].d].c.map(z => O[z].l))).sort((a, b) => (PLACES[a].rent[O[a].l] - PLACES[a].rent[O[a].l - 1]) / PLACES[a].up - (PLACES[b].rent[O[b].l] - PLACES[b].rent[O[b].l - 1]) / PLACES[b].up);
      k = pick(loose); if (k != null) { mort(i, k); continue; } if (!built.length) break; const b = built.find(q => !canSell(i, q)); b != null ? sell(i, b) : strip(i, PLACES[built[0]].d);
    } return P[i].cash >= need;
  };
  // ---- the end ---------------------------------------------------------------------------------------------
  const finale = () => {
    s.owe = []; s.q = []; const rows = P.map((p, i) => { const M = mine(i), places = M.reduce((a, k) => a + (O[k].m ? half(k) : PLACES[k].price), 0), stars = M.reduce((a, k) => a + O[k].l * PLACES[k].up, 0); return { i, cash: p.cash, places, stars, total: p.cash + places + stars, out: p.out }; }).sort((a, b) => !a.out - !b.out ? !b.out - !a.out : a.out ? b.out - a.out : b.total - a.total);
    const top = f => { const v = P.map(f), m = Math.max(...v); return m > 0 && v.filter(x => x === m).length === 1 ? { i: v.indexOf(m), v: m } : 0; }, seen = {}, aw = [['Biggest Landlord', 'collected {$} in rent', top(p => p.st.rent), 1], ['Best Customer', 'paid {$} in rent', top(p => p.st.paid), 1], ['Hard Hat', 'added {v} stars', top(p => p.st.built), 3], ['Big Talker', 'closed {v} trades', top(p => p.st.deals), 2], ['Frequent Guest', 'saw Security {v} times', top(p => p.st.jail), 2], ['Gavel Fever', 'won {v} auctions', top(p => p.st.won), 2], ['Bucket List', 'took {$} from the Jackpot', top(p => p.st.jack), 1], ['Hot Dice', 'rolled doubles {v} times', top(p => p.st.dbl), 4], ['That Hurt', 'paid {$} in one night', top(p => p.st.worst), 150], ['Regular', 'passed the sign {v} times', top(p => p.st.laps), 3]];
    const awards = aw.filter(a => a[2] && a[2].v >= a[3]).filter(a => { const n = seen[a[2].i] = (seen[a[2].i] || 0) + 1; return n < 2; }).slice(0, 5).map(a => ({ n: a[0], t: a[1].replace('{v}', a[2].v).replace('{$}', '$' + a[2].v.toLocaleString('en-US')), i: a[2].i }));
    s.over = { rows, awards, how: alive().length < 2 ? 'last' : done() ? 'bots' : 'time' }; go('end', 9999, 1); say('end', {});
  };
  G.finale = () => { if (!['lobby', 'end'].includes(s.ph)) finale(); };
  // ---- building, selling, mortgages ------------------------------------------------------------------------
  const levels = d => SETS[d].c.map(k => O[k].l);
  // An empty answer means yes. Anything else is the reason, in words for the phone.
  const canBuild = G.canBuild = (i, k) => { const c = PLACES[k], x = O[k]; if (x.o !== i || c.k !== 'casino') return 'You can’t build here'; if (!full(i, c.d)) return 'Needs all three'; if (SETS[c.d].c.some(q => O[q].m)) return 'Pay off the mortgages first'; if (x.l > 4) return 'Five stars. That’s the top'; if (x.l > Math.min(...levels(c.d))) return 'Bring the others up first'; if (x.l < 4 && !s.bank.st) return 'The bank is out of stars'; if (x.l === 4 && !s.bank.top) return 'No five-star signs left'; return ''; };
  const canSell = G.canSell = (i, k) => { const c = PLACES[k], x = O[k]; if (x.o !== i || !x.l) return 'Nothing to sell'; if (x.l < Math.max(...levels(c.d))) return 'The others have more stars. Sell those first'; if (x.l === 5 && s.bank.st < 4) return 'The bank is short on stars. Sell all three down.'; return ''; };
  const build = (i, k) => { if (MOVING.includes(s.ph)) return 'Wait for the piece to land.'; const e = canBuild(i, k), x = O[k], up = k in O && PLACES[k].up; if (e) return e + '.'; if (spare(i) < up) return 'Not enough cash.'; hand(i, BANK, up, 'build', k); if (++x.l === 5) { s.bank.top--; s.bank.st += 4; } else s.bank.st--; P[i].st.built++; P[i].nope = null; note('build', { i, c: k, l: x.l }); say('build', { i, c: k, l: x.l }); };
  const sell = (i, k) => { const e = canSell(i, k), x = O[k]; if (e) return e; if (x.l === 5) { s.bank.top++; s.bank.st -= 4; } else s.bank.st++; x.l--; hand(BANK, i, PLACES[k].up / 2, 'sell', k); note('sell', { i, c: k, l: x.l }); say('sell', { i, c: k, l: x.l }); };
  const strip = (i, d) => { if (d > 5 || !full(i, d) || bare(d)) return 'Nothing to sell.'; SETS[d].c.forEach(k => { const x = O[k]; if (!x.l) return; hand(BANK, i, x.l * PLACES[k].up / 2, 'sell', k); x.l === 5 ? s.bank.top++ : s.bank.st += x.l; x.l = 0; }); note('strip', { i, d }); say('strip', { i, d }); };
  const mort = (i, k) => { const x = O[k]; if (!x || x.o !== i || x.m) return; if (!bare(PLACES[k].d)) return 'Sell the stars first.'; x.m = 1; hand(BANK, i, half(k), 'mort', k); note('mort', { i, c: k }); say('mort', { i, c: k }); };
  const unmort = (i, k) => { const x = O[k]; if (!x || x.o !== i || !x.m) return; if (spare(i) < lift(k)) return 'Not enough cash.'; hand(i, BANK, lift(k), 'unmort', k); x.m = 0; note('unmort', { i, c: k }); say('unmort', { i, c: k }); };
  // ---- trades ----------------------------------------------------------------------------------------------
  // Both sides are { cash, c: [places], keep: get-out cards }.
  const tidy = (o, i) => { o = { ...GET, ...o }; return { cash: Math.max(0, Math.min(1e6, Math.round(+o.cash || 0))), c: [...new Set((Array.isArray(o.c) ? o.c : []).filter(k => O[k] && O[k].o === i))], keep: Math.max(0, Math.min(2, o.keep | 0)) }; };
  const covers = (o, i) => live(i) && spare(i) >= o.cash && P[i].keep.length >= o.keep && o.c.every(k => O[k].o === i && bare(PLACES[k].d)), good = G.good = o => covers(o.give, o.from) && covers(o.get, o.to), empty = o => !o.cash && !o.c.length && !o.keep;
  const offer = (from, m) => {
    const to = m.to | 0; if (to === from || !live(to)) return 'Pick somebody to trade with.'; const o = { id: ++s.ln, from, to, give: tidy(m.give, from), get: tidy(m.get, to), st: 'open', t: 0 }; if (empty(o.give) && empty(o.get)) return 'Put something in the trade first.';
    for (const k of [...o.give.c, ...o.get.c]) if (!bare(PLACES[k].d)) return 'Places with stars nearby can’t be traded. Sell the stars first.'; if (!covers(o.give, from)) return 'You can’t cover that.'; if (!covers(o.get, to)) return `${P[to].n} can’t cover that.`;
    s.offers = s.offers.filter(q => q.st === 'open' || s.clock - q.at < 20).filter(q => !(q.st === 'open' && q.from === from && q.to === to)); o.at = s.clock; s.offers.push(o); if (s.offers.length > 16) s.offers.shift(); if (s.ph === 'debt' && s.owe[0].from === from) s.T = Math.max(s.T, 30); say('offer', { o });
  };
  const answer = (i, m) => {
    const o = s.offers.find(q => q.id === m.id); if (!o || o.to !== i || o.st !== 'open') return 'That offer is gone.'; o.at = s.clock; if (!m.y) { o.st = 'no'; say('nodeal', { o }); return; } if (!good(o)) { o.st = 'dead'; return 'Somebody can’t cover that anymore.'; }
    o.st = 'yes'; const pass = (x, a, b) => { if (x.cash) hand(a, b, x.cash, 'deal'); x.c.forEach(k => { O[k].o = b; }); for (let n = 0; n < x.keep; n++) P[b].keep.push(P[a].keep.pop()); }; pass(o.give, o.from, o.to); pass(o.get, o.to, o.from); P[o.from].st.deals++; P[i].st.deals++; s.offers.forEach(q => { if (q.st === 'open' && !good(q)) q.st = 'dead'; }); note('deal', { i: o.from, j: o.to, x: o.give, y: o.get }); say('deal', { o });
    const seen = {}; [...o.give.c, ...o.get.c].forEach(k => { const d = PLACES[k].d; if (!seen[d]) { seen[d] = 1; gain(O[k].o, k); } });
  };
  // ---- taps from phones and computer players ---------------------------------------------------------------
  G.addBot = () => { const free = BOTS.filter(b => !P.some(p => p.bot === b.n)), b = free[int(free.length)]; if (!b || P.length > 7) return; G.seat({ id: 'bot:' + b.n, n: b.n, bot: b.n }); };
  G.seat = o => { const used = P.map(p => p.c), c = o.c != null && !used.includes(o.c) ? o.c : [0, 1, 2, 3, 4, 5, 6, 7].find(k => !used.includes(k)); if (c == null) return -1; P.push({ id: o.id, n: String(o.n || 'Player').slice(0, o.bot ? 16 : 12), c, bot: o.bot || '', on: true, cash: 0, at: 0, jail: 0, keep: [], out: 0, miss: 0, no: {}, st: {}, ok: 0 }); return P.length - 1; };
  G.act = (i, m) => {
    const p = P[i], ph = s.ph, a = m && m.a; if (!p || !a || ph === 'lobby' || ph === 'end') return; if (p.out) return 'You’re out of this one.'; if (!p.bot && p.on) p.miss = 0; const k = m.k | 0; if (!O[k]) return;
    if (a === 'build') return build(i, k); if (a === 'sell') return sell(i, k); if (a === 'strip') return strip(i, k); if (a === 'mort') return mort(i, k); if (a === 'unmort') return unmort(i, k); if (a === 'offer') return offer(i, m); if (a === 'answer') return answer(i, m); if (a === 'drop') { const o = s.offers.find(q => q.id === m.id); if (o && o.from === i && o.st === 'open') { o.st = 'dead'; o.at = s.clock; } return; }
    if (ph === 'auction') { const q = s.auc; if (q.out.includes(i)) return; if (a === 'out' && q.by !== i) { q.out.push(i); return; } if (a !== 'bid' || q.by === i) return; if (m.n != null && m.n !== q.n) return 'Somebody beat you to it.'; const v = q.bid + Math.max(10, Math.min(5000, m.up | 0)); if (v > p.cash) return 'You don’t have that much.'; q.bid = v; q.by = i; q.n++; s.T = Math.max(s.T, 6.5 * s.pace); P.forEach((o, j) => { if (j !== i && o.cash < v + 10 && !q.out.includes(j)) q.out.push(j); }); say('bid', { i, v, n: q.n }); return; }
    if (ph === 'debt' && s.owe[0].from === i) { if (a === 'raise') { if (!G.raise(i, s.owe[0].amt)) return 'Selling everything still isn’t enough.'; } if (a === 'bust') bust(i); return; }
    if (ph === 'card' && a === 'ok' && s.card.i === i && s.age > .8) { play(); return; } if (s.turn !== i) return;
    if (ph === 'roll') { if (a === 'roll') toss(i, Math.max(0, Math.min(1, +m.v || .6))); if (a === 'fee' && p.jail) { if (p.cash < FEE) return 'Not enough cash.'; hand(i, s.jack ? POT : BANK, FEE, 'fee'); p.jail = 0; note('free', { i }); go('roll', 20); say('free', { i, how: 'fee' }); } if (a === 'keep' && p.jail && p.keep.length) { back(p.keep.shift()); p.jail = 0; note('free', { i }); go('roll', 20); say('free', { i, how: 'card' }); } return; }
    if (ph === 'buy') { const c = s.show.c, cost = PLACES[c].price; if (a === 'buy') { if (p.cash < cost) return `You’re $${cost - p.cash} short.`; hand(i, BANK, cost, 'buy', c); note('buy', { i, c, a: cost }); show('bought', 2, { c }); say('buy', { i, c }); give(c, i); } if (a === 'pass') { s.q.unshift({ k: 'auction', c }); say('pass', { i, c }); run(); } return; }
    if (ph === 'act' && a === 'done') { p.nope = p.cash; next(); }
  };
  // ---- the clock -------------------------------------------------------------------------------------------
  const slow = i => { if (!P[i].bot && P[i].on) P[i].miss++; };
  const DONE = { intro: () => begin(s.first), roll: () => { slow(s.turn); toss(s.turn); }, dice: thrown, move: arrive, land: run, jail: run, bust: () => { if (done()) finale(); else run(); }, card: play, sold: run, auction: hammer, act: () => { slow(s.turn); P[s.turn].nope = P[s.turn].cash; next(); }, buy: () => { const i = s.turn, c = s.show.c, m = P[i].miss; G.act(i, { a: P[i].cash - PLACES[c].price >= 200 ? 'buy' : 'pass' }); P[i].miss = m; slow(i); }, debt: () => { const d = s.owe[0]; if (!G.raise(d.from, d.amt)) bust(d.from); else settle(); }, end: () => { } };
  G.step = dt => {
    if (s.ph === 'lobby' || s.ph === 'end') return; dt = Math.min(dt, .5); s.age += dt; s.clock += dt; s.T -= dt; s.offers.forEach(o => { if (o.st === 'open' && ((o.t += dt) > 90 || !good(o))) { o.st = 'dead'; o.at = s.clock; } });
    P.forEach(p => { p.awol = !p.bot && !p.on ? (p.awol || 0) + dt : 0; }); for (let i = 0; i < P.length; i++) if (live(i) && away(i) && s.ph !== 'end') think(G, i, dt);
    if (s.ph === 'debt') { const d = s.owe[0]; if (P[d.from].cash >= d.amt) return settle(); } if (s.ph === 'auction') { const q = s.auc; if (s.age > 1.5 && !alive().some(i => i !== q.by && !q.out.includes(i))) s.T = Math.min(s.T, q.by >= 0 ? .7 : .2); }
    if (s.T <= 0) DONE[s.ph]();
  };
  G.skip = () => { if (s.ph !== 'end') s.T = 0; }; G.bust = bust; return G;
}
