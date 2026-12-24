// Retakes the README pictures into docs/. Needs `npm run dev`.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('docs', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const all = { x: 0, y: 0, width: 1600, height: 900 };
for (const [name, query, clip] of [
  ['engine', '?deg=60&clean=1&view=hero', { x: 170, y: 110, width: 1180, height: 790 }],
  ['section', '?deg=70&clean=1&cut=across', { x: 0, y: 60, width: 1600, height: 840 }],
  ['turbo', '?deg=60&clean=1&flame=0&view=turbo', all],
  ['parts', '?deg=60&clean=1&explode=1', { x: 180, y: 90, width: 1190, height: 810 }],
  ['app', '?deg=60&lang=en&part=exhaustHeaders', all],
  ['cylinder', '?model=cylinder&deg=30&clean=1', { x: 400, y: 0, width: 800, height: 900 }],
]) {
  await page.goto(`http://127.0.0.1:5328/${query}`);
  await page.waitForFunction(() => window.__apex?.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/${name}.jpg`, type: 'jpeg', quality: 86, clip });
}
await browser.close();
