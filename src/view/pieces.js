// Shapes of the moving parts and small fittings, shared by the single cylinder and the V6.
// Each function returns [geometry, material, name?] entries in the part's own frame. Every solid is
// closed, which the section view relies on.
import * as THREE from 'three';
import { SPEC, RAD, roofHeight } from '../core/spec.js';
import { crownSurface } from '../core/clearance.js';
import { TRAIN, camProfile } from '../core/cam.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, barZ, slab, poly, circlePath, hex, grid, sector, merge } from './shapes.js';

const memo = (f) => { const c = new Map(); return (...a) => { const k = a.join(); if (!c.has(k)) c.set(k, f(...a)); return c.get(k); }; };
const L = SPEC.rodLength;

/** Origin on the crank-pin axis, +Y towards the piston. */
export const rodPieces = memo(() => {
  const out = [], add = (g, m) => out.push([g, m]);
  const beam = [[-17, 22], [-12.2, 38], [-9, L - 11], [9, L - 11], [12.2, 38], [17, 22]];
  const frame = poly(beam);
  frame.holes.push(new THREE.Path([[-9.6, 34], [9.6, 34], [6, L - 16], [-6, L - 16]].map(([x, y]) => new THREE.Vector2(x, y))));
  add(slab(frame, -7.5, 7.5, 1.3), M.titanium);
  add(slab(poly([[-11, 30], [11, 30], [7.5, L - 13], [-7.5, L - 13]]), -1.9, 1.9), M.titanium);
  add(barZ(28, -8.9, 8.9, { hole: 22.7, chamfer: 1.2 }), M.titanium);
  add(barZ(12.7, -9, 9, { hole: 10, chamfer: 0.9 }).translate(0, L, 0), M.titanium);
  add(barZ(10.05, -9.05, 9.05, { hole: 9.27, chamfer: 0.2 }).translate(0, L, 0), M.bearing);
  for (const s of [-1, 1]) {
    const lug = new THREE.Shape();
    lug.moveTo(s * 20, -15); lug.lineTo(s * 32, -12); lug.lineTo(s * 33.5, 0); lug.lineTo(s * 32, 13); lug.lineTo(s * 17, 26);
    lug.closePath();
    add(slab(lug, -7.6, 7.6, 1.4), M.titanium);
    add(merge([
      new THREE.CylinderGeometry(4.6, 4.6, 5, 12).translate(s * 27.8, -16.4, 0),
      new THREE.CylinderGeometry(5.8, 5.8, 1.4, 40).translate(s * 27.8, -13.6, 0),
    ]), M.bolt);
    add(new THREE.BoxGeometry(11.4, 0.22, 17.9).translate(s * 28, 0, 0), M.bolt);
  }
  return bundle(out);
});
export const shellPieces = memo(() => [[barZ(22.75, -8.95, 8.95, { hole: SPEC.crankPinDia / 2 + 0.03, chamfer: 0.3 }), M.bearing]]);

/** Origin on the piston-pin axis. */
export const pistonPieces = memo((rings, spokes) => {
  const top = SPEC.pinToCrown, R = SPEC.bore / 2 - 0.35;
  const out = [], add = (g, m) => out.push([g, m]);
  const crown = grid(rings, spokes, (i, j) => {
    const rad = Math.max(i, 1e-5) * R, a = j * TAU, x = rad * Math.cos(a), z = rad * Math.sin(a);
    return [x, top + crownSurface(x, z), z];
  });
  crown.computeVertexNormals();
  // Close the crown into a solid puck that ends at the first ring groove.
  const rim = (j) => crown.attributes.position.getY(rings * (spokes + 1) + Math.round(j * spokes));
  const puck = merge([
    crown,
    grid(1, spokes, (i, j) => [R * Math.cos(j * TAU), i ? 18 : rim(j), R * Math.sin(j * TAU)]),
    grid(1, spokes, (i, j) => [R * Math.max(1 - i, 1e-5) * Math.cos(j * TAU), 18, R * Math.max(1 - i, 1e-5) * Math.sin(j * TAU)]),
  ].map((g, k) => { if (k) g.computeVertexNormals(); return g; }));
  add(lathe([
    [R, 18], [36.6, 18], [36.6, 16.8], [R, 16.8], [R, 14.5], [36.6, 14.5], [36.6, 13.3], [R, 13.3],
    [R, 11.8], [36.6, 11.8], [36.6, 9.8], [R, 9.8], [R, 8], [36.2, 8], [34, 14.3], [0, 14.3], [0, 18], [R, 18],
  ], 192), M.piston);
  for (const mid of [0, Math.PI])
    add(sector(36.9, R + 0.1, mid - 37 * RAD, mid + 37 * RAD, -15.5, 8.4, 0.8), M.skirt);
  const panel = poly([[-29, -11], [29, -11], [29, 9.5], [13, 14.6], [-13, 14.6], [-29, 9.5]]);
  panel.holes.push(circlePath(0, 0, 9.4), circlePath(-21, 0, 4.6), circlePath(21, 0, 4.6));
  for (const s of [-1, 1]) {
    add(slab(panel, s > 0 ? 22 : -25.4, s > 0 ? 25.4 : -22, 0.5), M.piston);
    add(barZ(13.4, s > 0 ? 10.4 : -29, s > 0 ? 29 : -10.4, { hole: 9.3, chamfer: 0.8 }), M.piston);
  }
  return [[puck, M.pistonCrown, 'crown'], ...bundle(out)];
});
export const ringPieces = memo(() => {
  const ring = (y0, y1) => lathe([[36.8, y0], [39.98, y0], [39.98, y1], [36.8, y1], [36.8, y0]], 160);
  return bundle([
    [ring(16.9, 17.9), M.ring], [ring(13.4, 14.4), M.ring], [ring(9.9, 10.35), M.steel], [ring(11.25, 11.7), M.steel],
    [lathe([[36.8, 10.4], [39.2, 10.4], [39.2, 11.2], [36.8, 11.2], [36.8, 10.4]], 160), M.bolt],
  ]);
});
export const pistonPinPieces = memo(() => [[barZ(SPEC.pistonPinDia / 2, -28, 28, { hole: 5.4, chamfer: 0.7 }), M.pin]]);

/** Origin at the closed valve face, +Y along the valve axis, +X outboard. */
export const valvePieces = memo((kind) => {
  const r = SPEC[kind].headDia / 2, st = SPEC.valveStemDia / 2;
    const profile = [[0, 0], [r - 0.5, 0], [r, 0.4], [r, 1.5], [r - 2.3, 3.8]];
    for (let i = 1; i <= 16; i++) {
      const q = i / 16;
      profile.push([st + (r - 2.3 - st) * (1 - q) ** 2.6, 3.8 + 20 * q]);
    }
    profile.push([st, 90], [st - 0.5, 90.6], [st - 0.5, 92], [st, 92.6], [st, 99.4], [st - 0.6, 100], [0, 100]);
  return [[lathe(profile, 72), kind === 'intake' ? M.valveIn : M.valveEx, `${kind}Valve`]];
});
export const retainerPieces = memo(() => [[lathe([[2.6, 82], [5, 82], [6, 84], [12.6, 84], [12.6, 87.5], [6.5, 87.5], [5, 94], [2.6, 94], [2.6, 82]], 72), M.dlc]]);
export const potPieces = memo((full) => {
  const span = full ? TAU : Math.PI;
  return full
    ? [[lathe([[4, 59.5], [15, 59.5], [15, 91], [12.8, 91], [12.8, 62.5], [4, 62.5], [4, 59.5]], 72), M.steel]]
    : bundle([[sector(12.8, 15, 0, span, 61, 91, 0.3), M.steel], [sector(4, 15, 0, span, 59.5, 62.5, 0.3), M.steel]]);
});
export const seatPieces = memo((kind, full) => {
  const r = SPEC[kind].headDia / 2, st = SPEC.valveStemDia / 2;
  const tube = (r0, r1, y0, y1) => (full
    ? lathe([[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]], 64) : sector(r0, r1, 0, Math.PI, y0, y1));
  return bundle([[tube(r - 2.4, r + 1.6, 1.6, 6.5), M.seat], [tube(st + 0.05, 5.2, 34, 62), M.seat]]);
});
/** Origin on the finger's pivot, in the valve plane. */
export const fingerPieces = memo(() => {
      const arc = ([cx, cy], rad, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
        const a = (a0 + ((a1 - a0) * i) / n) * RAD;
        return [cx + rad * Math.cos(a) - TRAIN.pivot[0], cy + rad * Math.sin(a) - TRAIN.pivot[1]];
      });
      const shape = poly([
        ...arc(TRAIN.tipPad.centre, TRAIN.tipPad.radius, 205, 325),
        ...arc(TRAIN.pivot, 7, -100, 95),
        ...arc(TRAIN.camPad.centre, TRAIN.camPad.radius, 40, 128),
      ]);
      shape.holes.push(circlePath(0, 0, 3.6));
  return [[slab(shape, -4.6, 4.6, 0.25), M.dlc, 'finger']];
});
export const lobeShape = memo((kind) => poly(camProfile(kind).filter((_, i) => i % 6 === 0)));

/** Spur gear at the origin between z0 and z1, tooth 0 on +X. */
export const gearGeometry = memo((teeth, module, z0, z1, bore, hub) => {
  const R = (teeth * module) / 2, shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++)
    for (const [f, rr] of [[-0.31, -1.2], [-0.25, -0.6], [-0.2, 0.3], [-0.11, 0.95], [0.11, 0.95], [0.2, 0.3], [0.25, -0.6], [0.31, -1.2]]) {
      const a = ((i + f) / teeth) * TAU, q = R + rr * module;
      shape[i === 0 && f === -0.31 ? 'moveTo' : 'lineTo'](q * Math.cos(a), q * Math.sin(a));
    }
  shape.closePath();
  const rim = R - 3.4 * module, mid = (rim + hub) / 2, hole = (rim - hub) / 2 - 1.2;
  if (hole > 2) for (let i = 0; i < 6; i++) shape.holes.push(circlePath(mid * Math.cos((i * TAU) / 6), mid * Math.sin((i * TAU) / 6), Math.min(hole, mid * 0.42)));
  if (bore) shape.holes.push(circlePath(0, 0, bore));
  return merge([slab(shape, z0, z1, 0.35, 24), barZ(hub, z0 - 1.5, z1 + 1.5, { hole: bore })]);
});

/** Cylinder frame. */
export const plugPieces = memo(() => {
  const out = [], add = (g, m) => out.push([g, m]), y0 = roofHeight(0);
  add(lathe([[0, y0 + 0.6], [3.4, y0 + 0.6], [4.9, y0 + 1.2], [4.9, y0 + 20], [7, y0 + 22], [7, y0 + 25], [0, y0 + 25]], 64), M.steel);
  add(hex(8, y0 + 25, y0 + 33), M.steel);
  add(lathe([[0, y0 + 32], [5.4, y0 + 32], [5.4, y0 + 34], [4.4, y0 + 36], [4.4, y0 + 58], [0, y0 + 58]], 64), M.ceramic);
  add(lathe([[0, y0 - 1.2], [0.5, y0 - 1.2], [0.5, y0 + 1], [1.5, y0 + 1.6], [0, y0 + 1.6]], 24), M.steel);
  add(new THREE.TorusGeometry(2.1, 0.45, 10, 24, Math.PI).rotateZ(Math.PI).translate(1.6, y0 + 0.4, 0), M.steel);
  add(lathe([[0, y0 + 50], [7.6, y0 + 50], [8.4, y0 + 52], [8.4, y0 + 112], [11, y0 + 114], [11, y0 + 132], [9.6, y0 + 134], [0, y0 + 134]], 64), M.skirt);
  return bundle(out);
});
export const injectorPieces = memo(() => {
  const out = [], add = (g, m) => out.push([g, m]);
  const place = new THREE.Matrix4().makeRotationZ(SPEC.injectorTilt * RAD).setPosition(-37, 169.6, 0);
  add(lathe([[0, 0], [2.6, 0], [3, 0.6], [3, 22], [5.5, 24], [5.5, 28], [0, 28]], 48), M.steel);
  add(lathe([[0, 28], [6.4, 28], [7, 28.8], [7, 48], [6.4, 49], [5.6, 49], [5.6, 66], [0, 66]], 48), M.dlc);
  add(hex(7, 52, 59), M.steel);
  add(lathe([[0, 66], [3.6, 66], [3.6, 74], [4.4, 75], [4.4, 82], [0, 82]], 48), M.journal);
  add(new THREE.BoxGeometry(11, 13, 9).translate(-9, 40, 0), M.skirt);

  return bundle(out.map(([g, m]) => [g.applyMatrix4(place), m]));
});

/** Merge entries that share a material, to keep draw calls low. */
export function bundle(entries) {
  const by = new Map();
  for (const [g, m] of entries) by.set(m, [...(by.get(m) ?? []), g]);
  return [...by].map(([m, list]) => [list.length > 1 ? merge(list) : list[0], m]);
}
