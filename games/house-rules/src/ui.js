// Bits both screens share: dice, escaping, casino cards.
import { CASINOS, DISTRICTS, PIECES, money } from './data.js'; export { money };
export const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), pic = (k, l) => `art/c${k}-${Math.max(1, l)}.webp`, face = c => `art/p${c}.webp`;
const PIP = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
export const die = (n, cls = '') => `<svg class='die ${cls}' viewBox='0 0 60 60'><rect x='2' y='2' width='56' height='56' rx='12'/>${(PIP[n] || []).map(([x, y]) => `<circle cx='${15 + x * 15}' cy='${15 + y * 15}' r='5.6'/>`).join('')}</svg>`;
export const dcol = k => DISTRICTS[CASINOS[k].d].color, dname = k => DISTRICTS[CASINOS[k].d].name, who = p => `<b style='--c:${PIECES[p.c].color};--k:${PIECES[p.c].ink}' class=who>${esc(p.n)}</b>`;
export const sizes = l => `<span class=sz>${[1, 2, 3, 4].map(i => `<i class='${i <= l ? 'on' : ''}'></i>`).join('')}</span>`;
export const plate = (k, l, extra = '', cls = '') => `<div class='plate ${cls}' style='--d:${dcol(k)}'><div class=ph1><img src='${pic(k, l)}' alt='' draggable=false>${extra}</div><div class=band>${dname(k)}</div><h3>${CASINOS[k].name}</h3></div>`;
export const SUIT = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, cardFace = (n, red = 1) => `<span class='pc ${red ? 'red' : ''}'><b>${SUIT[n] || n}</b><i>${red ? '\u2665' : '\u2660'}</i></span>`;
