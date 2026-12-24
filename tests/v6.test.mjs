// Independent acceptance tests for the whole-engine layout. Expectations come from
// src/core/CONTRACT.md and mechanics, not from the implementation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  V6, CYLINDERS, FIRING_ORDER, GEARS, GEAR_MODULE, TURBO,
  bankTilt, cycleAngle, crankPin, toEngine, turboRpm,
} from '../src/core/v6.js';
import { SPEC } from '../src/core/spec.js';
import { pinHeight } from '../src/core/kinematics.js';

const DEG = Math.PI / 180;
const ROD_WIDTH = 18;
const PIN_USABLE = 38;
const THROW_R = SPEC.stroke / 2;
const BANKS = ['right', 'left'];

const mod = (a, n) => ((a % n) + n) % n;
/** Signed distance from a to the nearest b, on a circle of circumference n. */
const circ = (a, b, n) => mod(a - b + n / 2, n) - n / 2;
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: got ${actual}, expected ${expected} ±${tol}`);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cyl = (id) => CYLINDERS.find((c) => c.id === id);
const byFiring = () => [...CYLINDERS].sort((a, b) => mod(a.firesAt, 720) - mod(b.firesAt, 720));

/** Columns of the bank->engine matrix: images of the bank unit vectors. */
const basis = (bank) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((e) => toEngine(bank, e));
/** Inverse of toEngine: the matrix is orthonormal, so its inverse is the transpose. */
const toBank = (bank, p) => basis(bank).map((column) => dot(column, p));

const CRANK_ANGLES = [];
for (let d = 0; d <= 720; d += 1) CRANK_ANGLES.push(d);
CRANK_ANGLES.push(-1234.5, -0.25, 33.3, 719.999, 2000.75);

test('six cylinders, three per bank, one per bank and row', () => {
  assert.equal(CYLINDERS.length, 6);
  assert.equal(SPEC.cylinders, 6);
  assert.deepEqual(CYLINDERS.map((c) => c.id).sort(), [1, 2, 3, 4, 5, 6]);
  for (const c of CYLINDERS) {
    assert.equal(c.bank, c.id <= 3 ? 'right' : 'left', `bank of cylinder ${c.id}`);
  }
  for (const bank of BANKS) {
    assert.deepEqual(CYLINDERS.filter((c) => c.bank === bank).map((c) => c.row).sort(), [0, 1, 2]);
  }
});

test('bore spacing is 101 ±2 mm in each bank, row 0 at the front', () => {
  for (const bank of BANKS) {
    const rows = CYLINDERS.filter((c) => c.bank === bank).sort((a, b) => a.row - b.row);
    for (let i = 1; i < rows.length; i += 1) {
      const spacing = rows[i - 1].z - rows[i].z; // +Z is forward, so z falls with row
      near(spacing, 101, 2, `${bank} rows ${i - 1}-${i}`);
    }
  }
  near(V6.boreSpacing, 101, 2, 'V6.boreSpacing');
});

test('banks are 90 degrees apart, leaning 45 each side', () => {
  assert.equal(V6.bankAngle, 90);
  assert.equal(bankTilt('right'), 45);
  assert.equal(bankTilt('left'), -45);
  const [, right] = basis('right');
  const [, left] = basis('left');
  near(Math.acos(dot(right, left)) / DEG, 90, 1e-9, 'angle between bank axes');
});

test('three crank pins, clockwise, at crank radius, under their rows', () => {
  assert.equal(V6.throws.length, 3);
  assert.equal(new Set(V6.throws.map((t) => mod(t, 360))).size, 3);
  for (let row = 0; row < 3; row += 1) {
    for (const d of CRANK_ANGLES) {
      const [x, y, z] = crankPin(row, d);
      const a = (V6.throws[row] + d) * DEG;
      near(x, THROW_R * Math.sin(a), 1e-9, `row ${row} pin x at ${d}`);
      near(y, THROW_R * Math.cos(a), 1e-9, `row ${row} pin y at ${d}`);
      near(z, crankPin(row, 0)[2], 1e-9, `row ${row} pin z at ${d}`);
    }
  }
  near(crankPin(1, 0)[2], 0, 1e-9, 'origin lies under the middle row');
  near(crankPin(0, 0)[2], V6.boreSpacing, 1e-9, 'front pin z');
  near(crankPin(2, 0)[2], -V6.boreSpacing, 1e-9, 'rear pin z');
});

test('the two rods sharing a pin do not overlap and fit on it', () => {
  for (let row = 0; row < 3; row += 1) {
    const pair = CYLINDERS.filter((c) => c.row === row);
    assert.equal(pair.length, 2);
    const pinZ = crankPin(row, 0)[2];
    const offsets = pair.map((c) => c.z - pinZ);
    assert.ok(offsets[0] * offsets[1] < 0, `row ${row}: rods on opposite sides of pin centre`);
    for (const o of offsets) {
      near(Math.abs(o), V6.rodOffset, 1e-9, `row ${row} rod offset`);
      assert.ok(Math.abs(o) + ROD_WIDTH / 2 <= PIN_USABLE / 2 + 1e-9, `row ${row}: rod hangs off pin (${o})`);
    }
    assert.ok(Math.abs(offsets[0] - offsets[1]) >= ROD_WIDTH - 1e-9,
      `row ${row}: rods overlap, centres ${Math.abs(offsets[0] - offsets[1])} mm apart`);
  }
});

test('at firesAt the shared pin lies on that bank axis and cycleAngle is 0', () => {
  for (const c of CYLINDERS) {
    near(circ(cycleAngle(c.id, c.firesAt), 0, 720), 0, 1e-9, `cycleAngle of ${c.id}`);
    const pin = crankPin(c.row, c.firesAt);
    const axis = [Math.sin(bankTilt(c.bank) * DEG), Math.cos(bankTilt(c.bank) * DEG), 0];
    near(dot([pin[0], pin[1], 0], axis), THROW_R, 1e-9, `cylinder ${c.id}: pin along its axis`);
    const [bx, by] = toBank(c.bank, pin);
    near(bx, 0, 1e-9, `cylinder ${c.id}: bank x at TDC`);
    near(by, THROW_R, 1e-9, `cylinder ${c.id}: bank y at TDC`);
  }
});

test('cycleAngle advances one for one with the crank and wraps at 720', () => {
  for (const c of CYLINDERS) {
    for (const d of CRANK_ANGLES) {
      near(circ(cycleAngle(c.id, d), d - c.firesAt, 720), 0, 1e-9, `cylinder ${c.id} at ${d}`);
    }
  }
});

test('pin-to-piston distance equals rod length for all six over 720 degrees', () => {
  for (const c of CYLINDERS) {
    const side = c.bank === 'right' ? 1 : -1; // the left bank frame is a mirror image
    for (const d of CRANK_ANGLES) {
      const ca = cycleAngle(c.id, d);
      const [bx, by] = toBank(c.bank, crankPin(c.row, d));
      near(Math.hypot(bx, by - pinHeight(ca)), SPEC.rodLength, 1e-6, `cylinder ${c.id} at ${d}`);
      near(bx, side * THROW_R * Math.sin(ca * DEG), 1e-9, `cylinder ${c.id} bank x at ${d}`);
      near(by, THROW_R * Math.cos(ca * DEG), 1e-9, `cylinder ${c.id} bank y at ${d}`);
    }
  }
});

test('firing order covers all six, gaps alternate 90/150, banks alternate', () => {
  const order = byFiring();
  const gaps = order.map((c, i) => mod(order[(i + 1) % 6].firesAt - c.firesAt, 720));
  near(gaps.reduce((a, b) => a + b, 0), 720, 1e-9, 'gap sum');
  gaps.forEach((g, i) => {
    assert.ok(Math.abs(g - 90) < 1e-9 || Math.abs(g - 150) < 1e-9, `gap ${i} is ${g}`);
    near(g + gaps[(i + 1) % 6], 240, 1e-9, `gaps ${i}, ${i + 1} alternate`);
    assert.notEqual(order[i].bank, order[(i + 1) % 6].bank, `banks alternate after cylinder ${order[i].id}`);
  });
  assert.equal(FIRING_ORDER.length, 6);
  assert.equal(new Set(FIRING_ORDER).size, 6);
  const ids = order.map((c) => c.id);
  const start = ids.indexOf(FIRING_ORDER[0]);
  assert.deepEqual([...FIRING_ORDER], [...ids.slice(start), ...ids.slice(0, start)]);
  for (const id of FIRING_ORDER) assert.ok(cyl(id), `unknown cylinder ${id}`);
});

test('toEngine is an orthonormal map; banks mirror, exhaust outboard and low', () => {
  for (const bank of BANKS) {
    const columns = basis(bank);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) near(dot(columns[i], columns[j]), i === j ? 1 : 0, 1e-12, `${bank} ${i}.${j}`);
    }
    toEngine(bank, [0, 0, 0]).forEach((v) => near(v, 0, 1e-12, `${bank} origin`));
    const p = [13, -7, 29];
    const expected = [0, 1, 2].map((k) => p[0] * columns[0][k] + p[1] * columns[1][k] + p[2] * columns[2][k]);
    toEngine(bank, p).forEach((v, k) => near(v, expected[k], 1e-9, `${bank} linear, component ${k}`));
    columns[2].forEach((v, k) => near(v, k === 2 ? 1 : 0, 1e-12, `${bank} keeps Z`));
  }
  const s = Math.SQRT1_2;
  const want = {
    right: { x: [s, -s, 0], y: [s, s, 0] },
    left: { x: [-s, -s, 0], y: [-s, s, 0] },
  };
  for (const bank of BANKS) {
    const [x, y] = basis(bank);
    x.forEach((v, k) => near(v, want[bank].x[k], 1e-12, `${bank} +x`));
    y.forEach((v, k) => near(v, want[bank].y[k], 1e-12, `${bank} +y`));
    for (const up of [0, 100, 200]) {
      const exhaust = toEngine(bank, [20, up, 0]);
      const intake = toEngine(bank, [-20, up, 0]);
      assert.ok(Math.abs(exhaust[0]) > Math.abs(intake[0]) || up === 0, `${bank} exhaust outboard at y=${up}`);
      assert.ok(exhaust[1] < intake[1], `${bank} exhaust lower than intake at y=${up}`);
    }
  }
});

test('turbocharger respects the FIA C5.3 limits', () => {
  const within = (v, lo, hi, name) => assert.ok(v >= lo && v <= hi, `${name} = ${v}, limit ${lo}..${hi}`);
  assert.equal(TURBO.axis.length, 2);
  within(TURBO.axis[0], -25, 25, 'shaft offset from centre plane');
  assert.ok(Number.isFinite(TURBO.axis[1]) && Number.isFinite(TURBO.compressorRear));
  within(TURBO.compressorDia, 100, 110, 'compressorDia');
  within(TURBO.compressorLength, 30, 35, 'compressorLength');
  within(TURBO.turbineDia, 90, 100, 'turbineDia');
  within(TURBO.turbineLength, 35, 40, 'turbineLength');
  within(TURBO.gap, 0, 175, 'gap');
  within(TURBO.maxRpm, 1, 150000, 'maxRpm');
});

test('turboRpm never exceeds maxRpm', () => {
  let previous = 0;
  for (let rpm = 0; rpm <= 30000; rpm += 50) {
    const t = turboRpm(rpm);
    assert.ok(Number.isFinite(t) && t >= 0 && t <= TURBO.maxRpm, `turboRpm(${rpm}) = ${t}`);
    assert.ok(t >= previous, `turboRpm falls at ${rpm}`);
    previous = t;
  }
  assert.ok(turboRpm(1e9) <= TURBO.maxRpm);
});

// ---- gear train ----

const gear = (id) => GEARS.find((g) => g.id === id);
const pitchRadius = (g) => (g.teeth * GEAR_MODULE) / 2;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const meshing = (a, b) => a.meshes === b.id || b.meshes === a.id;
const CAM_IDS = ['right-intake', 'right-exhaust', 'left-intake', 'left-exhaust'];

test('gear data: unique ids, integer teeth, one module, train reaches the crank', () => {
  assert.ok(Number.isFinite(GEAR_MODULE) && GEAR_MODULE > 0);
  assert.equal(new Set(GEARS.map((g) => g.id)).size, GEARS.length);
  for (const g of GEARS) {
    assert.ok(Number.isInteger(g.teeth) && g.teeth >= 12, `${g.id} teeth ${g.teeth}`);
    assert.ok([g.x, g.y, g.turn, g.phase].every(Number.isFinite), `${g.id} numbers`);
    const seen = new Set();
    let at = g;
    while (at.id !== 'crank') {
      assert.ok(!seen.has(at.id), `${g.id}: loop in train`);
      seen.add(at.id);
      const parent = gear(at.meshes);
      assert.ok(parent, `${at.id} meshes unknown gear ${at.meshes}`);
      at = parent;
    }
  }
  const crank = gear('crank');
  assert.equal(crank.meshes, null);
  assert.equal(crank.turn, 1);
  near(crank.x, 0, 1e-9, 'crank gear x');
  near(crank.y, 0, 1e-9, 'crank gear y');
  for (const id of CAM_IDS) assert.ok(gear(id), `missing ${id}`);
});

test('meshing gears touch at pitch circles, turn opposite ways, with the right ratio', () => {
  for (const child of GEARS.filter((g) => g.meshes !== null)) {
    const parent = gear(child.meshes);
    near(distance(parent, child), pitchRadius(parent) + pitchRadius(child), 1e-6, `${parent.id}/${child.id} centres`);
    assert.ok(child.turn * parent.turn < 0, `${parent.id}/${child.id} must turn opposite ways`);
    near(child.turn * child.teeth, -parent.turn * parent.teeth, 1e-9, `${parent.id}/${child.id} ratio`);
  }
});

test('a tooth faces a gap on every line of centres at every crank angle', () => {
  // u = where the line of centres falls within a gear's tooth pitch (0 = tooth centre).
  // Equal arc lengths roll in opposite angular senses on the two gears, so a tooth of one
  // sits opposite a gap of the other exactly when uParent + uChild = 0.5 (mod 1).
  const u = (g, towards, crankDeg) => mod((towards - (g.phase - g.turn * crankDeg)) / (360 / g.teeth), 1);
  const angles = [...CRANK_ANGLES];
  for (let d = 0; d < 14400; d += 7.3) angles.push(d);
  for (const child of GEARS.filter((g) => g.meshes !== null)) {
    const parent = gear(child.meshes);
    const beta = Math.atan2(child.y - parent.y, child.x - parent.x) / DEG;
    let worst = 0;
    let at = 0;
    for (const d of angles) {
      const error = Math.abs(circ(u(parent, beta, d) + u(child, beta + 180, d), 0.5, 1));
      if (error > worst) { worst = error; at = d; }
    }
    assert.ok(worst <= 0.001, `${parent.id}/${child.id}: ${worst} of a tooth out at crank ${at}`);
  }
});

test('gears that do not mesh do not overlap', () => {
  for (let i = 0; i < GEARS.length; i += 1) {
    for (let j = i + 1; j < GEARS.length; j += 1) {
      const a = GEARS[i];
      const b = GEARS[j];
      if (meshing(a, b)) continue;
      const clear = distance(a, b) - (pitchRadius(a) + GEAR_MODULE) - (pitchRadius(b) + GEAR_MODULE);
      assert.ok(clear >= 0, `${a.id} overlaps ${b.id} by ${-clear} mm`);
    }
  }
});

test('cam gears run at half speed in the stated directions, on their own side', () => {
  for (const bank of BANKS) {
    const mirror = bank === 'right' ? 1 : -1;
    // Bank frame: exhaust counter-clockwise, intake clockwise. turn is + clockwise in the
    // engine frame, and mirroring the left bank reverses the sense of rotation.
    near(gear(`${bank}-exhaust`).turn, -0.5 * mirror, 1e-12, `${bank} exhaust turn`);
    near(gear(`${bank}-intake`).turn, 0.5 * mirror, 1e-12, `${bank} intake turn`);
    for (const [kind, sign] of [['exhaust', 1], ['intake', -1]]) {
      const g = gear(`${bank}-${kind}`);
      const [x, y] = toBank(bank, [g.x, g.y, 0]);
      assert.ok(x * sign > 0, `${g.id} on the wrong side of the bank axis (bank x ${x})`);
      assert.ok(y > SPEC.deckHeight, `${g.id} below the deck (bank y ${y})`);
    }
  }
  for (const kind of ['intake', 'exhaust']) {
    const r = toBank('right', [gear(`right-${kind}`).x, gear(`right-${kind}`).y, 0]);
    const l = toBank('left', [gear(`left-${kind}`).x, gear(`left-${kind}`).y, 0]);
    near(l[0], r[0], 1e-6, `${kind} camshaft x matches between banks`);
    near(l[1], r[1], 1e-6, `${kind} camshaft y matches between banks`);
  }
});

test('crank and cam gears are back where they started after 720 degrees', () => {
  for (const id of ['crank', ...CAM_IDS]) {
    const g = gear(id);
    for (const start of [0, 123.4]) {
      const before = g.phase - g.turn * start;
      const after = g.phase - g.turn * (start + 720);
      near(circ(after, before, 360), 0, 1e-9, `${id} after 720`);
    }
  }
});

test('frozen data cannot be mutated', () => {
  const seen = new Set();
  const visit = (value, path) => {
    if (value === null || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    assert.ok(Object.isFrozen(value), `${path} is not frozen`);
    for (const [key, child] of Object.entries(value)) visit(child, `${path}.${key}`);
  };
  Object.entries({ V6, CYLINDERS, FIRING_ORDER, GEARS, TURBO }).forEach(([n, v]) => visit(v, n));
  assert.throws(() => { V6.bankAngle = 60; }, TypeError);
  assert.throws(() => { V6.throws[0] = 1; }, TypeError);
  assert.throws(() => { CYLINDERS[0].firesAt = 1; }, TypeError);
  assert.throws(() => { CYLINDERS.push({}); }, TypeError);
  assert.throws(() => { FIRING_ORDER.reverse(); }, TypeError);
  assert.throws(() => { GEARS[0].teeth = 1; }, TypeError);
  assert.throws(() => { TURBO.axis[0] = 100; }, TypeError);
});
