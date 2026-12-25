// Brake pipes and the car's wiring. Along a suspension arm they are fixed to it and move with it; from its end to the
// wheel a hose bridges the joint, turned and stretched a little to reach both ends in every position.
import * as THREE from 'three';
import { place, LINKS, table } from '../../core/car.js';
import { MATERIALS as M } from '../materials.js';
import { merge, aim, hex } from '../shapes.js';
import { bend, foil, other, range } from './surface.js';
import { CELL } from './body.js';
import { ARM_TAPER } from './wheels.js';

const v3 = (p) => new THREE.Vector3(...place(p));
const flip = ([x, y, z]) => [x, -y, z];
const far = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((c, k) => c - p[i][k])), 0);
/** Pipe through car points with about the same detail everywhere. */
const run = (p, r, seg = 10) => bend(p, r, { n: Math.max(8, Math.min(90, Math.round(far(p) / 16))), seg });
const rod = (a, b, r, seg = 20) => { const p = v3(a), q = v3(b).sub(p), l = q.length(); return aim(new THREE.CylinderGeometry(r, r, l, seg).translate(0, l / 2, 0), p.toArray(), q.toArray()); };
/** Pipe nut on the line from a to b. */
const nut = (a, b, r = 6, l = 12) => { const p = v3(a), q = v3(b).sub(p); return aim(merge([hex(r, 0, l * 0.6), new THREE.CylinderGeometry(r * 0.72, r * 0.72, l * 0.4, 20).translate(0, l * 0.8, 0)]), p.toArray(), q.toArray()); };
/** Box with cut edges between two car corners. */
const box = ([x0, y0, z0], [x1, y1, z1], c = 3) => {
  const s = new THREE.Shape(), w = Math.abs(y1 - y0) / 2, h = (z1 - z0) / 2, d = Math.abs(x1 - x0);
  [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  s.closePath();
  const at = place([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelSize: 0, bevelThickness: c, bevelOffset: 0, bevelSegments: 1 }).translate(0, 0, -d / 2 + c).translate(...at);
};
/** Mounting tab at `at` on a box's edge: `up` is the way its screw points, and it sticks out along axis `k` (1: Y, 2: Z). */
const ear = (at, up, out, k) => {
  const to = (d, u) => at.map((c, i) => c + (i === k ? out * d : 0) + up[i] * u), a = to(-3, 0), b = to(9, 3);
  const lo = a.map((c, i) => Math.min(c, b[i]) - (i === 0 ? 7 : 0)), hi = a.map((c, i) => Math.max(c, b[i]) + (i === 0 ? 7 : 0));
  return merge([box(lo, hi, 0.8), rod(to(9, 0), to(9, 3), 7, 28), rod(to(9, 3), to(9, 7), 4.2, 6)]);
};
/** Round plug on the line from a to b: a collar at the box, a ribbed ring to turn, and the shell the cables leave by. */
const plug = (a, b, r) => {
  const p = (t) => a.map((c, i) => c + (b[i] - c) * t);
  return merge([rod(p(0), p(0.16), r * 1.18, 6), rod(p(0.16), p(0.3), r * 0.86, 32), ...range(3, (u) => rod(p(0.3 + u * 0.24), p(0.4 + u * 0.24), r, 32)), rod(p(0.3), p(0.64), r * 0.93, 32), rod(p(0.64), p(1), r * 0.74, 32)]);
};
/** Inner face of the survival cell's side wall. */
const side = table(CELL.map(({ x, p }) => [x, p[4][0]])), wall = (x, gap = 14) => side(x) - 7 - gap;

/** Height of an arm's surface above its middle line at a share s of its chord. */
const skin = (() => { const top = foil(1, 0, 60).slice(0, 61).reverse(); return (s) => { const i = top.findIndex(([q]) => q >= s), [a, b] = [top[Math.max(0, i - 1)], top[Math.max(1, i)]]; return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]); }; })();
/** Which arm carries the lines, on which face, and where on the wheel they end (wheel coordinates). */
const ROUTE = {
  front: { arm: 'upB', leg: 1, chord: 64, thick: 21, tilt: 0.1, face: 1, pipe: 0.8, cable: 0.62, inlet: [34, 92, -122], aimAt: [44, 78, -112], sensor: [30, 58, -38] },
  rear: { arm: 'upA', leg: 0, chord: 92, thick: 21, tilt: 0.06, face: -1, pipe: 0.2, cable: 0.4, inlet: [30, 84, 92], aimAt: [46, 66, 86], sensor: [30, 52, 40] },
};

/** `corners` are the wheel ends that wheels.js built; lines are added to the groups that move there. */
export function* lineSteps({ part, add }, { corners }) {
  yield 'lines';
  const vec = (X, Y, Z) => new THREE.Vector3(Y, Z, -X), none = vec(0, 0, 0), follow = [], start = {};
  for (const c of corners) {
    const R = ROUTE[c.axle], { in: legs, out } = LINKS[c.axle].upper, a = legs[R.leg], pivot = c[R.arm], origin = pivot.a, front = c.axle === 'front';
    const on = (s, r) => (u) => { const k = 1 - ARM_TAPER * u; return a.map((q, i) => q + (out[i] - q) * u + [(s - 0.4) * R.chord * k, 0, R.face * (skin(s) * R.thick * k + r + 0.4) + R.tilt * (0.4 - s) * R.chord][i]); };
    const local = (g) => g.translate(-origin.x, -origin.y, -origin.z);
    // The part's own group must hang where the arm hangs, on the side that may be mirrored.
    const hang = (id) => { const g = part(id, none, c.mirror), p = new THREE.Group(); g.add(p); p.position.copy(origin); follow.push({ p, as: pivot.pivot }); return p; };
    const end = front ? 0.86 : 0.84, from = front ? 0.03 : 0.12, brake = hang('brakeLines'), wire = hang('carWiring');
    const P = on(R.pipe, 2.6), C = on(R.cable, 3.2), line = (f) => range(5, (u) => f(from + (end - from) * u));
    add(brake, local(run(line(P), 2.6)), M.steel, 'brakePipe');
    add(brake, local(merge([nut(P(end - 0.02), P(end + 0.02), 5.4, 14), nut(P(from + 0.015), P(from - 0.015), 5.4, 12), ...[0.3, 0.55, 0.75].map((u) => rod(P(u), P(u + 0.012), 4, 12))])), M.fitting, 'brakeFitting');
    add(wire, local(run(line(C), 3.2)), M.sleeve, 'armCable');
    if (c.k > 0) start[c.axle] = { pipe: P(from), cable: C(from) };

    // The hoses: drawn once along a line of length 1, bowed to one side, then stretched between their two ends.
    const wheel = c.wheel, fixed = (id) => { const g = part(id, none, wheel); return g; };
    const calm = fixed('brakeLines');
    const W = (x, y, z) => [2280 - z, x, y + 90];
    add(calm, merge([rod(W(...R.aimAt), W(...R.inlet), 5, 16), new THREE.SphereGeometry(7, 20, 12).translate(...R.inlet)]), M.fitting, 'caliperInlet');
    const probe = fixed('carWiring');
    add(probe, merge([rod(W(...R.sensor), W(R.sensor[0] - 14, R.sensor[1] + 10, R.sensor[2]), 7, 20)]), M.fitting, 'wheelSensor');
    for (const [id, f, to, r, m, name, bow] of [['brakeLines', P, R.inlet, 4.2, M.hose, 'brakeHose', 0.34], ['carWiring', C, [R.sensor[0] - 14, R.sensor[1] + 10, R.sensor[2]], 3.2, M.sleeve, 'sensorCable', 0.3]]) {
      const g = part(id, none, c.mirror), h = new THREE.Group(); g.add(h);
      const head = v3(f(end + 0.02)).sub(origin), tail = new THREE.Vector3(...to), len = head.clone().add(origin).distanceTo(tail.clone().applyQuaternion(wheel.quaternion).add(wheel.position).add(c.low));
      const pts = [[0, 0], [0.12, 0.05], [0.5, bow], [0.88, 0.05], [1, 0]].map(([s, b]) => W(s * len, b * len, 0));
      add(h, run(pts, r, 12), m, name);
      follow.push({ hose: h, arm: pivot.pivot, head, wheel, tail, len, bow: front ? vec(1, -0.6, 0) : vec(0.3, -0.4, 1) });
    }
  }

  // ================================================================ brake circuits
  const brakes = part('brakeLines', none), pipes = [], ends = [], F = start.front.pipe, B = start.rear.pipe;
  // Front: from one master cylinder across to both sides.
  const tee = [20, 98, 341];
  pipes.push(run([tee, [22, 126, 346], [60, 146, 384], [180, 166, 428], [320, 178, 446], [396, 184, 468], [398, 186, 492], [F[0] + 16, F[1] - 3, F[2] + 1], F], 2.6));
  pipes.push(run([tee, [16, 40, 344], [16, -60, 344], [22, -126, 346], [60, -146, 384], [180, -166, 428], [320, -178, 446], [396, -184, 468], [398, -186, 492], flip([F[0] + 16, F[1] - 3, F[2] + 1]), flip(F)], 2.6));
  ends.push(rod([37, 98, 340], [12, 98, 342], 7), nut([20, 104, 341], [20, 120, 343]), nut([20, 92, 341], [20, 78, 343]));
  // Rear: from the other cylinder along the cell's wall, out beside the driver and back past the engine to the pressure unit.
  pipes.push(run([[56, 50, 322], [62, 40, 296], [90, -20, 282], [130, -110, 284], [200, -wall(200), 330], ...[330, 500, 760, 1060, 1300].map((x) => [x, -wall(x), 400 + (x > 1200 ? 30 : 0)]), [1400, -wall(1400), 462], [1470, -336, 474], [1540, -353, 478], [1760, -354, 480], [2040, -350, 474], [2160, -310, 440], [2300, -266, 408], [2470, -246, 396], [2556, -228, 390], [2620, -196, 394], [2690, -150, 342], [2706, -122, 262], [2706, -112, 240]], 2.6));
  ends.push(nut([56, 50, 326], [58, 46, 308]), rod([1456, -318, 473], [1488, -352, 475], 9), nut([2706, -114, 236], [2706, -114, 254]));
  // Pressure unit for the rear brakes: a valve block with its small motor and pressure sensors.
  add(brakes, merge([box([2676, -132, 186], [2790, -76, 236]), rod([2690, -104, 236], [2690, -104, 239], 9)]), M.billet, 'brakeUnit');
  add(brakes, merge([rod([2790, -104, 212], [2836, -104, 212], 19, 40), rod([2744, -132, 214], [2744, -146, 214], 8), rod([2770, -132, 214], [2770, -146, 214], 8)]), M.cover, 'brakeUnitMotor');
  pipes.push(run([[2776, -96, 238], [2790, -98, 252], [2850, -104, 276], [2920, -112, 312], [2980, -136, 344], flip([B[0] - 12, B[1] - 14, B[2] - 3]), flip(B)], 2.6));
  pipes.push(run([[2756, -78, 196], [2756, -64, 192], [2756, 0, 188], [2760, 64, 190], [2800, 98, 226], [2860, 106, 280], [2920, 114, 314], [2980, 136, 344], [B[0] - 12, B[1] - 14, B[2] - 3], B], 2.6));
  ends.push(nut([2776, -96, 234], [2782, -97, 250]), nut([2756, -76, 196], [2756, -62, 192]));
  add(brakes, merge(pipes), M.dimSteel, 'brakePipes'); add(brakes, merge(ends), M.fitting, 'brakeFittings');

  // ================================================================ control units and wiring
  const units = part('controlUnit', vec(-60, 420, 260));
  add(units, box([1396, 346, 326], [1566, 384, 482], 4), M.billet, 'controlUnit');
  add(units, merge(range(7, (u) => box([1410 + 142 * u - 3, 383, 340], [1410 + 142 * u + 3, 389, 468], 1))), M.billet, 'controlUnitRibs');
  add(units, merge([[1420, 0], [1470, 1], [1520, 2]].map(([x]) => plug([x + 8, 365, 481], [x + 8, 365, 500], 15))), M.fitting, 'controlUnitPlugs');
  add(units, merge([1412, 1550].flatMap((x) => [336, 472].map((z) => ear([x, 346, z], [0, -1, 0], z < 400 ? -1 : 1, 2)))), M.billet, 'controlUnitEars');
  const box2 = part('dataRecorder', vec(-60, 0, 560));
  add(box2, box([648, -38, 217], [778, 38, 249], 4), M.orange, 'dataRecorder');
  add(box2, merge([box([649, -41, 238], [781, 41, 241], 1), box([664, -30, 248], [762, 30, 251.5], 1)]), M.orange, 'dataRecorderLid');
  add(box2, merge([654, 772].flatMap((x) => [1, -1].map((k) => ear([x, k * 38, 219], [0, 0, 1], k, 1)))), M.billet, 'dataRecorderEars');
  add(box2, merge([654, 713, 772].flatMap((x) => [34, -34].map((y) => rod([x, y, 248], [x, y, 251.5], 3, 6)))), M.titanium, 'dataRecorderScrews');
  add(box2, merge([18, -18].map((y) => plug([648, y, 233], [632, y, 233], 10))), M.fitting, 'dataRecorderPlugs');

  const wiring = part('carWiring', none), big = [], thin = [], plugs = [], clips = [], f = start.front.cable, b = start.rear.cable;
  // Trunk: from the control unit into the cell and forward along its wall, and back past the engine to the gearbox.
  const inner = (x, z, g = 17) => [x, wall(x, g), z], T1 = [[1428, 365, 496], [1424, 362, 516], [1400, 346, 524], [1360, 312, 516], [1300, 298, 486], inner(1180, 460), inner(900, 450), inner(600, 446), inner(330, 432, 22), [230, 160, 420], [100, 122, 416]];
  const T2 = [[1528, 365, 496], [1534, 364, 512], [1570, 358, 514], [1700, 352, 480], [1840, 351, 466], [1960, 350, 468], [2050, 346, 470], [2160, 304, 452], [2300, 262, 428], [2470, 244, 418], [2600, 208, 412], [2720, 164, 372], [2830, 146, 330], [2960, 158, 322], [3120, 152, 322], [3290, 160, 322], [3400, 157, 323]];
  big.push(run(T1, 7.5, 16), run(T2, 7.5, 16));
  clips.push(...[1180, 900, 600].map((x) => rod(inner(x, x === 1180 ? 460 : x === 900 ? 450 : 446), inner(x + 14, x === 1180 ? 460 : x === 900 ? 450 : 446), 9.5)), rod([1424, 350, 521], [1378, 326, 521], 12));
  // Nose: down to the front wing's drives.
  thin.push(run([[100, 122, 416], [0, 104, 424], [-150, 92, 412], [-400, 60, 330], [-760, 46, 240], [-1040, 44, 186], [-1094, 44, 165]], 5, 12));
  plugs.push(rod([-1086, 44, 168], [-1100, 44, 160], 9));
  // Front corners.
  thin.push(run([inner(470, 440), [430, 188, 466], [414, 184, 508], [386, 184, 514], [f[0] + 14, f[1] - 4, f[2] + 4], f], 3.2), run([[100, 122, 416], [60, 60, 418], [54, -60, 418], [100, -122, 424], [220, -160, 464], [350, -176, 470], [424, -184, 478], [416, -184, 508], [386, -184, 514], flip([f[0] + 14, f[1] - 4, f[2] + 4]), flip(f)], 3.2));
  // Pedals, steering wheel and the recorder.
  thin.push(run([inner(330, 432, 22), [260, 140, 424], [196, 98, 440], [166, 74, 440], [160, 74, 428]], 3, 10), run([inner(600, 446), [586, wall(586), 400], [580, wall(580) - 6, 300], [588, 160, 238], [600, 60, 232], [612, 22, 233], [634, 18, 233]], 3.6, 10));
  // Gearbox, rear corners, rear wing and rear light.
  thin.push(run([[3120, 152, 322], [3150, 150, 300], [3176, 144, 262], [3184, 136, 250]], 4, 12), run([[2830, 146, 330], [2900, 142, 334], [2976, 144, 346], [b[0] - 14, b[1] - 12, b[2] - 3], b], 3.2), run([[2720, 164, 372], [2738, 120, 296], [2738, 96, 214], [2738, 40, 192], [2730, -40, 192], [2744, -62, 192], [2800, -66, 200], [2860, -100, 262], [2920, -124, 318], [2976, -144, 346], flip([b[0] - 14, b[1] - 12, b[2] - 3]), flip(b)], 3.2));
  thin.push(run([[3400, 157, 323], [3470, 152, 321], [3540, 116, 312], [3700, 80, 300], [3900, 67, 296], [4050, 57, 298], [4100, 53, 299], [4116, 40, 299]], 4, 12), run([[3290, 160, 322], [3322, 158, 342], [3354, 148, 376], [3394, 112, 412], [3430, 80, 424], [3500, 76, 446], [3580, 75, 510], [3630, 70, 620], [3650, 65, 722], [3654, 60, 736]], 4, 12));
  plugs.push(rod([3184, 142, 250], [3184, 131, 250], 12), rod([4114, 44, 299], [4117, 28, 299], 8), rod([3654, 60, 734], [3654, 60, 747], 8));
  add(wiring, run([inner(640, 446), [630, 190, 470], [640, 90, 500], [668, 26, 520], [760, 20, 512], [900, 18, 540], [930, 16, 546]], 4, 12), M.rubber, 'wheelLoom');
  add(wiring, merge(big), M.sleeve, 'trunkLoom'); add(wiring, merge(thin), M.sleeve, 'branchLoom'); add(wiring, merge(plugs), M.fitting, 'loomPlugs'); add(wiring, merge(clips), M.rubber, 'loomClips');

  const h = new THREE.Vector3(), t = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), basis = new THREE.Matrix4();
  return {
    pose() {
      for (const q of follow) {
        if (q.p) { q.p.quaternion.copy(q.as.quaternion); q.p.position.copy(q.as.position); continue; }
        h.copy(q.head).applyQuaternion(q.arm.quaternion).add(q.arm.position);
        t.copy(q.tail).applyQuaternion(q.wheel.quaternion).add(q.wheel.position).applyQuaternion(q.wheel.parent.quaternion).add(q.wheel.parent.position);
        x.subVectors(t, h); const l = x.length(); x.divideScalar(l);
        y.copy(q.bow).addScaledVector(x, -x.dot(q.bow)).normalize(); z.crossVectors(x, y);
        q.hose.position.copy(h); q.hose.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z)); q.hose.scale.set(l / q.len, 1, 1);
      }
    },
  };
}
