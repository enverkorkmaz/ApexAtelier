// Gearbox, final drive, drive shafts, tailpipe and the crash structure that carries the rear wing.
import * as THREE from 'three';
import { CAR, GEARBOX, GEAR_PAIRS, LAY, MAIN, PAIR_ORDER, HUBS, pairX, finalModule, place, lift } from '../../core/car.js';
import { RAD } from '../../core/spec.js';
import { MATERIALS as M } from '../materials.js';
import { TAU, barZ, lathe, merge, pipe, slab, poly } from '../shapes.js';
import { gearGeometry } from '../pieces.js';
import { net, mirrored, sheet, bend, deck, range, track, other } from './surface.js';

const zOf = (x) => CAR.XPU + 200 - x;
/** Bar along the car between two X stations at [Y, Z]. */
const bar = (r, x0, x1, [y, z], o) => barZ(r, zOf(x1), zOf(x0), o).translate(y, z - 90, 0);
/** Gears for a taper: the same teeth, drawn in towards one end like a bevel gear. */
const taper = (g, z0, z1, small) => {
  const c = g.clone(), p = c.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + (small - 1) * ((p.getZ(i) - z0) / (z1 - z0)); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); }
  c.computeVertexNormals();
  return c;
};
const MIDDLE = 270, FINAL_Y = -74;
const BARREL = [92, 214]; // Y, Z of the change barrel
const shell = (x, w, z0, z1, [a, b, c] = [0.7, 0.78, 0.6]) => ({ x, p: [[0, z0], [w * a, z0], [w, z0 + (z1 - z0) * 0.12], [w, z0 + (z1 - z0) * 0.5], [w * b + w * 0.12, z1 - (z1 - z0) * 0.1], [w * c, z1], [0, z1]] });
const CASE = [
  shell(2562, 156, 10, 166), shell(2590, 152, 10, 166), shell(2680, 124, 14, 168), shell(2790, 112, 16, 176), shell(2880, 134, 14, 222), shell(2940, 142, 12, 288), shell(3060, 134, 12, 304), shell(3180, 134, 16, 312),
  shell(3260, 142, 40, 360), shell(3340, 146, 92, 400), shell(3420, 138, 126, 398), shell(3480, 112, 160, 384), shell(3500, 104, 170, 378),
];
const CRASH = [shell(3500, 100, 172, 376), shell(3560, 88, 182, 368), shell(3700, 70, 206, 360), shell(3880, 58, 232, 352), shell(4040, 48, 250, 346), shell(4116, 44, 256, 342)];

export function* gearboxSteps({ part, add }) {
  yield 'gearbox';
  const vec = (X, Y, Z) => new THREE.Vector3(Y, Z, -X), UP = 700;
  const box = part('gearboxCase', vec(560, 0, 0)), moving = [];
  const over = mirrored(net(CASE, 90, 40));
  add(box, sheet(over, 6), M.carbon, 'gearboxCase');
  add(box, merge([sheet(mirrored(net([shell(2561, 168, 4, 172), shell(2572, 168, 4, 172)], 3, 40)), 14), sheet(mirrored(net([shell(3490, 112, 164, 384), shell(3508, 112, 164, 384)], 3, 40)), 12)]), M.titanium, 'gearboxFlanges');
  // Arms up to the engine's two upper rear studs, and feet around the lower ones.
  add(box, merge([1, -1].flatMap((k) => [
    bend([[2574, k * 265, 360], [2640, k * 246, 344], [2780, k * 176, 270], [2900, k * 124, 222]], (u) => 15 + 9 * u, { n: 24, seg: 24, flat: [0.8, 1.3] }),
    bar(22, 2561, 2580, [k * 265, 360], { seg: 48 }), bar(22, 2561, 2580, [k * 125, 25], { seg: 48 }),
  ])), M.titanium, 'gearboxArms');

  // Towers for the upper arms and a carbon housing over the torsion bars, one of each per side.
  add(box, merge([1, -1].flatMap((k) => [[3020, 128, 376, 292], [3462, 122, 354, 330]].map(([x, y, top, foot]) => bend([[x, k * (y - 22), foot - 30], [x, k * (y - 12), (foot + top) / 2], [x, k * (y - 4), top + 14]], (u) => 21 - 5 * u, { n: 10, seg: 24, flat: [1, 1.5] })))), M.titanium, 'suspensionTowers');
  add(box, merge([1, -1].map((k) => bend([[3040, k * 80, 312], [3110, k * 80, 334], [3200, k * 80, 344], [3300, k * 80, 352]], (u) => 30 - 6 * Math.abs(2 * u - 1) ** 3, { n: 24, seg: 28, flat: [1.1, 0.9] }))), M.carbon, 'springHousing');

  // Clutch on the engine's shaft: a small carbon pack in a slotted basket.
  const drive = part('clutch', vec(560, 0, UP)), spinLay = new THREE.Group();
  spinLay.position.y = LAY[1] - 90; drive.add(spinLay);
  const basket = merge([bar(58, 2606, 2612, LAY, { hole: 18 }), ...range(11, (u) => bar(5, 2606, 2660, [53 * Math.cos(u * 11 / 12 * TAU), 90 + 53 * Math.sin(u * 11 / 12 * TAU)], { seg: 16 })), bar(58, 2654, 2660, LAY, { hole: 24 }), bar(17, 2566, 2620, LAY, { hole: 9 })]);
  add(spinLay, basket, M.titanium, 'clutchBasket');
  add(spinLay, merge(range(6, (u) => bar(47, 2615 + u * 36, 2618.4 + u * 36, LAY, { hole: 20, chamfer: 0.4 }))), M.brake, 'clutchPlates');
  moving.push((s) => { spinLay.rotation.z = s.lay; });

  // Two shafts with eight pairs that are always in mesh; a ring between two pairs locks one of them to the upper shaft.
  const lay = part('gears', vec(560, 0, UP)), layTurn = new THREE.Group(), mainTurn = new THREE.Group(); lay.add(layTurn, mainTurn);
  layTurn.position.y = LAY[1] - 90; mainTurn.position.y = MAIN[1] - 90;
  const at0 = (r, a, b, o) => barZ(r, zOf(b), zOf(a), o);
  add(layTurn, merge([at0(14, 2614, 3190, { hole: 7 }), at0(20, 2900, 2922), at0(20, 3176, 3190)]), M.steel, 'layShaft');
  add(mainTurn, merge([at0(15, 2908, 3206, { hole: 7 }), at0(21, 2908, 2926)]), M.steel, 'mainShaft');
  const wheels = [];
  for (const [i, gear] of PAIR_ORDER.entries()) {
    const [a, b] = GEAR_PAIRS[gear - 1], m = (2 * GEARBOX.shafts) / (a + b), x = pairX(gear), z1 = zOf(x), z0 = z1 - GEARBOX.wide;
    add(layTurn, gearGeometry(a, m, z0, z1, 13.6, 19).clone().rotateZ((i * 0.7)), M.steel, `gear:${gear}a`);
    const free = new THREE.Group(); free.position.y = MAIN[1] - 90; lay.add(free);
    // Tooth against gap on the line between the shafts.
    const phase = -90 * RAD + Math.PI / b - (((i * 0.7 - 90 * RAD) % (TAU / a)) * a) / b * -1;
    add(free, gearGeometry(b, m, z0, z1, 15.2, 21).clone().rotateZ(phase), M.steel, `gear:${gear}b`);
    add(free, merge(range(5, (u) => barZ(3.4, i % 2 ? z1 : z0 - 4, i % 2 ? z1 + 4 : z0, { seg: 12, chamfer: 0.4 }).translate(26 * Math.cos((u * 5 / 6) * TAU), 26 * Math.sin((u * 5 / 6) * TAU), 0))), M.steel, `dogs:${gear}`);
    wheels.push({ gear, free, ratio: a / b });
  }
  moving.push((s) => { layTurn.rotation.z = s.lay; mainTurn.rotation.z = s.main; for (const w of wheels) w.free.rotation.z = -s.lay * w.ratio; });

  // Selector rings, forks and the barrel whose grooves push them.
  const change = part('gearChange', vec(560, 260, UP)), barrel = new THREE.Group();
  barrel.position.set(BARREL[0], BARREL[1] - 90, 0); change.add(barrel);
  const grooves = [[23, 2920]];
  for (const i of [0, 2, 4, 6]) { // each ring sits between pair i and i + 1
    const front = PAIR_ORDER[i], rear = PAIR_ORDER[i + 1], x = (pairX(front) + GEARBOX.wide + pairX(rear)) / 2, g = new THREE.Group(), turn = new THREE.Group();
    change.add(g); g.add(turn); turn.position.y = MAIN[1] - 90;
    add(turn, merge([barZ(34, zOf(x) - 2.6, zOf(x) + 2.6, { hole: 15.4, chamfer: 0.5 }), ...range(5, (u) => barZ(2.6, zOf(x) - 4.4, zOf(x) + 4.4, { seg: 10, chamfer: 0.4 }).translate(26 * Math.cos((u * 5 / 6 + 0.08) * TAU), 26 * Math.sin((u * 5 / 6 + 0.08) * TAU), 0))]), M.titanium, `selector:${front}-${rear}`);
    const s = new THREE.Shape(); s.absarc(0, 0, 40, -0.9, 1.7, false); s.absarc(0, 0, 32, 1.7, -0.9, true); s.closePath();
    add(g, merge([slab(s, zOf(x) - 1.8, zOf(x) + 1.8, 0.5, 40).translate(0, MAIN[1] - 90, 0), slab(poly([[34, 8], [38, -8], [70, 16], [66, 32]]), zOf(x) - 1.8, zOf(x) + 1.8, 0.5).translate(0, MAIN[1] - 90, 0), barZ(6.5, zOf(x) - 7, zOf(x) + 7, { hole: 0, seg: 32 }).translate(68, MAIN[1] - 90 + 26, 0)]), M.bearing, `fork:${front}-${rear}`);
    grooves.push([23, x - 3], [19, x - 2.4], [19, x + 2.4], [23, x + 3]);
    moving.push((q) => { turn.rotation.z = q.main; g.position.z = q.gear === front ? 4 : q.gear === rear ? -4 : 0; });
  }
  grooves.push([23, 3176]);
  add(barrel, merge([lathe([[0, zOf(2920)], ...grooves.map(([r, x]) => [r, zOf(x)]), [0, zOf(3176)]], 64).rotateX(Math.PI / 2), barZ(9, zOf(3200), zOf(2896), { seg: 32 }), gearGeometry(28, 1.5, zOf(3190), zOf(3182), 8, 12).clone()]), M.cut, 'barrel');
  add(change, merge([barZ(17, zOf(3300), zOf(3194), { seg: 48 }).translate(BARREL[0] + 12, BARREL[1] - 90 + 40, 0), barZ(5, zOf(3194), zOf(2926), { seg: 20 }).translate(68, MAIN[1] - 90 + 26, 0)]), M.billet, 'changeMotor');
  moving.push((q) => { barrel.rotation.z = -q.gear * 40 * RAD; });
  // Reverse: a third small gear that can slide between the shafts.
  add(change, gearGeometry(18, 2.6, zOf(3186), zOf(3176), 8, 12).clone().translate(-58, 48, 0), M.steel, 'reverseGear');

  // Final drive: bevel pinion and crown wheel, then one spur pair to the axle line.
  const final = part('finalDrive', vec(700, 0, UP + 60)), [p, c] = GEARBOX.bevel, bm = (2 * 57) / c, crossX = GEARBOX.crossX, rp = (p * bm) / 2, rc = (c * bm) / 2;
  const pinion = new THREE.Group(); pinion.position.y = MAIN[1] - 90; final.add(pinion);
  const pz = zOf(crossX) + rc; // the pinion's rear end faces the cross shaft
  add(pinion, taper(gearGeometry(p, bm, pz - 20, pz + 2, 8, 12), pz + 2, pz - 20, (rc - 20) / rc), M.steel, 'bevelPinion');
  const across = (g) => g.rotateY(Math.PI / 2); // along Z becomes along +Y of the car
  const cross = new THREE.Group(); cross.position.set(0, MAIN[1] - 90, zOf(crossX)); final.add(cross);
  const fm = finalModule(), [f1, f2] = GEARBOX.final;
  add(cross, merge([across(taper(gearGeometry(c, bm, -22, 0, 14, 20), 0, -22, (rp + 4) / rc * 1.35).translate(0, 0, rp + 14)), across(barZ(14, -118, 92, { hole: 7 })), across(gearGeometry(f1, fm, FINAL_Y - 13, FINAL_Y + 13, 13, 19).clone().rotateZ(0.12))]), M.steel, 'crossShaft');
  const axle = new THREE.Group(); axle.position.set(0, MIDDLE - 90, zOf(CAR.XDIF)); final.add(axle);
  add(axle, across(gearGeometry(f2, fm, FINAL_Y - 13, FINAL_Y + 13, 52, 60).clone()), M.steel, 'finalGear');
  add(axle, merge([across(barZ(62, -58, 34, { hole: 30, chamfer: 3 })), across(barZ(78, -60, -52, { hole: 50 })), ...range(9, (u) => across(barZ(4.5, -64, -46, { seg: 6 }).translate(69 * Math.cos((u * 9 / 10) * TAU), 69 * Math.sin((u * 9 / 10) * TAU), 0))), across(barZ(44, 34, 112, { hole: 30 })), across(barZ(44, -112, -88, { hole: 30 }))]), M.titanium, 'differential');
  moving.push((q) => { pinion.rotation.z = q.main; cross.rotation.x = -q.roll * (f2 / f1); axle.rotation.x = q.roll; });

  // Drive shafts: steel, with a joint at each end that lets the wheel move.
  const shafts = [];
  for (const k of [1, -1]) {
    const g = part('driveShafts', vec(560, k * 130, 0)), hang = new THREE.Group(), turn = new THREE.Group(), a = new THREE.Vector3(...place([CAR.XDIF, k * 112, MIDDLE])), hub = place(HUBS.rear);
    g.add(hang); hang.position.copy(a); hang.add(turn);
    const L = hub[0] - 112 - 8, cup = [[14, -14], [36, -14], [38, -8], [38, 30], [20, 40], [20, 36], [33, 27], [33, -6], [14, -9], [14, -14]];
    const parts = [across(barZ(16, 16, L - 6, { hole: 11 })), across(lathe(cup, 64).rotateX(Math.PI / 2)), across(lathe(cup.map(([r, z]) => [r, L - z]).reverse(), 64).rotateX(Math.PI / 2))];
    add(turn, merge(parts), M.steel, 'driveShaft');
    add(turn, merge([0, 1].map((e) => across(lathe([[17, 30], [37, 28], [36, 36], [29, 40], [31, 46], [23, 50], [25, 56], [17, 60], [17, 30]].map(([r, z]) => [r, e ? L - z : z]), 48).rotateX(Math.PI / 2)))), M.rubber, 'driveShaftBoots');
    hang.scale.x = k;
    shafts.push({ hang, turn, k, L });
  }
  const X = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3(), rest = lift('rear', 0), from = place([CAR.XDIF, 112, MIDDLE]), hubAt = place(HUBS.rear);
  moving.push((q) => {
    const now = lift('rear', q.travel), up = q.travel, side = now.low[0] - rest.low[0];
    d.set(hubAt[0] + side - from[0], hubAt[1] + up - from[1], hubAt[2] - from[2]).normalize();
    for (const s of shafts) { s.hang.quaternion.setFromUnitVectors(X, d.clone().setX(d.x)); if (s.k < 0) { s.hang.quaternion.setFromUnitVectors(X, d); s.hang.quaternion.set(s.hang.quaternion.x, -s.hang.quaternion.y, -s.hang.quaternion.z, s.hang.quaternion.w); } s.turn.rotation.x = q.roll; }
  });

  // Crash structure with the rear light, and the fairing over it.
  const crash = part('crashStructure', vec(1150, 0, 0));
  add(crash, sheet(mirrored(net([...CRASH, { x: 4118, p: CRASH.at(-1).p.map(([y, z]) => [y * 0.8, 299 + (z - 299) * 0.8]) }], 60, 40)), 5), M.livery, 'crashStructure');
  add(crash, deck({ x: [4108, 4138], inner: () => -30, outer: () => 30, top: () => 326, base: () => 272, n: 2, m: 2 }), M.lamp, 'rearLight');

  // Tailpipe: from the turbo over the gearbox and out under the wing.
  const tail = part('exhaustTail', vec(700, 0, 420)), h = track([[2718, 275], [2860, 314], [2960, 376], [3120, 424], [3300, 456], [3440, 462], [3796, 466]]);
  add(tail, pipe(range(90, (u) => new THREE.Vector3(...place([2718 + 1078 * u, 0, h(2718 + 1078 * u)[0]]))), { r: (u) => 56 + 4 * Math.min(1, u * 6), wall: 1.4, side: [1, 0, 0], seg: 72 }), M.inconel, 'exhaustTail');
  add(tail, merge([2724, 3240].map((x) => bandAt(x, h, x < 2800 ? 58.6 : 62)).concat(other(bend([[3560, 57, 452], [3580, 72, 440], [3590, 80, 436]], 6, { n: 10, seg: 12 })), bend([[3560, 57, 452], [3580, 72, 440], [3590, 80, 436]], 6, { n: 10, seg: 12 }))), M.titanium, 'exhaustBands');
  return { pose: (s) => { for (const f of moving) f(s); } };
}
function bandAt(x, h, r) { const a = place([x, 0, h(x)[0]]), b = place([x + 12, 0, h(x + 12)[0]]); return pipe([new THREE.Vector3(...a), new THREE.Vector3(...b)], { r: r + 1.2, wall: 1.8, side: [1, 0, 0], seg: 64 }); }
