// The real piston crown: a low pent dome with four valve pockets. The dome height is solved so that
// the closed chamber holds exactly the volume the compression ratio asks for.
import { SPEC, RAD, crankRadius, roofHeight, sideOf } from './spec.js';
import { crownHeight, valveLift, clearanceVolume } from './kinematics.js';

const R = SPEC.bore / 2;
const tdcCrown = crankRadius + SPEC.rodLength + SPEC.pinToCrown;
const POCKET_GAP = 2.0; // valve face to pocket floor, valves shut at top dead centre
const POCKET_MARGIN = 1.5; // pocket radius beyond the valve head
const ROOF_GAP = 0.9;
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const pocketRoom = (x, z) => {
  let room = Infinity;
  for (const kind of ['intake', 'exhaust']) {
    const v = SPEC[kind], side = sideOf(kind);
    if (x * side < 0) continue;
    const du = (x - v.x) / Math.cos(v.tilt * RAD), dz = Math.abs(z) - v.z;
    if (Math.hypot(du, dz) < v.headDia / 2 + POCKET_MARGIN)
      room = Math.min(room, roofHeight(x) - tdcCrown - POCKET_GAP);
  }
  return room;
};
const surface = (k, x, z) => {
  const room = roofHeight(x) - tdcCrown - ROOF_GAP;
  const dome = k * Math.max(0, 36 - Math.abs(x)) * smooth(38, 30, Math.hypot(x, z));
  return Math.min(dome, room, pocketRoom(x, z));
};
const chamberCc = (k) => {
  let sum = 0;
  const n = 160, h = (2 * R) / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = -R + (i + 0.5) * h, z = -R + (j + 0.5) * h;
      if (x * x + z * z < R * R) sum += roofHeight(x) - tdcCrown - surface(k, x, z);
    }
  return (sum * h * h) / 1000;
};
let lo = 0, hi = 0.3;
for (let i = 0; i < 24; i++) {
  const mid = (lo + hi) / 2;
  if (chamberCc(mid) > clearanceVolume) lo = mid; else hi = mid;
}
export const domeSlope = (lo + hi) / 2;
export const chamberVolume = chamberCc(domeSlope);

/** Crown surface relative to the flat crown reference, mm. */
export const crownSurface = (x, z) => surface(domeSlope, x, z);

export const valvePistonGap = (kind, deg) => {
  const v = SPEC[kind], side = sideOf(kind), t = v.tilt * RAD;
  const lift = valveLift(kind, deg), crown = crownHeight(deg);
  const cx = v.x - side * lift * Math.sin(t), cy = roofHeight(v.x) - lift * Math.cos(t);
  let gap = Infinity;
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j < 72; j++) {
      const rad = ((v.headDia / 2) * i) / 12, a = (j / 72) * 2 * Math.PI;
      const u = rad * Math.cos(a), x = cx + u * Math.cos(t), z = v.z + rad * Math.sin(a);
      if (Math.hypot(x, z) > R) continue;
      gap = Math.min(gap, cy - side * u * Math.sin(t) - crown - crownSurface(x, z));
    }
  return gap;
};
export const minimumGap = () => {
  let best = { gap: Infinity };
  for (let deg = 0; deg < 720; deg += 1)
    for (const valve of ['intake', 'exhaust']) {
      const gap = valvePistonGap(valve, deg);
      if (gap < best.gap) best = { gap, deg, valve };
    }
  return best;
};
