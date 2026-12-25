// Reads the carved figures (sculpt/carve.mjs) back into plain arrays.
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, out = {};
  for (const k in head) { const h = head[k], p = Float32Array.from(new Int16Array(buf, o + h.p, h.v * 3), v => v / 32767 * h.m); out[k] = { p, n: Float32Array.from(new Int8Array(buf, o + h.n, h.v * 3), v => v / 127), c: Float32Array.from(new Uint8Array(buf, o + h.c, h.v * 4), v => v / 255), k: new Uint8Array(buf, o + h.k, h.v), i: h.v > 65535 ? new Uint32Array(buf, o + h.i, h.t) : new Uint16Array(buf, o + h.i, h.t) }; }
  return out;
}
