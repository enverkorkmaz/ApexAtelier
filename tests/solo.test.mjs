import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { pieces } from '../src/view/solo.js';

const group = (...list) => { const g = new THREE.Group(); for (const [name, x, size = 1] of list) { const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size)); m.name = name; m.position.x = x; g.add(m); } g.updateMatrixWorld(true); return g; };

test('a part is split into the pieces a person would count', () => {
  assert.equal(pieces([0, 5, 10, 15].map((x) => group(['tyre', x]))).length, 4);
  // Disc and caliper of two wheels: each pair belongs together.
  assert.deepEqual(pieces([group(['disc', 0]), group(['caliper', 0.6]), group(['disc', 9]), group(['caliper', 9.6])]).map((p) => p.length), [2, 2]);
  // A chain of different gears, and a shaft inside its sleeve, stay whole.
  assert.equal(pieces([group(['big', 0]), group(['small', 0.9]), group(['pump', 7])]).length, 1);
  assert.equal(pieces([group(['shaft', 0]), group(['shaft', 0.1, 3])]).length, 1);
});
