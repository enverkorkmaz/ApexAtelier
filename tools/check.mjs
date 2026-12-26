// Drives the running app like a person and checks the exported model. Needs `npm run dev`.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (e) => problems.push(e.message));
const open = async (q) => { await page.goto(`http://127.0.0.1:5328/${q}`); await page.waitForFunction(() => window.__apex?.ready); };
const deg = () => page.evaluate(() => window.__apex.state.deg);

await open('?lang=tr');
const a = await deg(); await page.waitForTimeout(400);
assert.notEqual(await deg(), a, 'plays on load');
await page.click('#play');
const b = await deg(); await page.waitForTimeout(300);
assert.equal(await deg(), b, 'pauses');
await page.click('#list button[data-id=rod]');
assert.match(await page.textContent('#card h2'), /Biyel/);
await page.click('#lang');
assert.match(await page.textContent('#card h2'), /Connecting rod/);
await page.keyboard.press('Escape');
assert.ok(await page.isHidden('#card'));
await open('?model=cylinder&deg=60&lang=en');
await page.mouse.click(585, 505);
assert.match(await page.textContent('#card h2'), /Crankshaft/, 'click on the model selects a part');
assert.ok(await page.isHidden('#cut'), 'section belongs to the V6');

// Opened with a frozen crank, the readouts under the model are filled without touching anything.
for (const model of ['cylinder', 'v6', 'unit', 'car']) {
  await open(`?model=${model}&deg=60&lang=en`); await page.waitForTimeout(700);
  const values = await page.locator('#live dd').allTextContents();
  assert.ok(values.length > 4 && values.every((v) => /\d/.test(v)), `${model} readouts: ${values}`);
}
// Sound: silent until asked for, then the note of the engine speed; it stops with the engine.
await open('?model=v6&lang=en&rpm=9000');
assert.equal(await page.evaluate(() => window.__apex.sound.hear()), null);
await page.click('#sound'); await page.waitForTimeout(1800);
const note = () => page.evaluate(() => { const { loud, step, tones } = window.__apex.sound.hear(); let k = 20; tones.forEach((v, i) => { if (i > 20 && v > tones[k]) k = i; }); return { loud, hz: k * step }; });
const tuned = ({ loud, hz }, rpm) => { const n = hz / (rpm / 40); assert.ok(loud > 0.01, `loud ${loud}`); assert.ok(Math.abs(n - Math.round(n)) < 0.05 && n > 0.9 && n < 4.1, `${hz} Hz at ${rpm} rpm`); console.log('sound', rpm, 'rpm', hz.toFixed(0), 'Hz', loud.toFixed(3)); };
tuned(await note(), 9000);
await page.locator('#rpm').fill('6000'); await page.waitForTimeout(1800);
tuned(await note(), 6000);
await page.click('#play'); await page.waitForTimeout(1200);
assert.ok((await note()).loud < 1e-3, 'silent while paused');

// Whole engine: sections, clicking through a cut, taking apart, switching models.
await open('?model=v6&deg=60&lang=en');
// Click the plenum wherever the camera shows it.
await page.mouse.click(...await page.evaluate(() => {
  const { engine, studio, THREE } = window.__apex, v = engine.root.localToWorld(new THREE.Vector3(0, 325, 60)).project(studio.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}));
assert.match(await page.textContent('#card h2'), /Plenum/);
await page.keyboard.press('Escape');
for (const kind of ['across', 'bank', 'middle']) {
  await page.selectOption('#cutKind', kind);
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => window.__apex.section.crossed()) > 15, `${kind} cuts through parts`);
}
await page.selectOption('#cutKind', 'none');
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.__apex.section.crossed()), 0);
await page.locator('#explode').fill('1');
await page.waitForTimeout(1500);
assert.ok(await page.evaluate(() => window.__apex.engine.parts.get('plenum')[0].group.position.y > 400));
for (const b of await page.locator('#list button').all()) { await b.click(); assert.ok(!(await page.isHidden('#card'))); }
await open('?model=unit&deg=60&lang=en');
assert.equal(await page.evaluate(() => window.__apex.MODEL), 'unit');
await page.mouse.click(...await page.evaluate(() => {
  const { engine, studio, THREE } = window.__apex, v = engine.root.localToWorld(new THREE.Vector3(60, 71, 690)).project(studio.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}));
assert.match(await page.textContent('#card h2'), /Battery case/);
await page.keyboard.press('Escape');
for (const kind of ['across', 'bank', 'middle']) {
  await page.selectOption('#cutKind', kind);
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => window.__apex.section.crossed()) > 15, `${kind} cuts through the power unit`);
}
await page.selectOption('#cutKind', 'none');
for (const b of await page.locator('#list button').all()) { await b.click(); assert.ok(!(await page.isHidden('#card'))); }
await page.click('#model button[data-model=cylinder]');
await page.waitForFunction(() => window.__apex?.ready && window.__apex.MODEL === 'cylinder');

// The whole car: the model that opens by itself, its own controls, sections, clicking the nose, taking apart.
await open('?deg=60&lang=en');
assert.equal(await page.evaluate(() => window.__apex.MODEL), 'car');
await page.mouse.click(...await page.evaluate(() => {
  const { engine, studio, THREE } = window.__apex, v = engine.root.localToWorld(new THREE.Vector3(60, 270, 2880)).project(studio.camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}));
assert.match(await page.textContent('#card h2'), /Nose/);
await page.keyboard.press('Escape');
const find = (name) => page.evaluate((n) => { let o; window.__apex.engine.root.traverse((q) => { if (q.name === n) o ??= q; }); o.updateWorldMatrix(true, false); return o.matrixWorld.toArray(); }, name);
const moved = async (name, act) => { const a = await find(name); await act(); await page.waitForTimeout(1300); assert.notDeepEqual(await find(name), a, `${name} moves`); };
await page.click('#play'); await page.waitForTimeout(200);
await moved('tyre', () => page.locator('#steer').fill('1'));
await moved('upright', () => page.locator('#travel').fill('1'));
await moved('rearFlaps', () => page.check('#straight'));
await moved('selector:1-3', () => page.selectOption('#gear', '1'));
assert.match(await page.textContent('#live'), /km\/h/);
await page.uncheck('#bodywork');
assert.equal(await page.evaluate(() => window.__apex.engine.parts.get('nose')[0].group.visible), false);
await page.check('#bodywork');
for (const kind of ['through', 'middle', 'level']) {
  await page.selectOption('#cutKind', kind); await page.waitForTimeout(600);
  assert.ok(await page.evaluate(() => window.__apex.section.crossed()) > 15, `${kind} cuts through the car`);
}
await page.selectOption('#cutKind', 'none');
await page.locator('#explode').fill('1'); await page.waitForTimeout(1500);
assert.ok(await page.evaluate(() => window.__apex.engine.parts.get('engineCover')[0].group.position.y > 900));
await page.locator('#explode').fill('0'); await page.waitForTimeout(1500);
for (const b of await page.locator('#list button').all()) { await b.click(); assert.ok(!(await page.isHidden('#card'))); }

// The wind tunnel: smoke that moves, pressure colours, both wing positions, and a way back that leaves everything as it was.
await open('?lang=en&body=0'); await page.click('#play');
const place = () => page.evaluate(() => { const { studio, state } = window.__apex; return { eye: studio.camera.position.toArray().map((v) => +v.toFixed(3)), explode: state.explode, steer: state.steer, body: document.getElementById('bodywork').checked }; });
await page.locator('#steer').fill('0.5'); await page.waitForTimeout(1200);
const home = await place(), looks = () => page.evaluate(() => { const list = []; window.__apex.engine.root.traverse((o) => o.isMesh && list.push(o.material.uuid)); return list.join(); }), dressed = await looks();
await page.click('#tunnel'); await page.waitForFunction(() => window.__apex.tunnel?.on); await page.waitForTimeout(800);
assert.ok(await page.isHidden('#rpm') && await page.isVisible('#airSpeed') && await page.isVisible('#airNote'), 'the tunnel has its own controls');
const newtons = async (k) => Number((await page.locator('#live dd').nth(k).textContent()).split(' N')[0].replace(/,/g, ''));
const [drag, press] = [await newtons(0), await newtons(1)];
await page.locator('#airSpeed').fill('125'); await page.waitForTimeout(300);
assert.ok(Math.abs(await newtons(0) / drag - 0.25) < 0.01, 'a quarter of the drag at half the speed');
await page.locator('#airSpeed').fill('250');
await page.check('#straight'); await page.waitForFunction(() => window.__apex.tunnel.name === 'straight'); await page.waitForTimeout(300);
assert.ok(await newtons(0) < drag && await newtons(1) < press, 'the straight position takes drag and downforce away');
await page.uncheck('#straight');
const seen = async () => (await page.screenshot({ clip: { x: 60, y: 100, width: 1100, height: 420 } })).toString('base64');
const differ = (a, b) => page.evaluate(async (images) => { const [p, q] = await Promise.all(images.map(async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; })); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) > 25) n++; return n; }, [a, b]);
await page.waitForTimeout(1500);
const rest = await seen(); await page.locator('#smokePlace').fill('0.9'); await page.waitForTimeout(500);
assert.ok(await differ(rest, await seen()) > 5000, 'the smoke follows its slider');
await page.selectOption('#smokeKind', 'level'); await page.selectOption('#airColour', 'press'); await page.waitForTimeout(500);
assert.notEqual(await looks(), dressed, 'the skin shows the pressure'); assert.ok(await page.isVisible('#airScale'));
await page.selectOption('#airColour', 'smoke');
await page.click('#play'); await page.waitForTimeout(300); const one = await seen(); await page.waitForTimeout(300);
assert.ok(await differ(one, await seen()) > 1000, 'the smoke flows'); await page.click('#play');
await page.click('#tunnel'); await page.waitForTimeout(1200);
assert.deepEqual(await place(), home, 'back from the tunnel'); assert.equal(await looks(), dressed, 'with its own finishes');

// The burn must really show cut open, without housings and in the single cylinder. A closed engine shows no fire: one lid lights up, in a cool colour.
for (const [q, closed] of [['?model=v6&deg=60&lang=en&clean=1&cut=across'], ['?model=v6&deg=60&lang=en&clean=1&housing=0'], ['?model=cylinder&deg=30&lang=en&clean=1'], ['?model=v6&deg=285&lang=en&clean=1', true], ['?model=unit&deg=285&lang=en&clean=1&cooling=0', true], ['?model=car&deg=285&lang=en&clean=1&body=0&cooling=0', true]]) {
  const shot = async (extra) => { await open(q + extra); await page.waitForTimeout(500); return (await page.screenshot()).toString('base64'); };
  const pair = [await shot(''), await shot('&flame=0')];
  const [fire, cool] = await page.evaluate(async ([images, shut]) => {
    const [a, b] = await Promise.all(images.map(async (s) => {
      const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode();
      const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0);
      return c.getImageData(0, 0, i.width, i.height).data;
    }));
    let n = 0, m = 0;
    for (let i = 0; i < a.length; i += 4) { const red = a[i] - b[i], blue = a[i + 2] - b[i + 2]; if (shut ? red > blue + 4 : red > 40 && a[i] > a[i + 2] + 30) n++; if (a[i + 2] - b[i + 2] > 12 && a[i + 2] >= a[i]) m++; }
    return [n, m];
  }, [pair, Boolean(closed)]);
  console.log('flame', q, fire, 'fire pixels', cool, 'lid pixels');
  if (closed) { assert.ok(fire < 5, `no fire outside in ${q}`); assert.ok(cool > 40, `a lid lights up in ${q}`); }
  else assert.ok(fire > 800, `flame visible in ${q}`);
}

// One part alone, in every model: nothing else is drawn, it keeps moving, it can be cut, and the way back leaves everything as it was.
const COUNT = { cylinder: { piston: 1, intakeValves: 2, rod: 1 }, v6: { piston: 6, intakeValves: 12, gearTrain: 1, exhaustHeaders: 1, camshafts: 4 }, unit: { rod: 6, radiators: 2, batteryCase: 1 }, car: { tyres: 4, brakes: 4, sidepods: 2, nose: 1, gears: 1, turboShaft: 1 } };
for (const [model, parts] of Object.entries(COUNT)) {
  await open(`?model=${model}&deg=60&lang=en${model === 'car' ? '&body=0' : ''}`);
  const still = () => page.evaluate(() => { const { studio, engine, solo, section } = window.__apex, c = studio.camera, k = studio.key; const masks = []; engine.root.traverse((o) => { if (o.isMesh && !o.userData.aid) masks.push(`${o.layers.mask}${o.parent.visible ? '' : 'x'}`); }); return { at: [...c.position.toArray(), ...studio.controls.target.toArray(), ...k.position.toArray(), k.angle, studio.scene.environmentIntensity].map((v) => +v.toFixed(3)), camera: c.layers.mask, masks: masks.join(), on: solo.on, cut: Boolean(section?.active()) }; });
  if (model !== 'cylinder') { await page.selectOption('#cutKind', 'middle'); await page.waitForTimeout(500); }
  const was = await still(), first = Object.keys(parts)[0];
  await page.click(`#list button[data-id=${first}]`); await page.click('#alone');
  assert.ok(await page.isHidden('#explode'), 'controls for the whole model are away');
  for (const [id, count] of Object.entries(parts)) {
    await page.click(`#list button[data-id=${id}]`); await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const { solo, studio, engine, THREE } = window.__apex, cam = studio.camera, v = new THREE.Vector3(), b = new THREE.Box2(); let strangers = 0;
      engine.root.traverse((o) => { if (o.isMesh && !solo.has(o) && !o.userData.aid && o.layers.test(cam.layers)) strangers++; });
      for (const m of solo.meshes()) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 7) b.expandByPoint(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).project(cam)); }
      return { id: solo.id, count: solo.count, strangers, box: [b.min.x, b.max.x, b.min.y, b.max.y] };
    });
    assert.deepEqual([r.id, r.count, r.strangers], [id, count, 0], `${model} ${id} alone`);
    assert.ok(r.box[0] > -0.9 && r.box[1] < 0.6 && r.box[2] > -0.75 && r.box[3] < 0.92, `${model} ${id} fits the free part of the window: ${r.box}`);
    assert.equal(await page.locator('#allOf').count(), count > 1 ? 1 : 0);
  }
  if (model !== 'cylinder') {
    for (const kind of ['middle', model === 'car' ? 'through' : 'across']) { await page.selectOption('#cutKind', kind); await page.waitForTimeout(400); const n = await page.evaluate(() => window.__apex.section.crossed()); assert.ok(n > 0, `${model} ${kind} cuts the part alone`); }
    await page.selectOption('#cutKind', 'none');
  }
  await page.click('#where'); await page.waitForTimeout(300);
  assert.ok(await page.isHidden('#cut') && await page.evaluate(() => window.__apex.solo.placed), 'shown in its place');
  await page.click('#where'); await page.click('#next');
  assert.notEqual(await page.evaluate(() => window.__apex.solo.id), Object.keys(parts).at(-1), 'next part');
  await page.click('#previous');
  assert.equal(await page.evaluate(() => window.__apex.solo.id), Object.keys(parts).at(-1), 'previous part');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  assert.deepEqual(await still(), was, `${model}: everything is back`);
  assert.ok(!(await page.isHidden('#card')), 'the card stays');
  await page.keyboard.press('Escape'); assert.ok(await page.isHidden('#card'));
}
await open('?model=v6&deg=60&part=piston&solo=1&all=1&lang=tr');
assert.equal(await page.textContent('#allOf'), 'Birini göster');
await page.click('#allOf'); assert.equal(await page.textContent('#allOf'), 'Hepsini göster (6)');
const height = () => page.evaluate(() => window.__apex.solo.meshes()[0].getWorldPosition(new window.__apex.THREE.Vector3()).y);
const y = await height(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300);
assert.notEqual(await height(), y, 'a part alone still moves with the crank');

for (const [model, low, high] of [['cylinder', 0.35, 0.45], ['v6', 0.42, 0.52], ['unit', 0.45, 0.57], ['car', 0.95, 1.2]]) {
  await open(`?model=${model}&deg=60&lang=en${model === 'cylinder' ? '' : '' + (model === 'car' ? '&cut=middle' : '&cut=across')}`);
  const glb = await page.evaluate(async () => {
    const buffer = await window.__apex.exportGlb();
    const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const { scene } = await new GLTFLoader().parseAsync(buffer, '');
    const { THREE } = window.__apex, size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
    const names = new Set(); let meshes = 0;
    scene.traverse((o) => { names.add(o.name); meshes += o.isMesh ? 1 : 0; });
    const parts = [...window.__apex.engine.parts.keys()];
    return { size: size.toArray(), meshes, mb: buffer.byteLength / 1e6, missing: parts.filter((p) => ![...names].some((n) => n.startsWith(p))) };
  });
  assert.deepEqual(glb.missing, []);
  assert.ok(glb.size[1] > low && glb.size[1] < high, `height in metres ${glb.size}`);
  console.log(model, 'glb', glb.meshes, 'meshes', glb.size.map((v) => v.toFixed(3)).join(' x '), 'm', glb.mb.toFixed(1), 'MB');
}

for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const q of ['?model=car', '?model=car&cut=middle', '?model=car&body=0', '?tunnel=1', '?tunnel=1&smoke=all', '?tunnel=1&colour=press', '?model=car&part=gears&solo=1', '?model=car&part=gears&solo=1&place=1', '?model=unit', '?model=unit&cut=across', '?model=unit&cut=middle', '?model=v6', '?model=v6&cut=bank', '?model=v6&view=turbo&cut=middle', '?model=v6&explode=1', '?model=cylinder']) {
    await open(q);
    await page.waitForTimeout(5000);
    const r = await page.evaluate(() => ({ fps: Math.round(window.__apex.fps), calls: window.__apex.studio.renderer.info.render.calls }));
    console.log(`${w}x${h} ${q}`, r.fps, 'fps', r.calls, 'draws');
  }
}
assert.deepEqual(problems, []);
await browser.close();
console.log('ok');
