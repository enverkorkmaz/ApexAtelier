// Measures the triangles that are actually drawn, not the formulas behind them.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildEngine } from '../src/view/engine.js';
import { partsFor } from '../src/core/parts.js';
import { SPEC } from '../src/core/spec.js';
import { TRAIN } from '../src/core/cam.js';

const engine = buildEngine();
const all = (name) => { const r = []; engine.root.traverse((o) => o.name === name && r.push(o)); return r; };
const pose = (deg) => { engine.pose(deg); engine.root.updateMatrixWorld(true); };
const vertices = (mesh) => {
  const p = mesh.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i));
};

test('every part has a card and every card has a part', () => {
  assert.deepEqual([...engine.parts.keys()].sort(), partsFor('cylinder').map((p) => p.id).sort());
});

test('drawn valves never touch the drawn piston crown', () => {
  const [crown] = all('crown'), pts = vertices(crown), w = new THREE.Vector3();
  let least = Infinity;
  for (let deg = 300; deg <= 430; deg += 2) {
    pose(deg);
    for (const kind of ['intake', 'exhaust']) for (const valve of all(`${kind}Valve`)) {
      const c = valve.localToWorld(new THREE.Vector3());
      const n = new THREE.Vector3(0, 1, 0).transformDirection(valve.matrixWorld);
      for (const p of pts) {
        w.copy(p).applyMatrix4(crown.matrixWorld);
        const y = c.y - (n.x * (w.x - c.x)) / n.y;
        if (Math.hypot(w.x - c.x, y - c.y, w.z - c.z) <= SPEC[kind].headDia / 2) least = Math.min(least, y - w.y);
      }
    }
  }
  assert.ok(least > 0.5, `smallest gap ${least}`);
  console.log(`smallest drawn valve gap ${least.toFixed(2)} mm`);
});

test('drawn lobes stay in contact with the drawn finger pads', () => {
  const pad = new THREE.Vector3(TRAIN.camPad.centre[0] - TRAIN.pivot[0], TRAIN.camPad.centre[1] - TRAIN.pivot[1], 0);
  const lobes = all('lobe'), fingers = all('finger');
  assert.equal(lobes.length, 4); assert.equal(fingers.length, 4);
  const local = lobes.map(vertices), w = new THREE.Vector3();
  for (let deg = 0; deg < 720; deg += 7) {
    pose(deg);
    for (const f of fingers) {
      const c = f.localToWorld(pad.clone());
      let near = Infinity;
      lobes.forEach((lobe, i) => {
        for (const p of local[i]) {
          w.copy(p).applyMatrix4(lobe.matrixWorld);
          if (Math.abs(w.z - c.z) < 8) near = Math.min(near, Math.hypot(w.x - c.x, w.y - c.y));
        }
      });
      const gap = near - TRAIN.camPad.radius;
      assert.ok(gap > -0.05 && gap < 0.25, `deg ${deg}: ${gap}`);
    }
  }
});

test('the rod stays inside the bore and clear of the liner', () => {
  const rod = engine.parts.get('rod')[0].group, pts = [];
  for (const m of rod.children) pts.push(...vertices(m));
  const w = new THREE.Vector3();
  for (let deg = 0; deg < 360; deg += 5) {
    pose(deg);
    for (const p of pts) {
      w.copy(p).applyMatrix4(rod.matrixWorld);
      if (w.y > 78) assert.ok(Math.hypot(w.x, w.z) < SPEC.bore / 2 - 1, `deg ${deg}`);
    }
  }
});

test('taking the engine apart moves each part by its own offset, mirrored frames included', () => {
  const at = () => { const m = new Map(); for (const [id, l] of engine.parts) m.set(id, l.map((p) => p.group.getWorldPosition(new THREE.Vector3()))); return m; };
  engine.setExplode(0); pose(47); const a = at();
  engine.setExplode(1); pose(47); const b = at();
  engine.setExplode(0);
  for (const [id, list] of engine.parts)
    list.forEach((p, i) => assert.ok(b.get(id)[i].clone().sub(a.get(id)[i]).distanceTo(p.explode) < 1e-3, id));
});
