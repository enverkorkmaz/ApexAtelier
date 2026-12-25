// Puts pack.js to work on whole geometries and whole models.
import * as THREE from 'three';
import { pack } from './pack.js';

const names = (g, keep) => ['position', 'normal', ...keep.filter((k) => g.attributes[k])];
const rows = (g, keep) => names(g, keep).map((k) => ({ array: g.attributes[k].array, item: g.attributes[k].itemSize, step: k === 'position' ? 0 : 2000 }));
const built = (g, keep, { index, arrays }) => {
  const out = new THREE.BufferGeometry();
  names(g, keep).forEach((k, i) => out.setAttribute(k, new THREE.BufferAttribute(arrays[i], g.attributes[k].itemSize)));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
};

/** The same solid with shared vertices. `keep` names extra attributes, such as the foil's surface coordinates. */
export const compact = (g, keep = []) => (g.index ? g : built(g, keep, pack(rows(g, keep), g.attributes.position.count)));

/**
 * Compacts shapes beside the page while the next ones are being built. `take` accepts each finished mesh; `finish` gives
 * every mesh its compact shape, however many share one, and does whatever the helpers could not.
 */
export function createPacker() {
  const jobs = new Map(), waiting = [], helpers = [];
  const state = (g) => g.attributes.position.version + g.attributes.normal.version;
  const foil = (o) => (o.material.defines?.FINISH === 8 ? ['uv'] : []);
  try {
    for (let i = Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1); i > 0; i--) {
      const h = { w: new Worker(new URL('./packer.js', import.meta.url), { type: 'module' }), load: 0 };
      h.w.onmessage = ({ data: { id, ...made } }) => { const j = waiting[id]; h.load -= j.count; j.made = made; j.done(); };
      // Without its helper a job counts as answered; finish() then does it on the page.
      h.w.onerror = () => { helpers.splice(helpers.indexOf(h), 1); for (const j of waiting) if (j.h === h) j.done(); };
      helpers.push(h);
    }
  } catch { /* no workers here: the page does it all */ }
  return {
    take(o) {
      const g = o.geometry;
      if (g.index || !g.attributes.normal || jobs.has(g) || !helpers.length || o.material.uniforms) return;
      const h = helpers.reduce((a, b) => (b.load < a.load ? b : a)), j = { h, keep: foil(o), count: g.attributes.position.count, version: state(g), made: null };
      j.answer = new Promise((done) => { j.done = done; });
      jobs.set(g, j); h.load += j.count;
      // Copies go, because later parts may still be made from this shape.
      const arrays = rows(g, j.keep).map((a) => ({ ...a, array: a.array.slice() }));
      h.w.postMessage({ id: waiting.push(j) - 1, arrays, count: j.count }, arrays.map((a) => a.array.buffer));
    },
    async finish(root, step) {
      let n = 0;
      for (const j of waiting) { await j.answer; if (++n % 200 === 0) await step('bolts'); }
      const done = new Map();
      root.traverse((o) => {
        const g = o.geometry;
        if (!o.isMesh || o.material.uniforms) return;
        const j = jobs.get(g);
        // A shape that was changed after it was handed over is done again.
        if (!done.has(g)) done.set(g, j?.made && j.version === state(g) ? built(g, j.keep, j.made) : compact(g, foil(o)));
        o.geometry = done.get(g);
      });
      for (const h of helpers) h.w.terminate();
    },
  };
}
