// Pumps: the gears that drive them, the rotors inside the oil pumps, and the cam that works the fuel pump.
// Renderer-free. FIA C5.11.4: coolant, oil and scavenge pumps are driven mechanically from the engine at a fixed
// ratio. C5.11.2: only a camshaft may drive the high-pressure fuel pump. Every dimension here is our own choice.
import { RAD } from './spec.js';
import { meshed } from './v6.js';

/** Shaft line of the pumps in the engine frame, right side; the left side mirrors x. */
export const PUMP_AXIS = Object.freeze([134, -50]);
const TEETH = { crank: 34, idler: 52, pump: 40 };
const reach = Math.hypot(...PUMP_AXIS);
export const PUMP_MODULE = reach / (TEETH.crank / 2 + TEETH.idler + TEETH.pump / 2);

/** One gear on the crank and, on each side, an idler and the pump's own gear. Same fields as GEARS. */
export const PUMP_GEARS = (() => {
  const crank = { id: 'pump-crank', teeth: TEETH.crank, x: 0, y: 0, turn: 1, phase: 0, meshes: null }, list = [crank];
  const q = ((TEETH.crank + TEETH.idler) * PUMP_MODULE) / 2 / reach;
  for (const [side, k] of [['right', 1], ['left', -1]]) {
    const [x, y] = [k * PUMP_AXIS[0], PUMP_AXIS[1]];
    const idler = meshed(crank, `pump-${side}-idler`, TEETH.idler, [x * q, y * q]);
    list.push(idler, meshed(idler, `pump-${side}`, TEETH.pump, [x, y]));
  }
  return Object.freeze(list.map(Object.freeze));
})();
export const PUMP_RATIO = TEETH.crank / TEETH.pump;

/**
 * Oil pump rotors: an inner rotor with 4 lobes turns inside an outer ring with 5. The inner turns on the origin,
 * the ring on [-eccentricity, 0]; the pockets between them grow on one side and shrink on the other.
 */
export const GEROTOR = Object.freeze({ inner: 4, outer: 5, eccentricity: 2, pitch: 17.7, tooth: 5, ringDia: 38.4, thick: 18.6 });
/** Closed outline of the inner rotor at angle 0: every point touches one of the ring's round teeth at some angle. */
export const innerRotor = (n = 240) => {
  const { outer: N, eccentricity: e, pitch: R, tooth: q } = GEROTOR;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI, a = Math.atan2(Math.sin((1 - N) * t), R / (e * N) - Math.cos((1 - N) * t));
    return [R * Math.cos(t) - q * Math.cos(t + a) - e * Math.cos(N * t), -R * Math.sin(t) + q * Math.sin(t + a) + e * Math.sin(N * t)];
  });
};
/** Is this point, seen from the ring's own centre, inside the ring's hollow? Negative inside. */
export const ringHollow = (x, y) => {
  const { outer: N, eccentricity: e, pitch: R, tooth: q } = GEROTOR;
  let d = Math.hypot(x, y) - (R - q + 2 * e + 0.08);
  for (let i = 0; i < N; i++) d = Math.max(d, q - Math.hypot(x - R * Math.cos((i / N) * 2 * Math.PI), y - R * Math.sin((i / N) * 2 * Math.PI)));
  return d;
};
/** Rotor angles in degrees when the pump shaft stands at `shaft`. */
export const rotorAngles = (shaft) => ({ inner: shaft, ring: (shaft * GEROTOR.inner) / GEROTOR.outer });

/** Three-lobed cam on the right intake camshaft. A roller rides on it and pushes the pump's plunger. */
export const FUEL_PUMP = Object.freeze({ lobes: 3, lift: 5, near: 24, roller: 7, z: 66 });
/** Roller centre above the camshaft axis when the cam stands `angle` degrees from the roller. */
export const plungerHeight = (angle) => FUEL_PUMP.near + (FUEL_PUMP.lift / 2) * (1 + Math.cos(FUEL_PUMP.lobes * angle * RAD));
/** Cam outline in its own frame: the roller's path, moved inwards by the roller's radius. */
export const fuelLobe = (n = 360) => Array.from({ length: n }, (_, i) => {
  const at = (d) => { const a = d * RAD, h = plungerHeight(d); return [h * Math.cos(a), h * Math.sin(a)]; };
  const d = (i / n) * 360, [x, y] = at(d), p = at(d - 0.05), q = at(d + 0.05), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  return [x - (FUEL_PUMP.roller * (q[1] - p[1])) / l, y + (FUEL_PUMP.roller * (q[0] - p[0])) / l];
});
