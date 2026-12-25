// The air around the car, worked out beforehand by tools/tunnel. This module reads the result, follows the air through it
// and turns coefficients into forces. Metres in the car's frame: X back from the front axle, Y right, Z up; wind along X.
// Speeds are shares of the wind. Only the right half is stored; the left one is its mirror image.

export const AIR = Object.freeze({ density: 1.2, slowest: 60, fastest: 340, usual: 250 }); // kg/m³, km/h
export const PIECES = Object.freeze(['frontWing', 'rearWing', 'floor', 'wheels', 'body']);
const NONE = -128; // no air in this box
export const SPEED = 60, LOSS = 100; // steps of the stored speeds and of the stored energy, per unit

/** What tools/tunnel/pack.mjs wrote: the length of a JSON head, the head, then its blocks of bytes one after the other. */
export function readFlow(buffer) {
  const long = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)));
  let at = 4 + long;
  const take = (n) => { const a = new Int8Array(buffer, at, n); at += n; return a; }, count = ([x, y, z]) => x * y * z;
  const near = { ...head.near, data: take(count(head.near.size) * 4) }, far = { ...head.far, data: take(count(head.far.size) * 4) };
  const skin = { ...head.skin, data: new Uint8Array(buffer, at, count(head.skin.size)) };
  return { ...head, near, far, skin };
}

/** Adds the box corners around a point to `out`; returns how much of the neighbourhood is air. */
function mix({ from, step, size: [nx, ny, nz], data }, x, y, z, out) {
  const a = (x - from[0]) / step - 0.5, b = Math.max(0, (y - from[1]) / step - 0.5), c = Math.max(0, (z - from[2]) / step - 0.5);
  const i = Math.floor(a), j = Math.floor(b), k = Math.floor(c);
  if (i < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return -1;
  const u = a - i, v = b - j, w = c - k; let sum = 0;
  out[0] = out[1] = out[2] = out[3] = 0;
  for (let n = 0; n < 8; n++) {
    const o = (i + (n & 1) + nx * (j + ((n >> 1) & 1) + ny * (k + (n >> 2)))) * 4;
    if (data[o] === NONE) continue;
    const f = (n & 1 ? u : 1 - u) * (n & 2 ? v : 1 - v) * (n & 4 ? w : 1 - w);
    sum += f; out[0] += f * data[o]; out[1] += f * data[o + 1]; out[2] += f * data[o + 2]; out[3] += f * data[o + 3];
  }
  if (sum > 0) { out[0] /= sum * SPEED; out[1] /= sum * SPEED; out[2] /= sum * SPEED; out[3] /= sum * LOSS; }
  return sum;
}

/** Air at a point: speed [x, y, z] and its remaining energy (1 undisturbed, less in a wake). Returns the share of air there. */
export function airAt(flow, x, y, z, out = [0, 0, 0, 0]) {
  const side = y < 0 ? -1 : 1;
  let air = mix(flow.near, x, y * side, z, out);
  if (air < 0) air = mix(flow.far, x, y * side, z, out);
  if (air < 0) { out[0] = 1; out[1] = out[2] = 0; out[3] = 1; return 1; }
  out[1] *= side;
  return air;
}

const wave = (t, s) => Math.sin(t * 1.7 + s * 5.1) + 0.6 * Math.sin(t * 3.9 + s * 11.3) + 0.4 * Math.sin(t * 7.3 + s * 2.7);
/**
 * Follows the air from one point in `count` even steps of length and writes x, y, z and the time since the start for each,
 * and beside them the speed, how much the air has been stirred, 1 where the way goes on, and a 1 that fades towards its end. seed: this thread's own wander
 * in stirred air, which the stored mean flow does not hold.
 */
export function follow(flow, [x, y, z], { count, step, seed = 0, ground = -0.064 }, way, look, at = 0) {
  const v = [1, 0, 0, 1], w = [1, 0, 0, 1]; let time = 0, stirred = 0, on = 1, last = count - 1, front = x;
  for (let i = 0; i < count; i++) {
    const o = (at + i) * 4;
    let air = airAt(flow, x, y, z, v), fast = Math.hypot(v[0], v[1], v[2]);
    front = Math.max(front, x);
    if (on && (air < 0.02 || fast < 0.03 || x > 7 || x < front - 0.12)) { on = 0; last = i - 1; } // the last: caught in an eddy
    way[o] = x; way[o + 1] = y; way[o + 2] = z; way[o + 3] = time;
    look[o] = fast; look[o + 1] = stirred; look[o + 2] = on;
    if (!on) continue;
    // Halfway point first, then the whole step with the direction found there.
    airAt(flow, x + (v[0] / fast) * step / 2, y + (v[1] / fast) * step / 2, z + (v[2] / fast) * step / 2, w);
    const f = Math.hypot(w[0], w[1], w[2]) || 1; if (f > 0.03) { v[0] = w[0]; v[1] = w[1]; v[2] = w[2]; fast = f; }
    const wild = Math.min(1, Math.max(0, 0.93 - v[3]));
    stirred = Math.min(1, stirred + wild * step * 1.1);
    const roam = 0.09 * Math.min(1, wild * 1.6), s = i * step * 1.6;
    x += (v[0] / fast + roam * wave(s, seed + 0.3) * 0.4) * step; y += (v[1] / fast + roam * wave(s, seed)) * step; z += (v[2] / fast + roam * wave(s, seed + 7.7)) * step;
    if (z < ground + 0.012) z = ground + 0.012;
    time += step / Math.max(fast, 0.45); // hardly moving air would pack its smoke into needles
  }
  for (let i = 0; i < count; i++) look[(at + i) * 4 + 3] = Math.min(1, Math.max(0, last - i) / 30);
  // Smoke draws soft curves: small kinks of the coarse grid are drawn out.
  for (let pass = 0; pass < 14; pass++) for (let i = 1; i < count - 1; i++) { const o = (at + i) * 4; if (!look[o + 6]) break; for (let a = 0; a < 3; a++) way[o + a] = (way[o + a - 4] + 2 * way[o + a] + way[o + a + 4]) / 4; }
}

/** Forces at a road speed in km/h, in newtons. Lift counts down as positive. front: share of the downforce on the front axle. */
export function forces({ drag, lift, centre, parts, wheelbase }, speed) {
  const press = 0.5 * AIR.density * (speed / 3.6) ** 2;
  return { drag: drag * press, down: -lift * press, power: drag * press * (speed / 3.6), front: 1 - centre / wheelbase, parts: Object.fromEntries(PIECES.map((k) => [k, -parts[k][2] * press])) };
}

/** Nozzles of the smoke rake, [Y, Z] in metres. kind: five upright rows across the car, one that moves, or a level one. */
export function nozzles(kind, place) {
  if (kind === 'level') return Array.from({ length: 13 }, (_, i) => [(i - 6) * 0.15, 0.02 + place * 0.95]);
  if (kind === 'row') return Array.from({ length: 10 }, (_, i) => [(place - 0.5) * 1.9, 0.04 + i * 0.1]);
  return [-0.66, -0.3, 0, 0.3, 0.66].flatMap((y, i) => Array.from({ length: 5 }, (_, k) => [y, 0.08 + k * 0.19 + (i % 2) * 0.05]));
}
