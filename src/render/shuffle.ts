/** The opening shuffle's tile paths, in screen pixels (design: docs/superpowers/specs/2026-12-25-tiles-3d-design.md). */
export const SHUFFLE_TILES = 136;

export interface ShuffleSpot { x: number; y: number; z: number; yaw: number }

const rnd = (i: number, k: number) => { const x = Math.sin(i * 91.7 + k * 271.3) * 43758.5453; return x - Math.floor(x); };
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const SWIRL_END = 0.62;

/** Where tile i is at progress t (0..1): swirling face down around the middle of the table like an automatic table,
 *  then sliding into its wall spot. z is height above the felt (floorZ: one tile's height, for the swirl); yaw is the turn in the table's plane. */
export function shufflePose(i: number, t: number, target: ShuffleSpot, center: { x: number; y: number }, radius: number, floorZ = target.z): ShuffleSpot {
  const r = radius * (0.2 + 0.8 * Math.sqrt(rnd(i, 1)));
  const a0 = rnd(i, 2) * Math.PI * 2;
  const spin = (u: number) => a0 + 9 * u * (1 - (0.4 * u) / SWIRL_END);      // fast at first, easing off
  const swirlAt = (u: number) => {
    const a = spin(u), rr = r * (0.95 + 0.05 * Math.sin(6 * u + 5 * rnd(i, 3)));
    return { x: center.x + Math.cos(a) * rr, y: center.y + Math.sin(a) * rr, z: floorZ, yaw: a + Math.PI / 2 };
  };
  if (t <= SWIRL_END) return swirlAt(Math.max(0, t));
  const k = easeInOut(Math.min(1, (t - SWIRL_END) / (1 - SWIRL_END)));
  const s = swirlAt(SWIRL_END);
  // turn the short way round to the wall's direction (a tile looks the same turned half a circle)
  let goal = target.yaw;
  while (goal - s.yaw > Math.PI / 2) goal -= Math.PI;
  while (s.yaw - goal > Math.PI / 2) goal += Math.PI;
  const lift = Math.sin(Math.PI * k) * 10;                                   // a little hop as it slides into place
  return { x: s.x + (target.x - s.x) * k, y: s.y + (target.y - s.y) * k, z: s.z + (target.z - s.z) * k + lift, yaw: s.yaw + (goal - s.yaw) * k };
}
