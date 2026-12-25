// Layout of the whole engine: where the six cylinders sit, when they fire, how the gears mesh and
// how big the turbo is. Renderer-free. See CONTRACT.md for frames and signs.
import { SPEC, RAD, roofHeight, sideOf } from './spec.js';
import { TRAIN } from './cam.js';
import { wrap } from './kinematics.js';

export const V6 = Object.freeze({
  bankAngle: 90,
  boreSpacing: 101,
  rodOffset: 9.1, // two rods share a crank pin, side by side
  throws: Object.freeze([0, 120, 240]), // crank-pin angle of each throw at crank angle 0
});

const rowZ = (row) => (1 - row) * V6.boreSpacing;
/** Right bank 1-3, left bank 4-6, counted from the front. */
export const CYLINDERS = Object.freeze(
  [['right', 45], ['right', 285], ['right', 525], ['left', 675], ['left', 195], ['left', 435]].map(([bank, firesAt], i) => {
    const row = i % 3;
    return Object.freeze({ id: i + 1, bank, row, firesAt, z: rowZ(row) + (bank === 'right' ? -1 : 1) * V6.rodOffset });
  }));
export const FIRING_ORDER = Object.freeze([...CYLINDERS].sort((a, b) => a.firesAt - b.firesAt).map((c) => c.id));

const get = (id) => CYLINDERS[id - 1];
export const cycleAngle = (id, crankDeg) => wrap(crankDeg - get(id).firesAt);
export const bankTilt = (bank) => ((bank === 'right' ? 1 : -1) * V6.bankAngle) / 2;
/** Crank-pin centre of a throw in the engine frame. */
export const crankPin = (row, crankDeg) => {
  const a = (crankDeg + V6.throws[row]) * RAD, r = SPEC.stroke / 2;
  return [r * Math.sin(a), r * Math.cos(a), rowZ(row)];
};
/** Bank frame to engine frame. In both banks +x points outboard, towards the exhaust. */
export const toEngine = (bank, [x, y, z = 0]) => {
  const s = bank === 'right' ? 1 : -1, t = (V6.bankAngle / 2) * RAD;
  return [s * (x * Math.cos(t) + y * Math.sin(t)), y * Math.cos(t) - x * Math.sin(t), z];
};

/**
 * Where the engine is bolted into the car. FIA C5.4 gives the studs in car axes [XPU, Y, Z]: XPU runs back from
 * the chassis face, Z up from the reference plane, and the crank lies at Z = 90. The gearbox face is 480 mm behind.
 */
const FACE = 200; // z of the chassis face in the engine frame; the block's own place between the faces is our choice
export const fromCar = ([x, y, z]) => [y, z - 90, FACE - x];
const studs = (list) => Object.freeze(list.map((p) => Object.freeze(fromCar(p))));
export const MOUNTS = Object.freeze({
  chassisFace: FACE, gearboxFace: FACE - 480, studDia: 12,
  // right side; the left side mirrors it
  front: studs([[0, 270, 25], [0, 360, 270], [0, 190, 440]]),
  rear: studs([[480, 125, 25], [480, 265, 360]]),
});

export const TURBO = Object.freeze({
  axis: Object.freeze([0, 185]), // x, y; parallel to the crankshaft
  compressorDia: 105, compressorLength: 32,
  turbineDia: 95, turbineLength: 37,
  gap: 100, // rear of the compressor exducer to front of the turbine inducer
  compressorRear: -262, // z; close behind the block, so the turbine reaches into the gearbox end
  maxRpm: 150000,
  crankRatio: 12, // display only: real turbo speed follows the exhaust gas, not the crank
});
export const turboRpm = (rpm) => Math.min(TURBO.maxRpm, rpm * TURBO.crankRatio);

// ---- gear train, one spur module throughout, all in one plane at the front of the engine
const camCentre = (kind) => {
  const v = SPEC[kind], t = v.tilt * RAD, h = TRAIN.cam[1];
  return [v.x + sideOf(kind) * h * Math.sin(t), roofHeight(v.x) + h * Math.cos(t)];
};
const CAM_TEETH = 48, CRANK_TEETH = 24, IDLER_TEETH = 38;
const camIn = camCentre('intake'), camEx = camCentre('exhaust');
export const GEAR_MODULE = Math.hypot(camEx[0] - camIn[0], camEx[1] - camIn[1]) / CAM_TEETH;
const pitch = (teeth) => (teeth * GEAR_MODULE) / 2;

// Four idlers on a shallow arc from the crank to the driven cam.
function idlers(target) {
  const links = [CRANK_TEETH, IDLER_TEETH, IDLER_TEETH, IDLER_TEETH, IDLER_TEETH, CAM_TEETH];
  const steps = links.slice(1).map((t, i) => pitch(t) + pitch(links[i]));
  const walk = (bend, start) => {
    let x = 0, y = 0;
    return steps.map((d, i) => {
      const h = start + (i - 2) * bend;
      x += d * Math.cos(h); y += d * Math.sin(h);
      return [x, y];
    });
  };
  const goal = Math.hypot(...target);
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (Math.hypot(...walk(mid, 0)[4]) > goal) lo = mid; else hi = mid;
  }
  const end = walk(lo, 0)[4];
  return walk(lo, Math.atan2(target[1], target[0]) - Math.atan2(end[1], end[0])).slice(0, 4);
}

/** A gear placed at [x, y] and turned so that its teeth meet the gaps of gear `a` on the line of centres. */
export const meshed = (a, id, teeth, [x, y]) => {
  const line = Math.atan2(y - a.y, x - a.x) / RAD, fa = ((line - a.phase) * a.teeth) / 360;
  return { id, teeth, x, y, turn: (-a.turn * a.teeth) / teeth, phase: line + 180 - ((0.5 - fa) * 360) / teeth, meshes: a.id };
};

/**
 * Gears in the engine frame: { id, teeth, x, y, turn, phase, meshes }.
 * turn is the signed ratio to the crank (+ is clockwise seen from the front, like the crank).
 * At crank angle c a gear is drawn at angle phase - turn * c (degrees, counter-clockwise positive).
 */
export const GEARS = (() => {
  const list = [{ id: 'crank', teeth: CRANK_TEETH, x: 0, y: 0, turn: 1, phase: 0, meshes: null }];
  const mesh = (id, teeth, at, from) => list.push(meshed(list.find((g) => g.id === from), id, teeth, at));
  for (const bank of ['right', 'left']) {
    // The driven cam differs per bank because the cams must open their valves turning the right way.
    const first = bank === 'right' ? 'exhaust' : 'intake', second = bank === 'right' ? 'intake' : 'exhaust';
    const centre = { intake: toEngine(bank, camIn), exhaust: toEngine(bank, camEx) };
    let from = 'crank';
    idlers(centre[first]).forEach((p, i) => { mesh(`${bank}-idler${i + 1}`, IDLER_TEETH, p, from); from = `${bank}-idler${i + 1}`; });
    mesh(`${bank}-${first}`, CAM_TEETH, centre[first], from);
    mesh(`${bank}-${second}`, CAM_TEETH, centre[second], `${bank}-${first}`);
  }
  return Object.freeze(list.map(Object.freeze));
})();
