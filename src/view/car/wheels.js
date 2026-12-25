// Wheels, brakes, uprights, suspension and steering. Joints and motion come from core/car.js.
import * as THREE from 'three';
import { CAR, HUBS, LINKS, CAMBER, TYRES, lift, place } from '../../core/car.js';
import { RAD } from '../../core/spec.js';
import { MATERIALS as M } from '../materials.js';
import { TAU, lathe, slab, hex, merge, aim, smooth } from '../shapes.js';
import { curve, strut, bend, solid, plate, range } from './surface.js';

/** Share of its section that a suspension arm loses towards the wheel. */
export const ARM_TAPER = 0.2;
const v3 = (p) => new THREE.Vector3(...place(p));
/** Solid of revolution about the axle from [radius, distance outboard] points. */
const spun = (pts, seg = 128, start = 0, length = TAU) => lathe(pts, seg, start, length).rotateZ(-Math.PI / 2);
const cyl = (r, a, b, seg = 40) => new THREE.CylinderGeometry(r, r, b - a, seg).rotateZ(-Math.PI / 2).translate((a + b) / 2, 0, 0);
const ring = (r0, r1, a, b, c = 1.5, seg = 96) => spun([[r0, a + c], [r0 + c, a], [r1 - c, a], [r1, a + c], [r1, b - c], [r1 - c, b], [r0 + c, b], [r0, b - c], [r0, a + c]], seg);
const around = (n, f) => merge(Array.from({ length: n }, (_, i) => f(i).rotateX((i / n) * TAU)));

function tyre({ dia, tread, rim, bead }) {
  const R = dia / 2, h = tread / 2, c = rim / 2, b = bead / 2;
  const outer = curve([[R, 0], [R - 0.3, h * 0.42], [R - 1.6, h * 0.8], [R - 5, h - 3], [R - 15, h + 7], [R - 32, h + 15], [R - 58, Math.max(h + 20, b + 8)], [R - 88, Math.max(h + 18, b + 7)], [246, b + 3], [234, b - 3]], 26);
  const inner = curve([[234, b - 22], [250, b - 17], [R - 88, b - 3], [R - 50, h + 8], [R - 22, h], [R - 15, h * 0.85], [R - 15, h * 0.45], [R - 15, 0]], 14);
  const half = [...outer, ...inner], full = [...half, ...half.slice(1, -1).reverse().map(([r, a]) => [r, -a])];
  const side = (r) => { const i = outer.findIndex(([q]) => q < r), [p, q] = [outer[i - 1], outer[i]]; return p[1] + ((q[1] - p[1]) * (r - p[0])) / (q[0] - p[0]); };
  const band = (r0, r1) => [...range(4, (s) => { const r = r0 + (r1 - r0) * s; return [r, side(r) + 0.7]; }), ...range(4, (s) => { const r = r1 + (r0 - r1) * s; return [r, side(r) - 1]; })];
  return {
    body: spun([...full, full[0]].map(([r, a]) => [r, a + c]), 144),
    // Broken ring and the size in plain figures; drawn once for each side of the car, so that both can be read.
    marks: [1, -1].map((k) => merge([
      ...[0, 1].flatMap((e) => [[R - 50, R - 45]].map(([a, d]) => { const p = band(a, d); return spun([...p, p[0]].map(([r, q]) => [r, q + c]), 72, e * Math.PI - 0.85, 1.7); })),
      ...[0, 1].map((e) => lettering(`${tread}/${dia}-18`, R - 47, 21, (r) => side(r) + c, e * Math.PI, -k))])),
  };
}

/** Strokes of the few signs a tyre's size needs, in a box 0.6 wide and 1 high. */
const SIGNS = (() => {
  const O = (x, y, a, b, from, to, n = 14) => range(n, (u) => { const t = (from + (to - from) * u) * TAU; return [x + a * Math.sin(t), y + b * Math.cos(t)]; });
  return {
    0: [O(0.3, 0.5, 0.26, 0.46, 0, 1, 24)], 2: [[...O(0.3, 0.7, 0.26, 0.26, -0.22, 0.36), [0.05, 0.04], [0.56, 0.04]]], 3: [O(0.28, 0.74, 0.24, 0.22, -0.2, 0.5), O(0.28, 0.28, 0.27, 0.25, 0, 0.7)],
    5: [[[0.52, 0.96], [0.1, 0.96], [0.07, 0.54], ...O(0.29, 0.33, 0.27, 0.29, -0.08, 0.7)]], 7: [[[0.04, 0.96], [0.56, 0.96], [0.2, 0.04]]], 1: [[[0.12, 0.78], [0.32, 0.96], [0.32, 0.04]]],
    8: [O(0.3, 0.73, 0.22, 0.23, 0, 1, 20), O(0.3, 0.27, 0.26, 0.24, 0, 1, 20)], '/': [[[0.06, 0], [0.5, 1]]], '-': [[[0.1, 0.48], [0.5, 0.48]]],
  };
})();
/** A line of signs around the axle on a wall that lies `at(r)` outboard, its middle at the angle `turn`. k: 1 or -1, the way it reads. */
function lettering(text, r0, high, at, turn, k) {
  const step = high * 0.82, wide = high * 0.075, all = [];
  [...text].forEach((sign, i) => SIGNS[sign].forEach((line) => {
    const pts = line.map(([x, y]) => [(i - text.length / 2) * step + x * high, (y - 0.5) * high]);
    all.push(solid(pts.map(([x, y], j) => {
      const [a, b] = [pts[Math.max(0, j - 1)], pts[Math.min(pts.length - 1, j + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * wide, (b[0] - a[0]) / l * wide];
      return [[1, -1], [1, 0.6], [-1, 0.6], [-1, -1]].map(([s, h]) => { const r = r0 + y + n[1] * s, q = turn + (k * (x + n[0] * s)) / r0; return [CAR.XPU + 200 - r * Math.sin(q), at(r) + h, 90 + r * Math.cos(q)]; });
    })));
  }));
  return merge(all);
}

function rim({ rim: W }) {
  const barrel = [[248, 0], [248, 8], [240, 11], [233, 14], [231, 18], [230, 46], [222, 52], [205, 70], [204, W * 0.52], [212, W - 74], [228, W - 56], [231, W - 44], [231, W - 18], [233, W - 14], [240, W - 11], [248, W - 8], [248, W]];
  const inside = [[242, W], [236, W - 6], [226, W - 14], [225, W - 40], [206, W - 74], [198, W * 0.52], [199, 70], [216, 48], [224, 42], [225, 14], [236, 7], [242, 0]];
  const hub = W - 96;
  const body = [spun([...barrel, ...inside, barrel[0]], 128), ring(36, 74, hub - 16, hub + 16, 2)];
  // Ten forked spokes, open to the outside: slim, rounded, dished from the nut out to the edge of the barrel.
  const spoke = [], loop = range(13, (q) => { const a = ((q * 13) / 14) * TAU, c = Math.cos(a), t = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.7, Math.sign(t) * Math.abs(t) ** 0.7]; });
  for (const s of [-1, 1]) spoke.push(solid(range(11, (u) => {
    const r = 58 + 170 * u, a = s * (0.02 + 0.135 * Math.max(0, u - 0.18) ** 0.9), w = 6.6 - 1.4 * u + 7 * Math.max(0, u - 0.82) ** 1.2 * 5, x = hub + 6 + 26 * u ** 1.6 + 16 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u), t = 14 - 5 * u;
    return loop.map(([p, q]) => { const b = a + (p * w) / r; return [CAR.XPU + 200 - r * Math.sin(b), x + q * t, 90 + r * Math.cos(b)]; });
  })));
  body.push(around(10, () => merge(spoke.map((g) => g.clone()))), spun([[40, hub + 22], [60, hub + 20], [70, hub + 12], [70, hub - 8], [40, hub - 8], [40, hub + 22]], 96));
  const nut = [ring(20, 38, hub + 15, hub + 30, 3, 48), around(6, () => new THREE.BoxGeometry(26, 9, 12).translate(hub + 40, 28, 0)), spun([[19, hub + 28], [30, hub + 28], [26, hub + 58], [19, hub + 58], [19, hub + 28]], 48)];
  return { body: merge(body), nut: merge(nut), hub };
}

function brake(front) {
  const R = front ? 167 : 137, T = front ? 32 : 30, a0 = front ? 62 : 70, r0 = front ? 104 : 84, a1 = a0 + T;
  const disc = ring(r0, R, a0, a1, 1.2, 128), rows = front ? 7 : 5, holes = [];
  for (let k = 0; k < rows; k++) for (let i = 0; i < 90; i++) holes.push(new THREE.CircleGeometry(1.35, 7).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).translate(a0 + 4 + ((T - 8) * k) / (rows - 1), R + 0.15, 0).rotateX(((i + (k % 2) / 2) / 90) * TAU));
  const bell = merge([spun([[58.2, a1 + 4], [r0 + 10, a1 + 4], [r0 + 10, a1 + 1], [r0 + 1, a1 + 1], [r0 + 1, a0 + 4], [r0 - 5, a0 + 4], [r0 - 5, a1 - 3], [60, a1 - 3], [58.2, a1 - 3], [58.2, a1 + 4]], 96), around(12, () => cyl(4, a1 + 2, a1 + 8, 6).translate(0, r0 + 5, 0))]);
  // Caliper: two cheeks and bridges over the edge of the disc, on the rear side of the front wheel and the front side of the rear one.
  const span = front ? 1.28 : 1.0, cheek = (lo, hi, x0, x1) => { const s = new THREE.Shape(); s.absarc(0, 0, hi, -span / 2, span / 2, false); s.absarc(0, 0, lo, span / 2, -span / 2, true); s.closePath(); return slab(s, x0, x1, 3, 24).rotateY(Math.PI / 2); };
  const lo = R - 58, up = R + 15, body = [cheek(lo, up, a0 - 36, a0 - 9), cheek(lo, up, a1 + 9, a1 + 36), cheek(R + 5, up, a0 - 20, a1 + 20)], pots = [], n = front ? 4 : 3;
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * (span - 0.12); for (const x of [a0 - 42, a1 + 30]) pots.push(cyl(15, x, x + 12, 32).translate(0, 0, -(R - 28)).rotateX(-t)); }
  const pads = [cheek(R - 50, R - 4, a0 - 9, a0 - 0.6), cheek(R - 50, R - 4, a1 + 0.6, a1 + 9)];
  const turn = front ? 1 : -1; // z sign of the side the caliper sits on
  const seat = (g) => (turn > 0 ? g : g.rotateY(Math.PI).translate(a0 + a1, 0, 0));
  return { disc, holes: merge(holes), bell, caliper: merge([...body.map(seat), ...pots.map((g) => seat(g))]), pads: merge(pads.map(seat)) };
}

/** Everything that hangs on one axle, drawn for the +Y side; the other side is the same group mirrored. */
export function* wheelSteps({ part, add, root }) {
  const vec = (X, Y, Z) => new THREE.Vector3(Y, Z, -X), sides = [];
  for (const axle of ['front', 'rear']) {
    yield axle === 'front' ? 'wheels' : 'suspension';
    const front = axle === 'front', T = TYRES[axle], L = LINKS[axle], hub = v3(HUBS[axle]), low = v3(L.lower.out), top = v3(L.upper.out);
    const shapes = { tyre: tyre(T), rim: rim(T) };
    shapes.brake = brake(front);
    // Upright, in wheel coordinates: bearing housing with an arm to each joint.
    const J = (p) => { const q = v3(p).sub(hub); return [q.x, q.y, q.z]; };
    const lug = (to, r0, r1) => { const [x, y, z] = to, l = Math.hypot(y, z), dir = [0, y / l, z / l]; return solidBetween([20, dir[1] * 40, dir[2] * 40], [x, y, z], r0, r1); };
    const upright = merge([ring(47, 64, -8, 52, 2.5), lug(J(L.lower.out), [30, 24], [15, 13]), lug(J(L.upper.out), [30, 24], [15, 13]), lug(J(L.track.out), [16, 14], [11, 10]),
      ...[L.lower.out, L.upper.out, L.track.out].map((p) => new THREE.SphereGeometry(14, 24, 16).translate(...J(p)))]);
    const axleShaft = merge([ring(27, 46, -14, 60, 2), ring(24, 50, 100, shapes.rim.hub - 16, 2), ring(40, 58, 58, 104, 2), cyl(17, 58, shapes.rim.hub + 62, 32)]);
    // Drum: the carbon shell between brake and rim, with the scoop that feeds it cooling air.
    const drumR = front ? 192 : 172, end = front ? 148 : 152;
    const drum = merge([spun([[drumR - 3, -30], [drumR, -30], [drumR, end - 8], [drumR - 8, end], [118, end + 3], [72, end + 1], [72, end - 2], [118, end], [drumR - 9, end - 3], [drumR - 3, end - 9], [drumR - 3, -30]], 128),
      drumBack(drumR, front ? [[L.upper, 72, 21], [L.lower, 98, 21], [L.track, 72, 18]] : [[L.upper, 102, 21], [L.lower, 102, 21], [L.track, 72, 18]], hub)]);
    const W = (x, y, z) => [CAR.XPU + 200 - z, x, y + 90]; // wheel coordinates to car coordinates, for the free-form helpers
    const scoop = bend(front ? [W(-40, 74, 245), W(-42, 68, 188), W(-34, 56, 130), W(-22, 42, 90)] : [W(-46, 60, 245), W(-48, 54, 185), W(-38, 40, 130), W(-24, 26, 95)], (u) => 46 - 8 * u, { n: 24, seg: 32, flat: front ? [0.68, 1.12] : [0.62, 1.35], wall: 2.5 });

    // Small deflectors beside the drum keep the tyre's dirty air away from the floor.
    const X0 = CAR.XPU + 200, soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const stay = (y, z, x) => cyl(4.5, x, -27, 16).translate(0, y, z);
    const fins = merge(front
      ? [plate({ x: [X0 + 136, X0 + 268], low: (X) => 90 - 176 + 40 * soft(X0 + 220, X0 + 268, X), high: (X) => 90 + 84 - 70 * soft(X0 + 170, X0 + 268, X), y: (X) => -46 - 26 * soft(X0 + 150, X0 + 268, X), t: 6, n: 24, m: 20 }), stay(-96, -148, -44), stay(26, -148, -44)]
      : [plate({ x: [X0 + 40, X0 + 236], low: (X) => 90 - 236 + 30 * soft(X0 + 120, X0 + 40, X), high: (X) => 90 - 128 + 30 * soft(X0 + 80, X0 + 200, X), y: (X) => -44 - 16 * soft(X0 + 60, X0 + 236, X), t: 6, n: 28, m: 14 }), stay(-138, -70, -42),
        ...[-206, -172, -138].map((y, i) => strut([X0 + 176 + 10 * i, -52, 90 + y], [X0 + 184 + 10 * i, -112, 90 + y + 16], 62, 7, { up: 0.12 }))]);
    for (const k of [1, -1]) {
      const mirror = new THREE.Group(); mirror.scale.x = k; root.add(mirror);
      const corner = new THREE.Group(); mirror.add(corner); // stands on the lower joint, turns about the line to the upper one
      const wheel = new THREE.Group(); wheel.position.copy(hub).sub(low); wheel.rotation.z = -CAMBER[axle] * RAD; corner.add(wheel);
      const spin = new THREE.Group(); wheel.add(spin);
      const X = front ? -160 : 260, out = (d, up = 0) => vec(X, k * d, up);
      const P = { tyre: part('tyres', out(1180), spin), rim: part('rims', out(860), spin), brake: part('brakes', out(560), spin), still: part('brakes', out(560), wheel), upright: part('uprights', out(360), wheel), drum: part('brakeDucts', out(700), wheel) };
      add(P.tyre, shapes.tyre.body, M.tyre, 'tyre'); add(P.tyre, shapes.tyre.marks[k > 0 ? 0 : 1], M.sign, 'tyreMark');
      add(P.rim, shapes.rim.body, M.rim, 'rim'); add(P.rim, shapes.rim.nut, M.orange, 'wheelNut');
      add(P.brake, shapes.brake.disc, M.brake, 'brakeDisc'); add(P.brake, shapes.brake.holes, M.rubber, 'discHoles'); add(P.brake, shapes.brake.bell, M.titanium, 'discBell');
      add(P.still, shapes.brake.caliper, M.billet, 'caliper'); add(P.still, shapes.brake.pads, M.brake, 'pads');
      add(P.upright, upright, M.frame, 'upright'); add(P.upright, axleShaft, M.steel, 'axle');
      add(P.drum, drum, M.drum, 'drum'); add(P.drum, scoop, M.skin, 'brakeScoop'); add(P.drum, fins, M.drum, 'drumFins');

      // Arms: each hangs on its inner joint and follows the outer one.
      const arms = [], hang = (id, inner, outer, chord, thick, up, m = M.skin, offset = out(0)) => {
        const g = part(id, offset, mirror), pivot = new THREE.Group(), a = v3(inner), b = v3(outer);
        g.add(pivot); pivot.position.copy(a);
        const shape = strut(inner, outer, chord, thick, { up, taper: ARM_TAPER });
        add(pivot, shape.translate(-a.x, -a.y, -a.z), m, 'arm');
        const tips = merge([0, 1].map((e) => { const d = b.clone().sub(a), q = new THREE.SphereGeometry(e ? 11 : 12, 20, 14); return e ? q.translate(d.x, d.y, d.z) : q; }));
        add(pivot, tips, M.steel, 'joint');
        const rest = b.clone().sub(a).normalize();
        arms.push({ pivot, a, b, rest });
        return arms.at(-1);
      };
      const id = front ? 'frontSuspension' : 'rearSuspension', off = vec(0, 0, 0);
      const chord = front ? 88 : 92, tilt = front ? 0.1 : 0.06;
      const high = front ? 64 : chord, upA = hang(id, L.upper.in[0], L.upper.out, high, 21, tilt, M.skin, off), upB = hang(id, L.upper.in[1], L.upper.out, high, 21, tilt, M.skin, off);
      const loA = hang(id, L.lower.in[0], L.lower.out, chord, 21, tilt, M.skin, off), loB = hang(id, L.lower.in[1], L.lower.out, chord, 21, tilt, M.skin, off);
      const tr = hang(front ? 'steering' : id, L.track.in, L.track.out, 62, 18, tilt, M.skin, off), pr = hang(id, L.push.in, L.push.out, 52, 23, 0, M.skin, off);
      sides.push({ axle, k, mirror, wheel, corner, spin, low, top, hub, track: v3(L.track.out), push: v3(L.push.out), upA, upB, loA, loB, tr, pr, lower: L.lower });
    }
  }

  // Inboard: rockers, torsion bars and dampers inside the survival cell, and on the gearbox.
  yield 'suspension';
  const rockers = [];
  for (const axle of ['front', 'rear']) {
    const L = LINKS[axle], g = part(axle === 'front' ? 'frontSuspension' : 'rearSuspension', vec(0, 0, 0)), [x, y, z] = L.push.in, fore = axle === 'front', y1 = 96, low = fore ? 34 : 62, damp = fore ? z + 10 : 360; // at the rear all of it lies below the tailpipe
    for (const k of [1, -1]) {
      const pivot = new THREE.Group(), at = v3([x + 10, k * y1, z - low]);
      pivot.position.copy(at); g.add(pivot);
      const out = new THREE.Vector3(k * (y - y1), low, 10), inn = new THREE.Vector3(-k * 22, fore ? 44 : -3, -14);
      add(pivot, merge([hex(1, 0, 1).scale(16, 60, 16).translate(0, -30, 0).rotateX(Math.PI / 2), between(new THREE.Vector3(), out, 9), between(new THREE.Vector3(), inn, 9), new THREE.SphereGeometry(13, 20, 14).translate(...out.toArray()), new THREE.SphereGeometry(12, 20, 14).translate(...inn.toArray())]), M.titanium, 'rocker');
      rockers.push({ pivot, k, axle });
      add(g, cylZ(11, at, axle === 'front' ? 220 : 190), M.steel, 'torsionBar');
      add(g, merge([cylZ(18, at, 24, axle === 'front' ? 200 : 170), cylZ(24, at, 10, 20)]), M.billet, 'torsionBarMount');
    }
    // One damper across the car between the two rockers.
    const c = v3([x + 24, 0, damp]);
    add(g, merge([new THREE.CylinderGeometry(19, 19, 74, 40).rotateZ(Math.PI / 2).translate(c.x, c.y, c.z), new THREE.CylinderGeometry(9, 9, 150, 24).rotateZ(Math.PI / 2).translate(c.x, c.y, c.z)]), M.billet, 'damper');
    add(g, coil(c, 27, 3.6, 66, 6), M.orange, 'damperSpring');
  }
  const st = part('steering', vec(0, 0, 0)), rack = new THREE.Group(), R = LINKS.front.track.in;
  st.add(rack);
  add(rack, new THREE.CylinderGeometry(11, 11, 2 * R[1], 32).rotateZ(Math.PI / 2).translate(0, R[2] - 90, 2280 - R[0]), M.steel, 'rack');
  add(st, merge([new THREE.CylinderGeometry(22, 22, 206, 40).rotateZ(Math.PI / 2).translate(0, R[2] - 90, 2280 - R[0]), new THREE.CylinderGeometry(26, 26, 62, 40).rotateX(0.5).translate(0, R[2] - 66, 2280 - R[0])]), M.billet, 'rackHousing');

  const p = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  return {
    corners: sides,
    /** steer: degrees at the road wheels; travel: mm up; roll: radians turned by the wheels; split: how much more the outer ones did. */
    pose({ steer = 0, travel = 0, roll = 0, split = 0 }) {
      const now = { front: lift('front', travel), rear: lift('rear', travel) };
      for (const s of sides) {
        const n = now[s.axle], low = p.set(n.low[0], n.low[1] - 90, s.low.z).clone(), lean = new THREE.Quaternion().setFromAxisAngle(Z, -n.lean * RAD);
        const king = s.top.clone().sub(s.low).applyQuaternion(lean).normalize(), turn = s.axle === 'front' ? steer * s.k * RAD : 0;
        s.corner.position.copy(low); s.corner.quaternion.setFromAxisAngle(king, turn).multiply(lean);
        s.spin.rotation.x = (roll - s.k * split) * (s.axle === 'front' ? TYRES.rear.dia / TYRES.front.dia : 1);
        const joint = (at) => at.clone().sub(s.low).applyQuaternion(s.corner.quaternion).add(low);
        const top = joint(s.top), track = joint(s.track), follow = (arm, to, from = arm.a) => { arm.pivot.position.copy(from); arm.pivot.quaternion.setFromUnitVectors(arm.rest, d.subVectors(to, from).normalize()); };
        follow(s.upA, top); follow(s.upB, top); follow(s.loA, low); follow(s.loB, low);
        // The rack slides so that the track rod keeps its length.
        const L = s.tr.a.distanceTo(s.tr.b), dy = track.y - s.tr.a.y, dz = track.z - s.tr.a.z, x = track.x - Math.sqrt(L * L - dy * dy - dz * dz);
        follow(s.tr, track, p.set(x, s.tr.a.y, s.tr.a.z).clone());
        if (s.k > 0 && s.axle === 'front') rack.position.x = x - s.tr.a.x;
        // The push rod's foot rides on the lower arm; its head turns the rocker.
        const share = (s.push.x - s.loA.a.x) / (s.low.x - s.loA.a.x), foot = s.push.clone(); foot.y += (low.y - s.low.y) * share; foot.x += (low.x - s.low.x) * share;
        const len = s.pr.a.distanceTo(s.pr.b), dir = d.subVectors(s.pr.a, foot).normalize().clone(), head = foot.clone().addScaledVector(dir, len);
        follow(s.pr, foot, head);
        const push = head.clone().sub(s.pr.a).dot(dir);
        for (const r of rockers) if (r.axle === s.axle && r.k === s.k) r.pivot.rotation.z = s.k * (push / 62);
      }
    },
  };
}
/** Inner wall of the drum: a ring whose opening reaches out where a suspension arm has to pass and move. */
function drumBack(R, arms, hub) {
  const N = 256, open = new Float32Array(N).fill(92), at = -31;
  for (const [{ in: inner, out }, chord, thick] of arms) {
    const legs = Array.isArray(inner[0]) ? inner : [inner], b = v3(out), spots = [];
    for (const leg of legs) { const a = v3(leg), t = (hub.x + at - a.x) / (b.x - a.x), y = a.y + (b.y - a.y) * t - hub.y, z = a.z + (b.z - a.z) * t - hub.z; for (const e of [-1, 0, 1]) for (const f of [-1, 1]) spots.push([y + f * (thick / 2 + 12), z - e * (chord / 2 + 6) + chord * -0.1]); }
    const mid = spots.reduce((s, q) => [s[0] + q[0], s[1] + q[1]], [0, 0]), a0 = Math.atan2(mid[1], mid[0]), turn = (a) => Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    const angles = spots.map(([y, z]) => turn(Math.atan2(z, y))), lo = Math.min(...angles), hi = Math.max(...angles), far = Math.min(R - 7, Math.max(...spots.map((q) => Math.hypot(...q))));
    for (let i = 0; i < N; i++) { const d = turn((i / N) * TAU), e = Math.max(lo - d, d - hi, 0) / 0.09; if (e < 1) open[i] = Math.max(open[i], 92 + (far - 92) * (1 - e * e * (3 - 2 * e))); }
  }
  const g = spun([[92, -34], [R, -31], [R, -28], [92, -31], [92, -34]], N), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z);
    if (r > 100) continue;
    const q = open[Math.round(((Math.atan2(z, y) + TAU) / TAU) * N) % N] / r;
    p.setXYZ(i, p.getX(i), y * q, z * q);
  }
  return smooth(g, 0.6);
}
/** Tapered solid from a to b in wheel coordinates; sizes are half widths across the axle and across the arm. */
function solidBetween(a, b, s0, s1) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = B.clone().sub(A).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(t, -t.x).normalize(), w = new THREE.Vector3().crossVectors(t, u);
  const back = (v) => [CAR.XPU + 200 - v.z, v.x, v.y + 90];
  return solid(range(6, (e) => range(19, (i) => { const a0 = (i * 19 / 20) * TAU, c = Math.cos(a0), s = Math.sin(a0), k = [0, 1].map((j) => s0[j] + (s1[j] - s0[j]) * Math.sqrt(e)); return back(A.clone().lerp(B, e).addScaledVector(u, k[0] * Math.sign(c) * Math.abs(c) ** 0.6).addScaledVector(w, k[1] * Math.sign(s) * Math.abs(s) ** 0.6)); })));
}
const between = (a, b, r) => aim(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 20).translate(0, a.distanceTo(b) / 2, 0), a.toArray(), b.clone().sub(a).toArray());
const cylZ = (r, at, length, from = 0) => new THREE.CylinderGeometry(r, r, length, 32).rotateX(Math.PI / 2).translate(at.x, at.y, at.z - from - length / 2);
function coil(c, r, w, length, turns) {
  return bend(range(turns * 8, (u) => [CAR.XPU + 200 - (c.z + r * Math.cos(u * turns * TAU)), c.x + (u - 0.5) * length, c.y + 90 + r * Math.sin(u * turns * TAU)]), w, { n: turns * 24, seg: 12 });
}
