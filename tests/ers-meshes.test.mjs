// Measures the drawn motor and battery on real triangles.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildV6 } from '../src/view/v6.js';
import { partsFor } from '../src/core/parts.js';
import { MGUK, MOTOR_RATIO, PLANETARY, CELL_COUNT, inErsVolume } from '../src/core/ers.js';

const engine = buildV6({ electric: true });
const pose = (deg) => { engine.pose(deg); engine.root.updateMatrixWorld(true); };
const cooling = ['chargeCoolers', 'radiators', 'coolantTank', 'oilCoolers', 'oilTank', 'ersCoolers'];
const electric = partsFor('unit').map((c) => c.id).filter((id) => !cooling.includes(id) && !partsFor('v6').some((c) => c.id === id));
const meshes = (id) => engine.parts.get(id).flatMap((p) => p.group.children.filter((o) => o.isMesh));
const all = (name) => { const r = []; engine.root.traverse((o) => o.isMesh && o.name === name && r.push(o)); return r; };
const cloud = (m) => { const p = m.geometry.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); return out; };
const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());

test('every electric part has a card, unit normals, and closed solids', () => {
  assert.deepEqual([...engine.parts.keys()].sort(), partsFor('unit').map((p) => p.id).sort());
  assert.equal(electric.length, 12);
  for (const id of electric) for (const m of meshes(id)) {
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, sum = new THREE.Vector3();
    let volume = 0;
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${id} ${m.name}`);
    for (let i = 0; i < p.count; i += 3) { [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k)); volume += a.dot(b.clone().cross(c)) / 6; sum.add(b.clone().sub(a).cross(c.clone().sub(a))); }
    assert.ok(volume > 0, `${id} ${m.name} faces outwards`);
    assert.ok(sum.length() < 1, `${id} ${m.name} is closed: ${sum.length()}`);
  }
});

test('the electric side lies inside the FIA volume; only the shaft reaches back into the engine', () => {
  pose(25);
  for (const id of electric) for (const m of meshes(id)) for (const p of cloud(m)) {
    if (id === 'mguShaft' && p.z < 200) { assert.ok(p.z > 100 && Math.hypot(p.x, p.y) < 35); continue; }
    assert.ok(inErsVolume([p.x, p.y, p.z]), `${id} ${m.name} at ${p.toArray().map(Math.round)}`);
  }
});

test('drawn gears and rotor turn as calculated', () => {
  for (const deg of [0, 37, 211]) {
    pose(deg);
    const turn = (m) => { const e = new THREE.Euler().setFromRotationMatrix(m.matrixWorld); return e.z; };
    const same = (x, y) => Math.abs(Math.sin((x - y) / 2)) < 1e-6;
    const rad = (d) => (d * Math.PI) / 180;
    assert.ok(same(turn(all('mguGear:sun')[0]), rad(-MOTOR_RATIO * deg)));
    for (const p of PLANETARY.planets) {
      const [m] = all(`mguGear:${p.id}`), at = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld), line = Math.atan2(p.y, p.x) - rad(deg);
      assert.ok(Math.hypot(at.x - PLANETARY.reach * Math.cos(line), at.y - PLANETARY.reach * Math.sin(line)) < 1e-6);
      assert.ok(same(turn(m), rad(p.phase - p.turn * deg)), `${p.id} at ${deg}`);
      const far = cloud(m).reduce((r, q) => Math.max(r, Math.hypot(q.x, q.y)), 0);
      assert.ok(far < ((MGUK.ring + 2.4) * MGUK.module) / 2, `${p.id} inside the ring: ${far}`);
    }
  }
});

test('rotor and stator keep their air gap', () => {
  pose(10);
  const rotor = cloud(all('rotorSleeve')[0]).reduce((r, p) => Math.max(r, Math.hypot(p.x, p.y)), 0);
  const stator = cloud(all('statorCore')[0]).reduce((r, p) => Math.min(r, Math.hypot(p.x, p.y)), 99);
  assert.ok(Math.abs(stator - rotor - MGUK.airGap) < 0.05, `${stator - rotor}`);
});

test('216 cells, and at least 70 % of the case is orange outside', () => {
  assert.equal(all('cells')[0].geometry.attributes.position.count / 36, CELL_COUNT);
  pose(0);
  const orange = [...all('lid'), ...all('caseFloor')], shell = [...orange, ...all('tub')], ray = new THREE.Raycaster();
  const share = { orange: 0, other: 0 };
  for (const m of shell) {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m.matrixWorld));
      const n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length() / 2;
      if (area < 20) continue; // bolts and edges do not count for either side
      ray.set(a.clone().add(b).add(c).divideScalar(3).addScaledVector(n.normalize(), 0.05), n);
      if (ray.intersectObjects(shell, false).some((h) => h.distance > 6 || h.face.normal.dot(n) > 0)) continue; // looks at the inside
      share[orange.includes(m) ? 'orange' : 'other'] += area;
    }
  }
  const part = share.orange / (share.orange + share.other);
  console.log(`orange share of the case ${(part * 100).toFixed(0)} %`);
  assert.ok(part >= 0.7, `${part}`);
});
