// The building. Every phone and the TV grow the same floor from the same seed, so only the seed travels.
export const S = 3.2, H = 2.75, T = .18, Q = 10; // room square in meters, ceiling, wall thickness, light samples per square
export const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const KIND = { office: { open: .62, lamp: .62, bad: .2 }, pool: { open: .74, lamp: .55, bad: .08 }, garage: { open: .86, lamp: .3, bad: .35 }, party: { open: .66, lamp: .42, bad: .4 } };
export function makeWorld(seed, n, kind) {
  const r = rng(seed), K = KIND[kind], W = [new Uint8Array((n + 1) * (n + 1)).fill(1), new Uint8Array((n + 1) * (n + 1)).fill(1)], at = (x, z) => z * (n + 1) + x; // W[0]: wall on a square's west side, W[1]: on its north side
  const seen = new Set([0]), st = [[0, 0]], D = [[1, 0], [-1, 0], [0, 1], [0, -1]], cut = (x, z, dx, dz) => { if (dx) W[0][at(x + (dx > 0 ? 1 : 0), z)] = 0; else W[1][at(x, z + (dz > 0 ? 1 : 0))] = 0; };
  while (st.length) { const [x, z] = st[st.length - 1], o = D.filter(([a, b]) => x + a >= 0 && z + b >= 0 && x + a < n && z + b < n && !seen.has((z + b) * n + x + a)); if (!o.length) { st.pop(); continue; } const [a, b] = o[r() * o.length | 0]; cut(x, z, a, b); seen.add((z + b) * n + x + a); st.push([x + a, z + b]); }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { if (x && r() < K.open) W[0][at(x, z)] = 0; if (z && r() < K.open) W[1][at(x, z)] = 0; }
  const wall = (d, x, z) => x < 0 || z < 0 || x > n || z > n || (d ? x >= n : z >= n) ? 0 : W[d][at(x, z)], posts = []; for (let z = 1; z < n; z++) for (let x = 1; x < n; x++) if (!wall(0, x, z) && !wall(0, x, z - 1) && !wall(1, x, z) && !wall(1, x - 1, z) && r() < .45) posts.push([x * S, z * S]);
  const lamps = []; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) if (r() < K.lamp) lamps.push({ x, z, bad: r() < K.bad });
  const w = { seed, n, kind, wall, posts, lamps, size: n * S, r };
  // Does a straight line cross a wall?
  w.clear = (ax, az, bx, bz) => { const cross = (p, q, u, v, d) => { const lo = Math.min(p, q) / S, hi = Math.max(p, q) / S; for (let k = Math.ceil(lo); k <= hi; k++) { const t = (k * S - p) / (q - p || 1e-9), c = Math.floor((u + (v - u) * t) / S); if (d ? wall(1, c, k) : wall(0, k, c)) return true; } return false; }; return !cross(ax, bx, az, bz, 0) && !cross(az, bz, ax, bx, 1); };
  // Slide a round body along the walls.
  w.push = (p, rad = .32) => { const cx = Math.floor(p.x / S), cz = Math.floor(p.z / S), R = rad + T / 2, box = (x0, z0, x1, z1) => { const nx = Math.max(x0, Math.min(x1, p.x)), nz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - nx, dz = p.z - nz, d = Math.hypot(dx, dz); if (d < R && d > 1e-6) { p.x = nx + dx / d * R; p.z = nz + dz / d * R; } }; for (let k = 0; k < 2; k++) for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 2; x++) { if (wall(0, x, z)) box(x * S, z * S, x * S, (z + 1) * S); if (wall(1, x, z + 1)) box(x * S, (z + 1) * S, (x + 1) * S, (z + 1) * S); if (wall(1, x, z)) box(x * S, z * S, (x + 1) * S, z * S); } posts.forEach(([x, z]) => box(x - .16, z - .16, x + .16, z + .16)); return p; };
  w.path = (ax, az, bx, bz) => { const c = v => Math.max(0, Math.min(n - 1, Math.floor(v / S))), a = c(az) * n + c(ax), b = c(bz) * n + c(bx), from = { [b]: b }, q = [b]; for (const i of q) { if (i === a) break; const x = i % n, z = i / n | 0; if (!wall(0, x, z) && x && !(i - 1 in from)) { from[i - 1] = i; q.push(i - 1); } if (!wall(0, x + 1, z) && x < n - 1 && !(i + 1 in from)) { from[i + 1] = i; q.push(i + 1); } if (!wall(1, x, z) && z && !(i - n in from)) { from[i - n] = i; q.push(i - n); } if (!wall(1, x, z + 1) && z < n - 1 && !(i + n in from)) { from[i + n] = i; q.push(i + n); } } const out = []; let i = a; while (i !== b && i in from) { i = from[i]; out.push([(i % n + .5) * S, ((i / n | 0) + .5) * S]); } return out; };
  return w;
}
// How much ceiling light reaches each spot, with soft shadows behind walls. R steady, G flickering lamps, B corner shade.
export function bakeLight(w) {
  const { n, lamps, clear, wall } = w, N = n * Q, out = new Float32Array(N * N * 4), sq = S / Q, jit = [[-.25, -.6], [.25, .6], [-.25, .6], [.25, -.6]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) * sq, z = (j + .5) * sq, k = (j * N + i) * 4; let a = 0, b = 0;
    for (const l of lamps) { const lx = (l.x + .5) * S, lz = (l.z + .5) * S, d2 = (lx - x) ** 2 + (lz - z) ** 2; if (d2 > 130) continue; let v = 0; for (const [p, q] of jit) if (clear(x, z, lx + p, lz + q)) v++; const e = v / 4 * 7.5 / (d2 + 6.2) + (d2 < 40 ? .035 * (1 - d2 / 40) : 0); if (l.bad) b += e; else a += e; }
    const cx = i / Q | 0, cz = j / Q | 0, fx = x - cx * S, fz = z - cz * S; let d = 9; if (wall(0, cx, cz)) d = Math.min(d, fx); if (wall(0, cx + 1, cz)) d = Math.min(d, S - fx); if (wall(1, cx, cz)) d = Math.min(d, fz); if (wall(1, cx, cz + 1)) d = Math.min(d, S - fz); w.posts.forEach(([p, q]) => { d = Math.min(d, Math.hypot(x - p, z - q)); });
    out[k] = a; out[k + 1] = b; out[k + 2] = 1 - .5 * Math.exp(-d * 3.2); out[k + 3] = 1;
  }
  return { N, data: out };
}
