// The electric side ahead of the engine: motor-generator with its planetary gear, and the battery case with
// cells and power electronics. All solids are closed, like the rest, so the section view can cut them.
import * as THREE from 'three';
import { RAD } from '../core/spec.js';
import { MGUK, MOTOR_RATIO, PLANETARY, CELLS, CASE } from '../core/ers.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, alongZ, barZ, slab, poly, circlePath, merge, smooth, outward, tube, aim } from './shapes.js';
import { vec } from './rig.js';
import { gearGeometry } from './pieces.js';

const box = (x0, y0, z0, x1, y1, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const block = (x0, y0, z0, x1, y1, z1, b = 1.5) => slab(poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), z0, z1, b);
/** Solid between two heights whose outline is given as [x, z] points. */
const plan = (pts, y0, y1, bevel = 0, hole = null) => {
  const s = poly(pts.map(([x, z]) => [x, -z]));
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  return slab(s, y0, y1, bevel, 12).rotateX(-Math.PI / 2);
};
const barY = (r, y0, y1, opt) => barZ(r, y0, y1, opt).rotateX(-Math.PI / 2);
/** Flat bar through points joined by straight legs along the axes; h are its half sizes. */
const bar = (pts, h) => merge(pts.slice(1).map((q, i) => { const p = pts[i], a = [0, 1, 2].map((k) => Math.min(p[k], q[k]) - h[k]), b = [0, 1, 2].map((k) => Math.max(p[k], q[k]) + h[k]); return box(...a, ...b); }));
const mirror = (k, x0, x1) => (k > 0 ? [x0, x1] : [-x1, -x0]);

/** Outline teeth for a splined shaft end. */
const spline = (r, n, z0, z1, hole) => {
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) for (const [f, q] of [[-0.3, r - 1], [-0.18, r], [0.18, r], [0.3, r - 1]]) {
    const a = ((i + f) / n) * TAU;
    s[i || f > -0.3 ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a));
  }
  s.closePath(); s.holes.push(circlePath(0, 0, hole));
  return slab(s, z0, z1, 0.4, 20);
};
/** Copper bar through [radius, angle, z] points, w wide around the axis and h deep. */
const hairpin = (pts, w, h) => {
  const pos = [], put = (...v) => { for (const q of v) pos.push(...q); };
  const rings = pts.map(([r, a, z]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = r + (j * h) / 2, t = a + (i * w) / 2 / r; return [q * Math.cos(t), q * Math.sin(t), z]; }));
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < 4; j++) { const k = (j + 1) % 4, [r, s] = [rings[i], rings[i + 1]]; put(r[j], r[k], s[k], r[j], s[k], s[j]); }
  const [a, b] = [rings[0], rings.at(-1)];
  put(a[0], a[2], a[1], a[0], a[3], a[2], b[0], b[1], b[2], b[0], b[2], b[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return smooth(outward(g), 0.5);
};

// ---- the case seen from above: a U whose arms stand on either side of the motor
const { half: H, tunnel: T, rear: R0, tunnelEnd: R1, front: F } = CASE;
const CROWN = CASE.crownHalf, [C0, C1] = CASE.crownZ;
const RAISED = [[CROWN, C0, 16], [CROWN, C1, 22], [-CROWN, C1, 22], [-CROWN, C0, 16]]; // the lid's higher part over the cells
const CORNERS = [[T, R0, 10], [H, R0, 14], [H, F, 26], [-H, F, 26], [-H, R0, 14], [-T, R0, 10], [-T, R1, 10], [T, R1, 10]];
/** Its outline moved inwards by d. Always the same number of points, so two outlines can be joined. */
const outline = (d, n = 6, corners = CORNERS) => corners.flatMap(([x, z, r], i) => {
  const [a, b] = [corners.at(i - 1), corners[(i + 1) % corners.length]], unit = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const u = unit(a, [x, z]), v = unit([x, z], b), convex = u[0] * v[1] - u[1] * v[0] > 0, q = convex ? r - d : r + d;
  const c = [x - u[0] * r + v[0] * r, z - u[1] * r + v[1] * r];
  return Array.from({ length: n + 1 }, (_, k) => { const t = (k / n) * (Math.PI / 2); return [c[0] + q * (u[0] * Math.sin(t) - v[0] * Math.cos(t)), c[1] + q * (u[1] * Math.sin(t) - v[1] * Math.cos(t))]; });
});
/** Wall around that outline: a closed profile of [d, y] points swept along it. */
const wall = (profile, corners) => {
  const rings = profile.map(([d, y]) => outline(d, 6, corners).map(([x, z]) => [x, y, z])), pos = [], n = rings[0].length;
  rings.forEach((r, i) => { const s = rings[(i + 1) % rings.length]; for (let j = 0; j < n; j++) { const k = (j + 1) % n; pos.push(...r[j], ...r[k], ...s[k], ...r[j], ...s[k], ...s[j]); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return smooth(outward(g), 0.5);
};
/** Points about `gap` apart along an outline, with the outward direction. */
const along = (d, gap) => {
  const o = outline(d, 3), out = [];
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l < 40) return;
    const n = Math.max(1, Math.round((l - 24) / gap));
    for (let k = 0; k <= n; k++) { const t = (12 + ((l - 24) * k) / n) / l; out.push({ x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, nx: (q[1] - p[1]) / l, nz: (p[0] - q[0]) / l }); }
  });
  return out;
};
/** ISO 7010 sign for dangerous voltage, lying flat: yellow plate, black rim and arrow. */
const sign = (x, y, z, s, turn = 0) => {
  const tri = (r) => [90, 210, 330].map((a) => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)]), put = (g) => g.rotateX(-Math.PI / 2).rotateY(turn).translate(x, y, z);
  const rim = poly(tri(s * 0.5)); rim.holes.push(new THREE.Path(tri(s * 0.41).reverse().map(([a, b]) => new THREE.Vector2(a, b))));
  const flash = [[0.03, 0.27], [-0.1, 0.02], [-0.01, 0.03], [-0.05, -0.12], [-0.1, -0.1], [-0.03, -0.21], [0.05, -0.12], [0, -0.12], [0.08, 0.09], [-0.01, 0.08], [0.1, 0.25]].map(([a, b]) => [a * s, b * s]);
  return [put(slab(poly(tri(s * 0.56)), 0, 0.5)), put(merge([slab(rim, 0.4, 0.8), slab(poly(flash.reverse()), 0.4, 0.8)]))];
};
/** Round multi-pin plug along +Y from the origin: shell, coloured ring, back end. */
const plug = (r, l) => ({ body: lathe([[0, 0], [r, 0], [r, l * 0.5], [r * 0.86, l * 0.52], [r * 0.86, l * 0.8], [r * 0.5, l], [0, l]], 24), ring: lathe([[r * 0.86, l * 0.55], [r + 0.5, l * 0.55], [r + 0.5, l * 0.68], [r * 0.86, l * 0.68], [r * 0.86, l * 0.55]], 24) });

/** Coolant connections, z in the engine frame: on top of the motor's jacket and on the right side of the battery. */
export const MOTOR_PORTS = [284, 416], BATTERY_PORTS = [236, 290];

/** Adds the electric side. `crank` turns with the crankshaft. Returns the pose function. */
export function* ersSteps(rig, crank) {
  const { part, add, root } = rig;
  const [s0, s1] = MGUK.stack, [g0, g1] = MGUK.gearZ, UP = 400;

  // ================================================================ shaft from the crank to the motor's gear, with its torque sensor
  {
    const g = part('mguShaft', vec(0, 0, 150), crank);
    add(g, merge([spline(9.4, 18, 165, 187, 4), barZ(8, 186.5, 214.5, { hole: 4, seg: 40 }), spline(9.4, 18, 214, 231.5, 4)]), M.titanium, 'mguShaft');
    add(g, barZ(10.2, 201.5, 211, { hole: 7.9, seg: 48, chamfer: 0.4 }), M.cam);
    const s = part('mguShaft', vec(0, 60, 150));
    add(s, merge([barZ(24, 199.6, 211.8, { hole: 11.4, seg: 64, chamfer: 1 }), block(-9, 20, 200.4, 9, 34, 211.4, 1)]), M.rubber, 'torqueSensor');
  }

  // ================================================================ planetary gear
  const carrier = new THREE.Group(), sunShaft = new THREE.Group(), spins = [];
  crank.add(carrier); root.add(sunShaft);
  {
    const g = part('mguGears', vec(0, UP, 250), carrier), plates = [barZ(13.6, 214.8, 232, { hole: 9.5, seg: 48, chamfer: 0.5 })];
    const web = (z0, z1, hole) => { const s = new THREE.Shape(); s.absarc(0, 0, 52, 0, TAU); s.holes.push(circlePath(0, 0, hole)); return slab(s, z0, z1, 0.6, 28); };
    plates.push(web(227.6, 232, 9.5), web(252, 256, 14));
    for (let i = 0; i < MGUK.planets; i++) { const a = ((i + 0.5) / MGUK.planets) * TAU; plates.push(barZ(5.8, 231, 253, { seg: 24 }).translate(46 * Math.cos(a), 46 * Math.sin(a), 0)); }
    add(g, merge(plates), M.titanium, 'carrier');
    add(g, merge(PLANETARY.planets.map((p) => barZ(6.6, 227, 256.8, { hole: 2.5, seg: 28 }).translate(p.x, p.y, 0))), M.pin);
    for (const p of PLANETARY.planets) {
      const at = new THREE.Group(); at.position.set(p.x, p.y, 0); carrier.add(at);
      add(part('mguGears', vec(0, UP, 250), at), gearGeometry(p.teeth, MGUK.module, g0, g1, 6.9, 11), M.journal, `mguGear:${p.id}`);
      spins.push([at, p]);
    }
    const ring = new THREE.Shape(), hole = new THREE.Path(), R = (MGUK.ring * MGUK.module) / 2, m = MGUK.module;
    ring.absarc(0, 0, 64, 0, TAU);
    for (let i = 0; i < MGUK.ring; i++) for (const [f, q] of [[-0.31, 1.2], [-0.25, 0.6], [-0.2, -0.3], [-0.11, -0.95], [0.11, -0.95], [0.2, -0.3], [0.25, 0.6], [0.31, 1.2]]) {
      const a = (-(i + f) / MGUK.ring) * TAU;
      hole[i || f > -0.31 ? 'lineTo' : 'moveTo']((R + q * m) * Math.cos(a), (R + q * m) * Math.sin(a));
    }
    ring.holes.push(hole);
    add(part('mguGears', vec(0, UP, 180)), slab(ring, g0 - 1, g1 + 1, 0, 48), M.steel, 'mguGear:ring');
  }

  // ================================================================ rotor: shaft with the sun gear, magnets, carbon sleeve
  {
    const g = part('mguRotor', vec(0, UP, 480), sunShaft), r = MGUK.rotorDia / 2;
    add(g, merge([gearGeometry(MGUK.sun, MGUK.module, g0, g1, 0, 9.5), alongZ(lathe([[0, 233.6], [8.5, 233.6], [9, 252], [9, 260], [12, 262], [12, 443], [8, 444], [8, 450], [0, 450]], 48))]), M.journal, 'mguGear:sun');
    add(g, merge([barZ(33.4, s0 + 1, s1 - 1, { hole: 11.9, seg: 64, chamfer: 0.4 }), barZ(37, s0 - 4, s0 + 0.6, { hole: 11.9, seg: 64 }), barZ(37, s1 - 0.6, s1 + 4, { hole: 11.9, seg: 64 })]), M.laminated);
    // Each pole is made of three strips; short blocks between the poles hold them apart.
    const strip = (a0, a1, z0, z1) => { const s = new THREE.Shape(); s.absarc(0, 0, r - 1.7, a0, a1, false); s.absarc(0, 0, 33.6, a1, a0, true); s.closePath(); return slab(s, z0, z1, 0, 10); };
    const magnets = [], gaps = [];
    for (let p = 0; p < MGUK.poles; p++) {
      const a = (p / MGUK.poles) * TAU;
      for (let k = -1; k < 2; k++) for (let j = 0; j < 3; j++) { const z = s0 + 1 + (j * (s1 - s0 - 2)) / 3; magnets.push(strip(a + (k * 25 - 12) * RAD, a + (k * 25 + 12) * RAD, z + 0.2, z + (s1 - s0 - 2) / 3 - 0.2)); }
      gaps.push(strip(a + 38 * RAD, a + 52 * RAD, s0 + 1, s1 - 1));
    }
    add(g, merge(magnets), M.magnet, 'magnets'); add(g, merge(gaps), M.billet);
    add(g, barZ(r, s0, s1, { hole: r - 1.6, seg: 96, chamfer: 0.3 }), M.carbon, 'rotorSleeve');
  }

  yield 'windings';
  // ================================================================ stator: laminations with 24 slots, four flat copper bars in each
  {
    const g = part('mguStator', vec(0, UP, 640)), bore = MGUK.rotorDia / 2 + MGUK.airGap, core = new THREE.Shape(), hole = new THREE.Path(), n = MGUK.slots;
    core.absarc(0, 0, MGUK.statorDia / 2, 0, TAU);
    for (let i = 0; i < n; i++) {
      const a = (-(i + 0.5) / n) * TAU, at = (x, y, first) => hole[first ? 'moveTo' : 'lineTo'](x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
      at(bore, 1.1, i === 0); at(43, 1.1); at(43.6, 2.75); at(57.2, 2.75); at(57.2, -2.75); at(43.6, -2.75); at(43, -1.1); at(bore, -1.1);
      for (const q of [0.3, 0.5, 0.7]) { const b = a - (q / n) * TAU; hole.lineTo(bore * Math.cos(b), bore * Math.sin(b)); }
    }
    hole.closePath(); core.holes.push(hole);
    add(g, slab(core, s0, s1, 0, 48), M.laminated, 'statorCore');
    const bars = [], turn = Math.PI / MGUK.poles;
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const a = ((i + 0.5) / n) * TAU, r = 45.6 + k * 3.25, d = k % 2 ? -1 : 1;
      const end = (z, e) => [0, 0.33, 0.67, 1].map((u) => [r, a + d * turn * u, z + e * (3 + 9.5 * u)]);
      bars.push(hairpin([...end(s0, -1).reverse(), [r, a, s0], [r, a, s1], ...end(s1, 1), [r, a + d * turn, s1 + 15]], 4.7, 2.7));
    }
    add(g, merge(bars), M.copper, 'windings');
    // Three leads up to the terminal box.
    add(g, merge([0, 1, 2].map((k) => tube([[30 + k * 4, 48, s1 + 13 - k], [34 + k * 4, 60, s1 + 13], [40 + k * 3, 72, 428], [48, 74, 386 + k * 20], [57, 73, 384 + k * 20], [70, 73, 384 + k * 20]], 2.2, { seg: 8 }))), M.copper);
  }

  // ================================================================ casing: gear case, water jacket, barrel, end cap, bearings, feet
  const rearCase = vec(0, UP, 860);
  {
    const g = part('mguHousing', vec(0, UP, 110)), ring = (r, k, n, off = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + off; return [r * Math.cos(a), r * Math.sin(a), k]; });
    add(g, merge([
      alongZ(lathe([[14.4, 212.4], [38, 212.4], [40, 214.4], [40, 219], [52, 224], [72, 227.5], [74, 230], [74, 250], [82, 253], [82, 261.9], [64.2, 261.9], [64.2, 230], [60, 226.8], [22.2, 226.8], [22.2, 214.8], [14.4, 214.8], [14.4, 212.4]], 96)),
      ...ring(0, 0, 12).map((_, i) => slab(poly([[39, 216], [52, 220.6], [73, 224.2], [77.4, 229], [77.4, 252], [72, 252], [71, 229], [52, 225], [39, 220]]), -1.6, 1.6, 0.8).rotateX(Math.PI / 2).rotateZ((i / 12) * TAU)),
    ]), M.frame, 'gearCase');
    add(g, barZ(22.1, 215.2, 226.4, { hole: 13.7, seg: 64 }), M.steel);
    add(g, merge(ring(77.6, 0, 16, 0.2).map(([x, y]) => merge([barZ(4.4, 249.8, 253.2, { seg: 20, chamfer: 0.4 }), barZ(2.7, 246.4, 250, { seg: 6, chamfer: 0.4 })]).translate(x, y, 0))), M.bolt);
    // Two ears on top hold the motor to the chassis, in blue bushings.
    const ears = [], bushes = [];
    for (const k of [-1, 1]) {
      const a = (90 + k * 34) * RAD, x = 93 * Math.cos(a), y = 93 * Math.sin(a);
      ears.push(barZ(13, 253.5, 261.5, { hole: 8.4, seg: 40 }).translate(x, y, 0), slab(poly([[76, -11], [84.4, -11], [84.4, 11], [76, 11]]), 253.5, 261.5, 0.8).rotateZ(a));
      bushes.push(barZ(8.3, 251.8, 263, { hole: 4.2, seg: 32, chamfer: 0.8 }).translate(x, y, 0));
    }
    add(g, merge(ears), M.frame); add(g, merge(bushes), M.fitting);

    const b = part('mguHousing', rearCase), jacket = [[68.1, 276], [74.3, 276]];
    for (let z = 281; z < 418; z += 11) jacket.push([74.3, z], [70.6, z], [70.6, z + 8], [74.3, z + 8]);
    jacket.push([74.3, 424], [68.1, 424], [68.1, 276]);
    add(b, merge([alongZ(lathe([[22.2, 262.1], [82, 262.1], [82, 270], [77, 273], [77, 429], [82, 432], [82, 441], [74.4, 441], [74.4, 270.5], [27, 269], [22.2, 269], [22.2, 262.1]], 96)),
      alongZ(lathe([[0, 455], [27, 455], [30, 452], [70, 450.5], [82, 448], [82, 441.1], [72, 441.1], [66, 444.5], [28, 444.5], [28, 432], [22.2, 432], [22.2, 450], [0, 450.6], [0, 455]], 96))]), M.cover, 'barrel');
    add(b, alongZ(lathe(jacket, 72)), M.cast, 'waterJacket');
    add(b, merge([barZ(22.1, 262.6, 268.8, { hole: 12.1, seg: 64 }), barZ(22.1, 433, 443, { hole: 12.1, seg: 64 })]), M.steel);
    const heads = ring(78.6, 0, 14, 0.1).flatMap(([x, y]) => [barZ(3.6, 447.6, 451, { seg: 6, chamfer: 0.4 }).translate(x, y, 0)]);
    for (let i = 0; i < 6; i++) heads.push(barZ(2.4, 454.5, 457, { seg: 6, chamfer: 0.3 }).translate(20 * Math.cos((i * TAU) / 6), 20 * Math.sin((i * TAU) / 6), 0));
    add(b, merge(heads), M.bolt);
    // Feet stand on the lower plate, which counts as part of the survival cell.
    const feet = [];
    for (const k of [-1, 1]) for (const z of [262.4, 431.4]) feet.push(slab(poly([[57, -57], [58, -84.4], [92, -84.4], [92, -79], [82, -58], [79, -26], [70, -42]].map(([x, y]) => [k * x, y])), z, z + 9.4, 0.8));
    add(b, merge(feet), M.frame);
    // Terminal box for the three phases, cooling ports, and the plugs of the temperature sensors.
    add(b, merge([slab(poly([[8, 76], [24, 72.4], [40, 65.2], [54, 55], [61, 60], [61, 84], [58, 87], [11, 87], [8, 84]]), 372, 436, 1.2), ...[384, 404, 424].map((z) => barZ(8.6, 0, 8, { seg: 28 }).rotateY(Math.PI / 2).translate(59, 73, z))]), M.frame, 'terminalBox');
    const [plate, mark] = sign(34, 87, 404, 40); add(b, plate, M.sign); add(b, mark, M.rubber);
    const port = (z, a) => aim(merge([lathe([[0, 0], [9, 0], [9, 5], [6, 6], [6, 15], [7, 16], [7, 18], [0, 18]], 28), new THREE.CylinderGeometry(9.6, 9.6, 6, 6).translate(0, 9, 0)]), [76 * Math.cos(a), 76 * Math.sin(a), z], [Math.cos(a), Math.sin(a), 0]);
    add(b, merge(MOTOR_PORTS.map((z) => port(z, 128 * RAD))), M.fitting, 'coolingPorts');
    const bodies = [], colours = [];
    [310, 334, 358].forEach((z) => { const p = plug(5, 20), a = 104 * RAD, go = (q) => aim(q, [76.5 * Math.cos(a), 76.5 * Math.sin(a), z], [Math.cos(a), Math.sin(a), 0]); bodies.push(go(p.body)); colours.push(go(p.ring)); });
    [310, 334, 358].forEach((z, i) => bodies.push(tube([[-23.1, 93.3, z], [-27, 103, z], [-52, 106, z - 2 - i * 3], [-88, 98, 326 + i * 5], [-120, 84, 330 + i * 4], [-130, 72, 330 + i * 4]], 2, { seg: 10 })));
    add(b, merge(bodies), M.rubber, 'sensorCables'); add(b, merge(colours), M.sign);
  }

  // ================================================================ three phase cables, motor to power electronics
  {
    const g = part('phaseCables', vec(0, 300, 330)), wires = [], boots = [];
    for (const z of [384, 404, 424]) {
      wires.push(tube([[70, 73, z], [80, 75, z], [98, 84, z], [116, 86, z], [128, 79, z], [131, 68, z]], 6.4, { seg: 20, wall: 1.6 }), tube([[70, 73, z], [80, 75, z], [98, 84, z], [116, 86, z], [128, 79, z], [131, 68, z]], 4.6, { seg: 14, wall: 4.4 }));
      boots.push(barZ(8.2, 66.8, 78, { seg: 24, hole: 6.3 }).rotateY(Math.PI / 2).translate(0, 73, z), barY(8.6, 57.8, 72, { seg: 28, hole: 6.3 }).translate(131, 0, z));
    }
    add(g, merge(wires.filter((_, i) => i % 2 === 0)), M.orange, 'phaseCables'); add(g, merge(wires.filter((_, i) => i % 2)), M.copper);
    add(g, merge(boots), M.rubber);
  }

  yield 'battery';
  // ================================================================ battery case: lower plate, tub, lid
  const base = vec(0, -150, 330), top = vec(0, 215, 330);
  const flat = (d, y0, y1, bevel) => plan(outline(d), y0, y1, bevel);
  {
    const g = part('batteryCase', base), J = CASE.joint, y0 = CASE.floor;
    const foot = [[H, R0, 14], [H, F, 26], [-H, F, 26], [-H, R0, 14]].flatMap(([x, z, r]) => { const sx = Math.sign(x), sz = z === F ? 1 : -1; return Array.from({ length: 7 }, (_, k) => { const t = ((sx * sz > 0 ? k : 6 - k) / 6) * (Math.PI / 2); return [x - sx * r * (1 - Math.cos(t)), z - sz * r * (1 - Math.sin(t))]; }); });
    add(g, plan(foot, y0, y0 + 3, 0.5), M.carbon, 'lowerPlate');
    const bosses = along(0, 58), ribs = [];
    for (const b of bosses) ribs.push(block(-6, y0 + 7, -1.4, 6, J - 5, 1.6, 0.8).rotateY(Math.atan2(b.nx, b.nz)).translate(b.x + b.nx * 0.4, 0, b.z + b.nz * 0.4));
    const lugs = [], bush = [], lug = (x, z, a) => {
      const place = (q) => q.rotateY(a).translate(x, 0, z);
      lugs.push(place(merge([barY(13, y0 + 3.2, y0 + 15, { hole: 8.4, seg: 36 }).translate(0, 0, 14), box(-12.5, y0 + 3.2, -1, 12.5, y0 + 15, 6)])));
      bush.push(place(barY(8.3, y0 + 1.8, y0 + 17, { hole: 4.2, seg: 32, chamfer: 0.8 }).translate(0, 0, 14)));
    };
    for (const k of [-1, 1]) { lug(k * H, 330, (k * Math.PI) / 2); lug(k * H, 640, (k * Math.PI) / 2); lug(k * 160, F, 0); }
    add(g, merge([wall([[0, y0 + 3.1], [0, J - 6], [-3, J - 3.5], [-3, J], [3, J], [3, y0 + 3.1]]), ...ribs, ...lugs,
      ...bosses.map((b) => barY(4.8, J - 9, J, { seg: 18 }).translate(b.x + b.nx * 0.2, 0, b.z + b.nz * 0.2))]), M.carbon, 'tub');
    add(g, flat(2.8, y0 + 3.1, y0 + 6), M.orange, 'caseFloor');
    add(g, merge(bush), M.fitting);
    // Gas leaves through burst discs in the front and side walls if a cell fails.
    const discs = [], grille = (go) => {
      const holed = (q) => { const c = new THREE.Shape(); c.absarc(0, 0, 11, 0, TAU); for (let i = 0; i < 8; i++) c.holes.push(circlePath(7.4 * Math.cos((i * TAU) / 8), 7.4 * Math.sin((i * TAU) / 8), 2.1)); return slab(c, 0.6, q, 0, 24); };
      discs.push([go(merge([barZ(14.5, 0, 3.4, { hole: 10.8, seg: 40, chamfer: 0.9 }), holed(2.4), barZ(3, 2.2, 3.4, { seg: 6, chamfer: 0.4 })])), go(barZ(10.9, -0.4, 0.7, { seg: 32, chamfer: 0.2 }))]);
    };
    for (const x of [-92, 92]) grille((q) => q.translate(x, -50, F));
    for (const [k, z] of [[1, 540], [1, 580], [-1, 540], [-1, 580]]) grille((q) => q.rotateY((k * Math.PI) / 2).translate(k * H, -50, z));
    add(g, merge(discs.map((d) => d[0])), M.steel, 'gasVents'); add(g, merge(discs.map((d) => d[1])), M.rubber);
    // Low-voltage plugs face the engine; the battery coolant's quick couplings sit low on the right side.
    const body = [], tint = [], cool = BATTERY_PORTS.map((z) => lathe([[0, 0], [15, 0], [15, 3], [11, 4], [11, 9], [12.4, 9.6], [12.4, 12], [8, 12], [8, 8], [0, 8]], 36).rotateZ(-Math.PI / 2).translate(H, -55, z));
    for (const k of [-1, 1]) {
      for (const [x, y, r] of [[122, -32, 9], [146, -32, 9], [122, -58, 7]]) { const p = plug(r, 11), go = (q) => q.rotateX(-Math.PI / 2).translate(k * x, y, R0); body.push(go(p.body)); tint.push(go(p.ring)); }
    }
    add(g, merge(body), M.rubber, 'plugs'); add(g, merge(tint), M.sign); add(g, merge(cool), M.fitting);

    const l = part('batteryCase', top), Y = CASE.top, YC = CASE.crown;
    const screws = (list, y) => merge(list.map(([x, z]) => merge([barY(3.4, y, y + 1.1, { seg: 20, chamfer: 0.2 }), barY(2.2, y + 0.9, y + 3, { seg: 6, chamfer: 0.3 })]).translate(x, 0, z)));
    // Two service covers over the electronics, each a plate with its own ring of screws.
    const covers = [[112, 208, 226, 346], [-208, -112, 226, 316]];
    add(l, merge([wall([[-3, J + 0.2], [-3, J + 3.7], [0, J + 6], [0, 46], [9, Y], [13, Y], [13, Y - 3], [10.6, Y - 3], [3, 44.6], [3, J + 0.2]]), plan(outline(10), Y - 3, Y - 0.1, 0, outline(3, 6, RAISED)),
      wall([[-6, Y - 0.4], [-6, Y + 1.6], [0, Y + 1.8], [2, YC - 5], [8, YC], [14, YC], [14, YC - 3], [9, YC - 3], [5, YC - 6.4], [3, Y - 3], [-3, Y - 3], [-3, Y - 0.4]], RAISED), plan(outline(12, 6, RAISED), YC - 3, YC - 0.1),
      ...bosses.map((b) => barY(4.8, J + 0.2, J + 9, { seg: 18 }).translate(b.x + b.nx * 0.2, 0, b.z + b.nz * 0.2)),
      // Raised ribs keep the wide lid from drumming.
      ...[-150, -75, 75, 150].map((x) => plan([[x - 5, 508], [x + 5, 508], [x + 5, 752], [x - 5, 752]], YC - 0.6, YC + 1.8, 0.9)),
      ...covers.map(([x0, x1, z0, z1]) => plan([[x0, z0 + 8], [x0 + 8, z0], [x1 - 8, z0], [x1, z0 + 8], [x1, z1 - 8], [x1 - 8, z1], [x0 + 8, z1], [x0, z1 - 8]], Y - 0.4, Y + 2.2, 0.7)),
    ]), M.orange, 'lid');
    add(l, merge([merge(bosses.map((b) => merge([barY(3.6, J + 8.8, J + 10, { seg: 20, chamfer: 0.2 }), barY(2.5, J + 9.8, J + 12.4, { seg: 6, chamfer: 0.3 })]).translate(b.x + b.nx * 0.6, 0, b.z + b.nz * 0.6))),
      screws(covers.flatMap(([x0, x1, z0, z1]) => [[x0 + 8, z0 + 8], [(x0 + x1) / 2, z0 + 6], [x1 - 8, z0 + 8], [x1 - 6, (z0 + z1) / 2], [x1 - 8, z1 - 8], [(x0 + x1) / 2, z1 - 6], [x0 + 8, z1 - 8], [x0 + 6, (z0 + z1) / 2]]), Y + 2),
      screws([[-112, 640], [112, 640], [0, 520], [0, 744], [-190, 520], [190, 520], [-190, 744], [190, 744]], YC - 0.2)]), M.bolt);
    const plates = [], marks = [];
    for (const [x, y, z, s] of [[0, YC - 0.1, 636, 74], [160, Y + 2.1, 288, 46], [-160, Y + 2.1, 274, 46]]) { const [p, m] = sign(x, y, z, s); plates.push(p); marks.push(m); }
    add(l, merge(plates), M.sign, 'signs'); add(l, merge(marks), M.rubber);
    // Socket for the garage charger in the front wall, closed by its cap.
    add(l, merge([block(-24, 0, F - 1, 24, 32, F + 4, 1.4), barZ(12, F + 3, F + 12, { seg: 40, chamfer: 1.2 }).translate(0, 16, 0), ...[[-19, 5], [19, 5], [-19, 27], [19, 27]].map(([x, y]) => barZ(2.6, F + 3.6, F + 6, { seg: 6, chamfer: 0.3 }).translate(x, y, 0))]), M.rubber, 'chargeSocket');
    // Manual disconnect: pulled out by hand before anyone opens the case.
    add(l, merge([barY(21, Y - 1, Y + 6, { seg: 48, chamfer: 1 }), barY(16, Y + 5, Y + 13, { seg: 40, chamfer: 1.4 }).translate(0, 0, 0)]).translate(-160, 0, 400), M.rubber, 'manualDisconnect');
    add(l, block(-15, Y + 12, -4, 15, Y + 20, 4, 1.6).translate(-160, 0, 400), M.sign);
    add(l, merge([barY(10, Y - 1, Y + 14, { seg: 28 }).translate(-130, 0, 334)]), M.rubber);
  }

  yield 'cells';
  // ================================================================ cells: four stacks of 54 thin pouches in series
  const [cw, ch, ct] = CELLS.size, run = CELLS.perStack * CELLS.pitch, STACK_Z = [486, 486 + run + 14], CY = -74.5;
  {
    const g = part('batteryCells', vec(0, 0, 330)), cells = [], links = [], frames = [], ends = [], bands = [], cold = [];
    for (const k of [-1, 1]) for (const z0 of STACK_Z) {
      const x = k * (cw / 2 + 6);
      for (let i = 0; i < CELLS.perStack; i++) {
        const z = z0 + (i + 0.5) * CELLS.pitch, s = i % 2 ? 1 : -1;
        cells.push(box(x - cw / 2, CY, z - ct / 2, x + cw / 2, CY + ch, z + ct / 2));
        // One wide tab per cell reaches over to its neighbour, left and right in turn: that is what "in series" looks like.
        if (i + 1 < CELLS.perStack) links.push(box(x + s * 52 - 27, CY + ch - 0.5, z - 0.4, x + s * 52 + 27, CY + ch + 5, z + 0.4), box(x + s * 52 - 27, CY + ch + 3.6, z - 0.4, x + s * 52 + 27, CY + ch + 5, z + CELLS.pitch - 0.7));
      }
      for (const s of [-1, 1]) frames.push(box(x + s * 98 - 4, CY + ch - 0.6, z0 - 5, x + s * 98 + 4, CY + ch + 8, z0 + run + 5));
      frames.push(box(x - 5, CY + ch - 0.6, z0 - 5, x + 5, CY + ch + 8, z0 + run + 5));
      for (const z of [z0 - 6, z0 + run]) {
        ends.push(block(x - cw / 2, CY - 1, z + 0.2, x + cw / 2, CY + ch, z + 5.8, 0.8));
      }
      for (const y of [-52, 6]) for (const s of [-1, 1]) bands.push(box(x + s * (cw / 2 + 0.9) - 0.6, y - 6, z0 - 6.4, x + s * (cw / 2 + 0.9) + 0.6, y + 6, z0 + run + 6.4));
      cold.push(box(x - cw / 2, CY - 7.5, z0 - 6, x + cw / 2, CY - 1.2, z0 + run + 6));
    }
    add(g, merge(cells), M.pouch, 'cells'); add(g, merge(links), M.copper, 'cellLinks'); add(g, merge(frames), M.plastic);
    add(g, merge([...ends, ...cold]), M.billet, 'coldPlates'); add(g, merge(bands), M.steel);
  }
  // ---- boards that watch every cell
  const chips = (list, x0, z0, nx, nz, dx, dz, y, w = 7, d = 7, h = 2.2) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) list.push(box(x0 + i * dx - w / 2, y, z0 + j * dz - d / 2, x0 + i * dx + w / 2, y + h, z0 + j * dz + d / 2)); };
  {
    const g = part('batteryBoards', vec(0, 62, 330)), boards = [], black = [], pale = [], y = CY + ch + 8.2;
    for (const k of [-1, 1]) for (const z0 of STACK_Z) {
      const x = k * (cw / 2 + 6);
      boards.push(box(x - 101, y, z0 - 4, x + 101, y + 1.6, z0 + run + 4));
      chips(black, x - 80, z0 + 18, 6, 4, 32, 33, y + 1.6, 11, 11, 2.6); chips(black, x - 64, z0 + 30, 5, 7, 32, 14, y + 1.6, 5, 3, 1.4);
      for (const s of [-1, 1]) for (let j = 0; j < 4; j++) pale.push(box(x + s * 95 - 4, y + 1.6, z0 + 6 + j * 33, x + s * 95 + 4, y + 7, z0 + 30 + j * 33));
    }
    add(g, merge(boards), M.board, 'cellBoards'); add(g, merge(black), M.rubber); add(g, merge(pale), M.plastic);
    add(g, merge([-6, 6].map((x) => tube([[x * 0.4, y + 9, STACK_Z[0]], [x * 0.5, y + 10, 610], [x * 0.4, y + 9, STACK_Z[1] + run]], 1.8, { seg: 8 }))), M.rubber);
  }

  // ================================================================ right arm: the motor's power electronics
  {
    const g = part('powerElectronics', vec(0, 30, 330)), black = [], copper = [], green = [], pale = [], alu = [];
    alu.push(block(104, -81, 224, 216, -70, 452, 1));
    for (let i = 0; i < 3; i++) {
      const z = 246 + i * 68;
      pale.push(block(107, -70, z, 156, -48, z + 58, 1.2));
      // Module output: a bar up to that phase's cable.
      copper.push(bar([[131, -48, z + 29], [131, 14, z + 29]], [9, 1, 1.4]), bar([[131, 14, z + 29], [131, 14, 384 + i * 20]], [5, 1.4, 2]), bar([[131, 14, 384 + i * 20], [131, 58, 384 + i * 20]], [5, 1, 1.6]));
      for (const x of [112, 120]) copper.push(box(x - 3, -48.5, z + 8, x + 3, -40, z + 22), box(x - 3, -48.5, z + 36, x + 3, -40, z + 50));
      copper.push(box(144, -48.5, z + 8, 162, -45, z + 50));
    }
    // DC-link capacitor beside the modules, under its layered bars.
    black.push(block(164, -69.5, 232, 215, 4, 444, 3));
    copper.push(box(158, 4.2, 236, 212, 6.2, 440), box(158, -45.4, 250, 161, 6, 426));
    green.push(box(140, 24, 228, 215, 25.6, 372), box(140, 40, 232, 212, 41.6, 340));
    chips(black, 152, 242, 4, 8, 16, 17, 25.6, 9, 9, 3); chips(black, 150, 246, 4, 5, 17, 20, 41.6, 12, 12, 2.4);
    for (let i = 0; i < 5; i++) black.push(barY(6.5, 25.6, 33, { hole: 3, seg: 24 }).translate(206, 0, 244 + i * 26));
    for (const [x, z] of [[143, 231], [212, 231], [143, 369], [212, 369]]) pale.push(barY(2.4, 6.4, 24, { seg: 12 }).translate(x, 0, z));
    for (const [x, z] of [[144, 236], [208, 236], [144, 336], [208, 336]]) pale.push(barY(2.2, 25.6, 40, { seg: 12 }).translate(x, 0, z));
    add(g, merge(alu), M.billet); add(g, merge(black), M.rubber, 'dcLink'); add(g, merge(pale), M.plastic, 'powerModules');
    add(g, merge(copper), M.copper, 'phaseBars'); add(g, merge(green), M.board, 'driverBoards');
  }

  // ================================================================ left arm: fuse, contactors, sensors, and the bars between battery and electronics
  {
    const g = part('hvSafety', vec(0, 30, 330)), black = [], copper = [], insulated = [], pale = [];
    for (const x of [-132, -188]) {
      black.push(barY(23, -78, -8, { seg: 48, chamfer: 2 }).translate(x, 0, 392), barY(17, -8.4, -2, { seg: 40 }).translate(x, 0, 392));
      for (const s of [-1, 1]) copper.push(barY(4.4, -2.4, 6, { seg: 6 }).translate(x, 0, 392 + s * 10));
    }
    pale.push(barZ(13, 0, 48, { seg: 40 }).rotateY(Math.PI / 2).translate(-212, 4, 444));
    copper.push(barZ(13.8, -5, 4, { seg: 40 }).rotateY(Math.PI / 2).translate(-212, 4, 444), barZ(13.8, 44, 53, { seg: 40 }).rotateY(Math.PI / 2).translate(-212, 4, 444));
    // Plus: battery, fuse, contactor. Minus: battery, contactor. Then both past their sensor to the other arm.
    insulated.push(bar([[-162, 18.6, 444], [-162, 18.6, 473], [-108, 18.6, 473]], [5, 1.4, 5]), bar([[-214, 18.6, 444], [-214, 18.6, 402], [-188, 18.6, 402]], [5, 1.4, 5]),
      bar([[-20, 32.6, 473], [-110, 32.6, 473], [-110, 32.6, 402], [-132, 32.6, 402]], [5, 1.4, 5]),
      bar([[-188, 7, 382], [-188, 7, 350], [-148, 7, 350], [-148, 39, 350], [-148, 39, 469], [176, 39, 469], [176, 39, 432]], [5, 1.4, 2.4]),
      bar([[-132, 7, 382], [-122, 7, 382], [-122, 44, 382], [-122, 44, 469], [198, 44, 469], [198, 44, 432]], [5, 1.4, 2.4]));
    copper.push(barY(4, 6, 37.8, { seg: 16 }).translate(176, 0, 432), barY(4, 6, 42.8, { seg: 16 }).translate(198, 0, 432), barY(4, 6, 17.4, { seg: 16 }).translate(-188, 0, 402), barY(4, 6, 31.4, { seg: 16 }).translate(-132, 0, 402));
    for (const [x, y] of [[-148, 39], [-122, 44]]) {
      const s = poly([[x - 10, y - 11], [x + 10, y - 11], [x + 10, y + 5], [x - 10, y + 5]]); s.holes.push(new THREE.Path([[x - 5.6, y - 2], [x - 5.6, y + 2], [x + 5.6, y + 2], [x + 5.6, y - 2]].map(([a, b]) => new THREE.Vector2(a, b))));
      black.push(slab(s, y > 42 ? 412 : 372, y > 42 ? 428 : 388, 0.8));
    }
    add(g, merge(black), M.dlc, 'contactors'); add(g, merge(copper), M.copper); add(g, merge(insulated), M.orange, 'hvBars'); add(g, merge(pale), M.ceramic, 'mainFuse');
  }
  // ---- DC-DC converter with its coils, and the low-voltage distribution board above it
  {
    const g = part('dcdc', vec(0, 30, 330)), fins = [], copper = [], black = [];
    fins.push(block(-215, -81, 222, -105, -40, 334, 1.2));
    for (let i = 0; i < 12; i++) fins.push(box(-213 + i * 9.4, -40.5, 226, -211 + i * 9.4, -33, 262));
    for (const x of [-190, -156, -124]) {
      copper.push(...Array.from({ length: 9 }, (_, i) => new THREE.TorusGeometry(10.4, 1.35, 8, 24).rotateY(Math.PI / 2).translate(x - 10 + i * 2.5, -24, 300)));
      black.push(block(x - 14, -40.4, 284, x + 14, -36, 316, 0.6), barZ(8.6, -13.5, 13.5, { seg: 24 }).rotateY(Math.PI / 2).translate(x, -24, 300), box(x - 14, -40, 292, x - 11.4, -14, 308), box(x + 11.4, -40, 292, x + 14, -14, 308));
    }
    chips(black, -206, 232, 7, 4, 15, 26, 13.7, 9, 14, 6);
    add(g, merge(fins), M.billet, 'dcdc'); add(g, merge(copper), M.copper, 'coils'); add(g, box(-215, 12, 222, -106, 13.7, 330), M.board, 'lowVoltage'); add(g, merge(black), M.rubber);
  }

  return (deg) => {
    sunShaft.rotation.z = -MOTOR_RATIO * deg * RAD;
    for (const [at, p] of spins) at.rotation.z = (p.phase - (p.turn - 1) * deg) * RAD; // seen from the carrier, which already turns
  };
}
