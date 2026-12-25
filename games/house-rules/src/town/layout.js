// Where everything stands in the miniature. x goes right, z comes toward the camera, y is up.
export const STEP = 4.6, HX = 23, HZ = 13.8, N = 32;
export const spot = i => {
  i = ((i % N) + N) % N;
  if (i <= 10) return { x: -HX + i * STEP, z: HZ, side: 'f', ry: 0 };
  if (i <= 16) return { x: HX, z: HZ - (i - 10) * STEP, side: 'r', ry: -Math.PI / 2 };
  if (i <= 26) return { x: HX - (i - 16) * STEP, z: -HZ, side: 'b', ry: 0 };
  return { x: -HX, z: -HZ + (i - 26) * STEP, side: 'l', ry: Math.PI / 2 };
};
export const CORNERS = [0, 10, 16, 26];
// Middle of the building plot that belongs to a space. Local +z is the front door.
export const lot = i => {
  const s = spot(i), d = 5.05;
  if (s.side === 'f') return { x: s.x, z: s.z - d, ry: 0 };
  if (s.side === 'r') return { x: s.x + d, z: s.z, ry: -Math.PI / 2 };
  if (s.side === 'b') return { x: s.x, z: s.z - d, ry: 0 };
  return { x: s.x - d, z: s.z, ry: Math.PI / 2 };
};
export const BOARD = { x0: -34, x1: 34, z0: -24.5, z1: 18.6 };
