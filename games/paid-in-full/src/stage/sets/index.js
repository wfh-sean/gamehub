// Every set, and the sculpted pieces they share. Used by the game and by the light baker.
import { plain, solve, POSE } from '../people.js'; import { NB, B } from '../rig.js'; import { cross } from './cross.js'; import { gym } from './gym.js'; import { lunch } from './lunch.js'; import { tower } from './tower.js'; import { street } from './street.js'; import { hop } from './hop.js'; import { base } from './base.js';
export const SETS = { gym, cross, lunch, tower, street, hop, base };
const pose = f => { const o = { x: 0, y: 0, z: 0, ry: 0, s: 1, pose: new Float32Array(NB * 3) }; f(o, (b, x, y = 0, z = 0) => o.pose.set([x, y, z], b * 3)); return solve(o, new Float64Array(NB * 12)); };
// The big crossing guard: one arm holds the sign up, the other hand says stop.
export const giantBones = pose((o, s) => { POSE.stand(o, 0, 0); o.pose.fill(0); s(B.RUA, .42, .5, 0); s(B.RFA, 2.02, .12, -.5); s(B.RHA, .25); s(B.LUA, .3, .78, 0); s(B.LFA, 2.05, .1, -1.5); s(B.LHA, .12); s(B.LTH, 0, .02, .1); s(B.RTH, 0, .02, .1); });
export const pieces = (people, props) => ({ car: f => c => plain(props.car, f(c)), lunchbox: pal => plain(props.lunchbox, pal), moon: pal => plain(props.moon, pal), giant: pal => plain(people.guard0, pal, giantBones), face: () => ({ ...plain(people.mirror, [[1, 1, 1, .02], [1, 1, 1, .02], [1, 1, 1, .02], [1, 1, 1, .02]], giantBones), c: null }) });
