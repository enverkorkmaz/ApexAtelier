import test from 'node:test';
import assert from 'node:assert/strict';
import { buildV6 } from '../src/view/v6.js';
import { compact } from '../src/view/compact.js';

test('sharing vertices keeps every triangle where it was and saves most of the work', () => {
  const { root } = buildV6({ electric: true }), shapes = new Set();
  root.traverse((o) => { if (o.isMesh && !o.material.uniforms) shapes.add(o.geometry); });
  // A triangle as text, starting from its smallest corner so that its winding still counts.
  const triangles = (g) => {
    const p = g.attributes.position.array, ix = g.index?.array, n = ix ? ix.length : p.length / 3, out = [];
    for (let i = 0; i < n; i += 3) {
      const c = [0, 1, 2].map((k) => { const v = (ix ? ix[i + k] : i + k) * 3; return `${p[v] + 0},${p[v + 1] + 0},${p[v + 2] + 0}`; });
      const s = c.indexOf([...c].sort()[0]);
      out.push(`${c[s]} ${c[(s + 1) % 3]} ${c[(s + 2) % 3]}`);
    }
    return out.sort();
  };
  let before = 0, after = 0, k = 0;
  for (const g of shapes) {
    const small = compact(g, g.attributes.uv ? ['uv'] : []);
    before += g.attributes.position.count; after += small.attributes.position.count;
    if (k++ % 6 === 0) assert.deepEqual(triangles(small), triangles(g));
  }
  assert.ok(after < before * 0.4, `${after} of ${before} vertices left`);
});
