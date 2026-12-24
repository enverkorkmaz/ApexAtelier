// Independent acceptance tests for the motion core. Expected values come from
// src/core/CONTRACT.md, the FIA 2026 limits and first-principles physics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPEC } from '../src/core/spec.js';
import * as K from '../src/core/kinematics.js';
import * as C from '../src/core/clearance.js';
import * as Cam from '../src/core/cam.js';

const KINDS = ['intake', 'exhaust'];
const RAD = Math.PI / 180;
const r = SPEC.stroke / 2;
const L = SPEC.rodLength;

// Slider-crank with no pin offset.
const height = (deg) => r * Math.cos(deg * RAD) + Math.sqrt(L * L - (r * Math.sin(deg * RAD)) ** 2);
const mod720 = (d) => ((d % 720) + 720) % 720;
const duration = (kind) => mod720(SPEC[kind].closes - SPEC[kind].opens);
const sinceOpen = (kind, deg) => mod720(deg - SPEC[kind].opens);
// Angles from -720 to 1440, deliberately not all on round degrees.
const ANGLES = Array.from({ length: 591 }, (_, i) => -720 + i * 3.661);

function near(actual, expected, tol, msg) {
  assert.ok(Number.isFinite(actual), `${msg}: not finite (${actual})`);
  assert.ok(Math.abs(actual - expected) <= tol, `${msg}: got ${actual}, expected ${expected} ±${tol}`);
}
const within = (v, lo, hi, msg) => assert.ok(v >= lo && v <= hi, `${msg}: ${v} outside [${lo}, ${hi}]`);

// ---------- FIA dimensions ----------

test('SPEC is frozen', () => {
  assert.ok(Object.isFrozen(SPEC));
});

test('FIA: bore, cylinders, capacity, compression ratio', () => {
  within(SPEC.bore, 79.9, 80.1, 'bore');
  assert.equal(SPEC.cylinders, 6);
  const cc = (Math.PI / 4) * SPEC.bore ** 2 * SPEC.stroke * 6 / 1000;
  within(cc, 1590 - 1e-6, 1600 + 1e-6, 'capacity recomputed from bore/stroke');
  near(SPEC.displacementCc, cc, 1e-6, 'displacementCc agrees with bore and stroke');
  within(SPEC.compressionRatio, 1.000001, 16, 'compression ratio');
});

test('FIA: rod length and deck height', () => {
  within(SPEC.rodLength, 119.5, 120.5, 'rodLength');
  assert.ok(SPEC.deckHeight >= 168, `deckHeight ${SPEC.deckHeight}`);
});

test('FIA: valve head diameters, sides, tilt in degrees', () => {
  within(SPEC.intake.headDia, 32.5, 34.5, 'intake head');
  within(SPEC.exhaust.headDia, 27, 29, 'exhaust head');
  assert.ok(SPEC.intake.x < 0, `intake x ${SPEC.intake.x} must be on -X`);
  assert.ok(SPEC.exhaust.x > 0, `exhaust x ${SPEC.exhaust.x} must be on +X`);
  for (const k of KINDS) {
    // A value in radians would be below 1.
    within(Math.abs(SPEC[k].tilt), 1, 45, `${k} tilt (degrees)`);
    assert.ok(SPEC[k].lift > 0, `${k} lift`);
  }
});

test('four closed valve heads fit in the bore and do not overlap (plan view)', () => {
  // A disc tilted about Z projects to an ellipse: semi-axis R cos(tilt) along X, R along Z.
  const heads = KINDS.flatMap((k) => [-1, 1].map((s) => {
    const v = SPEC[k];
    return {
      name: `${k} z${s > 0 ? '+' : '-'}`, x: v.x, z: s * Math.abs(v.z),
      a: (v.headDia / 2) * Math.cos(v.tilt * RAD), b: v.headDia / 2,
    };
  }));
  const rim = (h) => Array.from({ length: 1440 }, (_, i) => {
    const t = (i / 1440) * 2 * Math.PI;
    return [h.x + h.a * Math.cos(t), h.z + h.b * Math.sin(t)];
  });
  for (const h of heads) {
    const reach = Math.max(...rim(h).map(([x, z]) => Math.hypot(x, z)));
    assert.ok(reach <= SPEC.bore / 2, `${h.name} reaches radius ${reach}, bore radius ${SPEC.bore / 2}`);
  }
  for (const p of heads) {
    for (const q of heads) {
      if (p === q) continue;
      const inner = Math.min(...[[p.x, p.z], ...rim(p)].map(([x, z]) => Math.hypot((x - q.x) / q.a, (z - q.z) / q.b)));
      assert.ok(inner >= 1 - 1e-9, `${p.name} overlaps ${q.name} (normalised distance ${inner})`);
    }
  }
});

// ---------- Kinematics ----------

test('wrap: negatives, beyond 720, range', () => {
  for (const [d, e] of [[0, 0], [720, 0], [-720, 0], [721, 1], [-1, 719], [1445, 5], [-725, 715], [359.5, 359.5]]) {
    near(K.wrap(d), e, 1e-9, `wrap(${d})`);
  }
  for (const d of [...ANGLES, -1e-13, 1e-13, -1440, 1e6 + 0.25]) {
    const w = K.wrap(d);
    assert.ok(w >= 0 && w < 720, `wrap(${d}) = ${w} not in [0,720)`);
  }
});

test('stroke names and boundaries', () => {
  const names = ['power', 'exhaust', 'intake', 'compression'];
  names.forEach((name, i) => {
    const start = i * 180;
    for (const off of [0, 1e-6, 90, 180 - 1e-6]) {
      for (const turn of [-720, 0, 720]) {
        const d = start + off + turn;
        // Boundaries are half-open: each stroke covers [start, start+180).
        assert.equal(K.strokeName(d), name, `strokeName(${d})`);
      }
    }
  });
});

test('pin height: TDC, BDC, stroke and slider-crank law', () => {
  for (const d of [0, 360, 720, -360]) near(K.pinHeight(d), L + r, 1e-9, `TDC at ${d}`);
  for (const d of [180, 540, -180]) near(K.pinHeight(d), L - r, 1e-9, `BDC at ${d}`);
  near(K.pinHeight(0) - K.pinHeight(180), SPEC.stroke, 1e-9, 'stroke');
  for (const d of ANGLES) near(K.pinHeight(d), height(d), 1e-9, `pinHeight(${d})`);
});

test('rod is rigid and rodAngle points from crank pin to piston pin', () => {
  for (const d of ANGLES) {
    const cx = r * Math.sin(d * RAD), cy = r * Math.cos(d * RAD);
    const py = K.pinHeight(d);
    near(Math.hypot(-cx, py - cy), L, 1e-9, `rod length at ${d}`);
    const phi = K.rodAngle(d) * RAD;
    // +Y rotated by phi about +Z is (-sin phi, cos phi).
    near(cx - L * Math.sin(phi), 0, 1e-9, `rod top x at ${d}`);
    near(cy + L * Math.cos(phi), py, 1e-9, `rod top y at ${d}`);
  }
  assert.ok(K.rodAngle(90) > 0, 'rodAngle(90) positive: pin at +X, rod leans toward -X going up');
  assert.ok(K.rodAngle(270) < 0, 'rodAngle(270) negative');
});

test('velocity and acceleration match numerical derivatives of pinHeight', () => {
  for (const rpm of [1000, 10500, 15000]) {
    const omega = rpm * 6; // crank degrees per second
    for (const d of ANGLES) {
      const h1 = 0.01, h2 = 0.05;
      const v = (K.pinHeight(d + h1) - K.pinHeight(d - h1)) / (2 * h1) * omega / 1000;
      const a = (K.pinHeight(d + h2) - 2 * K.pinHeight(d) + K.pinHeight(d - h2)) / (h2 * h2) * omega ** 2 / 1000;
      near(K.pistonVelocity(d, rpm), v, 1e-5, `velocity(${d}, ${rpm})`);
      near(K.pistonAcceleration(d, rpm), a, 1 + Math.abs(a) * 1e-5, `acceleration(${d}, ${rpm})`);
    }
  }
});

test('velocity and acceleration sign conventions', () => {
  assert.ok(K.pistonVelocity(90, 6000) < 0, 'moving down on the power stroke');
  assert.ok(K.pistonVelocity(270, 6000) > 0, 'moving up on the exhaust stroke');
  near(K.pistonVelocity(0, 6000), 0, 1e-9, 'v at TDC');
  near(K.pistonVelocity(180, 6000), 0, 1e-9, 'v at BDC');
  // Closed-form dead-centre values: -w^2 r (1 + r/L) at TDC, +w^2 r (1 - r/L) at BDC.
  const w = 6000 * Math.PI / 30;
  near(K.pistonAcceleration(0, 6000), -w * w * (r / 1000) * (1 + r / L), 1e-6, 'a at TDC');
  near(K.pistonAcceleration(180, 6000), w * w * (r / 1000) * (1 - r / L), 1e-6, 'a at BDC');
});

test('mean piston speed', () => {
  for (const rpm of [0, 4000, 10500, 15000]) {
    near(K.meanPistonSpeed(rpm), 2 * (SPEC.stroke / 1000) * rpm / 60, 1e-9, `meanPistonSpeed(${rpm})`);
  }
});

test('crown height and deck', () => {
  for (let d = 0; d < 720; d += 0.5) {
    near(K.crownHeight(d), K.pinHeight(d) + SPEC.pinToCrown, 1e-9, `crownHeight(${d})`);
    assert.ok(K.crownHeight(d) <= SPEC.deckHeight + 1e-9, `crown ${K.crownHeight(d)} above deck at ${d}`);
  }
});

// ---------- Valve lift ----------

for (const kind of KINDS) {
  test(`${kind} lift: window, peak, non-negative, symmetry of wrap`, () => {
    const { opens, lift } = SPEC[kind];
    const dur = duration(kind);
    assert.ok(dur > 0 && dur < 720, `duration ${dur}`);
    near(K.valveLift(kind, opens + dur / 2), lift, 1e-9, 'peak at mid');
    near(K.valveLift(kind, opens), 0, 1e-9, 'opening point');
    near(K.valveLift(kind, opens + dur), 0, 1e-9, 'closing point');
    for (let i = 0; i < 7200; i++) {
      const d = i / 10;
      const y = K.valveLift(kind, d);
      assert.ok(y >= 0 && y <= lift + 1e-9, `lift ${y} at ${d}`);
      const s = sinceOpen(kind, d);
      if (s > dur + 1e-7 && s < 720 - 1e-7) near(y, 0, 1e-12, `closed at ${d}`);
      else if (s > 1 && s < dur - 1) assert.ok(y > 0, `open at ${d}`);
    }
    for (const d of ANGLES) {
      near(K.valveLift(kind, d), K.valveLift(kind, d + 720), 1e-9, `period +720 at ${d}`);
      near(K.valveLift(kind, d), K.valveLift(kind, d - 1440), 1e-9, `period -1440 at ${d}`);
    }
  });

  test(`${kind} lift: continuous and soft at the ends, including across 0/720`, () => {
    let prev = K.valveLift(kind, -0.01);
    for (let i = 0; i <= 72001; i++) {
      const y = K.valveLift(kind, i / 100);
      assert.ok(Math.abs(y - prev) < 0.01, `jump ${prev} -> ${y} at ${i / 100}`);
      prev = y;
    }
    const { opens } = SPEC[kind];
    assert.ok(K.valveLift(kind, opens + 0.5) < 0.05, 'no step at opening');
    assert.ok(K.valveLift(kind, opens + duration(kind) - 0.5) < 0.05, 'no step at closing');
  });
}

test('valve events sit in the right strokes', () => {
  assert.ok(K.valveLift('intake', 450) > 0.5 * SPEC.intake.lift, 'intake open mid intake stroke');
  assert.ok(K.valveLift('exhaust', 270) > 0.5 * SPEC.exhaust.lift, 'exhaust open mid exhaust stroke');
  for (const k of KINDS) near(K.valveLift(k, 0), 0, 1e-12, `${k} closed at firing TDC`);
});

// ---------- Volumes ----------

test('swept and cylinder volume', () => {
  const area = Math.PI / 4 * SPEC.bore ** 2;
  const vs = area * SPEC.stroke / 1000;
  const vc = vs / (SPEC.compressionRatio - 1);
  near(K.sweptVolume(0), 0, 1e-9, 'swept at TDC');
  near(K.sweptVolume(180), vs, 1e-9, 'swept at BDC');
  near(vs * 6, SPEC.displacementCc, 1e-6, 'six swept volumes');
  near(K.cylinderVolume(180) / K.cylinderVolume(0), SPEC.compressionRatio, 1e-9, 'compression ratio');
  for (const d of ANGLES) {
    const s = area * (L + r - height(d)) / 1000;
    near(K.sweptVolume(d), s, 1e-9, `sweptVolume(${d})`);
    near(K.cylinderVolume(d), vc + s, 1e-9, `cylinderVolume(${d})`);
  }
});

// ---------- Fuel ----------

test('fuel energy flow limit', () => {
  for (const n of [1000, 5000, 8000, 10000, 10499]) near(K.fuelEnergyFlow(n), 0.27 * n + 165, 1e-9, `flow(${n})`);
  for (const n of [10500, 10501, 12000, 15000]) near(K.fuelEnergyFlow(n), 3000, 1e-9, `flow(${n})`);
  near(K.fuelEnergyFlow(10500 - 1e-6), K.fuelEnergyFlow(10500), 1e-5, 'continuity at 10500');
});

test('fuel energy per cylinder per cycle', () => {
  for (const n of [4000, 8000, 10499, 10500, 12000, 15000]) {
    const mjPerHour = n >= 10500 ? 3000 : 0.27 * n + 165;
    const cyclesPerHourAllCylinders = (n / 2) * 60 * 6;
    near(K.fuelEnergyPerCycle(n), mjPerHour * 1000 / cyclesPerHourAllCylinders, 1e-9, `perCycle(${n})`);
  }
});

// ---------- Clearance ----------

for (const kind of KINDS) {
  test(`${kind} valve clears the piston by more than 0.5 mm at every degree`, () => {
    let worst = { gap: Infinity, deg: -1 };
    for (let d = 0; d < 720; d++) {
      const gap = C.valvePistonGap(kind, d);
      assert.ok(Number.isFinite(gap), `gap at ${d}: ${gap}`);
      if (gap < worst.gap) worst = { gap, deg: d };
    }
    assert.ok(worst.gap > 0.5, `min gap ${worst.gap} mm at ${worst.deg}`);
  });

  test(`${kind} gap: while closed it follows the piston rigidly`, () => {
    // Valve at rest, crown translating: gap + crownHeight is constant.
    let ref;
    for (let d = 0; d < 720; d++) {
      if (K.valveLift(kind, d) !== 0) continue;
      const sum = C.valvePistonGap(kind, d) + K.crownHeight(d);
      ref ??= sum;
      near(sum, ref, 1e-6, `gap+crown at ${d}`);
    }
    assert.ok(ref !== undefined);
  });
}

test('minimumGap is consistent with valvePistonGap', () => {
  const m = C.minimumGap();
  assert.ok(KINDS.includes(m.valve), `valve ${m.valve}`);
  assert.ok(m.gap > 0.5, `minimum gap ${m.gap}`);
  near(C.valvePistonGap(m.valve, m.deg), m.gap, 1e-9, 'gap at reported point');
  let sampled = Infinity;
  for (const k of KINDS) for (let d = 0; d < 720; d++) sampled = Math.min(sampled, C.valvePistonGap(k, d));
  assert.ok(m.gap <= sampled + 1e-9, `reported ${m.gap} larger than sampled ${sampled}`);
  let fine = Infinity;
  for (const k of KINDS) for (let i = 0; i < 7200; i++) fine = Math.min(fine, C.valvePistonGap(k, i / 10));
  near(m.gap, fine, 0.05, 'agrees with 0.1 degree sweep');
});

// ---------- Cam ----------

for (const kind of KINDS) {
  test(`${kind} cam: lobe and follower stay within 0.05 mm over the whole cycle`, () => {
    let worst = { abs: -1 };
    // Quarter-degree sweep (covers half degrees) plus an off-grid sweep.
    const angles = [
      ...Array.from({ length: 2880 }, (_, i) => i / 4),
      ...Array.from({ length: 1000 }, (_, i) => i * 0.7193 + 0.137),
    ];
    for (const d of angles) {
      const g = Cam.camGap(kind, d);
      assert.ok(Number.isFinite(g), `camGap at ${d}: ${g}`);
      if (Math.abs(g) > worst.abs) worst = { abs: Math.abs(g), g, d };
    }
    assert.ok(worst.abs <= 0.05, `camGap ${worst.g} mm at ${worst.d}`);
  });

  test(`${kind} follower: lift equals valveLift`, () => {
    const rest = Cam.followerPose(kind, 0).angle;
    for (const d of ANGLES) {
      const p = Cam.followerPose(kind, d);
      assert.ok(Number.isFinite(p.angle), `angle at ${d}`);
      near(p.lift, K.valveLift(kind, d), 1e-6, `follower lift at ${d}`);
      if (K.valveLift(kind, d) === 0) near(p.angle, rest, 1e-9, `rest angle at ${d}`);
    }
    const peak = SPEC[kind].opens + duration(kind) / 2;
    assert.ok(Math.abs(Cam.followerPose(kind, peak).angle - rest) > 0.1, 'follower moves at peak lift');
  });

  test(`${kind} cam profile closes on itself`, () => {
    const pts = Cam.camProfile(kind);
    assert.ok(pts.length >= 90, `only ${pts.length} points`);
    for (const p of pts) assert.ok(p.length === 2 && p.every(Number.isFinite), `bad point ${p}`);
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
    const closing = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]);
    assert.ok(closing <= 1.5 * Math.max(...seg), `closing segment ${closing}, longest other ${Math.max(...seg)}`);
    // One turn around the cam's own origin.
    let turn = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      turn += Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]);
    });
    near(Math.abs(turn), 2 * Math.PI, 1e-6, 'winds once around the cam axis');
  });
}
