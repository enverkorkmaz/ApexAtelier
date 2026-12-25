// Bodywork: nose, survival cell, sidepods, engine cover, floor, wings, mirrors, halo and airbox.
// Every surface is our own drawing inside the space that FIA Appendix C2 leaves for it; tests/car.test.mjs measures that.
import * as THREE from 'three';
import { place, table } from '../../core/car.js';
import { MATERIALS as M } from '../materials.js';
import { merge } from '../shapes.js';
import { net, curve, mirrored, arched, sheet, solid, wing, plate, deck, strut, bend, other, track, range, mix } from './surface.js';

const both = (g) => merge([g, other(g)]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ================================================================ nose and survival cell
/** Half section from the bottom middle over the side to the top middle: half width, lower and upper edge. */
const keel = (x, w, z0, z1, { low = 0.7, high = 0.62, crown = 0 } = {}) => ({ x, p: [[0, z0], [w * low * 0.55, z0], [w * low, z0], [w, z0 + (z1 - z0) * 0.16], [w, z0 + (z1 - z0) * 0.5], [w, z1 - (z1 - z0) * 0.16], [w * high, z1 - crown], [w * high * 0.5, z1], [0, z1]] });
export const NOSE = [
  { x: -1246, p: Array(9).fill([0, 162]) },
  keel(-1246, 34, 148, 178), keel(-1238, 66, 134, 194), keel(-1212, 92, 127, 212), keel(-1160, 108, 126, 234), keel(-1060, 116, 132, 276), keel(-900, 122, 146, 344),
  keel(-640, 134, 178, 432), keel(-380, 148, 214, 508), keel(-220, 160, 234, 546), keel(-141, 165, 243, 562),
];
/** Survival cell. The last point of each half section is the rim of the cockpit opening; 0 closes it. */
const cell = (x, w, z0, z1, rim = 0, top = z1, r = 0.62) => {
  const s = keel(x, w, z0, z1), a = Math.max(rim, 0);
  s.p[6] = [Math.max(w * r, a + 22), top - 2]; s.p[7] = [a ? a + 12 : w * r * 0.5, top]; s.p[8] = [a, top - (a ? 3 : 0)];
  return s;
};
export const CELL = [
  cell(-140, 165, 243, 562), cell(-60, 170, 243, 576), cell(80, 182, 236, 598), cell(260, 198, 224, 616), cell(460, 214, 212, 629), cell(640, 232, 204, 637),
  cell(735, 246, 204, 640), cell(742, 248, 204, 640, 60), cell(790, 256, 206, 640, 178), cell(900, 276, 178, 640, 212), cell(1060, 300, 104, 640, 232),
  cell(1220, 318, 84, 640, 240), cell(1330, 326, 82, 640, 240), cell(1420, 332, 100, 662, 238), cell(1480, 334, 172, 690, 236), cell(1580, 336, 184, 692, 230),
  cell(1660, 336, 184, 690, 214), cell(1700, 336, 184, 684, 150), cell(1705, 336, 184, 680, 0), cell(1760, 334, 184, 654), cell(1880, 330, 184, 624), cell(1990, 326, 184, 602), cell(2070, 324, 184, 590),
];

const SKIN = net(CELL, 190, 60);
/** Half width of the survival cell's outside at X and height Z; 0 above and below it. */
export const cellHalf = (x, z) => {
  const row = SKIN.reduce((a, b) => (Math.abs(b[0][0] - x) < Math.abs(a[0][0] - x) ? b : a));
  let y = 0;
  for (let i = 1; i < row.length; i++) { const [, y0, z0] = row[i - 1], [, y1, z1] = row[i]; if ((z0 <= z) !== (z1 <= z)) y = Math.max(y, y0 + ((y1 - y0) * (z - z0)) / (z1 - z0)); }
  return y;
};
/** Height of its underside at X and half width Y. */
const cellFloor = (x, y) => { let z = 60; while (z < 700 && cellHalf(x, z) < Math.max(y, 1)) z += 2; return z; };

// ================================================================ sidepods and engine cover
/** Sidepod skin of one side, from its lower edge at the cell, out under, up and back over to the cell. */
/** The rules let the mouth reach outwards only as it moves back, so the front rows are swept. */
const swept = (x, p) => { const k = 1 - ease(932, 1330, x); return { x, p: p.map(([y, z]) => [y, z, x + k * 0.72 * Math.max(0, y - 262)]) }; };
const pod = (x, [y0, z0], [yu, zu], [w, lo, hi], [yt, zt], [y1, z1]) => swept(x, [[y0, z0], [mix([y0], [yu], 0.55)[0], z0 + (zu - z0) * 0.4], [yu, zu], [w - 14, lo - (lo - zu) * 0.35], [w, lo], [w, (lo + hi) / 2], [w, hi], [w - 26, hi + (zt - hi) * 0.62], [yt, zt], [mix([yt], [y1], 0.5)[0], mix([zt], [z1], 0.45)[0]], [y1, z1]]);
export const POD = [
  pod(932, [262, 452], [430, 446], [560, 470, 545], [470, 578], [262, 582]),
  pod(946, [264, 446], [440, 438], [598, 468, 548], [500, 584], [264, 588]),
  pod(1010, [276, 428], [450, 420], [634, 456, 540], [520, 584], [276, 591]),
  pod(1130, [296, 372], [452, 372], [672, 440, 520], [545, 574], [296, 590]),
  pod(1280, [312, 262], [448, 270], [696, 396, 492], [560, 556], [312, 584]),
  pod(1450, [326, 134], [470, 142], [704, 310, 462], [566, 532], [324, 574]),
  pod(1620, [350, 78], [560, 86], [708, 200, 452], [580, 520], [326, 560]),
  pod(1800, [436, 58], [610, 82], [708, 156, 424], [576, 502], [322, 544]),
  pod(2000, [440, 58], [626, 82], [700, 146, 392], [552, 476], [310, 524]),
  pod(2180, [440, 58], [616, 82], [675, 146, 360], [520, 446], [290, 504]),
  pod(2360, [400, 60], [560, 84], [628, 160, 342], [474, 422], [262, 484]),
  pod(2560, [270, 64], [440, 92], [490, 190, 332], [400, 402], [225, 462]),
  pod(2760, [230, 88], [336, 108], [372, 208, 330], [310, 392], [185, 440]),
  pod(2960, [186, 104], [252, 134], [278, 222, 334], [236, 390], [150, 424]),
  pod(3160, [154, 134], [200, 164], [216, 240, 340], [186, 388], [120, 412]),
  pod(3338, [153, 176], [172, 200], [184, 262, 348], [160, 388], [104, 404]),
];
/** Engine cover: from its lower edge on the sidepods up to the middle. z: lower edge, foot, waist, shoulder, top. */
const spine = (x, foot, z0, [a, za], [b, zb], [c, zc], top, fin = 0) => ({ x, p: [[foot - 6, z0 - 34], [foot * 0.9, z0 - 4], [a, za], [b, zb], [c, zc], [Math.max(c * (fin ? 0.4 : 0.62), fin), top - (fin ? 60 : 7)], [fin || c * 0.4, top - (fin ? 26 : 0)], [fin * 0.9, top], [0, top]] });
export const SPINE = [
  spine(1787, 332, 560, [214, 604], [176, 700], [146, 860], 962),
  spine(1804, 335, 558, [216, 602], [176, 700], [146, 862], 964),
  spine(1884, 340, 550, [226, 594], [172, 690], [136, 850], 965),
  spine(2000, 344, 538, [234, 586], [170, 676], [126, 820], 964),
  spine(2150, 340, 522, [236, 574], [170, 654], [112, 770], 960, 9),
  spine(2300, 328, 506, [232, 556], [162, 626], [86, 716], 954, 9),
  spine(2480, 300, 486, [214, 532], [142, 592], [60, 664], 942, 8.5),
  spine(2700, 246, 462, [180, 498], [116, 546], [40, 606], 912, 8),
  spine(2900, 190, 440, [142, 466], [90, 506], [28, 560], 866, 7.5),
  spine(3080, 146, 424, [124, 448], [96, 496], [32, 548], 836, 7),
  spine(3240, 122, 412, [116, 440], [94, 494], [32, 556], 818, 6),
];

export const FLOOR = {
  half: track([[1106, 610], [1150, 742], [1240, 758], [1700, 744], [2400, 716], [2900, 694], [3056, 688]]),
  bib: track([[430, 52], [600, 104], [800, 176], [1000, 246], [1130, 282], [1200, 288]]),
};

/** Ring of the airbox at a turn of 0 to 1, from the bottom middle round by one side: mouth above the driver, throat inside. */
const egg = (w, h, z, narrow) => (t) => { const a = Math.PI * (2 * t - 0.5), c = Math.cos(a), q = Math.sin(a); return [w * Math.sign(c) * Math.abs(c) ** 0.85 * (q > 0 ? 1 - (1 - narrow) * q * q : 1), z + h * Math.sign(q) * Math.abs(q) ** 0.9]; };
export const MOUTH = egg(92, 72, 872, 0.72), THROAT = egg(74, 56, 868, 0.8);
/** The engine breathes in here: middle and radius of the airbox's end, just above the compressor's intake. */
export const INTAKE = { at: [2456, 0, 508], r: 71 };

/** Outer lines of the front wing's three parts: [Y, nose X, Z, rear edge X, Z, thickness, camber]. */
export const FRONT_WING = {
  main: [[0, -1222, 84, -1010, 88, 0.13, 0.03], [90, -1220, 84, -1006, 90, 0.13, 0.04], [260, -1172, 98, -930, 122, 0.115, 0.07], [420, -1112, 114, -852, 145, 0.11, 0.08], [560, -1058, 126, -806, 153, 0.105, 0.075], [662, -1016, 136, -786, 156, 0.1, 0.06]],
  flap1: [[52, -1030, 104, -900, 132, 0.11, 0.06], [150, -1006, 112, -858, 158, 0.105, 0.08], [300, -936, 138, -738, 206, 0.095, 0.1], [440, -872, 154, -670, 230, 0.09, 0.1], [570, -828, 158, -658, 222, 0.09, 0.09], [662, -808, 158, -664, 210, 0.09, 0.08]],
  flap2: [[138, -885, 169, -758, 213, 0.096, 0.078], [150, -880, 172, -752, 216, 0.095, 0.08], [300, -760, 220, -592, 270, 0.085, 0.09], [440, -694, 246, -522, 288, 0.085, 0.08], [570, -680, 238, -532, 280, 0.085, 0.08], [662, -684, 226, -566, 266, 0.085, 0.07]],
};
/** Straight mode: how far each front flap lies down, degrees, about a line near its nose. */
export const FRONT_SWING = 14, REAR_SWING = 22;
export const REAR_WING = {
  main: [[0, 3578, 752, 3762, 776, 0.1, 0.07], [150, 3578, 754, 3762, 778, 0.1, 0.07], [360, 3576, 776, 3762, 794, 0.1, 0.06], [556, 3574, 800, 3762, 808, 0.095, 0.045]],
  flap1: [[4, 3748, 792, 3886, 838, 0.095, 0.07], [300, 3748, 797, 3886, 840, 0.095, 0.07], [532, 3748, 812, 3886, 846, 0.09, 0.05]],
  flap2: [[4, 3872, 844, 4006, 866, 0.09, 0.05], [300, 3872, 846, 4006, 867, 0.09, 0.05], [532, 3872, 852, 4006, 868, 0.085, 0.04]],
};
/** Line the rear flaps turn about: X, Z. FIA: behind their middle. */
export const REAR_AXIS = [3946, 842];

/** Underside of the floor: flat, one step up beside the plank, then the diffuser. */
const narrow = table([[1106, 290], [1250, 338], [1400, 388], [2350, 388], [2625, 348], [2775, 298], [2925, 238], [3700, 75]]); // how wide the low middle may be
export const under = (x, y) => {
  const edge = narrow(x), step = 50 * ease(edge - 36, edge, y), out = 52 * ease(1150, 1104, x) * ease(260, 420, y);
  const rise = x > 2885 ? 50 + (x - 2885) * 0.1385 + 14 * ease(2885, 3690, x) : step;
  return Math.max(step + out, x > 2885 ? 50 * ease(2700, 2885, x) + rise - 50 : 50 * ease(2700, 2885, x));
};

export function* bodySteps({ part, add }) {
  yield 'nose';
  const vec = (X, Y, Z) => new THREE.Vector3(Y, Z, -X); // where a part goes when taken apart, in car directions
  const tub = part('survivalCell', vec(0, 0, 0)), nose = part('nose', vec(-1000, 0, 0));
  add(nose, sheet(mirrored(net(NOSE, 90, 44)), 4.5), M.livery, 'nose');
  add(tub, sheet(mirrored(net(CELL, 140, 40)), 7), M.livery, 'survivalCell');
  // Bulkhead between the driver's back and the fuel cell.
  add(tub, sheet(range(20, (u) => range(30, (v) => { const x = 1482 + 226 * u, z = 200 + 412 * u, half = 252 + 62 * Math.sin(Math.min(1, u * 2.2) * 1.571), room = cellHalf(x, z) - 14; return [x, (2 * v - 1) * (room > 150 ? Math.min(half, room) : half), z]; })), 5, { from: [2200, 0, 0] }), M.skin, 'bulkhead');

  yield 'body';
  // Where the pod meets the cell it runs a few millimetres into the wall and ends there.
  const meet = (row) => {
    if (row[0][0] >= 2060) return row;
    const depth = row.map(([x, y, z]) => y - cellHalf(x, z)), first = depth.findIndex((d) => d > 0), last = depth.findLastIndex((d) => d > 0);
    if (first < 0) return row.map(([x, y, z]) => [x, Math.max(y, cellHalf(x, z) - 5), z]);
    const at = (i, j) => { const v = depth[i] / (depth[i] - depth[j]), p = mix(row[i], row[j], v); return (n) => [p[0], cellHalf(p[0], p[2]) - Math.min(n, 5), p[2]]; };
    const start = first > 0 && at(first, first - 1), stop = last < row.length - 1 && at(last, last + 1);
    return row.map((p, i) => (i < first ? start((5 * (first - i)) / first) : i > last ? stop((5 * (i - last)) / (row.length - 1 - last)) : p));
  };
  const pod = net(POD, 130, 60).map(meet), skin = sheet(pod, 4, { from: [2000, 0, 300] });
  const right = part('sidepods', vec(0, 900, 100)), left = part('sidepods', vec(0, -900, 100));
  add(right, skin, M.livery, 'sidepod'); add(left, other(skin), M.livery, 'sidepod');
  // Rounded lip around the mouth, and the duct that leads its air to the coolers.
  const mouth = pod[0], heart = [0, 1, 2].map((c) => mouth.reduce((q, p) => q + p[c], 0) / mouth.length);
  // Only the free edge gets the lip; its two ends run straight into the cell's wall.
  const free = mouth.filter(([x, y, z]) => y > cellHalf(x, z) + 1), lipPath = [mouth[0], ...free, mouth.at(-1)];
  const bead = bend(lipPath.map((p) => { const d = [heart[1] - p[1], heart[2] - p[2]], l = Math.hypot(...d); return [p[0] + 3, p[1] + (d[0] / l) * 3, p[2] + (d[1] / l) * 5]; }), 9.5, { n: 120, seg: 20 });
  add(right, bead, M.livery, 'sidepodLip'); add(left, other(bead), M.livery, 'sidepodLip');
  const throat = net(POD, 130, 60).filter((r) => r[30][0] < 1536).map((r) => {
    const c = [0, 1, 2].map((k) => r.reduce((q, p) => q + p[k], 0) / r.length), wall = (x, z) => Math.max(cellHalf(x, z) + 4, 296 + 102 * ease(1240, 1390, x));
    const ring = r.map(([x, y, z]) => { const d = [c[1] - y, c[2] - z], l = Math.hypot(...d) || 1; return [x + 16, y + (d[0] / l) * 15, z + (d[1] / l) * 15]; }), [a, b] = [ring.at(-1), ring[0]];
    return [...ring, ...range(12, (v) => mix(a, b, v)).slice(1)].map(([x, y, z]) => {
      const w = Math.max(y, wall(x, z)); // moved out from the cell: keep under the skin at the new place
      if (w === y) return [x, y, z];
      const at = r.slice(1).flatMap(([, y1, z1], i) => { const [, y0, z0] = r[i]; return (y0 <= w) !== (y1 <= w) ? [z0 + ((z1 - z0) * (w - y0)) / (y1 - y0)] : []; });
      return at.length < 2 ? [x, w, z] : [x, w, clamp(z, Math.min(...at) + 13, Math.max(...at) - 13)];
    });
  });
  // A fine grille at its end keeps stones off the coolers.
  const mouthEnd = throat.at(-1), grille = solid([mouthEnd, mouthEnd.map(([x, y, z]) => [x + 3, y, z])], { free: true });
  add(right, grille, M.grille, 'sidepodGrille'); add(left, other(grille), M.grille, 'sidepodGrille');
  const duct = sheet(throat.filter((_, i) => i % 2 === (throat.length - 1) % 2), 2.5, { loop: true });
  add(right, duct, M.drum, 'sidepodDuct'); add(left, other(duct), M.drum, 'sidepodDuct');
  // Lower fairing: closes the space between the cell, the floor and the sidepod in front of the battery.
  const path = curve([[1436, 0, 178], [1436, 150, 178], [1436, 262, 188], [1500, 288, 192], [1600, 322, 190], [1700, 366, 120], [1770, 410, 88], [1840, 444, 78]], 60);
  const apron = sheet(path.map(([X, Y, most]) => { const low = under(X, Y) + 5, top = Y < 270 ? Math.min(most, cellFloor(X, Y) + 2) : most; return range(10, (v) => [X, Y, low + (top - low) * v]); }), 3, { from: [2200, 0, 100] });
  add(right, apron, M.livery, 'fairing'); add(left, other(apron), M.livery, 'fairing');
  const cover = part('engineCover', vec(0, 0, 1100)), hoop = part('airbox', vec(0, 0, 640));
  const over = arched(net(SPINE, 110, 60));
  add(cover, sheet(over, 4), M.livery, 'engineCover');
  // Gills that let hot air out: a dark opening with a small scale over it, one behind the other on both flanks.
  const smooth = net(SPINE, 220, 120), lifted = (i, j, d) => { const [a, b, c, e] = [smooth[i - 1][j], smooth[i + 1][j], smooth[i][j - 1], smooth[i][j + 1]], u = b.map((q, k) => q - a[k]), v = e.map((q, k) => q - c[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1); return smooth[i][j].map((q, k) => q + (n[k] / l) * d); };
  const gills = [], holes = [], leaf = (i0, n, j0, m, low, high) => { const face = (f) => range(n, (u, i) => range(m, (v, j) => lifted(i0 + i, j0 + j, f(u, v)))); const A = face(high), B = face(low); return solid(A.map((row, i) => [...row, ...B[i].slice().reverse()])); };
  for (let g = 0; g < 9; g++) {
    const i = 96 + g * 7;
    holes.push(leaf(i + 1, 4, 47, 12, () => -1, () => 0.7));
    gills.push(leaf(i, 4, 46, 14, (u) => -1 + 6.4 * u ** 1.4, (u, v) => 0.4 + (6.8 * u ** 1.4 + 0.6) * Math.min(1, 6 * Math.min(v, 1 - v) + 0.25)));
  }
  add(cover, both(merge(holes)), M.rubber, 'coverGillHoles'); add(cover, both(merge(gills)), M.skin, 'coverGills');
  // The roll structure's rounded face, between the cover's front rim and the mouth of the airbox.
  // The outline from the lower left foot over the top to the right one, closed along the bottom, matched by angle to the mouth.
  const hull = over[0].map(([, y, z]) => [y, z]), hit = (t) => {
    const [my, mz] = MOUTH(t), c = [0, 868], d = [my - c[0], mz - c[1]], l = Math.hypot(...d) || 1, e = [d[0] / l, d[1] / l];
    let far = Infinity;
    const pts = [...hull, hull[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ux = bx - ax, uy = by - ay, k = e[0] * uy - e[1] * ux;
      if (Math.abs(k) < 1e-9) continue;
      const s = ((ax - c[0]) * uy - (ay - c[1]) * ux) / k, v = ((ax - c[0]) * e[1] - (ay - c[1]) * e[0]) / k;
      if (s > 0 && v >= -1e-6 && v <= 1 + 1e-6) far = Math.min(far, s);
    }
    return [c[0] + e[0] * far, c[1] + e[1] * far];
  };
  const lip = range(16, (s) => range(144, (t) => { const a = hit(t), b = MOUTH(t), q = mix(a, b, s ** 0.8); return [1789 - 20 * Math.sin(Math.PI * s) * (0.45 + 0.55 * s) - 47 * s, q[0], q[1]]; }));
  add(hoop, sheet(lip, 5, { loop: true, from: [2600, 0, 800] }), M.livery, 'rollHoop');
  // Duct from the mouth down to the engine.
  const [ix, , iz] = INTAKE.at, line = track([[0, 1742, 872, 0], [0.12, 1776, 869, 0], [0.45, 2010, 840, 0.12], [0.75, 2270, 735, 0.62], [0.92, 2420, 590, 0.95], [1, ix, iz, 1]]);
  add(hoop, sheet(range(60, (s) => {
    const [x, z, turn] = line(s), a = turn * 78 * (Math.PI / 180), k = ease(0, 0.5, s), m = ease(0.35, 1, s);
    return range(72, (t) => { const [y, h] = mix(MOUTH(t).map((v, i) => (i ? v - 872 : v)), THROAT(t).map((v, i) => (i ? v - 868 : v)), k), w = 2 * Math.PI * (t - 0.25), q = mix([y, h], [INTAKE.r * Math.cos(w), INTAKE.r * Math.sin(w)], m); return [x + q[1] * Math.sin(a), q[0], z + q[1] * Math.cos(a)]; });
  }), 3, { loop: true }), M.skin, 'airbox');

  yield 'floor';
  const floor = part('floor', vec(0, 0, -560)), H = FLOOR.half, B = FLOOR.bib;
  const base = (x, y) => under(x, Math.abs(y));
  const lay = (g) => add(floor, both(g), M.skin, 'floor');
  // The power unit and the gearbox reach down to the reference plane, so the floor is open in the middle there.
  const gap = table([[1452, 268], [2560, 268], [2600, 172], [2885, 150], [3420, 150], [3470, 0]]);
  for (const [from, to, inner, n] of [[1106, 1452, () => 0, 24], [1452, 3056, gap, 64]]) lay(deck({ x: [from, to], inner, outer: (x) => H(x)[0], base, top: (x, y) => base(x, y) + 7, n, m: 40 }));
  lay(deck({ x: [430, 1200], outer: (x) => B(x)[0], base: (x, y) => 1 + 34 * ease(0.55, 1, y / B(x)[0]) * ease(1190, 700, x), top: (x, y) => 9 + 38 * ease(0.45, 1, y / B(x)[0]) * ease(1190, 700, x) + 3 * ease(430, 520, x), n: 32, m: 16 }));
  lay(deck({ x: [3056, 3692], inner: gap, outer: () => 344, base, top: (x, y) => base(x, y) + 7, n: 40, m: 16 }));
  // Diffuser: outer walls, a curled top edge and two fences on each side.
  lay(plate({ x: [2900, 3692], low: (x) => 51 + 39 * ease(3420, 3692, x), high: (x) => under(x, 300) + 9 + 40 * ease(3300, 3692, x), y: (x, z) => 350 + 12 * ease(120, 260, z), t: 8, n: 40, m: 8 }));
  for (const y of [168, 252]) lay(plate({ x: [3104 + (y > 200 ? 0 : 30), 3528], low: (x) => 51 + 0.07 * (x - 3104), high: (x) => under(x, y) + 4, y: (x) => y + 16 * ease(3104, 3528, x), t: 5, n: 30, m: 8 }));
  // Raised outer edge with its slots, and the board that turns the front wheel's wake aside.
  lay(plate({ x: [1370, 2860], low: () => 52, high: table([[1370, 126], [1560, 104], [1760, 73], [2790, 73], [2860, 92]]), y: (x, z) => H(x)[0] - 3 - 26 * ease(60, 126, z), t: 5, n: 60, m: 8 }));
  const board = part('floorBoards', vec(-120, 640, 0)), board2 = part('floorBoards', vec(-120, -640, 0));
  const vane = (g, m = M.livery, name = 'board') => { add(board, g, m, name); add(board2, other(g), m, name); };
  // Three blades one behind the other, each turned outwards in front, with a slot between them.
  const tall = table([[662, 330], [700, 424], [820, 430], [960, 408], [1342, 200]]);
  for (const [from, to, line] of [[662, 960, [[662, 878], [825, 870], [960, 824]]], [925, 1160, [[925, 850], [1160, 762]]], [1125, 1342, [[1125, 798], [1342, 724]]]]) {
    const at = table(line);
    vane(plate({ x: [from, to], low: () => 74, high: (x) => tall(x) - 10 * ease(from + 40, from, x), y: (x, z) => at(x) - 10 * ease(200, 420, z), t: 8, n: 20, m: 10 }));
  }
  const rim = table([[656, 884], [825, 884], [1346, 756]]);
  vane(deck({ x: [656, 1346], inner: (x) => 658 - 24 * ease(656, 1346, x), outer: rim, top: (x, y) => 66 + 22 * ease(rim(x) - 60, rim(x), y), base: (x, y) => 56 + 22 * ease(rim(x) - 60, rim(x), y), n: 26, m: 16 }), M.skin);
  // The one brace the rules allow between this board and the survival cell.
  vane(bend([[728, 232, 336], [728, 540, 318], [728, 864, 300]], 11, { n: 20, seg: 20, flat: [1.5, 0.7] }), M.skin, 'brace');
  // Small vanes stand in the mouth of the floor and spread the air sideways.
  add(floor, both(merge([352, 418, 484, 550].map((y) => plate({ x: [1080, 1216], low: () => 52.5, high: table([[1080, 88], [1112, 134], [1160, 118], [1216, 66]]), y: (x) => y + 24 * ease(1200, 1070, x), t: 5, n: 24, m: 8 })))), M.skin, 'floorVanes');
  // The stay that holds the front of the floor, in a slim fairing.
  add(floor, solid(range(8, (u) => { const z = 9 + 204 * u, k = 1 + 0.35 * (2 * u - 1) ** 4; return range(31, (q) => { const a = (q * 31 / 32) * 2 * Math.PI, c = Math.cos(a); return [528 + 34 * k * (c > 0 ? 1.35 * c : c), 11 * k * Math.sin(a) * (c > 0 ? 1 - 0.55 * c : 1), z]; }); })), M.skin, 'bibStay');
  const plank = part('plank', vec(0, 0, -860));
  add(plank, both(deck({ x: [432, 3050], outer: table([[432, 40], [452, 74], [700, 124], [2095, 125], [3050, 50]]), top: () => 0, base: () => -10, n: 120, m: 8 })), M.wood, 'plank');
  for (const x of [500, 1000, 2650]) add(plank, new THREE.CylinderGeometry(30, 30, 3, 48).translate(...place([x, 0, -10.2])), M.titanium, 'skid');

  yield 'wings';
  const fw = part('frontWing', vec(-1500, 0, -160)), F = FRONT_WING;
  add(fw, both(wing(F.main, { n: 60 })), M.livery, 'frontWing');
  const swing = [], links = [];
  /** Flaps that lie down on the straights: a group that turns about the line from a to b. */
  const flap = (group, g, material, a, b, deg, name) => {
    const pivot = new THREE.Group(), from = new THREE.Vector3(...place(a)), axis = new THREE.Vector3(...place(b)).sub(from).normalize();
    pivot.position.copy(from); group.add(pivot);
    add(pivot, g.translate(-from.x, -from.y, -from.z), material, name);
    swing.push((k) => pivot.quaternion.setFromAxisAngle(axis, k * deg * (Math.PI / 180)));
    return pivot;
  };
  /** Push rod from a fixed point to one on a flap: it follows the flap and changes its length like a piston. */
  const link = (group, from, to, pivot, r, name) => {
    const g = new THREE.Group(), a = new THREE.Vector3(...place(from)), b = new THREE.Vector3(...place(to)).sub(pivot.position), rest = a.distanceTo(b.clone().add(pivot.position));
    g.position.copy(a); group.add(g);
    add(g, new THREE.CylinderGeometry(r, r, rest, 24).translate(0, rest / 2, 0), M.titanium, name);
    links.push({ g, a, b, pivot, rest });
  };
  /** Bar of a few mm along the rear edge of a flap. */
  const gurney = (rows, y0, y1, h) => { const f = track(rows); return solid(range(40, (u) => { const y = y0 + (y1 - y0) * u, [, , x, z] = f(y); return [[x - 2.2, y, z - 1.5], [x, y, z - 1.5], [x, y, z + h], [x - 1.6, y, z + h]]; })); };
  for (const k of [1, -1]) {
    const pair = merge([wing(F.flap1, { n: 44 }), wing(F.flap2, { n: 44 }), gurney(F.flap2, 142, 650, 5),
      ...[180, 420, 600].map((y) => { const p = track(F.flap1)(y), q = track(F.flap2)(y); return strut([(p[2] + q[0]) / 2 + 4, y, p[3] - 4], [(p[2] + q[0]) / 2 + 4, y + 0.1, q[1] + 14], 46, 5); })]);
    const a = track(F.flap1)(120), b = track(F.flap1)(640);
    const held = flap(fw, k > 0 ? pair : other(pair), M.livery, [a[0] + 16, k * 120, a[1] + 2], [b[0] + 16, k * 640, b[1] + 2], -k * FRONT_SWING, 'frontFlaps');
    link(fw, [-862, k * 14, 132], [-930, k * 56, 125], held, 4, 'frontWingRod');
  }
  // The drive that lays the front flaps down sits in the middle, in a fairing between wing and nose.
  const chin = table([[-1080, 130], [-900, 146], [-640, 178]]);
  add(fw, solid(range(24, (u) => { const x = -1018 + 262 * u, w = 21 * Math.max(0.12, Math.sqrt(1 - (1 - Math.min(1, u / 0.3)) ** 2)) * (1 - 0.8 * ease(0.45, 1, u)), lo = 90 + 34 * u, hi = chin(x) + 3; return range(19, (q) => { const a = ((q * 19 + 0.5) / 20) * 2 * Math.PI, c = Math.cos(a), t = Math.sin(a); return [x, w * Math.sign(c) * Math.abs(c) ** 0.5, (lo + hi) / 2 + ((hi - lo) / 2) * Math.sign(t) * Math.abs(t) ** 0.5]; }); })), M.livery, 'frontWingDrive');
  // One upright vane under each half of the wing.
  const under2 = (y) => { const [ax, az, bx, bz, , c] = track(F.main)(y), L = Math.hypot(bx - ax, bz - az); return (x) => { const q = clamp((x - ax) / (bx - ax), 0, 1); return az + (bz - az) * q - 4 * c * q * (1 - q) * L; }; }, roof = under2(502);
  add(fw, both(plate({ x: [-1064, -846], low: (x) => 80 + 14 * ease(-1040, -1064, x), high: roof, y: (x) => 497 + 10 * ease(-1064, -846, x), t: 5, n: 24, m: 8 })), M.skin, 'frontStrake');
  // Two pylons hang the wing from the nose.
  add(fw, both(plate({ x: [-1176, -1020], low: () => 92, high: (x) => 152 + (x + 1176) * 0.06, y: (x, z) => 44 + 0.12 * (z - 90), t: 15, n: 16, m: 8 })), M.livery, 'frontPylons');
  const end = [
    plate({ x: [-1006, -418], low: () => 80, high: table([[-1006, 116], [-968, 196], [-900, 246], [-760, 316], [-650, 356], [-520, 362], [-474, 350], [-466, 250], [-450, 200], [-418, 92]]), y: (x, z) => 664 - 14 * ease(-1006, -418, x) * ease(80, 340, z), t: 11, n: 44, m: 14 }),
    deck({ x: [-1000, -398], inner: () => 666, outer: table([[-1000, 672], [-985, 724], [-880, 890], [-840, 896], [-430, 896], [-398, 876]]), top: (x, y) => 88 + 46 * ease(842, 896, y) * ease(-880, -640, x), base: (x, y) => 80 + 46 * ease(842, 896, y) * ease(-880, -640, x), n: 60, m: 26 }),
    strut([-770, 660, 226], [-762, 872, 246], 230, 11, { up: 0.1 }),
  ];
  add(fw, both(merge(end)), M.livery, 'frontEndplates');

  const rw = part('rearWing', vec(1150, 0, 320)), R = REAR_WING;
  add(rw, both(wing(R.main, { n: 40 })), M.livery, 'rearWing');
  const tilt = flap(rw, both(merge([wing(R.flap1, { n: 36 }), wing(R.flap2, { n: 36 }), gurney(R.flap2, 6, 526, 7), ...[90, 320, 520].map((y) => strut([3880, y, 836], [3880, y + 0.1, 856], 40, 4))])), M.livery, [REAR_AXIS[0], -300, REAR_AXIS[1]], [REAR_AXIS[0], 300, REAR_AXIS[1]], -REAR_SWING, 'rearFlaps');
  // Its drive: a slim pod on the main plane pushes a rod to a lug on the flap.
  add(rw, solid(range(26, (u) => { const x = 3584 + 236 * u, k = Math.max(0.1, Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u / 0.42)) ** 2))) * (1 - 0.72 * ease(0.5, 1, u)), z = 787 + 20 * u; return range(23, (q) => { const a = ((q * 23) / 24) * 2 * Math.PI; return [x, 19 * k * Math.cos(a), z + 27 * k * Math.sin(a)]; }); })), M.livery, 'rearWingDrive');
  link(rw, [3800, 0, 807], [3898, 0, 874], tilt, 3, 'rearWingRod');
  // A small brace ties the endplates to the crash structure.
  add(rw, both(strut([3884, 47, 331], [3884, 357, 331], 92, 13)), M.skin, 'rearWingBrace');
  const lean = track([[300, 358], [400, 372], [520, 440], [650, 526], [730, 554], [880, 557]]);
  add(rw, both(merge([
    plate({ x: [3572, 4132], low: table([[3572, 690], [3600, 640], [3770, 316], [3990, 316], [4030, 330], [4132, 604]]), high: table([[3572, 806], [3590, 836], [3650, 870], [4132, 872]]), y: (x, z) => lean(z)[0], t: 10, n: 42, m: 28 }),
    // Wing pylons stand on the gearbox and pass the tailpipe on both sides.
    plate({ x: [3498, 3716], low: table([[3498, 330], [3716, 330]]), high: table([[3498, 470], [3560, 640], [3600, 756], [3716, 764]]), y: (x, z) => 90 - 14 * ease(520, 760, z), t: 11, n: 30, m: 24 }),
  ])), M.livery, 'rearEndplates');
  // Rear lights in the endplates.
  add(rw, both(plate({ x: [4122, 4136], low: () => 640, high: () => 800, y: (x, z) => lean(z)[0], t: 7, n: 4, m: 10 })), M.lamp, 'rearWingLights');

  yield 'halo';
  const halo = part('halo', vec(0, 0, 420));
  // The titanium hoop inside its carbon fairing: deep and flat like a wing in front, round at the sides, wide at the feet.
  const loop = [[1636, 292, 676], [1606, 291, 724], [1540, 288, 790], [1430, 280, 852], [1260, 258, 886], [1085, 198, 894], [978, 100, 891], [952, 0, 889]];
  const hoopLine = curve([...loop, ...loop.slice(0, -1).reverse().map(([x, y, z]) => [x, -y, z])], 150).map((p) => new THREE.Vector3(...p)), up3 = new THREE.Vector3(0, 0, 1);
  const ringOf = (line, size) => line.map((p, i) => {
    const t = new THREE.Vector3().subVectors(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)]).normalize(), out = new THREE.Vector3().crossVectors(t, up3).normalize(), top = new THREE.Vector3().crossVectors(out, t);
    const { ahead, behind, high, square = 1 } = size(i / (line.length - 1), p);
    return range(35, (q) => { const a = ((q * 35) / 36) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = Math.sign(c) * Math.abs(c) ** square; return p.clone().addScaledVector(out, e * (c > 0 ? ahead : behind)).addScaledVector(top, high * Math.sign(s) * Math.abs(s) ** (c > 0 ? 0.9 : 1.15)).toArray(); });
  });
  const outward = Math.sign(new THREE.Vector3().crossVectors(hoopLine[80].clone().sub(hoopLine[70]), up3).x) < 0; // the loop's front half must bulge forward
  const rings = ringOf(hoopLine, (u) => { const e = 1 - Math.abs(2 * u - 1), foot = Math.exp(-((e / 0.045) ** 2)), front = ease(0.55, 1, e), a = 31 + 9 * front + 17 * foot, b = 30 + 24 * front + 17 * foot; return { ahead: outward ? a : b, behind: outward ? b : a, high: 28 - 3 * front + 14 * foot }; });
  // The middle post: a slim blade that spreads into the hoop above and into the cell below.
  const post = solid(range(30, (u) => { const x = 716 + 250 * u - 30 * Math.sin(Math.PI * u), z = 616 + 266 * u, w = 13 + 26 * Math.max(0, (u - 0.72) / 0.28) ** 2 + 12 * Math.max(0, (0.24 - u) / 0.24) ** 2, l = 50 + 10 * u + 26 * Math.max(0, (0.24 - u) / 0.24) ** 2; return range(35, (s) => { const a = ((s * 35) / 36) * 2 * Math.PI, c = Math.cos(a); return [x + l * c * (c > 0 ? 1.2 : 0.8), w * Math.sin(a) * (c > 0 ? 1 - 0.35 * c : 1), z]; }); }));
  // A small upstand along the top edge turns the air over the driver's helmet.
  const crest = hoopLine.slice(38, 113).map((p, i) => { const e = Math.sin((Math.PI * i) / 74) ** 0.5, q = p.clone().multiplyScalar(1), n = new THREE.Vector3(p.x - 1240, p.y, 0).normalize(); return [[6, 20], [6, 27 + 13 * e], [2, 28 + 13 * e], [-3, 20]].map(([d, h]) => [q.x + n.x * d, q.y + n.y * d, q.z + h]); });
  add(halo, merge([solid(rings), post, solid(crest)]), M.skin, 'halo');
  const mirror = part('mirrors', vec(0, 420, 260)), mirror2 = part('mirrors', vec(0, -420, 260));
  // Housing: a rounded shell, blunt in front, with a lip at the back in which the glass sits.
  const pane = (k, x, g = 1) => range(43, (s) => { const a = ((s * 43) / 44) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a), y = 575 + 103 * k * g * Math.sign(c) * Math.abs(c) ** 0.42, z = 680 + (1 + 0.04 * c) * 35 * (g + (1 - g) * k) * k * Math.sign(q) * Math.abs(q) ** 0.5; return [x + 0.381 * (y - 575), y, z]; });
  const X0 = 928, housing = solid([...range(18, (u) => pane(Math.max(0.05, (1 - (1 - u ** 1.6) ** 2.4) ** 0.5), X0 - 7 + 77 * u)), pane(1, X0 + 78), pane(0.985, X0 + 82), pane(0.95, X0 + 83), pane(0.925, X0 + 80), pane(0.92, X0 + 70)]);
  const glass = solid([pane(0.915, X0 + 71), pane(0.915, X0 + 73.5)]);
  const stay = merge([strut([930, 492, 668], [980, 288, 606], 50, 9, { up: -0.1, n: 10, swell: 0.25 }), strut([948, 566, 650], [1010, 556, 584], 42, 8)]);
  for (const [g, f] of [[mirror, (q) => q], [mirror2, other]]) { add(g, f(housing), M.livery, 'mirrorBody'); add(g, f(glass), M.mirror, 'mirrorGlass'); add(g, f(stay), M.skin, 'mirrorStay'); }

  // Eyes and ears of the car: the camera on the roll structure, two aerials and the tube that measures the air speed.
  const eyes = part('sensors', vec(-300, 0, 760));
  const pod3 = (y0, y1, x0, long, z, h) => solid(range(14, (u) => { const y = y0 + (y1 - y0) * u, k = Math.max(0.12, Math.sqrt(1 - Math.abs(2 * u - 1) ** 5)); return range(27, (s) => { const a = ((s * 27) / 28) * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); return [x0 + (c > 0 ? 0.62 : 0.38) * long * k * Math.sign(c) * Math.abs(c) ** 0.8, y, z + h * k * Math.sign(q) * Math.abs(q) ** (c > 0 ? 1.1 : 0.6)]; }); }));
  const lens = (y) => merge([new THREE.CylinderGeometry(9, 9, 5, 32).rotateX(Math.PI / 2).translate(...place([1810 - 41, y, 1028]))]);
  add(eyes, merge([pod3(-84, 84, 1810, 104, 1028, 17), strut([1826, 0, 960], [1818, 0.1, 1026], 64, 13, { n: 4 }).rotateX(0)]), M.dlc, 'camera');
  add(eyes, merge([lens(-62), lens(62)]), M.screen, 'cameraLens');
  const mast = (x, z, h, chord = 26) => solid(range(8, (u) => { const k = 1 - 0.45 * u; return range(19, (s) => { const a = ((s * 19) / 20) * 2 * Math.PI, c = Math.cos(a); return [x + 0.3 * h * u + (chord / 2) * k * c, 2.6 * k * Math.sin(a), z + h * u]; }); }));
  add(eyes, mast(-330, 508, 74), M.dlc, 'aerial');
  add(eyes, mast(520, 622, 62, 30), M.dlc, 'aerial');
  const tube3 = (pts, r) => bend(pts, r, { n: 24, seg: 16 });
  add(eyes, merge([tube3([[-96, 0, 560], [-100, 0, 606], [-112, 0, 634], [-140, 0, 640], [-176, 0, 640]], (u) => 5 - 2.2 * u), tube3([[-86, 0, 560], [-88, 0, 590], [-94, 0, 610]], 3)]), M.titanium, 'pitot');

  const tip = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return { pose({ straight = 0 }) {
    for (const f of swing) f(straight);
    for (const { g, a, b, pivot, rest } of links) { tip.copy(b).applyQuaternion(pivot.quaternion).add(pivot.position).sub(a); const l = tip.length(); g.quaternion.setFromUnitVectors(up, tip.divideScalar(l)); g.scale.y = l / rest; }
  } };
}
export { ease };
