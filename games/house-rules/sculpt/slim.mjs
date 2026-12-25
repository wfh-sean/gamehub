// Optional: thins out the carved meshes where they are flat, so the town is lighter to draw. node slim.mjs <in> <out> <folder with meshoptimizer installed> [keep]
import fs from 'fs'; import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { unpack } from '../src/town/figs.js'; import { packAll } from './carve.mjs';
const [, , src, dst, lib, keep = '.38'] = process.argv, { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(lib + '/x.js').resolve('meshoptimizer')).href); await S.ready;
const u = fs.readFileSync(src), F = unpack(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)), out = {}; let a = 0, b = 0;
for (const n in F) { const f = F[n], nv = f.p.length / 3, at = new Float32Array(nv * 8); for (let i = 0; i < nv; i++) at.set([f.n[i * 3], f.n[i * 3 + 1], f.n[i * 3 + 2], f.c[i * 4], f.c[i * 4 + 1], f.c[i * 4 + 2], f.c[i * 4 + 3], f.k[i] / 11], i * 8);
  const [I, err] = S.simplifyWithAttributes(Uint32Array.from(f.i), f.p, 3, at, 8, [.35, .35, .35, 1.2, 1.2, 1.2, .3, 1], null, Math.max(600, Math.floor(f.i.length * keep / 3) * 3), .012), map = new Int32Array(nv).fill(-1), o = { p: [], n: [], c: [], k: [], i: [] };
  for (const v of I) { if (map[v] < 0) { map[v] = o.k.length; o.p.push(...f.p.subarray(v * 3, v * 3 + 3)); o.n.push(...f.n.subarray(v * 3, v * 3 + 3)); o.c.push(...f.c.subarray(v * 4, v * 4 + 4)); o.k.push(f.k[v]); } o.i.push(map[v]); }
  a += f.i.length / 3; b += I.length / 3; out[n] = o; console.log(n.padEnd(11), f.i.length / 3, '->', I.length / 3, 'triangles, error', err.toFixed(4)); }
const P = packAll(out); fs.writeFileSync(dst, P); console.log('total', a, '->', b, 'triangles;', u.length, '->', P.length, 'bytes');
