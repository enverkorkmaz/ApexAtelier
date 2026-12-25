// What the engine sounds like, worked out from when its cylinders fire. Renderer-free: src/view/sound.js plays it.
import { CYLINDERS } from './v6.js';

/** Crank degrees from one firing to the next, once round the cycle: 150 and 90 in turn. */
export const FIRING_GAPS = Object.freeze((() => { const at = CYLINDERS.map((c) => c.firesAt).sort((a, b) => a - b); return at.map((a, i) => (at[(i + 1) % at.length] - a + 720) % 720); })());
/** The deepest strong tone, Hz: the pair of a long and a short gap comes round every 240 degrees, three times a cycle. */
export const engineNote = (rpm) => rpm / 60 / ((FIRING_GAPS[0] + FIRING_GAPS[1]) / 360);
/** Cycles per second at an engine speed; two turns of the crank make one. */
export const cycleRate = (rpm) => rpm / 120;

/**
 * Pressure in the tailpipe over some whole cycles, from -1 to 1, so that it can be played round and round. Each cylinder
 * sends one pulse as its exhaust valves open. No two burns are quite alike: `rough` is how much they differ (representative).
 */
export function exhaustPulses({ perCycle = 1024, cycles = 48, rough = 0.14 } = {}) {
  const n = perCycle * cycles, out = new Float32Array(n);
  let seed = 20261019;
  const chance = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };
  const degree = perCycle / 720, rise = 7 * degree, fall = 34 * degree, long = Math.ceil(fall * 9);
  for (let c = 0; c < cycles; c++) for (const { firesAt } of CYLINDERS) {
    const at = (c * 720 + firesAt + 128 + chance() * rough * 9) * degree, size = 1 + rough * chance(), from = Math.ceil(at);
    for (let i = 0; i < long; i++) { const t = from + i - at; out[(((from + i) % n) + n) % n] += size * (1 - Math.exp(-t / rise)) * Math.exp(-t / fall); }
  }
  let mean = 0, top = 0;
  for (const v of out) mean += v / n;
  for (let i = 0; i < n; i++) { out[i] -= mean; top = Math.max(top, Math.abs(out[i])); }
  return out.map((v) => v / top);
}
