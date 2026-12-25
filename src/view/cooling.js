// Everything that carries heat away: the coolers beside the engine, the oil tank, the coolant tank and all their pipes.
// Limits follow FIA Section C (C5.22, C7); shapes, sizes and routes are representative.
import * as THREE from 'three';
import { RAD } from '../core/spec.js';
import { toEngine } from '../core/v6.js';
import { COOLERS, CORE, OIL_TANK, TANK_SHAPE, bow, cooler, narrowing, onCooler } from '../core/cooling.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, barZ, slab, poly, circlePath, hex, merge, outward, pipe, tube, aim, vessel } from './shapes.js';
import { vec } from './rig.js';
import { OIL_OUT } from './pumps.js';
import { BATTERY_PORTS, MOTOR_PORTS } from './ers.js';

/** Where the hot charge pipes end behind the engine, right side, and their radius. */
export const HOT = { end: [186, 288, -248], r: 22 };

const cyl = (r, y0, y1, seg = 28) => new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
const box = (x0, y0, z0, x1, y1, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** Extrude an outline drawn in the plan (x, z) along Y. */
const upright = (shape, y0, y1, bevel = 0, seg = 16) => slab(shape, y0, y1, bevel, seg).rotateX(-Math.PI / 2);

// ================================================================ pipes
/** One line through the given points: a hard pipe with rubber joints and clamps at its ends, or a hose with fittings. */
function line(points, r, to, { hose = false, joints = [true, true], wall = 1.6, seg = 32, cuffs = [true, true] } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => vec(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 400;
  const L = curve.getLength(), t = curve.getTangentAt(0), q = [t.x, t.y, t.z].map(Math.abs), side = [0, 1, 2].map((i) => (i === q.indexOf(Math.min(...q)) ? 1 : 0));
  const piece = (a, b, rad, w, step = 9) => {
    const n = Math.max(2, Math.round((b - a) / step));
    return pipe(Array.from({ length: n + 1 }, (_, i) => curve.getPointAt(Math.min(1, (a + ((b - a) * i) / n) / L))), { r: rad, wall: w, side, seg });
  };
  if (hose) {
    to.hose.push(piece(0, L, r, Math.min(2, r / 3), 7));
    [[0, 1], [L, -1]].forEach(([s, d], i) => {
      if (!cuffs[i]) return;
      const at = curve.getPointAt(s / L).toArray(), dir = curve.getTangentAt(s / L).multiplyScalar(d).toArray();
      to.ends.push(aim(lathe([[r - 1.4, 0], [r + 2.6, 0], [r + 2.6, 9], [r + 1.4, 10], [r + 1.4, 19], [r + 0.2, 20], [r - 1.4, 20], [r - 1.4, 0]], 6), at, dir));
    });
    return;
  }
  to.hard.push(piece(joints[0] ? 26 : 0, L - (joints[1] ? 26 : 0), r, wall));
  joints.forEach((on, i) => {
    if (!on) return;
    const at = (a, b) => (i ? [L - b, L - a] : [a, b]);
    to.soft.push(piece(...at(0, 44), r + 3, 2.8));
    for (const a of [6, 33]) to.clips.push(piece(...at(a, a + 6), r + 4.4, 1.3, 3));
  });
}
const buckets = () => ({ hard: [], soft: [], clips: [], hose: [], ends: [] });
const lay = (add, g, b, metal, name, skin = M.rubber) => {
  if (b.hard.length) add(g, merge(b.hard), metal, name);
  if (b.soft.length) add(g, merge(b.soft), M.rubber, `${name}Joints`);
  if (b.clips.length) add(g, merge(b.clips), M.steel);
  if (b.hose.length) add(g, merge(b.hose), skin, `${name}Hoses`);
  if (b.ends.length) add(g, merge(b.ends), M.fitting);
};

// ================================================================ a cooler
/**
 * Drawn for the right side in its own frame: x outboard, y along the row, z against the air, from the engine's side
 * down into the duct. ports: [s, face, radius], where face 1 looks into the duct and -1 at the engine.
 */
function coolerPieces({ length: L, thick: T, pitch, tube: h, tubes, tank }, ports) {
  const W = CORE.half, t = T / 2, start = (L - (tubes - 1) * pitch) / 2, ys = Array.from({ length: tubes }, (_, i) => start + i * pitch);
  // Tubes with rounded noses stand a little proud of the fins between them.
  const nose = poly([[t, -h * 0.2], [t, h * 0.2], [t - h * 0.4, h / 2], [-t + h * 0.4, h / 2], [-t, h * 0.2], [-t, -h * 0.2], [-t + h * 0.4, -h / 2], [t - h * 0.4, -h / 2]]);
  const flat = slab(nose, -W, W).rotateY(Math.PI / 2);
  const fins = [[3, ys[0] - h / 2], ...ys.slice(1).map((y, i) => [ys[i] + h / 2, y - h / 2]), [ys.at(-1) + h / 2, L - 3]].map(([a, b]) => box(-W, a, -t + 1.6, W, b, t - 1.6));
  // Tanks: a D in plan, closed at both ends, with ribs, a rim against the core and a weld along it.
  const dee = (x, w, d, o) => { // x: side of the core it sits on, w: depth, d: shrink
    const b = t + 1 - d, r = Math.min(w * 0.55, b * 0.7), X = (v) => x * (W + v);
    const pts = [[o, -b], ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [w - d - r + r * Math.sin(a), -b + r - r * Math.cos(a)]; }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [w - d - r + r * Math.cos(a), b - r + r * Math.sin(a)]; }), [o, b]];
    const l = pts.map(([u, v]) => new THREE.Vector2(X(u), v));
    return x > 0 ? l : l.reverse();
  };
  const tanks = [], welds = [], bush = [];
  for (const [x, w] of [[-1, tank], [1, CORE.outer]]) {
    const hollow = new THREE.Shape(dee(x, w, 0, 0));
    hollow.holes.push(new THREE.Path(dee(x, w, 2.2, 2.2).reverse()));
    tanks.push(upright(hollow, 2, L - 2), ...[0.2, L - 2.4].map((y) => upright(new THREE.Shape(dee(x, w, 0.4, 0)), y, y + 2.2, 0.5)));
    // Ribs keep the flat sides from bulging under pressure.
    const n = Math.max(2, Math.round(L / 46));
    for (let i = 0; i < n; i++) {
      const y = ((i + 0.5) * L) / n;
      if (x < 0 && ports.some(([s, , r]) => Math.abs(s - y) < r + 9)) continue;
      tanks.push(upright(new THREE.Shape([...dee(x, w, -2.4, 3), ...dee(x, w, 0.6, 3).reverse()]), y - 2.6, y + 2.6, 0.5));
    }
    for (const q of [-1, 1]) welds.push(aim(cyl(2, 1, L - 1, 10), [x * (W + 0.6), 0, q * (t + 0.6)], [0, 1, 0]));
    // Rubber-bushed lugs carry the cooler.
    if (x > 0) for (const y of [L * 0.22, L * 0.78]) {
      const lug = poly([[-13, 0], [13, 0], [7, 15], [-7, 15]]);
      tanks.push(slab(lug, -3, 3, 0.6).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2).translate(W + w - 1.5, y, 0));
      bush.push(aim(cyl(4.6, -4.4, 4.4, 24), [W + w + 6.5, y, 0], [0, 1, 0]));
    }
  }
  const stubs = ports.map(([s, face, r]) => aim(lathe([[r - 2, -7], [r + 0.4, -7], [r + 3, 0], [r + 0.4, 3], [r + 0.4, 9], [r + 1.4, 10.4], [r + 0.4, 12], [r - 2, 12], [r - 2, -7]], 44), [-W - tank / 2, s, face * (t + 1)], [0, 0, face]));
  // The end of the carbon air duct, and the red seal between the two.
  const rim = [], seal = [], z0 = t + 5, z1 = t + 34;
  for (const x of [-1, 1]) { rim.push(box(x * (W - 1) - 1.2, 2, z0, x * (W - 1) + 1.2, L - 2, z1)); seal.push(box(x * (W - 1) - 4, 2, t, x * (W - 1) + 4, L - 2, z0 + 1)); }
  return { tubes: merge([...ys.map((y) => flat.clone().translate(0, y, 0)), box(-W, 0, -t, W, 3.1, t), box(-W, L - 3.1, -t, W, L, t)]), fins: merge(fins), tanks: merge([...tanks.map(outward), ...stubs]), welds: merge(welds), bush: merge(bush), rim: merge(rim), seal: merge(seal) };
}

const PORTS = {
  charge: [[72, -1, 22], [250, -1, 22]],
  water: [[58, 1, 14], [184, 1, 14]],
  ers: [[34, 1, 8], [92, 1, 8]],
};
const PART = { charge: 'chargeCoolers', water: 'radiators', ers: 'ersCoolers' };
const AWAY = { charge: (k) => vec(k * 560, -60, 40), water: (k) => vec(k * 560, 110, 190), ers: (k) => vec(k * 560, 260, 330) };

export function buildCooling({ part, add, root }) {
  for (const c of COOLERS) for (const k of [-1, 1]) {
    const at = new THREE.Group();
    root.add(at);
    at.position.set(k * CORE.centre, ...c.from);
    at.rotation.x = (90 - c.angle) * RAD;
    const g = part(PART[c.id], AWAY[c.id](k), at), p = coolerPieces(c, PORTS[c.id]), on = (q) => (k > 0 ? q : outward(q.scale(-1, 1, 1)));
    add(g, p.fins, M.fins, `${c.id}Fins`); add(g, p.tubes, M.cover, `${c.id}Tubes`);
    add(g, on(p.tanks), M.frame, `${c.id}Tanks`); add(g, on(p.welds), M.steel); add(g, on(p.bush), M.rubber);
    add(g, p.rim, M.carbon, 'ductRim'); add(g, p.seal, M.seal, 'ductSeal');
  }

  for (const k of [-1, 1]) {
    const side = ([x, y, z]) => [k * x, y, z], bank = k > 0 ? 'right' : 'left';
    /** Points in front of a port, from far to near; the last one lies on the stub. */
    const into = (id, i, far) => { const [s, face, ] = PORTS[id][i], c = cooler(id), x = -CORE.half - c.tank / 2, n = (d) => onCooler(id, 1, [x, s, -face * (c.thick / 2 + d)]); return [...far.map((d) => n(d)), n(4)]; };
    const by = (id, s, n) => onCooler(id, 1, [-CORE.half - 24, s, n]);

    // ---------------------------------------------------------------- charge air: hot in at the top, cold out at the bottom
    {
      const g = part('chargeCoolers', AWAY.charge(k)), b = buckets(), cold = buckets(), [x, y, z] = HOT.end;
      line([[x + 6, y - 7, z - 0.6], [208, 266, -250], [228, 234, -252], [258, 203, -244], [314, 183, -205], [345, 178, -120], [354, 180, 0], [386, 200, 74], ...into('charge', 1, [66])].map(side), HOT.r - 1, b, { joints: [false, true] });
      line([[216, 176, -197], [234, 169, -197], [264, 152, -193], [302, 131, -156], [332, 107, -80], [346, 98, 0], [374, 108, 34], ...into('charge', 0, [56])].map(side), 21, cold, { joints: [false, true] });
      lay(add, g, b, M.cover, 'hotAir'); lay(add, g, cold, M.carbon, 'coldAir');
    }

    // ---------------------------------------------------------------- engine water: head, radiator, oil cooler, pump
    {
      const g = part('radiators', AWAY.water(k)), b = buckets(), [x, y] = toEngine(bank, [26, 199]), X = Math.abs(x);
      line([[X + 60, y - 6, -185], [X + 80, y - 7, -182.6], [272, 102, -177], [300, 80, -142], [306, 60, -80], [306, 46, 0], [318, 40, 80], [340, 37, 150], [354, 33, 202], by('charge', 170, -66), by('charge', 255, -78), [400, 152, 376], ...into('water', 0, [44])].map(side), 15, b, { joints: [false, true] });
      line([...into('water', 1, [44]).reverse(), [400, 196, 452], [400, 122, 388], [399, 62, 332], [394, 12, 276], [374, -11, 226], [345, -16, 196], [330, -17, 176]].map(side), 15, b);
      line([[330, -17, 56], [322, -24, 32], [298, -42, 24], [268, -60, 48], [246, -69, 74], [226, -63.3, 77.8]].map(side), 13.4, b, { joints: [true, false] });
      lay(add, g, b, M.frame, 'water');
    }

    // ---------------------------------------------------------------- oil: a stack of plates cooled by the engine's water
    {
      const g = part('oilCoolers', vec(k * 400, -190, 90)), plates = [], [ox, oy, oz] = OIL_OUT, b = buckets();
      const plan = (o) => { const s = new THREE.Shape(), [x0, x1, z0, z1, r] = [292 - o, 368 + o, 62 - o, 170 + o, 12 + o]; s.moveTo(x0 + r, -z0); [[x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0], [x0, z0, x1, z0]]; s.absarc(x1 - r, -z0 - r, r, Math.PI / 2, 0, true); s.absarc(x1 - r, -z1 + r, r, 0, -Math.PI / 2, true); s.absarc(x0 + r, -z1 + r, r, -Math.PI / 2, -Math.PI, true); s.absarc(x0 + r, -z0 - r, r, Math.PI, Math.PI / 2, true); return s; };
      for (let i = 0; i < 13; i++) plates.push(upright(plan(i % 2 ? -2.4 : 0), -45 + i * 4.2, -45 + i * 4.2 + 3.4, 0.6, 8), upright(plan(-4.5), -45 + i * 4.2 + 3, -45 + i * 4.2 + 4.6, 0, 6));
      plates.push(upright(plan(1.5), -49, -44.6, 0.8, 8), upright(plan(1.5), 9.4, 13.6, 0.8, 8));
      const caps = [[330, -17, 170, 1], [330, -17, 62, -1]].map(([x, y, z, d]) => aim(lathe([[13, -8], [22, -8], [20, 0], [16.4, 4], [16.4, 13], [13, 13], [13, -8]], 44), [x, y, z], [0, 0, d]));
      const lugs = [OIL_OUT, [ox, oy, 148]].map(([x, y, z]) => aim(lathe([[0, -12], [13, -12], [11, 0], [9.6, 1], [9.6, 5], [0, 5]], 36), [x + 2, y, z], [-1, 0, 0]));
      add(g, merge([...plates, ...caps, ...lugs].map((q) => outward(k > 0 ? q : q.scale(-1, 1, 1)))), M.cover, 'oilCooler');
      line([[ox - 4, oy, 148], [266, -16, 152], [256, 2, 178], [257, 40, 206], [252, 78, 220], [226, 102, 234], [174, 122, 240], [128, 180, 244], [110, 270, 244], [108, 326, 246], [99, 352, 268], [84, 354, 288]].map(side), 7.6, b, { hose: true });
      lay(add, g, b, M.steel, 'oil', M.hose);
    }
  }

  // ================================================================ oil tank: a rounded aluminium can with baffles inside
  {
    const g = part('oilTank', vec(0, 330, 260)), { half: [a, c], bottom, top, z: Z, wall } = OIL_TANK, mid = (bottom + top) / 2, H = (top - bottom) / 2, { ends, sides } = TANK_SHAPE;
    const loop = (o, k = 1, n = 72) => Array.from({ length: n }, (_, j) => { const t = (j / n) * TAU; return [(a + o) * k * bow(Math.cos(t), sides), -(Z + (c + o) * k * bow(Math.sin(t), sides))]; }).reverse();
    const shape = (o, k, hole) => { const s = poly(loop(o, k)); if (hole != null) s.holes.push(new THREE.Path(loop(hole, k).reverse().map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
    const width = (y) => narrowing((y - mid) / H, ends);
    add(g, vessel((d) => (i, j) => { const t = (i - 0.5) * Math.PI, k = Math.abs(Math.cos(t)) ** ends, q = j * TAU; return [(a - d) * k * bow(Math.cos(q), sides), mid + (H - d) * bow(Math.sin(t), ends), Z + (c - d) * k * bow(Math.sin(q), sides)]; }, wall, 40, 80), M.cover, 'oilTank');
    const welds = [bottom + 34, top - 40].map((y) => upright(shape(1.3, width(y), -1), y - 1.8, y + 1.8, 0.8));
    const straps = [196, 318].map((y) => upright(shape(2.6, width(y), 0.2), y - 7, y + 7, 0.6));
    // Plates with holes stop the oil from surging away from its outlet in a corner; the can at the top spins the air out of it.
    const baffles = [178, 240, 302].map((y) => { const s = shape(-2.6, width(y)); for (const [x, q] of [[-44, 0], [0, -22], [0, 22], [44, 0]]) s.holes.push(circlePath(x, -Z + q, 9)); return upright(s, y - 1, y + 1); });
    baffles.push(lathe([[34, 322], [36, 322], [36, top - 8], [34, top - 8], [34, 322]], 48).translate(0, 0, Z));
    add(g, merge(baffles), M.billet, 'baffles');
    add(g, merge(welds), M.steel, 'tankWelds'); add(g, merge(straps), M.titanium, 'straps');
    const on = (q, x, z) => q.translate(x, 0, Z + z), plug = lathe([[0, 0], [8, 0], [8, 6], [6.6, 7], [6.6, 14], [4.6, 20], [0, 20]], 28);
    const neck = [on(lathe([[21, top - 3], [25, top - 3], [25, top + 8], [21, top + 8], [21, top - 3]], 48), -26, 0), on(cyl(9, top - 3, top + 6, 6), 34, -14), on(cyl(8, top - 3, top + 7, 28), 40, 20),
      ...[-1, 1].map((k) => aim(lathe([[0, -10], [13, -10], [11, 0], [0, 0]], 32), [k * 82, 354, Z + 26], [k * 0.05, 0, 1]))];
    add(g, merge(neck), M.frame);
    const grip = Array.from({ length: 60 }, (_, i) => { const t = (i / 60) * TAU, r = i % 4 < 2 ? 28 : 26; return [r * Math.cos(t), r * Math.sin(t)]; });
    add(g, on(upright(poly(grip), top + 8, top + 20, 1.2), -26, 0), M.fitting, 'oilCap');
    add(g, merge([on(plug.clone().translate(0, top + 5, 0), 34, -14)]), M.rubber, 'levelSensor');
    // At its foot the tank plugs straight into the front of the engine.
    add(g, merge([barZ(15, 190, 197, { hole: 9, chamfer: 0.8, seg: 40 }), barZ(12.4, 196, 212, { hole: 9, chamfer: 0.5, seg: 40 }), barZ(16, 201, 206, { hole: 9, chamfer: 1, seg: 6 })]).translate(42, 146, 0), M.fitting, 'tankOutlet');
    const b = buckets();
    line([[40, top + 6, Z + 20], [40, top + 30, Z + 20], [54, top + 40, Z + 6], [70, top + 22, Z - 30], [78, 380, 214], [84, 330, 204]], 4.6, b, { hose: true, seg: 20 });
    lay(add, g, b, M.steel, 'breather');
  }

  // ================================================================ coolant tank: the highest point of the engine's water
  {
    const g = part('coolantTank', vec(260, 330, 260)), [X, Y, Z] = [152, 346, 266], b = buckets(), at = (q) => q.translate(X, 0, Z);
    add(g, at(lathe([[0, 290], [20, 290], [28, 294], [32, 303], [32, 385], [28, 396], [15, 401], [15, 408], [12, 408], [12, 399], [26, 393], [30, 384], [30, 304], [26, 296], [20, 292.2], [0, 292.2]], 72)), M.cover, 'coolantTank');
    add(g, at(merge([318, 372].flatMap((y) => [box(-66, y - 5, -9, -31, y + 5, 9), lathe([[31.4, y - 5], [33.4, y - 5], [33.4, y + 5], [31.4, y + 5], [31.4, y - 5]], 64)]))), M.titanium, 'tankArms');
    add(g, at(merge([cyl(17, 405, 416, 12), cyl(9, 415, 422, 6)])), M.fitting, 'coolantCap');
    // Relief valve with the pressure sensor right beside it, as the rules ask.
    const go = (deg, y, q) => at(aim(q, [30.5 * Math.cos(deg * RAD), y, 30.5 * Math.sin(deg * RAD)], [Math.cos(deg * RAD), 0, Math.sin(deg * RAD)]));
    add(g, merge([go(70, 380, merge([cyl(7, 0, 5, 6), lathe([[0, 4], [6, 4], [6, 16], [4.4, 18], [4.4, 21], [0, 21]], 28)]))]), M.bearing, 'reliefValve');
    add(g, merge([go(28, 380, merge([cyl(6.4, 0, 6, 6), cyl(5, 5, 14)]))]), M.steel, 'pressureSensor');
    add(g, go(28, 380, lathe([[0, 13], [5.6, 13], [5.6, 22], [3.4, 27], [0, 27]], 24)), M.rubber);
    // Thin lines let trapped air rise out of both radiators; a thicker one tops the circuit up in front of the right pump.
    const vent = (k) => onCooler('water', k, [-CORE.half - 17, 222, cooler('water').thick / 2 + 1]);
    line([vent(1), [vent(1)[0], vent(1)[1] + 26, vent(1)[2] - 20], [330, 414, 396], [230, 420, 320], [186, 412, 284], [176, 396, 272]], 4, b, { hose: true, seg: 18 });
    line([vent(-1), [vent(-1)[0], vent(-1)[1] + 26, vent(-1)[2] - 20], [-330, 406, 412], [-200, 412, 352], [-40, 418, 340], [84, 418, 326], [138, 408, 300], [146, 398, 290]], 4, b, { hose: true, seg: 18 });
    line([[X, 292, Z], [X, 262, Z], [166, 214, 262], [200, 140, 258], [246, 84, 252], [274, 44, 240], [310, 10, 220], [338, -6, 206]], 6.4, b, { hose: true, seg: 22, cuffs: [true, false] });
    lay(add, g, b, M.steel, 'coolantTank');
  }

  // ================================================================ electric side: battery on the right, motor on the left, a pump each
  for (const k of [-1, 1]) {
    const g = part('ersCoolers', AWAY.ers(k)), b = buckets(), side = ([x, y, z]) => [k * x, y, z], P = [286, 500];
    const port = (i, far) => { const [s] = PORTS.ers[i], c = cooler('ers'), n = (d) => onCooler('ers', 1, [-CORE.half - c.tank / 2, s, -(c.thick / 2 + d)]); return [n(8), ...far.map(n)]; };
    const cold = [...port(1, [40]), [403, 262, 604], [394, 172, 588], [350, 122, 545], [303, 116, 510], [286, 100, 500], [286, 84, 500]], out = [[286, 34, 470], [286, 34, 446]];
    line(cold.map(side), 8, b, { hose: true, seg: 24 });
    const a = 128 * RAD, m = (r) => [-r * Math.cos(a), r * Math.sin(a)];
    if (k > 0) {
      const [hot, back] = BATTERY_PORTS;
      line([[235, -55, hot], [262, -54, hot + 1], [306, -38, 256], [350, 0, 326], [384, 80, 430], [402, 190, 510], [403, 280, 544], ...port(0, [40]).reverse()], 8, b, { hose: true, seg: 24 });
      line([...out, [283, 4, 390], [272, -42, 326], [257, -54, back + 3], [235, -55, back]], 8, b, { hose: true, seg: 24 });
    } else {
      const [hot, back] = MOTOR_PORTS;
      line([[...m(92), hot], [...m(108), hot], [104, 101, hot + 1], [180, 96, hot + 8], [256, 82, 312], [326, 78, 368], [386, 120, 462], [403, 220, 520], [403, 290, 546], ...port(0, [40]).reverse()].map(side), 8, b, { hose: true, seg: 24 });
      line([...out, [274, 64, 434], [236, 88, 426], [180, 97, back + 5], [104, 101, back + 1], [...m(108), back], [...m(92), back]].map(side), 8, b, { hose: true, seg: 24 });
    }
    lay(add, g, b, M.steel, 'ers');
    // Small electric pump: motor below, wheel housing with the inlet on top.
    const on = (q) => q.translate(k * P[0], 0, P[1]);
    add(g, on(merge([lathe([[0, 22], [27, 22], [30, 25], [30, 44], [27, 48], [13, 52], [9.4, 60], [9.4, 84], [7, 84], [7, 52], [0, 50]], 56), aim(cyl(9.4, 12, 32, 32), [0, 34, 0], [0, 0, -1])])), M.cast, 'ersPumps');
    add(g, on(merge([lathe([[0, -36], [19, -36], [22, -33], [22, 20], [27, 20], [27, 22.4], [0, 22.4]], 48), ...Array.from({ length: 10 }, (_, i) => box(21, -28, -1, 25, 14, 1).rotateY((i / 10) * TAU))])), M.cover, 'ersPumpMotor');
    // A clamp holds it to the side of the battery case.
    add(g, on(merge([lathe([[21.4, -14], [25.6, -14], [25.6, -2], [21.4, -2], [21.4, -14]], 48), box(-k * 57, -46, -15, -k * 53.5, -2, 15), box(-k * 54, -11, -12, -k * 24, -5, 12)].map(outward))), M.titanium, 'pumpClamp');
    add(g, on(merge([cyl(8, -46, -35, 24), ...Array.from({ length: 6 }, (_, i) => hex(2.3, 48, 50.4).translate(26 * Math.cos(i * 60 * RAD), -1.4, 26 * Math.sin(i * 60 * RAD)))])), M.rubber);
  }
}
