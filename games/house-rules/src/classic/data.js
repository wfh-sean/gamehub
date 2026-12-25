// The Classic board: same town, different jobs for the spaces between the casinos. Numbers are our own, tuned with thousands of computer games.
// LATER: going first is an edge, so everybody else starts with this much more for each player ahead of them.
import { CASINOS, DISTRICTS, N } from '../data.js';
export const START = 1500, LATER = 20, PAYDAY = 200, FEE = 60, TAX = 150, STARS = 26, TOPS = 10, GUARD = 10;
// Up to five stars per casino. rent[0] is a bare place, rent[5] is the five-star resort. up is the price of each star.
const UP = [50, 80, 100, 130, 160, 200], MONEY = [
  [70, [5, 30, 85, 220, 350, 500]], [70, [5, 30, 85, 220, 350, 500]], [80, [10, 40, 110, 260, 400, 560]],
  [110, [10, 50, 140, 360, 520, 700]], [110, [10, 50, 140, 360, 520, 700]], [130, [15, 60, 170, 420, 600, 790]],
  [150, [15, 70, 200, 500, 680, 880]], [150, [15, 70, 200, 500, 680, 880]], [170, [20, 85, 235, 560, 760, 970]],
  [200, [20, 95, 270, 660, 860, 1080]], [200, [20, 95, 270, 660, 860, 1080]], [230, [25, 110, 310, 740, 960, 1190]],
  [250, [25, 120, 350, 810, 1040, 1280]], [250, [25, 120, 350, 810, 1040, 1280]], [290, [30, 145, 410, 920, 1160, 1410]],
  [320, [30, 160, 460, 1030, 1290, 1560]], [350, [35, 180, 520, 1120, 1400, 1700]], [390, [50, 225, 640, 1350, 1680, 2100]],
];
export const RIDE = [0, 30, 60, 120, 240], BILL = [0, 5, 12]; // station rent by how many you own; what the dice are multiplied by for one or both utilities
// Everything that can be owned. 0 to 17 are the casinos, 18 to 21 the stations, 22 and 23 the utilities.
export const PLACES = [
  ...CASINOS.map((c, i) => ({ id: i, k: 'casino', d: c.d, at: c.at, name: c.name, short: c.short, tag: c.tag, price: MONEY[i][0], rent: MONEY[i][1], up: UP[c.d] })),
  ...[['Front Station', 5, 'Mind the gap. And the seagull.'], ['East Station', 13, 'Next train: eventually.'], ['North Station', 21, 'Standing room only. Also, no seats.'], ['West Station', 29, 'End of the line. Please get off.']].map(([name, at, tag], i) => ({ id: 18 + i, k: 'station', d: 6, at, name, short: name, tag, price: 180, up: 0 })),
  ...[['Buzz Power', 14, 'Keeping the lights on since Tuesday.'], ['Polar Air', 23, 'It’s 114 outside. Name your price.']].map(([name, at, tag], i) => ({ id: 22 + i, k: 'util', d: 7, at, name, short: name, tag, price: 140, up: 0 })),
];
// color is for the little pips on dark backgrounds, band for anything with text on it.
export const SETS = [...DISTRICTS.map(d => ({ name: d.name, color: d.color })), { name: 'Monorail', color: '#e6edf3', band: '#1d5fa8' }, { name: 'Utilities', color: '#a9b4bf', band: '#56636f' }].map((d, i) => ({ band: d.color, ...d, c: PLACES.filter(p => p.d === i).map(p => p.id) }));
export const SPACES = Array.from({ length: N }, () => null);
PLACES.forEach(p => { SPACES[p.at] = { k: 'place', c: p.id, name: p.short }; });
const put = (k, name, ...at) => at.forEach(i => { SPACES[i] = { k, name }; });
put('start', 'Welcome Sign', 0); put('guard', 'Security', GUARD); put('jackpot', 'The Jackpot', 16); put('beep', 'Metal Detector', 26);
put('alley', 'Back Alley', 2, 18); put('lucky', 'Lucky Break', 7); put('tax', 'Tax Man', 28);
if (SPACES.some(s => !s)) throw 'classic board has a hole';
export { N };
