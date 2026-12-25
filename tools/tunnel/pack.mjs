// Packs the raw results of car.mjs into the files the app loads: node tools/tunnel/pack.mjs in-dir [out-dir]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { HUBS } from '../../src/core/car.js';
import { SPEED, LOSS } from '../../src/core/tunnel.js';
const [dir = 'shots/tunnel', out = 'src/assets/tunnel'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const whole = (v) => Math.max(-127, Math.min(127, Math.round(v)));
for (const name of ['corner', 'straight']) {
  if (!existsSync(`${dir}/${name}-result.json`)) continue;
  const r = JSON.parse(readFileSync(`${dir}/${name}-result.json`)), raw = (f) => { const b = readFileSync(`${dir}/${name}-${f}.f32`); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
  const air = (a) => Buffer.from(Int8Array.from(a, (v, i) => { const o = i - (i & 3); if (Number.isNaN(a[o])) return i & 3 ? 0 : -128; return (i & 3) === 3 ? whole((v + a[o] ** 2 + a[o + 1] ** 2 + a[o + 2] ** 2) * LOSS) : whole(v * SPEED); }).buffer);
  // 0 stands for "no air". The pressure is spread two boxes into the solid, so a look-up beside the skin never misses.
  const [nx, ny, nz] = r.skin, p = raw('skin'), step = [1, -1, nx, -nx, nx * ny, -nx * ny], solid = (c) => Number.isNaN(p[c]);
  const inside = (c, d) => { const x = c % nx, y = Math.floor(c / nx) % ny, e = c + step[d]; return !(d === 0 && x === nx - 1) && !(d === 1 && x === 0) && !(d === 2 && y === ny - 1) && !(d === 3 && y === 0) && e >= 0 && e < p.length; };
  const edge = []; for (let c = 0; c < p.length; c++) if (solid(c)) edge.push(c);
  for (let pass = 0; pass < 2; pass++) { const add = []; for (const c of edge) { if (!Number.isNaN(p[c])) continue; let s = 0, n = 0; for (let d = 0; d < 6; d++) if (inside(c, d) && !Number.isNaN(p[c + step[d]])) { s += p[c + step[d]]; n++; } if (n) add.push([c, s / n]); } for (const [c, v] of add) p[c] = v; }
  const byte = Buffer.alloc(p.length); for (let c = 0; c < p.length; c++) byte[c] = Number.isNaN(p[c]) ? 0 : Math.max(1, Math.min(255, Math.round((p[c] + 3) / 4 * 254) + 1));
  const m = r.dx / 1000, from = r.box.map((b) => b[0] / 1000);
  const head = Buffer.from(JSON.stringify({ drag: r.drag, lift: r.lift, centre: r.centre, parts: r.parts, wheelbase: HUBS.rear[0] / 1000, frontal: r.frontal, boxes: r.boxes, cell: m,
    near: { from, step: (r.box[0][1] - r.box[0][0]) / 1000 / r.near[0], size: r.near }, far: { from: r.far.from, step: r.far.step, size: r.far.size }, skin: { from, step: m, size: r.skin } }));
  const long = Buffer.alloc(4); long.writeUInt32LE(head.length);
  const file = gzipSync(Buffer.concat([long, head, air(raw('near')), air(raw('far')), byte]), { level: 9 });
  writeFileSync(`${out}/${name}.bin`, file); console.log(name, (file.length / 1e6).toFixed(2), 'MB', 'drag', r.drag.toFixed(3), 'down', (-r.lift).toFixed(3));
}
