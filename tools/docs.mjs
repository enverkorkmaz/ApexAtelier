// Retakes the README pictures into docs/, all or those named: node tools/docs.mjs [car tunnel ...]. Needs `npm run dev`.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
mkdirSync('docs', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const all = { x: 0, y: 0, width: 1600, height: 900 };
for (const [name, query, clip] of [
  ['car', '?deg=60&clean=1&steer=-6', { x: 20, y: 130, width: 1460, height: 700 }],
  ['open', '?deg=60&clean=1&body=0&view=engine', all],
  ['car-section', '?deg=60&clean=1&cut=middle', { x: 60, y: 240, width: 1480, height: 420 }],
  ['car-parts', '?deg=60&clean=1&explode=1', all],
  ['gearbox', '?deg=60&clean=1&body=0&housing=0&flame=0&view=gearbox', all],
  ['cockpit', '?deg=60&clean=1&view=cockpit', all],
  ['tunnel', '?tunnel=1&deg=60&clean=1', { x: 0, y: 60, width: 1600, height: 720 }],
  ['tunnel-app', '?tunnel=1&deg=60&lang=en', all],
  ['tunnel-pressure', '?tunnel=1&deg=60&clean=1&colour=press&view=hero', all],
  ['tunnel-tail', '?tunnel=1&deg=60&clean=1&colour=speed&smokeAt=0.88&view=rear', all],
  ['alone', '?deg=60&clean=1&part=steeringWheel&solo=1', { x: 200, y: 50, width: 1200, height: 800 }],
  ['place', '?deg=60&clean=1&part=gears&solo=1&place=1', { x: 200, y: 50, width: 1200, height: 800 }],
  ['engine', '?model=unit&deg=60&clean=1&view=hero', { x: 0, y: 70, width: 1480, height: 780 }],
  ['cooling', '?model=unit&deg=60&clean=1&view=cooling', { x: 60, y: 20, width: 1440, height: 830 }],
  ['section', '?model=v6&deg=70&clean=1&cut=across', { x: 0, y: 30, width: 1600, height: 840 }],
  ['battery', '?model=unit&deg=60&clean=1&flame=0&view=battery&housing=0&cooling=0', { x: 200, y: 60, width: 1200, height: 800 }],
  ['motor', '?model=unit&deg=60&clean=1&flame=0&view=motor&cut=middle&cooling=0', { x: 200, y: 50, width: 1200, height: 800 }],
  ['turbo', '?model=v6&deg=60&clean=1&flame=0&view=turbo', all],
  ['parts', '?model=unit&deg=60&clean=1&explode=1', { x: 20, y: 60, width: 1440, height: 840 }],
  ['app', '?model=v6&deg=285&lang=en&part=exhaustHeaders', all],
  ['cylinder', '?model=cylinder&deg=30&clean=1', { x: 400, y: 0, width: 800, height: 900 }],
]) {
  if (process.argv.length > 2 && !process.argv.includes(name)) continue;
  await page.goto(`http://127.0.0.1:5328/${query}`);
  await page.waitForFunction(() => window.__apex?.ready);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `docs/${name}.jpg`, type: 'jpeg', quality: 86, clip });
}
await browser.close();
