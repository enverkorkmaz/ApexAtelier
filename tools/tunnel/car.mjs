// Blows the wind at the drawn car and saves the raw result: node tools/tunnel/car.mjs out-dir [corner|straight]. Needs
// `npm run dev`. QUICK=1 takes boxes of 20 mm instead of 12.5.
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './chrome.mjs';
const [dir = 'shots/tunnel', only] = process.argv.slice(2), QUICK = process.env.QUICK === '1';
mkdirSync(dir, { recursive: true });
for (const [name, query] of [['corner', ''], ['straight', '&straight=1']]) {
  if (only && only !== name) continue;
  const { page, close } = await open(`?model=car&deg=60&clean=1&flame=0${query}`);
  await page.exposeFunction('save', (file, text) => writeFileSync(`${dir}/${name}-${file}`, file.endsWith('.json') ? text : Buffer.from(text, 'base64')));
  const began = Date.now();
  console.log(name, await page.evaluate(async ({ QUICK }) => {
    const { createFlow, axis } = await import('/tools/tunnel/solver.js'), K = await import('/tools/tunnel/chop.js'), { place, HUBS, TYRES, CAR } = await import('/src/core/car.js');
    window.__apex.studio.renderer.setAnimationLoop(null);
    const list = K.triangles(window.__apex, place), text = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), s = []; for (let i = 0; i < b.length; i += 32766) s.push(btoa(String.fromCharCode(...b.subarray(i, i + 32766)))); return s.join(''); };
    const dx = QUICK ? 20 : 12.5, h = dx / 1000, box = [[-1300, 4700], [0, 1000], [CAR.ground, CAR.ground + 1200]], count = QUICK ? [352, 80, 80] : [560, 128, 128], ahead = QUICK ? 25 : 40;
    const edges = box.map(([a, b], i) => axis({ a: a / 1000, b: b / 1000, h, count: count[i], ahead: i ? 0 : ahead }));
    const wheels = [[HUBS.front, TYRES.front], [HUBS.rear, TYRES.rear]].map(([c, t], i) => { let lo = 1e9, hi = -1e9; for (const { part, P } of list) if (part === 'tyres') for (let k = 0; k < P.length; k += 3) if (P[k + 1] > 0 && (P[k] > 1700) === (i === 1)) { lo = Math.min(lo, P[k + 1]); hi = Math.max(hi, P[k + 1]); } return [c[0], c[2], t.dia / 2, lo, hi]; });
    const fine = { dx: dx / 2, size: box.map(([a, b]) => (b - a) / dx * 2), from: box.map((b) => b[0]) }, { what, share } = K.chop(list, fine, wheels), [sx, sy, sz] = fine.size;
    const solid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < sx && y < sy && z < sz && what[x + sx * (y + sy * z)] === 1;
    /** Open quarters of the lower faces of a box: shut where something solid touches either side. */
    const open = (i, j, k) => {
      const p = [(i - ahead) * 2, j * 2, k * 2]; if (p[0] < 0 || p[0] > sx || p[1] > sy || p[2] > sz) return 4 | (4 << 3) | (4 << 6);
      let q = 0; for (let a = 0; a < 3; a++) { const [b, c] = a === 0 ? [1, 2] : a === 1 ? [0, 2] : [0, 1]; let n = 0; for (let s = 0; s < 2; s++) for (let t = 0; t < 2; t++) { const m = [...p]; m[b] += s; m[c] += t; const l = [...m]; l[a]--; if (!solid(...m) && !solid(...l)) n++; } q |= n << (3 * a); }
      return q;
    };
    const dt = 0.25 * h, lap = Math.round(5.4 / dt), flow = await createFlow({ edges, open, dt, wheels: wheels.map((w) => w.map((v) => v / 1000)) }), start = performance.now(), says = [];
    for (let i = 0; i < 4; i++) { await flow.go(Math.round(lap / 2)); says.push((await flow.leak()).map((v) => +v.toPrecision(2))); console.log('settling', i, JSON.stringify(says.at(-1))); }
    await flow.go(Math.round(lap * 1.6), 10);
    const m = await flow.mean(), parts = K.SHARES.map(() => [0, 0, 0]), at = [0, 0];
    // Pressures count from the undisturbed air ahead of the car, not from the open end behind it.
    let calm = 0, wide = 0; for (let z = 0; z < flow.size[2]; z++) for (let y = 0; y < flow.size[1]; y++) { const c = 1 + flow.size[0] * (y + flow.size[1] * z), A = flow.h[1][y] * flow.h[2][z]; calm += A * (m[c * 4 + 3] + m[c * 4] ** 2 - 1); wide += A; }
    calm /= wide; for (let c = 3; c < m.length; c += 4) m[c] -= calm;
    flow.push(m, (x, y, z, a, b, c) => {
      const n = [0, 0, 0, 0, 0], p = [(x - ahead) * 2, y * 2, z * 2]; for (let k = -1; k < 3; k++) for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) { const q = [p[0] + i, p[1] + j, p[2] + k]; if (solid(...q)) { const s = share[q[0] + sx * (q[1] + sy * q[2])]; if (s < 5) n[s]++; } }
      const s = parts[n.indexOf(Math.max(...n))]; s[0] += 2 * a; s[1] += b; s[2] += 2 * c; at[0] += 2 * (c * (edges[0][x] + h / 2) - a * (edges[2][z] + h / 2 - CAR.ground / 1000)); at[1] += 2 * c;
    });
    let lit = 0; for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) if (what[x + sx * (y + sy * z)]) { lit++; break; }
    const by = QUICK ? 1 : 2, near = box.map(([a, b]) => (b - a) / dx / by), skin = box.map(([a, b]) => (b - a) / dx);
    await window.save('near.f32', text(K.blocks(flow, m, [ahead, 0, 0], near, by)));
    await window.save('skin.f32', text(K.blocks(flow, m, [ahead, 0, 0], skin, 1).filter((_, i) => i % 4 === 3)));
    // The far field on even steps of 100 mm: the box that holds each point.
    const far = { step: 0.1, from: [-4, 0, CAR.ground / 1000], size: [110, 30, 28] }, all = K.blocks(flow, m, [0, 0, 0], flow.size, 1), F = new Float32Array(110 * 30 * 28 * 4), find = (e, v) => { let i = 0; while (i < e.length - 3 && e[i + 1] <= v) i++; return i; };
    const [fx, fy, fz] = far.size.map((n, a) => Array.from({ length: n }, (_, i) => find(edges[a], far.from[a] + (i + 0.5) * far.step)));
    for (let z = 0, o = 0; z < 28; z++) for (let y = 0; y < 30; y++) for (let x = 0; x < 110; x++) { const c = (fx[x] + flow.size[0] * (fy[y] + flow.size[1] * fz[z])) * 4; for (let i = 0; i < 4; i++) F[o++] = all[c + i]; }
    await window.save('far.f32', text(F));
    const sum = (i) => parts.reduce((s, p) => s + p[i], 0);
    const out = { name: QUICK ? 'quick' : 'full', dx, box, boxes: flow.N, size: flow.size, steps: flow.time, pictures: flow.kept, seconds: Math.round((performance.now() - start) / 1000), rested: Math.round(flow.idle / 1000), says, ends: edges.map((e) => [e[0], e.at(-1)]), calm, frontal: lit * 2 * (dx / 2000) ** 2, drag: sum(0), lift: sum(2), centre: at[0] / at[1], parts: Object.fromEntries(K.SHARES.map((n, i) => [n, parts[i]])), near, skin, far };
    await window.save('result.json', JSON.stringify(out)); flow.close(); return JSON.stringify(out);
  }, { QUICK }), Math.round((Date.now() - began) / 1000), 's');
  await close();
}
