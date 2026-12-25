// Shared scene-graph plumbing: named parts, exploded offsets, shadows.
import * as THREE from 'three';

export const vec = (x, y, z) => new THREE.Vector3(x, y, z);

/** Told about every mesh as it is added; main.js uses it to compact shapes while the next ones are built. */
export const watch = { added: null };

export function createRig(name) {
  const root = new THREE.Group();
  root.name = name;
  const parts = new Map();
  let explode = 0;
  const undo = new THREE.Matrix4();

  /** `explode` is given in the engine frame whatever the parent's rotation or mirror. */
  const part = (id, offset, parent = root) => {
    const g = new THREE.Group();
    g.name = id;
    g.userData.part = id;
    parent.add(g);
    if (!parts.has(id)) parts.set(id, []);
    parts.get(id).push({ group: g, explode: offset });
    return g;
  };
  const add = (g, geometry, material, name = '') => {
    const m = new THREE.Mesh(geometry.index ? geometry.toNonIndexed() : geometry, material);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    watch.added?.(m);
    return m;
  };
  const place = () => {
    for (const list of parts.values())
      for (const { group, explode: e } of list) {
        group.position.copy(e).multiplyScalar(explode);
        if (!explode) continue;
        undo.identity();
        for (let o = group.parent; o && o !== root; o = o.parent) { o.updateMatrix(); undo.premultiply(o.matrix); }
        group.position.applyMatrix4(undo.setPosition(0, 0, 0).invert());
      }
  };
  return { root, parts, part, add, place, setExplode: (v) => { explode = v; }, exploded: () => explode };
}
