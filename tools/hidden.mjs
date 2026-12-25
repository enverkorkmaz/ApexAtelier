// Lists the parts nobody can see while the engine is closed, from 400 directions and four crank angles.
// src/view/main.js skips those parts then. Needs `npm run dev`.
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
let bad = false;
for (const model of process.argv[2] ? [process.argv[2]] : ['car', 'unit', 'v6']) {
  await page.goto(`http://127.0.0.1:5328/?model=${model}&deg=60&clean=1&flame=0`);
  await page.waitForFunction(() => window.__apex?.ready, null, { timeout: 90000 });
  const { seen, all, inside } = await page.evaluate(async (low) => {
    const { THREE, engine, studio, inside } = window.__apex, { renderer } = studio;
    renderer.setAnimationLoop(null);
    renderer.shadowMap.enabled = false;
    const meshes = [], size = 2048, scene = new THREE.Scene();
    engine.root.traverse((o) => { if (o.isMesh && !o.userData.aid) meshes.push(o); else if (o.isMesh) o.visible = false; });
    const partOf = (o) => { while (o && !o.userData.part) o = o.parent; return o?.userData.part; };
    meshes.forEach((m, i) => { m.layers.set(0); m.material = new THREE.ShaderMaterial({ uniforms: { id: { value: new THREE.Vector3(((i + 1) & 255) / 255, (i + 1) >> 8, 0) } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 id;void main(){gl_FragColor=vec4(id.x,id.y/255.,0.,1.);}', side: THREE.DoubleSide }); });
    scene.add(engine.root);
    const target = new THREE.WebGLRenderTarget(size, size), data = new Uint8Array(size * size * 4), hits = new Map();
    const box = new THREE.Box3().setFromObject(engine.root), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, r * 4), N = 400;
    renderer.setClearColor(0, 0);
    for (let k = 0; k < N; k++) {
      if (k % 100 === 0) engine.pose(k * 1.87);
      const y = low + ((1 - low) * (2 * (N - k) - 1)) / (2 * N), a = k * 2.39996323, s = Math.sqrt(1 - y * y);
      cam.position.set(Math.cos(a) * s, y, Math.sin(a) * s).multiplyScalar(r * 2).add(c); cam.lookAt(c);
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
      const n = new Uint32Array(meshes.length + 1);
      for (let i = 0; i < data.length; i += 4) n[data[i] + (data[i + 1] << 8)]++;
      n.forEach((v, i) => { if (i && v) hits.set(i - 1, (hits.get(i - 1) ?? 0) + v); });
      if (k % 20 === 0) await new Promise((f) => setTimeout(f));
    }
    const seen = {}, all = {};
    meshes.forEach((m, i) => { const id = partOf(m); all[id] = (all[id] ?? 0) + 1; if (hits.has(i)) seen[id] = (seen[id] ?? 0) + hits.get(i); });
    return { seen, all, inside: inside ?? [] };
  }, model === 'car' ? -0.05 : -1); // the car stands on the floor: the camera cannot look at it from below
  console.log(`${model} never seen:`, Object.keys(all).filter((id) => !seen[id]).join(' '));
  console.log(`${model} least seen:`, Object.entries(seen).sort((a, b) => a[1] - b[1]).slice(0, 14).map((x) => x.join(' ')).join(', '));
  // About two pixels per picture is the hairline where two covers meet. The car also has openings at its tail and under the
  // sidepods; a glimpse of up to 20 of the 4 million pixels through them may stay dark.
  const most = model === 'car' ? 8000 : 800, wrong = inside.filter((id) => seen[id] > most);
  if (wrong.length) { bad = true; console.log('skipped but visible:', wrong.map((id) => `${id} ${seen[id]}`).join(', ')); }
}
await browser.close();
if (bad) process.exit(1);
