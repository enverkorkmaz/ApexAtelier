// Where the driver sits: seat, belts, steering wheel, pedals, headrest, and the fuel cell behind it.
import * as THREE from 'three';
import { CAR, LINKS, FUEL_CELL, STEER, place } from '../../core/car.js';
import { RAD } from '../../core/spec.js';
import { MATERIALS as M } from '../materials.js';
import { merge, slab, poly, barZ, hex, aim } from '../shapes.js';
import { cellHalf } from './body.js';
import { curve, sheet, solid, bend, deck, other, range, mix, mirrored } from './surface.js';

/** Middle of the steering wheel and how far its column leans back. */
export const WHEEL = { at: [1012, 0, 566], lean: 22 };
/** Seat: half sections from the middle outwards. along: X, Z of the middle line, half width, height of the sides. */
const SEAT = [[1068, 206, 150, 40], [1130, 168, 168, 58], [1230, 128, 186, 92], [1330, 118, 196, 130], [1410, 150, 202, 160], [1480, 236, 206, 160], [1540, 336, 204, 136], [1592, 432, 196, 96], [1632, 512, 176, 36], [1642, 536, 160, 14]];

export function* cockpitSteps({ part, add }) {
  yield 'cockpit';
  const vec = (X, Y, Z) => new THREE.Vector3(Y, Z, -X);
  const seat = part('seat', vec(0, 0, 900));
  // The sides rise at right angles to the middle line, so the shell wraps the driver from thigh to shoulder.
  const line = curve(SEAT, 70), rows = line.map(([x, z, w, h], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(70, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; // towards the driver
    return curve([[0, 0], [w * 0.4, 0], [w * 0.8, h * 0.06], [w, h * 0.3], [w * 1.02, h * 0.7], [w * 0.99, h]], 26).map(([y, u]) => [x + n[0] * u, y, z + n[1] * u]);
  });
  add(seat, sheet(mirrored(rows), 5, { from: [1200, 0, 700] }).clone(), M.drum, 'seat');
  const pads = rows.slice(6, 62).map((r) => r.slice(0, 13)), lift = (d) => pads.map((r) => r.map(([x, y, z]) => [x - d * 0.6, y, z + d]));
  add(seat, sheet(mirrored(lift(9)), 7, { from: [1200, 0, 900] }), M.fabric, 'seatPad');
  // Six belts meet at one buckle.
  const strap = (pts, w = 24) => { const c = curve(pts, 26); return solid(c.map(([x, y, z], i) => { const [a, b] = [c[Math.max(0, i - 1)], c[Math.min(26, i + 1)]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t = new THREE.Vector3(...d).normalize(), s = new THREE.Vector3(0, 1, 0).addScaledVector(t, -t.y).normalize(), n = new THREE.Vector3().crossVectors(t, s); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [x + s.x * p * w + n.x * q * 1.2, y + s.y * p * w + n.y * q * 1.2, z + s.z * p * w + n.z * q * 1.2]); })); };
  const buckle = [1352, 0, 236], half = [strap([[1634, 84, 536], [1606, 83, 512], [1500, 62, 392], [1400, 34, 272], [1362, 14, 242]]), strap([[1424, 176, 180], [1410, 150, 214], [1380, 80, 236], [1358, 20, 238]], 22), strap([[1250, 60, 142], [1290, 40, 184], [1330, 14, 222], [1346, 6, 232]], 16)];
  add(seat, merge(half.flatMap((g) => [g, other(g)])), M.orange, 'belts');
  add(seat, aim(hex(30, -5, 9).toNonIndexed(), place(buckle), [0, 0.8, 0.6]), M.billet, 'buckle');

  // Steering wheel: a carbon plate with two grips, a screen, lights, buttons, dials and paddles behind it.
  const st = part('steeringWheel', vec(0, 0, 620)), hub = new THREE.Group(), turn = new THREE.Group();
  hub.position.set(...place(WHEEL.at)); st.add(hub); hub.add(turn);
  // Drawn facing the driver: x across, y up, z towards the driver.
  hub.rotation.set(-WHEEL.lean * RAD, Math.PI, 0, 'YXZ');
  const face = new THREE.Shape();
  const out = curve([[0, 62], [60, 64], [96, 62], [118, 50], [100, 34], [92, 0], [98, -32], [84, -62], [50, -70], [0, -70]], 60);
  [...out, ...out.slice(1, -1).reverse().map(([x, y]) => [-x, y])].forEach(([x, y], i) => (i ? face.lineTo(x, y) : face.moveTo(x, y)));
  face.closePath();
  add(turn, slab(face, -14, 10, 3), M.carbon, 'wheelPlate');
  const V = (x, y, z) => new THREE.Vector3(x, y, z), grip = tubeAt([V(100, 54, -4), V(126, 40, -2), V(133, 6, 0), V(130, -30, -2), V(110, -58, -6)], (u) => 15 + 3 * Math.sin(Math.PI * u) + 0.5 * Math.sin(u * 22));
  add(turn, merge([grip, grip.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI)).translate(0, 0, -6)]), M.rubber, 'wheelGrips');
  add(turn, slab(poly([[-52, 2], [52, 2], [52, 44], [-52, 44]]), 8, 13, 1.5), M.screen, 'wheelScreen');
  add(turn, merge(range(14, (u) => new THREE.SphereGeometry(2.6, 12, 8).translate(-46 + 92 * u, 51, 11))), M.lamp, 'shiftLights');
  const knob = (x, y, r, h) => barZ(r, 8, 8 + h, { seg: 32, chamfer: 1 }).translate(x, y, 0);
  add(turn, merge([knob(-28, -26, 13, 12), knob(28, -26, 13, 12), knob(0, -44, 12, 12)]), M.billet, 'wheelDials');
  // Coloured collars tell the dials apart by feel and by sight.
  const collar = (x, y, r) => barZ(r + 3.2, 9, 13, { seg: 40, hole: r + 0.4 }).translate(x, y, 0);
  add(turn, collar(-28, -26, 13), M.orange, 'wheelCollars'); add(turn, collar(28, -26, 13), M.fitting, 'wheelCollars'); add(turn, collar(0, -44, 12), M.sign, 'wheelCollars');
  add(turn, merge([[-28, -26, 13], [28, -26, 13], [0, -44, 12]].map(([x, y, r]) => slab(poly([[x - 1.2, y], [x + 1.2, y], [x + 1.2, y + r - 1], [x - 1.2, y + r - 1]]), 19.5, 21.5, 0.4))), M.plastic, 'wheelPointers');
  const dots = [[-72, 40], [-76, 22], [-74, 4], [-70, -14], [72, 40], [76, 22], [74, 4], [70, -14], [-58, -40], [58, -40], [-34, -52], [34, -52]];
  [M.orange, M.sign, M.fitting, M.board].forEach((m, k) => add(turn, merge(dots.filter((_, i) => i % 4 === k).map(([x, y]) => knob(x, y, 5.6, 6))), m, 'wheelButtons'));
  add(turn, merge([1, -1].flatMap((k) => [slab(poly([[k * 40, 6], [k * 104, 14], [k * 112, 34], [k * 98, 42], [k * 40, 26]]), -34, -31, 0.6), slab(poly([[k * 44, -20], [k * 92, -34], [k * 96, -16], [k * 44, -4]]), -40, -37, 0.6)])), M.carbon, 'wheelPaddles');
  add(turn, merge([barZ(26, -34, -14, { seg: 48 }), barZ(34, -52, -44, { seg: 48, hole: 16 }), barZ(17, -120, -30, { seg: 40 })]), M.titanium, 'quickRelease');
  // Column to the steering rack, with a joint halfway.
  const w = WHEEL.at, near = [w[0] - 110 * Math.cos(WHEEL.lean * RAD), 0, w[2] - 110 * Math.sin(WHEEL.lean * RAD)], rack = [LINKS.front.track.in[0] + 26, 0, LINKS.front.track.in[2] + 24], joint = [620, 0, 520];
  const col = part('steering', vec(0, 0, 0));
  add(col, merge([rod(near, joint, 12), rod(joint, rack, 11), new THREE.SphereGeometry(19, 24, 16).translate(...place(joint))]), M.steel, 'steeringColumn');

  // Two pedals only: accelerator on one side, brake on the other. Gears change by hand.
  const ped = part('pedals', vec(0, 0, 640));
  const wall = (x0, x1, outline) => solid([x0, x1].map((x) => outline.map(([y, z]) => [x, y, z])), { free: true });
  for (const k of [1, -1]) {
    const y0 = k * 74, wide = k > 0 ? 38 : 30, foot = curve([[0, 0], [10, 40], [6, 96], [-6, 150], [-16, 182]], 48);
    // The foot plate: rounded at both ends, with ribs across against slipping, on a stiff lever.
    add(ped, solid(foot.map(([x, z], i) => { const u = Math.min(i, 48 - i) / 9, h = wide * (u < 1 ? 0.62 + 0.38 * Math.sqrt(1 - (1 - u) ** 2) : 1); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [272 + x + q * 2.5, y0 + p * h, 268 + z]); })), M.carbon, 'pedal');
    add(ped, merge(range(6, (u) => { const [x, z] = foot[Math.round(16 + 27 * u)]; return rod([275 + x, y0 - wide * 0.8, 268 + z], [275 + x, y0 + wide * 0.8, 268 + z], 1.6, 10); })), M.rubber, 'pedalGrip');
    add(ped, merge([solid(foot.slice(0, 40).map(([x, z], i) => { const deep = 17 * (1 - i / 52); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [270 + x - deep / 2 + q * deep / 2, y0 + p * 4, 268 + z]); })),
      ...[1, -1].map((q) => wall(262, 290, [[y0 + q * 25 - 4, 252], [y0 + q * 25 + 4, 252], [y0 + q * 25 + 4, 278], [y0 + q * 25 - 4, 278]]))]), M.billet, 'pedalLever');
    add(ped, merge([rod([276, y0 - 34, 268], [276, y0 + 34, 268], 6, 28), ...[1, -1].map((q) => rod([276, y0 + q * 34, 268], [276, y0 + q * 38, 268], 9, 6))]), M.titanium, 'pedalAxle');
  }
  // Brake: the pedal pushes a bar that shares its force between two cylinders, one for the front and one for the rear.
  // Accelerator: a spring brings the pedal back. A sensor on each tells the control unit how far it is pressed.
  add(ped, merge([wall(134, 142, [[24, 254], [124, 254], [124, 352], [92, 362], [84, 436], [64, 436], [56, 362], [24, 352]]), wall(134, 142, [[-112, 254], [-36, 254], [-52, 352], [-64, 436], [-84, 436], [-96, 352]])]), M.billet, 'pedalBracket');
  add(ped, merge([rod([270, 74, 330], [168, 74, 330], 6, 28), rod([164, 40, 330], [164, 108, 330], 6, 28), ...[50, 98].flatMap((y) => [rod([164, y, 330], [140, y, 330], 5, 24), rod([164, y - 6, 330], [164, y + 6, 330], 10, 28)]), rod([164, 66, 330], [164, 82, 330], 11, 28),
    rod([266, -74, 336], [200, -74, 334], 4.5, 24), ...[74, -74].map((y) => rod([266, y, 404], [184, y, 420], 3, 20))]), M.titanium, 'pedalRod');
  add(ped, merge([...[74, -74].map((y) => rod([194, y, 418], [142, y, 428], 7, 28)), rod([208, -74, 334], [142, -74, 332], 9, 32)]), M.cover, 'pedalSensors');
  add(ped, bend(range(200, (u) => [152 + 100 * u, -74 + 14 * Math.cos(u * 12 * Math.PI), 333 + 14 * Math.sin(u * 12 * Math.PI)]), 1.7, { n: 320, seg: 8 }), M.orange, 'pedalSpring');
  add(ped, merge([50, 98].flatMap((y) => [rod([142, y, 330], [36, y, 340], 15), rod([134, y, 331], [122, y, 332], 20, 6), rod([48, y, 339], [36, y, 340], 17), rod([92, y, 342], [92, y, 360], 10)])), M.billet, 'masterCylinders');
  add(ped, merge([50, 98].map((y) => rod([92, y, 358], [92, y, 392], 14))), M.ceramic, 'brakeFluid');
  add(ped, merge([50, 98].map((y) => rod([92, y, 392], [92, y, 401], 15.5, 12))), M.rubber, 'brakeFluidCaps');
  add(ped, deck({ x: [130, 300], inner: () => -118, outer: () => 118, base: () => 250, top: (x) => 256 + (300 - x) * 0.03, n: 6, m: 4 }), M.carbon, 'pedalBase');

  // Headrest: one removable piece around the back and both sides of the helmet.
  const head = part('headrest', vec(0, 0, 760)), bow = curve([[1366, 214, 0], [1440, 216, 0], [1530, 214, 0], [1604, 206, 0], [1650, 160, 0], [1660, 84, 0], [1660, 0, 0]], 40);
  add(head, merge([1, -1].map((k) => { const g = solid(bow.map(([x, y], i) => { const [a, b] = [bow[Math.max(0, i - 1)], bow[Math.min(40, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], s = Math.min(1, Math.max(0, (x - 1366) / 130)), e = s * s * (3 - 2 * s), wide = 40 + 55 * e, z1 = 648 + 34 * e, z0 = 562 - 14 * e + 10 * Math.max(0, (x - 1600) / 80), h = z1 - z0; return curve([[0, z0 + 8], [0, z0 + h * 0.45], [0, z1 - 16], [0, z1 - 2], [14, z1 + 3], [wide * 0.6, z1 + 5], [wide - 8, z1], [wide, z1 - 6], [wide, z1 - 22], [wide - 3, z0 + h * 0.45], [wide, z0 + 6], [wide - 8, z0], [wide * 0.5, z0], [6, z0], [0, z0 + 8]], 40).slice(0, -1).map(([d, z]) => [x + n[0] * d, y + n[1] * d, z]); }), { free: true }); return k > 0 ? g : other(g); })), M.fabric, 'headrest');

  // Fuel cell: a rubber bag in a carbon shell, slanted in front to follow the driver's back, with a bay for the oil tank.
  const fuel = part('fuelCell', vec(0, 0, 1000)), H = FUEL_CELL.half, [a, b, c, d] = FUEL_CELL.side;
  const loopAt = (t, s) => { const x0 = a[0] + (d[0] - a[0]) * t, x1 = b[0] + (c[0] - b[0]) * t, z = (q) => a[1] + (mix([d[1]], [c[1]], q)[0] - a[1]) * t; return [x0, x1, z, s]; };
  const bay = (y) => FUEL_CELL.bay * Math.exp(-(((y - 32) / 172) ** 6)); // room in the back wall for the oil tank and the coolant tank beside it
  const ringAt = (t, s) => { const [x0, x1, z] = loopAt(t, s), pts = [], h = H * s; for (const [y, x] of [[-1, 0], [-0.5, 0], [0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1]]) pts.push([x0 + (x1 - x0) * x, y * h, z(x)]); for (const y of range(24, (u) => 1 - 2 * u)) pts.push([x1 - bay(y * H) * Math.min(1, s * 1.02), y * h, z(1)]); pts.push([(x0 + x1) / 2, -h, z(0.5)]); return smoothLoop(pts); };
  // Clear of the cell's wall and of the hoses beside it.
  const loops = [[0, 0.8], [0.012, 0.86], [0.04, 0.92], [0.1, 0.98], ...range(18, (t) => [0.17 + 0.68 * t, 1]), [0.9, 0.95], [0.95, 0.86], [0.985, 0.76], [1, 0.68]].map((q) => ringAt(...q).map(([x, y, z]) => { const near = Math.max(0, Math.min(1, (x - 1840) / 50)) * Math.max(0, Math.min(1, (z - 430) / 50)), h = Math.max(20, cellHalf(x, Math.max(z, 206)) - 13 - 30 * near - 26 * Math.max(0, 1 - Math.max(0, z - 202) / 32)); return [x, Math.max(-h, Math.min(h, y)), Math.max(z, 202 + 0.9 * Math.max(0, x - 2000))]; }));
  add(fuel, solid(loops, { free: true }), M.rubber, 'fuelCell');
  add(fuel, merge([barZ(62, 0, 14, { seg: 64 }).rotateX(-Math.PI / 2).translate(...place([1880, 90, 562])), ...range(9, (u) => barZ(4, 12, 19, { seg: 6 }).rotateX(-Math.PI / 2).translate(...place([1880 + 52 * Math.cos(u * 0.9 * 2 * Math.PI), 90 + 52 * Math.sin(u * 0.9 * 2 * Math.PI), 562]))), rod([1880, 90, 574], [1880, 90, 590], 16)]), M.billet, 'fuelHatch');
  add(fuel, merge([rod([2052, 262, 250], [2078, 262, 250], 15), rod([2068, 262, 250], [2075, 262, 250], 19)]), M.fitting, 'fuelCoupling');
  return { pose: ({ steer = 0 }) => { turn.rotation.z = (steer / STEER.wheels) * STEER.hand * RAD; } };
}
const rod = (a, b, r, seg = 28) => { const p = new THREE.Vector3(...place(a)), q = new THREE.Vector3(...place(b)), l = p.distanceTo(q); return aim(new THREE.CylinderGeometry(r, r, l, seg).translate(0, l / 2, 0), p.toArray(), q.sub(p).toArray()); };
/** Round tube through points given in a part's own frame. */
function tubeAt(pts, r) {
  const back = (v) => [CAR.XPU + 200 - v.z, v.x, v.y + 90];
  return bend(pts.map(back), r, { n: 40, seg: 24, flat: [0.8, 1.1] });
}
/** Points evenly along a closed line with its corners rounded by averaging. */
function smoothLoop(pts, n = 120) {
  const v = [...pts, pts[0]], len = [0];
  for (let i = 1; i < v.length; i++) len.push(len[i - 1] + Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1], v[i][2] - v[i - 1][2]));
  const at = (s) => { let i = 1; while (i < len.length - 1 && len[i] < s) i++; const t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); return mix(v[i - 1], v[i], t); };
  let p = range(n - 1, (_, i) => at((i / n) * len.at(-1)));
  for (let k = 0; k < 5; k++) p = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return q.map((c, j) => c * 0.5 + (a[j] + b[j]) * 0.25); });
  return p;
}
