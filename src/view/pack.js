// Shares vertices between triangles and puts triangles in an order the graphics chip can reuse them in.
// The shapes are built as loose triangles; drawing them like that makes the chip compute every corner again.
// Nothing moves: a corner is shared only where position, normal and surface coordinates are the same.
// Plain arrays only, so that it also runs in packer.js, beside the page.
const CACHE = 20; // corners a chip can be trusted to remember

/** Vertex number for each corner, and the corner each vertex was taken from. Positions must match exactly. */
function weld(arrays, count) {
  // One row of whole numbers per corner: the bits of the position, everything else rounded to 1/step.
  const width = arrays.reduce((w, a) => w + a.item, 0), row = new Int32Array(count * width), bits = new Float32Array(row.buffer);
  let at = 0;
  for (const { array, step, item } of arrays) {
    for (let c = 0; c < item; c++) {
      if (step) for (let i = c, r = at + c; i < array.length; i += item, r += width) row[r] = Math.floor(array[i] * step + 0.5);
      else for (let i = c, r = at + c; i < array.length; i += item, r += width) bits[r] = array[i] + 0; // + 0 turns -0 into 0
    }
    at += item;
  }
  let size = 1;
  while (size < count * 2) size <<= 1;
  const table = new Int32Array(size), index = new Uint32Array(count), from = new Uint32Array(count);
  let n = 0;
  for (let i = 0; i < count; i++) {
    const r = i * width;
    // The position comes first in every row and is enough to spread the corners.
    let h = Math.imul(row[r], 0x9e3779b1) ^ Math.imul(row[r + 1], 0x85ebca6b) ^ Math.imul(row[r + 2], 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13;
    for (let s = h & (size - 1); ; s = (s + 1) & (size - 1)) {
      const v = table[s] - 1;
      if (v < 0) { table[s] = n + 1; from[n] = i; index[i] = n++; break; }
      const q = from[v] * width;
      let k = 0;
      while (k < width && row[r + k] === row[q + k]) k++;
      if (k === width) { index[i] = v; break; }
    }
  }
  return { index, from: from.subarray(0, n) };
}

/** Triangle order that keeps recently used corners in the cache ("Tipsy", Sander, Nehab and Barczak 2007). */
function reorder(index, vertices) {
  const live = new Uint32Array(vertices), start = new Uint32Array(vertices + 1);
  for (let i = 0; i < index.length; i++) live[index[i]]++;
  for (let v = 0; v < vertices; v++) start[v + 1] = start[v] + live[v];
  const fill = start.slice(0, vertices), of = new Uint32Array(index.length);
  for (let i = 0; i < index.length; i++) of[fill[index[i]]++] = (i / 3) | 0;
  const out = new Uint32Array(index.length), done = new Uint8Array(index.length / 3), seen = new Uint32Array(vertices), dead = [];
  let time = CACHE + 1, cursor = 0, k = 0;
  for (let fan = 0; fan >= 0;) {
    const near = [];
    for (let q = start[fan]; q < start[fan + 1]; q++) {
      const t = of[q];
      if (done[t]) continue;
      done[t] = 1;
      for (let c = 0; c < 3; c++) {
        const v = index[t * 3 + c];
        out[k++] = v; dead.push(v); near.push(v); live[v]--;
        if (time - seen[v] > CACHE) seen[v] = time++;
      }
    }
    let best = -1, rank = -1;
    for (const v of near) if (live[v]) { const age = time - seen[v], r = age + 2 * live[v] <= CACHE ? age : 0; if (r > rank) { rank = r; best = v; } }
    while (best < 0 && dead.length) { const v = dead.pop(); if (live[v]) best = v; }
    while (best < 0 && cursor < vertices) { if (live[cursor]) best = cursor; cursor++; }
    fan = best;
  }
  return out;
}

/** arrays: [{ array, item, step }], the position first. Returns the shared corners' arrays in the same order and the index. */
export function pack(arrays, count) {
  const { index, from } = weld(arrays, count), order = reorder(index, from.length), at = new Int32Array(from.length).fill(-1);
  // Number the vertices in the order they are first used, so they are also read in order.
  let n = 0;
  const list = new (from.length > 65535 ? Uint32Array : Uint16Array)(order.length);
  for (let i = 0; i < order.length; i++) { const v = order[i]; if (at[v] < 0) at[v] = n++; list[i] = at[v]; }
  const out = arrays.map(({ array, item }) => {
    const a = new Float32Array(from.length * item);
    for (let v = 0; v < from.length; v++) for (let c = 0; c < item; c++) a[at[v] * item + c] = array[from[v] * item + c];
    return a;
  });
  return { index: list, arrays: out };
}
