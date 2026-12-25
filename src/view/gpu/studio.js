// WebGPU version of the studio: same lamps and camera, plus screen-space occlusion and reflections.
import * as THREE from 'three/webgpu';
import { lights, pass, mrt, vec2, vec3, vec4, mix, output, texture, screenUV, sample, velocity, normalViewGeometry, faceDirection, roughness, builtinAOContext, builtinIndirectSpecularContext, positionGeometry } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { softboxes, fillStudio, frameCamera } from '../studio.js';
import { toNode } from './materials.js';
import { flameMaterial, UNTOUCHED } from './flame.js';

export { toNode };
export const toStencil = (m) => {
  const n = new THREE.MeshBasicNodeMaterial();
  for (const k of ['side', 'colorWrite', 'depthWrite', 'depthTest', 'stencilWrite', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass']) n[k] = m[k];
  return n;
};

/** See countFaces in ../studio.js. */
function countFaces(device) {
  for (const k of ['createRenderPipeline', 'createRenderPipelineAsync']) {
    const make = device[k].bind(device);
    device[k] = (d) => {
      const s = d.depthStencil;
      if (s?.stencilBack?.passOp === 'increment-wrap') s.stencilFront = { ...s.stencilBack, failOp: 'decrement-wrap', depthFailOp: 'decrement-wrap', passOp: 'decrement-wrap' };
      return make(d);
    };
  }
}

export async function buildStudio(canvas, { footer = 0, fx = 'all' } = {}) {
  const on = (k) => fx === 'all' || fx.split(',').includes(k);
  const post = fx !== 'base';
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: !post, stencil: true, powerPreference: 'high-performance' });
  await renderer.init();
  if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU is not available');
  countFaces(renderer.backend.device);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  const up = positionGeometry.normalize().y.mul(0.5).add(0.5);
  dome.colorNode = mix(vec3(0.12, 0.116, 0.11), vec3(0.26, 0.28, 0.31), up.mul(up));
  const pm = new THREE.PMREMGenerator(renderer);
  const environment = pm.fromScene(softboxes(dome), 0.012, 0.1, 100, { size: 512 }).texture;

  // Tone mapping comes last here, so the backdrop is given in scene light.
  const paper = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  const q = screenUV.mul(vec2(2, -2)).add(vec2(-1, 1)).sub(vec2(0, 0.18)).mul(vec2(0.95, 0.85));
  paper.colorNode = mix(vec3(0.021, 0.0218, 0.0245), vec3(0.108, 0.111, 0.119), q.dot(q).mul(-1.5).exp());

  const studio = fillStudio(renderer, canvas, { environment, paper });
  const { scene, camera } = studio;
  frameCamera(studio, footer);

  // Glass-like layers leave the normals and motion underneath them alone.
  studio.floor.material = new THREE.ShadowNodeMaterial({ opacity: studio.floor.material.opacity, depthWrite: false });
  studio.floor.material.mrtNode = UNTOUCHED;

  // The engine turns slowly on screen, so its shadow is redrawn at most every third frame.
  let tick = 0, asked = true;
  const { shadow } = studio.key;
  shadow.autoUpdate = false;
  const shadows = () => { asked ||= shadow.needsUpdate; shadow.needsUpdate = asked && tick++ % 3 === 0; if (shadow.needsUpdate) asked = false; };
  if (on('ssr') && post) {
    // Polished floor: the backdrop's own colour plus whatever the screen-space ray finds above it.
    const gloss = new THREE.MeshStandardNodeMaterial({ color: 0x5a5c60, metalness: 1, roughness: 0.16 });
    gloss.lightsNode = lights([]);
    gloss.envNode = vec3(0);
    gloss.emissiveNode = paper.colorNode;
    const floor = new THREE.Mesh(studio.floor.geometry, gloss);
    floor.position.y = -0.004;
    studio.floor.add(floor);
  }

  let render = () => { shadows(); renderer.render(scene, camera); };
  if (post) {
    const pipeline = new THREE.RenderPipeline(renderer);
    // One pass writes colour, normal with roughness, and motion. Occlusion and reflections are traced from
    // the frame before and moved along with the surface, so the engine is never drawn twice.
    const beauty = pass(scene, camera, { stencilBuffer: true });
    beauty.setMRT(mrt({ output, surface: vec4(normalViewGeometry.mul(faceDirection).normalize(), roughness), velocity })
      .setBlendMode('surface', new THREE.BlendMode(THREE.MaterialBlending)).setBlendMode('velocity', new THREE.BlendMode(THREE.MaterialBlending)));
    const motion = beauty.getTextureNode('velocity');
    beauty.getTextureNode('surface');
    const last = (name) => texture(beauty.getTexture(name)), depth = last('depth'), surface = last('surface');
    const normal = sample((uv) => surface.sample(uv).xyz.normalize()), rough = sample((uv) => surface.sample(uv).a);
    const was = screenUV.sub(velocity.xy.mul(vec2(0.5, -0.5)));
    let ctx = null;
    if (on('ao')) {
      const a = ao(depth, normal, camera);
      a.resolutionScale = 0.5; a.radius.value = 0.3; a.thickness.value = 0.35; a.samples.value = 12; a.useTemporalFiltering = true;
      ctx = builtinAOContext(a.getTextureNode().sample(was).r, ctx);
    }
    if (on('ssr')) {
      const r = ssr(last('output'), depth, normal, { reflectNonMetals: true, roughnessNode: rough, camera });
      // One mirror ray per pixel, blurred by roughness: the ray-scattering mode left torn edges on the curved pipes.
      r.resolutionScale = 0.5; r.maxDistance.value = 2.4; r.thickness.value = 0.25; r.quality.value = 0.35; r.maxLuminance.value = 3;
      ctx = builtinIndirectSpecularContext(r.getBlurredTextureNode(roughness.sqrt()).sample(was), ctx);
    }
    if (ctx) beauty.contextNode = ctx;
    let out = traa(beauty, beauty.getTextureNode('depth'), motion, camera);
    if (on('bloom')) out = out.add(bloom(out, 0.12, 0.35, 1.6));
    pipeline.outputNode = out;
    render = () => { shadows(); pipeline.render(); };
  }
  return { ...studio, render };
}

/** Swap every material of a built engine and let the section plane clip through the scene graph. */
export function adopt(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.uniforms) o.material = flameMaterial();
    else if (o.material.userData.metal) { o.userData.metal = o.material; o.material = toNode(o.material); }
  });
  const clip = new THREE.ClippingGroup();
  clip.enabled = false; clip.clipShadows = true;
  return clip;
}
