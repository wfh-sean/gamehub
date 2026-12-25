// Shape kit. Every model in town is poured into one of these and comes out as a single mesh.
import { BufferGeometry, BufferAttribute, Matrix4, Vector3, Color, ShapeUtils, Vector2 } from 'three';
// Surfaces the paint shader (gfx.js) knows how to draw.
export const K = { PAINT: 0, WIN: 1, GLASS: 2, ROAD: 3, SLAB: 4, GRASS: 5, SAND: 6, WATER: 7, WOOD: 8, NEON: 9, BULBS: 10, METAL: 11, FELT: 12, BRICK: 13, ROOF: 14, STONE: 15, ICE: 16, SIGN: 17, TERRAZZO: 18, SCREEN: 19, LEAF: 20 };
const cc = {}, col = c => cc[c] || (cc[c] = (() => { const v = new Color().setStyle(c, 'srgb-linear'); return [v.r, v.g, v.b]; })());
const V = new Vector3(), W = new Vector3();
export const TAU = Math.PI * 2;
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.D = []; this.I = []; this.lights = []; this.m = new Matrix4(); this.flip = false; this.st = []; }
  // Work inside a moved / turned / scaled space.
  at(x, y, z, o, fn) {
    if (typeof o === 'function') { fn = o; o = {}; } const { ry = 0, rx = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = o;
    const a = new Matrix4().makeTranslation(x, y, z); if (ry) a.multiply(new Matrix4().makeRotationY(ry)); if (rx) a.multiply(new Matrix4().makeRotationX(rx)); if (rz) a.multiply(new Matrix4().makeRotationZ(rz)); if (sx !== 1 || sy !== 1 || sz !== 1) a.multiply(new Matrix4().makeScale(sx, sy, sz));
    const was = this.m, f = this.flip; this.m = was.clone().multiply(a); if (sx * sy * sz < 0) this.flip = !f; this.nm = null; fn(this); this.m = was; this.flip = f; this.nm = null; return this;
  }
  nmat() { if (this.nm) return this.nm; const e = this.m.elements, k = [0, 1, 2].map(i => 1 / (e[i * 4] ** 2 + e[i * 4 + 1] ** 2 + e[i * 4 + 2] ** 2)); return this.nm = [e[0] * k[0], e[1] * k[0], e[2] * k[0], e[4] * k[1], e[5] * k[1], e[6] * k[1], e[8] * k[2], e[9] * k[2], e[10] * k[2]]; }
  v(x, y, z, a, b, c, m, u = 0, v = 0, rgb) {
    const e = this.m.elements, q = this.nmat(), i = this.P.length / 3; this.P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
    let X = q[0] * a + q[3] * b + q[6] * c, Y = q[1] * a + q[4] * b + q[7] * c, Z = q[2] * a + q[5] * b + q[8] * c; const l = Math.hypot(X, Y, Z) || 1; this.N.push(X / l, Y / l, Z / l);
    const h = rgb || col(m.c || '#ffffff'); this.C.push(h[0], h[1], h[2], m.r == null ? .6 : m.r); this.D.push(m.k || 0, u, v, m.e == null ? 0 : m.e); return i;
  }
  t(a, b, c) { this.flip ? this.I.push(a, c, b) : this.I.push(a, b, c); }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  // Box standing on y, edges softly rounded so they catch the light.
  box(x, y, z, w, h, d, m, o = {}) {
    const { ry = 0, b = Math.min(.035, w * .2, h * .2, d * .2), top = m.top || m, bot = true } = o; if (ry || o.rx || o.rz) return this.at(x, y, z, { ry, rx: o.rx, rz: o.rz }, () => this.box(0, 0, 0, w, h, d, m, { ...o, ry: 0, rx: 0, rz: 0, b }));
    const X = w / 2, Z = d / 2, cw = m.cw || .34, ch = m.ch || .32, cells = m.k === K.WIN || m.k === K.GLASS || m.k === K.BULBS || m.k === K.SCREEN, nu = L => cells ? Math.max(1, Math.round(L / cw)) : L, nv = cells ? Math.max(1, Math.round(h / ch)) : h;
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], id = {};
    F.forEach(([a, e, c], f) => { const mm = e > 0 ? top : m; for (const s of [-1, 1]) for (const t of [-1, 1]) { let px, py, pz, u, v; if (a) { px = a * X; py = s * (h / 2 - b); pz = t * (Z - b); u = (t * -a * .5 + .5) * nu(d); v = (s * .5 + .5) * nv; } else if (e) { px = s * (X - b); py = e * h / 2; pz = t * (Z - b); u = (s * .5 + .5) * w; v = (t * .5 + .5) * d; } else { px = t * (X - b); py = s * (h / 2 - b); pz = c * Z; u = (t * c * .5 + .5) * nu(w); v = (s * .5 + .5) * nv; } id[f + ',' + s + ',' + t] = this.v(x + px, y + h / 2 + py, z + pz, a, e, c, mm, u, v); } });
    const g = (f, s, t) => id[f + ',' + s + ',' + t], face = (f, r) => { if (f === 3 && !bot) return; const a = g(f, -1, -1), c = g(f, -1, 1), e = g(f, 1, 1), i = g(f, 1, -1); r ? this.q(a, i, e, c) : this.q(a, c, e, i); };
    face(0, true); face(1, false); face(2, false); face(3, true); face(4, false); face(5, true);
    if (b > 0) { // edges and corners
      for (const s of [-1, 1]) { // vertical edges, top and bottom edges
        for (const t of [-1, 1]) { const A = s > 0 ? 0 : 1, B = t > 0 ? 4 : 5, a = g(A, -1, t), c = g(A, 1, t), e = g(B, 1, s), i = g(B, -1, s); s * t > 0 ? this.q(a, c, e, i) : this.q(a, i, e, c); }
        const T = s > 0 ? 2 : 3; if (T === 3 && !bot) continue;
        for (const t of [-1, 1]) { const A = t > 0 ? 0 : 1, a = g(A, s, -1), c = g(A, s, 1), e = g(T, t, 1), i = g(T, t, -1); s * t > 0 ? this.q(a, i, e, c) : this.q(a, c, e, i); const B = t > 0 ? 4 : 5, a2 = g(B, s, -1), c2 = g(B, s, 1), e2 = g(T, 1, t), i2 = g(T, -1, t); s * t > 0 ? this.q(a2, c2, e2, i2) : this.q(a2, i2, e2, c2); for (const p of [-1, 1]) { const q0 = g(p > 0 ? 0 : 1, s, t), q1 = g(T, p, t), q2 = g(B, s, p); s * t * p > 0 ? this.t(q0, q1, q2) : this.t(q0, q2, q1); } }
      }
    } return this;
  }
  // Extruded floor plan. pts go counter-clockwise seen from above ([x, z] pairs).
  prism(pts, y0, y1, m, o = {}) {
    const n = pts.length, cw = m.cw || .34, ch = m.ch || .32, cells = m.k === K.WIN || m.k === K.GLASS || m.k === K.BULBS || m.k === K.SCREEN, { top = m.top || m, taper = 1, cap = true, cx = 0, cz = 0, sharp = .8 } = o, h = y1 - y0, nv = cells ? Math.max(1, Math.round(h / ch)) : h;
    const E = pts.map((p, i) => { const q = pts[(i + 1) % n], a = q[0] - p[0], c = q[1] - p[1], l = Math.hypot(a, c) || 1e-6; return { l, n: [-c / l, a / l] }; }); let per = E.reduce((s, e) => s + e.l, 0), k = cells ? Math.max(3, Math.round(per / cw)) / per : 1, s = 0; const tp = p => [cx + (p[0] - cx) * taper, cz + (p[1] - cz) * taper], sl = (1 - taper) * .5;
    const nn = i => { const a = E[(i + n - 1) % n].n, c = E[i % n].n; return a[0] * c[0] + a[1] * c[1] > sharp ? [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2] : null; };
    for (let i = 0; i < n; i++) { const e = E[i], p = pts[i], q = pts[(i + 1) % n], a = nn(i) || e.n, c = nn(i + 1) || e.n, P = tp(p), Q = tp(q), u0 = s * k, u1 = (s + e.l) * k; s += e.l; const A = this.v(p[0], y0, p[1], a[0], sl, a[1], m, u0, 0), B = this.v(q[0], y0, q[1], c[0], sl, c[1], m, u1, 0), C = this.v(Q[0], y1, Q[1], c[0], sl, c[1], m, u1, nv), D = this.v(P[0], y1, P[1], a[0], sl, a[1], m, u0, nv); this.q(A, B, C, D); }
    if (cap) { const T = pts.map(tp), ids = T.map(p => this.v(p[0], y1, p[1], 0, 1, 0, top, p[0], p[1])); for (const [a, b, c] of ShapeUtils.triangulateShape(T.map(p => new Vector2(p[0], p[1])), [])) { const A = T[a], B = T[b], C = T[c]; ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0) ? this.t(ids[a], ids[c], ids[b]) : this.t(ids[a], ids[b], ids[c]); } }
    return this;
  }
  // Spun shape: prof = [[radius, y], ...] bottom to top.
  lathe(x, y, z, prof, m, o = {}) {
    const { seg = 20, a0 = 0, a1 = TAU, sharp = .82, nu = 0 } = o, n = prof.length, S = [], cells = m.k === K.WIN || m.k === K.GLASS || m.k === K.BULBS, cw = m.cw || .34, ch = m.ch || .32; let len = 0; for (let i = 0; i < n - 1; i++) { const a = prof[i + 1][0] - prof[i][0], b = prof[i + 1][1] - prof[i][1], l = Math.hypot(a, b) || 1e-6; S.push({ n: [b / l, -a / l], l, at: len }); len += l; }
    const R = Math.max(...prof.map(p => p[0])), U = nu || (cells ? Math.max(3, Math.round(R * Math.abs(a1 - a0) / cw)) : R * Math.abs(a1 - a0));
    for (let i = 0; i < n - 1; i++) { const s = S[i], p = S[i - 1], q = S[i + 1], A = p && p.n[0] * s.n[0] + p.n[1] * s.n[1] > sharp ? [(p.n[0] + s.n[0]) / 2, (p.n[1] + s.n[1]) / 2] : s.n, B = q && q.n[0] * s.n[0] + q.n[1] * s.n[1] > sharp ? [(q.n[0] + s.n[0]) / 2, (q.n[1] + s.n[1]) / 2] : s.n, v0 = cells ? Math.round(s.at / ch) : s.at, v1 = cells ? Math.round((s.at + s.l) / ch) : s.at + s.l; let la, lb; const mm = prof[i][2] || m;
      for (let j = 0; j <= seg; j++) { const t = a0 + (a1 - a0) * j / seg, c = Math.cos(t), d = Math.sin(t), u = j / seg * U, a = this.v(x + c * prof[i][0], y + prof[i][1], z + d * prof[i][0], c * A[0], A[1], d * A[0], mm, u, v0), b = this.v(x + c * prof[i + 1][0], y + prof[i + 1][1], z + d * prof[i + 1][0], c * B[0], B[1], d * B[0], mm, u, v1); if (j) this.q(la, lb, b, a); la = a; lb = b; } } return this;
  }
  cyl(x, y, z, r0, r1, h, m, o = {}) { const t = m.top || m, b = Math.min(.03, r1 * .3, h * .3); return this.lathe(x, y, z, r1 < .001 ? [[r0, 0], [0, h]] : [[r0, 0], [r1, h - b], [r1 - b, h, t], [0, h]], m, { seg: 14, sharp: .6, ...o }); }
  sph(x, y, z, r, m, o = {}) { const { sy = 1, seg = 16, y0 = -1, y1 = 1 } = o, n = Math.max(4, Math.round(seg * .55)), P = []; for (let i = 0; i <= n; i++) { const a = Math.asin(y0) + (Math.asin(y1) - Math.asin(y0)) * i / n; P.push([Math.cos(a) * r, Math.sin(a) * r * sy]); } return this.lathe(x, y, z, P, m, { seg, sharp: .3 }); }
  // Round pipe along points; good for neon, rails and railings.
  tube(pts, r, m, o = {}) {
    const { seg = 6, closed = false, r1 = r } = o, n = pts.length, T = pts.map((p, i) => { const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; return new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); }); let u = Math.abs(T[0].y) > .9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0), len = 0, prev = null, first = null; u.addScaledVector(T[0], -u.dot(T[0])).normalize();
    for (let i = 0; i < n + (closed ? 1 : 0); i++) { const p = pts[i % n], t = T[i % n]; u.addScaledVector(t, -u.dot(t)).normalize(); const w = V.crossVectors(t, u).clone(); if (i) { const q = pts[i - 1]; len += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } const R = r + (r1 - r) * i / Math.max(1, n - 1), ring = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, c = Math.cos(a), s = Math.sin(a); W.copy(u).multiplyScalar(c).addScaledVector(w, s); ring.push(this.v(p[0] + W.x * R, p[1] + W.y * R, p[2] + W.z * R, W.x, W.y, W.z, m, len, j / seg)); } if (prev) for (let j = 0; j < seg; j++) this.q(prev[j], prev[j + 1], ring[j + 1], ring[j]); prev = ring; first = first || ring; }
    return this;
  }
  // Flat plate facing +z, centered on x, standing on y. uv = [u0, v0, u1, v1] into the sign sheet.
  plate(x, y, z, w, h, m, uv = [0, 0, 1, 1], o = {}) { const X = w / 2, two = o.two, a = this.v(x - X, y, z, 0, 0, 1, m, uv[0], uv[1]), b = this.v(x + X, y, z, 0, 0, 1, m, uv[2], uv[1]), c = this.v(x + X, y + h, z, 0, 0, 1, m, uv[2], uv[3]), d = this.v(x - X, y + h, z, 0, 0, 1, m, uv[0], uv[3]); this.q(a, b, c, d); if (two) { const e = this.v(x - X, y, z, 0, 0, -1, m, uv[2], uv[1]), f = this.v(x + X, y, z, 0, 0, -1, m, uv[0], uv[1]), g = this.v(x + X, y + h, z, 0, 0, -1, m, uv[0], uv[3]), i = this.v(x - X, y + h, z, 0, 0, -1, m, uv[2], uv[3]); this.q(e, i, g, f); } return this; }
  // Flat plate lying on the ground, facing up. Reads the right way from +z.
  mat(x, y, z, w, d, m, uv = [0, 0, w, d]) { const X = w / 2, Z = d / 2; this.q(this.v(x - X, y, z + Z, 0, 1, 0, m, uv[0], uv[1]), this.v(x + X, y, z + Z, 0, 1, 0, m, uv[2], uv[1]), this.v(x + X, y, z - Z, 0, 1, 0, m, uv[2], uv[3]), this.v(x - X, y, z - Z, 0, 1, 0, m, uv[0], uv[3])); return this; }
  // Flat ribbon along a path on the ground.
  ribbon(pts, w, y, m, closed) { const n = pts.length; let L, R, len = 0; for (let i = 0; i < n + (closed ? 1 : 0); i++) { const p = pts[i % n], a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l; if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); const l1 = this.v(p[0] - nx * w / 2, y, p[1] - nz * w / 2, 0, 1, 0, m, len, 0), r1 = this.v(p[0] + nx * w / 2, y, p[1] + nz * w / 2, 0, 1, 0, m, len, 1); if (i) this.q(L, R, r1, l1); L = l1; R = r1; } return this; }
  // A sculpted figure (see sculpt.js), already colored.
  fig(s, m = {}) { const o = this.P.length / 3, n = s.p.length / 3; m.k = m.k || 0; for (let i = 0; i < n; i++) this.v(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2], s.n[i * 3], s.n[i * 3 + 1], s.n[i * 3 + 2], { k: m.k || (s.k ? s.k[i] : 0), r: m.r == null ? s.c[i * 4 + 3] : m.r, e: m.e }, 0, 0, m.c ? col(m.c) : [s.c[i * 4], s.c[i * 4 + 1], s.c[i * 4 + 2]]); for (let i = 0; i < s.i.length; i += 3) this.t(o + s.i[i], o + s.i[i + 1], o + s.i[i + 2]); return this; }
  // A pool of colored light on the streets at night.
  light(x, y, z, c, r = 2, p = 1) { V.set(x, y, z).applyMatrix4(this.m); const h = col(c); this.lights.push([V.x, V.y, V.z, h[0] ** 2.2 * p, h[1] ** 2.2 * p, h[2] ** 2.2 * p, r]); return this; }
  done() {
    const g = new BufferGeometry(), n = this.P.length / 3, N = new Int8Array(n * 4), C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(this.N[i * 3 + k] * 127); for (let k = 0; k < 4; k++) C[i * 4 + k] = Math.max(0, Math.min(255, Math.round(this.C[i * 4 + k] * 255))); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new BufferAttribute(N, 4, true)); g.setAttribute('col', new BufferAttribute(C, 4, true)); g.setAttribute('dat', new BufferAttribute(new Float32Array(this.D), 4)); g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.lights = this.lights; g.computeBoundingSphere(); return g;
  }
}
// Floor plans (counter-clockwise from above).
export const plan = {
  round: (r, n = 24, rz = r, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const a = -i / n * TAU; return [cx + Math.cos(a) * r, cz + Math.sin(a) * rz]; }),
  rect: (w, d, r = 0, n = 4, cx = 0, cz = 0) => { const X = w / 2, Z = d / 2; if (!r) return [[cx - X, cz - Z], [cx - X, cz + Z], [cx + X, cz + Z], [cx + X, cz - Z]]; const o = []; for (const [sx, sz, a] of [[-1, 1, Math.PI], [1, 1, Math.PI / 2], [1, -1, 0], [-1, -1, -Math.PI / 2]]) for (let i = 0; i <= n; i++) { const t = a - i / n * Math.PI / 2; o.push([cx + sx * (X - r) + Math.cos(t) * r, cz + sz * (Z - r) + Math.sin(t) * r]); } return o; },
  // Curved slab, bulging toward +z.
  arc: (R, th, a, n = 14, cz = 0) => { const o = [], A = Math.PI / 2; for (let i = 0; i <= n; i++) { const t = A + a / 2 - a * i / n; o.push([Math.cos(t) * R, Math.sin(t) * R - R + cz + th / 2]); } for (let i = n; i >= 0; i--) { const t = A + a / 2 - a * i / n; o.push([Math.cos(t) * (R - th), Math.sin(t) * (R - th) - R + cz + th / 2]); } return o; },
  // Three curved wings.
  wye: (len, w, n = 6) => { const o = []; for (let k = 0; k < 3; k++) { const a = Math.PI / 2 - k * TAU / 3, d = [Math.cos(a), Math.sin(a)], s = [d[1], -d[0]], a2 = a - TAU / 6, m = [Math.cos(a2), Math.sin(a2)], nx = a - TAU / 3, d2 = [Math.cos(nx), Math.sin(nx)], s2 = [d2[1], -d2[0]]; o.push([d[0] * len - s[0] * w / 2, d[1] * len - s[1] * w / 2], [d[0] * len + s[0] * w / 2, d[1] * len + s[1] * w / 2]); const p0 = [d[0] * len + s[0] * w / 2, d[1] * len + s[1] * w / 2], p2 = [d2[0] * len - s2[0] * w / 2, d2[1] * len - s2[1] * w / 2], p1 = [m[0] * w * .62, m[1] * w * .62]; for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); } } return o; },
  star: (r0, r1, n = 5, rot = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = rot - i / n * Math.PI, r = i % 2 ? r1 : r0; return [Math.cos(a) * r, Math.sin(a) * r]; }),
};
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
