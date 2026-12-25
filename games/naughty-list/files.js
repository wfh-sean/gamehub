// The game reads its question files from "disk". In the browser they are packed in here instead.
import intake from './content/intake.json'; import naughty from './content/naughty.json'; import quips from './content/quips.json'; import sketches from './content/sketches.json';
const F = { 'intake.json': intake, 'naughty.json': naughty, 'quips.json': quips, 'sketches.json': sketches }, KEY = 'nl:history', name = f => String(f).split('/').pop();
export const readFileSync = f => { const n = name(f); if (F[n]) return JSON.stringify(F[n]); let t = null; if (n === 'family.json') t = window.NL_FAMILY; if (n === '.party-history.json') try { t = localStorage.getItem(KEY); } catch (e) { } if (!t) throw Object.assign(new Error('missing'), { code: 'ENOENT' }); return t; };
export const writeFileSync = (f, d) => { try { localStorage.setItem(KEY, d); } catch (e) { } }, existsSync = () => true;
export default { readFileSync, writeFileSync, existsSync };
