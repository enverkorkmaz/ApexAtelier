// Uncapped speed of the running app: node tools/speed.mjs "?model=v6" "?renderer=webgpu&fx=ao" ...
// SIZE=1920x1080 is optional. PLAIN=1 uses the graphics chip Chrome picks by itself.
import { chromium } from 'playwright-core';
const [w, h] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-webgpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', ...(process.env.PLAIN ? [] : ['--force_high_performance_gpu'])] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
for (const q of process.argv.slice(2)) {
  await page.goto(`http://127.0.0.1:5328/${q}`);
  await page.waitForFunction(() => window.__apex?.ready, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const fps = [];
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(1100); fps.push(await page.evaluate(() => window.__apex.fps)); }
  fps.sort((a, b) => a - b);
  console.log(`${w}x${h}`, q.padEnd(52), `${Math.round((fps[1] + fps[2]) / 2)} fps`);
}
await browser.close();
