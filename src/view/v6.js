// The whole V6 with turbo and exhaust, assembled from closed solids so it can be cut anywhere.
import * as THREE from 'three';
import { SPEC, RAD, crankRadius, roofHeight, sideOf } from '../core/spec.js';
import { pinHeight, rodAngle, valveLift } from '../core/kinematics.js';
import { TRAIN, camAngle, followerPose } from '../core/cam.js';
import { V6, CYLINDERS, GEARS, GEAR_MODULE, TURBO, cycleAngle, toEngine } from '../core/v6.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, alongZ, barZ, slab, poly, circlePath, hex, grid, merge, smooth, outward, facing, shell, sweep, route, pipe, blade } from './shapes.js';
import { createRig, vec } from './rig.js';
import { createFlames } from './flame.js';
import * as P from './pieces.js';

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

export function buildV6() {
  const rig = createRig('ApexV6');
  const { root, parts, part, add, place } = rig;
  const fill = (g, entries) => { for (const [geo, m, name] of entries) add(g, geo, m, name); };
  const group = (parent = root) => { const g = new THREE.Group(); parent.add(g); return g; };
  const boltsY = (list, r, y0, y1) => merge(list.flatMap(([x, z]) => [
    hex(r, y0 + 1.2, y1).translate(x, 0, z), new THREE.CylinderGeometry(r * 1.35, r * 1.35, 1.4, 28).translate(x, y0 + 0.7, z)]));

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
    steel.push(barZ(13.5, 162, 188, { hole: 6, chamfer: 1 }), barZ(31, -174, -162.5, { hole: 12, chamfer: 1 }));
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
    const cast = [slab(poly(ccw(u)), -161, 161), slab(poly(ccw(valley)), -161, 161)];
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
      cast.push(new THREE.BoxGeometry(17, 9, 322).translate(s * 95, -28, 0));
      cast.push(barZ(8, -158, 158, { chamfer: 2, seg: 36 }).translate(s * 86, -52, 0));
    }
    add(g, merge(cast), M.cast); add(g, merge(shells), M.bearing);
    const studs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) studs.push([s * 98, -148 + i * 37]);
    add(g, boltsY(studs, 4.2, -23.5, -17), M.bolt);
  }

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
  const cylinders = [], camshafts = [];
  for (const bank of ['right', 'left']) {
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
      cast.push(pipe(route([[[W - 2, 116, 132], [W + 20, 116, 132], [W + 24, 116, 136], [W + 24, 116, 160]]], 14), { r: 12, wall: 2.4, side: [0, 1, 0] }));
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
          caps.push(barZ(12.1, z0 + 1, z1 - 1, { chamfer: 1, seg: 48 }).translate(x, 199, 0));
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
      const list = [wrap(-LEN, LEN, -2.3, 0), slab(end, LEN - 3, LEN + 0.5, 0.6), slab(end, -LEN - 0.5, -LEN + 3, 0.6)];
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
      for (const k of [-1, 1]) for (let i = 0; i < 8; i++) lugs.push([k * 87, -140 + i * 40]);
      for (const [x, z] of lugs) list.push(new THREE.CylinderGeometry(6.4, 6.4, 4, 28).translate(x, 238, z));
      for (const z of [-50.5, 50.5]) for (const x of [-7, 10]) long.push([x, z]);
      for (const kind of ['intake', 'exhaust']) caps.push(barZ(20, -LEN - 4.5, -LEN - 0.3, { chamfer: 1.2, seg: 64 }).translate(...camCentre(kind), 0));
      add(g, merge([...list, ...caps]), M.cover);
      add(g, merge([boltsY(lugs, 3.2, 240, 246), boltsY(long, 3, VALLEY + 1.6, VALLEY + 6)]), M.steel);
    }
    // ---- coil covers, one over each plug
    {
      const g = part('coilCovers', along(0, 610), B);
      const box = (w, l, y0, y1, r, bevel) => {
        const p = [];
        for (const [cx, cy, a0] of [[w - r, l - r, 0], [r - w, l - r, 90], [r - w, r - l, 180], [w - r, r - l, 270]])
          for (let i = 0; i <= 6; i++) { const a = (a0 + i * 15) * RAD; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
        return slab(poly(p), y0, y1, bevel).applyMatrix4(FLIP_Z);
      };
      const lids = [], studs = [], plugs = [];
      for (const z of ROWS) {
        lids.push(box(14.6, 31, VALLEY + 0.4, VALLEY + 4, 5, 0.7).translate(1.4, 0, z), box(15.6, 22, VALLEY + 3, VALLEY + 21, 4, 2.4).translate(1.4, 0, z));
        for (const k of [-1, 1]) studs.push([1.4, z + k * 26.5]);
        plugs.push(new THREE.BoxGeometry(9, 8, 7).translate(1.4, VALLEY + 10, z - 25));
      }
      add(g, merge([...lids, ...plugs]), M.carbon, 'coilCovers');
      add(g, boltsY(studs, 2.8, VALLEY + 4, VALLEY + 8), M.steel);
    }
    // ---- side frame: two machined rails that run to one mount behind the head
    {
      const g = part('sideFrames', along(210, 430), B);
      const channel = (w, h, d) => [[-w, 1 - h], [1 - w, -h], [w - 1, -h], [w, 1 - h], [w, h - 1], [w - 1, h], [w - 2.6, h], [w - 3.6, h - d], [3.6 - w, h - d], [2.6 - w, h], [1 - w, h], [-w, h - 1]];
      const UP = { top: [0.25, 1, 0], low: [1, 0.35, 0] }, APEX = [47, 305, -220], TOP = [[-57, 347, 146], [-34, 342.6, -160]], LOW = [[97.4, 259, 146], [88, 285, -160]];
      const line = (p, q, n = 6) => Array.from({ length: n + 1 }, (_, i) => vec(...p).lerp(vec(...q), i / n));
      const rail = ([p, q], up, w0, w1) => sweep([...line(p, q, 10), ...line(q, APEX, 5).slice(1)], (u) => channel(w0 + (w1 - w0) * u, 5.6, 3.2), up);
      const solid = [rail(TOP, UP.top, 12, 9), rail(LOW, UP.low, 15, 9)];
      // Arched ties over the cover at both ends.
      const tie = (z0, z1, high, low) => {
        const inner = hood(3).filter(([x, y]) => (x < 0 ? x > high[0] - 5 : y > 262));
        const out = [[low[0] + 7, low[1] - 8], [low[0] + 7, low[1] + 10], [84, 306], [66, 334], [44, 346], [high[0] + 20, high[1] + 6], [high[0] - 7, high[1] + 6], [high[0] - 9, high[1] - 2], [high[0] - 7, Math.max(high[1] - 12, 334.5)]];
        const s = poly(ccw([...out, ...inner.reverse()]));
        return slab(s, z0, z1, 1.2);
      };
      solid.push(tie(139, 151, TOP[0], LOW[0]), tie(-148, -136, TOP[1], LOW[1]));
      // Web behind the head with a window, and the mounts.
      const boss = (p, r, z0, z1) => barZ(r, p[2] + z0, p[2] + z1, { hole: 5.2, chamfer: 1, seg: 48 }).translate(p[0], p[1], 0);
      solid.push(boss(APEX, 20, -14, 12), boss(LOW[0], 15.5, -24, 6), boss(TOP[0], 12, -22, 6));
      // Strut that closes a triangular window in front of the rear mount.
      const [hi, lo] = [TOP[1], LOW[1]].map((p) => vec(...p).lerp(vec(...APEX), 0.42).toArray());
      const flat = vec(...hi).sub(vec(...APEX)).cross(vec(...lo).sub(vec(...APEX))).normalize().toArray();
      solid.push(sweep(line(...[0.06, 0.94].map((u) => vec(...hi).lerp(vec(...lo), u).toArray()), 4), () => channel(6, 3, 1.6), flat));
      // Bosses in the channels, where the rails are bolted to the head.
      const heads = [];
      for (const [[p, q], up] of [[TOP, UP.top], [LOW, UP.low]]) for (const u of [0.2, 0.5, 0.8]) {
        const c = vec(...p).lerp(vec(...q), u), turn = new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(...up).normalize());
        const put = (geo) => geo.applyQuaternion(turn).translate(c.x, c.y, c.z);
        solid.push(put(lathe([[0, 0], [8, 0], [8, 5], [7.2, 5.8], [0, 5.8]], 40)));
        heads.push(put(merge([hex(3.8, 5.8, 10.4), new THREE.CylinderGeometry(5.2, 5.2, 1.2, 28).translate(0, 6.2, 0)])));
      }
      add(g, merge(solid), M.frame, 'sideFrames');
      const bolt = (p, r, z0, z1) => new THREE.CylinderGeometry(r, r, z1 - z0, 6).rotateX(Math.PI / 2).translate(p[0], p[1], p[2] + (z0 + z1) / 2);
      add(g, merge([bolt(APEX, 7.5, -20, -13), bolt(LOW[0], 7, 5, 11), bolt(TOP[0], 6.4, 5, 8), ...heads]), M.steel);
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
      cylinders.push({ ...c, s, rod, piston, valves, gas: flames.add(cyl) });
    }

    // ---- intake runners into the plenum
    {
      const g = part('intakeRunners', along(-60, 330), B);
      const X = 56, Y = 276, end = [(X - Y) * C45, (X + Y) * C45];
      const run = ROWS.map((z) => pipe(route([[[-W, IN_EXIT.y, z], [-W - 40, IN_EXIT.y, z], [end[0] + 44 * C45, end[1] - 44 * C45, z], [...end, z]]], 34), {
        r: (u) => 17.4 + 7.6 * u + 9 * Math.max(0, (u - 0.86) / 0.14) ** 2, wall: 1.9, spread: (q) => 17.4 * (1 - q) ** 1.5, seg: 48,
      }));
      add(g, merge(run), M.billet, 'runners');
    }
    // ---- exhaust header of this bank: three pipes nested against the block, wrapped in foil
    {
      const g = part('exhaustHeaders', along(170, 60, -30), B);
      const R = 17.5, zc = -196, port = W + 14;
      const lanes = [
        { at: [89, 114], bend: [[122, EX_EXIT.y, 100], [89, 114, 104], [89, 114, 10]] },
        { at: [98, 157], bend: [[124, EX_EXIT.y, 0], [98, 157, -6], [98, 157, -68]] },
        { at: [107, EX_EXIT.y], bend: [[92, EX_EXIT.y, -101], [107, EX_EXIT.y, -114], [107, EX_EXIT.y, -138]] },
      ];
      const tubes = [], flanges = [], foil = [];
      let lane;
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
        lane = run;
        // Both port halves blend into one round pipe over the first 48 mm.
        const gone = [0];
        for (let k = 1; k < run.length; k++) gone.push(gone[k - 1] + run[k].distanceTo(run[k - 1]));
        const neck = (d) => { const q = Math.min(1, d / 48); return 16 * (1 - q * q * (3 - 2 * q)); };
        tubes.push(pipe(run, { r: (u) => R - 1.5 * neck(gone[Math.round(u * (run.length - 1))]) / 16, wall: 1.5, spread: (u) => neck(gone[Math.round(u * (run.length - 1))]) }));
        const from = 4, wrapped = run.slice(from, -8);
        foil.push(pipe(wrapped, { r: (u) => R + 1.6 + 2.6 * Math.min(1, u * 9), wall: 0.7, seg: 56, skin: foilSkin(i), spread: (u) => neck(gone[from + Math.round(u * (wrapped.length - 1))]) }));
      });
      tubes.push(pipe(route([[[...HEAD_PIPE, zc + 14], [...HEAD_PIPE, zc - 26]]]), { r: (u) => 27.4 - 3.4 * u * u * (3 - 2 * u), wall: 1.8, side: [0, 1, 0] }));
      // One more layer of foil gathers the three pipes into a single body.
      const reach = (z) => { const i = lane.findIndex((p) => p.z <= z); return i < 0 ? 0.2 * 44 : Math.hypot(lane[i].x - HEAD_PIPE[0], lane[i].y - HEAD_PIPE[1]); };
      const gather = Array.from({ length: 19 }, (_, k) => vec(...HEAD_PIPE, -146 - (k / 18) * (-146 - zc + 19)));
      foil.push(pipe(gather, {
        r: (u) => 22.8 + 2.6 * Math.min(1, u * 7) + 1.8 * Math.sin(Math.PI * u) + 2.6 * u, wall: 0.8, seg: 72,
        side: [9, 43, 0], spread: (u) => reach(-146 - u * (-146 - zc + 19)) * (1 - Math.max(0, (u - 0.7) / 0.3) ** 2), skin: foilSkin(5),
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

  // ================================================================ plenum
  {
    const g = part('plenum', vec(0, 420, 0));
    const box = (w, y0, y1, r) => {
      const p = [];
      for (const [cx, cy, a0] of [[w - r, y1 - r, 0], [-w + r, y1 - r, 90], [-w + r, y0 + r, 180], [w - r, y0 + r, 270]])
        for (let i = 0; i <= 12; i++) { const a = (a0 + (i / 12) * 90) * RAD; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return p;
    };
    const ring = poly(box(106, 254, 344, 34));
    ring.holes.push(loopPath(box(103, 257, 341, 31)));
    add(g, merge([slab(ring, -156, 156), slab(poly(box(106, 254, 344, 34)), 155, 160, 2.2), slab(poly(box(106, 254, 344, 34)), -160, -155, 2.2)]), M.carbon);
    // Charge-air inlet, capped off until the charge cooler arrives.
    add(g, pipe(route([[[0, 300, 157], [0, 300, 172]]]), { r: 34, wall: 3, side: [1, 0, 0] }), M.carbon);
    add(g, merge([pipe(route([[[0, 300, 164], [0, 300, 170]]]), { r: 36, wall: 2, side: [1, 0, 0] })]), M.steel);
  }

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
    const cz = ZC + 6, big = 25;
    const contour = [];
    for (let i = 0; i <= 16; i++) { const f = (i / 16) * (Math.PI / 2); contour.push([36.6 + (53 - 36.6) * (1 - Math.cos(f)), ZC + 10.2 + 22.5 * (1 - Math.sin(f))]); }
    const body = lathe([...contour, [68, ZC + 10.2], [68, ZC + 15], [57, ZC + 18], [47, ZC + 30], [44, ZC + 40], [44, ZC + 62], [40.5, ZC + 62], [38, ZC + 44], contour[0]], 120);
    const plate = lathe([[9, ZC - 1.2], [68, ZC - 1.2], [72, ZC - 3], [72, ZC - 9], [46, ZC - 11], [9, ZC - 11], [9, ZC - 1.2]], 120);
    const list = [at(alongZ(body)), at(alongZ(plate)), at(scroll({ from: Math.PI / 2 + 0.12, sweep: TAU - 0.12, inner: 66, r0: 7, r1: big, z: cz, wall: 2.6 }))];
    list.push(pipe(route([[[TX + 1, TY + 66 + big, cz], [TX - 118, TY + 66 + big, cz]]]), { r: big, wall: 2.6 }));
    add(g, merge(list), M.cast, 'compressorHousing');
    add(g, at(band(44, ZC + 57)), M.steel);
    add(g, pipe(route([[[TX - 112, TY + 66 + big, cz], [TX - 119, TY + 66 + big, cz]]]), { r: big + 4, wall: 3.6 }), M.steel);
    // Inlet elbow up towards the roof intake.
    const e = part('compressorInlet', vec(0, 200, 200));
    add(e, pipe(route([[[TX, TY, ZC + 58], [TX, TY, ZC + 124], [TX, TY + 10, ZC + 126], [TX, TY + 84, ZC + 126]], [[TX, TY + 84, ZC + 126], [TX, TY + 205, ZC + 126]]], 40), { r: 42, wall: 2, side: [1, 0, 0], seg: 56 }), M.carbon);
  }
  {
    const g = part('bearingHousing', vec(0, 0, 40));
    const z0 = ZT + 9, z1 = ZC - 11.5;
    add(g, at(alongZ(lathe([[8.2, z0], [58, z0], [58, z0 + 5], [40, z0 + 8], [31, z0 + 20], [30, z1 - 22], [34, z1 - 12], [46, z1 - 6], [46, z1], [8.2, z1], [8.2, z0]], 96))), M.castIron);
    const mid = (z0 + z1) / 2;
    add(g, merge([
      at(new THREE.CylinderGeometry(9, 11, 22, 36).translate(0, 36, mid)), at(new THREE.CylinderGeometry(13, 11, 26, 36).translate(0, -38, mid)),
    ]), M.castIron);
    add(g, merge([at(hex(8, 46, 55).translate(0, 0, mid)), at(hex(11, -60, -50).translate(0, 0, mid))]), M.steel);
    add(g, merge([at(band(58, z0 + 2)), at(band(46, z1 - 1))]), M.steel);
  }
  const mouth = 23;
  {
    const g = part('turbineHousing', vec(0, 0, -260));
    const cz = ZT - 6;
    const contour = [];
    for (let i = 0; i <= 16; i++) { const f = (i / 16) * (Math.PI / 2); contour.push([38.7 + (48.2 - 38.7) * (1 - Math.cos(f)), ZT - 12.8 - 24.8 * (1 - Math.sin(f))]); }
    const body = lathe([...contour, [62, ZT - 12.8], [62, ZT - 18], [53, ZT - 22], [46, ZT - 34], [45, ZT - 58], [50, ZT - 58], [50, ZT - 63], [41, ZT - 63], [39.5, ZT - 46], contour[0]], 120);
    const plate = lathe([[49.5, ZT + 3], [62, ZT + 0.6], [62, ZT + 9], [58.2, ZT + 9], [49.5, ZT + 9], [49.5, ZT + 3]], 120);
    const list = [at(alongZ(body)), at(alongZ(plate))];
    for (const from of [0, Math.PI]) list.push(at(scroll({ from, sweep: Math.PI - 0.1, inner: 60, r0: mouth, r1: 7, z: cz, wall: 3 })));
    for (const k of [-1, 1]) list.push(pipe(route([[[TX + k * 83, TY, cz], [TX + k * 83, TY - k * 20, cz]]]), { r: mouth, wall: 3 }));
    add(g, merge(list), M.castIron, 'turbineHousing');
  }
  // Pipes from each bank's collector into its half of the volute.
  const cz = ZT - 6;
  {
    const tail = part('tailpipe', vec(0, 0, -400));
    add(tail, at(pipe(route([[[0, 0, ZT - 63], [0, 0, ZT - 110]], [[0, 0, ZT - 110], [0, 0, ZT - 250]]]), { r: (u) => 45 + 11 * Math.min(1, u * 2.2), wall: 1.6, side: [1, 0, 0], seg: 64 })), M.inconel, 'tailpipe');
    add(tail, at(band(50, ZT - 61)), M.steel);
    for (const bank of ['right', 'left']) {
      const k = bank === 'right' ? 1 : -1;
      const g = part('exhaustHeaders', vec(k * 110, -40, -150));
      const [x, y, z] = toEngine(bank, [...HEAD_PIPE, -222 - k * V6.rodOffset]);
      const end = [TX + k * 83, TY - k * 19, cz];
      const legs = k > 0
        ? [[[x, y, z], [x, y, z - 120], [end[0], end[1] - 135, cz], end]]
        : [[[x, y, z], [x, y, z - 90], [x - 6, y + 40, cz + 6], [x + 14, TY + 10, cz]], [[x + 14, TY + 10, cz], [x + 26, TY + 88, cz], [end[0], TY + 112, cz], end]];
      const pts = route(legs, 40);
      add(g, pipe(pts, { r: 23.6, wall: 1.7, side: [0, 1, 0.01], seg: 48 }), M.inconel, `secondary:${bank}`);
      add(g, pipe(pts.slice(1, -5).filter((_, i) => i % 2 === 0), { r: 25.4, wall: 0.7, side: [0, 1, 0.01], seg: 64, skin: foilSkin(7 + k) }), M.foil, `foil:${bank}`);

      // Wastegate on this bank: a poppet valve that lets gas bypass the turbine.
      const w = part('wastegates', vec(k * 150, 30, -260));
      const tap = pts[Math.round(pts.length * (k > 0 ? 0.72 : 0.42))];
      const seat = vec(TX + k * 128, k > 0 ? TY - 58 : TY + 6, ZT - 92);
      const join = vec(TX + k * 47, TY - (k > 0 ? 12 : -6), ZT - 160);
      add(w, merge([
        pipe(route([[tap.toArray(), [tap.x, tap.y, tap.z - 40], [seat.x, seat.y - 12, seat.z + 34], [seat.x, seat.y, seat.z]]], 24), { r: 13, wall: 1.5, side: [0, 1, 0] }),
        pipe(route([[seat.toArray(), [seat.x, seat.y, seat.z - 34], [join.x + k * 34, join.y, join.z + 22], join.toArray()]], 24), { r: 13, wall: 1.5, side: [0, 1, 0] }),
      ]), M.inconel);
      const up = new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), vec(k * 0.8, k > 0 ? -0.6 : 0.6, 0).normalize());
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
