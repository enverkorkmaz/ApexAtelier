// Free-form bodywork: smooth surfaces from a net of control points, thin closed shells around them, wing sections,
// plates and struts. Everything is given in car coordinates [X, Y, Z] (core/car.js) and comes out in the engine frame.
import * as THREE from 'three';
import { place } from '../../core/car.js';
import { TAU } from '../shapes.js';

/** Weights of a clamped cubic B-spline with n control points at t from 0 to 1: [first point, four weights]. */
function spline(n) {
  const p = Math.min(3, n - 1), spans = n - p, knot = (i) => Math.max(0, Math.min(spans, i - p));
  return (t) => {
    const u = Math.min(t, 1 - 1e-9) * spans, k = Math.floor(u) + p, w = [1], left = [], right = [];
    for (let j = 1; j <= p; j++) {
      left[j] = u - knot(k + 1 - j); right[j] = knot(k + j) - u;
      let kept = 0;
      for (let r = 0; r < j; r++) { const q = w[r] / (right[r + 1] + left[j - r]); w[r] = kept + right[r + 1] * q; kept = left[j - r] * q; }
      w[j] = kept;
    }
    return [k - p, w];
  };
}
const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Surface through a net. stations: [{ x, p: [[Y, Z], ...] }] with the same number of points in each. The surface is
 * drawn towards the points without touching them, so it has no kinks and stays inside any convex space they lie in.
 * Returns rows of [X, Y, Z]: rows run back along the car, columns along a section.
 */
export function net(stations, nu = 90, nv = 60, { from = 0, to = 1 } = {}) {
  const U = spline(stations.length), V = spline(stations[0].p.length), across = range(nv, (t) => V(t));
  return range(nu, (s) => {
    const [i0, w] = U(from + (to - from) * s), size = stations[0].p.length;
    const line = Array.from({ length: size }, (_, j) => w.reduce((q, k, i) => { const { x, p } = stations[i0 + i], [y, z] = p[j]; return [q[0] + k * (p[j][2] ?? x), q[1] + k * y, q[2] + k * z]; }, [0, 0, 0]));
    return across.map(([j0, v]) => v.reduce((q, k, j) => { const c = line[j0 + j]; return [q[0] + k * c[0], q[1] + k * c[1], q[2] + k * c[2]]; }, [0, 0, 0]));
  });
}
/** One curve through control points of any size. */
export const curve = (pts, n = 40) => { const B = spline(pts.length); return range(n, (t) => { const [i, w] = B(t); return pts[0].map((_, c) => w.reduce((q, k, j) => q + k * pts[i + j][c], 0)); }); };
/** A half section from an open lower edge to the top middle, completed to an arch. */
export const arched = (rows) => rows.map((r) => [...r.map(([x, y, z]) => [x, -y, z]), ...r.slice(0, -1).reverse()]);
/** A half section from the bottom middle to the top middle, completed to a full ring open at the top middle. */
export const mirrored = (rows) => rows.map((r) => [...r.slice().reverse().map(([x, y, z]) => [x, -y, z]), ...r.slice(1)]);

const V3 = (p) => new THREE.Vector3(...place(p));
/** Smooth normals of a grid of points; collapsed corners borrow from their neighbours. */
function normals(P, loop) {
  const n = P.length - 1, m = P[0].length - 1, a = new THREE.Vector3(), b = new THREE.Vector3();
  const at = (i, j) => P[Math.max(0, Math.min(n, i))][loop ? (j + m) % m : Math.max(0, Math.min(m, j))];
  return P.map((row, i) => row.map((_, j) => {
    const N = new THREE.Vector3();
    for (let r = 1; r < 4 && N.lengthSq() < 1e-12; r++) {
      a.subVectors(at(i + r, j), at(i - r, j)); b.subVectors(at(i, j + r), at(i, j - r));
      if (b.lengthSq() < 1e-8) b.subVectors(at(i ? i - r : i + r, j + r), at(i ? i - r : i + r, j - r)); // a tip: look one ring further in
      if (a.lengthSq() < 1e-8 || b.lengthSq() < 1e-8) continue;
      N.crossVectors(a, b);
    }
    return N.normalize();
  }));
}
/**
 * Collects the faces of one closed solid. Neighbouring faces must run along their common edge in opposite directions;
 * whether the whole solid is inside out is settled at the end, from the normals. A face without normals is flat.
 */
function builder() {
  const faces = [];
  const tri = (a, b, c, na = null, nb = null, nc = null) => faces.push([a, b, c, na, nb, nc]);
  const quad = (a, b, c, d, na = null, nb = null, nc = null, nd = null) => { tri(a, b, c, na, nb, nc); tri(a, c, d, na, nc, nd); };
  /** Smooth skin over a grid; back: seen from its other side. */
  const skin = (P, N, back = false) => {
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < P[0].length - 1; j++) {
      const q = back ? [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] : [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      quad(...q.map(([u, v]) => P[u][v]), ...q.map(([u, v]) => N[u][v]));
    }
  };
  /** Flat strips that join the rims of an outer and an inner skin. loop: only at the two ends of the rows. */
  const rims = (P, Q, loop = false) => {
    const n = P.length - 1, m = P[0].length - 1;
    for (let j = 0; j < m; j++) { quad(P[0][j + 1], P[0][j], Q[0][j], Q[0][j + 1]); quad(P[n][j], P[n][j + 1], Q[n][j + 1], Q[n][j]); }
    if (!loop) for (let i = 0; i < n; i++) { quad(P[i][0], P[i + 1][0], Q[i + 1][0], Q[i][0]); quad(P[i + 1][m], P[i][m], Q[i][m], Q[i + 1][m]); }
  };
  const done = () => {
    const p = [], q = [], f = new THREE.Vector3(), e = new THREE.Vector3(), area = ([a, b, c]) => f.subVectors(b, a).cross(e.subVectors(c, a));
    let sum = 0;
    for (const t of faces) if (t[3]) { area(t); sum += f.dot(t[3]) + f.dot(t[4]) + f.dot(t[5]); }
    for (const t of faces) {
      if (area(t).lengthSq() < 1e-10) continue; // no area
      const flat = f.normalize().multiplyScalar(sum < 0 ? -1 : 1);
      for (const k of sum < 0 ? [0, 2, 1] : [0, 1, 2]) { p.push(t[k].x, t[k].y, t[k].z); const w = t[3 + k] ?? flat; q.push(w.x, w.y, w.z); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3));
    return g;
  };
  return { tri, quad, skin, rims, done };
}

/**
 * Closed thin shell under a surface given as rows of car points. `t` is the wall, a number or (row 0..1, column 0..1).
 * `out` is a car point the outside faces away from, by default the middle of each row. loop: columns close on themselves.
 */
export function sheet(rows, t, { loop = false, from = null } = {}) {
  const P = rows.map((r) => r.map(V3)), N = normals(P, loop), n = P.length - 1, m = P[0].length - 1;
  const mid = new THREE.Vector3(), d = new THREE.Vector3();
  // A ring that closes on itself without being told so has one normal where its ends meet, or a line shows there.
  if (!loop) P.forEach((r, i) => { if (r[0].distanceTo(r[m]) < 1e-6) { N[i][0].add(N[i][m]).normalize(); N[i][m].copy(N[i][0]); } });
  let sum = 0;
  P.forEach((r, i) => { if (from) mid.copy(V3(from)); else { mid.set(0, 0, 0); r.forEach((p) => mid.add(p)); mid.divideScalar(m + 1); } r.forEach((p, j) => { sum += d.subVectors(p, mid).dot(N[i][j]); }); });
  if (sum < 0) for (const r of N) for (const v of r) v.negate();
  const wall = typeof t === 'function' ? t : () => t;
  const Q = P.map((r, i) => r.map((p, j) => p.clone().addScaledVector(N[i][j], -wall(i / n, j / m)))), I = N.map((r) => r.map((v) => v.clone().negate()));
  const { skin, rims, done } = builder();
  skin(P, N); skin(Q, I, true); rims(P, Q, loop);
  return done();
}

/** Solid through closed loops of car points, with flat ends. free: the ends may have any outline. */
export function solid(loops, { free = false } = {}) {
  const P = loops.map((l) => [...l, l[0]].map(V3)), N = normals(P, true), n = P.length - 1, m = P[0].length - 1, mid = new THREE.Vector3(), d = new THREE.Vector3();
  let sum = 0;
  P.forEach((r, i) => { mid.set(0, 0, 0); for (let j = 0; j < m; j++) mid.addScaledVector(r[j], 1 / m); for (let j = 0; j < m; j++) sum += d.subVectors(r[j], mid).dot(N[i][j]); });
  if (sum < 0) for (const r of N) for (const v of r) v.negate();
  const { tri, skin, done } = builder();
  skin(P, N);
  for (const e of [0, n]) {
    const face = (a, b, c) => (e ? tri(P[e][a], P[e][b], P[e][c]) : tri(P[e][a], P[e][c], P[e][b]));
    if (free) {
      const box = new THREE.Box3().setFromPoints(P[e]).getSize(new THREE.Vector3()), [u, v] = ['x', 'y', 'z'].sort((a, b) => box[b] - box[a]), line = P[e].slice(0, m).map((q) => new THREE.Vector2(q[u], q[v]));
      const turn = ([a, b, c]) => (line[b].x - line[a].x) * (line[c].y - line[a].y) - (line[b].y - line[a].y) * (line[c].x - line[a].x), sign = Math.sign(THREE.ShapeUtils.area(line));
      for (const t of THREE.ShapeUtils.triangulateShape(line, [])) if (turn(t) * sign < 0) face(t[0], t[2], t[1]); else face(...t);
    } else for (let j = 0; j < m >> 1; j++) { face(j, j + 1, m - j - 1); face(j, m - j - 1, m - j); } // loops run out and back, so opposite points pair up
  }
  return done();
}

/**
 * Wing section between two edges: points around it as [along 0..1, height], both in chords. `t` is the thickness,
 * `c` the camber: positive bends the middle down, as a racing car's wings do.
 */
export function foil(t = 0.1, c = 0.05, n = 22) {
  const thick = (s) => 5 * t * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.0986 * s ** 4), bend = (s) => -4 * c * s * (1 - s);
  const s = range(n, (u) => (1 - Math.cos(Math.PI * u)) / 2), top = s.map((q) => [q, bend(q) + thick(q)]), low = s.map((q) => [q, bend(q) - thick(q)]);
  return [...top.reverse(), ...low.slice(1)]; // rear edge, over the top, nose, under it, rear edge
}
/** Smooth interpolation through rows [[t, ...values]] without overshoot. */
export function track(rows) {
  const n = rows.length, k = rows[0].length, h = rows.slice(1).map((r, i) => r[0] - rows[i][0]);
  const slope = Array.from({ length: k }, (_, c) => {
    const d = h.map((w, i) => (rows[i + 1][c] - rows[i][c]) / w), m = [d[0]];
    for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]));
    return [...m, d[n - 2]];
  });
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > rows[i + 1][0]) i++;
    const u = Math.max(0, Math.min(1, (t - rows[i][0]) / h[i])), w = h[i], [a, b] = [rows[i], rows[i + 1]];
    return a.map((v, c) => (1 + 2 * u) * (1 - u) ** 2 * v + u * (1 - u) ** 2 * w * slope[c][i] + u * u * (3 - 2 * u) * b[c] + u * u * (u - 1) * w * slope[c][i + 1]).slice(1);
  };
}
/** Wing across the car. rows: [Y, front X, front Z, rear X, rear Z, thickness, camber], outline smooth between them. */
export function wing(rows, { n = 40, ribs = 22, y0 = rows[0][0], y1 = rows.at(-1)[0], lean = null } = {}) {
  const f = track(rows);
  return solid(range(n, (s) => {
    const y = y0 + (y1 - y0) * s, [ax, az, bx, bz, t, c] = f(y), L = Math.hypot(bx - ax, bz - az), e = [(bx - ax) / L, (bz - az) / L];
    return foil(t, c, ribs).slice(0, -1).map(([u, v]) => { const X = ax + e[0] * u * L - e[1] * v * L, Z = az + e[1] * u * L + e[0] * v * L; return [X, y + (lean ? lean(X, Z) : 0), Z]; });
  }));
}
/**
 * Upright plate seen from the side: between a lower and an upper line over X, at the sideways place y(X, Z), t thick
 * with rounded edges.
 */
export function plate({ x: [x0, x1], low, high, y, t = 8, n = 48, m = 16 }) {
  const half = (e) => Math.sqrt(Math.max(0, 1 - e * e)); // rounding near the rims
  // Rows crowd together near a rim, so that the rounding is really round.
  const steps = (L, k) => { const r = t / 2 / L, e = [0, 0.08, 0.32, 0.66]; return [...e.map((q) => q * r), ...range(k, (q) => r + (1 - 2 * r) * q), ...e.map((q) => 1 - q * r).reverse()]; };
  const along = steps(x1 - x0, n);
  n = along.length - 1; const rise = m; m += 8;
  const grid = (k) => along.map((u) => { const X = x0 + (x1 - x0) * u; return steps(Math.max(t * 1.2, high(X) - low(X)), rise).map((v) => {
    const Z = low(X) + (high(X) - low(X)) * v, d = Math.max(0, Math.min(X - x0, x1 - X, Z - low(X), high(X) - Z, t / 2)), r = (t / 2) * half(1 - (2 * d) / t);
    return [X, y(X, Z) + k * r, Z];
  }); });
  const P = [1, -1].map((k) => grid(k).map((r) => r.map(V3))), N = P.map((g) => normals(g, false)), { skin, done } = builder();
  for (const k of [0, 1]) {
    const out = P[k][n >> 1][m >> 1].clone().sub(P[1 - k][n >> 1][m >> 1]);
    if (N[k][n >> 1][m >> 1].dot(out) < 0) for (const r of N[k]) for (const v of r) v.negate();
    skin(P[k], N[k], k === 1);
  }
  return done();
}
/**
 * Flat-lying plate seen from above: rows of X with an inner and an outer edge, its upper and lower face given by
 * top(X, Y) and base(X, Y).
 */
export function deck({ x: [x0, x1], inner = () => 0, outer, top, base, n = 60, m = 24 }) {
  const face = (f) => range(n, (u) => { const X = x0 + (x1 - x0) * u, a = inner(X), b = outer(X); return range(m, (v) => { const Y = a + (b - a) * v; return [X, Y, f(X, Y)]; }); });
  const P = [top, base].map((f) => face(f).map((r) => r.map(V3))), N = P.map((g) => normals(g, false)), { skin, rims, done } = builder();
  for (const k of [0, 1]) {
    for (const r of N[k]) for (const v of r) if (v.y * (k ? -1 : 1) < 0) v.negate();
    skin(P[k], N[k], k === 1);
  }
  rims(...P);
  return done();
}
/** Streamlined strut between two car points: chord along the car, `thick` high. */
export function strut(a, b, chord, thick, { n = 6, swell = 0, up = 0, taper = 0 } = {}) {
  const loop = foil(1, 0, 14).slice(0, -1);
  return solid(range(n, (u) => { const [X, Y, Z] = mix(a, b, u), k = (1 + swell * Math.abs(2 * u - 1) ** 4) * (1 - taper * u); return loop.map(([s, h]) => [X + (s - 0.4) * chord * k, Y, Z + h * thick * k + up * (0.4 - s) * chord]); }));
}
/** Smooth tube through car points; `r` may change along it, `flat` squeezes it into an ellipse (sideways, upright). */
export function bend(pts, r, { n = 60, seg = 24, flat = [1, 1], wall = 0 } = {}) {
  const line = curve(pts, n).map(V3), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(0, 1, 0.001), size = typeof r === 'function' ? r : () => r;
  const ring = (k) => line.map((p, i) => {
    if (i === 0) b.set(0, 1, 0.001);
    t.subVectors(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)]).normalize();
    a.crossVectors(b, t).normalize(); b.crossVectors(t, a).normalize();
    return range(seg, (s) => { const c = Math.cos(s * TAU), q = Math.sin(s * TAU); return p.clone().addScaledVector(a, c * size(i / n) * flat[0] - k * c).addScaledVector(b, q * size(i / n) * flat[1] - k * q); });
  });
  return wall ? raw(ring(0), ring(wall)) : raw(ring(0));
}
/** Closed solid from rings of scene points; with inner rings it is a tube. */
function raw(P, Q = null) {
  const n = P.length - 1, m = P[0].length - 1, { tri, skin, rims, done } = builder(), c = new THREE.Vector3(), d = new THREE.Vector3();
  const face = (R, sign) => {
    const N = normals(R, true);
    let sum = 0;
    R.forEach((r, i) => { c.set(0, 0, 0); for (let j = 0; j < m; j++) c.addScaledVector(r[j], 1 / m); for (let j = 0; j < m; j++) sum += d.subVectors(r[j], c).dot(N[i][j]); });
    if (sum * sign < 0) for (const r of N) for (const v of r) v.negate();
    skin(R, N, sign < 0);
  };
  face(P, 1);
  if (Q) { face(Q, -1); rims(P, Q, true); return done(); }
  for (const e of [0, n]) {
    const mid = new THREE.Vector3(); for (let j = 0; j < m; j++) mid.addScaledVector(P[e][j], 1 / m);
    for (let j = 0; j < m; j++) if (e) tri(P[e][j], P[e][j + 1], mid); else tri(P[e][j + 1], P[e][j], mid);
  }
  return done();
}
export const tubeRings = raw;

/** The same shape on the other side of the car. */
export function other(g) {
  const p = g.attributes.position.array, q = g.attributes.normal.array, a = new Float32Array(p.length), b = new Float32Array(q.length);
  for (let i = 0; i < p.length; i += 9) for (const [k, l] of [[0, 0], [3, 6], [6, 3]]) for (const c of [0, 1, 2]) { a[i + k + c] = (c ? 1 : -1) * p[i + l + c]; b[i + k + c] = (c ? 1 : -1) * q[i + l + c]; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(a, 3)); out.setAttribute('normal', new THREE.BufferAttribute(b, 3));
  return out;
}
export { range, mix };
