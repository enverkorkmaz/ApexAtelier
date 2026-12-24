// Takes pictures of the running app: node tools/look.mjs name "?view=hero&deg=60" [name query ...]
// Needs `npm run dev`. SIZE=1280x720 and FPS=1 are optional.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
const args = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
let bad = 0;
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { bad++; console.log(m.type(), m.text().slice(0, 900)); } });
page.on('pageerror', (e) => { bad++; console.log('pageerror', e.message); });
mkdirSync('shots', { recursive: true });
for (let i = 0; i < args.length; i += 2) {
  await page.goto(`http://127.0.0.1:5328/${args[i + 1]}`);
  await page.waitForFunction(() => window.__apex?.ready, null, { timeout: 60000 });
  await page.waitForTimeout(process.env.FPS ? 4500 : args[i + 1].includes('webgpu') ? 2500 : 900);
  await page.screenshot({ path: `shots/${args[i]}.png` });
  const info = await page.evaluate(() => {
    const { renderer } = window.__apex.studio, fps = Math.round(window.__apex.fps);
    if (renderer.backend) { const a = renderer.backend.device.adapterInfo; return { fps, gpu: `WebGPU ${a.vendor} ${a.architecture}` }; }
    const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
    return { fps, gpu: gl.getParameter(x.UNMASKED_RENDERER_WEBGL) };
  });
  console.log(args[i], JSON.stringify(info));
}
await browser.close();
process.exit(bad ? 1 : 0);
