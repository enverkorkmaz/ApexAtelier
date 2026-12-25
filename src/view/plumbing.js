// Pipes, cables, sensors and other small parts around the V6. Routes are representative; the parts themselves and
// their limits follow FIA Section C (one throttle in each air path, fuel pressure and temperature sensors, at most one knock sensor per cylinder,
// valve air held by a passive regulator).
import * as THREE from 'three';
import { RAD, SPEC } from '../core/spec.js';
import { TURBO, V6, toEngine } from '../core/v6.js';
import { camAngle } from '../core/cam.js';
import { FUEL_PUMP, fuelLobe, plungerHeight } from '../core/pumps.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, barZ, slab, poly, circlePath, hex, merge, outward, tube, aim } from './shapes.js';
import { vec } from './rig.js';

const ROWS = [1, 0, -1].map((k) => k * V6.boreSpacing);
const cyl = (r, y0, y1, seg = 28) => new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
/** A round multi-pin plug: knurled ring and boot, starting at the origin and pointing up. */
const plug = (r, l) => lathe([[0, 0], [r, 0], [r, l * 0.35], [r * 0.86, l * 0.4], [r * 0.86, l * 0.7], [r * 0.6, l], [0, l]], 28);

// The fuel pump leans over the intake camshaft, straight up in the car.
export const PUMP_LEAN = 140; // degrees in the bank frame
const ROLLER_AT = 180 - PUMP_LEAN + SPEC.intake.tilt; // the same direction in the camshaft's own mirrored frame

/** Fuel pump on the right bank. `cam` is the intake camshaft's group, `centre` its axis in the bank frame. */
export function buildFuelPump({ part, add }, bank, cam, centre, along) {
  add(part('fuelSystem', along(0, 400), cam), slab(poly(fuelLobe(180)), FUEL_PUMP.z - 5, FUEL_PUMP.z + 5), M.cam, 'fuelLobe');
  const g = new THREE.Group();
  bank.add(g);
  g.position.set(...centre, FUEL_PUMP.z);
  g.rotation.z = (PUMP_LEAN - 90) * RAD;
  const p = part('fuelSystem', along(-190, 420), g), base = new THREE.Shape();
  for (const [i, a] of [0, 90, 180, 270].entries()) base.absarc([14, -14, -14, 14][i], [9, 9, -9, -9][i], 6, a * RAD, (a + 90) * RAD, false);
  base.closePath(); base.holes.push(circlePath(0, 0, 9.4));
  add(p, merge([
    slab(base, 28.6, 36, 0.8).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
    lathe([[8.9, 35], [14.5, 35], [14.5, 47], [15.5, 48], [15.5, 57], [14, 58.5], [12, 58.5], [12, 63], [0, 63], [0, 61.5], [5.2, 61.5], [5.2, 47], [8.9, 47], [8.9, 35]], 56),
    aim(cyl(5.4, 13, 22), [0, 53, 0], [-1, 0, 0]), aim(cyl(5, 12, 21), [0, 42, 0], [0, 0, 1]),
  ]), M.billet, 'fuelPump');
  add(p, merge([aim(cyl(6.6, 20, 26, 6), [0, 53, 0], [-1, 0, 0]), aim(cyl(6.6, 19, 26, 6), [0, 42, 0], [0, 0, 1])]), M.fitting);
  add(p, merge([[14, 9], [-14, 9], [14, -9], [-14, -9]].flatMap(([x, z]) => [hex(3, 36.8, 41).translate(x, 0, z), cyl(4, 36, 37).translate(x, 0, z)])), M.steel);
  add(p, merge([cyl(8, 62.6, 66, 40), aim(new THREE.BoxGeometry(9, 9, 11).translate(0, 5, 0), [0, 53, -13], [0, 0, -1])]), M.rubber);
  const move = new THREE.Group();
  g.add(move);
  const plunger = part('fuelSystem', along(-190, 460), move);
  add(plunger, merge([barZ(FUEL_PUMP.roller, -4.4, 4.4, { hole: 2.6, chamfer: 0.4, seg: 48 }), cyl(5, 9, 31, 36)]), M.journal, 'fuelRoller');
  add(plunger, merge([slab(poly([[-3.4, -3.4], [3.4, -3.4], [3.4, 11], [-3.4, 11]]), 4.7, 6.2), slab(poly([[-3.4, -3.4], [3.4, -3.4], [3.4, 11], [-3.4, 11]]), -6.2, -4.7), cyl(8.7, 8, 12, 48), barZ(2.5, -6.1, 6.1, { chamfer: 0.2, seg: 20 })]), M.dlc);
  return (deg) => { move.position.y = plungerHeight(ROLLER_AT - camAngle(deg)); };
}

/** Where each bank's wastegate sits beside the turbine, and which way its actuator points. */
export const wastegate = (k) => {
  const a = (k > 0 ? -56 : 127) * RAD;
  return { seat: [TURBO.axis[0] + k * 116, TURBO.axis[1] + (k > 0 ? -72 : 44), TURBO.compressorRear - TURBO.gap - 62], dir: [Math.cos(a), Math.sin(a), 0] };
};

/** Everything that hangs on the finished engine. */
export function buildPlumbing({ part, add }) {
  for (const bank of ['right', 'left']) {
    const k = bank === 'right' ? 1 : -1, dz = -k * V6.rodOffset;
    const at = (x, y, z) => toEngine(bank, [x, y, z + dz]);
    const dir = (x, y, z = 0) => toEngine(bank, [x, y, z]);
    const out = (x, y, z = 0) => vec(...toEngine(bank, [x, y, z]));

    // ---- valve air: a regulator, a rail along the head and one line into each cylinder's row of air springs
    {
      const g = part('valveAir', out(230, 330)), X = 90.5, Y = 259, taps = [66, -4, -105];
      add(g, merge([tube([at(X, Y, 84), at(X, Y, 40), at(X, Y, -50), at(X, Y, -108)], 3), ...taps.map((z) => aim(cyl(2.6, 0, 11, 18), at(X, Y, z), dir(-1, 0))),
        tube([at(X + 4, Y + 3, 115), at(X + 3.6, Y + 5, 123), at(X + 2.6, 275.4, 135), at(X + 2.6, 275.4, 152), at(X + 11, 274, 160), at(118, 290, 170), at(134, 311, 180), at(134, 312, 184)], 2.6)]), M.steel, 'airLines');
      add(g, merge([barZ(10.5, 86 + dz, 112 + dz, { chamfer: 1.4, seg: 44 }), barZ(7.5, 111 + dz, 117 + dz, { chamfer: 0.8, seg: 32 }), barZ(6.4, 79 + dz, 87 + dz, { chamfer: 0.8, seg: 6 }), aim(cyl(5, 8, 17, 24), [0, 0, 94 + dz], dir(1, 0))]).translate(...at(X + 4, Y + 3, -dz)), M.billet, 'regulator');
      add(g, merge([...taps.map((z) => aim(cyl(5.2, -4, 4, 6), at(X, Y, z), dir(0, 1))), barZ(6.6, 180, 188, { chamfer: 0.6, seg: 6 }).translate(...at(134, 312, 0).slice(0, 2), 0),
        aim(cyl(5.6, 16, 21, 6), at(X + 4, Y + 3, 94), dir(1, 0))]), M.fitting);
    }
    // ---- exhaust side: a temperature sensor in every pipe, one loom
    {
      const g = part('wiring', out(300, 360)), X = 91, Y = 279, soft = [], steel = [], ends = [];
      soft.push(tube([at(X, Y, -112), at(X, Y, -60), at(X, Y, 0), at(X, Y, 86), at(X, Y + 12, 120), at(X, 303, 146), at(107, 314, 162), at(114, 342, 180)], 3.8));
      for (const z of ROWS) {
        const tip = at(110, 216, z - 14), d = dir(0.5, 0.86);
        steel.push(aim(merge([cyl(5, 0, 6, 6), cyl(3.4, 5, 18), cyl(2.4, 17, 22)]), tip, d));
        const end = at(110 + 0.5 * 21, 216 + 0.86 * 21, z - 14);
        soft.push(tube([end, at(124, 246, z - 14), at(118, 268, z - 6), at(X + 3, Y + 1, z + 8)], 2));
      }
      for (const z of [-80, 48]) steel.push(aim(cyl(4.6, -5, 5), at(X, Y, z), [0, 0, 1]));
      ends.push(barZ(7.4, 178, 192, { chamfer: 1, seg: 32 }).translate(...at(114, 342, 0).slice(0, 2), 0));
      add(g, merge(soft), M.sleeve, 'exhaustLoom'); add(g, merge(steel), M.steel); add(g, merge(ends), M.fitting);
    }
    // ---- anodised shields between the exhaust ports and the cam cover
    {
      const g = part('exhaustHeaders', out(230, 190)), shape = new THREE.Shape([[-25, 235.4], [25, 235.4], [25, 232], [12, 225.4], [-12, 225.4], [-25, 232]].map(([x, y]) => new THREE.Vector2(x, y)));
      const s = [], b = [];
      for (const z of ROWS) {
        const plate = slab(shape, 0, 2.6, 0.7).rotateY(Math.PI / 2).translate(84.6, 0, z);
        for (const q of [-18, 18]) b.push(new THREE.CylinderGeometry(2.8, 2.8, 3, 6).rotateZ(Math.PI / 2).translate(88.4, 232.6, z + q));
        s.push(plate);
      }
      const place = new THREE.Matrix4().makeRotationZ((-k * Math.PI) / 4).multiply(new THREE.Matrix4().makeScale(k, 1, 1)).setPosition(0, 0, dz);
      const set = (list) => outward(merge(list).applyMatrix4(place));
      add(g, set(s), M.fitting, 'portShields'); add(g, set(b), M.steel);
    }
    // ---- main loom: from the rear plug back over the cam cover to the chassis
    {
      const g = part('wiring', out(-20, 760));
      add(g, tube([at(1.5, 350, -184), at(0, 351, -196), at(-12, 352, -204), at(-24, 351, -194), at(-24, 350, -170), at(-24, 350, -140), at(-26, 342, -112), at(-26, 341, -40), at(-26, 341, 60), at(-26, 343, 112), at(-26, 350, 138), at(-27, 353, 152), at(-30, 362.5, 162), at(-36, 370, 178 - dz)], 5.2, { seg: 18 }), M.sleeve, 'mainLoom');
      const clips = [-88, 12, 100].map((z) => aim(merge([cyl(6.6, -3.5, 3.5), new THREE.BoxGeometry(5, 7, 9).translate(0, 0, 0)]), at(-26, z > 90 ? 342 : 341, z), [0, 0, 1]));
      add(g, merge(clips), M.rubber);
      add(g, barZ(9, 176, 193, { chamfer: 1.2, seg: 40 }).translate(...at(-36, 370, 0).slice(0, 2), 0), M.fitting);
    }
    // ---- cooling water leaves each head at the rear
    {
      const g = part('waterPumps', vec(k * 210, 60, -160)), [x, y] = toEngine(bank, [26, 199]), z = dz - 155;
      add(g, merge([barZ(16, z - 6, z + 0.5, { hole: 10, chamfer: 0.8, seg: 48 }).translate(x, y, 0), tube([[x, y, z - 4], [x, y, z - 13], [x + k * 8, y - 1, z - 25], [x + k * 24, y - 3, z - 29], [x + k * 48, y - 5, -186]], 12, { wall: 2, seg: 32 })]), M.cast, 'waterOutlet');
      add(g, tube([[x + k * 42, y - 4.6, -187], [x + k * 58, y - 5.8, -185.4], [x + k * 76, y - 7, -183]], 14.8, { wall: 2.6, seg: 32 }), M.rubber);
      add(g, merge([tube([[x + k * 45, y - 4.8, -186.6], [x + k * 47.4, y - 5, -186.4], [x + k * 49.8, y - 5.2, -186.2]], 16.2, { wall: 1.3, seg: 32 }), ...[45, 165, 285].map((a) => barZ(2.7, z - 9, z - 5.5, { chamfer: 0.3, seg: 6 }).translate(x + 13 * Math.cos(a * RAD), y + 13 * Math.sin(a * RAD), 0))]), M.steel);
    }
    // ---- a throttle in each charge pipe
    {
      const g = part('throttles', vec(k * 170, 260, -190)), c = [k * 130, 262, -197], flow = vec(k * 0.41, -0.912, 0).normalize(), side = vec(k * 0.912, 0.41, 0).normalize();
      const at2 = (q) => [c[0] + side.x * q, c[1] + side.y * q, c[2]];
      add(g, aim(lathe([[22.1, -20], [30, -20], [30, -16], [26.6, -14], [26.6, 14], [30, 16], [30, 20], [22.1, 20], [22.1, 13], [20, 13], [20, -13], [22.1, -13], [22.1, -20]], 64), c, flow.toArray()), M.billet, 'throttleBodies');
      // Fully open, as at full power: the disc stands edge-on in the air.
      const disc = new THREE.Matrix4().makeBasis(flow, vec(0, 0, 1), flow.clone().cross(vec(0, 0, 1))).setPosition(...c);
      add(g, merge([slab(new THREE.Shape().absarc(0, 0, 19.4, 0, TAU), -0.9, 0.9, 0.3).applyMatrix4(disc), aim(cyl(3, -25, 31), c, side.toArray())]), M.bearing, 'throttleDisc');
      add(g, merge([aim(lathe([[0, 0], [15, 0], [15, 5], [13, 7], [13, 34], [11, 37], [0, 37]], 40), at2(27), side.toArray()), aim(cyl(9, 0, 7), at2(-33), side.toArray())]), M.cover, 'throttleMotor');
      add(g, aim(plug(6.4, 13), at2(63.5), side.toArray()), M.rubber);
      add(g, merge(Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + 20) * RAD; return aim(cyl(2.3, 12.6, 16.4, 6).translate(27.6 * Math.cos(a), 0, 27.6 * Math.sin(a)), c, flow.clone().negate().toArray()); })), M.steel);
    }
    // ---- cables behind the engine: throttle, wastegate, turbo speed
    {
      const g = part('wiring', vec(k * 260, 90, -220)), hub = at(1.5, 350, -190), t = [k * 187.5, 288, -197], soft = [], ends = [];
      soft.push(tube([[t[0] + k * 7, t[1] + 3, t[2]], [t[0] + k * 20, t[1] + 6, t[2] - 8], [k * 226, 272, -214], [k * 244, 252, -210], hub], 2.4));
      const { seat, dir: aimed } = wastegate(k), u = vec(...aimed);
      const tip = [seat[0] + u.x * 68, seat[1] + u.y * 68, seat[2]];
      ends.push(aim(plug(6, 13), tip, u.toArray()));
      soft.push(tube([[tip[0] + u.x * 12, tip[1] + u.y * 12, tip[2]], [tip[0] + u.x * 26, tip[1] + u.y * 22, tip[2] + 14], ...(k > 0 ? [[214, 40, -350], [226, 90, -290], [208, 168, -262], [206, 214, -227], [226, 236, -207]] : [[-206, 306, -330], [-226, 322, -290], [-220, 302, -240], [-227, 268, -212]]), hub], 2.4));
      if (k > 0) {
        const zs = TURBO.compressorRear - TURBO.gap / 2 - 1, a = 24 * RAD, s0 = [TURBO.axis[0] + 28 * Math.cos(a), TURBO.axis[1] + 28 * Math.sin(a), zs], d = [Math.cos(a), Math.sin(a), 0];
        ends.push(aim(merge([cyl(5.2, 0, 14), cyl(7, 13, 18, 6), plug(5.6, 14).translate(0, 18, 0)]), s0, d));
        soft.push(tube([[s0[0] + 30 * d[0], s0[1] + 30 * d[1], zs], [s0[0] + 46 * d[0], s0[1] + 44 * d[1], zs + 6], [130, 232, zs + 3], [176, 226, -250], [205, 227, -232], [234, 240, -210], hub], 2.4));
      }
      add(g, merge(soft), M.sleeve, 'rearCables'); add(g, merge(ends), M.rubber);
    }
    // ---- plenum pressure and temperature
    {
      const g = part('wiring', vec(k * 60, 460, 160)), [x, y] = [k * 38, 324];
      add(g, merge([barZ(8, 146, 158, { chamfer: 0.8, seg: 6 }), barZ(5.6, 157, 166, { chamfer: 0.6, seg: 28 })]).translate(x, y, 0), M.fitting);
      add(g, merge([tube([[x, y, 164], [x, y - 2, 176], [x + k * 5, y - 16, 183], [x + k * 6, 285, 184], [k * 34, 246, 188], [k * 26, 222, 197], [k * 24, 211, 190]], 2.4), barZ(5, 163, 170, { chamfer: 1, seg: 28 }).translate(x, y, 0)]), M.rubber, 'plenumCables');
    }
    // ---- inside the V: injector and knock sensor cables
    {
      const g = part('wiring', vec(k * 20, 250, 0)), soft = [], ends = [], steel = [];
      for (const z of ROWS) {
        const p = at(-82, 163.5, z);
        ends.push(aim(plug(4.6, 10), at(-78.6, 169.6, z), dir(-0.28, -0.96)));
        soft.push(tube([p, [p[0] - k * 10, p[1] - 6, p[2] + 3], [k * 22, 164, p[2] + 9], [k * 3, 172, p[2] + 18]], 2));
      }
      for (const z of [-50.5, 50.5]) {
        const p = at(-58.5, 133, z), d = dir(-1, 0);
        steel.push(aim(merge([cyl(8.4, 0, 9), cyl(3.4, 8, 14, 6)]), p, d));
        soft.push(tube([at(-64, 141, z), at(-72, 152, z + 3), [k * 24, 158, z + dz + 10], [k * 3, 171, z + dz + 20]], 2));
      }
      add(g, merge(soft), M.rubber, 'injectorLoom'); add(g, merge(ends), M.fitting); add(g, merge(steel), M.steel, 'knockSensors');
    }
    // ---- turbo stays and flange bolts
    {
      const g = part('bearingHousing', vec(k * 40, -70, 40)), mid = TURBO.compressorRear - TURBO.gap / 2 - 1, a = [k * 23, TURBO.axis[1] - 23, mid], b = [k * 50, 50, -163];
      add(g, merge([tube([a, [k * 38, 132, mid], [k * 50, 84, mid], [k * 53, 58, mid + 14], [k * 52, 50, -226], b], 5, { seg: 24 }), barZ(9, -168, -160, { chamfer: 0.8, seg: 32 }).translate(b[0], b[1], 0), aim(cyl(9, 0, 14), a, [k, -1, 0])]), M.frame, 'turboStays');
      add(g, merge([barZ(4, -174, -167, { chamfer: 0.6, seg: 6 }).translate(b[0], b[1], 0)]), M.steel);
    }
  }
  // ---- the V's trunk loom, and the fuel lines
  {
    add(part('wiring', vec(0, 280, 40)), tube([[0, 205, 163], [0, 203, 146], [0, 184, 118], [0, 172, 84], [0, 172, 0], [0, 172, -100], [0, 173, -128]], 5, { seg: 18 }), M.rubber, 'trunk');
    const g = part('fuelSystem', vec(0, 190, 60)), [rx, ry] = toEngine('right', [-121, 180]);
    add(g, merge([tube([[155, 288.6, 57], [142, 288, 56], [127, 268, 50], [106, 249, 43], [70, 238, 40], [48, 234, 40], [rx, ry + 5, 40]], 3.2),
      tube([[rx, ry, 121], [rx, ry, 134], [rx - 8, ry - 14, 146], [0, ry - 26, 150], [-rx + 8, ry - 14, 152], [-rx, ry, 147], [-rx, ry, 139]], 3.2)]), M.steel, 'fuelLines');
    add(g, tube([[178, 279.5, 82], [177, 281, 96], [171, 295, 126], [171, 297, 142], [168, 300, 160], [165, 302, 184]], 5.4, { seg: 20 }), M.hose, 'fuelFeed');
    add(g, merge([barZ(8, 178, 190, { chamfer: 0.8, seg: 6 }).translate(165, 302, 0), aim(cyl(6, -2, 6, 6), [rx, ry + 4, 40], [0, 1, 0])]), M.fitting);
    // Fuel pressure and temperature must be measured where the injectors are fed.
    const sensors = [];
    for (const k of [-1, 1]) sensors.push(aim(merge([cyl(5.4, 0, 6, 6), cyl(4.6, 5, 17), plug(4.6, 10).translate(0, 17, 0)]), [k * rx, ry - 4, -72], [0, -1, 0]));
    add(g, merge(sensors), M.rubber, 'fuelSensors');
  }
  {
    const g = part('compressorHousing', vec(0, 60, 230)), z = TURBO.compressorRear - 11, [x, y] = TURBO.axis;
    add(g, merge(Array.from({ length: 12 }, (_, i) => barZ(2.8, z - 3.4, z + 0.4, { chamfer: 0.4, seg: 6 }).translate(x + 66 * Math.cos((i * 30 + 15) * RAD), y + 66 * Math.sin((i * 30 + 15) * RAD), 0))), M.bolt, 'compressorBolts');
  }
}
