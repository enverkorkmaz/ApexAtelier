// The electric side checked by calculation: gears, speeds, battery and the FIA's space for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ERS_LIMITS, MGUK, MOTOR_RATIO, motorRpm, crankTorque, FULL_POWER_RPM, PLANETARY, CELL_COUNT, PACK_VOLTS, CELLS, CASE, inErsVolume } from '../src/core/ers.js';

const RAD = Math.PI / 180, frac = (v) => ((v % 1) + 1) % 1;

test('planets mesh with the sun and with the fixed ring at every crank angle', () => {
  const { sun, planets, reach } = PLANETARY;
  assert.equal(MGUK.ring, MGUK.sun + 2 * MGUK.planet, 'the ring closes around the planets');
  assert.equal((MGUK.sun + MGUK.ring) % MGUK.planets, 0, 'evenly spaced planets can be assembled');
  assert.ok(2 * reach * Math.sin(Math.PI / MGUK.planets) > (MGUK.planet + 2) * MGUK.module, 'planets clear each other');
  for (let c = 0; c < 720; c += 7) for (const p of planets) {
    // Directions in degrees, counter-clockwise; the carrier turns clockwise with the crank.
    const line = Math.atan2(p.y, p.x) / RAD - c;
    const at = (g, dir) => ((dir - (g.phase - g.turn * c)) * g.teeth) / 360;
    assert.ok(Math.abs(frac(at(sun, line) + at(p, line + 180)) - 0.5) < 1e-6, `sun and ${p.id} at ${c}`);
    // A planet and the ring turn the same way at their contact: a tooth of one lies in a gap of the other.
    assert.ok(Math.abs(frac(at(p, line) - (line * MGUK.ring) / 360) - 0.5) < 1e-6, `ring and ${p.id} at ${c}`);
  }
});

test('speed and torque respect the rules over the whole rev range', () => {
  assert.equal(MOTOR_RATIO, 4.5);
  assert.ok(motorRpm(12000) <= ERS_LIMITS.motorRpm);
  for (let rpm = 4000; rpm <= 12000; rpm += 100) {
    const t = crankTorque(rpm), kw = (t * rpm * Math.PI) / 30000;
    assert.ok(t <= 500 && kw <= 350 * 0.97 + 1e-9);
  }
  assert.ok(Math.abs(FULL_POWER_RPM - 6484) < 1);
});

test('the battery stays below 1000 V fully charged', () => {
  assert.equal(CELL_COUNT, 216);
  assert.ok(PACK_VOLTS.full <= ERS_LIMITS.volts && PACK_VOLTS.nominal > 700);
  assert.ok(2 * CELLS.size[0] < 2 * CASE.half - 10);
});

test('the FIA volume for the electric side', () => {
  for (const p of [[0, 0, 300], [229, 289, 300], [-229, -30, 700], [279, -60, 250], [230, 100, 250]]) assert.ok(inErsVolume(p), `${p}`);
  for (const p of [[0, 0, 199], [232, 0, 300], [281, -60, 300], [0, 291, 300], [0, -90, 300]]) assert.ok(!inErsVolume(p), `${p}`);
  for (const x of [-1, 1]) for (const y of [CASE.floor, CASE.joint, CASE.top]) for (const z of [CASE.rear, CASE.front]) assert.ok(inErsVolume([x * (CASE.half + CASE.flange), y, z]));
});
