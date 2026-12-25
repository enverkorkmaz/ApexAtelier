// Tries the solver on shapes whose drag is known from experiments. Needs `npm run dev`. node tools/tunnel/trial.mjs [name] [boxes across]
import { open } from './chrome.mjs';
const { page, close } = await open();
const only = process.argv[2], fine = Number(process.argv[3] ?? 0);
// Lengths in units of the side, diameter or chord. Every shape is cut in half by the wall at y = 0, which works as a mirror.
const cases = {
  cube: { known: 'drag 1.05', area: 0.5, D: 32, reach: [0.5, 0.5, 0.5], inside: '(x, y, z) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 0.5' },
  sphere: { known: 'drag 0.1 to 0.2 in fast flow', area: Math.PI / 8, D: 32, reach: [0.5, 0.5, 0.5], inside: '(x, y, z) => x * x + y * y + z * z < 0.25' },
  // Straight wing, NACA 0012 at 8 degrees, span four times the chord; the lift from lifting-line theory.
  wing: { known: 'drag 0.02 to 0.04, lift 0.56 to 0.60', area: 2, D: 32, reach: [0.8, 2, 0.4], inside: '(x, y, z) => { const a = 8 * Math.PI / 180, s = x * Math.cos(a) - z * Math.sin(a) + 0.3, n = x * Math.sin(a) + z * Math.cos(a); return y < 2 && s > 0 && s < 1 && Math.abs(n) < 0.6 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1015 * s ** 4); }' },
};
for (const [name, c] of Object.entries(cases)) {
  if (only && only !== name) continue;
  const r = await page.evaluate(async ({ D, area, reach, inside, fine, CY }) => {
    const { createFlow, axis } = window.solver, hit = eval(inside), h = 1 / (fine || D), up = (v) => Math.ceil(v / 16) * 16, near = reach.map((r) => Math.ceil((r + 0.4) / h));
    const cx = up(near[0] * 2 + 1 / h + 48), cy = up(near[1] + 28), cz = up(near[2] * 2 + 56);
    const edges = [axis({ a: -near[0] * h, b: (near[0] + 1 / h) * h, h, ahead: 24, count: cx }), axis({ a: 0, b: near[1] * h, h, count: cy }), axis({ a: -near[2] * h, b: near[2] * h, h, ahead: 28, count: cz })];
    const solid = (x, y, z) => hit(x, y, z), quarter = (i, j, k) => { // open quarters of the lower faces: shut where solid touches either side
      const p = [i, j, k].map((v, a) => edges[a][v]), d = [i, j, k].map((v, a) => edges[a][v + 1] - edges[a][v]); let q = 0;
      if (p.some((v, a) => Math.abs(v) > reach[a] + 0.3)) return 4 | (4 << 3) | (4 << 6);
      for (let a = 0; a < 3; a++) { let n = 0; const [b, c] = [0, 1, 2].filter((e) => e !== a); for (const s of [0.25, 0.75]) for (const t of [0.25, 0.75]) { const m = [...p]; m[b] += s * d[b]; m[c] += t * d[c]; m[a] += 0.25 * d[a]; const l = [...m]; l[a] -= 0.5 * d[a]; if (!solid(...m) && !solid(...l)) n++; } q |= n << (3 * a); }
      return q; };
    const dt = 0.15 * h, flow = await createFlow({ edges, open: quarter, dt }), began = performance.now(), lap = 1 / dt;
    await flow.go(Math.round(lap * 12), 0, CY); const took = performance.now() - began - flow.idle, leak = await flow.leak(); await flow.go(Math.round(lap * 12), 10, CY);
    const m = await flow.mean(), s = [0, 0, 0]; flow.push(m, (x, y, z, a, b, c) => { s[0] += a; s[1] += b; s[2] += c; });
    const out = { s: s.map((v) => v / area), rate: flow.N * lap * 12 / took / 1000, N: flow.N, leak, ends: edges.map((e) => [e[0], e.at(-1)].map((v) => +v.toFixed(1))) }; flow.close(); return out;
  }, { ...c, fine, CY: Number(process.env.CY ?? 1) });
  console.log(name, 'drag', r.s[0].toFixed(3), 'lift', r.s[2].toFixed(3), '| known', c.known, '|', Math.round(r.rate), 'million boxes a second', (r.N / 1e6).toFixed(1), 'M', 'leak', r.leak.map((v) => v.toExponential(1)).join(' '), JSON.stringify(r.ends));
}
await close();
