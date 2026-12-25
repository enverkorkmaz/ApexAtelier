// The car around the engine: measured against the FIA reference volumes and limits of 2026 Section C issue 21.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as C from '../src/core/car.js';
import { partsFor } from '../src/core/parts.js';
import { CAR_PARTS } from '../src/core/carParts.js';
import { carSteps } from '../src/view/car/index.js';
import { STEPS } from '../src/view/loading.js';

const names = [];
const car = (() => { const g = carSteps(); let r = g.next(); while (!r.done) { names.push(r.value); r = g.next(); } return r.value; })();
const L = C.CAR_LIMITS, v = new THREE.Vector3();
const meshes = (ids = car.own) => ids.flatMap((id) => car.parts.get(id).flatMap(({ group }) => { const l = []; group.traverse((o) => { if (o.isMesh) l.push(o); }); return l.map((m) => ({ id, m })); }));
const stand = (o) => { car.pose(0, o); car.root.updateMatrixWorld(true); };
/** Every corner of a mesh in car coordinates. */
const points = function* (m) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); yield [C.CAR.XPU + 200 - v.z, v.x, v.y + 90]; } };

test('bodywork stays inside the space the rules leave for it', () => {
  // A piece may use any of the volumes named for it; 1.5 mm covers the coarse drawing of round edges.
  const ROOM = {
    nose: ['bodyFront'], survivalCell: ['bodyFront', 'rollHoop', 'engineCover'], rollHoop: ['rollHoop', 'engineCover', 'bodyFront'], airbox: ['engineCover', 'rollHoop'],
    sidepod: ['sidepod', 'engineCover'], fairing: ['floor', 'sidepod', 'engineCover'], engineCover: ['engineCover', 'rollHoop', 'tail'], floor: ['floor', 'floorBib', 'floorFoot'], board: ['floorBoard', 'floorFoot'],
    frontWing: ['frontWing'], frontFlaps: ['frontWing'], frontPylons: ['frontPylon', 'bodyFront', 'frontWing'], frontEndplates: ['frontEndplate', 'footplate', 'diveplane', 'frontWing'],
    rearWing: ['rearWing'], rearFlaps: ['rearWing'], rearEndplates: ['rearEndplate', 'rearPylon', 'rearWing', 'tail'], rearWingLights: ['rearEndplate'], mirrorBody: ['mirror'], crashStructure: ['tail'], rearLight: ['tail'], rearLightHousing: ['tail'], sidepodLip: ['sidepod', 'bodyFront'], exhaustTail: ['tailpipe'],
    coverGills: ['engineCover', 'rollHoop', 'tail'], floorVanes: ['floorLead'], bibStay: ['bibStay'], frontWingDrive: ['frontDrive'], frontStrake: ['frontStrake'], rearWingDrive: ['rearDrive'], rearWingRod: ['rearDrive'], rearWingBrace: ['rearBrace'],
  };
  const seen = new Set();
  for (const straight of [0, 1]) {
    stand({ straight });
    for (const { m } of meshes()) {
      if (!ROOM[m.name]) continue;
      if (straight && m.name === 'rearFlaps') continue; // C3.11.6 g: lying flat they may leave their volume
      seen.add(m.name);
      let worst = 0, at = null;
      for (const p of points(m)) {
        if (m.name === 'exhaustTail' && p[0] < C.CAR.XR - 55) continue; // still under the engine cover
        const d = Math.min(...ROOM[m.name].map((n) => C.beyond(n, p)));
        if (d > worst) { worst = d; at = p.map(Math.round); }
      }
      assert.ok(worst < 1.5, `${m.name} sticks out ${worst.toFixed(1)} mm at ${at}`);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(ROOM).sort());
});

test('the survival cell and nose are at least as big as the rules ask', () => {
  stand();
  assert.ok(meshes(['survivalCell']).some(({ m }) => m.name === 'survivalCell'));
  for (const { m } of meshes(['survivalCell']).filter(({ m }) => m.name === 'survivalCell')) for (const x of [-100, 100, 300, 500, 700]) {
    let half = 0, low = 1e9, top = -1e9;
    for (const [X, Y, Z] of points(m)) if (Math.abs(X - x) < 14) { half = Math.max(half, Y); low = Math.min(low, Z); top = Math.max(top, Z); }
    const need = C.cellMin(x);
    assert.ok(half >= need.half, `half width at ${x}: ${half} of ${need.half}`);
    assert.ok(top - low >= need.height - 12, `height at ${x}: ${top - low} of ${need.height}`);
  }
});

test('gearbox and wheels keep to the limits', () => {
  assert.equal(C.GEAR_PAIRS.length, L.gears);
  assert.ok(C.GEARBOX.wide >= L.gearWide && C.packLength() >= L.gearPack);
  assert.ok(C.GEARBOX.shafts >= L.shafts[0] && C.GEARBOX.shafts <= L.shafts[1]);
  assert.ok(C.finalTip() >= L.finalTip);
  assert.ok(C.CAR.XDIF - C.GEARBOX.first >= 390 && C.CAR.XDIF - C.GEARBOX.first <= 450);
  assert.ok(C.CAR.XR - C.CAR.XF <= L.wheelbase);
  for (let g = 2; g <= 8; g++) assert.ok(C.totalRatio(g) < C.totalRatio(g - 1));
  assert.ok(C.roadSpeed(11500, 8) > 330 && C.roadSpeed(11500, 8) < 370);
  for (const a of ['front', 'rear']) assert.ok(Math.abs(C.HUBS[a][2] - (C.TYRES[a].dia / 2 + C.CAR.ground)) < 8, `${a} tyre stands on the road`);
  stand();
  const box = new THREE.Box3();
  for (const { m } of meshes(['tyres'])) box.expandByObject(m);
  assert.ok(box.max.x <= 950 && box.max.x > 930, `half width over the tyres ${box.max.x}`);
});

test('road speed, shafts and wheels turn together in every gear', () => {
  const spin = () => { let q = 0; for (const { m } of meshes(['tyres'])) if (m.name === 'tyre') { const p = m.parent.parent; q = p.rotation.x; } return q; };
  for (let gear = 1; gear <= 8; gear++) {
    car.pose(0, { total: 0, gear }); const a = spin();
    car.pose(0, { total: 720, gear }); const b = spin();
    assert.ok(Math.abs((b - a) - (4 * Math.PI) / C.totalRatio(gear)) < 1e-6 && b > a, `gear ${gear}`);
  }
});

test('suspension arms keep their length while the wheel moves', () => {
  for (const axle of ['front', 'rear']) {
    const { upper, lower } = C.LINKS[axle], bar = Math.hypot(upper.out[1] - lower.out[1], upper.out[2] - lower.out[2]);
    for (const t of [-C.TRAVEL, 0, C.TRAVEL]) {
      const q = C.lift(axle, t);
      assert.ok(Math.abs(Math.hypot(q.top[0] - q.low[0], q.top[1] - q.low[1]) - bar) < 1e-3);
      assert.ok(Math.abs(q.lean) < 1.5 && (t === 0 || Math.sign(q.lean) === -Math.sign(t)), `${axle} ${t} ${q.lean}`); // the top leans in as the wheel rises
    }
  }
});

test('every drawn solid is closed, faces outwards and has unit normals', () => {
  stand();
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), done = new Set();
  for (const { id, m } of meshes()) {
    if (done.has(m.geometry) || m.name === 'discHoles') continue; // the holes are dark dots on the disc
    done.add(m.geometry);
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, sum = new THREE.Vector3(); let volume = 0;
    for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 2e-3, `${id} ${m.name} normal`);
    for (let i = 0; i < p.count; i += 3) { [a, b, c].forEach((q, k) => q.fromBufferAttribute(p, i + k)); volume += a.dot(b.clone().cross(c)) / 6; sum.add(b.clone().sub(a).cross(c.clone().sub(a))); }
    assert.ok(volume > 0, `${id} ${m.name} faces outwards`);
    assert.ok(sum.length() < 2, `${id} ${m.name} is closed: ${sum.length().toFixed(2)}`);
  }
});

test('every part has a card in both languages and every step a line on the loading screen', () => {
  assert.deepEqual([...car.parts.keys()].sort(), partsFor('car').map((p) => p.id).sort());
  assert.deepEqual(car.own.slice().sort(), CAR_PARTS.map((p) => p.id).sort());
  for (const p of CAR_PARTS) {
    assert.ok(p.name.length === 2 && p.text.length === 2 && p.text.every((t) => t.length > 40));
    for (const f of p.facts) { assert.ok(['fia', 'calc', 'rep'].includes(f[3]), p.id); assert.ok(!f[4] || f[3] === 'rep', `${p.id}: a limit belongs to a chosen value`); }
  }
  for (const n of names) assert.ok(STEPS[n], n);
});

test('the differential lets the outer wheel run ahead by the same share as the inner one stays behind', () => {
  const spin = (o) => { car.pose(0, { ...o, total: 0 }); const q = () => meshes(['differential']).filter(({ m }) => m.name === 'sideGear').map(({ m }) => m.parent.rotation.x), a = q(), cage = () => meshes(['differential']).find(({ m }) => m.name === 'differentialCross').m.parent.rotation.x, c = cage(); car.pose(0, { ...o, total: 720 }); return { sides: q().map((v, i) => v - a[i]), cage: cage() - c }; };
  const straight = spin({ steer: 0 }), corner = spin({ steer: 18 });
  for (const v of straight.sides) assert.ok(Math.abs(v - straight.cage) < 1e-9);
  assert.ok(Math.abs((corner.sides[0] + corner.sides[1]) / 2 - corner.cage) < 1e-9);
  assert.ok(Math.abs(Math.abs(corner.sides[0] - corner.sides[1]) / 2 / corner.cage - C.cornerSplit(18)) < 1e-6);
});

test('brake pipes stay on their arms and hoses reach from arm to caliper in every position', () => {
  const box = new THREE.Box3(), at = new THREE.Vector3();
  for (const o of [{}, { travel: 30 }, { travel: -30, steer: 18 }, { travel: 30, steer: -18 }]) {
    stand(o);
    const of = (n) => meshes(['brakeLines']).filter(({ m }) => m.name === n).map(({ m }) => m);
    const inlets = of('caliperInlet'), hoses = of('brakeHose'), pipes = of('brakePipe');
    assert.equal(hoses.length, 4); assert.equal(inlets.length, 4); assert.equal(pipes.length, 4);
    for (const h of hoses) {
      const near = (list) => Math.min(...list.map((m) => { box.setFromObject(m); return box.distanceToPoint(at); }));
      h.parent.getWorldPosition(at); assert.ok(near(pipes) < 12, `hose leaves its pipe by ${near(pipes).toFixed(1)}`);
      h.geometry.computeBoundingBox(); at.set(h.geometry.boundingBox.max.x, 0, 0).applyMatrix4(h.matrixWorld); assert.ok(near(inlets) < 3, `hose misses the caliper by ${near(inlets).toFixed(1)}`);
      assert.ok(h.parent.scale.x > 0.6 && h.parent.scale.x < 1.5, `hose stretched ${h.parent.scale.x.toFixed(2)}`);
    }
  }
});

test('caliper pistons sit in the caliper, and the rear damper clears the tailpipe', () => {
  stand();
  const box = new THREE.Box3();
  for (const { m } of meshes(['brakes'])) if (m.name === 'caliper') { m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox); assert.ok(box.min.z > 0 || box.max.z < 0, 'all of it on one side of the axle'); }
  const tail = meshes(['exhaustTail']).find(({ m }) => m.name === 'exhaustTail').m;
  let low = Infinity;
  for (const [X, , Z] of points(tail)) if (X > 3070 && X < 3140) low = Math.min(low, Z);
  for (const { m } of meshes(['rearSuspension'])) if (m.name === 'damperSpring') assert.ok(new THREE.Box3().setFromObject(m).max.y + 90 < low - 4 || new THREE.Box3().setFromObject(m).max.z > 0);
});
