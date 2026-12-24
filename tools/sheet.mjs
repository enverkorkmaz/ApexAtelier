// Puts pictures from shots/ side by side: node tools/sheet.mjs out columns width name[=label] ...
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const [out, cols, width, ...names] = process.argv.slice(2);
const cells = names.map((n) => { const [f, label = ''] = n.split('='); return `<figure><img src="data:image/png;base64,${readFileSync(`shots/${f}.png`).toString('base64')}"><figcaption>${label}</figcaption></figure>`; });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: cols * width, height: 100 } });
await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;background:#000;font:600 16px system-ui;color:#fff}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:10px;top:8px;text-shadow:0 0 4px #000}</style>${cells.join('')}`);
await page.screenshot({ path: `shots/${out}.png`, fullPage: true });
await browser.close();
