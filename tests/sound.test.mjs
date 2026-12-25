// The engine's sound follows its firing order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRING_GAPS, engineNote, cycleRate, exhaustPulses } from '../src/core/sound.js';

test('the six firings come 150 and 90 degrees apart in turn', () => {
  assert.deepEqual([...FIRING_GAPS], [150, 90, 150, 90, 150, 90]);
  assert.ok(Math.abs(engineNote(10500) - 262.5) < 1e-9);
  assert.ok(Math.abs(engineNote(8000) - 3 * cycleRate(8000)) < 1e-9);
});

test('the pulses hold the engine note, have no direct part and close up into a loop', () => {
  const per = 1024, cycles = 16, p = exhaustPulses({ perCycle: per, cycles });
  const tone = (k) => { let a = 0, b = 0; p.forEach((v, i) => { const t = (2 * Math.PI * k * i) / per; a += v * Math.cos(t); b += v * Math.sin(t); }); return Math.hypot(a, b) / p.length; };
  assert.ok(Math.abs(p.reduce((s, v) => s + v, 0) / p.length) < 1e-6);
  assert.ok(Math.max(...p) <= 1 && Math.min(...p) >= -1);
  for (const k of [1, 2, 4, 5]) assert.ok(tone(3) > 5 * tone(k), `tone ${k} of the cycle`);
  const steps = p.map((v, i) => Math.abs(v - p[(i + 1) % p.length]));
  assert.ok(steps.at(-1) <= Math.max(...steps.slice(0, -1)), 'no click where the loop closes');
});
