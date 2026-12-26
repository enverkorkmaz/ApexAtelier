import test from 'node:test';
import assert from 'node:assert/strict';
import { combustion, flash, BURN } from '../src/core/combustion.js';

test('the burn starts at the spark, finishes in the power stroke and leaves with the exhaust', () => {
  for (const d of [330, 450, 600, 690]) assert.deepEqual(combustion(d), { spark: 0, burnt: 0, radius: 0, heat: 0 });
  assert.ok(combustion(720 + BURN.spark + 5).spark > 0.99);
  assert.ok(combustion(45).burnt > 0.98 && combustion(45).radius === BURN.reach);
  assert.ok(combustion(20).heat > combustion(90).heat && combustion(90).heat > combustion(200).heat);
  assert.ok(combustion(260).heat < 0.02);
});
test('burnt share and flame front only grow, and every value stays in range', () => {
  let last = combustion(BURN.spark);
  for (let d = BURN.spark; d < 300; d++) {
    const c = combustion(d);
    assert.ok(c.burnt >= last.burnt && c.radius >= last.radius);
    for (const k of ['spark', 'burnt', 'heat']) assert.ok(c[k] >= 0 && c[k] <= 1, `${k} at ${d}`);
    last = c;
  }
});
test('one cylinder at a time is marked as firing', () => {
  for (let d = 0; d < 720; d++) {
    const lit = [0, 90, 150].map((gap) => flash(combustion(d + gap)));
    assert.ok(lit.every((v) => v >= 0 && v <= 1));
    assert.ok(lit.filter((v) => v > 0.02).length <= 1, `at ${d}`);
  }
  assert.ok(flash(combustion(0)) > 0.9);
});
