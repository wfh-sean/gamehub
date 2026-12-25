'use strict';
// The North Pole Party board: a loop with a fork in the middle.
//
//    L ─── scenic route (top) ───► R
//    │ ╲                          ▲ │
//    │   ─ Krampus Alley (middle) ┘ │
//    ◄──────── bottom path ◄────────┘
//
// Coordinates are on a 1600 x 800 canvas. R is the start.

const { shuffle } = require('./text');

const W = 1600;
const H = 800;
const L = [150, 400];
const R = [1450, 400];

// Points spaced evenly along a polyline (endpoints excluded)
function sample(points, count) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    segs.push({ x1, y1, x2, y2, len, start: total });
    total += len;
  }
  const out = [];
  for (let k = 1; k <= count; k++) {
    const d = (total * k) / (count + 1);
    const s = segs.find((g) => d >= g.start && d <= g.start + g.len) || segs[segs.length - 1];
    const t = (d - s.start) / s.len;
    out.push([Math.round(s.x1 + (s.x2 - s.x1) * t), Math.round(s.y1 + (s.y2 - s.y1) * t)]);
  }
  return out;
}

// Rounded corners: add intermediate points near each corner
function rounded(points, r = 70) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1];
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    const a = Math.hypot(cx - px, cy - py);
    const b = Math.hypot(nx - cx, ny - cy);
    const p1 = [cx - ((cx - px) / a) * r, cy - ((cy - py) / a) * r];
    const p2 = [cx + ((nx - cx) / b) * r, cy + ((ny - cy) / b) * r];
    const mid = [(p1[0] + p2[0] + cx * 2) / 4, (p1[1] + p2[1] + cy * 2) / 4];
    out.push(p1, mid, p2);
  }
  out.push(points[points.length - 1]);
  return out;
}

// Space types along each path (g gift, c coal, e event, i item, s Santa)
const BOTTOM = 'g g c g e g i g g c g s g e g'.split(' ');
const TOP = 'g i g e g g c g s g g i g e g'.split(' ');
const MIDDLE = 'e c g c s c e'.split(' ');
const TYPE = { g: 'gift', c: 'coal', e: 'event', i: 'item', s: 'santa' };

// Deals a path's spaces into a new order: no coal right after a junction, and no two
// coal, event, item or Santa spaces side by side
function arrange(types) {
  for (let tries = 0; tries < 400; tries++) {
    const a = shuffle(types);
    if (a[0] === 'c') continue;
    if (a.every((t, i) => i === 0 || t === 'g' || t !== a[i - 1])) return a;
  }
  return types;
}

// Sometimes one gift space becomes something else, so even the mix changes from game to game
function remix(types) {
  if (Math.random() < 0.5) return types;
  const a = types.slice();
  const gifts = a.map((t, i) => (t === 'g' ? i : -1)).filter((i) => i >= 0);
  a[gifts[Math.floor(Math.random() * gifts.length)]] = ['e', 'i', 'c', 's'][Math.floor(Math.random() * 4)];
  return a;
}

// random: deal the spaces in a new order (every real game). Tests can ask for the fixed board.
function build({ random = false } = {}) {
  const deal = (types, mix) => (random ? arrange(mix ? remix(types) : types) : types);
  const BOTTOM_T = deal(BOTTOM, true);
  const TOP_T = deal(TOP, true);
  const MIDDLE_T = deal(MIDDLE, false);
  const nodes = [];
  const add = (x, y, type, path) => {
    nodes.push({ id: nodes.length, x, y, type, path, next: [] });
    return nodes.length - 1;
  };
  const start = add(R[0], R[1], 'gift', 'start');
  const bottomPts = sample(rounded([R, [1450, 690], [150, 690], L]), BOTTOM.length);
  const bottom = bottomPts.map(([x, y], i) => add(x, y, TYPE[BOTTOM_T[i]], 'bottom'));
  const fork = add(L[0], L[1], 'gift', 'fork');
  const topPts = sample(rounded([L, [150, 110], [1450, 110], R]), TOP.length);
  const top = topPts.map(([x, y], i) => add(x, y, TYPE[TOP_T[i]], 'top'));
  const midPts = sample([L, R], MIDDLE.length).map(([x, y], i) => [x, y + (i % 2 ? 22 : -22)]);
  const middle = midPts.map(([x, y], i) => add(x, y, TYPE[MIDDLE_T[i]], 'middle'));

  const chain = (ids) => ids.forEach((id, i) => i < ids.length - 1 && nodes[id].next.push(ids[i + 1]));
  chain([start, ...bottom, fork]);
  chain([fork, ...top, start]);
  chain([fork, ...middle, start]);
  nodes[fork].forkLabels = { [top[0]]: { label: 'The scenic route', hint: 'Longer, more gifts', arrow: '⬆️' }, [middle[0]]: { label: 'Krampus Alley', hint: 'Shortcut, lots of coal', arrow: '➡️' } };
  return { W, H, start, fork, nodes };
}

// Places for landmarks (decorations inside the loops)
const LANDMARK_SPOTS = [
  [470, 250], [800, 245], [1150, 250],
  [470, 548], [800, 560], [1150, 548],
];

const DEFAULT_LANDMARKS = [
  { emoji: '🏭', label: "Santa's Workshop" },
  { emoji: '🦌', label: 'Reindeer Stables' },
  { emoji: '☕', label: 'Cocoa Café' },
  { emoji: '🎄', label: 'The Big Tree' },
  { emoji: '⛸️', label: 'Frozen Pond' },
  { emoji: '🏠', label: 'Elf Dorms' },
];

module.exports = { build, LANDMARK_SPOTS, DEFAULT_LANDMARKS };
