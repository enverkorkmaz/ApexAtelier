// Makes the film of the app: node tools/film/make.mjs [step ...]. Needs `npm run dev`, ffmpeg, and Python with numpy and scipy.
// Steps, all by default: plan (when parts land, where labels point), picture, screen (the app's own controls), words, sound, join.
// Everything goes to shots/film. FPS=60 smoother, FPS=2 for a quick look; WORKERS=3 browsers side by side;
// CHROME=path uses that browser and draws on the processor. Delete shots/film/picture after changing film.js.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { CYLINDERS } from '../../src/core/v6.js';

const FPS = Number(process.env.FPS ?? 30), WORKERS = Number(process.env.WORKERS ?? 1), OUT = 'shots/film', APP = 'http://127.0.0.1:5328/';
if (FPS % 2) throw new Error('FPS must be even: two cuts fall on half seconds');
const LENGTH = 74 * FPS, SCREEN = [54 * FPS, 60.5 * FPS]; // frames; in between the app's own screen is filmed
const steps = process.argv.slice(2), wants = (step) => !steps.length || steps.includes(step);
const file = (dir, i, type) => `${OUT}/${dir}/${String(i).padStart(5, '0')}.${type}`;
const folder = (dir) => mkdirSync(`${OUT}/${dir}`, { recursive: true });
const run = (cmd, args) => new Promise((done, fail) => spawn(cmd, args, { stdio: 'inherit' }).on('error', fail).on('exit', (code) => (code ? fail(new Error(`${cmd} ended with ${code}`)) : done())));

const launch = () => chromium.launch(process.env.CHROME
  ? { executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
  : { channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });

/** Opens the app and hands the film what main.js keeps to itself: the hall, the frame loop and a few helpers. */
async function open(query, viewport, deviceScaleFactor = 1) {
  const browser = await launch(), page = await browser.newPage({ viewport, deviceScaleFactor });
  page.setDefaultTimeout(0);
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  // The dev server must not load the page anew because some file was saved meanwhile.
  await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const createHotContext = () => ({ accept() {}, dispose() {}, prune() {}, on() {} }), updateStyle = (id, css) => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); }, removeStyle = () => {}, injectQuery = (u) => u;' }));
  await page.route('**/src/view/main.js*', async (route) => {
    const response = await route.fetch(); let body = await response.text();
    for (const [from, to] of [
      ['window.__apex = { solo,', 'window.__apex = { hall, skipHidden, meshesOf, SCALE, solo,'],
      ['renderer.setAnimationLoop((now) => {', 'renderer.setAnimationLoop(window.__loop = (now) => {'],
    ]) { if (!body.includes(from)) throw new Error(`main.js no longer holds "${from}"`); body = body.replace(from, to); }
    await route.fulfill({ response, body });
  });
  await page.goto(APP + query);
  await page.waitForFunction(() => window.__apex?.ready);
  return { browser, page };
}
const loadFilm = (page) => page.evaluate(async (url) => { window.film = await import(url); await window.film.ready(); }, `${APP}tools/film/film.js`);

async function plan() {
  const { browser, page } = await open('?deg=400&clean=1', { width: 640, height: 360 });
  await loadFilm(page);
  const { spots, hits } = await page.evaluate(async ([url, fps]) => {
    const { LABELS } = await import(url), spots = {};
    for (const [a, b, id] of LABELS) for (let i = Math.floor(a * fps); i <= Math.ceil(b * fps); i++) (spots[i] ??= {})[id] = window.film.spot(id, i / fps);
    return { spots, hits: window.film.hits };
  }, [`${APP}tools/film/words.js`, FPS]);
  await browser.close();
  writeFileSync(`${OUT}/spots.json`, JSON.stringify(spots)); writeFileSync(`${OUT}/hits.json`, JSON.stringify(hits));
}

/** Browsers share the frames in pieces. Frames already there are kept, so a stopped run goes on where it was. */
async function picture() {
  folder('picture');
  const todo = Array.from({ length: LENGTH }, (_, i) => i).filter((i) => (i < SCREEN[0] || i >= SCREEN[1]) && !existsSync(file('picture', i, 'jpg')));
  let next = 0, made = 0;
  await Promise.all(Array.from({ length: Math.min(WORKERS, Math.ceil(todo.length / 45)) }, async () => {
    const { browser, page } = await open('?deg=400&clean=1', { width: 1920, height: 1080 });
    await loadFilm(page);
    for (let at = 0; next < todo.length;) {
      const piece = todo.slice(next, next += 45);
      for (const i of piece) {
        // The wheels add up their way, so the frames in between are posed but not drawn.
        const url = await page.evaluate(([from, i, fps]) => { for (let j = from; j < i; j++) window.film.pose(j / fps); window.film.frame(i / fps); return document.getElementById('view').toDataURL('image/jpeg', 0.95); }, [at, i, FPS]);
        at = i + 1;
        writeFileSync(file('picture', i, 'jpg'), Buffer.from(url.split(',')[1], 'base64'));
        if (++made % 100 === 0) console.log(`picture ${made} of ${todo.length}`);
      }
    }
    await browser.close();
  }));
}

const smooth = (x) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q); };
/** The app with its controls: click a part, cut the car open, take it apart. */
async function screen() {
  folder('screen');
  const { browser, page } = await open('?deg=400&view=hero&lang=en', { width: 1280, height: 720 }, 1.25);
  await page.evaluate(() => {
    window.__apex.studio.renderer.setAnimationLoop(null);
    const hand = document.createElement('div'); hand.id = 'hand';
    hand.style.cssText = 'position:fixed;left:0;top:0;z-index:99;pointer-events:none;filter:drop-shadow(0 2px 3px #000a)';
    hand.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l0 21 5.4-5 3.6 8.6 4-1.7-3.6-8.4 7.6-.6z" fill="#fff" stroke="#111" stroke-width="1.6"/></svg><i style="position:absolute;left:-17px;top:-17px;width:40px;height:40px;border:2.5px solid #ff6a2b;border-radius:50%;opacity:0"></i>';
    document.body.append(hand);
  });
  const place = (id) => page.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top + r.height / 2, r.width]; }, id);
  const set = (id, value, event) => page.evaluate(([id, value, event]) => { const e = document.getElementById(id); e.value = value; e.dispatchEvent(new Event(event, { bubbles: true })); }, [id, value, event]);
  const kind = await place('cutKind'), apart = await place('explode'), part = [800, 235]; // on the sidepod
  // Where the pointer is: [second, x, y]. The cut's own slider appears only with the cut.
  const path = [[0, 640, 420], [0.7, ...part], [1.9, ...part], [2.6, kind[0] + 60, kind[1]], [2.95, 0, 0], [4.3, 0, 0], [5, apart[0] + 6, apart[1]], [6.3, apart[0] + apart[2] - 8, apart[1]], [9, apart[0] + apart[2] - 8, apart[1]]];
  let clicked = false, cut = false, whole = false;
  for (let i = 0; i < SCREEN[1] - SCREEN[0]; i++) {
    const s = i / FPS;
    if (s >= 0.8 && !clicked) { clicked = true; await page.mouse.move(...part); await page.mouse.down(); await page.mouse.up(); }
    if (s >= 2.7 && !cut) {
      cut = true; await page.keyboard.press('Escape'); await set('cutKind', 'middle', 'change');
      const [x, y, wide] = await place('cutAt'); path[4] = [2.95, x + wide - 4, y]; path[5] = [4.3, x + wide / 2, y];
    }
    if (s >= 4.75 && !whole) { whole = true; await set('cutKind', 'none', 'change'); }
    if (whole) await set('explode', smooth((s - 5) / 1.3) * 0.9, 'input'); else if (cut) await set('cutAt', 1 - 0.5 * smooth((s - 2.95) / 1.35), 'input');
    let k = 0; while (k < path.length - 2 && s >= path[k + 1][0]) k++;
    const [a, b] = [path[k], path[k + 1]], u = smooth((s - a[0]) / (b[0] - a[0])), press = Math.max(0, ...[0.8, 2.7].map((at) => (s >= at ? 1 - (s - at) / 0.4 : 0)));
    await page.evaluate(([x, y, press, now]) => {
      const hand = document.getElementById('hand'), ring = hand.lastChild;
      hand.style.transform = `translate(${x}px,${y}px)`; ring.style.opacity = press; ring.style.transform = `scale(${1.5 - press})`;
      window.__apex.wake(); window.__apex.hall.touch(); window.__loop(now);
    }, [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, press, 1e6 + ((i + 1) * 1000) / FPS]);
    writeFileSync(file('screen', SCREEN[0] + i, 'jpg'), await page.screenshot({ type: 'jpeg', quality: 94 }));
  }
  await browser.close();
}

/** The words as see-through pictures, so that they can change without drawing the car again. */
async function words() {
  folder('words');
  const browser = await launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), spots = JSON.parse(readFileSync(`${OUT}/spots.json`));
  await page.setContent('<!doctype html><html><head></head><body></body></html>');
  await page.evaluate(async (code) => { window.words = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); window.words.start(); await document.fonts.ready; }, readFileSync(new URL('words.js', import.meta.url), 'utf8'));
  let was = null, last = null;
  for (let i = 0; i < LENGTH; i++) {
    const now = await page.evaluate(([t, s]) => { window.words.write(t, s); return document.body.innerHTML; }, [i / FPS, spots[i] ?? {}]);
    if (now !== was) { last = await page.screenshot({ omitBackground: true }); was = now; }
    writeFileSync(file('words', i, 'png'), last);
  }
  await browser.close();
}

async function sound() {
  writeFileSync(`${OUT}/firing.json`, JSON.stringify(CYLINDERS.map((c) => c.firesAt).sort((a, b) => a - b)));
  await run(process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3'), ['tools/film/sound.py', OUT]);
}

async function join() {
  const tv = 'out_color_matrix=bt709:out_range=tv', last = 'overlay=format=auto,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709';
  const from = (dir, type, i) => ['-framerate', `${FPS}`, '-start_number', `${i}`, '-i', `${OUT}/${dir}/%05d.${type}`];
  const part = (name, i, count, input, filter) => run('ffmpeg', ['-v', 'error', '-y', ...input, ...from('words', 'png', i), '-filter_complex', filter, '-frames:v', `${count}`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', `${OUT}/${name}.mp4`]);
  const car = (name, i, count) => part(name, i, count, from('picture', 'jpg', i), `[0]scale=1920:1080:${tv}[a];[a][1]${last}`);
  await car('part1', 0, SCREEN[0]);
  await part('part2', SCREEN[0], SCREEN[1] - SCREEN[0], ['-f', 'lavfi', '-i', `color=0x0d0e10:s=1920x1080:r=${FPS}`, ...from('screen', 'jpg', SCREEN[0])],
    `[1]scale=1600:900:${tv},pad=1604:904:2:2:color=0x3a3c40[u];[0][u]overlay=158:138[a];[a][2]${last}`);
  await car('part3', SCREEN[1], LENGTH - SCREEN[1]);
  writeFileSync(`${OUT}/parts.txt`, [1, 2, 3].map((n) => `file 'part${n}.mp4'\n`).join(''));
  await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${OUT}/parts.txt`, '-i', `${OUT}/sound.wav`, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', `${OUT}/apex-atelier.mp4`]);
  for (const n of [1, 2, 3]) rmSync(`${OUT}/part${n}.mp4`);
  console.log(`${OUT}/apex-atelier.mp4`);
}

mkdirSync(OUT, { recursive: true });
const rate = existsSync(`${OUT}/fps`) && readFileSync(`${OUT}/fps`, 'utf8');
if (rate && rate !== `${FPS}`) throw new Error(`${OUT} holds a film at ${rate} frames a second. Set FPS=${rate}, or delete the folder to start again.`);
writeFileSync(`${OUT}/fps`, `${FPS}`);
for (const [name, step] of Object.entries({ plan, picture, screen, words, sound, join })) if (wants(name)) { console.log(name); await step(); }
