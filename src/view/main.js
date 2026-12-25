import * as THREE from 'three';
import { buildStudio } from './studio.js';
import { buildEngine } from './engine.js';
import { v6Steps } from './v6.js';
import { compactSteps } from './compact.js';
import { startLights } from './loading.js';
import { nearFirst } from './order.js';
import { createSection } from './section.js';
import { MATERIALS, highlighted } from './materials.js';
import { partsFor } from '../core/parts.js';
import { CYLINDERS, FIRING_ORDER, cycleAngle, turboRpm } from '../core/v6.js';
import { motorRpm, crankTorque } from '../core/ers.js';
import * as K from '../core/kinematics.js';

const query = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const TEXT = {
  subtitle: ['2026 Formula 1 power unit', '2026 Formula 1 güç ünitesi'],
  unit: ['Whole power unit', 'Tüm güç ünitesi'], v6: ['V6 engine', 'V6 motor'], cylinder: ['One cylinder', 'Tek silindir'],
  section: ['Section', 'Kesit'], cutNone: ['Off', 'Kapalı'], cutAcross: ['Across the engine', 'Enine'], cutBank: ['Along the right bank', 'Sağ sıra boyunca'], cutMiddle: ['Down the middle', 'Ortadan boyuna'],
  firing: ['Cylinder', 'Silindir'], turbo: ['Turbo, shown at', 'Turbo, gösterilen'], flow: ['Fuel flow, FIA limit', 'Yakıt akışı, FIA sınırı'],
  motor: ['Electric motor', 'Elektrik motoru'], boost: ['Electric torque at the crank, limit', 'Kranktaki elektrik torku, sınır'],
  crankTurn: ['Crank angle', 'Krank açısı'], meanSpeed: ['Mean piston speed', 'Ortalama piston hızı'], peak: ['Peak piston acceleration', 'En yüksek piston ivmesi'],
  look: ['New view (trial)', 'Yeni görüntü (deneme)'], noLook: ['New view: no WebGPU here', 'Yeni görüntü: WebGPU yok'],
  export: ['Save 3D model (GLB)', '3B modeli kaydet (GLB)'],
  rpm: ['Engine speed', 'Motor devri'], slow: ['Playback', 'Oynatma'], explode: ['Take apart', 'Parçala'],
  housing: ['Show housings', 'Gövdeyi göster'], cooling: ['Show cooling', 'Soğutmayı göster'], flame: ['Show combustion', 'Yanmayı göster'],
  play: ['Play', 'Oynat'], pause: ['Pause', 'Durdur'], slower: ['slower', 'yavaş'],
  intake: ['Intake', 'Emme'], compression: ['Compression', 'Sıkıştırma'], power: ['Power', 'Ateşleme'], exhaust: ['Exhaust', 'Egzoz'],
  crank: ['Crank angle', 'Krank açısı'], speed: ['Piston speed', 'Piston hızı'], accel: ['Piston acceleration', 'Piston ivmesi'],
  volume: ['Cylinder volume', 'Silindir hacmi'], inLift: ['Intake valve', 'Emme supabı'], exLift: ['Exhaust valve', 'Egzoz supabı'],
  fuel: ['Fuel per cycle, FIA limit', 'Çevrim başına yakıt, FIA sınırı'],
  fia: ['FIA rule', 'FIA kuralı'], calc: ['Calculated', 'Hesaplandı'], rep: ['Representative', 'Temsili'], chosen: ['Chosen here. FIA limit:', 'Bizim seçimimiz. FIA sınırı:'], close: ['Close', 'Kapat'],
};
let lang = (query.get('lang') ?? localStorage.getItem('lang') ?? navigator.language).startsWith('tr') ? 1 : 0;
const t = (k) => TEXT[k][lang];
const number = (s) => (lang ? s.replace(/(\d)\.(\d)/g, '$1,$2') : s);
const fmt = (v, d = 0) => v.toLocaleString(lang ? 'tr-TR' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });

const loading = startLights(lang, query.has('clean'));
await loading.step('studio');
// ?renderer=webgpu is a trial of the newer renderer; ?fx= picks its effects (base, ao, ssr, bloom).
// Without WebGPU the standard view opens instead.
const wanted = query.get('renderer') === 'webgpu', able = await navigator.gpu?.requestAdapter().catch(() => null);
const gpu = wanted && able ? await import('./gpu/studio.js') : null;
const studio = await (gpu?.buildStudio ?? buildStudio)($('view'), { still: query.has('deg'), footer: query.has('clean') ? 0 : 150, fx: query.get('fx') ?? 'all' });
const { scene, camera, controls, renderer } = studio;
// Shaders take seconds to compile. The graphics driver does that by itself while the shapes are built below.
if (!gpu) {
  const early = new THREE.Group(), speck = new THREE.PlaneGeometry();
  for (const m of Object.values(MATERIALS)) early.add(new THREE.Mesh(speck, m));
  early.add(new THREE.PointLight()); // the burn's; shaders are made for a set number of lamps
  renderer.compile(early, camera, scene);
  renderer.getContext().flush();
}
// 'unit' is the engine with its electric side; 'v6' the engine alone.
const MODEL = ['cylinder', 'v6'].find((m) => m === query.get('model')) ?? 'unit', WHOLE = MODEL !== 'cylinder', UNIT = MODEL === 'unit';
const PARTS = partsFor(MODEL);
const engine = WHOLE ? await loading.run(v6Steps({ electric: UNIT })) : buildEngine();
await loading.run(compactSteps(engine.root));
const SCALE = WHOLE ? 0.006 : 0.01; // mm to scene units
engine.root.scale.setScalar(SCALE);
if (WHOLE) engine.root.position.set(0, 0.1, UNIT ? -1 : 0.95); // centre the long engine over the turntable
if (WHOLE) studio.floor.position.y = UNIT ? -0.46 : -0.42;
const clip = gpu?.adopt(engine.root);
if (clip) { scene.add(clip); clip.add(engine.root); } else scene.add(engine.root);
engine.pose(0);
scene.updateMatrixWorld(true);
const section = WHOLE ? createSection(engine.root, SCALE, gpu && { clip, toNode: gpu.toNode, stencil: gpu.toStencil }) : null;

// ?deg= freezes the crank, ?explode=, ?part=, ?view= and ?clean=1 make repeatable pictures.
const state = {
  deg: Number(query.get('deg') ?? 400), playing: false, rpm: Number(query.get('rpm') ?? 10500),
  explode: Number(query.get('explode') ?? 0), selected: null,
};
const startPlaying = !query.has('deg');
const VIEWS = UNIT ? {
  hero: [[10.2, 4.0, 7.6], [0, 0.62, 0]], front: [[0, 2.4, 13], [0, 0.7, 0]], cross: [[2.6, 3.0, 10.4], [0, 0.55, 0.4]], rear: [[-7.6, 4.2, -10.4], [0, 0.8, -0.4]],
  top: [[0.01, 15, 3.4], [0, 0.4, 0]], side: [[14, 1.8, 0.1], [0, 0.75, 0.05]], bank: [[-9.2, 9.4, 5.2], [0.4, 0.4, 0]],
  battery: [[5.4, 4.4, 7.6], [0, 0, 1.9]], motor: [[3.3, 0.85, 0.98], [0, 0.1, 0.98]],
  cooling: [[6.6, 4.6, -9.2], [0.5, 0.6, 0.6]],
} : WHOLE ? {
  hero: [[6.1, 3.1, 7.5], [0.05, 0.92, 0.15]], front: [[0, 1.6, 11], [0, 0.95, 0]], cross: [[0.9, 2.1, 8.4], [0, 0.95, 0]], rear: [[-6.2, 3.4, -8.6], [0, 1.0, -0.3]],
  turbo: [[3.4, 2.5, -5.4], [0, 1.15, -1.25]], header: [[5.4, 0.5, 1.8], [0.9, 0.7, 0.2]], top: [[0.01, 12, 3], [0, 1, 0]],
  gears: [[1.6, 2.4, 6.4], [0, 0.95, 2.2]], side: [[11.5, 1.4, 0], [0, 1.0, 0]], bank: [[-7.2, 8.4, 3.4], [0.5, 0.45, 0.2]],
} : {
  hero: [[6.3, 3.5, 9.4], [0, 1.42, 0]], front: [[0, 1.6, 10], [0, 1.35, 0]],
  crown: [[1.6, 3.1, 2.7], [0, 1.72, 0]], train: [[2.6, 4.1, 3.6], [0, 2.75, 0]], crank: [[2.6, 0.7, 3.4], [0, 0.35, 0]],
  chamber: [[0.9, 1.75, 2.6], [0, 1.8, 0]],
};
const view = VIEWS[query.get('view')] ?? VIEWS.hero;
function lookAt([from, to]) {
  camera.position.set(...from);
  controls.target.set(...to);
  // Tall or narrow windows need more distance to keep the engine in frame.
  if (camera.aspect < 1.5) camera.position.sub(controls.target).multiplyScalar(1.5 / camera.aspect).add(controls.target);
  if (pulled) { const p = pulled; pulled = 0; pullBack(p); }
}
let pulled = 0;
lookAt(view);
if (query.has('clean')) document.body.classList.add('clean');

const HOUSING = WHOLE ? ['block', 'head', 'liner', 'seats', 'crankcase', 'camCovers', 'coilCovers', 'sideFrames', 'mounts', 'frontCover', 'wiring', 'waterPumps', 'oilPumps', 'valveAir', 'throttles', 'plenum', 'intakeRunners', 'airSprings', ...(UNIT ? ['mguHousing', 'batteryCase'] : [])] : ['block', 'head', 'liner', 'seats'];
// Nobody can see these while the housings are on and together, so they are skipped then. tools/hidden.mjs checks the list.
const INSIDE = WHOLE ? ['piston', 'rings', 'pistonPin', 'bearings', 'liner', 'seats', 'intakeValves', 'exhaustValves', 'airSprings', 'fingers', 'sparkPlug',
  ...(UNIT ? ['mguGears', 'mguRotor', 'mguStator', 'batteryCells', 'batteryBoards', 'powerElectronics', 'hvSafety', 'dcdc'] : [])] : [];
// The coolers stand in front of the engine's sides, so they can be put away.
const COOLING = UNIT ? ['chargeCoolers', 'radiators', 'ersCoolers', 'oilCoolers', 'oilTank', 'coolantTank'] : [];
const groupsOf = (id) => engine.parts.get(id).map((p) => p.group);
const meshesOf = (id) => groupsOf(id).flatMap((g) => { const m = []; g.traverse((o) => o.isMesh && !o.userData.aid && m.push(o)); return m; });

const INNER = 1, shade = studio.key.shadow; // drawing layer of the inside parts
for (const id of INSIDE) for (const m of meshesOf(id)) m.layers.set(INNER);
const shell = new THREE.Box3().setFromObject(engine.root);
// The lamp needs a layer of its own (2, unused), or it would follow the camera's.
shade.camera.layers.enable(2);
shade.autoUpdate = false;
function skipHidden(closed) {
  const see = (layers, on) => { const was = layers.mask; if (on) layers.enable(INNER); else layers.disable(INNER); return layers.mask !== was; };
  see(camera.layers, !closed || shell.containsPoint(camera.position));
  return see(shade.camera.layers, !closed);
}

function select(id) {
  if (state.selected) for (const m of meshesOf(state.selected)) m.material = m.userData.own;
  state.selected = id;
  if (id) for (const m of meshesOf(id)) { m.userData.own = m.material; m.material = gpu ? gpu.toNode(highlighted(m.userData.metal)) : highlighted(m.material); }
  drawCard();
  for (const b of $('list').children) b.setAttribute('aria-pressed', b.dataset.id === id);
}
function el(tag, text, props = {}) {
  const e = Object.assign(document.createElement(tag), props);
  if (text != null) e.textContent = text;
  return e;
}
function drawCard() {
  const card = $('card'), p = PARTS.find((x) => x.id === state.selected);
  card.hidden = !p;
  if (!p) return;
  const close = el('button', '×', { className: 'close', onclick: () => select(null) });
  close.setAttribute('aria-label', t('close'));
  const table = el('table');
  for (const f of p.facts) {
    const row = table.insertRow(), a = row.insertCell(), b = row.insertCell();
    a.textContent = f[lang];
    const tag = el('small', f[4] ? `${t('chosen')} ${number(f[4])}` : t(f[3]));
    if (f[4]) tag.dataset.limit = '';
    tag.dataset.k = f[3];
    a.append(tag);
    b.textContent = Array.isArray(f[2]) ? f[2][lang] : number(f[2]);
  }
  card.replaceChildren(close, el('h2', p.name[lang]), el('p', p.text[lang]), table);
}
// Bottom strip: the four strokes for one cylinder, the firing order for the whole engine.
function drawCycle() {
  const cells = WHOLE
    ? FIRING_ORDER.map((id, i) => {
      const from = CYLINDERS[id - 1].firesAt, next = FIRING_ORDER[i + 1];
      return { key: String(id), text: `${t('firing')} ${id}`, size: (next ? CYLINDERS[next - 1].firesAt : 720 + CYLINDERS[FIRING_ORDER[0] - 1].firesAt) - from };
    })
    : ['intake', 'compression', 'power', 'exhaust'].map((k) => ({ key: k, text: t(k), size: 180 }));
  $('cycle').style.gridTemplateColumns = cells.map((c) => `minmax(0,${c.size}fr)`).join(' ');
  const cursor = el('i', null, { id: 'cursor' });
  $('cycle').replaceChildren(...cells.map((c) => { const d = el('div', c.text, { className: 'stroke' }); d.dataset.s = c.key; return d; }), cursor);
  strokes = [...document.querySelectorAll('.stroke')];
}
const live = {};
let strokes = [], written = 0;
const write = (e, text) => { if (e.textContent !== text) e.textContent = text; };
function drawText() {
  document.documentElement.lang = lang ? 'tr' : 'en';
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  drawCycle();
  for (const b of $('model').children) b.setAttribute('aria-pressed', b.dataset.model === MODEL);
  $('look').textContent = t(able ? 'look' : 'noLook');
  $('lang').textContent = lang ? 'English' : 'Türkçe';
  $('play').textContent = t(state.playing ? 'pause' : 'play');
  $('list').replaceChildren(...PARTS.map((p) => {
    const b = el('button', p.name[lang], { onclick: () => select(state.selected === p.id ? null : p.id) });
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', state.selected === p.id);
    return b;
  }));
  $('live').replaceChildren(...(WHOLE ? ['crankTurn', 'meanSpeed', 'peak', 'turbo', 'flow', ...(UNIT ? ['motor', 'boost'] : [])] : ['crank', 'speed', 'accel', 'volume', 'inLift', 'exLift', 'fuel']).map((k) => {
    const d = el('div');
    live[k] = el('dd');
    d.append(el('dt', t(k)), live[k]);
    return d;
  }));
  drawCard();
}

// Playback runs from 0.1 to 1.5 cycles per second whatever the engine speed, so it is always slow motion.
const cyclesPerSecond = () => 0.1 * 15 ** Number($('speed').value);
function drawLive(now) {
  const { deg } = state;
  // Numbers that run faster than ten times a second cannot be read; the marker below still moves every frame.
  const fresh = !state.playing || now - written > 100;
  if (fresh) { written = now; drawNumbers(K.wrap(deg)); }
  let on, at;
  if (WHOLE) {
    on = String(FIRING_ORDER.reduce((best, id) => (cycleAngle(id, deg) < cycleAngle(best, deg) ? id : best)));
    at = K.wrap(deg - CYLINDERS[FIRING_ORDER[0] - 1].firesAt) / 720;
  } else {
    on = K.strokeName(deg);
    at = K.wrap(deg - 360) / 720;
  }
  for (const e of strokes) e.classList.toggle('on', e.dataset.s === on);
  $('cursor').style.left = `${at * 100}%`;
}
function drawNumbers(a) {
  const { deg, rpm } = state, turns = lang ? 'dev/dk' : 'rpm';
  if (WHOLE) {
    write(live.crankTurn, `${fmt(a)}°`);
    write(live.meanSpeed, `${fmt(K.meanPistonSpeed(rpm), 1)} m/s`);
    write(live.peak, `${fmt(Math.abs(K.pistonAcceleration(0, rpm)) / 9.80665)} g`);
    write(live.turbo, `${fmt(turboRpm(rpm))} ${turns}`);
    write(live.flow, `${fmt(K.fuelEnergyFlow(rpm))} MJ/${lang ? 'sa' : 'h'}`);
    if (UNIT) {
      write(live.motor, `${fmt(motorRpm(rpm))} ${turns}`);
      write(live.boost, `${fmt(crankTorque(rpm))} Nm`);
    }
  } else {
    write(live.crank, `${fmt(a)}°`);
    write(live.speed, `${fmt(Math.abs(K.pistonVelocity(deg, rpm)), 1)} m/s`);
    write(live.accel, `${fmt(Math.abs(K.pistonAcceleration(deg, rpm)) / 9.80665)} g`);
    write(live.volume, `${fmt(K.cylinderVolume(deg), 1)} cc`);
    write(live.inLift, `${fmt(K.valveLift('intake', deg), 1)} mm`);
    write(live.exLift, `${fmt(K.valveLift('exhaust', deg), 1)} mm`);
    write(live.fuel, `${fmt(K.fuelEnergyPerCycle(rpm), 2)} kJ`);
  }
  write($('rpmOut'), `${fmt(rpm)} ${turns}`);
  write($('speedOut'), `${fmt(rpm / 120 / cyclesPerSecond())}× ${t('slower')}`);
}

$('look').disabled = !able;
$('look').setAttribute('aria-pressed', !!gpu);
$('look').onclick = () => { location.search = new URLSearchParams({ model: MODEL, ...(!gpu && { renderer: 'webgpu' }) }); };
$('lang').onclick = () => { lang = 1 - lang; localStorage.setItem('lang', lang ? 'tr' : 'en'); drawText(); };
const toggle = () => { state.playing = !state.playing; $('play').textContent = t(state.playing ? 'pause' : 'play'); };
$('play').onclick = toggle;
$('rpm').value = state.rpm;
$('rpm').oninput = (e) => { state.rpm = Number(e.target.value); };
$('explode').value = state.explode;
$('explode').oninput = (e) => { state.explode = Number(e.target.value); };
const housing = () => { for (const id of HOUSING) for (const g of groupsOf(id)) g.visible = $('housing').checked; };
$('housing').checked = query.get('housing') !== '0';
$('housing').onchange = housing;
const cooling = () => { for (const id of COOLING) for (const g of groupsOf(id)) g.visible = $('cooling').checked; };
$('cooling').parentElement.hidden = !UNIT;
$('cooling').checked = query.get('cooling') !== '0';
$('cooling').onchange = cooling;
$('flame').checked = query.get('flame') !== '0';
housing(); cooling();
for (const b of $('model').children) b.onclick = () => {
  const q = new URLSearchParams({ model: b.dataset.model, ...(gpu && { renderer: 'webgpu' }) });
  if (b.dataset.model !== MODEL) location.search = q;
};

// Section planes in the engine frame: normal towards the kept side, and how far the slider travels.
const CUTS = {
  across: { normal: [0, 0, -1], from: -540, to: UNIT ? 780 : 195, start: UNIT ? 350 : 92, view: 'cross' },
  bank: { normal: [Math.SQRT1_2, -Math.SQRT1_2, 0], from: -110, to: 110, start: 0, view: 'bank' },
  middle: { normal: [-1, 0, 0], from: -260, to: 260, start: 0, view: 'side' },
};
$('cut').hidden = !section;
function cut() {
  const c = CUTS[$('cutKind').value];
  $('cutAt').hidden = !c;
  if (!section) return;
  if (!c) { section.set(null); return; }
  const n = new THREE.Vector3(...c.normal), d = c.from + (c.to - c.from) * Number($('cutAt').value);
  // d is measured towards the removed side.
  const p = n.clone().multiplyScalar(-d * SCALE).add(engine.root.position);
  section.set(n, -n.dot(p));
}
$('cutKind').onchange = () => {
  const c = CUTS[$('cutKind').value];
  if (c) {
    $('cutAt').value = (c.start - c.from) / (c.to - c.from);
    if (!query.has('view')) lookAt(VIEWS[c.view]);
  }
  cut();
};
$('cutAt').oninput = cut;
if (section && CUTS[query.get('cut')]) {
  $('cutKind').value = query.get('cut');
  $('cutKind').onchange();
  if (query.has('at')) { const c = CUTS[query.get('cut')]; $('cutAt').value = (Number(query.get('at')) - c.from) / (c.to - c.from); }
}
cut();

addEventListener('keydown', (e) => {
  if (e.code === 'Escape') select(null);
  if (e.code === 'Space' && !e.target.closest('button,input,select')) { e.preventDefault(); toggle(); }
  if (e.target.closest('input,select')) return;
  if (e.code === 'ArrowRight') state.deg += 2;
  if (e.code === 'ArrowLeft') state.deg -= 2;
});

/** Everything the core knows, as an ordinary glTF file in metres for Blender, Unity and others. */
export async function exportGlb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const was = state.selected;
  select(null);
  engine.setExplode(0); engine.pose(state.deg);
  // glTF knows the plain materials, not the WebGPU ones.
  const swapped = [];
  engine.root.traverse((o) => { if (o.userData.metal) { swapped.push([o, o.material, o.userData.metal]); o.material = o.userData.metal; delete o.userData.metal; } });
  const copy = engine.root.clone(true);
  for (const [o, material, metal] of swapped) { o.material = material; o.userData.metal = metal; }
  const aids = [];
  copy.traverse((o) => { if (o.userData.aid) aids.push(o); });
  for (const o of aids) o.removeFromParent();
  copy.traverse((o) => { if (o.isMesh) o.userData = {}; });
  copy.position.set(0, 0, 0);
  copy.scale.setScalar(0.001);
  const out = await new GLTFExporter().parseAsync(copy, { binary: true, onlyVisible: false });
  if (was) select(was);
  return out;
}
$('export').onclick = async () => {
  const url = URL.createObjectURL(new Blob([await exportGlb()], { type: 'model/gltf-binary' }));
  el('a', null, { href: url, download: `apex-${MODEL}.glb` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/** Share of a cylinder's burn that no cooler, tank or air pipe hides, for the glow through closed metal. */
const SCREENS = (UNIT ? [...COOLING, 'compressorHousing'] : []).flatMap(meshesOf).filter((m) => /Tanks$|Fins$|oilTank|coolantTank$|Air$|AirJoints$|^compressorHousing$/.test(m.name));
const PROBES = [[0, 0], [28, 0], [-28, 0], [0, 28], [0, -28], [20, 20], [-20, -20]].map(([x, z]) => new THREE.Vector3(x, 196, z));
const CELL = 7 * SCALE, probe = new THREE.Vector3(), step = new THREE.Vector3();
const cellAt = (v) => ((Math.floor(v.x / CELL) + 512) * 1024 + Math.floor(v.y / CELL) + 512) * 1024 + Math.floor(v.z / CELL) + 512;
let filled = null;
/** Coarse cells that the screens fill, 7 mm wide: far cheaper to look through than their triangles. */
function fill() {
  const cells = new Set(), v = [0, 1, 2].map(() => new THREE.Vector3()), q = new THREE.Vector3();
  for (const m of SCREENS) {
    const { index, attributes: { position: p } } = m.geometry;
    for (let i = 0; i < (index ?? p).count; i += 3) {
      v.forEach((w, k) => w.fromBufferAttribute(p, index ? index.getX(i + k) : i + k).applyMatrix4(m.matrixWorld));
      const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / CELL));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) cells.add(cellAt(q.copy(v[0]).multiplyScalar(a / n).addScaledVector(v[1], b / n).addScaledVector(v[2], 1 - (a + b) / n)));
    }
  }
  return cells;
}
function clear(gas) {
  if (!SCREENS.length || !$('cooling').checked || shown > 0) return 1; // taken apart, nothing stands in front for long
  filled ??= fill();
  let open = 0;
  for (const p of PROBES) {
    probe.copy(p).applyMatrix4(gas.matrixWorld);
    const far = probe.distanceTo(camera.position), n = Math.min(260, Math.floor(far / CELL));
    step.copy(camera.position).sub(probe).setLength(CELL);
    let k = 0;
    while (k < n && !filled.has(cellAt(probe))) { probe.add(step); k++; }
    if (k === n) open++;
  }
  return (open / PROBES.length) ** 3; // a mostly hidden burn should not tint what hides it
}

const ray = new THREE.Raycaster();
ray.layers.enableAll();
let down = null;
$('view').addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
$('view').addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const hit = ray.intersectObject(engine.root, true).find((h) => {
    if (section?.active() && section.plane.distanceToPoint(h.point) < 0) return false;
    for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
    return true;
  });
  let o = hit?.object;
  while (o && !o.userData.part) o = o.parent;
  select(o?.userData.part ?? null);
});

drawText();
if (query.has('part')) select(query.get('part'));

// Step back and up as the engine comes apart, keeping whatever angle the user chose.
function pullBack(to) {
  const far = UNIT ? 0.8 : WHOLE ? 0.95 : 0.9, lift = WHOLE ? 0.75 : 1;
  const grow = (1 + far * to) / (1 + far * pulled), rise = (to - pulled) * lift;
  camera.position.sub(controls.target).multiplyScalar(grow).add(controls.target);
  camera.position.y += rise;
  controls.target.y += rise;
  pulled = to;
}

// Wait for all shaders side by side before the first picture instead of one after the other during it.
await loading.step('polish');
if (!gpu) await renderer.compileAsync(scene, camera);
await loading.step('start');

// A paused engine nobody touches is not drawn again: the last picture stays and the graphics chip rests.
// Counted in pictures, not seconds: the new view blends several and may still be compiling during the first.
const SETTLE = gpu ? 90 : 20;
let left = SETTLE;
const wake = () => { left = SETTLE; };
for (const e of ['pointerdown', 'pointerup', 'click', 'wheel', 'keydown', 'input', 'change', 'resize', 'focus']) addEventListener(e, wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', wake);

const order = nearFirst(renderer, camera, engine.root);
scene.matrixWorldAutoUpdate = false; // done once below, after posing
const clock = new THREE.Timer();
let frames = 0, since = performance.now(), shown = state.explode, drawn = '', first = 0;
renderer.setAnimationLoop((now) => {
  clock.update(now);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (state.playing) state.deg = K.wrap(state.deg + dt * cyclesPerSecond() * 720);
  shown += (state.explode - shown) * Math.min(1, dt * 7);
  if (Math.abs(state.explode - shown) < 1e-4) shown = state.explode;
  if (shown !== pulled) pullBack(shown);
  const pose = `${state.deg} ${shown}`, posed = pose !== drawn;
  if (!controls.update() && !posed && left <= 0) return;
  if (posed && gpu) left = SETTLE;
  left--;
  drawn = pose;
  engine.setExplode(shown);
  // Closed metal hides the burn, so it shines through. Above three firings a second it softens instead of flickering.
  const firings = state.playing ? cyclesPerSecond() * (WHOLE ? 6 : 1) : 0;
  engine.setFlame({ shown: $('flame').checked, gain: Math.min(1, 3 / Math.max(firings, 1e-3)), through: WHOLE && $('housing').checked && !section.active(), clear });
  engine.pose(state.deg);
  scene.updateMatrixWorld();
  section?.update();
  // Turning the camera does not move a shadow.
  const lit = section ? skipHidden($('housing').checked && shown === 0 && !section.active()) : false;
  if (posed || lit || left > 0) shade.needsUpdate = true;
  order();
  drawLive(now);
  studio.render();
  if (++frames && now - since > 1000) { window.__apex.fps = (frames * 1000) / (now - since); frames = 0; since = now; }
  // The new view needs a few pictures before its reflections settle. The engine starts when the lights go out.
  if (first++ === (gpu ? 12 : 1)) loading.out().then(() => { state.playing = startPlaying; drawText(); window.__apex.ready = true; });
});
window.__apex = { THREE, section, MODEL, engine, studio, state, exportGlb, core: K, inside: INSIDE, wake, ready: false, fps: 0 };
