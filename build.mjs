// Builds the hub and every folder in games/. Nothing here needs to change when a game is added.
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process'; import { fileURLToPath } from 'url';
const root = path.dirname(fileURLToPath(import.meta.url)), rd = f => fs.readFileSync(path.join(root, f), 'utf8'), b64 = f => fs.readFileSync(path.join(root, 'node_modules/@fontsource', f)).toString('base64');
const face = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(f)}) format('woff2')}`;
fs.rmSync(path.join(root, 'public'), { recursive: true, force: true }); fs.mkdirSync(path.join(root, 'public'));
// Recorded announcer lines are kept in clips/ and committed, so a publish never records them again. The games look for them in node_modules/.cache/voice.
const clips = path.join(root, 'node_modules/.cache/voice'); fs.mkdirSync(path.join(root, 'clips'), { recursive: true }); fs.mkdirSync(path.dirname(clips), { recursive: true });
if (!fs.lstatSync(clips, { throwIfNoEntry: false })?.isSymbolicLink()) { fs.rmSync(clips, { recursive: true, force: true }); fs.symlinkSync('../../clips', clips); }
const games = []; let fonts = ''; const shim = (await build({ entryPoints: [path.join(root, 'hub/shim.js')], minify: true, target: 'es2017', write: false })).outputFiles[0].text.trim();
for (const id of fs.readdirSync(path.join(root, 'games'))) {
  const dir = path.join(root, 'games', id); if (!fs.existsSync(dir + '/game.json')) continue;
  if (!/^[a-z0-9-]+$/.test(id)) throw 'Folder names use small letters, numbers and dashes: ' + id;
  const g = JSON.parse(fs.readFileSync(dir + '/game.json', 'utf8')); for (const k of ['name', 'tag', 'min', 'max', 'time', 'color']) if (g[k] == null) throw `games/${id}/game.json needs "${k}"`;
  if (g.build) { if (!fs.existsSync(dir + '/node_modules')) fs.symlinkSync('../../node_modules', dir + '/node_modules'); execSync(g.build, { cwd: dir, stdio: 'inherit' }); }
  if (!fs.existsSync(dir + '/public/index.html')) throw `games/${id}/public/index.html is missing`;
  fs.cpSync(dir + '/public', path.join(root, 'public', id), { recursive: true }); { const f = path.join(root, 'public', id, 'index.html'), h = fs.readFileSync(f, 'utf8'); if (!h.includes('<head>')) throw id + ' needs a <head>'; fs.writeFileSync(f, h.replace('<head>', () => `<head><script>${shim}</script>`)); } if (g.font) fonts += face(g.font[0], 400, g.font[1]);
  const { build: _, font: __, ...pub } = g; games.push({ ...pub, id, cover: fs.readFileSync(dir + '/cover.svg', 'utf8').trim() });
}
games.sort((a, b) => (a.order || 99) - (b.order || 99) || a.name.localeCompare(b.name));
const opt = { bundle: true, minify: true, target: 'es2017', supported: { destructuring: true }, write: false, absWorkingDir: root };
const js = (await build({ ...opt, entryPoints: ['hub/hub.js'], format: 'iife', define: { GAMES: JSON.stringify(games) } })).outputFiles[0].text;
const css = (await build({ stdin: { contents: rd('hub/hub.css') + rd('hub/controls.css'), loader: 'css' }, minify: true, target: ['chrome70', 'safari13'], write: false })).outputFiles[0].text;
fs.writeFileSync(path.join(root, 'public/kit.js'), (await build({ ...opt, entryPoints: ['hub/kit.js'], format: 'esm' })).outputFiles[0].text);
fonts += face('Bowlby', 400, 'bowlby-one/files/bowlby-one-latin-400-normal.woff2') + face('Overpass', 700, 'overpass/files/overpass-latin-700-normal.woff2') + face('Overpass', 900, 'overpass/files/overpass-latin-900-normal.woff2');
const icon = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='#1f4a45'/><path fill='#e2553d' d='M10 14h13v36H10z'/><path fill='#f2b63c' d='M25 20h12v30H25z'/><path fill='#fff1d6' d='M39 10h14v40H39z'/><path fill='#a9713f' d='M6 50h52v7H6z'/></svg>");
fs.writeFileSync(path.join(root, 'public/index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"><title>The Game Shelf</title><meta name="theme-color" content="#1f4a45"><link rel="icon" href="${icon}"><style>${fonts}${css}</style></head><body><noscript>This page needs JavaScript.</noscript><script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`);
console.log('SHELF READY:', games.map(g => g.id).join(', '), fs.statSync(path.join(root, 'public/index.html')).size);
