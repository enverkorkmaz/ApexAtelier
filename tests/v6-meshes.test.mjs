// Measures the drawn V6: contact, clearances and the FIA turbo dimensions on real triangles.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildV6, hood } from '../src/view/v6.js';
import { partsFor } from '../src/core/parts.js';
import { SPEC } from '../src/core/spec.js';
import { TRAIN } from '../src/core/cam.js';
import { PUMP_GEARS, PUMP_MODULE, PUMP_AXIS, GEROTOR, FUEL_PUMP } from '../src/core/pumps.js';
import { TURBO, GEARS, GEAR_MODULE, crankPin, CYLINDERS, V6 } from '../src/core/v6.js';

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

/** Points at most `step` mm apart all over a mesh's triangles, so long flat faces count too. */
const skin = (mesh, step) => {
  const p = mesh.geometry.attributes.position, out = [], [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < p.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrixWorld));
    const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / step);
    for (let j = 0; j <= n; j++) for (let k = 0; k <= n - j; k++)
      out.push(new THREE.Vector3().addScaledVector(a, j / n).addScaledVector(b, k / n).addScaledVector(c, (n - j - k) / n));
  }
  return out;
};
const bankFrame = (p) => { const s = Math.sign(p.x); return [(s * p.x - p.y) * Math.SQRT1_2, (s * p.x + p.y) * Math.SQRT1_2, p.z + s * V6.rodOffset]; };
/** Signed distance to a closed outline, positive inside. */
const inside = (loop, x, y) => {
  let near = Infinity, odd = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[j], [bx, by] = loop[i], dx = bx - ax, dy = by - ay;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    near = Math.min(near, Math.hypot(x - ax - t * dx, y - ay - t * dy));
    if (ay > y !== by > y && x < ax + ((y - ay) * dx) / dy) odd = !odd;
  }
  return odd ? near : -near;
};

test('moving parts stay inside the slim cam covers, and the side frame stays outside them', () => {
  const inner = hood(-2.3), outer = hood(1.6);
  let gap = Infinity;
  for (let deg = 0; deg < 720; deg += 15) {
    pose(deg);
    for (const m of [...all('lobes'), ...all('finger'), ...meshes('sparkPlug'), ...meshes('airSprings')]) for (const p of cloud(m, 3)) {
      const [x, y, z] = bankFrame(p);
      if (y > 240 && Math.abs(z) < 149) gap = Math.min(gap, inside(inner, x, y));
    }
  }
  assert.ok(gap > 0.5, `moving parts to cover ${gap}`);
  console.log(`smallest gap under the cam covers ${gap.toFixed(2)} mm`);
  const [frame] = all('sideFrames');
  for (const p of skin(frame, 5)) {
    const [x, y, z] = bankFrame(p);
    if (y > 237 && Math.abs(z) < 151) assert.ok(inside(outer, x, y) < 0.05, `side frame inside the cover at ${[x, y, z]}`);
  }
});

test('the new outside parts keep clear of their neighbours, flat faces included', () => {
  pose(0);
  // Surfaces that touch or cross share a cell of this size.
  const cell = 1.6, bad = [], [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), tri = new THREE.Box3();
  const box = (id) => meshes(id).reduce((r, m) => r.union(new THREE.Box3().setFromObject(m)), new THREE.Box3());
  const cells = (id, zone, only) => {
    const out = new Set(), at = (v) => Math.floor(v / cell) + 1000;
    for (const m of meshes(id)) {
      if (only && !only.test(m.name)) continue;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k).applyMatrix4(m.matrixWorld));
        if (!tri.setFromPoints([a, b, c]).intersectsBox(zone)) continue;
        const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / cell);
        for (let j = 0; j <= n; j++) for (let k = 0; k <= n - j; k++) {
          const [q, r] = [j / n, k / n], w = 1 - q - r;
          out.add((at(a.x * q + b.x * r + c.x * w) * 4096 + at(a.y * q + b.y * r + c.y * w)) * 4096 + at(a.z * q + b.z * r + c.z * w));
        }
      }
    }
    return out;
  };
  for (const [one, two, only] of [['sideFrames', 'coilCovers'], ['sideFrames', 'gearTrain'], ['sideFrames', 'camshafts'], ['sideFrames', 'plenum'], ['sideFrames', 'intakeRunners'], ['sideFrames', 'exhaustHeaders'],
    ['sideFrames', 'compressorInlet'], ['exhaustHeaders', 'block'], ['exhaustHeaders', 'crankcase'], ['camCovers', 'exhaustHeaders', /headers|foil|secondary/], ['exhaustHeaders', 'compressorHousing'], ['exhaustHeaders', 'bearingHousing'],
    ['intakeRunners', 'injector'], ['intakeRunners', 'fuelSystem'], ['intakeRunners', 'camCovers'], ['frontCover', 'gearTrain'], ['frontCover', 'crankshaft'], ['frontCover', 'mounts'], ['frontCover', 'plenum'],
    ['mounts', 'waterPumps'], ['mounts', 'oilPumps'], ['mounts', 'exhaustHeaders'], ['mounts', 'block'], ['waterPumps', 'exhaustHeaders'], ['oilPumps', 'exhaustHeaders'], ['oilPumps', 'turbineHousing'], ['oilPumps', 'compressorHousing'],
    ['plenum', 'compressorInlet'], ['plenum', 'compressorHousing'], ['plenum', 'camCovers'], ['plenum', 'head'], ['plenum', 'exhaustHeaders'], ['plenum', 'wiring', /Cable|[lL]oom|trunk/], ['wiring', 'intakeRunners'], ['wiring', 'camCovers'], ['wiring', 'fuelSystem'],
    ['compressorInlet', 'head'], ['compressorInlet', 'intakeRunners'], ['compressorHousing', 'head'], ['compressorHousing', 'sideFrames'], ['wastegates', 'mounts'], ['wastegates', 'compressorHousing'],
    ['frontCover', 'waterPumps'], ['frontCover', 'oilPumps'], ['frontCover', 'valveAir'], ['sideFrames', 'valveAir'], ['sideFrames', 'wiring'], ['sideFrames', 'fuelSystem'], ['sideFrames', 'throttles'], ['sideFrames', 'waterPumps'],
    ['exhaustHeaders', 'valveAir'], ['wiring', 'valveAir'], ['wiring', 'waterPumps'], ['wiring', 'oilPumps'], ['wiring', 'mounts'], ['coilCovers', 'wiring', /Cable|Loom|trunk/], ['wiring', 'compressorHousing'], ['wiring', 'turbineHousing'], ['wiring', 'gearTrain'],
    ['throttles', 'compressorHousing'], ['throttles', 'compressorInlet'], ['throttles', 'camCovers'], ['throttles', 'head'], ['fuelSystem', 'plenum'], ['fuelSystem', 'coilCovers'], ['fuelSystem', 'intakeRunners'], ['fuelSystem', 'head'],
    ['bearingHousing', 'exhaustHeaders'], ['bearingHousing', 'mounts'], ['waterPumps', 'oilPumps', /oilOut|oilHoses|oilFilter/], ['pumpDrive', 'liner'], ['pumpDrive', 'block'], ['pumpDrive', 'mounts'], ['pumpDrive', 'gearTrain']]) {
    const zone = box(one).intersect(box(two));
    if (zone.isEmpty()) continue;
    const first = cells(one, zone);
    let shared = 0;
    for (const k of cells(two, zone, only)) if (first.has(k)) shared++;
    if (shared) bad.push(`${one} / ${two}: ${shared}`);
  }
  assert.deepEqual(bad, []);
});

test('the drawn studs stand where FIA C5.4 puts them, and the frame reaches their faces', () => {
  engine.setExplode(0); pose(0);
  // The rule's own numbers: [XPU, Y, Z], XPU back from the chassis face, crank at Z = 90.
  const rule = [[0, 270, 25], [0, 360, 270], [0, 190, 440], [480, 125, 25], [480, 265, 360]];
  const studs = cloud(all('studs')[0]), metal = [...cloud(all('brackets')[0]), ...all('sideFrames').flatMap((m) => cloud(m))];
  const zs = metal.map((p) => p.z), front = zs.reduce((a, b) => Math.max(a, b)), rear = zs.reduce((a, b) => Math.min(a, b));
  assert.ok(Math.abs(front - rear - 480) < 0.2, `between the faces ${front - rear}`);
  for (const [x, y, z] of rule) for (const side of [-1, 1]) {
    const at = (p) => Math.hypot(p.x - side * y, p.y - (z - 90)), face = front - x;
    const stud = studs.filter((p) => at(p) < 6.2);
    assert.ok(stud.some((p) => p.z > face + 5) && stud.some((p) => p.z < face - 5), `stud at ${[x, side * y, z]}`);
    assert.ok(Math.abs(Math.max(...stud.map(at)) - 6) < 0.05, 'M12');
    assert.ok(metal.some((p) => Math.abs(p.z - face) < 0.2 && at(p) < 25), `mount face at ${[x, side * y, z]}`);
  }
});

test('drawn pumps: gears in place, rotors turn inside their rings and casings, nothing else gets in their way', () => {
  for (const deg of [0, 41, 133, 290]) {
    pose(deg);
    for (const g of PUMP_GEARS) {
      let r = 0;
      for (const p of cloud(all(`pumpGear:${g.id}`)[0])) r = Math.max(r, Math.hypot(p.x - g.x, p.y - g.y));
      assert.ok(Math.abs(r - (g.teeth / 2 + 0.95) * PUMP_MODULE) < 0.2, `${g.id} ${r}`);
    }
    // The gears run between the front crank web and the main bearing, inside the crankcase floor.
    const wheels = PUMP_GEARS.flatMap((g) => cloud(all(`pumpGear:${g.id}`)[0]));
    const low = wheels.filter((p) => Math.abs(p.x) < 80).reduce((m, p) => Math.min(m, p.y), 0);
    assert.ok(low > -69.2, `idler to the floor ${low}`);
    for (const id of ['piston', 'rod']) for (const m of meshes(id)) for (const p of cloud(m)) if (p.z > 132 && p.z < 142)
      for (const g of PUMP_GEARS) assert.ok(Math.hypot(p.x - g.x, p.y - g.y) > (g.teeth / 2 + 1) * PUMP_MODULE + 1, `${id} in ${g.id} at ${deg}`);
    for (const k of [-1, 1]) {
      const centre = new THREE.Vector3().setFromMatrixPosition(all(`rings:${k}`)[0].matrixWorld);
      assert.ok(Math.abs(Math.hypot(centre.x - k * PUMP_AXIS[0], centre.y - PUMP_AXIS[1]) - GEROTOR.eccentricity) < 1e-6);
      // Rotor points must stay out of the ring's teeth: compare each with the teeth as they stand now.
      const teeth = Array.from({ length: GEROTOR.outer }, (_, i) => { const a = (i / GEROTOR.outer) * 2 * Math.PI + (k > 0 ? 342 : 378) * (Math.PI / 180); return new THREE.Vector3(GEROTOR.pitch * Math.cos(a), GEROTOR.pitch * Math.sin(a), 0).applyMatrix4(all(`rings:${k}`)[0].matrixWorld); });
      let near = Infinity;
      for (const p of cloud(all(`rotors:${k}`)[0])) for (const t of teeth) near = Math.min(near, Math.hypot(p.x - t.x, p.y - t.y) - GEROTOR.tooth);
      assert.ok(near > -0.05 && near < 0.2, `rotor to ring, side ${k} at ${deg}: ${near}`);
    }
    const [wheel] = all('impeller'), casing = all('waterPumps');
    // Inside the spiral the casing stays clear of the wheel's edge.
    const tip = cloud(wheel).reduce((m, p) => Math.max(m, Math.hypot(Math.abs(p.x) - PUMP_AXIS[0], p.y - PUMP_AXIS[1])), 0);
    const wall = casing.flatMap((m) => cloud(m)).filter((p) => p.z > 90.5 && p.z < 102.5).reduce((m, p) => Math.min(m, Math.hypot(Math.abs(p.x) - PUMP_AXIS[0], p.y - PUMP_AXIS[1])), 99);
    assert.ok(wall - tip > 0.5 || wall === 99, `impeller to casing ${wall - tip}`);
  }
});

test('the drawn fuel pump roller follows its cam', () => {
  const [lobe] = all('fuelLobe'), [roller] = all('fuelRoller');
  let lo = Infinity, hi = -Infinity;
  for (let deg = 0; deg < 720; deg += 15) {
    pose(deg);
    const c = roller.localToWorld(new THREE.Vector3());
    const near = cloud(lobe).reduce((m, p) => Math.min(m, Math.hypot(p.x - c.x, p.y - c.y)), Infinity);
    assert.ok(Math.abs(near - FUEL_PUMP.roller) < 0.08, `at ${deg}: ${near}`);
    lo = Math.min(lo, c.y); hi = Math.max(hi, c.y);
  }
  assert.ok(Math.abs(hi - lo - FUEL_PUMP.lift) < 0.1, `stroke ${hi - lo}`);
});

test('every V6 part follows its own offset when taken apart', () => {
  const at = () => new Map([...engine.parts].map(([id, l]) => [id, l.map((p) => p.group.getWorldPosition(new THREE.Vector3()))]));
  engine.setExplode(0); pose(47); const a = at();
  engine.setExplode(1); pose(47); const b = at();
  engine.setExplode(0);
  for (const [id, list] of engine.parts)
    list.forEach((p, i) => assert.ok(b.get(id)[i].clone().sub(a.get(id)[i]).distanceTo(p.explode) < 1e-3, id));
});
