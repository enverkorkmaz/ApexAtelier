// Opens the solver's page in Chrome on the fast graphics chip.
import { chromium } from 'playwright-core';
import { execFile } from 'node:child_process';
/** The graphics chip's temperature, where nvidia-smi can tell it. */
const heat = () => new Promise((done) => execFile('nvidia-smi', ['--query-gpu=temperature.gpu', '--format=csv,noheader'], (bad, out) => done(bad ? 0 : Number(out))));
/** Waits while the chip is hot: a long run must not cook a laptop. */
const cool = async (most = 88) => { if (await heat() > most) for (let i = 0; i < 40 && await heat() > most - 5; i++) await new Promise((f) => setTimeout(f, 1500)); };
/** app: opens the app with this query instead, for the drawn car. */
export async function open(app = null) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-unsafe-webgpu', '--enable-dawn-features=disable_robustness'] });
  const page = await browser.newPage();
  page.on('console', (m) => console.log(m.text())); page.on('pageerror', (e) => console.log('error', e.message));
  await page.exposeFunction('cool', cool);
  page.setDefaultTimeout(0);
  // A run takes an hour; the dev server must not load the page anew because some file was saved meanwhile.
  await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, on() {} }), updateStyle = () => {}, removeStyle = () => {}, injectQuery = (u) => u;' }));
  await page.goto(`http://127.0.0.1:5328/${app ?? 'tools/tunnel/run.html'}`); await page.waitForFunction(() => window.ready ?? window.__apex?.ready);
  return { browser, page, close: () => browser.close() };
}
