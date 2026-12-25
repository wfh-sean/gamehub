'use strict';
// Text helpers: cleaning what players type, and deciding whether a "lie"
// is actually the truth (so the phone can say "that's true, write a lie").

const NUMBER_WORDS = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6',
  seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12',
  twenty: '20', hundred: '100', thousand: '1000',
};
const STOP = new Set(['a', 'an', 'the', 'my', 'his', 'her', 'their', 'our', 'of', 'some', 'and', 'to']);

function clean(text, max = 60) {
  return String(text ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => NUMBER_WORDS[w] || w)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .filter((w) => !STOP.has(w))
    .join(' ');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// True when two answers say the same thing, allowing small typos.
function sameAnswer(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (x.replace(/ /g, '') === y.replace(/ /g, '')) return true;
  const longest = Math.max(x.length, y.length);
  if (longest < 5) return false;
  const allowed = longest <= 8 ? 1 : longest <= 16 ? 2 : 3;
  return levenshtein(x, y) <= allowed;
}

// "Is this lie actually the truth?" Checks the truth plus any alternate spellings.
function matchesTruth(guess, truth, alts = []) {
  return [truth, ...alts].some((t) => sameAnswer(guess, t));
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Picks like drawing from a shuffled deck: the same list (a set of Santa lines, a person's
// roasts) goes through every item before any repeats, and never repeats back to back.
const decks = new WeakMap();
function pick(arr) {
  if (!arr || !arr.length) return undefined;
  if (arr.length === 1) return arr[0];
  let d = decks.get(arr);
  if (!d || d.len !== arr.length) {
    d = { len: arr.length, order: [], last: -1 };
    decks.set(arr, d);
  }
  if (!d.order.length) {
    d.order = shuffle(arr.map((_, i) => i));
    if (d.order[d.order.length - 1] === d.last) d.order.unshift(d.order.pop());
  }
  d.last = d.order.pop();
  return arr[d.last];
}

// Joins names the way a person would say them: "Sam", "Sam and Jo", "Sam, Jo and Lee".
function listNames(names) {
  const n = names.filter(Boolean);
  if (n.length <= 1) return n[0] || '';
  return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

// Fills {tokens} in a template from an object.
function fill(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
}

module.exports = { clean, normalize, sameAnswer, matchesTruth, shuffle, pick, listNames, fill, levenshtein };
