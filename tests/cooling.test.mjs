// Coolers, tanks and their pipes: FIA limits, closed solids, and no pipe through another part.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildV6 } from '../src/view/v6.js';
import { MOUNTS } from '../src/core/v6.js';
import { COOLERS, CORE, COOLING_LIMITS as C, OIL_TANK_LITRES, onCooler, tubeArea } from '../src/core/cooling.js';

const engine = buildV6({ electric: true });
engine.pose(0); engine.root.updateMatrixWorld(true);
const IDS = ['chargeCoolers', 'radiators', 'coolantTank', 'oilCoolers', 'oilTank', 'ersCoolers'];
const meshes = (id) => engine.parts.get(id).flatMap((p) => p.group.children.filter((o) => o.isMesh));
const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
const box = (m) => new THREE.Box3().setFromObject(m, true);

test('cooler cores respect FIA C7.4.1 and fit the space the body rules leave', () => {
  for (const q of COOLERS) {
    assert.ok(q.wall >= C.tubeWall && tubeArea(q) >= C.tubeArea, q.id);
    assert.ok(q.tubes * q.pitch <= q.length && q.pitch > q.tube, q.id);
  }
  for (const id of IDS) for (const m of meshes(id)) {
    const { min, max } = box(m);
    // Rear Bodywork: 715 mm to each side, 600 mm above the reference plane, which lies 90 mm under the crank.
    assert.ok(max.x <= C.bodyHalf && min.x >= -C.bodyHalf && max.y + 90 <= C.bodyTop && min.y + 90 > 0, `${id} ${m.name} ${min.toArray()} ${max.toArray()}`);
  }
  // The row bends one way only, and no cooler reaches into the next.
  for (let i = 1; i < COOLERS.length; i++) {
    assert.ok(COOLERS[i].angle < COOLERS[i - 1].angle);
    const p = COOLERS[i - 1], q = COOLERS[i], end = onCooler(p.id, 1, [0, p.length, -p.thick / 2]), start = onCooler(q.id, 1, [0, 0, -q.thick / 2]);
    assert.ok((start[1] - end[1]) * p.up[0] + (start[2] - end[2]) * p.up[1] > 1, `${p.id} / ${q.id}`);
  }
  assert.ok(CORE.centre + CORE.half + CORE.outer < C.bodyHalf);
});

test('the oil tank stands ahead of the chassis face and no wider than the front mounts', () => {
  const wide = Math.max(...MOUNTS.front.map(([x]) => x));
  for (const m of meshes('oilTank')) {
    const { min, max } = box(m);
    assert.ok(max.x < wide && min.x > -wide);
    if (['oilTank', 'baffles'].includes(m.name)) assert.ok(min.z > MOUNTS.chassisFace, `${m.name} ${min.z}`);
  }
  assert.ok(OIL_TANK_LITRES > 4 && OIL_TANK_LITRES < 6, `${OIL_TANK_LITRES}`);
});

test('cooling parts are closed solids with unit normals', () => {
  for (const id of IDS) for (const m of meshes(id)) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, sum = new THREE.Vector3();
    let volume = 0;
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${id} ${m.name}`);
    for (let i = 0; i < p.count; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k)); volume += a.dot(b.clone().cross(c)) / 6; sum.add(b.clone().sub(a).cross(c.clone().sub(a))); }
    assert.ok(volume > 0, `${id} ${m.name} faces outwards`);
    assert.ok(sum.length() < 1, `${id} ${m.name} is closed: ${sum.length()}`);
  }
});

test('no pipe or cooler runs through anything it is not joined to', () => {
  const cell = 2, cells = new Map(), at = (v) => Math.floor(v / cell) + 1000;
  const each = (m, f) => {
    const p = m.geometry.attributes.position, seen = new Set();
    for (let i = 0; i < p.count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m.matrixWorld));
      const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / cell);
      for (let j = 0; j <= n; j++) for (let k = 0; k <= n - j; k++) {
        const [q, r] = [j / n, k / n], w = 1 - q - r;
        seen.add((at(a.x * q + b.x * r + c.x * w) * 4096 + at(a.y * q + b.y * r + c.y * w)) * 4096 + at(a.z * q + b.z * r + c.z * w));
      }
    }
    seen.forEach(f);
  };
  for (const id of IDS) for (const m of meshes(id)) each(m, (k) => { if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(id); });
  // What each part is plugged into.
  const JOINED = {
    chargeCoolers: ['plenum', 'compressorHousing'], radiators: ['waterPumps', 'oilCoolers', 'coolantTank'], oilCoolers: ['oilPumps', 'radiators', 'oilTank'],
    oilTank: ['frontCover', 'oilCoolers', 'coolantTank'], coolantTank: ['radiators', 'oilTank'], ersCoolers: ['batteryCase', 'mguHousing'],
  };
  const bad = new Map(), count = (x, y) => { if (!JOINED[x].includes(y) && !JOINED[y]?.includes(x)) bad.set(`${x} / ${y}`, (bad.get(`${x} / ${y}`) ?? 0) + 1); };
  for (const id of engine.parts.keys()) if (!IDS.includes(id)) for (const m of meshes(id)) each(m, (k) => cells.get(k)?.forEach((x) => count(x, id)));
  for (const set of cells.values()) { const l = [...set]; for (let i = 1; i < l.length; i++) count(l[0], l[i]); }
  assert.deepEqual([...bad].map((x) => x.join(': ')), []);
});
