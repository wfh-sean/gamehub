// Names, numbers and words the TV and the phones share.
export const MEET = 5.8, FIST = 5, PER = 10000, PINS = [{ n: 'Red', c: '#e0372f' }, { n: 'Orange', c: '#f08a1d' }, { n: 'Yellow', c: '#f4d03a' }, { n: 'Green', c: '#3fae5a' }, { n: 'Teal', c: '#2fb8c1' }, { n: 'Purple', c: '#8d5bd1' }, { n: 'Pink', c: '#ef6fae' }, { n: 'White', c: '#f4f1e8' }];
// Style for anything in a player's color. Yellow and white need dark lettering.
export const tint = c => `--p:${PINS[c].c}` + (c === 2 || c === 7 ? ';--t:#1f2a44;--s:transparent' : '');
export const GAMES = [
  { id: 'cross', name: 'Red Light, Green Light', go: 'Hold RUN while the sign says GO.', stop: 'Let go before it says STOP. Then hold still. Your phone can feel you move.', set: 'cross' },
  { id: 'lunch', name: 'Lunchbox', go: 'Pick a lunchbox.', stop: 'That\u2019s it. That\u2019s all we\u2019re telling you.', set: 'lunch' },
  { id: 'tower', name: 'Tug of War', go: 'Tap on the beat, together with your team.', stop: 'Once per team, all press STEP IN at the same moment to trip the other side.', set: 'tower' },
  { id: 'street', name: 'Marbles', go: 'Pick a partner. Somebody you trust.', stop: 'You\u2019ll each get ten marbles.', set: 'street' },
  { id: 'hop', name: 'Hopscotch', go: 'In every pair, one square holds you and one doesn\u2019t.', stop: 'Everybody knows a few answers. Nobody has to tell the truth.', set: 'hop' },
  { id: 'base', name: 'Home Base', go: 'Shove everybody else out of the circle.', stop: 'When two are left, HOME lights up. Hold it alone for four seconds, or shove them out.', set: 'base' }];
export const PERK = [{ n: 'No help', t: 'You\u2019re on your own.' }, { n: 'One free mistake', t: 'The first time you\u2019d be out, you aren\u2019t.' }, { n: 'Teacher\u2019s pet', t: 'A small edge in every game.' }];
export const DEBTS = [
  [[8400, 'to a horse'], [9900, 'in library fines'], [11200, 'to a gym you can\u2019t quit'], [12750, 'in parking tickets, same spot'], [10300, 'to a psychic who saw this coming'], [13600, 'in baby shower gifts'], [9250, 'in late video rentals'], [15500, 'to your own mother'], [12100, 'for a haunted piano'], [10900, 'in free trials'], [16400, 'for a goat\u2019s legal defense'], [14800, 'for a wedding you weren\u2019t invited to'], [13200, 'to a magician. He made it disappear'], [11800, 'in scented candles']],
  [[31000, 'in burritos, four easy payments each'], [27500, 'for a boat named Regret'], [34200, 'to a high school mascot'], [28900, 'in collectible cups'], [36000, 'for a ferret\u2019s surgery'], [25700, 'to a fantasy football league'], [38400, 'for a degree in puppetry'], [29300, 'for a hot tub. You have no yard'], [33100, 'in airport sandwiches'], [26800, 'to a guy named Dennis'], [37600, 'for concert tickets, upper deck'], [30500, 'for a timeshare in Gary, Indiana'], [35200, 'for a ghost tour that never ended']],
  [[58000, 'for a timeshare inside a mall'], [71300, 'for one Band-Aid'], [64500, 'for a truck that won\u2019t fit your garage'], [55900, 'to three different Dennises'], [68200, 'for a zoo membership. You kept the zebra'], [62400, 'in phone game gems'], [73700, 'for half a wedding'], [59800, 'for a bathroom that\u2019s still not done'], [66600, 'to a man in a red suit'], [70900, 'for a lake house. No lake'], [57200, 'to the tooth fairy'], [61500, 'for a statue of yourself']]];
export const BOTS = ['Gary', 'Linda', 'Dennis', 'Tammy', 'Rhonda', 'Kyle', 'Barb', 'Chet'];
export const cash = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
export const PAIRS = 14;
