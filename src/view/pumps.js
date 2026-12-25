// Water and oil pumps with their insides, the gears that drive them, and the cam-driven fuel pump.
// Casings and moving parts are separate parts, so hiding the housings leaves the rotors turning in the open.
import * as THREE from 'three';
import { RAD } from '../core/spec.js';
import { toEngine } from '../core/v6.js';
import { PUMP_AXIS, PUMP_GEARS, PUMP_MODULE, PUMP_RATIO, GEROTOR, innerRotor, ringHollow, rotorAngles } from '../core/pumps.js';
import { MATERIALS as M } from './materials.js';
import { TAU, lathe, alongZ, barZ, slab, poly, merge, outward, route, pipe, contour } from './shapes.js';
import { vec } from './rig.js';
import { gearGeometry } from './pieces.js';

const [PX, PY] = PUMP_AXIS;
const GEAR = [134.4, 140]; // the drive's plane: between the front crank web and the front main bearing
const CASE = [129, 131.4, 142.6, 145]; // the drive case around it
export const DRIVE_SLOT = [131.4, 142.6]; // the crankcase side is open here so the idlers can reach out
const FIRST = 56, STAGE = 27; // front face of the first oil stage, and length of one stage

/** Solid between two heights from an outline function: negative means material. Holes are found by themselves. */
const plate = (f, box, z0, z1, { step = 1, bevel = 0 } = {}) => {
  const loops = contour(f, box, step), area = (l) => THREE.ShapeUtils.area(l.map(([x, y]) => ({ x, y })));
  const holes = loops.filter((l) => area(l) < 0);
  return merge(loops.filter((l) => area(l) > 0).map((l) => {
    const s = poly(l);
    for (const h of holes) if (within(l, h[0])) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    return slab(s, z0, z1, bevel);
  }));
};
const within = (l, [x, y]) => {
  let odd = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < l[j][0] + ((y - l[j][1]) * (l[i][0] - l[j][0])) / (l[i][1] - l[j][1])) odd = !odd;
  return odd;
};
const disc = (x, y, r) => (px, py) => Math.hypot(px - x, py - y) - r;
const rect = (x0, y0, x1, y1) => (x, y) => Math.max(x0 - x, x - x1, y0 - y, y - y1);
const joined = (...f) => (x, y) => Math.min(...f.map((q) => q(x, y)));
const minus = (f, ...cut) => (x, y) => Math.max(f(x, y), ...cut.map((q) => -q(x, y)));
const turned = (f, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return (x, y) => f(x * c + y * s, y * c - x * s); };

// ---- water pump: suction chamber, impeller, spiral casing. Drawn for an outlet at the top that points to +x.
const spiral = (d) => (x, y) => {
  const a = (Math.PI / 2 - Math.atan2(y, x) + TAU) % TAU, r = 22.6 + (9 * a) / TAU; // grows clockwise, the way the wheel turns
  return Math.min(Math.hypot(x, y) - r, Math.max(-x, x - 60, 18.6 - y, y - 31.6)) - d;
};
const BOX = [-46, -46, 46, 46];
const impeller = () => {
  const vanes = [];
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU, side = (k) => Array.from({ length: 11 }, (_, j) => {
      const u = j / 10, r = 8.6 + 11.9 * u, a = a0 + 0.95 * u ** 1.2 + (k * (0.95 - 0.25 * u)) / r; // swept back against the turning
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    vanes.push(slab(poly([...side(-1), ...side(1).reverse()]), 90.4, 101.4));
  }
  return merge([...vanes, barZ(20.8, 101, 102.6, { chamfer: 0.3, seg: 64 }),
    alongZ(lathe([[0, 88], [4, 88], [7.4, 92], [9.4, 101.4], [0, 101.4]], 48))]);
};
/** Where the outlet flange's centre lies, for each side. */
const outletAngle = (k) => (k > 0 ? 0 : 90);

// ---- oil pump stage
const portOf = (k) => (k > 0 ? 252 : 288); // degrees: suction enters from below, pressure leaves on the opposite side
const sectorOf = (deg, half, r0, r1) => (x, y) => {
  const r = Math.hypot(x, y), a = Math.abs(((Math.atan2(y, x) / RAD - deg + 540) % 360) - 180);
  return Math.max(r0 - r, r - r1, (a - half) * RAD * r);
};
const stageCache = new Map();
/** One stage between z = 0 and its thickness. The shaft turns clockwise, so pockets grow a quarter turn after ring and rotor mesh. */
const stagePieces = (PORT) => {
  if (stageCache.has(PORT)) return stageCache.get(PORT);
  const ecc = PORT + 90;
  const box = [-38, -38, 38, 38], centre = [Math.cos(ecc * RAD), Math.sin(ecc * RAD)].map((v) => -GEROTOR.eccentricity * v);
  const body = joined(disc(0, 0, 24.5), turned(rect(0, -9, 31, 9), PORT), turned(rect(0, -8, 33, 8), PORT + 180));
  const rim = joined(body, disc(0, 0, 26.4));
  const gallery = turned(disc(28, 0, 4.4), PORT + 180);
  const shaft = disc(0, 0, 6.7);
  const channel = (deg, to) => joined(sectorOf(deg, 62, 9.6, 15.4), turned(rect(11, -4.2, to, 4.2), deg));
  const pieces = {
    ring: plate(minus(body, disc(...centre, GEROTOR.ringDia / 2 + 0.1), gallery), box, 0, 19, { step: 0.8 }),
    ports: plate(minus(body, shaft, channel(PORT, 40), channel(PORT + 180, 27), gallery), box, 0, 4, { step: 0.8 }),
    wall: plate(minus(rim, shaft, gallery), box, 0, 4, { step: 0.8 }),
    end: plate(minus(rim, shaft), box, 0, 4, { step: 0.8 }), // closes the gallery at both ends of the stack
    // Behind the pressure stage: from its port across to the filter's neck in the middle.
    feed: plate(minus(rim, gallery, disc(0, 0, 6), turned(rect(0, -4.2, 28, 4.2), PORT + 180)), box, 0, 4, { step: 0.8 }),
    lid: plate(minus(rim, disc(0, 0, 6)), box, 0, 3, { step: 0.8 }),
    inner: slab(poly(innerRotor(180)), 0, GEROTOR.thick, 0.2).rotateZ(ecc * RAD),
    outer: plate(minus(disc(0, 0, GEROTOR.ringDia / 2), ringHollow), [-20, -20, 20, 20], 0, GEROTOR.thick, { step: 0.5 }).rotateZ(ecc * RAD),
    centre,
  };
  stageCache.set(PORT, pieces);
  return pieces;
};

/** Where the oil leaves each side's pumps when its cooler is fitted beside the engine: x, y, z of the right one. */
export const OIL_OUT = [286, -17, 100];

export function buildPumps(rig, crank, cooled = false) {
  const { part, add, root } = rig, group = (parent = root) => { const g = new THREE.Group(); parent.add(g); return g; };
  const spinning = [];

  // ================================================================ drive: crank gear, idlers, pump gears
  const gear = (spec, bore, hub) => gearGeometry(spec.teeth, PUMP_MODULE, ...GEAR, bore, hub);
  add(part('pumpDrive', vec(0, -95, 0), crank), gear(PUMP_GEARS[0], 22.55, 24.6).clone().rotateZ(PUMP_GEARS[0].phase * RAD), M.steel, 'pumpGear:pump-crank');
  for (const spec of PUMP_GEARS.slice(1)) {
    const k = Math.sign(spec.x), g = group();
    g.position.set(spec.x, spec.y, 0);
    spinning.push([g, (deg) => spec.phase - spec.turn * deg]);
    const p = part('pumpDrive', vec(k * 160, -70, 170), g), idler = spec.id.endsWith('idler');
    add(p, gear(spec, idler ? 7.1 : 6.4, 11), M.steel, `pumpGear:${spec.id}`);
    if (idler) add(part('pumpDrive', vec(k * 160, -70, 170)), barZ(7, 133, 150, { chamfer: 0.5, seg: 40 }).translate(spec.x, spec.y, 0), M.journal);
  }

  for (const k of [-1, 1]) {
    const water = part('waterPumps', vec(k * 200, -120, 110)), oil = part('oilPumps', vec(k * 200, -150, -40));
    const on = (geo) => geo.translate(k * PX, PY, 0);
    const stages = k > 0 ? 5 : 3, end = FIRST - stages * STAGE, tilt = outletAngle(k);

    // ---- rotors on one shaft, and the rings around the oil rotors
    {
      const spin = group(), rings = group(), { inner, outer, centre } = stagePieces(portOf(k));
      spin.position.set(k * PX, PY, 0); rings.position.set(k * PX + centre[0], PY + centre[1], 0);
      spinning.push([spin, (deg) => rotorAngles(-deg * PUMP_RATIO).inner], [rings, (deg) => rotorAngles(-deg * PUMP_RATIO).ring]);
      const off = vec(k * 330, -150, -40), a = part('pumpDrive', off, spin), b = part('pumpDrive', off, rings), rows = Array.from({ length: stages }, (_, i) => FIRST - i * STAGE - 18.8);
      add(a, barZ(6.4, k > 0 ? end + 0.5 : end + 4.4, 141, { chamfer: 0.8, seg: 40 }), M.journal, 'pumpShaft');
      add(a, impeller(), M.billet, 'impeller');
      add(a, merge(rows.map((z) => inner.clone().translate(0, 0, z))), M.steel, `rotors:${k}`);
      add(b, merge(rows.map((z) => outer.clone().translate(0, 0, z))), M.bearing, `rings:${k}`);
    }

    // ---- water pump casing
    {
      const shell = spiral(3.6), hollow = spiral(0), cut = rect(-60, -60, 31, 60), turn = (geo) => on(geo.rotateZ(tilt * RAD));
      const open = (f) => (x, y) => Math.max(f(x, y), cut(x, y));
      const suction = joined(disc(0, 0, 24), rect(0, -13, 29, 13)), chamber = joined(disc(0, 0, 20), rect(0, -9, 40, 9));
      const out = [
        // suction chamber: end wall, ring with its opening on the outside
        on(plate(minus(joined(disc(0, 0, 25), rect(0, -13, 29, 13)), disc(0, 0, 6.7)), BOX, 59, 62, { bevel: 0.6 }).scale(k, 1, 1)),
        on(plate(minus(suction, chamber), BOX, 61.8, 84.2).scale(k, 1, 1)),
        // spiral casing: wall with the wheel's eye, spiral, back wall with the shaft seal
        turn(plate(minus(open(shell), disc(0, 0, 13)), BOX, 84, 89.4, { bevel: 0.8 })),
        turn(plate(minus(open(shell), hollow), BOX, 89.2, 103.4)),
        turn(plate(minus(open(shell), disc(0, 0, 6.7)), BOX, 103.2, 107.6, { bevel: 0.8 })),
        on(barZ(15, 107, 130, { hole: 9.4, chamfer: 0.8, seg: 56 })),
        // round flanges where the slots meet the pipes
        turn(alongZ(lathe([[6.8, -3], [15, -3], [15, 3], [6.8, 3], [6.8, -3]], 40)).rotateY(Math.PI / 2).translate(33.6, 25.1, 96.3)),
        on(alongZ(lathe([[9, -3], [16, -3], [16, 3], [9, 3], [9, -3]], 40)).rotateY(Math.PI / 2).translate(k * 31.6, 0, 73)),
      ];
      add(water, merge(out.map(outward)), M.cast, 'waterPumps');
      const seal = [on(barZ(9.3, 108, 114, { hole: 6.5, chamfer: 0.3, seg: 40 })), on(barZ(9.3, 119, 129, { hole: 6.5, chamfer: 0.3, seg: 40 }))];
      add(water, merge(seal), M.bearing);
      const screws = [];
      for (let i = 0; i < 8; i++) { const a = (i * 45 + 12) * RAD, r = 25.2 + (9 * ((TAU / 4 - a + 2 * TAU) % TAU)) / TAU; screws.push(new THREE.CylinderGeometry(2.6, 2.6, 4, 6).rotateX(Math.PI / 2).translate(r * Math.cos(a), r * Math.sin(a), 109.4)); }
      add(water, turn(merge(screws)), M.steel);

      // Suction from the radiator side; delivery up into the block's inlet.
      const zi = 132 - k * 9.1, bank = k > 0 ? 'right' : 'left', inlet = toEngine(bank, WATER_INLET), flow = toEngine(bank, [WATER_INLET[0] + 30, WATER_INLET[1] - 30]);
      const sx = (d) => k * (PX + d);
      add(water, pipe(route([[[sx(34), PY, 73], [sx(44), PY, 73], [sx(52), PY - 2, 74], [sx(70), PY - 7, 76]]], 14), { r: 11.4, wall: 2.2 }), M.cast, 'suction');
      const a = tilt * RAD, p0 = [k * PX + 36 * Math.cos(a) - 25.1 * Math.sin(a), PY + 36 * Math.sin(a) + 25.1 * Math.cos(a), 96.3];
      const dir = k > 0 ? [1, 0] : [0, 1], c1 = [p0[0] + (k > 0 ? 18 : 0), p0[1] + (k > 0 ? 0 : 10), k > 0 ? 97 : 104];
      const soft = [
        pipe(route([[p0, c1, [flow[0], flow[1], zi], [inlet[0], inlet[1], zi]]], 26), { r: 9.4, wall: 2.2, seg: 32 }),
        pipe(route([[[sx(62), PY - 4.6, 75.2], [sx(94), PY - 14, 78]]]), { r: 14.4, wall: 2.8, seg: 36 }),
      ];
      add(water, merge(soft), M.rubber, 'waterHoses');
      const clips = [[[sx(65), PY - 5.5, 75.4], [sx(69), PY - 6.7, 75.8]]];
      const near = (p, q, d) => { const v = vec(...q).sub(vec(...p)).setLength(d).add(vec(...p)); return v.toArray(); };
      clips.push([near(p0, c1, 4), near(p0, c1, 8)], [near([inlet[0], inlet[1], zi], [flow[0], flow[1], zi], 4), near([inlet[0], inlet[1], zi], [flow[0], flow[1], zi], 8)]);
      add(water, merge(clips.map((c, i) => pipe(route([c]), { r: i ? 10.8 : 15.8, wall: 1.2, seg: 36 }))), M.steel, 'waterClips');
    }

    // ---- drive case: an open ring around the gears, closed by a wall on each side, outside the crankcase only
    {
      const gears = PUMP_GEARS.filter((g) => Math.sign(g.x) === 1).map((g) => [g.x, g.y, (g.teeth * PUMP_MODULE) / 2 + 2.4]);
      const inside = (x, y) => { let d = Infinity; for (const [a, b, r] of gears) { const e = Math.hypot(x - a, y - b) - r, h = Math.max(0, 14 - Math.abs(d - e)) / 14; d = Math.min(d, e) - (isFinite(d) ? h * h * 3.5 : 0); } return d; };
      const wallLine = (x, y) => (y > -30 ? 99.7 + ((y - 19) * 11.7) / 49 : 88 + ((y + 30) * 14) / 39) - 1.5 - x; // negative outside the crankcase wall
      const outside = (o) => (x, y) => Math.max(inside(x, y) - o, wallLine(x, y));
      const box = [60, -100, 185, 40], flip = (g) => outward(g.scale(k, 1, 1)), hole = disc(PX, PY, 6.7);
      const solid = [
        flip(plate(minus(outside(4.2), inside), box, CASE[1] - 0.2, CASE[2] + 0.2, { step: 1.6 })),
        flip(plate(minus(outside(4.2), hole), box, CASE[0], CASE[1], { step: 1.6, bevel: 0.6 })),
        flip(plate(outside(4.2), box, CASE[2], CASE[3], { step: 1.6, bevel: 0.6 })),
        on(barZ(13, CASE[2], CASE[3] + 2.4, { chamfer: 1, seg: 48 })),
      ];
      add(oil, merge(solid), M.cast, 'driveCase');
    }

    // ---- oil stages: rotor ring, port plate, wall; one fitting and hose for each suction port
    {
      const PORT = portOf(k), S = stagePieces(PORT), d = [Math.cos(PORT * RAD), Math.sin(PORT * RAD)], hoses = [], ends = [];
      const list = [on(S.end.clone().scale(1, 1, 0.75).translate(0, 0, FIRST))], at = (r) => [k * PX + r * d[0], PY + r * d[1]];
      for (let i = 0; i < stages; i++) {
        const z = FIRST - i * STAGE, zz = z - 17;
        list.push(on(S.ring.clone().translate(0, 0, z - 19)), on(S.ports.clone().translate(0, 0, z - 23)), on((i < stages - (k > 0 ? 1 : 2) ? S.wall : k > 0 || i < stages - 1 ? S.end : S.feed).clone().translate(0, 0, z - 27)));
        hoses.push(pipe(route([[[...at(33), zz], [...at(38), zz], [k * 101, -82, zz], [k * 80, -62, zz]]], 14), { r: 5.6, wall: 1.4, side: [0, 0, 1], seg: 22 }));
        ends.push(new THREE.CylinderGeometry(7.4, 7.4, 6, 6).rotateZ((PORT + 90) * RAD).translate(...at(33.4), zz));
      }
      if (k < 0) list.push(on(S.lid.clone().translate(0, 0, end - 3)));
      add(oil, merge(list), M.billet, 'oilPumps'); add(oil, merge(hoses), M.hose, 'oilHoses'); add(oil, merge(ends), M.fitting);
      add(oil, merge(Array.from({ length: 6 }, (_, i) => on(new THREE.CylinderGeometry(2.4, 2.4, 3.4, 6).rotateX(Math.PI / 2).translate(21 * Math.cos((PORT + 30 + i * 60) * RAD), 21 * Math.sin((PORT + 30 + i * 60) * RAD), end - (k > 0 ? 1.6 : 4.6))))), M.bolt, 'oilBolts');
      // All pressure ports share one gallery along the top of the stack; from there the oil goes to its cooler and tank.
      const [gx, gy] = at(-28), gz = FIRST - 9;
      add(oil, pipe(route([[[gx + k * 12, gy, gz], [k * 176, gy + 2, gz], [k * 206, -20, gz + 8], [k * 214, -14, cooled ? 88 : 96]], cooled ? [[k * 214, -14, 88], [k * 222, -9, 113], [k * 252, -17, 100], [k * 274, -17, 100]] : [[k * 214, -14, 96], [k * 218, -11, 118], [k * 206, 0, 150], [k * 206, 0, 186]]], 22), { r: 7.6, wall: 1.6, side: [0, 1, 0], seg: 28 }), M.hose, 'oilOut');
      add(oil, merge([new THREE.CylinderGeometry(9, 9, 9, 6).rotateZ(Math.PI / 2).translate(gx + k * 11, gy, gz),
        cooled ? new THREE.CylinderGeometry(10, 10, 10, 6).rotateZ(Math.PI / 2).translate(k * 278, OIL_OUT[1], OIL_OUT[2])
          : merge([barZ(8.6, 188, 197, { hole: 6, chamfer: 0.8, seg: 32 }), new THREE.CylinderGeometry(10, 10, 8, 6).rotateX(Math.PI / 2).translate(0, 0, 185)]).translate(k * 206, 0, 0)]), M.fitting);

      // The left stack is shorter; its last stage presses the oil through a filter.
      if (k < 0) {
        const z0 = end - 95, z1 = end - 6;
        add(oil, on(alongZ(lathe([[0, z0], [19, z0], [23, z0 + 4], [23, z1 - 10], [25, z1 - 8], [25, z1], [6, z1], [6, z1 - 6], [20.6, z1 - 6], [20.6, z0 + 5], [18, z0 + 2.6], [0, z0 + 2.6]], 64))), M.billet, 'oilFilter');
        add(oil, on(barZ(11, z1 - 1, end - 2.8, { hole: 6, chamfer: 0.4, seg: 36 })), M.steel);
        const star = (o) => Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * TAU, r = (i % 4 < 2 ? 17.6 : 11.2) + o; return [r * Math.cos(a), r * Math.sin(a)]; });
        const paper = poly(star(0.45)); paper.holes.push(new THREE.Path(star(-0.45).reverse().map(([x, y]) => new THREE.Vector2(x, y))));
        add(oil, on(slab(paper, z0 + 9, z1 - 11)), M.ceramic, 'filterPaper');
        add(oil, on(merge([barZ(18.8, z0 + 6, z0 + 9.4, { chamfer: 0.5, seg: 48 }), barZ(18.8, z1 - 11.4, z1 - 8, { hole: 7, chamfer: 0.5, seg: 48 }), barZ(8.6, z0 + 9, z1 - 8, { hole: 7.6, chamfer: 0.1, seg: 36 })])), M.steel);
      }
    }
  }
  return (deg) => { for (const [g, angle] of spinning) g.rotation.z = angle(deg) * RAD; };
}

/** Bank-frame end of the block's water inlet. */
export const WATER_INLET = [102, 131];
