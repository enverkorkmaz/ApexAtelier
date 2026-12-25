// Turns the drawn car into the solver's boxes. Only the right half (y > 0) counts; the middle works as a mirror.

/** What each part counts to when the forces are added up. */
const SHARE = { frontWing: 0, nose: 0, rearWing: 1, floor: 2, floorBoards: 2, plank: 2, tyres: 3, rims: 3, brakeDucts: 3, brakes: 3, uprights: 3 };
export const SHARES = ['frontWing', 'rearWing', 'floor', 'wheels', 'body'];

/** Triangles of the car in its own millimetres [X back, Y right, Z up], with a share for every mesh. */
export function triangles({ engine, THREE }, place) {
  // The model stands in the engine's frame, [Y, Z - 90, const - X]; two points give the constant.
  const zero = place([0, 0, 0]), list = [], v = new THREE.Vector3(), m = new THREE.Matrix4();
  engine.root.updateMatrixWorld(true);
  const back = engine.root.matrixWorld.clone().invert();
  engine.root.traverse((o) => {
    if (!o.isMesh || o.userData.aid) return;
    let p = o; while (p && !p.userData.part) p = p.parent; const part = p?.userData.part; if (!part) return;
    m.multiplyMatrices(back, o.matrixWorld);
    const a = o.geometry.attributes.position, index = o.geometry.index, P = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); P[i * 3] = zero[2] - v.z; P[i * 3 + 1] = v.x; P[i * 3 + 2] = v.y - zero[1]; }
    list.push({ part, P, index: index ? index.array : null, share: SHARE[part] ?? 4 });
  });
  return list;
}

/**
 * Marks every small cube a triangle touches, then takes all that the outer air cannot reach as solid.
 * grid: { size, dx, from: corner in mm }. Returns 1 for solid, and the share each solid cube counts to.
 */
export function chop(list, { size: [nx, ny, nz], dx, from }, wheels) {
  const what = new Uint8Array(nx * ny * nz), share = new Uint8Array(nx * ny * nz).fill(255), at = (x, y, z) => x + nx * (y + ny * z);
  for (const { P, index, share: s } of list) {
    const n = index ? index.length : P.length / 3;
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (index ? index[t + k] : t + k) * 3);
      if (P[a + 1] < 0 && P[b + 1] < 0 && P[c + 1] < 0) continue;
      const far = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]));
      const m = Math.max(1, Math.ceil(far / (dx * 0.45)));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
        const u = i / m, w = j / m, q = 1 - u - w;
        const x = Math.floor((P[a] * q + P[b] * u + P[c] * w - from[0]) / dx), y = Math.floor((P[a + 1] * q + P[b + 1] * u + P[c + 1] * w - from[1]) / dx), z = Math.floor((P[a + 2] * q + P[b + 2] * u + P[c + 2] * w - from[2]) / dx);
        if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue;
        const k = at(x, y, z); what[k] = 1; if (share[k] === 255 || s < 4) share[k] = s;
      }
    }
  }
  // Wheels count as full discs: the boxes are too coarse for the air between turning spokes.
  for (const [cx, cz, r, lo, hi] of wheels) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    if (Math.hypot(from[0] + (x + 0.5) * dx - cx, from[2] + (z + 0.5) * dx - cz) >= r - dx) continue;
    for (let y = Math.ceil((lo + 15 - from[1]) / dx); y < Math.floor((hi - 15 - from[1]) / dx); y++) { const k = at(x, y, z); what[k] = 1; share[k] = 3; }
  }
  const seen = new Uint8Array(what.length), stack = new Int32Array(what.length); let top = 0;
  const push = (k) => { if (!seen[k] && !what[k]) { seen[k] = 1; stack[top++] = k; } };
  push(at(0, ny - 1, nz - 1));
  while (top) { const k = stack[--top], x = k % nx, y = Math.floor(k / nx) % ny, z = Math.floor(k / (nx * ny)); if (x > 0) push(k - 1); if (x < nx - 1) push(k + 1); if (y > 0) push(k - nx); if (y < ny - 1) push(k + nx); if (z > 0) push(k - nx * ny); if (z < nz - 1) push(k + nx * ny); }
  for (let k = 0; k < what.length; k++) if (!seen[k]) what[k] = 1;
  return { what, share };
}

/** Speeds in the middle of every box and the pressure there, for a block of boxes joined `by` by `by`. NaN: no air. */
export function blocks({ size: [nx, ny, nz], quarter }, m, [x0, y0, z0], [X, Y, Z], by) {
  const out = new Float32Array(X * Y * Z * 4), part = (i, d) => ((quarter[i] >> (3 * d)) & 7) / 4, step = [1, nx, nx * ny], most = [nx, ny, nz];
  for (let z = 0, o = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, o += 4) {
    const s = [0, 0, 0, 0]; let n = 0;
    for (let k = 0; k < by; k++) for (let j = 0; j < by; j++) for (let i = 0; i < by; i++) {
      const p = [x0 + x * by + i, y0 + y * by + j, z0 + z * by + k], c = p[0] + nx * (p[1] + ny * p[2]); let any = 0;
      const v = [0, 1, 2].map((d) => { const a = part(c, d), b = p[d] + 1 < most[d] ? part(c + step[d], d) : 0; any += a + b; return a + b ? (a * m[c * 4 + d] + b * m[(c + step[d]) * 4 + d]) / (a + b) : 0; });
      if (!any) continue; n++; for (let d = 0; d < 3; d++) s[d] += v[d]; s[3] += m[c * 4 + 3];
    }
    for (let d = 0; d < 4; d++) out[o + d] = n ? s[d] / n : NaN;
  }
  return out;
}
