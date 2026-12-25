// Draws near things first, so the graphics chip can drop what lies behind them before shading it.
// Meshes stay grouped by material, because switching materials is what costs the processor time.
import * as THREE from 'three';

export function nearFirst(renderer, camera, root) {
  const meshes = [], at = new Map(), near = new Map(), point = new THREE.Vector3();
  root.traverse((o) => { if (o.isMesh && !o.userData.aid) { o.geometry.computeBoundingSphere(); meshes.push(o); } });
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder
    || (a.material === b.material ? 0 : (near.get(a.material) ?? 0) - (near.get(b.material) ?? 0) || a.material.id - b.material.id)
    || (at.get(a.object) ?? 0) - (at.get(b.object) ?? 0) || a.id - b.id);
  let tick = 0;
  /** The order changes slowly, so it is worked out again only now and then. */
  return () => {
    if (tick++ % 15) return;
    near.clear();
    for (const m of meshes) {
      const { center, radius } = m.geometry.boundingSphere;
      const d = point.copy(center).applyMatrix4(m.matrixWorld).distanceTo(camera.position) - radius * m.matrixWorld.getMaxScaleOnAxis();
      at.set(m, d);
      if (m.visible && m.layers.test(camera.layers)) near.set(m.material, Math.min(near.get(m.material) ?? Infinity, d));
    }
  };
}
