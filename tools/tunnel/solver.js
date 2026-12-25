// Air flow on the graphics chip: the equations of an incompressible gas on a grid of boxes (WebGPU compute). Speeds sit on
// the faces of the boxes, pressure in their middles. A face can be partly shut, so slopes are less of a staircase. Air
// slides along walls and only feels the friction of a thin turbulent layer, which is far thinner than a box here.
// Units: wind speed 1, air density 1, lengths in metres. x downstream, y to the side, z up.
const FRICTION = 0.003; // of a turbulent layer on a car at speed
const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : `${s}.`; };
const XYZ = 'xyz';

/** Box edges: even steps of h from a to b, then growing by `grow` each step, up to `most` times h, until `count` boxes are used up. ahead: boxes before a. */
export function axis({ a, b, h, ahead = 0, count, grow = 1.12, most = 8 }) {
  const edges = [a]; for (let i = 1; i <= Math.round((b - a) / h); i++) edges.push(a + i * h);
  for (let s = h; ahead > 0; ahead--) edges.unshift(edges[0] - (s = Math.min(s * grow, h * most)));
  for (let s = h; edges.length <= count;) edges.push(edges.at(-1) + (s = Math.min(s * grow, h * most)));
  return Float64Array.from(edges);
}

/**
 * edges: three lists of box edges; every count of boxes must divide by 2^(levels - 1).
 * open(x, y, z): how much of the lower faces of a box is open, in quarters: qx | qy << 3 | qz << 6. The outer walls are the
 * solver's own: wind in at x = 0, free outflow at the last x, sliding walls elsewhere.
 * wheels: [x, z, radius, y from, y to] of what turns. dt: seconds a step, for wind 1 m/s.
 */
export async function createFlow({ edges, open, wheels = [], dt, levels = 5, friction = FRICTION, soft = 1 }) {
  const size = edges.map((e) => e.length - 1), [nx, ny, nz] = size, N = nx * ny * nz, h = edges.map((e) => Float32Array.from({ length: e.length - 1 }, (_, i) => e[i + 1] - e[i]));
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), limits = {};
  for (const k of ['maxBufferSize', 'maxStorageBufferBindingSize', 'maxComputeWorkgroupsPerDimension']) limits[k] = adapter.limits[k];
  const device = await adapter.requestDevice({ requiredLimits: limits }), broken = [], S = GPUBufferUsage;
  device.addEventListener('uncapturederror', (e) => broken.push(e.error.message)); device.lost.then((e) => broken.push(`lost: ${e.message}`));
  const made = [], buffer = (bytes) => { const b = device.createBuffer({ size: Math.max(16, bytes), usage: S.STORAGE | S.COPY_SRC | S.COPY_DST }); made.push(b); return b; };
  const send = (b, data) => { const part = 1 << 26; for (let o = 0; o < data.byteLength; o += part) device.queue.writeBuffer(b, o, data.buffer, data.byteOffset + o, Math.min(part, data.byteLength - o)); };

  // --- what is open, and how strongly the pressures of two neighbours pull on each other
  const V0 = new Float32Array(N * 4), pull = new Float32Array(N * 4), quarter = new Uint16Array(N);
  for (let z = 0, n = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, n++) {
    let q = open(x, y, z), a = [q & 7, (q >> 3) & 7, (q >> 6) & 7];
    if (y === 0) a[1] = 0; if (z === 0) a[2] = 0; if (x === nx - 1) a[1] = a[2] = 0;
    quarter[n] = a[0] | (a[1] << 3) | (a[2] << 6);
    V0[n * 4] = a[0] ? 1 : 0; V0[n * 4 + 3] = quarter[n];
    const d = [h[0][x], h[1][y], h[2][z]], at = [x, y, z];
    for (let i = 0; i < 3; i++) if (at[i] > 0) pull[n * 4 + i] = (a[i] / 4) * (d[0] * d[1] * d[2] / d[i]) / ((d[i] + h[i][at[i] - 1]) / 2);
  }
  const grids = [];
  for (let l = 0, s = size, A = pull; l < levels; l++) {
    const [sx, sy, sz] = s;
    for (let z = 0, n = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, n++) A[n * 4 + 3] = A[n * 4] + A[n * 4 + 1] + A[n * 4 + 2] + (x < sx - 1 ? A[(n + 1) * 4] : 0) + (y < sy - 1 ? A[(n + sx) * 4 + 1] : 0) + (z < sz - 1 ? A[(n + sx * sy) * 4 + 2] : 0);
    const g = { size: s, n: sx * sy * sz, A: buffer(A.byteLength), P: buffer(sx * sy * sz * 4), B: buffer(sx * sy * sz * 4) }; send(g.A, A); grids.push(g);
    if (l === levels - 1) break;
    const t = s.map((v) => v / 2), C = new Float32Array(t[0] * t[1] * t[2] * 4);
    for (let z = 0, n = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++, n++) { const o = ((x >> 1) + t[0] * ((y >> 1) + t[1] * (z >> 1))) * 4; if (!(x & 1)) C[o] += A[n * 4] * soft; if (!(y & 1)) C[o + 1] += A[n * 4 + 1] * soft; if (!(z & 1)) C[o + 2] += A[n * 4 + 2] * soft; }
    s = t; A = C;
  }
  const V = [buffer(N * 16), buffer(N * 16)], T = buffer(N * 16), mean = buffer(N * 16), H = buffer((nx + ny + nz) * 4), corner = buffer(16);
  send(V[0], V0); send(V[1], V0); send(H, Float32Array.of(...h[0], ...h[1], ...h[2]));

  // --- programs
  const program = async (code, constants = {}) => {
    const module = device.createShaderModule({ code }), info = await module.getCompilationInfo(), bad = info.messages.find((m) => m.type === 'error');
    if (bad) throw new Error(`${bad.lineNum}: ${bad.message}\n${code.split('\n')[bad.lineNum - 1]}`);
    return device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main', constants } });
  };
  const bind = (p, ...list) => device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: list.map((b, binding) => ({ binding, resource: { buffer: b } })) });
  const dims = (s) => `const nx = ${s[0]}; const ny = ${s[1]}; const nz = ${s[2]};\nfn at(p: vec3i) -> i32 { return p.x + nx * (p.y + ny * p.z); }`;
  const store = (i, name, type, how = 'read') => `@group(0) @binding(${i}) var<storage, ${how}> ${name}: array<${type}>;`;
  const main = '@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u)';
  const E = ['vec3i(1, 0, 0)', 'vec3i(0, 1, 0)', 'vec3i(0, 0, 1)'], off = ['0', 'nx', 'nx + ny'];

  /** How speed c changes because the air carries it along: third order against the wind, first order beside a wall. */
  const carry = (c) => `{
    let q = v0.${XYZ[c]}; var go: vec3f; var shut = 0.;
    ${[0, 1, 2].map((d) => d === c ? `go.${XYZ[d]} = q;` : `{ let a = v0; let b = near(p + ${E[d]}); let e = near(p - ${E[c]}); let i = near(p - ${E[c]} + ${E[d]});
      let w = vec4f(part(a, ${d}u), part(b, ${d}u), part(e, ${d}u), part(i, ${d}u)); let s = w.x + w.y + w.z + w.w;
      if (s > 0.) { go.${XYZ[d]} = dot(w, vec4f(a.${XYZ[d]}, b.${XYZ[d]}, e.${XYZ[d]}, i.${XYZ[d]})) / s; } ${d === 2 ? 'if (p.z == 0) { shut += (2. - w.y - w.w) * .5 / hz; } else {' : d === 1 ? 'if (p.y == 0) { shut += (2. - w.y - w.w) * .5 / hy; } else {' : '{'} shut += (4. - s) * .5 / h${XYZ[d]}; } }`).join('\n')}
    ${[0, 1, 2].map((d) => `{ let up = select(${E[d]}, -${E[d]}, go.${XYZ[d]} > 0.); let a = near(p + up); if (part(a, ${c}u) > 0.) { let b = near(p - up); let e = near(p + up * 2);
      let first = q - a.${XYZ[c]}; let better = (2. * b.${XYZ[c]} + 3. * q - 6. * a.${XYZ[c]} + e.${XYZ[c]}) / 6.;
      t.${XYZ[c]} -= abs(go.${XYZ[d]}) / h${XYZ[d]} * select(first, better, part(b, ${c}u) > 0. && part(e, ${c}u) > 0.); } }`).join('\n')}
    if (shut > 0.) {
      var wall = 0.; ${c === 1 ? '' : `let x = spot(p, ${c}); ${wheels.map(([x, z, r, a, b]) => `if (x.y > ${f(a - 0.02)} && x.y < ${f(b + 0.02)} && distance(x.xz, vec2f(${f(x)}, ${f(z)})) < ${f(r + 0.03)}) { wall = ${c === 0 ? `(${f(z)} - x.z)` : `(x.x - ${f(x)})`} / ${f(r)}; }`).join(' ')}`}
      let slip = go - vec3f(${[0, 1, 2].map((d) => (d === c ? 'wall' : '0.')).join(', ')});
      t.${XYZ[c]} -= ${f(friction)} * shut * length(slip) * slip.${XYZ[c]};
    }
  }`;
  const spots = `fn spot(p: vec3i, c: i32) -> vec3f { var x = vec3f(X[p.x], X[nx + p.y], X[nx + ny + p.z]) + .5 * vec3f(H[p.x], H[nx + p.y], H[nx + ny + p.z]); if (c == 0) { x.x = X[p.x]; } if (c == 2) { x.z = X[nx + ny + p.z]; } return x; }`;
  const X = buffer((nx + ny + nz) * 4); send(X, Float32Array.of(...edges[0].slice(0, nx), ...edges[1].slice(0, ny), ...edges[2].slice(0, nz)));
  const move = await program(`${dims(size)}
${store(0, 'V', 'vec4f')} ${store(1, 'W', 'vec4f', 'read_write')} ${store(2, 'T', 'vec4f', 'read_write')} ${store(3, 'H', 'f32')} ${store(4, 'X', 'f32')}
fn near(p: vec3i) -> vec4f { if (any(p < vec3i(0)) || p.x >= nx || p.y >= ny || p.z >= nz) { return vec4f(0.); } return V[at(p)]; }
fn part(v: vec4f, d: u32) -> f32 { return f32((u32(v.w) >> (3u * d)) & 7u) * .25; }
${spots}
${main} {
  let p = vec3i(g); if (p.x >= nx) { return; } let n = at(p); let v0 = V[n]; if (v0.w == 0.) { return; }
  let hx = H[p.x]; let hy = H[nx + p.y]; let hz = H[nx + ny + p.z];
  var t = vec3f(0.);
  ${[0, 1, 2].map((c) => `if (part(v0, ${c}u) > 0.${c === 0 ? ' && p.x > 0' : ''}) ${carry(c)}`).join('\n')}
  let v = v0.xyz + ${f(dt)} * (1.5 * t - .5 * T[n].xyz); T[n] = vec4f(t, 0.);
  W[n] = vec4f(clamp(v, vec3f(-3.), vec3f(3.)), v0.w);
}`);
  const spill = await program(`${dims(size)}
${store(0, 'W', 'vec4f')} ${store(1, 'B', 'f32', 'read_write')} ${store(2, 'H', 'f32')}
fn flux(p: vec3i, d: u32) -> f32 { if (p.x >= nx || p.y >= ny || p.z >= nz) { return 0.; } let v = W[at(p)]; return v[d] * f32((u32(v.w) >> (3u * d)) & 7u) * .25; }
${main} {
  let p = vec3i(g); if (p.x >= nx - 1) { return; } let hx = H[p.x]; let hy = H[nx + p.y]; let hz = H[nx + ny + p.z];
  B[at(p)] = ((flux(p, 0u) - flux(p + ${E[0]}, 0u)) * hy * hz + (flux(p, 1u) - flux(p + ${E[1]}, 1u)) * hx * hz + (flux(p, 2u) - flux(p + ${E[2]}, 2u)) * hx * hy) / ${f(dt)};
}`);
  const project = (keep) => program(`${dims(size)}
${store(0, 'W', 'vec4f', 'read_write')} ${store(1, 'P', 'f32')} ${store(2, 'H', 'f32')} ${keep ? store(3, 'M', 'vec4f', 'read_write') : ''}
${main} {
  let p = vec3i(g); if (p.x >= nx) { return; } let n = at(p); var v = W[n]; let q = u32(v.w); let P0 = P[n];
  if (p.x > 0 && (q & 7u) != 0u) { v.x -= ${f(2 * dt)} * (P0 - P[n - 1]) / (H[p.x] + H[p.x - 1]); }
  if (((q >> 3u) & 7u) != 0u) { v.y -= ${f(2 * dt)} * (P0 - P[n - nx]) / (H[nx + p.y] + H[nx + p.y - 1]); }
  if ((q >> 6u) != 0u) { v.z -= ${f(2 * dt)} * (P0 - P[n - nx * ny]) / (H[nx + ny + p.z] + H[nx + ny + p.z - 1]); }
  W[n] = v; ${keep ? 'M[n] += vec4f(v.xyz, P0);' : ''}
}`);
  const pick = `fn around(p: vec3i, n: i32) -> f32 { let a = A[n]; var s = 0.;
  if (p.x > 0) { s += a.x * P[n - 1]; } if (p.y > 0) { s += a.y * P[n - nx]; } if (p.z > 0) { s += a.z * P[n - nx * ny]; }
  if (p.x < nx - 1) { s += A[n + 1].x * P[n + 1]; } if (p.y < ny - 1) { s += A[n + nx].y * P[n + nx]; } if (p.z < nz - 1) { s += A[n + nx * ny].z * P[n + nx * ny]; } return s; }`;
  const smooth = (s, odd) => program(`${dims(s)}
${store(0, 'A', 'vec4f')} ${store(1, 'P', 'f32', 'read_write')} ${store(2, 'B', 'f32')}
${pick}
${main} { let p = vec3i(2 * i32(g.x) + ((i32(g.y + g.z) + ${odd}) & 1), i32(g.y), i32(g.z)); if (p.x >= nx - 1) { return; } let n = at(p); let d = A[n].w; if (d == 0.) { return; } P[n] = (B[n] + around(p, n)) / d; }`);
  const down = (s) => program(`${dims(s)}
${store(0, 'A', 'vec4f')} ${store(1, 'P', 'f32')} ${store(2, 'B', 'f32')} ${store(3, 'D', 'f32', 'read_write')} ${store(4, 'Q', 'f32', 'read_write')}
${pick}
${main} { let o = vec3i(g); if (o.x >= nx / 2) { return; } var s = 0.;
  for (var i = 0; i < 8; i++) { let p = o * 2 + vec3i(i & 1, (i >> 1) & 1, i >> 2); if (p.x == nx - 1) { continue; } let n = at(p); s += B[n] + around(p, n) - A[n].w * P[n]; }
  let m = o.x + nx / 2 * (o.y + ny / 2 * o.z); D[m] = s; Q[m] = 0.; }`);
  const up = (s) => program(`${dims(s)}
${store(0, 'P', 'f32', 'read_write')} ${store(1, 'Q', 'f32')} ${store(2, 'A', 'vec4f')}
${main} { let p = vec3i(g); if (p.x >= nx - 1) { return; } let n = at(p); if (A[n].w == 0.) { return; } P[n] += Q[(p.x >> 1) + nx / 2 * ((p.y >> 1) + ny / 2 * (p.z >> 1))]; }`);

  const all = [Math.ceil(nx / 64), ny, nz];
  const task = (p, d, ...b) => ({ p, d, g: bind(p, ...b) });
  const moves = [task(move, all, V[0], V[1], T, H, X), task(move, all, V[1], V[0], T, H, X)], spills = [task(spill, all, V[1], grids[0].B, H), task(spill, all, V[0], grids[0].B, H)];
  const [plain, keeping] = [await project(false), await project(true)];
  const ends = [0, 1].map((k) => { const p = k ? keeping : plain; return [1, 0].map((i) => task(p, all, ...[V[i], grids[0].P, H, ...(k ? [mean] : [])])); });
  const smooths = [], downs = [], ups = [];
  for (const [l, g] of grids.entries()) {
    const d = [Math.ceil(g.size[0] / 128), g.size[1], g.size[2]];
    smooths.push(await Promise.all([0, 1].map(async (odd) => task(await smooth(g.size, odd), d, g.A, g.P, g.B))));
    if (l < levels - 1) { const c = grids[l + 1]; downs.push(task(await down(g.size), [Math.ceil(c.size[0] / 64), c.size[1], c.size[2]], g.A, g.P, g.B, c.B, c.P)); ups.push(task(await up(g.size), [Math.ceil(g.size[0] / 64), g.size[1], g.size[2]], g.P, c.P, g.A)); }
  }
  const cycle = (go, l = 0) => {
    if (l === levels - 1) { for (let i = 0; i < 12; i++) for (const s of smooths[l]) go(s); return; }
    for (const s of smooths[l]) go(s);
    go(downs[l]); cycle(go, l + 1); go(ups[l]);
    for (const s of [...smooths[l]].reverse()) go(s);
  };
  const read = async (b, bytes) => { const out = new Uint8Array(bytes), part = 1 << 27; for (let o = 0; o < bytes; o += part) { const n = Math.min(part, bytes - o), r = device.createBuffer({ size: n, usage: S.MAP_READ | S.COPY_DST }), enc = device.createCommandEncoder(); enc.copyBufferToBuffer(b, o, r, 0, n); device.queue.submit([enc.finish()]); await r.mapAsync(GPUMapMode.READ); out.set(new Uint8Array(r.getMappedRange()), o); r.destroy(); } return new Float32Array(out.buffer); };
  let t = 0, kept = 0, idle = 0;
  return {
    size, N, h, quarter, broken, limits,
    get time() { return t; }, get kept() { return kept; }, get idle() { return idle; },
    /** Lets `count` steps pass. every: adds one picture in so many steps to the mean; 0: none. cycles: rounds for the pressure. */
    async go(count, every = 0, cycles = 1) {
      const batch = Math.max(1, Math.floor(2e7 / N)); let rested = performance.now();
      for (let done = 0; done < count;) {
        if (window.cool && performance.now() - rested > 4000) { const from = performance.now(); await window.cool(); rested = performance.now(); idle += rested - from; }
        const enc = device.createCommandEncoder(), q = enc.beginComputePass(), go = ({ p, g, d }) => { q.setPipeline(p); q.setBindGroup(0, g); q.dispatchWorkgroups(...d); };
        for (let i = 0; i < batch && done < count; i++, done++, t++) {
          const keep = every && t % every === 0 ? 1 : 0, side = t % 2;
          go(moves[side]); go(spills[side]); for (let k = 0; k < cycles; k++) cycle(go); go(ends[keep][side]); kept += keep;
        }
        q.end(); device.queue.submit([enc.finish()]); await device.queue.onSubmittedWorkDone();
        if (broken.length) throw new Error(broken.join('\n'));
      }
    },
    clear() { send(mean, new Float32Array(N * 4)); kept = 0; },
    /** How much air is lost or made, as the largest and the mean share of a box a second. */
    async leak() { const v = await read(V[t % 2], N * 16); let most = 0, sum = 0, n = 0; const F = (c, x, y, z) => (x < nx && y < ny && z < nz ? ((i) => v[i * 4 + c] * ((quarter[i] >> (3 * c)) & 7) / 4)(x + nx * (y + ny * z)) : 0);
      for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx - 1; x++) { const d = Math.abs((F(0, x + 1, y, z) - F(0, x, y, z)) / h[0][x] + (F(1, x, y + 1, z) - F(1, x, y, z)) / h[1][y] + (F(2, x, y, z + 1) - F(2, x, y, z)) / h[2][z]) * Math.min(h[0][x], h[1][y], h[2][z]); most = Math.max(most, d); sum += d; n++; } return [most, sum / n]; },
    /** Mean flow: the speeds on the lower faces of every box, and the pressure in its middle as a coefficient. */
    async mean() { const m = await read(mean, N * 16); for (let i = 0; i < m.length; i++) m[i] *= (i & 3) === 3 ? 2 / kept : 1 / kept; return m; },
    /** Push of the air on what is shut in and around every box, from a mean: area in m², as force / (½ density wind²). */
    push(m, each) { for (let z = 0, n = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, n++) {
      if (x === 0 || x >= nx - 2) continue; const q = quarter[n], c = m[n * 4 + 3], A = h[0][x], B = h[1][y], C = h[2][z];
      const X = ((q & 7) - (quarter[n + 1] & 7)) / 4 * B * C, Y = (y === 0 || y === ny - 1 ? 0 : (((q >> 3) & 7) - ((quarter[n + nx] >> 3) & 7)) / 4) * A * C, Z = (z === 0 || z === nz - 1 ? 0 : (((q >> 6) & 7) - ((quarter[n + nx * ny] >> 6) & 7)) / 4) * A * B;
      if (X || Y || Z) each(x, y, z, c * X, c * Y, c * Z, n); } },
    close() { for (const b of made) b.destroy(); device.destroy(); },
  };
}
