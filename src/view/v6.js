// The whole V6 with turbo and exhaust, assembled from closed solids so it can be cut anywhere.
import * as THREE from 'three';
import { SPEC, RAD, crankRadius, roofHeight, sideOf } from '../core/spec.js';
import { pinHeight, rodAngle, valveLift } from '../core/kinematics.js';
import { TRAIN, camAngle, followerPose } from '../core/cam.js';
import { V6, CYLINDERS, GEARS, GEAR_MODULE, TURBO, MOUNTS, cycleAngle, toEngine } from '../core/v6.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, alongZ, barZ, slab, poly, circlePath, hex, grid, merge, smooth, outward, facing, shell, sweep, route, pipe, tube, blade, vessel, contour } from './shapes.js';
import { createRig, vec } from './rig.js';
import { createFlames } from './flame.js';
import * as P from './pieces.js';
import { buildPumps, DRIVE_SLOT, WATER_INLET } from './pumps.js';
import { buildFuelPump, buildPlumbing, PUMP_LEAN, wastegate } from './plumbing.js';
import { ersSteps } from './ers.js';
import { buildCooling, HOT } from './cooling.js';
import { FUEL_PUMP } from '../core/pumps.js';

const ROWS = [1, 0, -1].map((k) => k * V6.boreSpacing);
const W = 57; // half width of block and head
const LEN = 152; // half length of a bank
const DECK = SPEC.deckHeight, HEAD_TOP = 231;
const IN_EXIT = { y: 212, r: 15.5 }, EX_EXIT = { y: 200, r: 14 };
const GEAR_Z = [166, 173];
const C45 = Math.SQRT1_2;
const FLIP_Z = new THREE.Matrix4().makeRotationX(-Math.PI / 2); // shape XY to plan view XZ

/** Holes in a plan-view shape: shape y is engine -z. */
const planHoles = (shape, r) => { for (const z of ROWS) shape.holes.push(circlePath(0, -z, r)); return shape; };
const rect = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const ccw = (p) => (THREE.ShapeUtils.area(p.map(([x, y]) => ({ x, y }))) < 0 ? p.slice().reverse() : p);
const loopPath = (pts) => new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y)));

const camCentre = (kind) => {
  const v = SPEC[kind], k = sideOf(kind), t = v.tilt * RAD, h = TRAIN.cam[1];
  return [v.x + k * h * Math.sin(t), roofHeight(v.x) + h * Math.cos(t)];
};
const BEARINGS = [-145, -50.5, 50.5, 145];
const VALLEY = 321; // top of the cam cover between the two camshafts
/** Cam-cover outline `d` mm outside its skin, from the exhaust-side foot over both camshafts to the intake side. */
export const hood = (d) => {
  const r = 31.8 + d, half = (kind) => {
    const k = sideOf(kind), [cx, cy] = camCentre(kind), foot = [80 + d - k * cx, 266 - cy]; // mirrored so the wall is at +x
    const a = Math.atan2(foot[1], foot[0]) + Math.acos(r / Math.hypot(...foot)), b = Math.PI - Math.asin((VALLEY + d - cy) / r);
    const arc = Array.from({ length: 21 }, (_, i) => { const q = a + ((b - a) * i) / 20; return [k * (k * cx + r * Math.cos(q)), cy + r * Math.sin(q)]; });
    return [[k * (80 + d), 236], [k * (80 + d), 266], ...arc];
  };
  return [...half('exhaust'), ...half('intake').reverse()];
};
const HEAD_PIPE = [98, 157]; // where a bank's three exhaust pipes become one, in the bank's cross-section
/** Hand-fitted foil: slightly lumpy, with one folded seam along the pipe. */
const foilSkin = (n) => (p, u, turn) => {
  const wave = Math.sin(p.x * 0.11 + n) + Math.sin(p.y * 0.13 + 2 * n + p.z * 0.05) + Math.sin(p.z * 0.17 + turn * 12.6);
  return 0.22 * wave + (Math.abs(turn - 0.34) < 0.012 ? 1.3 : 0);
};

/** One bank's head: one closed skin whose chambers and ports are real cavities. */
function headGeometry() {
  const skins = [], v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const NC = 96, NV = 40, NU = 30, B = SPEC.bore / 2;
  const plane = (shape, map, dir) => {
    const g = new THREE.ShapeGeometry(shape), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...map(p.getX(i), p.getY(i)));
    skins.push(facing(g, () => dir));
  };
  const ring = Array.from({ length: NC }, (_, i) => [B * Math.cos((i / NC) * TAU), B * Math.sin((i / NC) * TAU)]);

  const deck = rect(-W, -LEN, W, LEN);
  for (const zc of ROWS) deck.holes.push(loopPath(ring.map(([x, z]) => [x, z + zc])));
  plane(deck, (x, z) => [x, DECK, z], v3(0, -1, 0));
  plane(rect(-W, -LEN, W, LEN), (x, z) => [x, HEAD_TOP, z], v3(0, 1, 0));
  for (const s of [-1, 1]) plane(rect(-W, DECK, W, HEAD_TOP), (x, y) => [x, y, s * LEN], v3(0, 0, s));

  const walls = { intake: rect(-LEN, DECK, LEN, HEAD_TOP), exhaust: rect(-LEN, DECK, LEN, HEAD_TOP) };
  for (const zc of ROWS) {
    const step = grid(NC, 1, (i, j) => {
      const a = i * TAU, x = B * Math.cos(a);
      return [x, j ? roofHeight(x) : DECK, zc + B * Math.sin(a)];
    });
    skins.push(facing(step, (c) => v3(-c.x, 0, zc - c.z)));
    for (const kind of ['intake', 'exhaust']) {
      const v = SPEC[kind], s = sideOf(kind), t = v.tilt * RAD, r0 = v.headDia / 2 - 2.4;
      const exit = kind === 'intake' ? IN_EXIT : EX_EXIT;
      const half = ring.filter(([x]) => x * s > -1e-6).sort((a, b) => a[1] - b[1]);
      const roof = poly(half.map(([x, z]) => [x, z + zc]));
      for (const side of [-1, 1]) {
        const z = zc + side * v.z;
        const hole = (a) => [v.x + r0 * Math.cos(a) * Math.cos(t), z + r0 * Math.sin(a)];
        roof.holes.push(loopPath(Array.from({ length: NV }, (_, i) => hole((i / NV) * TAU))));
        walls[kind].holes.push(loopPath(Array.from({ length: NV }, (_, i) =>
          [z + exit.r * Math.sin((i / NV) * TAU), exit.y - s * exit.r * Math.cos((i / NV) * TAU)])));
        const y0 = roofHeight(v.x);
        const c = new THREE.CubicBezierCurve(
          new THREE.Vector2(v.x, y0), new THREE.Vector2(v.x + s * Math.sin(t) * 24, y0 + Math.cos(t) * 24),
          new THREE.Vector2(s * (W - 20), exit.y), new THREE.Vector2(s * W, exit.y));
        // Ring normal starts along the roof and ends vertical; +cos stays on the chamber's ridge-to-wall axis.
        const tube = grid(NU, NV, (i, j) => {
          const p = c.getPoint(i), d = c.getTangent(i), a = j * TAU, q = r0 + (exit.r - r0) * i;
          return [p.x + d.y * q * Math.cos(a), p.y - d.x * q * Math.cos(a), z + q * Math.sin(a)];
        });
        const line = c.getPoints(60);
        skins.push(facing(tube, (o) => {
          let best = line[0], bd = Infinity;
          for (const p of line) { const d2 = (p.x - o.x) ** 2 + (p.y - o.y) ** 2; if (d2 < bd) { bd = d2; best = p; } }
          return v3(best.x - o.x, best.y - o.y, z - o.z);
        }));
      }
      plane(roof, (x, z) => [x, roofHeight(x), z], v3(0, -1, 0));
    }
  }
  plane(walls.intake, (z, y) => [-W, y, z], v3(-1, 0, 0));
  plane(walls.exhaust, (z, y) => [W, y, z], v3(1, 0, 0));
  return smooth(merge(skins), 0.45);
}

/** `electric` adds the motor and battery ahead of the engine. */
/** Builds the engine in steps: yields the name of the step it is about to do, so a page can show how far it is. */
export function* v6Steps({ electric = false } = {}) {
  const rig = createRig('ApexV6');
  const { root, parts, part, add, place } = rig;
  const fill = (g, entries) => { for (const [geo, m, name] of entries) add(g, geo, m, name); };
  const group = (parent = root) => { const g = new THREE.Group(); parent.add(g); return g; };
  const boltsY = (list, r, y0, y1) => merge(list.flatMap(([x, z]) => [
    hex(r, y0 + 1.2, y1).translate(x, 0, z), new THREE.CylinderGeometry(r * 1.35, r * 1.35, 1.4, 28).translate(x, y0 + 0.7, z)]));

  yield 'crank';
  // ================================================================ crankshaft
  const crank = group();
  const crankG = part('crankshaft', vec(0, -95, 0), crank);
  {
    const web = new THREE.Shape();
    web.absarc(0, 0, 58, 207 * RAD, 333 * RAD, false);
    web.lineTo(33, -4); web.lineTo(27.5, crankRadius);
    web.absarc(0, crankRadius, 27.5, 0, Math.PI, false);
    web.lineTo(-33, -4); web.closePath();
    const steel = [], journal = [], heavy = [];
    ROWS.forEach((z, row) => {
      const turn = -V6.throws[row] * RAD, put = (list, g) => list.push(g.rotateZ(turn).translate(0, 0, z));
      put(journal, barZ(SPEC.crankPinDia / 2, -19.4, 19.4, { chamfer: 0.2 }).translate(0, crankRadius, 0));
      for (const s of [-1, 1]) {
        const a = s > 0 ? 19.2 : -31, b = s > 0 ? 31 : -19.2;
        put(steel, slab(web, a, b, 2.2, 40));
        for (const x of [-27, 27]) put(heavy, barZ(9.5, s > 0 ? 30.4 : -31.5, s > 0 ? 31.5 : -30.4, { chamfer: 0.4 }).translate(x, -35, 0));
      }
    });
    const main = SPEC.mainJournalDia / 2;
    for (const [a, b] of [[131.6, 163], [30.6, 70.4], [-70.4, -30.6], [-163, -131.6]]) journal.push(barZ(main, a, b, { chamfer: 0.8 }));
    steel.push(barZ(13.5, 162, 188, { hole: 9.5, chamfer: 1 }), barZ(31, -174, -162.5, { hole: 12, chamfer: 1 }));
    const fit = Array.from({ length: 8 }, (_, i) => barZ(3.4, -177, -173.5, { chamfer: 0.4, seg: 20 }).translate(22 * Math.cos((i * TAU) / 8), 22 * Math.sin((i * TAU) / 8), 0));
    add(crankG, merge(steel), M.crank); add(crankG, merge(journal), M.journal, 'journals');
    add(crankG, merge(heavy), M.steel); add(crankG, merge(fit), M.bolt);
  }

  // ================================================================ crankcase, shared by both banks
  {
    const g = part('crankcase', vec(0, -230, 0));
    const u = [[99.7, 19], [88, -30], [74, -69], [-74, -69], [-88, -30], [-99.7, 19], [-91.9, 26.9], [-81, -26], [-68, -62], [68, -62], [81, -26], [91.9, 26.9]];
    const valley = [[19, 99.7], [26.9, 91.9], [0, 76], [-26.9, 91.9], [-19, 99.7], [0, 93]];
    const wall = [[91.9, 26.9], [81, -26], [68, -62], [-68, -62], [-81, -26], [-91.9, 26.9], [-26.9, 91.9], [0, 76], [26.9, 91.9]];
    // The sides are open in the plane of the pump drive; its own case closes them from outside.
    const [d0, d1] = DRIVE_SLOT, sump = [[80, -75], [80, -69.6], [-80, -69.6], [-80, -75]];
    const cast = [slab(poly(ccw(u)), -161, d0), slab(poly(ccw(sump)), d0 - 0.1, d1 + 0.1), slab(poly(ccw(u)), d1, 161), slab(poly(ccw(valley)), -161, 161)];
    const shells = [];
    for (const [a, b] of [[142, 161], [41.5, 59.5], [-59.5, -41.5], [-161, -142]]) {
      const s = poly(ccw(wall));
      s.holes.push(circlePath(0, 0, 24.7));
      cast.push(slab(s, a, b));
      shells.push(barZ(24.7, a - 0.2, b + 0.2, { hole: SPEC.mainJournalDia / 2 + 0.04, chamfer: 0.3 }));
    }
    // Raised seal carrier and ribs around the crank at both ends.
    for (const e of [-1, 1]) {
      const z0 = e > 0 ? 160 : -165, z1 = e > 0 ? 164 : -160;
      cast.push(barZ(44, z0, z1, { hole: 33, chamfer: 1 }));
      for (let k = 0; k < 7; k++) {
        const a = (-200 + k * 36.7) * RAD, reach = [44, 40, 24, 20, 24, 40, 44][k];
        cast.push(slab(rect(40, -2, 40 + reach * 0.9, 2), z0, z1, 0.8).rotateZ(a));
      }
    }
    // Outside ribs, side flanges and the oil gallery.
    const rib = (z) => [-1, 1].map((s) => slab(poly(ccw([[s * 99, 17], [s * 97, -10], [s * 84, -66], [s * 72, -69], [s * 86, -30]])), z - 2.5, z + 2.5, 0.8));
    for (const z of [-151, -101, -50.5, 0, 50.5, 101, 151]) cast.push(...rib(z));
    for (const s of [-1, 1]) {
      for (const [a, b] of [[-161, 127], [147, 161]]) cast.push(new THREE.BoxGeometry(17, 9, b - a).translate(s * 95, -28, (a + b) / 2));
      cast.push(barZ(8, -158, 126, { chamfer: 2, seg: 36 }).translate(s * 86, -52, 0));
    }
    add(g, merge(cast), M.cast); add(g, merge(shells), M.bearing);
    const studs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) studs.push([s * 98, -148 + i * 37]);
    add(g, boltsY(studs, 4.2, -23.5, -17), M.bolt);
  }

  yield 'gears';
  // ================================================================ gears, front of the engine
  const gears = GEARS.map((spec) => {
    const g = group();
    g.position.set(spec.x, spec.y, 0);
    const off = spec.id === 'crank' ? vec(0, -95, 0) : vec(0, 0, 150);
    const bore = spec.id === 'crank' ? 13.4 : spec.id.includes('idler') ? 7 : 0;
    const p = part('gearTrain', off, g);
    add(p, P.gearGeometry(spec.teeth, GEAR_MODULE, ...GEAR_Z, bore, spec.id === 'crank' ? 15.6 : spec.id.includes('idler') ? 11 : 15), M.steel, `gear:${spec.id}`);
    if (spec.id.includes('idler')) {
      const fixed = part('gearTrain', off, root);
      const at = (geo) => geo.translate(spec.x, spec.y, 0);
      add(fixed, at(barZ(6.8, 158, 177, { chamfer: 0.6, seg: 48 })), M.journal);
      add(fixed, at(new THREE.CylinderGeometry(7.5, 7.5, 3, 6).rotateX(Math.PI / 2).translate(0, 0, 178.5)), M.bolt);
    }
    return { g, spec };
  });
  {
    // Plate that carries the idlers in front of the block.
    const g = part('gearTrain', vec(0, 0, 90));
    const arms = [];
    for (const bank of ['right', 'left']) {
      const line = GEARS.filter((q) => q.id.startsWith(`${bank}-idler`));
      const side = (k) => line.map((q, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(3, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y);
        return [q.x - (k * (b.y - a.y) * 15) / l, q.y + (k * (b.x - a.x) * 15) / l];
      });
      const pts = [...side(1), ...side(-1).reverse()];
      arms.push(slab(poly(THREE.ShapeUtils.area(pts.map(([x, y]) => ({ x, y }))) < 0 ? pts.reverse() : pts), 161, 164.3, 0.6));
    }
    add(g, merge(arms), M.cast);
  }

  // ================================================================ one bank, built twice
  const flames = createFlames(root);
  const cylinders = [], camshafts = [], moving = [];
  for (const bank of ['right', 'left']) {
    yield bank === 'right' ? 'cylinders' : 'heads';
    const s = bank === 'right' ? 1 : -1;
    const B = group();
    B.rotation.z = -s * 45 * RAD;
    B.scale.x = s;
    B.position.z = -s * V6.rodOffset;
    const along = (x, y, z = 0) => vec(...toEngine(bank, [x, y, z]));
    const local = (z) => { const g = group(B); g.position.z = z; return g; };

    // ---- block
    {
      const g = part('block', along(0, 150), B);
      const layer = (hole, y0, y1, w = W) => slab(planHoles(rect(-w, -LEN, w, LEN), hole), y0, y1, 0, 72).applyMatrix4(FLIP_Z);
      const cast = [layer(43.6, 84, 98), layer(49.5, 98, 154), layer(43.6, 154, 162), layer(47.1, 162, DECK)];
      for (const y of [106, 124, 142]) for (const k of [-1, 1]) cast.push(slab(rect(-1.6, -LEN + 4, 1.6, LEN - 4), y - 2, y + 2, 0.7).applyMatrix4(FLIP_Z).translate(k * (W + 1), 0, 0));
      for (const z of [-128, -50.5, 50.5, 128]) for (const k of [-1, 1]) cast.push(alongZ(lathe([[0, -7], [7, -7], [7, 7], [0, 7]], 32)).rotateX(Math.PI / 2).translate(k * W, 160, z));
      // Water inlet, outboard at the front.
      cast.push(pipe(route([[[W - 2, 139, 132], [W + 16, 139, 132], [WATER_INLET[0] - 14, WATER_INLET[1] + 12, 132], [...WATER_INLET, 132]]], 14), { r: 10.4, wall: 2.2 }));
      // End faces: ribs, core plugs and dowel bosses.
      const plugs = [], studs = [];
      for (const e of [-1, 1]) {
        const z0 = e > 0 ? LEN - 1 : -LEN - 5, z1 = e > 0 ? LEN + 5 : -LEN + 1;
        for (const x of [-49, -17, 17, 49]) cast.push(slab(rect(x - 1.8, 92, x + 1.8, 164), z0 + 1, z1 - 1, 0.8));
        for (const y of [96, 161]) cast.push(slab(rect(-54, y - 1.8, 54, y + 1.8), z0 + 1, z1 - 1, 0.8));
        for (const x of [-33, 33]) {
          cast.push(barZ(13, z0, z1, { hole: 10, chamfer: 0.8, seg: 48 }).translate(x, 128, 0));
          plugs.push(barZ(10.1, z0 + 1.4, z1 - 1.4, { chamfer: 1, seg: 48 }).translate(x, 128, 0));
        }
        for (const [x, y] of [[-49, 96], [49, 96], [-49, 161], [49, 161]]) {
          cast.push(barZ(6.5, z0, z1, { chamfer: 0.8, seg: 32 }).translate(x, y, 0));
          studs.push(new THREE.CylinderGeometry(4, 4, 8, 6).rotateX(Math.PI / 2).translate(x, y, e * (LEN + 6)));
        }
      }
      add(g, merge(cast), M.cast); add(g, merge(plugs), M.steel); add(g, merge(studs), M.bolt);
    }
    {
      const g = part('liner', along(0, 215), B);
      add(g, merge(ROWS.map((z) => lathe([[40, 79], [43.5, 79], [43.5, 162], [47, 162], [47, DECK], [40, DECK], [40, 79]], 96).translate(0, 0, z))), M.liner);
    }
    // ---- head
    {
      const g = part('head', along(0, 265), B);
      add(g, headGeometry(), M.cast, 'headSkin');
      const ends = [], caps = [];
      for (const e of [-1, 1]) {
        const z0 = e > 0 ? LEN - 1 : -LEN - 4, z1 = e > 0 ? LEN + 4 : -LEN + 1;
        ends.push(slab(rect(-55, DECK + 2, 55, DECK + 6), z0, z1, 0.8), slab(rect(-55, HEAD_TOP - 7, 55, HEAD_TOP - 3), z0, z1, 0.8));
        for (const x of [-52, 0, 52]) ends.push(slab(rect(x - 2, DECK + 4, x + 2, HEAD_TOP - 4), z0, z1, 0.8));
        for (const x of [-26, 26]) {
          ends.push(barZ(15, z0, z1, { hole: 12, chamfer: 0.8, seg: 48 }).translate(x, 199, 0));
          if (e > 0 || x < 0) caps.push(barZ(12.1, z0 + 1, z1 - 1, { chamfer: 1, seg: 48 }).translate(x, 199, 0)); // the fourth opening is the water outlet
        }
      }
      add(g, merge(ends), M.cast); add(g, merge(caps), M.steel);
      const carrier = [slab(rect(-84, -LEN, 84, LEN), HEAD_TOP, 236, 0.8).applyMatrix4(FLIP_Z)];
      for (const kind of ['intake', 'exhaust']) {
        const v = SPEC[kind], k = sideOf(kind), t = v.tilt * RAD, h = TRAIN.cam[1];
        const cx = v.x + k * h * Math.sin(t), cy = roofHeight(v.x) + h * Math.cos(t);
        for (const z of [-145, -50.5, 50.5, 145]) {
          const post = poly([[cx - 21, 236], [cx + 21, 236], [cx + 20, cy + 8], [cx + 10, cy + 20], [cx - 10, cy + 20], [cx - 20, cy + 8]]);
          post.holes.push(circlePath(cx, cy, 14.7));
          carrier.push(slab(post, z - 5, z + 5, 0.8));
        }
      }
      add(g, merge(carrier), M.cast);
      const st = [];
      for (const z of [-145, -50.5, 50.5, 145]) for (const kind of ['intake', 'exhaust']) {
        const v = SPEC[kind], k = sideOf(kind), cx = v.x + k * TRAIN.cam[1] * Math.sin(v.tilt * RAD);
        for (const q of [-26.5, 26.5]) st.push([cx + q, z]);
      }
      add(g, boltsY(st, 3.6, 236, 243), M.bolt);
    }
    // ---- cam covers: a thin skin that follows the two rows of lobes
    {
      const g = part('camCovers', along(0, 470), B);
      const wrap = (z0, z1, d0, d1) => slab(poly(ccw([...hood(d1), ...hood(d0).reverse()])), z0, z1, 0);
      const end = poly(ccw(hood(0)));
      for (const kind of ['intake', 'exhaust']) end.holes.push(circlePath(...camCentre(kind), 15.4));
      // The fuel pump's roller reaches the right intake camshaft through an opening in the skin.
      const gap = [FUEL_PUMP.z - 9.6, FUEL_PUMP.z + 9.6], [ix, iy] = camCentre('intake');
      const skin = s < 0 ? [wrap(-LEN, LEN, -2.3, 0)] : [wrap(-LEN, gap[0], -2.3, 0), wrap(gap[1], LEN, -2.3, 0), ...[-1, 1].map((e) => {
        const at = (r, q) => [ix + r * Math.cos(q * RAD), iy + r * Math.sin(q * RAD)], edge = PUMP_LEAN - e * 18.2;
        const keep = (d) => { const l = hood(d), i = l.findIndex(([x, y]) => x < 0 && Math.atan2(y - iy, x - ix) / RAD > edge); return e < 0 ? [...l.slice(i)] : l.slice(0, i); };
        const [o, n] = [keep(0), keep(-2.3)], [po, pn] = [at(31.8, edge), at(29.5, edge)];
        return slab(poly(ccw(e < 0 ? [po, ...o, ...n.reverse(), pn] : [...o, po, pn, ...n.reverse()])), ...gap);
      })];
      const list = [...skin, slab(end, LEN - 3, LEN + 0.5, 0.6), slab(end, -LEN - 0.5, -LEN + 3, 0.6)];
      // Raised straps over the camshaft bearings, bolted down in the valley and at the flange.
      for (const z of BEARINGS) list.push(wrap(z - 6, z + 6, -0.4, 1.6));
      // Milled ribs: one across at each cylinder, one along each flank.
      for (const z of ROWS) list.push(wrap(z - 2.2, z + 2.2, -0.4, 1.5));
      for (const k of [-1, 1]) for (const i of [2]) {
        const [[ax, ay], [bx, by]] = [i, i + 1].map((q) => hood(1.5)[k > 0 ? q : hood(1.5).length - 1 - q]), a = Math.atan2(by - ay, bx - ax);
        list.push(slab(rect(-2.2, -2, 2.2, 0), -LEN + 3, LEN - 3).rotateZ(a + (k > 0 ? Math.PI : 0)).translate((ax + bx) / 2, (ay + by) / 2, 0));
      }
      for (const k of [-1, 1]) list.push(slab(rect(-3.5, -LEN, 3.5, LEN), 236, 240, 0.8).applyMatrix4(FLIP_Z).translate(k * 82, 0, 0));
      const lugs = [], long = [], caps = [];
      for (const k of [-1, 1]) for (let i = 0; i < 8; i++) lugs.push([k > 0 ? 87 : -84, -140 + i * 40]);
      for (const [x, z] of lugs) list.push(new THREE.CylinderGeometry(x > 0 ? 6.4 : 5.2, x > 0 ? 6.4 : 5.2, 4, 28).translate(x, 238, z));
      for (const z of [-50.5, 50.5]) for (const x of [-7, 10]) long.push([x, z]);
      for (const kind of ['intake', 'exhaust']) caps.push(barZ(20, -LEN - 4.5, -LEN - 0.3, { chamfer: 1.2, seg: 64 }).translate(...camCentre(kind), 0));
      add(g, merge([...list, ...caps]), M.cover);
      add(g, merge([boltsY(lugs, 3.2, 240, 246), boltsY(long, 3, VALLEY + 1.6, VALLEY + 6)]), M.steel);
    }
    // ---- coil covers, one over each plug; a skin over each lights up when its cylinder fires
    let skins;
    {
      const g = part('coilCovers', along(0, 610), B);
      const box = (w, l, y0, y1, r, bevel) => {
        const p = [];
        for (const [cx, cy, a0] of [[w - r, l - r, 0], [r - w, l - r, 90], [r - w, r - l, 180], [w - r, r - l, 270]])
          for (let i = 0; i <= 6; i++) { const a = (a0 + i * 15) * RAD; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        return slab(poly(p), y0, y1, bevel).applyMatrix4(FLIP_Z);
      };
      skins = ROWS.map((z) => box(15.8, 22.2, VALLEY + 3, VALLEY + 21.2, 4.2, 2.4).translate(1.4, 0, z));
      const lids = [], studs = [], plugs = [];
      for (const z of ROWS) {
        lids.push(box(14.6, 31, VALLEY + 0.4, VALLEY + 4, 5, 0.7).translate(1.4, 0, z), box(15.6, 22, VALLEY + 3, VALLEY + 21, 4, 2.4).translate(1.4, 0, z));
        for (const k of [-1, 1]) studs.push([1.4, z + k * 26.5]);
        plugs.push(new THREE.BoxGeometry(9, 8, 7).translate(1.4, VALLEY + 10, z - 25));
      }
      add(g, merge([...lids, ...plugs]), M.carbon, 'coilCovers');
      add(g, boltsY(studs, 2.8, VALLEY + 4, VALLEY + 8), M.steel);
    }
    // ---- side frame: two beams from the chassis mounts that meet at the upper gearbox mount
    {
      const g = part('sideFrames', along(210, 430), B);
      const channel = (w, h, d) => [[-w, 1 - h], [1 - w, -h], [w - 1, -h], [w, 1 - h], [w, h - 1], [w - 1, h], [w - 2.6, h], [w - 3.6, h - d], [3.6 - w, h - d], [2.6 - w, h], [1 - w, h], [-w, h - 1]];
      const own = ([x, y, z]) => vec((x - y) * C45, (x + y) * C45, z + s * V6.rodOffset); // engine frame, right side, to this bank
      const [LOW, TOP] = [own(MOUNTS.front[1]), own(MOUNTS.front[2])], REAR = own(MOUNTS.rear[1]);
      const line = (p, q, n = 6) => Array.from({ length: n + 1 }, (_, i) => p.clone().lerp(q, i / n));
      const inset = (p, q, d) => p.clone().add(q.clone().sub(p).setLength(d)), up = [0, 1, 0];
      const beams = [LOW, TOP].map((p) => [inset(p, REAR, 14), inset(REAR, p, 12)]);
      const solid = beams.map(([p, q]) => sweep(line(p, q, 14), (u) => channel(18 - 4 * u, 12 - 3 * u, 6), up));
      // Arches that carry the beams and stand on the head, outside the cam cover.
      const arch = (z, holes) => {
        const [a, b] = [TOP, LOW].map((p) => { const u = (p.z - z) / (p.z - REAR.z); return p.x + (REAR.x - p.x) * u; }); // where the beams pass
        const half = (k, x) => [...(k < 0 ? [[-60, 222.5], [-104, 222.5]] : [[93, 233]]), [k * 108, 236], [k * Math.max(105, Math.abs(x) - 4), 268], [x + k * 13, 368], [x + k * 13, 374]];
        const shape = poly(ccw([...half(1, b), ...half(-1, a).reverse(),
          [-60, 230.4], [-95, 230.4], [-95, 248], [-84, 248], ...hood(3).filter(([, y]) => y > 262).reverse(), [84, 248], [93, 248]]));
        for (const h of holes) shape.holes.push(h);
        return slab(shape, z - 6, z + 6, 1.2);
      };
      const hole = (pts) => { const q = poly(ccw(pts).reverse()); return new THREE.Path(q.getPoints()); };
      const side = (k, x) => hole([[k * 87, 270], [k * 98, 270], [x + k * 4, 354], [k * 76, 338], [k * 78, 312]]);
      solid.push(arch(145, [side(1, 108), side(-1, -97), hole([[-62, 364], [-34, 343], [-12, 336], [-12, 364]]), hole([[62, 364], [34, 343], [14, 336], [14, 364]])]));
      solid.push(arch(-143, [circlePath(1.5, 350, 12), circlePath(-24, 350, 8)]));
      // Mount bosses, and a web that closes the narrow end.
      const boss = (p, r, z0, z1) => barZ(r, p.z + z0, p.z + z1, { hole: 6.2, chamfer: 1.2, seg: 48 }).translate(p.x, p.y, 0);
      solid.push(boss(LOW, 17, -26, 0), boss(TOP, 17, -26, 0), boss(REAR, 19, 0, 26));
      for (const [p, q] of beams) for (const u of [0.12, 0.24, 0.36, 0.48, 0.6, 0.86]) {
        const w = 15.5 - 4 * u, c = p.clone().lerp(q, u), d = q.clone().sub(p).setLength(1.4), h = 12 - 3 * u;
        solid.push(sweep([c.clone().sub(d), c.clone().add(d)], () => [[-w, h - 6.6], [w, h - 6.6], [w, h - 0.8], [-w, h - 0.8]], up));
      }
      {
        // Both beams lie at the same height above the head, so the plate between them is flat.
        const [a, b] = beams, on = (l, u, k) => { const p = l[0].clone().lerp(l[1], u); return [p.x + k * 5, -p.z]; }, y = (REAR.y + TOP.y) / 2;
        const web = poly(ccw([on(b, 0.66, 0), on(b, 0.96, 0), on(a, 0.96, 0), on(a, 0.66, 0), [2, -a[0].clone().lerp(a[1], 0.7).z]]));
        const c = beams.map((l) => l[0].clone().lerp(l[1], 0.8)), mid = c[0].clone().add(c[1]).multiplyScalar(0.5);
        web.holes.push(circlePath(mid.x, -mid.z, 9));
        solid.push(slab(web, y - 3, y + 3, 1).applyMatrix4(FLIP_Z));
        solid.push(slab(new THREE.Shape().absarc(0, 0, 13, 0, TAU), y - 5, y + 5, 1).applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).translate(mid.x, 0, mid.z));
      }
      const heads = [];
      for (const [p, q] of beams) for (const z of [145, -143]) {
        const c = p.clone().lerp(q, (p.z - z) / (p.z - q.z));
        for (const dx of [-7, 7]) heads.push(merge([hex(4.4, 0, 9), new THREE.CylinderGeometry(6, 6, 1.4, 28).translate(0, 0.6, 0)]).translate(c.x + dx, c.y + 3.4, z));
      }
      for (const z of [145, -143]) heads.push(hex(4, 214, 222.4).translate(-97, 0, z));
      // Large bolts hold the arches to the ends of the head.
      for (const [e, x, y] of [[1, 99, 256], [1, -99, 236], [1, -99, 258], [-1, 97, 256], [-1, -99, 236], [-1, -96, 260]]) {
        const z = e > 0 ? 151 : -149;
        heads.push(merge([hex(4.6, 1, 6.4), new THREE.CylinderGeometry(6.6, 6.6, 1.6, 32).translate(0, 0.8, 0)]).rotateX((e * Math.PI) / 2).translate(x, y, z));
      }
      add(g, merge(solid), M.frame, 'sideFrames');
      add(g, merge(heads), M.steel);
    }

    // ---- camshafts run the whole bank
    for (const kind of ['intake', 'exhaust']) {
      const v = SPEC[kind], k = sideOf(kind), frame = group(B);
      frame.position.set(v.x, roofHeight(v.x), 0);
      frame.rotation.z = -k * v.tilt * RAD;
      frame.scale.x = k;
      const cam = group(frame);
      cam.position.set(...TRAIN.cam, 0);
      const g = part('camshafts', along(0, 400), cam);
      const ids = CYLINDERS.filter((c) => c.bank === bank);
      const lobes = ids.flatMap((c) => [-v.z, v.z].map((z) => slab(P.lobeShape(kind), z - 5.5, z + 5.5, 0)
        .rotateZ(-camAngle(c.firesAt) * RAD).translate(0, 0, ROWS[c.row])));
      const nose = GEAR_Z[0] + s * V6.rodOffset;
      add(g, merge([...lobes, barZ(11.5, -LEN + 1, nose, { hole: 6.5 })]), M.cam, 'lobes');
      add(g, merge([-145, -50.5, 50.5, 145].map((z) => barZ(14.6, z - 5.6, z + 5.6, { chamfer: 0.5 }))), M.journal);
      camshafts.push(cam);
      if (s > 0 && kind === 'intake') moving.push(buildFuelPump(rig, B, cam, camCentre('intake'), along));
      add(part('fingers', along(0, 345), frame), merge(ROWS.map((z) => barZ(3.5, -32, 32).translate(TRAIN.pivot[0], TRAIN.pivot[1], z))), M.steel);
    }

    // ---- what moves in each cylinder
    for (const c of CYLINDERS.filter((q) => q.bank === bank)) {
      const cyl = local(ROWS[c.row]);
      const rod = group(cyl), piston = group(cyl);
      fill(part('rod', along(0, 5), rod), P.rodPieces());
      fill(part('bearings', along(0, -30), rod), P.shellPieces());
      fill(part('piston', along(0, 60), piston), P.pistonPieces(72, 160));
      fill(part('rings', along(0, 84), piston), P.ringPieces());
      fill(part('pistonPin', along(0, 60, 42), piston), P.pistonPinPieces());
      const valves = [];
      for (const kind of ['intake', 'exhaust']) {
        const v = SPEC[kind], k = sideOf(kind);
        for (const z of [-v.z, v.z]) {
          const f = group(cyl);
          f.position.set(v.x, roofHeight(v.x), z);
          f.rotation.z = -k * v.tilt * RAD;
          f.scale.x = k;
          const move = group(f), finger = group(f);
          finger.position.set(...TRAIN.pivot, 0);
          fill(part(kind === 'intake' ? 'intakeValves' : 'exhaustValves', along(0, 235), move), P.valvePieces(kind));
          fill(part('airSprings', along(0, 310), move), P.retainerPieces());
          fill(part('airSprings', along(0, 310), f), P.potPieces(true));
          fill(part('seats', along(0, 265), f), P.seatPieces(kind, true));
          fill(part('fingers', along(0, 345), finger), P.fingerPieces());
          valves.push({ kind, move, finger });
        }
      }
      fill(part('sparkPlug', along(0, 520), cyl), P.plugPieces());
      fill(part('injector', along(-120, 235), cyl), P.injectorPieces());
      cylinders.push({ ...c, s, rod, piston, valves, gas: flames.add(cyl, { shape: skins[c.row], on: B }) });
    }

    // ---- fuel rail under the runners, one stub to each injector
    {
      const g = part('fuelSystem', along(-190, 150), B);
      const at = [-121, 180];
      add(g, merge([barZ(6.5, -118, 126, { hole: 3.5, chamfer: 1.2, seg: 40 }).translate(...at, 0),
        ...ROWS.map((z) => new THREE.CylinderGeometry(4, 5, 7, 28).rotateZ(-0.4).translate(at[0] + 2.8, at[1] + 7, z))]), M.billet, 'fuelRail');
      add(g, merge([126, -118].map((z) => new THREE.CylinderGeometry(8, 8, 9, 6).rotateX(Math.PI / 2).translate(...at, z))), M.fitting);
    }
    // ---- wiring: one loom along the head, a branch and a plug for every coil
    {
      const g = part('wiring', along(0, 700), B);
      const y = VALLEY + 16, x = 28;
      const main = route([[[x, y, 104], [x, y, -88]], [[x, y, -88], [x, y, -112], [1.5, 350, -106], [1.5, 350, -132]], [[1.5, 350, -132], [1.5, 350, -166]]], 14);
      const soft = [pipe(main, { r: (u) => 3.4 + 1.6 * u, wall: 1, side: [0, 1, 0], seg: 20 })], plugs = [];
      for (const z of ROWS) {
        soft.push(pipe(route([[[x, y, z - 6], [x, y, z - 22], [x - 2, VALLEY + 10, z - 30.5], [6, VALLEY + 10, z - 30.5]]], 12), { r: 2.4, wall: 0.8, side: [0, 1, 0], seg: 14 }));
        plugs.push(new THREE.BoxGeometry(10.5, 9.5, 5.6).translate(1.4, VALLEY + 10, z - 30.8));
      }
      for (const z of [70, -31]) plugs.push(new THREE.BoxGeometry(12, 11, 5).translate(x, y - 0.5, z)); // clips
      add(g, merge([...soft, ...plugs]), M.rubber, 'loom');
      add(g, merge([barZ(8.5, -186, -164, { chamfer: 1, seg: 36 }), barZ(10, -176, -170, { chamfer: 0.8, seg: 36 })]).translate(1.5, 350, 0), M.fitting);
    }

    // ---- intake runners into the plenum
    {
      const g = part('intakeRunners', along(-60, 330), B);
      const X = 56, Y = 276, end = [(X - Y) * C45, (X + Y) * C45];
      const run = ROWS.map((z) => pipe(route([[[-W, IN_EXIT.y, z], [-W - 37, IN_EXIT.y - 2, z], [end[0] + 20, end[1] - 8, z], [...end, z]]], 34), {
        r: (u) => 16.9 + 8.1 * u + 9 * Math.max(0, (u - 0.86) / 0.14) ** 2, wall: 1.9, spread: (q) => 17.4 * (1 - q) ** 1.5, seg: 48,
      }));
      add(g, merge(run), M.billet, 'runners');
    }
    // ---- exhaust header of this bank: three pipes nested against the block, wrapped in foil
    {
      const g = part('exhaustHeaders', along(170, 60, -30), B);
      const R = 17.5, zc = -196, port = W + 14;
      const lanes = [
        { at: [89, 114], bend: [[124, EX_EXIT.y, 97], [90, 118, 88], [89, 114, 6]] },
        { at: [98, 157], bend: [[126, EX_EXIT.y, -4], [99, 158, -18], [98, 157, -78]] },
        { at: [107, EX_EXIT.y], bend: [[92, EX_EXIT.y, -101], [107, EX_EXIT.y, -114], [107, EX_EXIT.y, -138]] },
      ];
      const tubes = [], flanges = [], foil = [];
      ROWS.forEach((z, i) => {
        const pts = [];
        for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU, q = 21; pts.push([q * Math.sin(a) + Math.sign(Math.sin(a) || 1) * 18, q * Math.cos(a)]); }
        const fl = poly(ccw(pts));
        for (const q of [-16, 16]) fl.holes.push(circlePath(q, 0, EX_EXIT.r));
        flanges.push(slab(fl, 0, 6, 0.8).rotateY(Math.PI / 2).translate(W + 0.2, EX_EXIT.y, z));
        const { at: [lx, ly], bend } = lanes[i], near = [HEAD_PIPE[0] + (lx - HEAD_PIPE[0]) * 0.2, HEAD_PIPE[1] + (ly - HEAD_PIPE[1]) * 0.2], far = bend[2][2];
        const run = route([
          [[W + 5, EX_EXIT.y, z], [port, EX_EXIT.y, z]],
          [[port, EX_EXIT.y, z], ...bend],
          ...(far > -138 ? [[[lx, ly, far], [lx, ly, -138]]] : []),
          [[lx, ly, -138], [lx, ly, -164], [...near, zc + 28], [...near, zc]],
        ], 18);
        // Both port halves blend into one round pipe over the first 48 mm.
        const gone = [0];
        for (let k = 1; k < run.length; k++) gone.push(gone[k - 1] + run[k].distanceTo(run[k - 1]));
        const neck = (d) => { const q = Math.min(1, d / 48); return 16 * (1 - q * q * (3 - 2 * q)); };
        tubes.push(pipe(run, { r: (u) => R - 1.5 * neck(gone[Math.round(u * (run.length - 1))]) / 16, wall: 1.5, spread: (u) => neck(gone[Math.round(u * (run.length - 1))]) }));
        const from = 4, wrapped = run.slice(from, -8);
        foil.push(pipe(wrapped, { r: (u) => R + 1.6 + 3.9 * Math.min(1, u * 9), wall: 0.7, seg: 56, skin: foilSkin(i), spread: (u) => neck(gone[from + Math.round(u * (wrapped.length - 1))]) }));
      });
      tubes.push(pipe(route([[[...HEAD_PIPE, zc + 14], [...HEAD_PIPE, zc - 26]]]), { r: (u) => 27.4 - 3.4 * u * u * (3 - 2 * u), wall: 1.8, side: [0, 1, 0] }));
      // One more layer of foil wraps the straight runs into a single body that swells towards the collector.
      const lerp = (u, stops) => { const i = Math.max(1, stops.findIndex(([q]) => q >= u)), [a, x] = stops[i - 1], [b, y] = stops[i], q = Math.min(1, Math.max(0, (u - a) / (b - a))); return x + (y - x) * q * q * (3 - 2 * q); };
      const Z0 = 56, Z1 = zc - 19, N = 44, up = 1 / Math.hypot(9, 43);
      const lift = (u) => lerp(u, [[0, -44], [0.1, -44], [0.36, -21], [0.5, -21], [0.7, 0], [1, 0]]); // middle of the bundle, measured from the second pipe
      const wide = (u) => lerp(u, [[0, 0], [0.1, 3], [0.36, 23], [0.5, 23], [0.7, 42], [0.98, 0], [1, 0]]);
      const gather = Array.from({ length: N + 1 }, (_, k) => { const u = k / N, l = lift(u) * up; return vec(HEAD_PIPE[0] + 9 * l + 4 * Math.sin(Math.PI * u), HEAD_PIPE[1] + 43 * l, Z0 + (Z1 - Z0) * u); });
      foil.push(pipe(gather, {
        r: (u) => 23.6 + 4.6 * Math.min(1, u * 5) ** 0.7 + 2 * Math.sin(Math.PI * u) - 0.8 * u, wall: 0.8, seg: 84,
        side: [9, 43, 0], spread: wide, skin: foilSkin(5),
      }));
      const band = barZ(28, zc - 25, zc - 17, { hole: 23.8, chamfer: 1.4, seg: 64 }).translate(...HEAD_PIPE, 0);
      add(g, merge(tubes), M.inconel, 'headers'); add(g, merge([...flanges, band]), M.steel);
      add(g, merge(foil, ['position', 'normal', 'uv']), M.foil, 'foil');
      const nuts = [];
      for (const z of ROWS) for (const [dz, dy] of [[0, 24], [0, -24], [41, 0], [-41, 0]])
        nuts.push(new THREE.CylinderGeometry(4, 4, 6, 6).rotateZ(Math.PI / 2).translate(W + 8, EX_EXIT.y + dy * 0.62, z + dz * 0.84));
      add(g, merge(nuts), M.bolt);
    }
  }

  yield 'plenum';
  // ================================================================ plenum: a round carbon vessel on a machined tray
  {
    const g = part('plenum', vec(0, 420, 0));
    const L = 151, ZM = 5, YM = 284, bow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    const taper = (z) => 0.5 + (z - ZM) / (2 * L); // 0 at the rear, 1 at the front, which stands higher
    const size = (z) => [100 + 7 * taper(z), 100 + 40 * taper(z), 31];
    add(g, vessel((d) => (i, j) => {
      const th = (i - 0.5) * Math.PI, z = (L - d) * bow(Math.sin(th), 0.5), k = Math.abs(Math.cos(th)) ** 0.5;
      const [w, h, b] = size(ZM + z), a = j * TAU, sin = Math.sin(a);
      // Gentle swells between the cylinders, as moulded lids have.
      const swell = 1 + 0.014 * Math.cos((z * TAU) / V6.boreSpacing);
      return [(w - d) * k * swell * bow(Math.cos(a), 0.92), YM + (sin > 0 ? (h - d) * swell : b - d) * k * bow(sin, 0.92), ZM + z];
    }, 3, 56, 72), M.carbon, 'plenum');
    const edge = (o) => Array.from({ length: 96 }, (_, i) => {
      const a = (i / 96) * TAU, z = L * bow(Math.sin(a), 0.5), k = Math.abs(Math.cos(a)) ** 0.5, l = 1 + o / 120;
      return [size(ZM + z)[0] * k * Math.sign(Math.cos(a)) * l, -(ZM + z * (1 + o / 160))];
    });
    const tray = poly(ccw(edge(9)));
    tray.holes.push(loopPath(edge(-5)));
    add(g, slab(tray, 270, 275, 0.8).applyMatrix4(FLIP_Z), M.frame, 'tray');
    const rim = edge(5).filter((_, i) => i % 6 === 2).map(([x, z]) => [x, -z]);
    add(g, boltsY(rim, 2.8, 275, 280), M.steel);
    // Charge air comes back from the coolers through one pipe on each side, behind the heads.
    const soft = [], hard = [], clamps = [];
    for (const k of [-1, 1]) {
      const run = route([[[k * 78, 302, -112], [k * 92, 302, -166], [k * 112, 302, -197], [k * 130, 262, -197]], [[k * 130, 262, -197], [k * 148, 222, -197], [k * 172, 192, -197], [k * 206, 178, -197]]], 24);
      // The throttle sits where the two halves meet.
      const cut = run.findIndex((p) => Math.abs(p.x - k * 130) < 1e-6), clear = (p) => p.distanceTo(run[cut]) > 13.4;
      for (const half of [run.slice(0, cut).filter(clear), run.slice(cut).filter(clear)]) hard.push(pipe(half, { r: 22, wall: 2, side: [0, 0, 1], seg: 44 }));
      const out = run.at(-1), dir = out.clone().sub(run.at(-3)).normalize(), at = (d) => out.clone().addScaledVector(dir, d).toArray();
      soft.push(pipe(route([[at(-12), at(26)]]), { r: 25.5, wall: 3.2, seg: 44 }));
      for (const d of [-7, 19]) clamps.push(pipe(route([[at(d), at(d + 5)]]), { r: 27, wall: 1.6, seg: 44 }));
    }
    add(g, merge(hard), M.carbon, 'chargePipes'); add(g, merge(soft), M.rubber); add(g, merge(clamps), M.steel);
  }

  yield 'cover';
  // ================================================================ front cover over the timing gears
  {
    const g = part('frontCover', vec(0, 0, 330));
    const round = (spec) => (spec.teeth * GEAR_MODULE) / 2 + 2;
    const melt = (a, b, k = 12) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
    const field = (x, y) => {
      let d = Infinity;
      for (const q of GEARS) d = melt(d, Math.hypot(x - q.x, y - q.y) - round(q));
      return d;
    };
    const outline = (o, step = 3) => contour((x, y) => field(x, y) - o, [-310, -90, 310, 320], step)[0];
    const ring = (out, inn) => { const q = poly(outline(out)); q.holes.push(loopPath(outline(inn).reverse())); return q; };
    const face = poly(outline(7));
    face.holes.push(circlePath(0, 0, 16));
    const solid = [slab(ring(7, 3.4), 165, 184.5), slab(face, 183.5, 187.2, 1.4), slab(ring(14.5, 5), 165, 169.5, 0.8)];
    // One raised dome over every gear, with a bearing boss and ribs like spokes, and the seal around the crank's nose.
    const domes = (o) => contour((x, y) => { let d = Infinity; for (const q of GEARS) if (q.id !== 'crank') d = melt(d, Math.hypot(x - q.x, y - q.y) - round(q) - o, 5); return Math.max(d, 30 - Math.hypot(x, y)); }, [-310, -90, 310, 320], 4);
    for (const l of domes(-5)) if (THREE.ShapeUtils.area(l.map(([x, y]) => ({ x, y }))) > 60) solid.push(slab(poly(l), 186.6, 189.4, 1.3));
    for (const q of GEARS) if (q.id !== 'crank') {
      const big = q.teeth > 40, R = round(q) - 5, hub = big ? 17 : 11, n = big ? 8 : 6;
      solid.push(barZ(hub, 189, big ? 191.4 : 192.6, { hole: big ? 9 : 0, chamfer: 1, seg: 36 }).translate(q.x, q.y, 0));
      solid.push(barZ(R - 1.5, 189, 191.2, { hole: R - 5, chamfer: 0.7, seg: 48 }).translate(q.x, q.y, 0));
      for (let i = 0; i < n; i++) solid.push(slab(rect(hub - 1, -1.2, R - 4, 1.2), 189, 191, 0).rotateZ(((i + 0.5) / n) * TAU + (q.x < 0 ? Math.PI / n : 0)).translate(q.x, q.y, 0));
    }
    solid.push(barZ(26, 186.5, 193, { hole: 16, chamfer: 1.4, seg: 72 }), barZ(33, 186.5, 189.4, { hole: 25, chamfer: 1, seg: 72 }));
    add(g, merge(solid), M.cover, 'frontCover');
    const rim = outline(10.6), bolts = [];
    let gone = 20;
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      gone += l;
      if (gone > 40) { gone = 0; bolts.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
    });
    add(g, merge([...bolts.map(([x, y]) => merge([new THREE.CylinderGeometry(3, 3, 5, 6).translate(0, 3.6, 0), new THREE.CylinderGeometry(4.2, 4.2, 1.2, 24).translate(0, 0.6, 0)]).rotateX(Math.PI / 2).translate(x, y, 169.5)),
      ...Array.from({ length: 6 }, (_, i) => new THREE.CylinderGeometry(2.4, 2.4, 3, 6).rotateX(Math.PI / 2).translate(21 * Math.cos((i * TAU) / 6), 21 * Math.sin((i * TAU) / 6), 194.2)),
      // Three small screws close the bearing of every idler.
      ...GEARS.filter((q) => q.id.includes('idler')).flatMap((q) => [90, 210, 330].map((d) => barZ(1.7, 192.2, 194, { chamfer: 0.3, seg: 6 }).translate(q.x + 7 * Math.cos(d * RAD), q.y + 7 * Math.sin(d * RAD), 0)))]), M.steel);
    // Cam position sensors in the two upper bosses of each side.
    const sensors = GEARS.filter((q) => q.teeth > 40).map((q) => merge([barZ(8.6, 180, 194, { chamfer: 0.8, seg: 36 }), new THREE.BoxGeometry(9, 15, 6).translate(0, 5, 196)]).translate(q.x, q.y, 0));
    add(g, merge(sensors), M.rubber);
  }

  // ================================================================ mounts: six studs to the chassis, four to the gearbox
  {
    const g = part('mounts', vec(0, -170, 0));
    const solid = [], steel = [], section = (w, h) => [[-w, 1 - h], [1 - w, -h], [w - 1, -h], [w, 1 - h], [w, h - 1], [w - 1, h], [1 - w, h], [-w, h - 1]];
    const arm = (p, q, w0, w1, h0, h1) => solid.push(sweep(Array.from({ length: 9 }, (_, i) => vec(...p).lerp(vec(...q), i / 8)), (u) => section(w0 + (w1 - w0) * u, h0 + (h1 - h0) * u)));
    for (const k of [-1, 1]) {
      const [fx, fy, fz] = MOUNTS.front[0], [rx, ry, rz] = MOUNTS.rear[0];
      arm([k * 93, -3, 156], [k * fx, fy + 6, fz - 13], 8, 11, 6, 5); arm([k * 72, -63, 156], [k * fx, fy - 5, fz - 13], 9, 11, 5, 5);
      solid.push(slab(poly(ccw([[k * 214, -48], [k * 214, -65], [k * 262, -68], [k * 262, -58]])), 176, 184, 1));
      solid.push(barZ(16, fz - 26, fz, { hole: 6.2, chamfer: 1.2, seg: 48 }).translate(k * fx, fy, 0));
      arm([k * 86, -22, -156], [k * rx, ry + 4, rz + 14], 8, 9, 7, 6); arm([k * 66, -62, -156], [k * rx, ry - 3, rz + 14], 8, 9, 5, 6);
      solid.push(barZ(15, rz, rz + 26, { hole: 6.2, chamfer: 1.2, seg: 48 }).translate(k * rx, ry, 0));
      const stud = ([x, y, z], e) => steel.push(barZ(MOUNTS.studDia / 2, z - (e > 0 ? 34 : 26), z + (e > 0 ? 26 : 34), { chamfer: 1.2, seg: 32 }).translate(k * x, y, 0),
        new THREE.CylinderGeometry(9.5, 9.5, 8, 6).rotateX(Math.PI / 2).translate(k * x, y, z - e * 30.2));
      MOUNTS.front.forEach((p) => stud(p, 1)); MOUNTS.rear.forEach((p) => stud(p, -1));
    }
    add(g, merge(solid), M.frame, 'brackets'); add(g, merge(steel), M.steel, 'studs');
  }

  yield 'pumps';
  // ================================================================ pumps, pipes, cables and sensors
  moving.push(buildPumps(rig, crank, electric));
  if (electric) {
    moving.push(yield* ersSteps(rig, crank));
    yield 'cooling';
    buildCooling(rig);
  }
  buildPlumbing(rig);
  // Oil to and from the turbo bearings.
  {
    const g = part('oilPumps', vec(0, -60, -60));
    const mid = TURBO.compressorRear - TURBO.gap / 2 - 1, [tx, ty] = TURBO.axis;
    add(g, merge([
      pipe(route([[[tx, ty - 58, mid], [tx, ty - 105, mid], [24, 44, mid + 6], [42, 8, -232]], [[42, 8, -232], [52, -14, -212], [56, -38, -184], [56, -40, -160]]], 20), { r: 8.5, wall: 1.6, seg: 28 }),
      pipe(route([[[tx, ty + 54, mid], [tx, ty + 78, mid], [-44, ty + 78, mid], [-84, ty + 40, mid]], [[-84, ty + 40, mid], [-128, 176, mid], [-122, 40, mid + 6], [-76, -14, -200]], [[-76, -14, -200], [-70, -26, -184], [-70, -30, -176], [-70, -30, -160]]], 20), { r: 5, wall: 1.2, seg: 22 }),
    ]), M.hose, 'turboOil');
    add(g, merge([[56, -40, 11], [-70, -30, 7.6]].map(([x, y, r]) => new THREE.CylinderGeometry(r, r, 9, 6).rotateX(Math.PI / 2).translate(x, y, -166))), M.fitting);
  }
  // Front electrics: a junction box in the V with a cable to every cam sensor.
  {
    const g = part('wiring', vec(0, 330, 230));
    const cams = GEARS.filter((q) => q.teeth > 40), soft = [], ends = [];
    for (const q of cams) {
      const k = Math.sign(q.x), inner = q.id.endsWith('intake'), y = q.y + 11;
      soft.push(pipe(route([
        [[q.x, y, 197], [q.x, y + 26, 197], [q.x - k * (inner ? 14 : 30), y + (inner ? 24 : 40), 197], [q.x - k * (inner ? 34 : 60), y + (inner ? 6 : 34), 196.6]],
        [[q.x - k * (inner ? 34 : 60), y + (inner ? 6 : 34), 196.6], [q.x - k * (inner ? 60 : 96), y - (inner ? 18 : -22), 196], [k * (inner ? 92 : 80), inner ? 216 : 226, 186], [k * 47, inner ? 206 : 216, 172]],
      ], 16), { r: 2.8, wall: 0.8, side: [0, 0, 1], seg: 14 }));
      ends.push(new THREE.CylinderGeometry(4.6, 4.6, 12, 24).rotateZ(Math.PI / 2).translate(k * 43, inner ? 206 : 216, 172));
    }
    const box = new THREE.Shape();
    box.moveTo(-36, 196); for (const [x, y] of [[36, 196], [39, 199], [39, 223], [36, 226], [-36, 226], [-39, 223], [-39, 199]]) box.lineTo(x, y);
    soft.push(slab(box, 161, 183, 2));
    for (const x of [-24, -8, 8, 24]) ends.push(barZ(5.6, 183, 191, { chamfer: 0.8, seg: 30 }).translate(x, 211, 0));
    add(g, merge(soft), M.rubber, 'frontLoom'); add(g, merge(ends), M.fitting);
  }
  yield 'turbo';
  // ================================================================ turbocharger
  const [TX, TY] = TURBO.axis, ZC = TURBO.compressorRear, ZT = ZC - TURBO.gap;
  const at = (g) => g.translate(TX, TY, 0);
  const wheel = group();
  wheel.position.set(TX, TY, 0);
  {
    const R = TURBO.compressorDia / 2, H = TURBO.compressorLength;
    const cw = part('compressorWheel', vec(0, 0, 130), wheel);
    const hubR = (f) => 12 + (R - 12) * (1 - Math.cos(f)), hubZ = (f) => 3 + (H - 3) * (1 - Math.sin(f));
    const tipR = (f) => 36 + (R - 36) * (1 - Math.cos(f)), tipZ = (f) => 9.5 + (H - 9.5) * (1 - Math.sin(f));
    const prof = [[4, 0], [R, 0]];
    for (let i = 20; i >= 0; i--) { const f = (i / 20) * (Math.PI / 2); prof.push([hubR(f), hubZ(f)]); }
    prof.push([10, H + 7], [6, H + 12], [4, H + 12], [4, 0]);
    const solids = [alongZ(lathe(prof, 96))];
    for (let i = 0; i < 16; i++) {
      const from = i % 2 ? 0.34 : 0; // every second blade is a splitter
      solids.push(blade((s, t) => {
        const q = from + (1 - from) * s, f = (q * Math.PI) / 2, tt = -0.02 + 1.02 * t;
        return [hubR(f) + (tipR(f) - hubR(f)) * tt, hubZ(f) + (tipZ(f) - hubZ(f)) * tt, -0.85 * (1 - q) ** 2 * (0.6 + 0.4 * t) - 0.55 * q * q];
      }, 1.1, (i / 16) * TAU));
    }
    const geo = merge(solids);
    add(cw, geo.translate(0, 0, ZC), M.billet, 'compressorWheel');
    add(cw, new THREE.CylinderGeometry(7, 7, 7, 6).rotateX(Math.PI / 2).translate(0, 0, ZC + H + 14), M.steel);

    const RT = TURBO.turbineDia / 2, HT = TURBO.turbineLength;
    const tw = part('turbineWheel', vec(0, 0, -150), wheel);
    const hr = (f) => 13 + (RT - 13) * (1 - Math.cos(f)), hz = (f) => 3 + (HT - 3) * (1 - Math.sin(f));
    const sr = (f) => 38 + (RT - 38) * (1 - Math.cos(f)), sz = (f) => 12 + (HT - 12) * (1 - Math.sin(f));
    const tp = [[4, 0], [RT - 3, 0]];
    for (let i = 20; i >= 0; i--) { const f = (i / 20) * (Math.PI / 2); tp.push([Math.min(hr(f), RT - 3), hz(f)]); }
    tp.push([11, HT + 6], [4, HT + 8], [4, 0]);
    const ts = [alongZ(lathe(tp, 96))];
    for (let i = 0; i < 11; i++) ts.push(blade((s, t) => {
      const f = (s * Math.PI) / 2, tt = -0.02 + 1.02 * t;
      return [hr(f) + (sr(f) - hr(f)) * tt, hz(f) + (sz(f) - hz(f)) * tt, 0.8 * (1 - s) ** 2 * (0.55 + 0.45 * t)];
    }, 1.7, (i / 11) * TAU));
    // Same axial layout seen from behind: mirror in z.
    const tg = merge(ts).applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1));
    add(tw, smooth(outward(tg), 0.5).translate(0, 0, ZT), M.wheelHot, 'turbineWheel');
    add(part('turboShaft', vec(0, 0, 0), wheel), barZ(3.9, ZT - HT - 14, ZC + H + 18, { chamfer: 0.6, seg: 40 }), M.journal);
    add(part('turboShaft', vec(0, 0, 0), wheel), barZ(8, ZT + 1, ZC - 1, { hole: 4, chamfer: 0.6, seg: 48 }), M.journal);
  }
  /** Volute as a C-shaped tube that opens towards the wheel. */
  const scroll = ({ from, sweep, inner, r0, r1, z, wall }) => {
    const N = 90, K = 34, out = [], inn = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = from + sweep * u, r = r0 + (r1 - r0) * u, R = inner + r;
      const ring = (q) => Array.from({ length: K }, (_, j) => {
        const gap = Math.min(1.1, 3.4 / r) , b = Math.PI + gap + (j / (K - 1)) * (TAU - 2 * gap);
        const d = R + q * Math.cos(b);
        return vec(d * Math.cos(a), d * Math.sin(a), z + q * Math.sin(b));
      });
      out.push(ring(r)); inn.push(ring(r - wall));
    }
    return shell(out, inn, true);
  };
  const band = (r, z) => merge([
    alongZ(lathe([[r - 1, z - 5], [r + 2.5, z - 5], [r + 2.5, z + 5], [r - 1, z + 5], [r - 1, z - 5]], 96)),
    barZ(3.6, z - 6, z + 6, { seg: 24 }).translate(r + 5, 0, 0)]);
  {
    const g = part('compressorHousing', vec(0, 60, 230));
    // The outlet rises behind the inlet duct and splits; each half arches over its throttle on the way to its cooler.
    const cz = ZC + 6, big = 25, half = HOT.r, OUT = 60 * RAD, ox = TX + 91 * Math.cos(OUT), oy = TY + 91 * Math.sin(OUT);
    const neck = route([[[ox + 1.7, oy - 1, cz], [ox - 24, oy + 14, cz], [-2, 296, cz], [-2, 324, cz]]], 22);
    const arches = [-1, 1].map((k) => route([[[-2, 314, cz], [-2, 352, cz], [k * 34, 358, cz - 2], [k * 84, 347, cz - 8]], [[k * 84, 347, cz - 8], [k * 134, 336, cz - 14], [k * 162, 312, cz - 18], [k * HOT.end[0], HOT.end[1], HOT.end[2]]]], 24));
    const contour = [];
    for (let i = 0; i <= 16; i++) { const f = (i / 16) * (Math.PI / 2); contour.push([36.6 + (53 - 36.6) * (1 - Math.cos(f)), ZC + 10.2 + 22.5 * (1 - Math.sin(f))]); }
    const body = lathe([...contour, [68, ZC + 10.2], [68, ZC + 15], [57, ZC + 18], [47, ZC + 27], [44, ZC + 33], [44, ZC + 46], [40.5, ZC + 46], [38, ZC + 38], contour[0]], 120);
    const plate = lathe([[9, ZC - 1.2], [68, ZC - 1.2], [72, ZC - 3], [72, ZC - 9], [46, ZC - 11], [9, ZC - 11], [9, ZC - 1.2]], 120);
    const list = [at(alongZ(body)), at(alongZ(plate)), at(scroll({ from: OUT + 0.12, sweep: TAU - 0.12, inner: 66, r0: 7, r1: big, z: cz, wall: 2.6 }))];
    // A pressed cap closes the neck where the two halves leave it.
    const cap = (r) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * (Math.PI / 2); return [r * Math.cos(a), 323 + r * Math.sin(a)]; });
    list.push(lathe([...cap(big), ...cap(big - 2.4).reverse(), [big, 323]], 56).translate(-2, 0, cz));
    list.push(pipe(neck, { r: big, wall: 2.6 }), ...arches.map((q) => pipe(q, { r: half, wall: 2.2 })));
    add(g, merge(list), M.cast, 'compressorHousing');
    add(g, at(band(44, ZC + 42)), M.steel);
    const mouthAt = (q, a, b, r, wall) => { const out = q.at(-1), away = out.clone().sub(q.at(-3)).normalize(), p = (d) => out.clone().addScaledVector(away, d).toArray(); return pipe(route([[p(a), p(b)]]), { r, wall }); };
    add(g, merge(arches.flatMap((q) => [mouthAt(q, -7, -2, half + 5, 1.6), mouthAt(q, 19, 24, half + 5, 1.6)])), M.steel);
    add(g, merge(arches.map((q) => mouthAt(q, -12, 26, half + 3.5, 3.2))), M.rubber);
    // The inlet duct comes down behind the plenum, flat and wide, dips into the V and turns round into the wheel.
    const e = part('compressorInlet', vec(0, 200, 120));
    const zd = -178, duct = route([[[TX, TY, ZC + 42], [TX, TY, zd + 14], [TX, TY + 12, zd + 9], [TX, TY + 66, zd]], [[TX, TY + 66, zd], [TX, TY + 110, zd - 0.5], [TX, TY + 150, zd], [TX, TY + 236, zd]]], 40);
    const flat = (u) => { const q = Math.min(1, u / 0.5); return q * q * (3 - 2 * q); }, bendEnd = 0.5;
    add(e, pipe(duct, { r: (u) => 42 - 22 * flat(u / bendEnd), spread: (u) => 44 * flat(u / bendEnd), wall: 2, side: [1, 0, 0], seg: 64 }), M.carbon);
    add(e, pipe(duct.slice(-2), { r: 23, spread: () => 44, wall: 4, side: [1, 0, 0], seg: 64 }), M.carbon);
  }
  {
    const g = part('bearingHousing', vec(0, 0, 40));
    const z0 = ZT + 9, z1 = ZC - 11.5;
    add(g, at(alongZ(lathe([[8.2, z0], [58, z0], [58, z0 + 5], [40, z0 + 8], [31, z0 + 14], [30, z1 - 16], [34, z1 - 11], [46, z1 - 6], [46, z1], [8.2, z1], [8.2, z0]], 96))), M.castIron);
    const mid = (z0 + z1) / 2;
    add(g, merge([
      at(new THREE.CylinderGeometry(9, 11, 22, 36).translate(0, 36, mid)), at(new THREE.CylinderGeometry(13, 11, 26, 36).translate(0, -38, mid)),
    ]), M.castIron);
    add(g, merge([at(hex(8, 46, 55).translate(0, 0, mid)), at(hex(11, -60, -50).translate(0, 0, mid))]), M.steel);
    add(g, merge([at(band(58, z0 + 2)), at(band(46, z1 - 1))]), M.steel);
  }
  // Both halves of the volute swirl the same way, so one bank enters at the top and the other at the bottom, each from its own side.
  const mouth = 23, ENTRY = { right: 60 * RAD, left: 240 * RAD };
  const entry = (bank, back) => { const a = ENTRY[bank]; return [TX + 83 * Math.cos(a) + back * Math.sin(a), TY + 83 * Math.sin(a) - back * Math.cos(a), ZT - 6]; };
  {
    const g = part('turbineHousing', vec(0, 0, -260));
    const cz = ZT - 6;
    const contour = [];
    for (let i = 0; i <= 16; i++) { const f = (i / 16) * (Math.PI / 2); contour.push([38.7 + (48.2 - 38.7) * (1 - Math.cos(f)), ZT - 12.8 - 24.8 * (1 - Math.sin(f))]); }
    const body = lathe([...contour, [62, ZT - 12.8], [62, ZT - 18], [53, ZT - 22], [46, ZT - 34], [45, ZT - 58], [50, ZT - 58], [50, ZT - 63], [41, ZT - 63], [39.5, ZT - 46], contour[0]], 120);
    const plate = lathe([[49.5, ZT + 3], [62, ZT + 0.6], [62, ZT + 9], [58.2, ZT + 9], [49.5, ZT + 9], [49.5, ZT + 3]], 120);
    const list = [at(alongZ(body)), at(alongZ(plate))];
    for (const from of Object.values(ENTRY)) list.push(at(scroll({ from, sweep: Math.PI - 0.1, inner: 60, r0: mouth, r1: 7, z: cz, wall: 3 })));
    for (const bank of ['right', 'left']) list.push(pipe(route([[entry(bank, 0), entry(bank, 20)]]), { r: mouth, wall: 3 }));
    add(g, merge(list), M.castIron, 'turbineHousing');
  }
  // Pipes from each bank's collector into its half of the volute.
  const cz = ZT - 6;
  {
    const tail = part('tailpipe', vec(0, 0, -400));
    add(tail, at(pipe(route([[[0, 0, ZT - 63], [0, 0, ZT - 100]], [[0, 0, ZT - 100], [0, 0, ZT - 137]]]), { r: (u) => 45 + 11 * Math.min(1, u * 2.2), wall: 1.6, side: [1, 0, 0], seg: 64 })), M.inconel, 'tailpipe');
    add(tail, at(band(50, ZT - 61)), M.steel);
    for (const bank of ['right', 'left']) {
      const k = bank === 'right' ? 1 : -1;
      const g = part('exhaustHeaders', vec(k * 110, -40, -150));
      const [x, y, z] = toEngine(bank, [...HEAD_PIPE, -222 - k * V6.rodOffset]);
      const end = entry(bank, 19), near = entry(bank, 82);
      const legs = k > 0
        ? [[[x, y, z], [x, y, cz - 2], [x + 5, y + 66, cz], [x, y + 112, cz]], [[x, y + 112, cz], [x - 5, y + 158, cz], near, end]]
        : [[[x, y, z], [x, y, cz - 2], [x - 6, y + 48, cz], [x + 6, y + 82, cz]], [[x + 6, y + 82, cz], [x + 20, y + 122, cz], near, end]];
      const pts = route(legs, 40);
      add(g, pipe(pts, { r: 23.6, wall: 1.7, side: [0, 1, 0.01], seg: 48 }), M.inconel, `secondary:${bank}`);
      add(g, pipe(pts.slice(1, -9).filter((_, i) => i % 2 === 0), { r: 25.4, wall: 0.7, side: [0, 1, 0.01], seg: 64, skin: foilSkin(7 + k) }), M.foil, `foil:${bank}`);

      // One lambda sensor per bank, just behind the collector.
      const p0 = pts[7], aim = new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(k * 0.96, 0.28, 0).normalize()), sit = (geo) => geo.applyQuaternion(aim).translate(p0.x, p0.y, p0.z);
      add(g, sit(merge([lathe([[0, 22], [9, 22], [9, 28], [0, 28]], 32), hex(8, 28, 35), lathe([[0, 35], [6, 35], [6, 56], [4.4, 58], [0, 58]], 32)])), M.steel, `lambda:${bank}`);
      const tip = p0.clone().add(vec(0, 57, 0).applyQuaternion(aim));
      add(part('wiring', vec(k * 240, 40, -140)), tube([tip.toArray(), [tip.x + k * 14, tip.y + 4, tip.z + 6], [k * 263, 72, -190], [k * 265, 76, -160], [k * 274, 99, -130], [k * 270, 124, -118], [k * 261.5, 132.8, -112 - k * V6.rodOffset]], 2.6, { wall: 0.8 }), M.rubber, 'lambdaCable');

      // Wastegate on this bank: a poppet valve that lets gas bypass the turbine.
      const w = part('wastegates', vec(k * 150, 30, -260));
      const tap = pts.find((p) => p.y > (k > 0 ? 82 : 122)), gate = wastegate(k), seat = vec(...gate.seat);
      const join = vec(TX + k * 46, TY - k * 18, ZT - 112);
      add(w, merge([
        pipe(route([[tap.toArray(), [tap.x - k * 4, tap.y, tap.z - 34], [seat.x, seat.y - 4, seat.z + 36], [seat.x, seat.y, seat.z]]], 24), { r: 13, wall: 1.5, side: [0, 1, 0] }),
        pipe(route([[seat.toArray(), [seat.x, seat.y, seat.z - 26], [join.x + k * 32, join.y - k * 10, join.z + 10], join.toArray()]], 24), { r: 13, wall: 1.5, side: [0, 1, 0] }),
      ]), M.inconel);
      const up = new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(...gate.dir));
      const can = (geo) => geo.applyQuaternion(up).translate(seat.x, seat.y, seat.z);
      add(w, can(lathe([[0, -17], [15, -17], [18, -10], [18, 16], [23, 18], [23, 22], [0, 22]], 64)), M.castIron);
      const fins = [[0, 22]];
      for (let i = 0; i < 4; i++) fins.push([26, 22 + i * 6], [26, 24.5 + i * 6], [21, 24.5 + i * 6], [21, 28 + i * 6]);
      fins.push([25, 46], [25, 54], [18, 60], [0, 60]);
      add(w, can(lathe(fins, 64)), M.billet);
      add(w, can(hex(6, 60, 68)), M.steel);
    }
  }

  function pose(deg) {
    crank.rotation.z = -deg * RAD;
    for (const cam of camshafts) cam.rotation.z = camAngle(deg) * RAD;
    for (const { g, spec } of gears) g.rotation.z = (spec.phase - spec.turn * deg) * RAD;
    wheel.rotation.z = TURBO.crankRatio * deg * RAD;
    for (const move of moving) move(deg);
    flames.begin();
    for (const c of cylinders) {
      const a = cycleAngle(c.id, deg), rad = a * RAD;
      c.rod.position.set(c.s * crankRadius * Math.sin(rad), crankRadius * Math.cos(rad), 0);
      c.rod.rotation.z = c.s * rodAngle(a) * RAD;
      c.piston.position.y = pinHeight(a);
      for (const v of c.valves) {
        v.move.position.y = -valveLift(v.kind, a);
        v.finger.rotation.z = followerPose(v.kind, a).angle * RAD;
      }
      c.gas(a, rig.exploded() < 0.02);
    }
    place();
  }
  return { root, parts, pose, setExplode: rig.setExplode, setFlame: flames.set };
}

/** The same, all at once. */
export function buildV6(options) {
  const steps = v6Steps(options);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
