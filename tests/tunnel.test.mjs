import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readFlow, airAt, follow, forces, nozzles, PIECES } from '../src/core/tunnel.js';

const load = (name) => { const b = gunzipSync(readFileSync(new URL(`../src/assets/tunnel/${name}.bin`, import.meta.url))); return readFlow(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const flows = { corner: load('corner'), straight: load('straight') };
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ± ${by}`);

test('stored flow: whole files, forces that add up', () => {
  for (const [name, f] of Object.entries(flows)) {
    const count = ([x, y, z]) => x * y * z;
    assert.equal(f.near.data.length, count(f.near.size) * 4); assert.equal(f.far.data.length, count(f.far.size) * 4); assert.equal(f.skin.data.length, count(f.skin.size));
    assert.deepEqual(Object.keys(f.parts), PIECES);
    for (const [i, all] of [[0, f.drag], [2, f.lift]]) near(PIECES.reduce((s, k) => s + f.parts[k][i], 0), all, 1e-6);
    // A published flow computation of a 2026 concept car gives 0.88 and 2.18 m² in corners, 0.69 and 1.29 on straights.
    assert.ok(f.drag > 0.6 && f.drag < 1.5, `${name} drag ${f.drag}`);
    assert.ok(name === 'straight' || f.lift < 0, `${name} is pressed down`);
  }
});

test('straight mode takes drag and downforce away', () => {
  assert.ok(flows.straight.drag < flows.corner.drag); assert.ok(flows.straight.lift > flows.corner.lift);
});

test('air: undisturbed far ahead, slowed at the nose and behind a wheel, mirrored left and right', () => {
  const f = flows.corner, v = [0, 0, 0, 0];
  airAt(f, -3.5, 0.5, 1.5, v); near(v[0], 1, 0.06); near(v[3], 1, 0.06);
  airAt(f, 0.5, 0.78, 0.25, v); assert.ok(v[3] < 0.75, `behind the front wheel ${v[3]}`);
  const a = [0, 0, 0, 0], b = [0, 0, 0, 0]; airAt(f, 1.5, 0.8, 0.4, a); airAt(f, 1.5, -0.8, 0.4, b);
  assert.deepEqual(a, [b[0], -b[1], b[2], b[3]]);
  assert.equal(airAt(f, 0, 0.7, 0.2, v), 0, 'no air inside a wheel');
});

test('smoke threads go round the car and leave behind it', () => {
  const f = flows.corner, count = 340, way = new Float32Array(count * 4), look = new Float32Array(count * 4);
  let through = 0; const list = nozzles('all', 0.5);
  for (const [y, z] of list) {
    follow(f, [-2.35, y, z - 0.064], { count, step: 0.028 }, way, look);
    let last = 0; while (last < count - 1 && look[(last + 1) * 4 + 2]) last++;
    for (let i = 1; i <= last; i++) { assert.ok(way[i * 4 + 3] > way[i * 4 - 1], 'time goes on'); assert.ok(way[i * 4 + 2] > -0.064, 'over the ground'); }
    if (way[last * 4] > 5) through++;
  }
  assert.ok(through >= list.length * 0.7, `${through} of ${list.length} threads get past the car`);
});

test('forces grow with the square of the speed, power with its cube', () => {
  const a = forces(flows.corner, 100), b = forces(flows.corner, 200);
  near(b.drag / a.drag, 4, 1e-9); near(b.down / a.down, 4, 1e-9); near(b.power / a.power, 8, 1e-9);
  near(PIECES.reduce((s, k) => s + a.parts[k], 0), a.down, 1e-6);
  assert.ok(a.front > 0 && a.front < 1, `front share ${a.front}`);
});
