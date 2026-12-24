// Finger-follower valve train, solved in each valve's own plane: v along the valve axis (0 at the
// closed valve face), u outboard. The lobe is the exact envelope of the follower pad.
import { SPEC, RAD } from './spec.js';
import { valveLift } from './kinematics.js';

const top = SPEC.valveLength;
export const TRAIN = Object.freeze({
  pivot: [34, top + 1],
  tipPad: { centre: [0, top + 8], radius: 8 }, // presses the valve stem
  camPad: { centre: [0, top - 1], radius: 12 }, // rides on the lobe
  cam: [0, top + 28],
  baseRadius: 17,
});
const swing = ([u, v], a) => {
  const [pu, pv] = TRAIN.pivot, c = Math.cos(a), s = Math.sin(a);
  return [pu + (u - pu) * c - (v - pv) * s, pv + (u - pu) * s + (v - pv) * c];
};
const liftAt = (a) => TRAIN.tipPad.centre[1] - swing(TRAIN.tipPad.centre, a)[1];

export const followerPose = (kind, deg) => {
  const want = valveLift(kind, deg);
  if (want === 0) return { angle: 0, lift: 0 };
  let lo = 0, hi = 0.7;
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2;
    if (liftAt(mid) < want) lo = mid; else hi = mid;
  }
  return { angle: lo / RAD, lift: liftAt(lo) };
};
const padCentre = (kind, deg) => swing(TRAIN.camPad.centre, followerPose(kind, deg).angle * RAD);

/** Cam rotation in the valve plane for a crank angle: half speed. */
export const camAngle = (deg) => deg / 2;

const pitch = (kind, deg) => {
  const [u, v] = padCentre(kind, deg), a = -camAngle(deg) * RAD;
  const x = u - TRAIN.cam[0], y = v - TRAIN.cam[1];
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
const cache = {};
export const camProfile = (kind) =>
  (cache[kind] ??= Array.from({ length: 1440 }, (_, i) => {
    const deg = i / 2, [x, y] = pitch(kind, deg);
    const p = pitch(kind, deg - 0.05), q = pitch(kind, deg + 0.05);
    let nx = q[1] - p[1], ny = p[0] - q[0];
    const n = Math.hypot(nx, ny) * Math.sign(nx * x + ny * y);
    nx /= n; ny /= n;
    return [x - nx * TRAIN.camPad.radius, y - ny * TRAIN.camPad.radius];
  }));

export const camGap = (kind, deg) => {
  const [px, py] = pitch(kind, deg), pts = camProfile(kind);
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    const dx = bx - ax, dy = by - ay;
    const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return best - TRAIN.camPad.radius;
};
