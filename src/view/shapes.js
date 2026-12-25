// Small geometry helpers. All dimensions in mm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;

// Moving a shape is what building does most. three.js reads and writes every number through several calls; for plain
// positions and normals this does the same sum directly on the arrays.
const general = THREE.BufferGeometry.prototype.applyMatrix4, turned = new THREE.Matrix3();
THREE.BufferGeometry.prototype.applyMatrix4 = function applyMatrix4(matrix) {
  const { position, normal, tangent } = this.attributes, plain = (a) => !a || (a.isBufferAttribute && a.itemSize === 3 && a.array instanceof Float32Array && !a.normalized);
  if (!position || tangent || !plain(position) || !plain(normal) || matrix.elements[3] || matrix.elements[7] || matrix.elements[11] || matrix.elements[15] !== 1) return general.call(this, matrix);
  const p = position.array, [a, b, c, , d, e, f, , g, h, i, , x, y, z] = matrix.elements;
  for (let k = 0; k < p.length; k += 3) {
    const u = p[k], v = p[k + 1], w = p[k + 2];
    p[k] = a * u + d * v + g * w + x; p[k + 1] = b * u + e * v + h * w + y; p[k + 2] = c * u + f * v + i * w + z;
  }
  position.needsUpdate = true;
  if (normal) {
    const n = normal.array, [A, B, C, D, E, F, G, H, I] = turned.getNormalMatrix(matrix).elements;
    for (let k = 0; k < n.length; k += 3) {
      const u = n[k], v = n[k + 1], w = n[k + 2], q = A * u + D * v + G * w, r = B * u + E * v + H * w, s = C * u + F * v + I * w, l = Math.sqrt(q * q + r * r + s * s) || 1;
      n[k] = q / l; n[k + 1] = r / l; n[k + 2] = s / l;
    }
    normal.needsUpdate = true;
  }
  if (this.boundingBox !== null) this.computeBoundingBox();
  if (this.boundingSphere !== null) this.computeBoundingSphere();
  this._transformed = true;
  return this;
};
/**
 * Normals for loose triangles (nine numbers each): at a corner, the faces that meet within `angle` of each other share one
 * normal. Same result as toCreasedNormals of three.js, without its text keys and objects.
 */
function creased(p, angle) {
  const count = p.length / 3, faces = new Float64Array(p.length / 3), next = new Int32Array(count), out = new Float32Array(p.length), limit = Math.cos(angle);
  for (let i = 0, f = 0; i < p.length; i += 9, f += 3) {
    const ux = p[i + 6] - p[i + 3], uy = p[i + 7] - p[i + 4], uz = p[i + 8] - p[i + 5], vx = p[i] - p[i + 3], vy = p[i + 1] - p[i + 4], vz = p[i + 2] - p[i + 5];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    faces[f] = x / l; faces[f + 1] = y / l; faces[f + 2] = z / l;
  }
  // Corners in the same hundredth of a millimetre are one place; `next` strings its corners together.
  let size = 1;
  while (size < count) size <<= 1;
  const table = new Int32Array(size * 2).fill(-1), places = new Int32Array(count), last = new Int32Array(count), key = new Int32Array(count * 3), mask = size * 2 - 1;
  let n = 0;
  for (let c = 0, i = 0; c < count; c++, i += 3) {
    const a = (p[i] * 100.00000001) | 0, b = (p[i + 1] * 100.00000001) | 0, d = (p[i + 2] * 100.00000001) | 0;
    let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b) ^ Math.imul(d, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13;
    next[c] = -1;
    for (let s = h & mask; ; s = (s + 1) & mask) {
      const q = table[s];
      if (q < 0) { table[s] = n; key[n * 3] = a; key[n * 3 + 1] = b; key[n * 3 + 2] = d; places[n] = last[n] = c; n++; break; }
      if (key[q * 3] === a && key[q * 3 + 1] === b && key[q * 3 + 2] === d) { next[last[q]] = c; last[q] = c; break; }
    }
  }
  for (let q = 0; q < n; q++) for (let c = places[q]; c >= 0; c = next[c]) {
    const f = ((c / 3) | 0) * 3, nx = faces[f], ny = faces[f + 1], nz = faces[f + 2];
    let x = 0, y = 0, z = 0;
    for (let o = places[q]; o >= 0; o = next[o]) {
      const g = ((o / 3) | 0) * 3, a = faces[g], b = faces[g + 1], d = faces[g + 2];
      if (nx * a + ny * b + nz * d > limit) { x += a; y += b; z += d; }
    }
    const l = Math.sqrt(x * x + y * y + z * z) || 1, i = c * 3;
    out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
  }
  return out;
}
/** Hard edges above `angle`, smooth below it. Triangles without area are dropped first. */
export const smooth = (g, angle = 0.6) => {
  const p = g.attributes.position.array, index = g.index?.array, count = (index ?? p).length / (index ? 1 : 3), keep = new Float32Array(count * 3);
  let n = 0;
  for (let i = 0; i < count; i += 3) {
    const a = (index ? index[i] : i) * 3, b = (index ? index[i + 1] : i + 1) * 3, c = (index ? index[i + 2] : i + 2) * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-14) continue;
    keep[n] = p[a]; keep[n + 1] = p[a + 1]; keep[n + 2] = p[a + 2]; keep[n + 3] = p[b]; keep[n + 4] = p[b + 1]; keep[n + 5] = p[b + 2]; keep[n + 6] = p[c]; keep[n + 7] = p[c + 1]; keep[n + 8] = p[c + 2];
    n += 9;
  }
  const out = new THREE.BufferGeometry(), at = keep.slice(0, n);
  out.setAttribute('position', new THREE.BufferAttribute(at, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(creased(at, angle), 3));
  return out;
};
export const merge = (list, keep = ['position', 'normal']) =>
  mergeGeometries(list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!keep.includes(k)) n.deleteAttribute(k);
    return n;
  }));

/** Flip a closed solid whose triangles face inward. */
export const outward = (g) => {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position.array;
  let volume = 0;
  for (let i = 0; i < p.length; i += 9)
    volume += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) + p[i + 1] * (p[i + 5] * p[i + 6] - p[i + 3] * p[i + 8]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  if (volume < 0)
    for (const { array, itemSize: k } of Object.values(n.attributes))
      for (let i = k; i < array.length; i += 3 * k)
        for (let c = i; c < i + k; c++) { const t = array[c]; array[c] = array[c + k]; array[c + k] = t; }
  return n;
};

/** Solid of revolution around Y from [radius, y] points, sharp corners kept. */
export const lathe = (pts, seg = 128, start = 0, length = TAU) => {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, start, length);
  return smooth(outward(g), 0.5);
};
export const alongZ = (g) => g.rotateX(Math.PI / 2);

/** Cylinder along Z with chamfered ends; `hole` makes a tube. */
export const barZ = (r, z0, z1, { hole = 0, chamfer = 0.6, seg = 96 } = {}) => {
  const p = hole
    ? [[hole, z0 + chamfer], [hole + chamfer, z0], [r - chamfer, z0], [r, z0 + chamfer], [r, z1 - chamfer], [r - chamfer, z1], [hole + chamfer, z1], [hole, z1 - chamfer], [hole, z0 + chamfer]]
    : [[0, z0], [r - chamfer, z0], [r, z0 + chamfer], [r, z1 - chamfer], [r - chamfer, z1], [0, z1]];
  return alongZ(lathe(p, seg));
};

/** Extrude an XY shape between z0 and z1 with a rounded edge that stays inside those limits. */
export const slab = (shape, z0, z1, bevel = 0, seg = 40) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelOffset: -bevel, bevelSegments: 3, curveSegments: seg,
  });
  g.translate(0, 0, z0 + bevel);
  return smooth(g, 0.2);
};
export const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
export const circlePath = (x, y, r) => new THREE.Path().absarc(x, y, r, 0, TAU, true);
export const hex = (r, y0, y1) => new THREE.CylinderGeometry(r, r, y1 - y0, 6).translate(0, (y0 + y1) / 2, 0);

/** Regular grid surface from f(i/n, j/m) -> [x, y, z]. */
export const grid = (n, m, f) => {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) pos.push(...f(i / n, j / m));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = i * (m + 1) + j, b = a + m + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
};

/** Annulus sector around Y: angles in radians from +X toward -Z. */
export const sector = (r0, r1, a0, a1, y0, y1, bevel = 0) => {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, a0, a1, false);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  return slab(s, y0, y1, bevel, 64).rotateX(-Math.PI / 2);
};

/** Turn every triangle so its normal agrees with dir(centre of the triangle). */
export const facing = (g, dir) => {
  const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position;
  const [a, b, c, o] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    o.copy(a).add(b).add(c).divideScalar(3);
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.dot(dir(o)) < 0) { p.setXYZ(i + 1, c.x, c.y, c.z); p.setXYZ(i + 2, b.x, b.y, b.z); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', p);
  out.computeVertexNormals();
  return out;
};

/**
 * Closed solid through a list of rings. Each ring is an array of Vector3 forming a loop: the outside
 * wall first, then the inside wall backwards. `shut` joins the loop's two halves for full tubes.
 * `uv(ring, corner)` keeps surface coordinates for finishes that follow the surface.
 */
export const shell = (outer, inner, open = false, uv = null) => {
  const pos = [], quad = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
  const n = outer.length - 1, m = outer[0].length, last = open ? m - 1 : m;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < last; j++) {
      const k = (j + 1) % m;
      quad(outer[i][j], outer[i][k], outer[i + 1][k], outer[i + 1][j]);
      quad(inner[i][k], inner[i][j], inner[i + 1][j], inner[i + 1][k]);
    }
  for (const [e, flip] of [[0, true], [n, false]])
    for (let j = 0; j < last; j++) {
      const k = (j + 1) % m, q = [outer[e][j], outer[e][k], inner[e][k], inner[e][j]];
      quad(...(flip ? q.reverse() : q));
    }
  if (open) for (let i = 0; i < n; i++) {
    quad(inner[i][0], outer[i][0], outer[i + 1][0], inner[i + 1][0]);
    quad(outer[i][m - 1], inner[i][m - 1], inner[i + 1][m - 1], outer[i + 1][m - 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (!uv) return smooth(outward(g), 0.5);
  // Same quads again, this time collecting where each corner lies on the surface: mm along, mm around.
  const st = [], at = (i, k) => uv(i, k), face = (...c) => { for (const q of [0, 1, 2, 0, 2, 3]) st.push(...at(...c[q])); };
  for (let i = 0; i < n; i++) for (let j = 0; j < last; j++) {
    face([i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]);
    face([i, j + 1], [i, j], [i + 1, j], [i + 1, j + 1]);
  }
  while (st.length < (pos.length / 3) * 2) st.push(0, 0);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(st, 2));
  const out = outward(g);
  out.setAttribute('normal', new THREE.BufferAttribute(creased(out.attributes.position.array, 0.5), 3));
  return out;
};

/** Solid bar along points. section(u) -> closed loop of [across, up] around each point. */
export const sweep = (pts, section, up = [0, 1, 0]) => {
  const U = new THREE.Vector3(...up), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), pos = [];
  const rings = pts.map((p, i) => {
    t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    a.crossVectors(U, t).normalize(); b.crossVectors(t, a);
    return section(i / (pts.length - 1)).map(([x, y]) => p.clone().addScaledVector(a, x).addScaledVector(b, y));
  });
  const m = rings[0].length, put = (...v) => { for (const q of v) pos.push(q.x, q.y, q.z); };
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, [r, s] = [rings[i], rings[i + 1]];
    put(r[j], r[k], s[k], r[j], s[k], s[j]);
  }
  for (const [e, flip] of [[0, true], [rings.length - 1, false]]) {
    const loop = section(e ? 1 : 0).map(([x, y]) => new THREE.Vector2(x, y));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(loop, [])) put(...(flip ? [i, k, j] : [i, j, k]).map((q) => rings[e][q]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return smooth(outward(g), 0.5);
};

/** Closed hollow body: f(d) returns a surface (u, v) -> [x, y, z] lying `d` mm under the skin. */
export const vessel = (f, wall, n = 48, m = 64) => {
  const skin = (d) => outward(grid(n, m, f(d))), inner = skin(wall), p = inner.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const [x, y, z] = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)];
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, x, y, z);
  }
  return smooth(merge([skin(0), inner], ['position']), 0.6);
};

/** Fewer points on a closed loop, none of the dropped ones further than `tol` from the new outline. */
const thin = (loop, tol) => {
  const off = (p, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l ? Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l : Math.hypot(p[0] - a[0], p[1] - a[1]); };
  const walk = (i, j) => {
    let worst = tol, at = -1;
    for (let q = i + 1; q < j; q++) { const d = off(loop[q], loop[i], loop[j % loop.length]); if (d > worst) { worst = d; at = q; } }
    return at < 0 ? [loop[i]] : [...walk(i, at), ...walk(at, j)];
  };
  const half = loop.length >> 1;
  return [...walk(0, half), ...walk(half, loop.length)];
};

/** Outlines of the region where f(x, y) < 0, by marching squares. Returns closed loops of [x, y], longest first. */
export const contour = (f, [x0, y0, x1, y1], step = 3) => {
  const nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step), next = new Map();
  const v = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (_, j) => f(x0 + i * step, y0 + j * step) || 1e-9));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cuts = [];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [c[k], c[(k + 1) % 4]], va = v[a[0]][a[1]], vb = v[b[0]][b[1]];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb), low = a[0] + a[1] < b[0] + b[1] ? a : b;
      cuts.push({ id: `${low},${k % 2}`, leave: va < 0, p: [x0 + (a[0] + (b[0] - a[0]) * t) * step, y0 + (a[1] + (b[1] - a[1]) * t) * step] });
    }
    // Keep the inside on the left of the walk.
    for (let k = 0; k < cuts.length; k++) if (cuts[k].leave) { const to = cuts[(k + 1) % cuts.length]; next.set(cuts[k].id, { p: cuts[k].p, to: to.id }); }
  }
  const loops = [];
  while (next.size) {
    const loop = []; let id = next.keys().next().value;
    while (next.has(id)) { const q = next.get(id); next.delete(id); loop.push(q.p); id = q.to; }
    loops.push(thin(loop, 0.012));
  }
  return loops.sort((a, b) => b.length - a.length);
};

/** Points along bezier legs [p0, p1, p2, p3] and straight legs [p0, p1]. */
export const route = (legs, per = 18) => {
  const pts = [];
  legs.forEach((leg, k) => {
    const v = leg.map((p) => new THREE.Vector3(...p));
    const c = v.length === 4 ? new THREE.CubicBezierCurve3(...v) : new THREE.LineCurve3(...v);
    const n = v.length === 4 ? per : 4;
    for (let i = k ? 1 : 0; i <= n; i++) pts.push(c.getPoint(i / n));
  });
  return pts;
};

/**
 * Hollow pipe along points. `skin(point, u, turn)` adds to the radius and keeps surface coordinates in mm,
 * for wrapped pipes; turn is 0.5 on the outside of the pipe's bend.
 */
export const pipe = (pts, { r, wall = 1.5, side = [0, 0, 1], seg = 40, spread = () => 0, skin = null }) => {
  const radius = typeof r === 'function' ? r : () => r;
  const b = new THREE.Vector3(...side), n = new THREE.Vector3(), t = new THREE.Vector3();
  const outer = [], inner = [];
  pts.forEach((p, i) => {
    t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    n.crossVectors(b, t).normalize(); b.crossVectors(t, n).normalize();
    const u = i / (pts.length - 1);
    const ring = (q) => Array.from({ length: seg }, (_, j) => {
      const a = ((j + 0.5) / seg) * TAU + (skin ? Math.PI : 0), s = Math.sin(a), k = q + (skin ? skin(p, u, j / seg) : 0);
      return p.clone().addScaledVector(n, k * Math.cos(a)).addScaledVector(b, k * s + Math.sign(s) * spread(u));
    });
    outer.push(ring(radius(u))); inner.push(ring(radius(u) - wall));
  });
  if (!skin) return shell(outer, inner);
  const along = [0];
  for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + pts[i].distanceTo(pts[i - 1]));
  // Around the pipe, mm are counted from the outside of its bend, so the pattern only breaks at the back.
  const around = outer.map((o) => {
    const d = [0];
    for (let j = 1; j <= seg; j++) d.push(d[j - 1] + o[j % seg].distanceTo(o[j - 1]));
    return d.map((v) => v - d[seg / 2]);
  });
  return shell(outer, inner, false, (i, j) => [along[i], around[i][j]]);
};

/** Cable or small pipe that runs smoothly through all the given points. */
export const tube = (pts, r, { wall = Math.min(1, r / 3), seg = 14, per = 9 } = {}) => {
  const v = pts.map((p) => new THREE.Vector3(...p)), t = v[1].clone().sub(v[0]).normalize(), a = [Math.abs(t.x), Math.abs(t.y), Math.abs(t.z)];
  const line = new THREE.CatmullRomCurve3(v, false, 'centripetal').getPoints((v.length - 1) * per);
  return pipe(line, { r, wall, seg, side: [0, 1, 2].map((i) => (i === a.indexOf(Math.min(...a)) ? 1 : 0)) });
};
/** Move a shape built around the origin's Y axis so that it starts at `from` and points along `dir`. */
export const aim = (g, from, dir) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize())).translate(...from);

/** Thin closed blade: mid(s, t) -> [r, z, theta]; swept along s, hub to tip along t. */
export const blade = (mid, thick, turn, n = 22, m = 6) => {
  const face = (k) => (i, j) => {
    const [r, z, th] = mid(i, j), a = th + turn + (k * thick * (1 - 0.35 * j)) / 2 / r;
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  const A = face(1), B = face(-1);
  const g = merge([
    grid(n, m, A), grid(n, m, (i, j) => B(1 - i, j)),
    grid(n, 1, (i, j) => (j ? A : B)(i, 0)), grid(n, 1, (i, j) => (j ? B : A)(i, 1)),
    grid(1, m, (i, j) => (i ? A : B)(0, j)), grid(1, m, (i, j) => (i ? B : A)(1, j)),
  ].map((q) => { q.computeVertexNormals(); return q; }));
  return smooth(outward(g), 0.7);
};
