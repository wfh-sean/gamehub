'use strict';
// North Pole Party: a Mario Party style board game mode.
// Installed onto Room (see room.js). Uses the same phase machinery as the quiz:
// input phases wait for phones, show phases wait for the TV to finish animating.

const { build, LANDMARK_SPOTS, DEFAULT_LANDMARKS } = require('./board-layout');
const { MINIGAMES, ORDER } = require('./minigames');
const history = require('./history');
const LINES = require('./lines');
const { shuffle, pick, fill, listNames, normalize, clean } = require('./text');

const FAST = process.env.FAST === '1';
const STAR_COST = 20;
const START_COOKIES = 10;
const MAX_ITEMS = 2;
const TURNS = { quick: 5, standard: 8, long: 12 };
const ITEMS = {
  double: { name: 'Double Dice', emoji: '🎲', spoken: 'double dice', how: 'Roll two dice this turn' },
  coal: { name: 'Lump of Coal', emoji: '🪨', spoken: 'a lump of coal to throw at someone', how: 'Someone loses 5 cookies' },
  globe: { name: 'Snow Globe', emoji: '🔮', spoken: 'a snow globe', how: 'Swap places with anyone' },
};
const EVENTS = [
  ['vote', 3], ['swap', 2], ['storm', 1], ['krampus', 1], ['express', 1], ['shuffle', 1], ['spirit', 2], ['quiz', 2],
];
const PLACE_PRIZE = [10, 6, 4];

// Random twists on a minigame. `kinds` = which minigame kinds a twist works with.
const TWISTS = {
  double: { title: 'Double Cookies', icon: '🍪', text: 'Every prize is doubled!', weight: 3, kinds: ['ffa', 'team', 'cocoa', 'count', 'shell', 'unique', 'melt'] },
  winner: { title: 'Winner Takes All', icon: '👑', text: 'The winner gets 20 cookies. Everyone else gets nothing.', weight: 2, kinds: ['ffa', 'team', 'count', 'shell', 'unique', 'melt'], solo: true },
  speed: { title: 'Speed Round', icon: '⏩', text: 'You only get two thirds of the usual time!', weight: 2, kinds: ['ffa'] },
  heist: { title: 'Cookie Heist', icon: '🦹', text: 'The winner steals 3 cookies from everybody else.', weight: 2, kinds: ['ffa', 'count', 'shell', 'unique', 'melt'], solo: true },
  coal: { title: 'Coal for Last', icon: '🪨', text: 'Last place loses 5 cookies.', weight: 2, kinds: ['ffa', 'cocoa', 'count', 'shell', 'unique', 'melt'], solo: true },
  underdog: { title: 'Underdog Bonus', icon: '🐢', text: '', weight: 2, kinds: ['ffa', 'count', 'shell', 'unique', 'melt'], solo: true },
  star: { title: 'Star Prize', icon: '⭐', text: 'The winner gets a Christmas Star instead of cookies!', weight: 1, kinds: ['ffa', 'count', 'shell', 'unique', 'melt'], solo: true, notFirst: true },
};
const TWIST_CHANCE = 0.4;

// Santa's rule of the round: a random rule for everyone's turns that round
const RULES = {
  giftRush: { title: 'Gift Rush', icon: '🎁', text: 'Gift spaces give double this round.' },
  coalCrunch: { title: 'Coal Crunch', icon: '🪨', text: 'Coal spaces take double this round.' },
  tailwind: { title: 'Reindeer Tailwind', icon: '💨', text: 'Everybody gets plus three on their roll.' },
  blizzard: { title: 'Blizzard', icon: '🌨️', text: 'Every roll gets cut in half.' },
  starSale: { title: 'Star Sale', icon: '🏷️', text: 'The star only costs ten cookies this round.' },
  starHop: { title: 'Restless Star', icon: '💫', text: 'The star just flew off to a new spot!' },
  santaSack: { title: "Santa's Sack", icon: '🎅', text: 'Everybody gets a free item.' },
  luckySeven: { title: 'Lucky Sevens', icon: '🍀', text: 'Roll a seven and win seven cookies.' },
};
const RULE_CHANCE = 0.4;

// Three of these are picked in secret at the start of each game and revealed at the end
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const BONUS = [
  { key: 'mg', title: 'Minigame Star', emoji: '🎮', stat: 'mgWins', desc: (n) => `Won ${plural(n, 'minigame')}` },
  { key: 'cookie', title: 'Cookie Star', emoji: '🍪', stat: 'earned', desc: (n) => `Collected ${n} cookies in all` },
  { key: 'coal', title: 'Coal Star', emoji: '🪨', stat: 'coal', desc: (n) => `Landed on coal ${plural(n, 'time')}` },
  { key: 'steps', title: 'Marathon Star', emoji: '🏃', stat: 'steps', desc: (n) => `Moved ${plural(n, 'space')}` },
  { key: 'gifts', title: 'Gift Star', emoji: '🎁', stat: 'gifts', desc: (n) => `Landed on ${plural(n, 'gift space')}` },
  { key: 'events', title: 'Chaos Star', emoji: '🎲', stat: 'events', desc: (n) => `Hit ${plural(n, 'event space')}` },
  { key: 'items', title: 'Gadget Star', emoji: '🧰', stat: 'itemsUsed', desc: (n) => `Used ${plural(n, 'item')}` },
  { key: 'slow', title: 'Slowpoke Star', emoji: '🐌', stat: 'rolled', low: true, desc: (n) => `Rolled only ${n} in all` },
  { key: 'nice', title: 'Halo Star', emoji: '😇', stat: 'nice', desc: (n) => `Voted nice ${plural(n, 'time')}` },
  { key: 'naughty', title: 'Naughty Star', emoji: '😈', stat: 'naughty', desc: (n) => `Voted naughty ${plural(n, 'time')}` },
];

// How a free-for-all minigame is played this time
const FORMATS = {
  ffa: { title: 'Free-for-all' },
  teams: { title: 'Team-up', min: 4 },
  solo: { title: '1 vs Everyone', min: 3 },
};

const roll10 = () => 1 + Math.floor(Math.random() * 10);

module.exports = function installBoard(Room) {
  const R = Room.prototype;

  // ───────────── setup ─────────────
  R.setupBoard = function () {
    const layout = build({ random: process.env.BOARD_FIXED !== '1' });
    const fam = this.content.board && Array.isArray(this.content.board.landmarks) ? this.content.board.landmarks : [];
    const spots = shuffle(LANDMARK_SPOTS);
    const landmarks = [...fam, ...DEFAULT_LANDMARKS].slice(0, spots.length).map((l, i) => ({ ...l, x: spots[i][0], y: spots[i][1] }));
    const forcedBonus = (process.env.BONUS_STARS || '').split(',').filter((k) => BONUS.some((x) => x.key === k));
    const prev = {};
    for (const n of layout.nodes) for (const nx of n.next) (prev[nx] = prev[nx] || []).push(n.id);
    this.board = {
      id: Math.random().toString(36).slice(2, 10), // a new board each game: the TV redraws when this changes
      layout,
      prev,
      landmarks,
      turn: 0,
      turns: Number(process.env.BOARD_TURNS) || TURNS[this.settings.length] || TURNS.standard,
      order: shuffle(this.activeIds()),
      active: null,
      lastThree: false,
      mgQueue: [],
      star: null,
      lastGame: null,
      rule: null,
      lastRule: null,
      bonus: forcedBonus.length ? forcedBonus : shuffle(BONUS.map((x) => x.key)).slice(0, 3),
    };
    for (const p of this.players.values()) this.initBoardPlayer(p);
    this.board.star = this.pickStarSpot();
  };

  R.initBoardPlayer = function (p) {
    p.b = { pos: this.board.layout.start, cookies: START_COOKIES, stars: 0, items: [], mgWins: 0, earned: 0, coal: 0, steps: 0, gifts: 0, events: 0, itemsUsed: 0, rolled: 0, nice: 0, naughty: 0 };
  };

  R.pickStarSpot = function () {
    const b = this.board;
    const taken = new Set([...this.players.values()].map((p) => p.b && p.b.pos));
    const options = b.layout.nodes.filter((n) => n.type === 'gift' && n.path !== 'start' && n.path !== 'fork' && n.id !== b.star && !taken.has(n.id));
    return pick(options.length ? options : b.layout.nodes.filter((n) => n.type === 'gift')).id;
  };

  R.gain = function (p, n) {
    const v = Math.max(0, Math.round(n));
    p.b.cookies += v;
    p.b.earned += v;
    return v;
  };
  R.lose = function (p, n) {
    const v = Math.min(p.b.cookies, Math.max(0, Math.round(n)));
    p.b.cookies -= v;
    return v;
  };

  // A phase where one player (or a few) answer on their phone. Returns their answer, or the default.
  R.boardInput = async function (name, p, data, fallback, participants) {
    const ids = participants || [p.id];
    if (!ids.some((id) => this.players.get(id) && this.players.get(id).connected)) return fallback;
    await this.phase(name, data, {
      input: true,
      participants: ids,
      complete: (expected) => expected.every((x) => this.st.subs[x.id] !== undefined),
    });
    if (participants) return { ...this.st.subs };
    return this.st.subs[p.id] !== undefined ? this.st.subs[p.id] : fallback;
  };

  // ───────────── the game ─────────────
  R.runBoardGame = async function () {
    this.setupBoard();
    const b = this.board;
    await this.phase('board-intro', { lines: [...LINES.board.intro, pick(LINES.board.secretStars)], order: b.order, turns: b.turns });
    for (let t = 1; t <= b.turns; t++) {
      b.turn = t;
      const lines = [fill(pick(LINES.board.round), { n: t })];
      if (b.turns >= 4 && t === b.turns - 2) {
        b.lastThree = true;
        lines.push(pick(LINES.board.lastTurns));
      }
      const banter = this.content.banter.filter((x) => !this.usedBanter.has(x));
      if (t > 1 && banter.length && Math.random() < 0.35) {
        const x = pick(banter);
        this.usedBanter.add(x);
        lines.push(x);
      }
      const rule = this.pickRule(t);
      if (rule) {
        lines.push(fill(pick(LINES.board.rule), { title: rule.title }), rule.text);
        if (rule.key === 'starHop') b.star = this.pickStarSpot();
      }
      const roundDeltas = rule && rule.key === 'santaSack' ? this.santaSack() : null;
      await this.phase('board-round', { turn: t, turns: b.turns, lastThree: b.lastThree, rule: rule && { key: rule.key, title: rule.title, icon: rule.icon, text: rule.text }, deltas: roundDeltas, lines });
      if (rule && rule.key !== 'starHop' && rule.key !== 'santaSack') b.rule = rule;
      // Late arrivals join at the back of the line
      for (const id of this.activeIds()) {
        if (!b.order.includes(id)) {
          b.order.push(id);
          if (!this.players.get(id).b) this.initBoardPlayer(this.players.get(id));
        }
      }
      for (const id of b.order) {
        const p = this.players.get(id);
        if (p) await this.boardTurn(p);
      }
      b.rule = null;
      await this.runMinigame();
    }
    b.active = null;
    await this.bonusStars();
    await this.boardFinale();
  };

  R.boardTurn = async function (p) {
    const b = this.board;
    b.active = p.id;
    let first = true;
    let useDouble = false;
    for (let guard = 0; guard < 4; guard++) {
      const lines = first ? [fill(pick(LINES.board.turn), { name: p.name })] : [];
      first = false;
      const choice = await this.boardInput('board-turn', p, { playerId: p.id, lines }, { action: 'roll' });
      if (choice.action === 'item' && p.b.items.includes(choice.item)) {
        const target = this.players.get(choice.target);
        if (!target || target.id === p.id) continue;
        p.b.items.splice(p.b.items.indexOf(choice.item), 1);
        p.b.itemsUsed++;
        if (choice.item === 'coal') {
          const lost = this.lose(target, 5);
          await this.phase('board-item', { playerId: p.id, item: 'coal', target: target.id, deltas: { [target.id]: -lost }, lines: [fill(pick(LINES.board.coalThrow), { name: p.name, target: target.name })] });
        } else if (choice.item === 'globe') {
          const a = p.b.pos;
          p.b.pos = target.b.pos;
          target.b.pos = a;
          await this.phase('board-item', { playerId: p.id, item: 'globe', target: target.id, teleports: { [p.id]: p.b.pos, [target.id]: target.b.pos }, lines: [fill(pick(LINES.board.globe), { name: p.name, target: target.name })] });
        }
        continue;
      }
      useDouble = !!(choice.double && p.b.items.includes('double'));
      break;
    }
    if (useDouble) {
      p.b.items.splice(p.b.items.indexOf('double'), 1);
      p.b.itemsUsed++;
    }

    // Roll
    const dice = useDouble ? [roll10(), roll10()] : [roll10()];
    const rolled = dice.reduce((s, d) => s + d, 0);
    let total = rolled;
    const rk = b.rule && b.rule.key;
    let mod = null;
    if (rk === 'tailwind') {
      total = rolled + 3;
      mod = '+3 tailwind';
    }
    if (rk === 'blizzard') {
      total = Math.max(1, Math.ceil(rolled / 2));
      mod = '½ blizzard';
    }
    p.b.rolled += rolled;
    let rollLine;
    if (useDouble) rollLine = fill(pick(LINES.board.double), { a: dice[0], b: dice[1], n: rolled });
    else rollLine = fill(pick(rolled <= 2 ? LINES.board.rollLow : rolled >= 8 ? LINES.board.rollHigh : LINES.board.rollMid), { name: p.name, n: rolled });
    const rollLines = [useDouble ? fill(pick(LINES.board.useDouble), { name: p.name }) : null, rollLine];
    if (rk === 'tailwind') rollLines.push(fill(pick(LINES.board.ruleTailwind), { n: total }));
    if (rk === 'blizzard') rollLines.push(fill(pick(LINES.board.ruleBlizzard), { n: total }));
    let deltas = null;
    if (rk === 'luckySeven' && rolled === 7) {
      deltas = { [p.id]: this.gain(p, 7) };
      rollLines.push(fill(pick(LINES.board.ruleSeven), { name: p.name }));
    }
    await this.phase('board-roll', { playerId: p.id, dice, total, mod, deltas, lines: rollLines.filter(Boolean) });

    // Move, stopping at forks and at the star
    const nodes = b.layout.nodes;
    let steps = total;
    let path = [];
    let endedOnStar = false;
    const flush = async () => {
      if (!path.length) return;
      await this.phase('board-move', { playerId: p.id, path, left: steps });
      path = [];
    };
    while (steps > 0) {
      const here = nodes[p.b.pos];
      let nextId = here.next[0];
      if (here.next.length > 1) {
        await flush();
        const opts = here.next.map((id) => ({ id, ...(here.forkLabels && here.forkLabels[id]) }));
        const c = await this.boardInput('board-fork', p, { playerId: p.id, options: opts, left: steps, lines: [fill(pick(LINES.board.fork), { name: p.name })] }, { choice: pick(here.next) });
        nextId = here.next.includes(c.choice) ? c.choice : here.next[0];
      }
      p.b.pos = nextId;
      path.push(nextId);
      steps--;
      p.b.steps++;
      if (nextId === b.star) {
        await flush();
        await this.starStop(p);
        endedOnStar = steps === 0;
      }
    }
    await flush();
    if (!endedOnStar) await this.landOn(p);
  };

  R.starCost = function () {
    return this.board.rule && this.board.rule.key === 'starSale' ? 10 : STAR_COST;
  };

  R.pickRule = function (t) {
    const b = this.board;
    const forced = process.env.BOARD_RULE;
    let key = null;
    if (forced && RULES[forced]) key = t >= 2 ? forced : null;
    else if (!forced && t >= 2) {
      const chance = b.lastRule ? RULE_CHANCE / 2 : RULE_CHANCE;
      if (Math.random() < chance) key = pick(Object.keys(RULES).filter((k) => k !== b.lastRule));
    }
    b.lastRule = key;
    return key ? { key, ...RULES[key] } : null;
  };

  // Santa's Sack: a free item for everyone (or three cookies if their pockets are full)
  R.santaSack = function () {
    const deltas = {};
    for (const id of this.activeIds()) {
      const p = this.players.get(id);
      if (!p || !p.b) continue;
      if (p.b.items.length < MAX_ITEMS) p.b.items.push(pick(Object.keys(ITEMS)));
      else deltas[id] = this.gain(p, 3);
    }
    return deltas;
  };

  R.starStop = async function (p) {
    const b = this.board;
    const reach = fill(pick(LINES.board.starReach), { name: p.name });
    const cost = this.starCost();
    if (p.b.cookies < cost) {
      await this.phase('board-star-result', { playerId: p.id, bought: false, poor: true, lines: [reach, fill(pick(LINES.board.starNoMoney), { name: p.name, n: cost })] });
      return;
    }
    const ans = await this.boardInput('board-star', p, { playerId: p.id, cost, lines: [reach, `Buy it for ${cost} cookies?`] }, { buy: true });
    if (ans.buy) {
      p.b.cookies -= cost;
      p.b.stars++;
      const from = b.star;
      b.star = this.pickStarSpot();
      await this.phase('board-star-result', { playerId: p.id, bought: true, from, to: b.star, deltas: { [p.id]: -cost }, lines: [fill(pick(LINES.board.starBuy), { name: p.name }), pick(LINES.board.starMove)] });
    } else {
      await this.phase('board-star-result', { playerId: p.id, bought: false, lines: [fill(pick(LINES.board.starDecline), { name: p.name })] });
    }
  };

  R.landOn = async function (p) {
    const b = this.board;
    const node = b.layout.nodes[p.b.pos];
    const mult = b.lastThree ? 2 : 1;
    const rk = b.rule && b.rule.key;
    const base = { playerId: p.id, space: node.type };
    if (node.type === 'gift') {
      p.b.gifts++;
      const n = this.gain(p, 3 * mult * (rk === 'giftRush' ? 2 : 1));
      return this.phase('board-land', { ...base, deltas: { [p.id]: n }, lines: [fill(pick(LINES.board.gift), { name: p.name, n })] });
    }
    if (node.type === 'coal') {
      p.b.coal++;
      const want = 3 * mult * (rk === 'coalCrunch' ? 2 : 1);
      const n = this.lose(p, want);
      return this.phase('board-land', { ...base, deltas: { [p.id]: -n }, lines: [fill(pick(LINES.board.coal), { name: p.name, n: want })] });
    }
    if (node.type === 'item') {
      if (p.b.items.length >= MAX_ITEMS) {
        const n = this.gain(p, 3);
        return this.phase('board-land', { ...base, deltas: { [p.id]: n }, lines: [fill(pick(LINES.board.itemFull), { name: p.name })] });
      }
      const key = pick(Object.keys(ITEMS));
      p.b.items.push(key);
      return this.phase('board-land', { ...base, item: key, title: ITEMS[key].name, icon: ITEMS[key].emoji, text: ITEMS[key].how, lines: [fill(pick(LINES.board.item), { name: p.name, item: ITEMS[key].spoken })] });
    }
    if (node.type === 'santa') return this.santaSpace(p);
    if (node.type === 'event') {
      p.b.events++;
      return this.boardEvent(p);
    }
    return null;
  };

  // Everyone else votes: was this player naughty or nice?
  R.santaSpace = async function (p) {
    const others = this.activeIds().filter((id) => id !== p.id);
    const subject = this.publicPlayer(p);
    const votes = await this.boardInput('board-vote', p, {
      kind: 'nn', subject, title: 'Naughty or Nice?', icon: '🎅', text: `Was ${p.name} naughty or nice this year?`,
      options: [{ id: 'nice', label: 'Nice 😇' }, { id: 'naughty', label: 'Naughty 😈' }],
      lines: [fill(pick(LINES.board.santa), { name: p.name })],
    }, {}, others);
    const counts = { nice: 0, naughty: 0 };
    for (const v of Object.values(votes || {})) if (counts[v.choice] !== undefined) counts[v.choice]++;
    const naughty = counts.naughty > counts.nice;
    const lines = [];
    let delta;
    if (naughty) p.b.naughty++;
    else p.b.nice++;
    if (naughty) {
      delta = -this.lose(p, 5);
      lines.push(fill(pick(LINES.board.santaNaughty), { name: p.name }));
      if (p.person && p.person.roasts.length) lines.push(pick(p.person.roasts));
    } else {
      delta = this.gain(p, 5);
      lines.push(fill(pick(LINES.board.santaNice), { name: p.name }));
    }
    return this.phase('board-land', {
      playerId: p.id, space: 'santa', title: naughty ? 'Naughty!' : 'Nice!', icon: naughty ? '😈' : '😇',
      text: `${counts.nice} nice, ${counts.naughty} naughty`, verdict: naughty ? 'naughty' : 'nice', deltas: { [p.id]: delta }, lines,
    });
  };

  R.boardEvent = async function (p) {
    const b = this.board;
    const others = this.activeIds().filter((id) => id !== p.id);
    const facts = this.content.facts.filter((f) => !(f.about && [normalize(p.name), p.person && normalize(p.person.name)].includes(normalize(f.about))));
    const allowed = EVENTS.filter(([k]) => !(k === 'quiz' && !facts.length) && !(['swap', 'spirit', 'storm', 'shuffle'].includes(k) && !others.length));
    const bag = allowed.flatMap(([k, w]) => Array(w).fill(k));
    const kind = pick(bag);
    const E = LINES.board.events;
    const name = p.name;

    if (kind === 'vote') {
      const present = this.presentNames();
      const qs = this.content.naughty.filter((q) => q.requires.every((r) => present.has(normalize(r))));
      const fam = qs.filter((q) => q.family);
      const q = pick(fam.length && Math.random() < 0.6 ? fam : qs);
      const question = this.fillPlayer(q.text);
      const options = this.activeIds().map((id) => ({ id, label: this.name(id), player: this.publicPlayer(this.players.get(id)) }));
      const votes = await this.boardInput('board-vote', p, {
        kind: 'player', title: 'Naughty List Pop-Up', icon: '📜', text: question, options, lines: [pick(E.vote), question],
      }, {}, this.activeIds());
      const tally = {};
      for (const v of Object.values(votes || {})) if (this.players.has(v.choice)) tally[v.choice] = (tally[v.choice] || 0) + 1;
      const max = Math.max(0, ...Object.values(tally));
      const losers = max ? Object.keys(tally).filter((id) => tally[id] === max) : [];
      const deltas = {};
      losers.forEach((id) => (deltas[id] = -this.lose(this.players.get(id), 5)));
      const lines = losers.length ? [fill(pick(E.voteResult), { names: listNames(losers.map((id) => this.name(id))) })] : [pick(LINES.naughty.noVotes)];
      if (losers.length === 1) {
        const lp = this.players.get(losers[0]);
        if (lp.person && lp.person.roasts.length) lines.push(pick(lp.person.roasts));
      }
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'The family has spoken', icon: '📜', text: question, tally, deltas, lines });
    }

    if (kind === 'swap') {
      const options = others.map((id) => ({ id, label: `${this.name(id)} (${this.players.get(id).b.cookies} 🍪)`, player: this.publicPlayer(this.players.get(id)) }));
      const ans = await this.boardInput('board-pick', p, { playerId: p.id, title: 'Cookie Exchange', icon: '🔁', text: 'Pick anyone to swap cookie totals with.', options, lines: [fill(pick(E.swap), { name })] },
        { choice: options.slice().sort((x, y) => this.players.get(y.id).b.cookies - this.players.get(x.id).b.cookies)[0].id });
      const t = this.players.get(ans.choice) || this.players.get(options[0].id);
      const before = { me: p.b.cookies, them: t.b.cookies };
      [p.b.cookies, t.b.cookies] = [t.b.cookies, p.b.cookies];
      return this.phase('board-land', {
        playerId: p.id, space: 'event', title: 'Cookie Exchange', icon: '🔁', text: `${name} ⇄ ${t.name}`,
        deltas: { [p.id]: p.b.cookies - before.me, [t.id]: t.b.cookies - before.them },
        lines: [fill(pick(E.swapResult), { name, target: t.name, a: p.b.cookies, b: t.b.cookies })],
      });
    }

    if (kind === 'storm') {
      const deltas = {};
      others.forEach((id) => (deltas[id] = -this.lose(this.players.get(id), 3)));
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'Coal Storm!', icon: '🌨️', text: `Everyone except ${name} loses 3 cookies.`, deltas, lines: [fill(pick(E.storm), { name })] });
    }

    if (kind === 'krampus') {
      const half = Math.floor(p.b.cookies / 2);
      const lost = this.lose(p, half);
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'Krampus!', icon: '👹', text: lost ? `${name} loses half their cookies.` : 'He found nothing to take.', deltas: { [p.id]: -lost }, lines: [fill(pick(lost ? E.krampus : E.krampusEmpty), { name })] });
    }

    if (kind === 'express') {
      // Three spaces before the star, following the paths backwards
      let at = b.star;
      for (let i = 0; i < 3; i++) at = pick(b.prev[at] || [at]);
      p.b.pos = at;
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'Reindeer Express', icon: '🦌', text: `${name} gets flown right up to the star.`, teleports: { [p.id]: at }, lines: [fill(pick(E.express), { name })] });
    }

    if (kind === 'shuffle') {
      const ids = this.activeIds();
      const spots = shuffle(ids.map((id) => this.players.get(id).b.pos));
      const teleports = {};
      ids.forEach((id, i) => {
        this.players.get(id).b.pos = spots[i];
        teleports[id] = spots[i];
      });
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'Snow Globe Shake-Up', icon: '🔮', text: 'Everybody swaps places!', teleports, lines: [pick(E.shuffle)] });
    }

    if (kind === 'spirit') {
      const deltas = { [p.id]: 0 };
      for (const id of others) {
        const given = this.lose(this.players.get(id), 2);
        deltas[id] = -given;
        deltas[p.id] += this.gain(p, given);
      }
      return this.phase('board-land', { playerId: p.id, space: 'event', title: 'Christmas Spirit', icon: '💝', text: `Everyone gives ${name} 2 cookies.`, deltas, lines: [fill(pick(E.spirit), { name })] });
    }

    // quiz: a true family fact, multiple choice
    const f = pick(facts);
    const choices = shuffle([f.truth, ...shuffle(f.decoys).slice(0, 3)]).map((text, i) => ({ id: 'q' + i, label: text }));
    const right = choices.find((c) => c.label === f.truth).id;
    const ans = await this.boardInput('board-quiz', p, { playerId: p.id, title: "Santa's Pop Quiz", icon: '❓', text: f.them, options: choices, lines: [fill(pick(E.quiz), { name }), f.them.replace(/_{2,}/g, 'blank')] }, { choice: null });
    const ok = ans.choice === right;
    const delta = ok ? this.gain(p, 6) : -this.lose(p, 2);
    return this.phase('board-land', {
      playerId: p.id, space: 'event', title: ok ? 'Correct!' : 'Wrong!', icon: ok ? '✅' : '❌', text: f.them.replace(/_{2,}/g, f.truth),
      deltas: { [p.id]: delta }, lines: [ok ? pick(E.quizRight) : fill(pick(E.quizWrong), { answer: f.truth })],
    });
  };

  // ───────────── phone actions during the board game ─────────────
  R.boardAction = function (p, a) {
    const st = this.st;
    if (!st.input || !st.participants.includes(p.id) || !this.board) return { ok: false, error: 'Not your turn.' };
    const b = this.board;
    a = a || {};
    switch (st.name) {
      case 'board-turn':
        if (a.action === 'item') {
          if (!p.b.items.includes(a.item) || a.item === 'double') return { ok: false, error: "You don't have that." };
          if (!this.players.has(a.target) || a.target === p.id) return { ok: false, error: 'Pick someone else.' };
          st.subs[p.id] = { action: 'item', item: a.item, target: a.target };
        } else st.subs[p.id] = { action: 'roll', double: !!a.double };
        break;
      case 'board-fork':
        if (!b.layout.nodes[p.b.pos].next.includes(a.choice)) return { ok: false, error: 'Pick a path.' };
        st.subs[p.id] = { choice: a.choice };
        break;
      case 'board-star':
        st.subs[p.id] = { buy: !!a.buy };
        break;
      case 'board-vote':
      case 'board-pick':
      case 'board-quiz':
        if (!(st.data.options || []).some((o) => o.id === a.choice)) return { ok: false, error: 'Pick one of the options.' };
        st.subs[p.id] = { choice: a.choice };
        break;
      default:
        return { ok: false, error: 'Not now.' };
    }
    this.sync();
    this.checkComplete();
    return { ok: true };
  };

  // ───────────── minigames ─────────────
  R.runMinigame = async function () {
    const b = this.board;
    const ids = this.activeIds();
    if (!ids.length) return;
    const game = this.pickMinigame();
    const def = MINIGAMES[game];
    const fmt = this.pickFormat(def, ids);
    const twist = this.pickTwist(def, fmt, ids);
    let teams = fmt.teams || null;
    if (def.kind === 'team') {
      const order = shuffle(ids);
      teams = { red: order.filter((_, i) => i % 2 === 0), green: order.filter((_, i) => i % 2 === 1) };
    }
    const teamLabels = fmt.key === 'solo' ? { red: this.name(fmt.solo), green: 'Everyone else' } : teams ? { red: 'Red team', green: 'Green team' } : null;
    const info = {
      game, title: def.title, icon: def.icon, how: def.how, phone: def.phone, kind: def.kind, teams, teamLabels, seconds: def.seconds, unit: def.unit,
      format: fmt.key, formatTitle: FORMATS[fmt.key].title, solo: fmt.solo || null,
      twist: twist ? { key: twist.key, title: twist.title, icon: twist.icon, text: twist.text, target: twist.target || null } : null,
      prizeText: this.prizeText(def, fmt, twist),
    };
    const introLines = [fill(pick(LINES.mg.intro), { title: def.title })];
    if (fmt.key === 'teams') introLines.push(pick(LINES.mg.formatTeams));
    if (fmt.key === 'solo') introLines.push(fill(pick(LINES.mg.formatSolo), { name: this.name(fmt.solo) }));
    if (twist) introLines.push(fill(pick(LINES.mg.twist), { title: twist.title }), twist.text);
    introLines.push(def.how);
    await this.phase('mg-intro', { ...info, lines: introLines });

    const countdown = 3000;
    let playMs = def.kind === 'cocoa' ? (18 + Math.random() * 12) * 1000 : def.seconds * 1000;
    if (twist && twist.key === 'speed') playMs = Math.round(playMs * 0.66);
    const extra = {};
    this.mg = { game, live: {}, teams, cocoa: null, secret: {}, format: fmt, twist };
    if (def.kind === 'cocoa') this.mg.cocoa = { holder: pick(ids), passes: {}, lastPass: 0, spilled: null };
    if (def.kind === 'count') {
      // A stampede of reindeer mixed with other animals
      const n = 6 + Math.floor(Math.random() * 9);
      const others = 5 + Math.floor(Math.random() * 7);
      const decoys = ['🐐', '🐕', '🐄', '🐎', '🐑', '🐖', '🫎'];
      const list = shuffle([...Array(n).fill('🦌'), ...Array.from({ length: others }, () => pick(decoys))]);
      const span = 8200;
      extra.runners = list.map((e, i) => ({ e, lane: i % 6, delay: Math.round((i * span) / list.length + Math.random() * 250), dur: Math.round(2000 + Math.random() * 1500), dir: Math.random() < 0.5 ? 1 : -1 }));
      extra.paradeMs = span + 3600;
      this.mg.secret.answer = n;
    }
    if (def.kind === 'shell') {
      let t = 0;
      extra.rounds = [[4, 600], [6, 450], [8, 340]].map(([swapsN, swapMs]) => {
        const start = Math.floor(Math.random() * 3);
        const swaps = [];
        let pos = start;
        for (let k = 0; k < swapsN; k++) {
          const a = Math.floor(Math.random() * 3);
          let c = Math.floor(Math.random() * 2);
          if (c >= a) c++;
          swaps.push([a, c]);
          if (pos === a) pos = c;
          else if (pos === c) pos = a;
        }
        const r = { start, swaps, swapMs, final: pos, tShow: t, tShuffle: t + 1800 };
        r.tPick = r.tShuffle + swapsN * swapMs + 200;
        r.tEnd = r.tPick + 5000;
        t = r.tEnd + 2200;
        return r;
      });
      playMs = t;
      this.mg.secret.rounds = extra.rounds;
    }
    if (def.kind === 'melt') {
      this.mg.secret.meltAt = 6000 + Math.random() * 8000;
      playMs = this.mg.secret.meltAt;
    }
    // The cocoa's spill time stays secret: phones get a dummy length
    const secretEnd = def.kind === 'cocoa' || def.kind === 'melt';
    await this.phase('mg-play', { ...info, ...extra, countdown, playMs: secretEnd ? 120000 : playMs, seed: Math.floor(Math.random() * 1e9), lines: [pick(LINES.mg.go)] }, {
      input: true,
      participants: ids,
      durationMs: countdown + playMs + (secretEnd ? 0 : def.kind === 'shell' ? 500 : 2500),
      hideTimer: secretEnd,
      complete: def.kind === 'cocoa' || def.kind === 'shell' ? () => false : (expected) => expected.every((x) => this.mg.live[x.id] && this.mg.live[x.id].done),
    });
    const results = this.scoreMinigame(def, ids);
    await this.phase('mg-results', { ...info, ...results });
    this.mg = null;
  };

  // Picks the next minigame: not yet played this game, not the same style as the last one,
  // and leaning toward games you haven't played recently (remembered between sessions)
  R.pickMinigame = function () {
    const b = this.board;
    b.mgPlayed = b.mgPlayed || [];
    // MG_ORDER (testing only) fixes the order, e.g. MG_ORDER=tug,stack
    const forced = (process.env.MG_ORDER || '').split(',').filter((g) => MINIGAMES[g]);
    let game;
    if (forced.length) game = forced[b.mgPlayed.length % forced.length];
    else {
      let pool = ORDER.filter((g) => !b.mgPlayed.includes(g));
      if (!pool.length) {
        b.mgPlayed = [];
        pool = ORDER.filter((g) => g !== b.lastGame);
      }
      const lastStyle = b.lastGame && MINIGAMES[b.lastGame].style;
      const varied = pool.filter((g) => MINIGAMES[g].style !== lastStyle);
      if (varied.length) pool = varied;
      const weight = (g) => {
        const age = history.age('minigames', g);
        return age === Infinity ? 14 : Math.min(14, 1 + age * 0.6);
      };
      const total = pool.reduce((t, g) => t + weight(g), 0);
      let r = Math.random() * total;
      game = pool[pool.length - 1];
      for (const g of pool) {
        r -= weight(g);
        if (r <= 0) {
          game = g;
          break;
        }
      }
    }
    b.mgPlayed.push(game);
    b.lastGame = game;
    history.use('minigames', [game]);
    return game;
  };

  R.pickFormat = function (def, ids) {
    const b = this.board;
    const forced = process.env.MG_FORMAT;
    let key = 'ffa';
    if (def.kind === 'ffa') {
      const ok = (k) => ids.length >= (FORMATS[k].min || 0);
      if (forced && FORMATS[forced]) key = ok(forced) ? forced : 'ffa';
      else if (!forced) {
        const r = Math.random();
        if (r < 0.2 && ok('teams')) key = 'teams';
        else if (r >= 0.2 && r < 0.36 && ok('solo')) key = 'solo';
        if (key !== 'ffa' && key === b.lastFormat) key = 'ffa';
      }
    }
    b.lastFormat = key;
    if (key === 'teams') {
      const order = shuffle(ids);
      return { key, teams: { red: order.filter((_, i) => i % 2 === 0), green: order.filter((_, i) => i % 2 === 1) } };
    }
    if (key === 'solo') {
      // Santa usually picks on whoever is winning
      const lead = this.boardRanking().filter((r) => ids.includes(r.id));
      const solo = lead.length && Math.random() < 0.6 ? lead[0].id : pick(ids);
      return { key, solo, teams: { red: [solo], green: ids.filter((id) => id !== solo) } };
    }
    return { key };
  };

  R.pickTwist = function (def, fmt, ids) {
    const b = this.board;
    const forced = process.env.MG_TWIST;
    const solo = fmt.key !== 'ffa';
    const allowed = Object.entries(TWISTS).filter(([k, t]) => t.kinds.includes(def.kind) && !(solo && t.solo) && !(t.notFirst && b.turn < 2) && ids.length >= 2);
    let key = null;
    if (forced) key = allowed.some(([k]) => k === forced) ? forced : null;
    else if (!b.lastTwist && Math.random() < TWIST_CHANCE && allowed.length) {
      const total = allowed.reduce((t, [, x]) => t + x.weight, 0);
      let r = Math.random() * total;
      key = allowed[allowed.length - 1][0];
      for (const [k, x] of allowed) {
        r -= x.weight;
        if (r <= 0) {
          key = k;
          break;
        }
      }
    }
    b.lastTwist = key;
    if (!key) return null;
    const t = { key, ...TWISTS[key] };
    if (key === 'underdog') {
      const ranking = this.boardRanking().filter((r) => ids.includes(r.id));
      const last = ranking[ranking.length - 1];
      const first = ranking[0];
      if (!last || (last.stars === first.stars && last.cookies === first.cookies)) {
        b.lastTwist = null;
        return null;
      }
      t.target = last.id;
      t.text = `${last.name} is in last place, so their prize is tripled.`;
    }
    return t;
  };

  R.prizeText = function (def, fmt, twist) {
    const tk = twist && twist.key;
    if (tk === 'star') return 'Winner: a Christmas Star ⭐';
    if (fmt.key === 'solo') return tk === 'double' ? 'Beat everyone: 30 cookies. Lose: the others get 12 each' : 'Beat everyone: 15 cookies. Lose: the others get 6 each';
    if (fmt.key === 'teams' || def.kind === 'team') return tk === 'winner' ? 'Winning team: 15 cookies each. Losers: nothing' : `Winning team: ${tk === 'double' ? 20 : 10} cookies each`;
    if (def.kind === 'cocoa') return tk === 'double' ? "Everyone who doesn't spill it: 12 cookies" : "Everyone who doesn't spill it: 6 cookies";
    if (tk === 'winner') return 'Winner: 20 cookies. Everyone else: nothing';
    if (tk === 'double') return '1st: 20 cookies, 2nd: 12, 3rd: 8';
    return '1st: 10 cookies, 2nd: 6, 3rd: 4';
  };

  // Twist effects that happen after the prizes are handed out
  R.applyTwist = function (out, ids) {
    const twist = this.mg.twist;
    if (!twist) return;
    out.twist = { key: twist.key, title: twist.title, icon: twist.icon };
    const add = (id, n) => {
      out.deltas[id] = (out.deltas[id] || 0) + n;
      const row = out.rows.find((r) => r.id === id);
      if (row) row.cookies = out.deltas[id];
    };
    const L = LINES.mg.twistResult;
    if (twist.key === 'heist' && out.winners.length) {
      let pot = 0;
      for (const id of ids.filter((x) => !out.winners.includes(x))) {
        const lost = this.lose(this.players.get(id), 3);
        if (lost) add(id, -lost);
        pot += lost;
      }
      const share = Math.floor(pot / out.winners.length);
      for (const id of out.winners) add(id, this.gain(this.players.get(id), share));
      if (pot) out.lines.push(fill(pick(L.heist), { names: listNames(out.winners.map((id) => this.name(id))), n: pot }));
    }
    if (twist.key === 'coal' && out.last && out.last.length && out.last.length < ids.length) {
      for (const id of out.last) {
        const lost = this.lose(this.players.get(id), 5);
        if (lost) add(id, -lost);
      }
      out.lines.push(fill(pick(L.coal), { names: listNames(out.last.map((id) => this.name(id))) }));
    }
    if (twist.key === 'star' && out.winners.length) {
      out.stars = Object.fromEntries(out.winners.map((id) => [id, 1]));
      out.lines.push(fill(pick(L.star), { names: listNames(out.winners.map((id) => this.name(id))) }));
    }
    if (twist.key === 'underdog' && twist.target && out.deltas[twist.target]) {
      out.lines.push(fill(pick(L.underdog), { name: this.name(twist.target), n: out.deltas[twist.target] }));
    }
    if (twist.key === 'double') out.lines.push(pick(L.double));
  };

  R.scoreMinigame = function (def, ids) {
    const out = this.scoreMinigameBase(def, ids);
    this.applyTwist(out, ids);
    return out;
  };

  R.scoreMinigameBase = function (def, ids) {
    const live = this.mg.live;
    const deltas = {};
    const winners = [];
    const twist = this.mg.twist;
    const tk = twist && twist.key;
    const prize = (id, n, win) => {
      const p = this.players.get(id);
      if (!p) return;
      let amount = n;
      if (tk === 'winner') amount = win ? (def.kind === 'team' || this.mg.format.key === 'teams' ? 15 : 20) : 0;
      if (tk === 'double') amount *= 2;
      if (tk === 'underdog' && id === twist.target) amount *= 3;
      if (tk === 'star' && win) {
        amount = 0;
        p.b.stars++;
      }
      deltas[id] = this.gain(p, amount);
      if (win) {
        p.b.mgWins++;
        winners.push(id);
      }
    };
    let rows = [];
    let lines = [];

    if (def.kind === 'team') {
      const avg = (team) => (team.length ? team.reduce((s, id) => s + ((live[id] && live[id].v) || 0), 0) / team.length : 0);
      const red = avg(this.mg.teams.red);
      const green = avg(this.mg.teams.green);
      const win = red === green ? null : red > green ? 'red' : 'green';
      for (const team of ['red', 'green']) for (const id of this.mg.teams[team]) prize(id, win === null ? 3 : win === team ? 10 : 2, win === team);
      rows = ids.map((id) => ({ id, team: this.mg.teams.red.includes(id) ? 'red' : 'green', score: (live[id] && live[id].v) || 0, cookies: deltas[id] || 0 }))
        .sort((x, y) => (x.team === win ? -1 : 1) - (y.team === win ? -1 : 1) || y.score - x.score);
      lines = [win ? fill(pick(LINES.mg.tug), { team: win === 'red' ? 'red' : 'green' }) : pick(LINES.mg.tugTie)];
      return { rows, winners, deltas, lines, teamTotals: { red: Math.round(red), green: Math.round(green) }, winTeam: win };
    }

    if (def.kind === 'cocoa') {
      const spiller = this.mg.cocoa.holder;
      for (const id of ids) prize(id, id === spiller ? 0 : 6, id !== spiller);
      rows = ids.map((id) => ({ id, spilled: id === spiller, passes: this.mg.cocoa.passes[id] || 0, cookies: deltas[id] || 0 })).sort((x, y) => x.spilled - y.spilled);
      lines = [fill(pick(LINES.mg.spill), { name: this.name(spiller) })];
      const sp = this.players.get(spiller);
      if (sp && sp.person && sp.person.roasts.length && Math.random() < 0.5) lines.push(pick(sp.person.roasts));
      return { rows, winners, deltas, lines, spiller, last: [spiller] };
    }

    this.finalizeSpecial(def, ids);
    const fmt = this.mg.format;
    if (fmt.key === 'teams' || fmt.key === 'solo') {
      // Teams compare average scores (lower is better for timing games)
      const has = (id) => live[id] && typeof live[id].score === 'number';
      const better = def.better === 'low' ? -1 : 1;
      const avg = (team) => {
        const xs = team.filter(has).map((id) => live[id].score);
        return xs.length ? xs.reduce((a, c) => a + c, 0) / xs.length : null;
      };
      const red = avg(this.mg.teams.red);
      const green = avg(this.mg.teams.green);
      let win = null;
      if (red !== null && (green === null || better * (red - green) > 0)) win = 'red';
      else if (green !== null && (red === null || better * (green - red) > 0)) win = 'green';
      const solo = fmt.key === 'solo';
      for (const team of ['red', 'green']) {
        for (const id of this.mg.teams[team]) {
          const won = win === team;
          const n = win === null ? 3 : solo ? (won ? (team === 'red' ? 15 : 6) : 0) : won ? 10 : 2;
          prize(id, n, won);
        }
      }
      rows = ids.map((id) => ({ id, team: this.mg.teams.red.includes(id) ? 'red' : 'green', score: has(id) ? live[id].score : null, cookies: deltas[id] || 0, info: this.mgInfo(def, live[id] || null) }))
        .sort((x, y) => (x.team === win ? -1 : 1) - (y.team === win ? -1 : 1) || (better > 0 ? (y.score ?? -1e9) - (x.score ?? -1e9) : (x.score ?? 1e9) - (y.score ?? 1e9)));
      const fmtNum = (v) => (v === null ? 0 : Math.round(v * 10) / 10);
      if (solo) {
        const name = this.name(fmt.solo);
        lines = [fill(pick(win === 'red' ? LINES.mg.soloWin : win === 'green' ? LINES.mg.soloLose : LINES.mg.tugTie), { name })];
      } else lines = [win ? fill(pick(LINES.mg.teamWin), { team: win }) : pick(LINES.mg.tugTie)];
      const out = { rows, winners, deltas, lines, teamTotals: { red: fmtNum(red), green: fmtNum(green) }, winTeam: win };
      if (def.kind === 'count') out.answer = this.mg.secret.answer;
      if (def.kind === 'melt') out.meltAt = Math.round(this.mg.secret.meltAt / 100) / 10;
      return out;
    }
    // Free-for-all: rank by score
    const scored = ids.filter((id) => live[id] && typeof live[id].score === 'number');
    const dir = def.better === 'low' ? 1 : -1;
    scored.sort((a, c) => dir * (live[a].score - live[c].score));
    let place = 0;
    let prev = null;
    scored.forEach((id, i) => {
      if (live[id].score !== prev) place = i;
      prev = live[id].score;
      prize(id, PLACE_PRIZE[place] || 2, place === 0);
      rows.push({ id, place: place + 1, score: live[id].score, cookies: deltas[id] || 0, info: this.mgInfo(def, live[id]) });
    });
    ids.filter((id) => !scored.includes(id)).forEach((id) => rows.push({ id, place: null, score: null, cookies: 0, info: this.mgInfo(def, live[id] || null) }));
    lines = winners.length ? [fill(pick(LINES.mg.win), { names: listNames(winners.map((id) => this.name(id))) })] : [pick(LINES.mg.nobody)];
    const out = { rows, winners, deltas, lines };
    out.last = rows.length > 1 ? (rows.some((r) => r.place === null) ? rows.filter((r) => r.place === null) : rows.filter((r) => r.place === Math.max(...rows.map((x) => x.place)))).map((r) => r.id) : [];
    if (def.kind === 'count') {
      out.answer = this.mg.secret.answer;
      lines.unshift(`There were ${this.mg.secret.answer} reindeer!`);
    }
    if (def.kind === 'melt') {
      out.meltAt = Math.round(this.mg.secret.meltAt / 100) / 10;
      lines.unshift(`He melted at ${out.meltAt} seconds!`);
    }
    return out;
  };

  // Turns raw answers into scores for the games the server judges
  R.finalizeSpecial = function (def, ids) {
    const live = this.mg.live;
    if (def.kind === 'shell') {
      const rounds = this.mg.secret.rounds || [];
      for (const id of ids) {
        const l = live[id];
        if (!l) continue;
        l.score = rounds.filter((r, i) => l.picks && l.picks[i] === r.final).length;
      }
    }
    if (def.kind === 'unique') {
      const counts = {};
      ids.forEach((id) => live[id] && live[id].pick && (counts[live[id].pick] = (counts[live[id].pick] || 0) + 1));
      const uniq = Object.keys(counts).filter((n) => counts[n] === 1).map(Number).sort((a, c) => a - c);
      for (const id of ids) {
        const l = live[id];
        if (!l || !l.pick) continue;
        l.dupe = counts[l.pick] > 1;
        l.score = l.dupe ? null : uniq.indexOf(l.pick) + 1;
      }
    }
    if (def.kind === 'melt') {
      for (const id of ids) {
        const l = live[id];
        if (!l) continue;
        l.score = l.done && l.releasedAt != null ? Math.round(l.releasedAt / 100) / 10 : null;
      }
    }
  };

  R.mgInfo = function (def, l) {
    const g = this.mg.game;
    if (!l) return def.kind === 'melt' ? 'Never pressed' : 'No score';
    if (g === 'count') return l.guess != null ? `Guessed ${l.guess}` : 'No guess';
    if (g === 'shell') return `${l.score || 0} of 3`;
    if (g === 'unique') return l.pick ? `Picked ${l.pick}${l.dupe ? ' (not alone!)' : ''}` : 'No pick';
    if (g === 'melt') return l.score != null ? `Let go at ${l.score.toFixed(1)}s` : l.holding ? 'Still holding: melted! 💧' : 'Never pressed';
    if (l.score == null) return 'No score';
    if (g === 'reflex') return `${Math.round(l.score)} ms average`;
    return `${Math.round(l.score).toLocaleString()} ${def.unit}`.trim();
  };

  // Phones report minigame progress / final scores here
  R.mgAction = function (p, a) {
    if (this.st.name !== 'mg-play' || !this.mg || !this.st.participants.includes(p.id)) return { ok: false };
    a = a || {};
    const live = (this.mg.live[p.id] = this.mg.live[p.id] || { v: 0, done: false, score: null });
    const elapsed = Date.now() - this.st.startedAt;
    if (this.mg.game === 'cocoa') {
      const c = this.mg.cocoa;
      if (a.pass && c.holder === p.id && a.pass !== p.id && this.players.has(a.pass) && this.st.participants.includes(a.pass) && Date.now() - c.lastPass > 300) {
        c.holder = a.pass;
        c.lastPass = Date.now();
        c.passes[p.id] = (c.passes[p.id] || 0) + 1;
        this.sync();
        return { ok: true };
      }
      return { ok: false };
    }
    const goAt = this.st.startedAt + (this.st.data.countdown || 0);
    if (this.mg.game === 'count') {
      const n = Math.round(Number(a.answer));
      if (live.done || !Number.isFinite(n) || n < 0 || n > 99) return { ok: false };
      live.guess = n;
      live.score = Math.abs(n - this.mg.secret.answer);
      live.done = true;
      this.sync();
      this.checkComplete();
      return { ok: true };
    }
    if (this.mg.game === 'shell') {
      const r = Number(a.round);
      const pk = Number(a.pick);
      const rounds = this.st.data.rounds || [];
      if (!rounds[r] || ![0, 1, 2].includes(pk)) return { ok: false };
      live.picks = live.picks || {};
      if (live.picks[r] !== undefined) return { ok: false };
      if (Date.now() - goAt > rounds[r].tEnd + 1500) return { ok: false };
      live.picks[r] = pk;
      live.v = Object.keys(live.picks).length;
      this.scheduleSync();
      return { ok: true };
    }
    if (this.mg.game === 'unique') {
      const n = Math.round(Number(a.pick));
      if (live.done || !(n >= 1 && n <= 10)) return { ok: false };
      live.pick = n;
      live.done = true;
      this.sync();
      this.checkComplete();
      return { ok: true };
    }
    if (this.mg.game === 'melt') {
      if (a.hold && !live.done && !live.holding) {
        live.holding = true;
        this.scheduleSync();
      } else if (a.release && live.holding && !live.done) {
        live.holding = false;
        live.releasedAt = Math.max(0, Date.now() - goAt);
        live.v = Math.round(live.releasedAt / 100) / 10;
        live.done = true;
        this.sync();
        this.checkComplete();
      }
      return { ok: true };
    }
    if (typeof a.progress === 'number' && Number.isFinite(a.progress)) {
      // Taps can't outrun 20 per second
      const cap = this.mg.game === 'dash' || this.mg.game === 'tug' ? Math.max(0, (elapsed - 2500) / 50) : 1e6;
      live.v = Math.max(0, Math.min(a.progress, cap));
    }
    if (a.done) {
      live.done = true;
      const sc = Number(a.score);
      live.score = Number.isFinite(sc) ? Math.max(0, Math.min(sc, 1e6)) : live.v;
      if (this.mg.game === 'dash' || this.mg.game === 'tug') live.score = live.v;
      if (a.detail && Array.isArray(a.detail)) live.detail = a.detail.slice(0, 5).map((x) => (Number.isFinite(+x) ? Math.round(+x) : null));
      this.sync();
      this.checkComplete();
      return { ok: true };
    }
    if (Array.isArray(a.detail)) live.detail = a.detail.slice(0, 5).map((x) => (Number.isFinite(+x) ? Math.round(+x) : null));
    this.scheduleSync();
    return { ok: true };
  };

  R.mgLiveView = function () {
    if (!this.mg) return null;
    const out = { live: {} };
    const hideScore = ['count', 'unique'].includes(this.mg.game);
    for (const [id, l] of Object.entries(this.mg.live)) {
      out.live[id] = { v: l.v, done: l.done, score: hideScore ? null : l.score, detail: l.detail || null, holding: !!l.holding, picks: l.picks || null };
    }
    if (this.mg.teams) {
      const avg = (team) => (team.length ? team.reduce((s, id) => s + ((this.mg.live[id] && this.mg.live[id].v) || 0), 0) / team.length : 0);
      out.rope = { red: avg(this.mg.teams.red), green: avg(this.mg.teams.green) };
    }
    if (this.mg.cocoa) out.cocoa = { holder: this.mg.cocoa.holder, passes: this.mg.cocoa.passes };
    return out;
  };

  // ───────────── the end ─────────────
  R.bonusStars = async function () {
    const players = this.activeIds().map((id) => this.players.get(id));
    const defs = this.board.bonus.map((k) => BONUS.find((x) => x.key === k));
    const bonuses = [];
    const lines = [pick(LINES.board.bonusIntro)];
    for (const d of defs) {
      const vals = players.map((p) => p.b[d.stat] || 0);
      const max = d.low ? Math.min(...vals) : Math.max(0, ...vals);
      if (!players.length || (d.low ? max < 1 : max < 1)) {
        bonuses.push({ key: d.key, title: d.title, emoji: d.emoji, desc: 'Nobody', players: [], line: fill(pick(LINES.board.bonusNone), { title: d.title }) });
        continue;
      }
      const won = players.filter((p) => (p.b[d.stat] || 0) === max);
      won.forEach((p) => p.b.stars++);
      bonuses.push({ key: d.key, title: d.title, emoji: d.emoji, desc: d.desc(max), players: won.map((p) => this.publicPlayer(p)), line: fill(pick(LINES.board.bonus), { title: d.title, names: listNames(won.map((p) => p.name)) }) });
    }
    await this.phase('board-bonus', { bonuses: bonuses.map(({ stat, ...rest }) => rest), lines });
  };

  R.boardRanking = function () {
    return [...this.players.values()].filter((p) => p.b)
      .map((p) => ({ ...this.publicPlayer(p), score: p.b.stars, stars: p.b.stars, cookies: p.b.cookies, delta: 0 }))
      .sort((a, c) => c.stars - a.stars || c.cookies - a.cookies || a.name.localeCompare(c.name));
  };

  R.boardFinale = async function () {
    const ranking = this.boardRanking();
    const same = (a, c) => a.stars === c.stars && a.cookies === c.cookies;
    const winners = ranking.filter((r) => same(r, ranking[0]));
    const last = ranking[ranking.length - 1];
    const coal = ranking.length > 2 && !same(last, ranking[0]) ? ranking.filter((r) => same(r, last)) : [];
    const top = ranking[0];
    const lines = {
      intro: pick(LINES.final.intro),
      awards: [],
      coal: coal.length ? fill(pick(LINES.final.coal), { name: listNames(coal.map((c) => c.name)) }) : null,
      winner: fill(pick(LINES.final.winner), { name: listNames(winners.map((w) => w.name)) }),
      outro: fill(pick(LINES.final.outro), { name: pick(ranking).name }).replace('The Naughty List', 'North Pole Party'),
    };
    const summary = `with ${top.stars} star${top.stars === 1 ? '' : 's'} and ${top.cookies} cookie${top.cookies === 1 ? '' : 's'}`;
    await this.phase('final', { mode: 'board', ranking, winners: winners.map((w) => w.id), coal: coal.map((c) => c.id), awards: [], lines, summary });
  };

  // ───────────── what the TV and phones see ─────────────
  R.boardHostView = function () {
    const b = this.board;
    if (!b) return null;
    const players = {};
    for (const p of this.players.values()) if (p.b) players[p.id] = { pos: p.b.pos, cookies: p.b.cookies, stars: p.b.stars, items: p.b.items };
    return {
      id: b.id, W: b.layout.W, H: b.layout.H, start: b.layout.start, fork: b.layout.fork,
      nodes: b.layout.nodes.map((n) => ({ id: n.id, x: n.x, y: n.y, type: n.type, next: n.next })),
      landmarks: b.landmarks, star: b.star, turn: b.turn, turns: b.turns, active: b.active, order: b.order, lastThree: b.lastThree,
      players, starCost: this.starCost(), items: ITEMS,
      rule: b.rule ? { key: b.rule.key, title: b.rule.title, icon: b.rule.icon, text: b.rule.text } : null,
    };
  };

  R.boardPlayerView = function (p, base) {
    const st = this.st;
    const d = st.data || {};
    const b = this.board;
    const mine = p.b ? { cookies: p.b.cookies, stars: p.b.stars, items: p.b.items.map((k) => ({ key: k, ...ITEMS[k] })) } : null;
    const active = b && b.active ? this.publicPlayer(this.players.get(b.active)) : null;
    const inIt = (st.participants || []).includes(p.id);
    const sub = st.subs ? st.subs[p.id] : undefined;
    const others = this.activeIds().filter((id) => id !== p.id).map((id) => ({ ...this.publicPlayer(this.players.get(id)), cookies: this.players.get(id).b ? this.players.get(id).b.cookies : 0 }));
    const rule = b && b.rule ? { title: b.rule.title, icon: b.rule.icon, text: b.rule.text } : null;
    const out = { ...base, board: mine, active, rule, myTurn: !!(b && b.active === p.id), turn: b ? b.turn : 0, turns: b ? b.turns : 0, canAnswer: inIt, answered: sub !== undefined };
    switch (st.name) {
      case 'board-turn':
        return { ...out, others, starCost: this.starCost() };
      case 'board-fork':
        return { ...out, options: d.options };
      case 'board-star':
        return { ...out, cost: d.cost };
      case 'board-vote':
      case 'board-pick':
      case 'board-quiz':
        return { ...out, kind: d.kind || st.name, title: d.title, icon: d.icon, text: d.text, options: d.options, choice: sub ? sub.choice : null, subject: d.subject || null };
      case 'mg-intro':
        return {
          ...out, game: d.game, title: d.title, icon: d.icon, how: d.phone, team: d.teams ? (d.teams.red.includes(p.id) ? 'red' : d.teams.green.includes(p.id) ? 'green' : null) : null,
          format: d.format, formatTitle: d.formatTitle, solo: d.solo ? this.publicPlayer(this.players.get(d.solo)) : null, isSolo: d.solo === p.id,
          twist: d.twist, prizeText: d.prizeText,
        };
      case 'mg-play': {
        const lv = this.mgLiveView() || {};
        const team = d.teams ? (d.teams.red.includes(p.id) ? 'red' : d.teams.green.includes(p.id) ? 'green' : null) : null;
        const c = lv.cocoa;
        return {
          ...out, game: d.game, title: d.title, icon: d.icon, how: d.phone, countdown: d.countdown, playMs: d.playMs, seed: d.seed, team,
          rounds: d.rounds ? d.rounds.map(({ tPick, tEnd }) => ({ tPick, tEnd })) : null, paradeMs: d.paradeMs || null,
          myLive: this.mg && this.mg.live[p.id] ? { picks: this.mg.live[p.id].picks || null, holding: !!this.mg.live[p.id].holding, releasedAt: this.mg.live[p.id].releasedAt ?? null, guess: this.mg.live[p.id].guess ?? null, pick: this.mg.live[p.id].pick ?? null } : null,
          rope: lv.rope || null, done: !!(this.mg && this.mg.live[p.id] && this.mg.live[p.id].done),
          cocoa: c ? { holder: c.holder, holderName: this.name(c.holder), mine: c.holder === p.id, others: this.st.participants.filter((id) => id !== p.id).map((id) => this.publicPlayer(this.players.get(id))).filter(Boolean) } : null,
        };
      }
      case 'mg-results': {
        const row = (d.rows || []).find((r) => r.id === p.id);
        return { ...out, title: d.title, format: d.format, gained: (d.deltas || {})[p.id] || 0, star: !!(d.stars && d.stars[p.id]), won: (d.winners || []).includes(p.id), row: row || null, spilled: d.spiller === p.id };
      }
      case 'board-land':
      case 'board-item':
      case 'board-star-result':
        return { ...out, gained: (d.deltas || {})[p.id] || 0, title: d.title || null };
      default:
        return out;
    }
  };
};

module.exports.ITEMS = ITEMS;
module.exports.STAR_COST = STAR_COST;
module.exports.TWISTS = TWISTS;
module.exports.RULES = RULES;
module.exports.BONUS = BONUS;
