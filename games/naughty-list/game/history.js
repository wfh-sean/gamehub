'use strict';
// Remembers what you've played recently, across games and across nights, so the next game
// leans toward minigames and questions you haven't seen in a while.
// Saved as .party-history.json next to the game. Delete it to start fresh.

const fs = require('fs');
const path = require('path');
const P = require('./paths');

const FILE = path.join(P.HOME, '.party-history.json');
const KEEP = 120; // most recent items remembered per kind
const OFF = () => process.env.NO_HISTORY === '1';

let data = null;

function load() {
  if (data) return data;
  data = {};
  if (OFF()) return data;
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (raw && typeof raw === 'object') data = raw;
  } catch {
    /* no history yet */
  }
  return data;
}

function save() {
  if (OFF()) return;
  try {
    fs.writeFileSync(FILE, JSON.stringify(data));
  } catch {
    /* read-only folder: history just won't carry over */
  }
}

/** Marks items as just played (newest last) */
function use(kind, keys) {
  const d = load();
  const list = (d[kind] || []).filter((k) => !keys.includes(k));
  d[kind] = [...list, ...keys].slice(-KEEP);
  save();
}

/** How many plays ago an item was used (Infinity if not remembered) */
function age(kind, key) {
  const list = load()[kind] || [];
  const i = list.lastIndexOf(key);
  return i < 0 ? Infinity : list.length - i;
}

/** Orders items so the ones not used recently come first; each group stays shuffled */
function freshFirst(kind, items, keyOf = (x) => x) {
  const list = load()[kind] || [];
  const recent = new Set(list.slice(-Math.max(1, Math.floor(items.length * 0.6))));
  const fresh = items.filter((x) => !recent.has(keyOf(x)));
  const stale = items.filter((x) => recent.has(keyOf(x))).sort((a, b) => age(kind, keyOf(b)) - age(kind, keyOf(a)));
  return [...fresh, ...stale];
}

function reset() {
  data = {};
  save();
}

module.exports = { use, age, freshFirst, reset, FILE };
