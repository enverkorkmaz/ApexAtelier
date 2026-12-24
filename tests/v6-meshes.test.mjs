// Measures the drawn V6: contact, clearances and the FIA turbo dimensions on real triangles.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildV6 } from '../src/view/v6.js';
import { partsFor } from '../src/core/parts.js';
import { SPEC } from '../src/core/spec.js';
import { TRAIN } from '../src/core/cam.js';
import { TURBO, GEARS, GEAR_MODULE, crankPin, CYLINDERS } from '../src/core/v6.js';

const engine = buildV6();
const all = (name) => { const r = []; engine.root.traverse((o) => o.name === name && o.isMesh && r.push(o)); return r; };
const pose = (deg) => { engine.pose(deg); engine.root.updateMatrixWorld(true); };
const cloud = (mesh, step = 1) => {
  const p = mesh.geometry.attributes.position, out = [];
  for (let i = 0; i < p.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
  return out;
};
const meshes = (id) => engine.parts.get(id).flatMap((p) => p.group.children.filter((o) => o.isMesh));

test('every drawn vertex has a unit normal', () => {
  engine.root.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.geometry.attributes.normal;
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${o.name} ${i}`);
  });
});

test('parts and cards match, in both languages', () => {
  const cards = partsFor('v6');
  assert.deepEqual([...engine.parts.keys()].sort(), cards.map((p) => p.id).sort());
  for (const c of cards) {
    assert.equal(c.name.length, 2); assert.equal(c.text.length, 2);
    for (const f of c.facts) {
      assert.ok(f[0] && f[1] && ['fia', 'calc', 'rep'].includes(f[3]), c.id);
      if (!f[4]) continue;
      // A value chosen inside an FIA limit is not itself a rule, and must respect that limit.
      const v = parseFloat(f[2]), [lo, hi] = f[4].match(/[\d.]+/g).map(Number);
      assert.equal(f[3], 'rep');
      const ok = f[4].startsWith('≥') ? v >= lo : f[4].startsWith('≤') ? v <= lo : f[4].includes('±') ? Math.abs(v - lo) <= hi : v >= lo && v <= hi;
      assert.ok(ok, `${c.id}: ${f[2]} against ${f[4]}`);
    }
  }
});

test('six rods join the drawn crank pins to the drawn pistons', () => {
  const rods = engine.parts.get('rod').map((p) => p.group), pistons = engine.parts.get('piston').map((p) => p.group);
  for (let deg = 0; deg < 720; deg += 13) {
    pose(deg);
    CYLINDERS.forEach((c, i) => {
      const big = rods[i].localToWorld(new THREE.Vector3()), small = rods[i].localToWorld(new THREE.Vector3(0, SPEC.rodLength, 0));
      const pin = crankPin(c.row, deg), top = pistons[i].localToWorld(new THREE.Vector3());
      assert.ok(Math.hypot(big.x - pin[0], big.y - pin[1]) < 1e-6 && Math.abs(big.z - c.z) < 1e-6, `rod ${c.id} at ${deg}`);
      assert.ok(small.distanceTo(top) < 1e-6, `piston ${c.id} at ${deg}`);
    });
    // The journal mesh must turn with the pins: its farthest point at each row lies beyond the pin centre.
    const pts = cloud(all('journals')[0], 3);
    for (const row of [0, 1, 2]) {
      const [x, y, z] = crankPin(row, deg), r = Math.hypot(x, y);
      const far = Math.max(...pts.filter((p) => Math.abs(p.z - z) < 21).map((p) => (p.x * x + p.y * y) / r));
      assert.ok(Math.abs(far - r - SPEC.crankPinDia / 2) < 0.1, `journal ${row} at ${deg}: ${far}`);
    }
  }
});

test('all 24 valves clear their pistons and all 24 lobes touch their fingers', () => {
  const crowns = all('crown'), valves = [...all('intakeValve'), ...all('exhaustValve')], fingers = all('finger'), lobes = all('lobes');
  assert.deepEqual([crowns.length, valves.length, fingers.length, lobes.length], [6, 24, 24, 4]);
  const pad = new THREE.Vector3(TRAIN.camPad.centre[0] - TRAIN.pivot[0], TRAIN.camPad.centre[1] - TRAIN.pivot[1], 0);
  let gap = Infinity;
  for (let deg = 0; deg < 720; deg += 15) {
    pose(deg);
    const clouds = lobes.map((m) => cloud(m));
    for (const f of fingers) {
      const c = f.localToWorld(pad.clone());
      let near = Infinity;
      for (const pts of clouds) for (const p of pts) if (Math.abs(p.z - c.z) < 6) near = Math.min(near, Math.hypot(p.x - c.x, p.y - c.y));
      assert.ok(Math.abs(near - TRAIN.camPad.radius) < 0.3, `finger at ${deg}: ${near - TRAIN.camPad.radius}`);
    }
    for (const crown of crowns) {
      const inv = crown.matrixWorld.clone().invert(), p = crown.geometry.attributes.position;
      for (const v of valves) {
        const c = v.localToWorld(new THREE.Vector3()).applyMatrix4(inv);
        if (Math.hypot(c.x, c.z) > 40 || c.y > 45) continue;
        const n = new THREE.Vector3(0, 1, 0).transformDirection(v.matrixWorld).transformDirection(inv);
        for (let i = 0; i < p.count; i += 3) {
          const x = p.getX(i), z = p.getZ(i), y = c.y - (n.x * (x - c.x) + n.z * (z - c.z)) / n.y;
          if (Math.hypot(x - c.x, y - c.y, z - c.z) <= SPEC[v.name.startsWith('in') ? 'intake' : 'exhaust'].headDia / 2) gap = Math.min(gap, y - p.getY(i));
        }
      }
    }
  }
  assert.ok(gap > 0.5 && gap < 20, `smallest gap ${gap}`);
  console.log(`smallest drawn V6 valve gap ${gap.toFixed(2)} mm`);
});

test('drawn turbo wheels obey the FIA envelope', () => {
  pose(0);
  const size = (name) => {
    const p = cloud(all(name)[0]); let r = 0;
    for (const v of p) r = Math.max(r, Math.hypot(v.x - TURBO.axis[0], v.y - TURBO.axis[1]));
    return 2 * r;
  };
  const c = size('compressorWheel'), t = size('turbineWheel');
  assert.ok(c >= 100 && c <= 110, `compressor ${c}`); assert.ok(t >= 90 && t <= 100, `turbine ${t}`);
});

test('drawn gears have the size and place the core gives them', () => {
  pose(33);
  for (const g of GEARS) {
    const [m] = all(`gear:${g.id}`); let r = 0;
    for (const p of cloud(m)) r = Math.max(r, Math.hypot(p.x - g.x, p.y - g.y));
    assert.ok(Math.abs(r - (g.teeth / 2 + 0.95) * GEAR_MODULE) < 0.2, `${g.id} ${r}`);
  }
});

test('large neighbours do not run into each other', () => {
  pose(0);
  const pairs = [
    ['compressorInlet', 'plenum'], ['compressorHousing', 'tailpipe'], ['compressorHousing', 'plenum'], ['compressorHousing', 'crankcase'],
    ['turbineHousing', 'crankcase'], ['intakeRunners', 'camCovers'], ['intakeRunners', 'injector'], ['exhaustHeaders', 'crankcase'],
    ['exhaustHeaders', 'camCovers'], ['exhaustHeaders', 'compressorHousing'], ['exhaustHeaders', 'bearingHousing'], ['plenum', 'camCovers'],
    ['wastegates', 'compressorHousing'], ['wastegates', 'bearingHousing'], ['gearTrain', 'intakeRunners'], ['gearTrain', 'plenum'], ['gearTrain', 'exhaustHeaders'],
    ['compressorWheel', 'compressorHousing'], ['turbineWheel', 'turbineHousing'], ['crankshaft', 'piston'], ['crankshaft', 'liner'],
  ];
  const cell = 4, key = (x, y, z) => `${x},${y},${z}`;
  const bad = [];
  for (const [a, b] of pairs) {
    const space = new Map();
    for (const m of meshes(a)) for (const p of cloud(m)) {
      const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell));
      if (!space.has(k)) space.set(k, []);
      space.get(k).push(p);
    }
    let near = cell;
    for (const m of meshes(b)) for (const p of cloud(m)) {
      const [x, y, z] = [p.x, p.y, p.z].map((v) => Math.floor(v / cell));
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++)
        for (const q of space.get(key(x + i, y + j, z + k)) ?? []) near = Math.min(near, p.distanceTo(q));
    }
    if (near < 0.3) bad.push(`${a} / ${b}: ${near.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});

test('every V6 part follows its own offset when taken apart', () => {
  const at = () => new Map([...engine.parts].map(([id, l]) => [id, l.map((p) => p.group.getWorldPosition(new THREE.Vector3()))]));
  engine.setExplode(0); pose(47); const a = at();
  engine.setExplode(1); pose(47); const b = at();
  engine.setExplode(0);
  for (const [id, list] of engine.parts)
    list.forEach((p, i) => assert.ok(b.get(id)[i].clone().sub(a.get(id)[i]).distanceTo(p.explode) < 1e-3, id));
});
