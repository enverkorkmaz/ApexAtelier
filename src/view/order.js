// Draws near things first, so the graphics chip can drop what lies behind them before shading it.
// Meshes stay grouped by material, because switching materials is what costs the processor time.
import * as THREE from 'three';

export function nearFirst(renderer, camera, root) {
  const meshes = [], at = [], near = [], point = new THREE.Vector3();
  root.traverse((o) => { if (o.isMesh && !o.userData.aid) { o.geometry.computeBoundingSphere(); meshes.push(o); } });
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder
    || (a.material === b.material ? 0 : (near[a.material.id] ?? 0) - (near[b.material.id] ?? 0) || a.material.id - b.material.id)
    || (at[a.id] ?? 0) - (at[b.id] ?? 0) || a.id - b.id);
  let tick = 0;
  /** The order changes slowly, so it is worked out again only now and then. */
  return () => {
    if (tick++ % 15) return;
    near.length = 0;
    for (const m of meshes) {
      const { center, radius } = m.geometry.boundingSphere;
      const d = point.copy(center).applyMatrix4(m.matrixWorld).distanceTo(camera.position) - radius * m.matrixWorld.getMaxScaleOnAxis();
      at[m.id] = d;
      if (m.visible && m.layers.test(camera.layers)) near[m.material.id] = Math.min(near[m.material.id] ?? Infinity, d);
    }
  };
}
