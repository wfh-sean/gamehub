// A throw of two dice, worked out before it is shown: real tumbling and bouncing, then the faces are relabeled so the numbers the rules rolled end up on top.
export const EDGE = 2.6; const H = EDGE / 2, G = 60, DT = 1 / 240, INV = 6 / (EDGE * EDGE), KEEP = 4, { sqrt, abs, min, max, cos, sin, PI } = Math;
// Which way each number faces on the die (x right, y up, z to the camera).
export const FACE = { 1: [0, 0, 1], 6: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0], 5: [0, 1, 0], 2: [0, -1, 0] };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], unit = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); };
export const turn = (q, v) => { const [x, y, z, w] = q, a = w * v[0] + y * v[2] - z * v[1], b = w * v[1] + z * v[0] - x * v[2], c = w * v[2] + x * v[1] - y * v[0], d = -x * v[0] - y * v[1] - z * v[2]; return [a * w - d * x - b * z + c * y, b * w - d * y - c * x + a * z, c * w - d * z - a * y + b * x]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], axis = (v, a) => { const s = sin(a / 2), l = Math.hypot(...v) || 1; return [v[0] / l * s, v[1] / l * s, v[2] / l * s, cos(a / 2)]; };
const CORNERS = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * H, y * H, z * H]))), AXES = Object.values(FACE), CUBE = []; for (const a of AXES) for (let k = 0; k < 4; k++) CUBE.push(mul(axis([0, 1, 0], k * PI / 2), a[1] === 1 ? [0, 0, 0, 1] : a[1] === -1 ? axis([1, 0, 0], PI) : axis(cross(a, [0, 1, 0]), PI / 2))); // 24 ways to set down a die
// want: the two numbers. power: 0 to 1. pool: { x, z, rx, rz } the space the dice have to stay in. R: a random source. Gives 60 poses a second per die, relative to the pool's floor.
export function toss(want, power, pool, R = Math.random) {
  let best = null; for (let n = 0; n < 60; n++) { const t = one(power, pool, R); if (!t) continue; const off = abs(t.T - 1.55); if (!best || off < best.off) best = { ...t, off }; if (off < .22 || n > 24 && best.off < .5) break; }
  best = best || flat(pool); return { T: best.T, hits: best.hits, path: best.path.map((P, i) => { const last = P[P.length - 1].q, up = AXES.map(a => [turn(last, a)[1], a]).sort((a, b) => b[0] - a[0])[0][1], opts = CUBE.filter(q => { const v = turn(q, FACE[want[i]]); return v[0] * up[0] + v[1] * up[1] + v[2] * up[2] > .99; }), r = opts[R() * opts.length | 0]; return P.map(f => ({ p: f.p, q: mul(f.q, r) })); }) };
}
function one(power, pool, R) {
  const D = [0, 1].map(i => ({ p: [pool.x + (i ? 2.1 : -1.4) + (R() - .5) * 1.4 + 2.2, 6.4 + R() * 1.4, pool.z + 12.2 + R()], v: [-2.6 - R() * 2, 3.2 + power * 2 + R() * 1.5, -17 - power * 5 - R() * 3], q: unit([R() - .5, R() - .5, R() - .5, R() - .5]), w: [-9 - R() * 9 - power * 5, (R() - .5) * 12, (R() - .5) * 14], still: 0 })), path = [[], []], hits = []; let t = 0, k = 0;
  for (; t < 2.5; t += DT, k++) {
    D.forEach((d, i) => {
      d.v[1] -= G * DT; for (let a = 0; a < 3; a++) d.p[a] += d.v[a] * DT; const w = d.w, l = Math.hypot(...w); if (l > 1e-5) d.q = unit(mul(axis(w, l * DT), d.q)); let deep = 0, touch = 0; const rs = CORNERS.map(c => turn(d.q, c));
      for (let it = 0; it < 2; it++) for (const r of rs) { const y = d.p[1] + r[1]; if (y > 0) continue; if (!it) { deep = max(deep, -y); touch++; } const u = cross(w, r), vx = d.v[0] + u[0], vy = d.v[1] + u[1], vz = d.v[2] + u[2]; if (vy >= 0) continue; const e = vy < -5 ? .34 : 0, jn = -(1 + e) * vy / (1 + INV * (r[0] * r[0] + r[2] * r[2])); if (!it && vy < -6 && (!hits.length || t - hits[hits.length - 1].t > .05)) hits.push({ t, i, x: d.p[0] + r[0], z: d.p[2] + r[2], v: -vy }); const vt = Math.hypot(vx, vz), jt = vt > 1e-4 ? min(.42 * jn, vt / (1 + INV * EDGE * EDGE * .5)) : 0, J = [vt > 1e-4 ? -vx / vt * jt : 0, jn, vt > 1e-4 ? -vz / vt * jt : 0], T = cross(r, J); for (let a = 0; a < 3; a++) { d.v[a] += J[a]; w[a] += T[a] * INV; } }
      d.p[1] += deep * .6; if (touch) for (let a = 0; a < 3; a++) { w[a] *= 1 - 2.4 * DT; if (a !== 1) d.v[a] *= 1 - 2.2 * DT; }
      const dx = (d.p[0] - pool.x) / pool.rx, dz = (d.p[2] - pool.z) / pool.rz, o = sqrt(dx * dx + dz * dz); if (o > 1 && d.p[1] < 4.5) { const n = unit([dx / pool.rx, 0, dz / pool.rz]), vn = d.v[0] * n[0] + d.v[2] * n[2]; if (vn > 0) { d.v[0] -= n[0] * vn * 1.4; d.v[2] -= n[2] * vn * 1.4; } d.p[0] -= n[0] * .02; d.p[2] -= n[2] * .02; }
      d.still = touch > 2 && Math.hypot(...d.v) < .7 && Math.hypot(...w) < .7 ? d.still + 1 : 0;
    });
    const n = [0, 1, 2].map(a => D[1].p[a] - D[0].p[a]), l = Math.hypot(...n) || 1, R2 = EDGE * 1.32; if (l < R2) { const m = n.map(v => v / l), rel = m.reduce((s, v, a) => s + v * (D[1].v[a] - D[0].v[a]), 0); if (rel < 0) m.forEach((v, a) => { D[1].v[a] -= v * rel * .72; D[0].v[a] += v * rel * .72; }); m.forEach((v, a) => { if (a === 1) return; D[1].p[a] += v * (R2 - l) * .12; D[0].p[a] -= v * (R2 - l) * .12; }); }
    if (k % KEEP === 0) D.forEach((d, i) => path[i].push({ p: d.p.slice(), q: d.q.slice() })); if (D.every(d => d.still > 10)) break;
  }
  if (t >= 2.5) return null; // still rolling: throw again
  for (const [i, d] of D.entries()) { // press it flat over the last few frames
    const up = AXES.map(a => turn(d.q, a)).sort((a, b) => b[1] - a[1])[0]; if (up[1] < .985) return null; const fix = axis(cross(up, [0, 1, 0]), Math.acos(min(1, up[1]))), end = mul(fix, d.q), L = path[i], n = 8; const p = [d.p[0], H, d.p[2]]; for (let j = 0; j < n; j++) { const f = L[L.length - n + j], u = (j + 1) / n; if (!f) continue; const s = f.q.reduce((a, v, x) => a + v * end[x], 0) < 0 ? -1 : 1; f.q = unit(f.q.map((v, x) => v + (end[x] * s - v) * u)); f.p = f.p.map((v, x) => v + (p[x] - v) * u); } L.push({ p, q: end });
  }
  const a = D[0].p, b = D[1].p; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < EDGE * 1.28 || path.some(P => P[P.length - 1].p.some(v => !Number.isFinite(v)))) return null; return { T: path[0].length * KEEP * DT, path, hits };
}
// Never needed in testing, but a game should not stop because of a stubborn die.
const flat = pool => ({ T: .5, hits: [], path: [-1, 1].map(s => Array.from({ length: 30 }, (_, i) => ({ p: [pool.x + s * 2, H + (1 - i / 29) ** 2 * 6, pool.z], q: [0, 0, 0, 1] }))) });
