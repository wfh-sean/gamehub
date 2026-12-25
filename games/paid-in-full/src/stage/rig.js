// The skeleton everybody shares. Units are meters. People face +z, so their left hand is at +x.
export const B = { PEL: 0, BEL: 1, CHE: 2, HEA: 3, LUA: 4, LFA: 5, LHA: 6, RUA: 7, RFA: 8, RHA: 9, LTH: 10, LSH: 11, LFT: 12, RTH: 13, RSH: 14, RFT: 15 }, NB = 16;
export const PARENT = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14];
const L = [[.185, 1.405, -.005], [.302, 1.15, -.012], [.392, .925, .008]], G = [[.092, .92, 0], [.106, .5, .012], [.112, .085, -.012]], m = a => [-a[0], a[1], a[2]];
export const JOINT = [[0, .95, 0], [0, 1.04, 0], [0, 1.2, 0], [0, 1.5, -.005], ...L, ...L.map(m), ...G, ...G.map(m)];
