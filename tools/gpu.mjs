// Drives the WebGPU trial: moving, selecting, taking apart, cutting, saving, and the fallback. Needs `npm run dev`.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const start = async (...args) => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', ...args] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('powerPreference') && problems.push(m.text().slice(0, 600)));
  page.on('pageerror', (e) => problems.push(e.message));
  const open = async (q) => { const t = Date.now(); await page.goto(`http://127.0.0.1:5328/${q}`); await page.waitForFunction(() => window.__apex?.ready, null, { timeout: 60000 }); return Date.now() - t; };
  return { browser, page, problems, open };
};
const { browser, page, problems, open } = await start('--enable-unsafe-webgpu');
const shot = async (name) => { await page.waitForTimeout(1500); await page.screenshot({ path: `shots/${name}.png` }); };
const R = '?renderer=webgpu&lang=tr&model=unit';
console.log('opens in', await open(R), 'ms');
assert.ok(await page.evaluate(() => window.__apex.studio.renderer.backend.isWebGPUBackend));
assert.equal(await page.getAttribute('#look', 'aria-pressed'), 'true');
await page.locator('#speed').fill('1');
await shot('m-play');
await page.click('#play');
await page.click('#list button[data-id=exhaustHeaders]');
await shot('m-select');
await page.keyboard.press('Escape');
await page.locator('#explode').fill('1');
await shot('m-explode');
await page.locator('#explode').fill('0');
await page.uncheck('#housing');
await shot('m-open');
await page.check('#housing');
for (const kind of ['across', 'bank', 'middle']) { await page.selectOption('#cutKind', kind); await shot(`m-${kind}`); assert.ok(await page.evaluate(() => window.__apex.section.crossed()) > 15); }
const mb = await page.evaluate(async () => {
  const buffer = await window.__apex.exportGlb(), { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().parseAsync(buffer, ''); let plain = 0, metal = 0;
  scene.traverse((o) => { if (o.isMesh) o.material.metalness > 0.5 ? metal++ : plain++; });
  return { mb: buffer.byteLength / 1e6, plain, metal };
});
console.log('glb', JSON.stringify(mb));
assert.ok(mb.metal > 100, 'saved model keeps its metals');
await page.selectOption('#cutKind', 'none');
await page.setViewportSize({ width: 1000, height: 800 });
await shot('m-resized');
await page.setViewportSize({ width: 1280, height: 720 });
await open(R.replace('unit', 'car'));
await shot('m-car');
for (const kind of ['through', 'middle', 'level']) { await page.selectOption('#cutKind', kind); await shot(`m-car-${kind}`); assert.ok(await page.evaluate(() => window.__apex.section.crossed()) > 15); }
await page.selectOption('#cutKind', 'none');
await page.uncheck('#bodywork'); await shot('m-car-open');
await open(`${R.replace('unit', 'cylinder')}&deg=30`);
await shot('m-cylinder');
await page.click('#look');
await page.waitForFunction(() => window.__apex?.ready && !window.__apex.studio.renderer.backend);
assert.deepEqual(problems, []);
await browser.close();

// A browser without WebGPU gets the standard view.
const old = await start('--disable-features=WebGPU', '--disable-webgpu');
await old.page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
await old.open(R);
assert.ok(!(await old.page.evaluate(() => window.__apex.studio.renderer.backend)));
assert.ok(await old.page.isDisabled('#look'));
assert.deepEqual(old.problems, []);
await old.browser.close();
console.log('ok');
