// Builds one cylinder from the core dimensions and poses it for a crank angle.
import * as THREE from 'three';
import { SPEC, RAD, crankRadius, roofHeight, sideOf } from '../core/spec.js';
import { pinHeight, rodAngle, valveLift } from '../core/kinematics.js';
import { TRAIN, camAngle, followerPose } from '../core/cam.js';
import { MATERIALS as M } from './materials.js';
import { barZ, slab, poly, circlePath, hex, grid, sector } from './shapes.js';
import { createRig, vec } from './rig.js';
import { createFlames } from './flame.js';
import { rodPieces, shellPieces, pistonPieces, ringPieces, pistonPinPieces, valvePieces, retainerPieces, potPieces, seatPieces, fingerPieces, lobeShape, gearGeometry, plugPieces, injectorPieces } from './pieces.js';

const HEAD_CUT = -SPEC.intake.z; // the head is sectioned through the rear valves
const BACK = -50.5; // half the bore spacing

export function buildEngine() {
  const rig = createRig('ApexCylinder');
  const { root, parts, part, add, place } = rig;
  const fill = (g, entries) => { for (const [geo, m, name] of entries) add(g, geo, m, name); };

  // ---- crankshaft
  const crank = new THREE.Group();
  root.add(crank);
  const crankG = part('crankshaft', vec(0, -70, 0), crank);
  const webShape = new THREE.Shape();
  webShape.absarc(0, 0, 58, 207 * RAD, 333 * RAD, false);
  webShape.lineTo(33, -4);
  webShape.lineTo(27.5, crankRadius);
  webShape.absarc(0, crankRadius, 27.5, 0, Math.PI, false);
  webShape.lineTo(-33, -4);
  webShape.closePath();
  add(crankG, slab(webShape, 9.6, 22, 2.4, 48), M.crank);
  add(crankG, slab(webShape, -22, -9.6, 2.4, 48), M.crank);
  const pinR = SPEC.crankPinDia / 2, mainR = SPEC.mainJournalDia / 2;
  add(crankG, barZ(pinR, -10, 10, { chamfer: 0.2 }).translate(0, crankRadius, 0), M.journal);
  add(crankG, barZ(mainR, 21.5, 42, { hole: 7, chamfer: 1 }), M.journal);
  add(crankG, barZ(mainR, -42, -21.5, { hole: 7, chamfer: 1 }), M.journal);
  add(crankG, barZ(16, 41, 56, { hole: 7, chamfer: 1 }), M.crank);
  for (const x of [-27, 27]) {
    add(crankG, barZ(9.5, 21, 22.5, { chamfer: 0.5 }).translate(x, -35, 0), M.steel);
    add(crankG, barZ(9.5, -22.5, -21, { chamfer: 0.5 }).translate(x, -35, 0), M.steel);
  }
  add(crankG, barZ(5.5, 21, 22.3, { hole: 3 }).translate(0, crankRadius, 0), M.bolt);

  // ---- connecting rod, origin on the crank pin; piston, origin on the pin axis
  const rod = new THREE.Group(), piston = new THREE.Group();
  root.add(rod, piston);
  fill(part('rod', vec(0, -8, 0), rod), rodPieces());
  fill(part('bearings', vec(0, -8, 45), rod), shellPieces());
  fill(part('piston', vec(0, 40, 0), piston), pistonPieces(150, 288));
  fill(part('rings', vec(0, 62, 0), piston), ringPieces());
  fill(part('pistonPin', vec(0, 40, 75), piston), pistonPinPieces());

  // ---- cylinder block and liner, cut at Z = 0
  const linerG = part('liner', vec(0, 0, -70));
  const lin = (r1, y0, y1) => add(linerG, sector(40, r1, 0, Math.PI, y0, y1), M.liner);
  lin(43.5, 79, 162);
  lin(47, 162, 168);
  const face = (g, x0, x1, y0, y1, z = 0.06) =>
    add(g, new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z), M.cut);
  for (const s of [-1, 1]) {
    const f = (a, b, y0, y1) => face(linerG, Math.min(s * a, s * b), Math.max(s * a, s * b), y0, y1);
    f(40, 43.5, 79, 162); f(40, 47, 162, 168);
  }
  const blockG = part('block', vec(0, 0, -130));
  const W = 57;
  const layer = (hole, y0, y1) => {
    const s = new THREE.Shape();
    s.moveTo(hole, 0); s.lineTo(W, 0); s.lineTo(W, -BACK); s.lineTo(-W, -BACK); s.lineTo(-W, 0); s.lineTo(-hole, 0);
    s.absarc(0, 0, hole, Math.PI, 0, true);
    add(blockG, slab(s, y0, y1, 0, 64).rotateX(-Math.PI / 2), M.cast);
    for (const k of [-1, 1]) face(blockG, Math.min(k * hole, k * W), Math.max(k * hole, k * W), y0, y1, 0.05);
  };
  layer(43.6, 84, 98); layer(49.5, 98, 154); layer(43.6, 154, 162); layer(47.1, 162, 168);
  for (const s of [-1, 1]) for (const y of [104, 122, 140])
    add(blockG, new THREE.BoxGeometry(3, 5, 46).translate(s * (W + 1.2), y, -26), M.cast);
  const bulk = poly([[-W, 84], [W, 84], [W - 2, 60], [47, 14], [36, -42], [-36, -42], [-47, 14], [-W + 2, 60]].reverse());
  bulk.holes.push(circlePath(0, 0, 24.6));
  add(blockG, slab(bulk, -41, -24, 1.5), M.cast);
  add(blockG, barZ(24.7, -41.2, -23.8, { hole: mainR + 0.04, chamfer: 0.3 }), M.bearing);
  for (const x of [-32, 32]) {
    add(blockG, hex(6, -48, -42).translate(x, 0, -32.5), M.bolt);
    add(blockG, new THREE.CylinderGeometry(8, 8, 1.4, 40).translate(x, -42.3, -32.5), M.steel);
  }

  // ---- cylinder head, cut through the rear valves
  const headG = part('head', vec(0, 95, -40));
  const seat = (kind) => {
    const v = SPEC[kind], s = sideOf(kind), t = v.tilt * RAD;
    return { x: v.x, y: roofHeight(v.x), ax: s * Math.sin(t), ay: Math.cos(t), s, r: v.headDia / 2 - 2.2 };
  };
  const port = (kind, exit, rExit) => {
    const a = seat(kind);
    const c = new THREE.CubicBezierCurve(
      new THREE.Vector2(a.x, a.y), new THREE.Vector2(a.x + a.ax * 26, a.y + a.ay * 26),
      new THREE.Vector2(exit[0] - a.s * 24, exit[1] - exit[2] * 24), new THREE.Vector2(exit[0], exit[1]));
    const N = 40, line = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = c.getPoint(u), d = c.getTangent(u);
      line.push({ x: p.x, y: p.y, nx: -d.y, ny: d.x, r: a.r + (rExit - a.r) * u });
    }
    // The half tube behind the section plane.
    add(headG, grid(N, 32, (i, j) => {
      const q = line[Math.round(i * N)], w = j * Math.PI;
      return [q.x + q.nx * q.r * Math.cos(w), q.y + q.ny * q.r * Math.cos(w), HEAD_CUT - q.r * Math.sin(w)];
    }), M.port).geometry.computeVertexNormals();
    const edge = (k) => line.map((q) => [q.x + q.nx * q.r * k, q.y + q.ny * q.r * k]);
    const outer = kind === 'intake' ? 1 : -1; // which normal points to the deck side
    return { deckSide: edge(outer), innerSide: edge(-outer) };
  };
  const inP = port('intake', [-W, 214, 0.45], 17), exP = port('exhaust', [W, 200, 0.1], 14.5);
  const deck = SPEC.deckHeight, B = SPEC.bore / 2;
  const headPiece = (pts) => {
    add(headG, slab(poly(THREE.ShapeUtils.area(pts.map(([x, y]) => ({ x, y }))) < 0 ? pts.slice().reverse() : pts), BACK, HEAD_CUT), M.cast);
    add(headG, new THREE.ShapeGeometry(poly(pts)).translate(0, 0, HEAD_CUT + 0.05), M.cut);
  };
  headPiece([[-W, deck], [-B, deck], ...inP.deckSide]);
  headPiece([[W, deck], [B, deck], ...exP.deckSide]);
  headPiece([[0, roofHeight(0)], ...exP.innerSide, [W, 222], [46, 231.5], [6, 234], [-6, 234], [-46, 236], ...inP.innerSide.slice().reverse()]);

  // ---- valve train, one plane frame per valve
  const valves = [];
  const cams = {};
  for (const kind of ['intake', 'exhaust']) {
    const v = SPEC[kind], s = sideOf(kind), r = v.headDia / 2, st = SPEC.valveStemDia / 2;
    const plane = (z) => {
      const g = new THREE.Group();
      g.position.set(v.x, roofHeight(v.x), z);
      g.rotation.z = -s * v.tilt * RAD;
      g.scale.x = s; // intake is the mirror image, so u is always outboard
      root.add(g);
      return g;
    };
    for (const z of [-v.z, v.z]) {
      const p = plane(z);
      const move = new THREE.Group();
      p.add(move);
      fill(part(kind === 'intake' ? 'intakeValves' : 'exhaustValves', vec(0, 42, 0), move), valvePieces(kind));
      fill(part('airSprings', vec(0, 125, 0), move), retainerPieces());
      fill(part('airSprings', vec(0, 125, 0), p), potPieces(false));
      if (z < 0) fill(part('seats', vec(0, 95, -10), p), seatPieces(kind, false));
      const finger = new THREE.Group();
      finger.position.set(...TRAIN.pivot, 0);
      p.add(finger);
      fill(part('fingers', vec(0, 160, 0), finger), fingerPieces());
      valves.push({ kind, move, finger });
    }
    const p = plane(0);
    add(part('fingers', vec(0, 160, 0), p), barZ(3.5, -32, 32).translate(...TRAIN.pivot, 0), M.steel);
    const cam = new THREE.Group();
    cam.position.set(...TRAIN.cam, 0);
    p.add(cam);
    const camG = part('camshafts', vec(0, 215, 0), cam);
    for (const z of [-v.z, v.z]) add(camG, slab(lobeShape(kind), z - 5.5, z + 5.5, 0), M.cam, 'lobe');
    add(camG, barZ(11.5, -41, 38, { hole: 6.5 }), M.cam);
    for (const z of [0, 33]) add(camG, barZ(14.5, z - 4.5, z + 4.5), M.journal);
    cams[kind] = cam;
  }

  // The two camshafts sit exactly one gear diameter apart and mesh 1:1, so they turn opposite ways.
  const centre = (kind) => {
    const v = SPEC[kind], t = v.tilt * RAD, h = TRAIN.cam[1];
    return [v.x + sideOf(kind) * h * Math.sin(t), roofHeight(v.x) + h * Math.cos(t)];
  };
  const [ix, iy] = centre('intake'), [ex, ey] = centre('exhaust');
  const pitchR = Math.hypot(ex - ix, ey - iy) / 2, line = Math.atan2(ey - iy, ex - ix), TEETH = 48;
  const gearGeo = gearGeometry(TEETH, (2 * pitchR) / TEETH, -48, -41, 0, 15);
  const gears = [[ix, iy, line, -1], [ex, ey, line + Math.PI + Math.PI / TEETH, 1]].map(([x, y, phase, dir]) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    root.add(g);
    add(part('camGears', vec(0, 215, -45), g), gearGeo, M.steel);
    return { g, phase, dir };
  });

  fill(part('sparkPlug', vec(0, 235, 0)), plugPieces());
  fill(part('injector', vec(-95, 60, 40)), injectorPieces());

  const flames = createFlames(root), gas = flames.add(root);

  function pose(deg) {
    crank.rotation.z = -deg * RAD;
    rod.position.set(crankRadius * Math.sin(deg * RAD), crankRadius * Math.cos(deg * RAD), 0);
    rod.rotation.z = rodAngle(deg) * RAD;
    piston.position.y = pinHeight(deg);
    for (const v of valves) {
      v.move.position.y = -valveLift(v.kind, deg);
      v.finger.rotation.z = followerPose(v.kind, deg).angle * RAD;
    }
    for (const k of ['intake', 'exhaust']) cams[k].rotation.z = camAngle(deg) * RAD;
    for (const { g, phase, dir } of gears) g.rotation.z = phase + dir * camAngle(deg) * RAD;
    flames.begin();
    gas(deg, rig.exploded() < 0.02);
    place();
  }
  return { root, parts, pose, setExplode: rig.setExplode, setFlame: flames.set };
}
