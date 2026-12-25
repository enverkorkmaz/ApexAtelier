import * as THREE from 'three';
import { buildStudio } from './studio.js';
import { carHall, MIRRORED } from './stage.js';
import { buildEngine } from './engine.js';
import { v6Steps } from './v6.js';
import { carSteps } from './car/index.js';
import { createPacker } from './compact.js';
import { watch } from './rig.js';
import { startLights } from './loading.js';
import { nearFirst } from './order.js';
import { createSection } from './section.js';
import { createSolo } from './solo.js';
import { MATERIALS, highlighted } from './materials.js';
import { createSound } from './sound.js';
import { partsFor } from '../core/parts.js';
import { CYLINDERS, FIRING_ORDER, cycleAngle, turboRpm } from '../core/v6.js';
import { motorRpm, crankTorque } from '../core/ers.js';
import { STEER, TRAVEL, place, roadSpeed } from '../core/car.js';
import { AIR, PIECES, forces } from '../core/tunnel.js';
import * as K from '../core/kinematics.js';

const query = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const TEXT = {
  subtitle: ['2026 Formula 1 car', '2026 Formula 1 arabası'],
  car: ['Whole car', 'Tüm araba'], unit: ['Power unit', 'Güç ünitesi'], v6: ['V6 engine', 'V6 motor'], cylinder: ['One cylinder', 'Tek silindir'],
  section: ['Section', 'Kesit'], cutNone: ['Off', 'Kapalı'], cutAcross: ['Across the engine', 'Enine'], cutBank: ['Along the right bank', 'Sağ sıra boyunca'], cutMiddle: ['Down the middle', 'Ortadan boyuna'], cutLevel: ['Level, from above', 'Yatay, üstten'], cutThrough: ['Across the car', 'Enine'],
  gear: ['Gear', 'Vites'], steer: ['Steering', 'Direksiyon'], travel: ['Suspension', 'Süspansiyon'], bodywork: ['Show bodywork', 'Dış gövdeyi göster'], straight: ['Wings: straight mode', 'Kanatlar: düzlük konumu'],
  road: ['Road speed', 'Araç hızı'], wheelTurn: ['Rear wheels', 'Arka tekerlekler'], groupCar: ['Car', 'Araba'], groupEngine: ['Power unit', 'Güç ünitesi'],
  firing: ['Cylinder', 'Silindir'], turbo: ['Turbo, shown at', 'Turbo, gösterilen'], flow: ['Fuel flow, FIA limit', 'Yakıt akışı, FIA sınırı'],
  motor: ['Electric motor', 'Elektrik motoru'], boost: ['Electric torque at the crank, limit', 'Kranktaki elektrik torku, sınır'],
  crankTurn: ['Crank angle', 'Krank açısı'], meanSpeed: ['Mean piston speed', 'Ortalama piston hızı'], peak: ['Peak piston acceleration', 'En yüksek piston ivmesi'],
  export: ['Save 3D model (GLB)', '3B modeli kaydet (GLB)'],
  alone: ['Show it alone', 'Tek başına göster'], back: ['Back to the whole', 'Bütüne dön'], backCar: ['Back to the car', 'Arabaya dön'],
  previous: ['Previous part', 'Önceki parça'], next: ['Next part', 'Sonraki parça'], where: ['Where it sits', 'Yerini göster'], onlyPart: ['Only the part', 'Yalnız parça'], allOf: ['Show all', 'Hepsini göster'], oneOf: ['Show one', 'Birini göster'],
  rpm: ['Engine speed', 'Motor devri'], slow: ['Playback', 'Oynatma'], explode: ['Take apart', 'Parçala'],
  housing: ['Show housings', 'Gövdeyi göster'], cooling: ['Show cooling', 'Soğutmayı göster'], flame: ['Show combustion', 'Yanmayı göster'],
  play: ['Play', 'Oynat'], pause: ['Pause', 'Durdur'], soundOn: ['Sound on', 'Sesi aç'], soundOff: ['Sound off', 'Sesi kapat'], slower: ['slower', 'yavaş'],
  tunnel: ['Wind tunnel', 'Rüzgâr tüneli'], leaveTunnel: ['Leave the tunnel', 'Tünelden çık'], airSpeed: ['Air speed', 'Hava hızı'], smoke: ['Smoke', 'Duman'], smokeRow: ['Upright row', 'Dik sıra'], smokeLevel: ['Level row', 'Yatay sıra'], smokeAll: ['Whole car', 'Tüm araba'], smokePlace: ['Move the smoke', 'Dumanı gezdir'],
  colours: ['Colours', 'Renkler'], white: ['White smoke', 'Beyaz duman'], bySpeed: ['Smoke by speed', 'Dumanda hız'], byPress: ['Pressure on the car', 'Arabada basınç'],
  drag: ['Drag', 'Sürtünme'], down: ['Downforce', 'Yere bastırma'], balance: ['On the front axle', 'Ön dingile düşen'], frontWing: ['Front wing and nose', 'Ön kanat ve burun'], rearWing: ['Rear wing', 'Arka kanat'], floor: ['Floor', 'Taban'], wheels: ['Wheels', 'Tekerlekler'], body: ['Body', 'Gövde'],
  airNote: ['Representative: the flow was computed beforehand on a coarse grid, which shows too little downforce and too much drag. A real car is pressed down far harder.', 'Temsili: akış önceden, kaba bir ağla hesaplandı. Bu ağ yere bastırmayı az, sürtünmeyi fazla gösterir; gerçek araba yere çok daha güçlü basar.'],
  slowAir: ['slow', 'yavaş'], fastAir: ['fast', 'hızlı'], suction: ['suction', 'emme'], pressure: ['pressure', 'basınç'], airFails: ['The flow could not be loaded.', 'Akış yüklenemedi.'],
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

// 'car' is everything; 'unit' the engine with its electric side; 'v6' the engine alone.
const MODEL = ['cylinder', 'v6', 'unit'].find((m) => m === query.get('model')) ?? 'car', CAR = MODEL === 'car', WHOLE = MODEL !== 'cylinder', UNIT = MODEL === 'unit' || CAR;
const packer = createPacker();
watch.added = packer.take;
const loading = startLights(lang, query.has('clean'), CAR);
await loading.step('studio');
// ?renderer=webgpu opens a shelved trial of the newer renderer; ?fx= picks its effects (base, ao, ssr, bloom).
// Without WebGPU the standard view opens instead.
const wanted = query.get('renderer') === 'webgpu';
const gpu = wanted && await navigator.gpu?.requestAdapter().catch(() => null) ? await import('./gpu/studio.js') : null;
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
const PARTS = partsFor(MODEL);
const engine = CAR ? await loading.run(carSteps()) : WHOLE ? await loading.run(v6Steps({ electric: UNIT })) : buildEngine();
watch.added = null;
await loading.step('bolts');
await packer.finish(engine.root, loading.step);
const SCALE = CAR ? 0.0022 : WHOLE ? 0.006 : 0.01; // mm to scene units
engine.root.scale.setScalar(SCALE);
if (CAR) {
  engine.root.position.set(0, 0.34, -1.83); // wheels on the floor, middle of the car over the turntable
  studio.floor.position.y = 0;
  studio.stage();
} else if (WHOLE) {
  engine.root.position.set(0, 0.1, UNIT ? -1 : 0.95); // centre the long engine over the turntable
  studio.floor.position.y = UNIT ? -0.46 : -0.42;
}
const clip = gpu?.adopt(engine.root);
if (clip) { scene.add(clip); clip.add(engine.root); } else scene.add(engine.root);
engine.pose(0);
scene.updateMatrixWorld(true);
const section = WHOLE ? createSection(engine.root, SCALE, gpu && { clip, toNode: gpu.toNode, stencil: gpu.toStencil }) : null;

// ?deg= freezes the crank, ?explode=, ?part=, ?view= and ?clean=1 make repeatable pictures.
const state = {
  deg: Number(query.get('deg') ?? 400), playing: false, rpm: Number(query.get('rpm') ?? 10500),
  explode: Number(query.get('explode') ?? 0), selected: null,
  // Only the car: crank degrees that never wrap, gear, and how far each slider really has moved by now.
  total: Number(query.get('deg') ?? 400), gear: Number(query.get('gear') ?? 4), steer: Number(query.get('steer') ?? 0), travel: Number(query.get('travel') ?? 0), straight: query.get('straight') === '1' ? 1 : 0,
};
const eased = { steer: state.steer, travel: state.travel, straight: state.straight };
const startPlaying = !query.has('deg');
/** A point of the car, [X, Y, Z] in mm, in the scene. */
const inCar = (p) => new THREE.Vector3(...place(p)).multiplyScalar(SCALE).add(engine.root.position).toArray();
const VIEWS = CAR ? Object.fromEntries(Object.entries({
  hero: [[-3650, 3500, 1650], [1430, -40, 300]], front: [[-7000, 0, 900], [0, 0, 330]], side: [[1450, 7900, 700], [1450, 0, 330]], top: [[1450, 60, 8600], [1450, 0, 300]], rear: [[7400, 3500, 2000], [2050, 0, 300]],
  tunnel: [[-1900, 6900, 1150], [1480, 0, 480]], through: [[-700, 2500, 1500], [1900, 0, 330]], level: [[1450, 900, 7600], [1450, 0, 100]], nose: [[-3000, 1700, 900], [-500, 0, 260]], cockpit: [[2500, 900, 2050], [1060, 0, 500]], pod: [[-400, 3300, 1300], [1700, 200, 330]],
  engine: [[700, 2900, 1700], [2200, 0, 260]], gearbox: [[2500, 1150, 1250], [3120, 0, 210]], wheel: [[-900, 2200, 700], [0, 700, 270]], tail: [[5700, 1800, 1200], [3500, 0, 420]], differential: [[3130, 400, 660], [3330, -10, 262]], brakeLines: [[560, 250, 640], [20, 575, 350]], rearBrakes: [[3960, 160, 560], [3400, 560, 300]],
}).map(([k, v]) => [k, v.map(inCar)])) : UNIT ? {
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

// The skin of the car, and what lies under it: nobody can see the latter while the car is closed and together.
const BODY = CAR ? ['nose', 'sidepods', 'engineCover', 'mirrors', 'sensors'] : [];
const HOUSING = WHOLE ? ['block', 'head', 'liner', 'seats', 'crankcase', 'camCovers', 'coilCovers', 'sideFrames', 'mounts', 'frontCover', 'wiring', 'waterPumps', 'oilPumps', 'valveAir', 'throttles', 'plenum', 'intakeRunners', 'airSprings', ...(UNIT ? ['mguHousing', 'batteryCase'] : []), ...(CAR ? ['survivalCell', 'gearboxCase', 'brakeDucts', 'crashStructure'] : [])] : ['block', 'head', 'liner', 'seats'];
// Nobody can see these while the housings are on and together, so they are skipped then. tools/hidden.mjs checks the list.
const INSIDE = WHOLE ? ['piston', 'rings', 'pistonPin', 'bearings', 'liner', 'seats', 'intakeValves', 'exhaustValves', 'airSprings', 'fingers', 'sparkPlug',
  ...(UNIT ? ['mguGears', 'mguRotor', 'mguStator', 'batteryCells', 'batteryBoards', 'powerElectronics', 'hvSafety', 'dcdc'] : [])] : [];
const BURIED = CAR ? [...PARTS.map((p) => p.id).filter((id) => !engine.own.includes(id) && !INSIDE.includes(id)), 'clutch', 'gears', 'gearChange', 'finalDrive', 'differential'] : [];
// The coolers stand in front of the engine's sides, so they can be put away.
const COOLING = UNIT ? ['chargeCoolers', 'radiators', 'ersCoolers', 'oilCoolers', 'oilTank', 'coolantTank'] : [];
const groupsOf = (id) => engine.parts.get(id).map((p) => p.group);
const meshesOf = (id) => groupsOf(id).flatMap((g) => { const m = []; g.traverse((o) => o.isMesh && !o.userData.aid && m.push(o)); return m; });

const INNER = 1, UNDER = 3, shade = studio.key.shadow; // drawing layers of the inside parts and of what the bodywork hides
for (const id of INSIDE) for (const m of meshesOf(id)) m.layers.set(INNER);
for (const id of BURIED) for (const m of meshesOf(id)) m.layers.set(UNDER);
// Single pieces of parts that show otherwise. Seen from 1000 places, near and far, these never came into view.
const TUCKED = ['damper', 'damperSpring', 'torsionBar', 'rocker', 'fuelHatch', 'fuelCoupling', 'brakeUnitMotor', 'controlUnitRibs', 'discHoles'];
if (CAR) for (const id of ['frontSuspension', 'fuelCell', 'brakeLines', 'controlUnit', 'brakes']) for (const m of meshesOf(id)) if (TUCKED.includes(m.name)) m.layers.set(UNDER);
const plain = { light: scene.environment, paper: studio.sweep.material }; // the engine's studio, also for a part of the car that stands alone
// The floor of the car's hall mirrors its outside. The trial view in gpu/ traces its own reflections.
const hall = CAR && !gpu ? carHall(renderer, studio, engine.engine.root) : null;
// Left out: what stands deep inside, and pieces too small for its soft picture.
if (hall) {
  const DEEP = ['seat', 'pedals', 'steeringWheel', 'headrest', 'brakes', 'brakeLines', 'carWiring', 'controlUnit', 'dataRecorder', 'uprights', 'fuelCell'], box = new THREE.Box3(), size = new THREE.Vector3();
  for (const id of engine.own) if (!BURIED.includes(id) && !DEEP.includes(id)) for (const m of meshesOf(id)) if (box.setFromObject(m).getSize(size).length() > 260 * SCALE) m.layers.enable(MIRRORED);
}
const shell = new THREE.Box3().setFromObject(engine.root);
// The lamp needs a layer of its own (2, unused), or it would follow the camera's.
shade.camera.layers.enable(2);
shade.autoUpdate = false;
function skipHidden(closed, covered) {
  const see = (layers, inside) => { const was = layers.mask; for (const [layer, on] of [[INNER, inside || !(closed || covered)], [UNDER, inside || !covered]]) if (on) layers.enable(layer); else layers.disable(layer); return layers.mask !== was; };
  see(camera.layers, shell.containsPoint(camera.position));
  return see(shade.camera.layers, false);
}

// One part by itself. The shelved WebGPU view does without it.
const solo = gpu ? null : createSolo({
  renderer, scene, camera, controls, key: studio.key, sweep: studio.sweep, root: engine.root, section, groupsOf, plain, clean: query.has('clean'),
  sweepPose(each) {
    engine.setExplode(0);
    for (let i = 0; i <= 8; i++) { engine.pose(state.deg + (i % 8) * 90, drive()); engine.root.updateMatrixWorld(true); if (i < 8) each(); }
  },
});
let marked = [], tunnel = null, run = 1; // run: metres the wind has gone
/** Lights up the selected part, except where it stands alone and has nothing to stand out from. */
function mark() {
  for (const m of marked) m.material = m.userData.own;
  marked = state.selected && !(solo?.on && !solo.placed) && !(tunnel?.on && tunnel.colour === 'press') ? meshesOf(state.selected) : [];
  for (const m of marked) { m.userData.own = m.material; m.material = gpu ? gpu.toNode(highlighted(m.userData.metal)) : highlighted(m.material); }
}
/** group: the piece that was clicked, such as one of four tyres. */
let clicked = null, comeBack = null;
function alone(id = state.selected) {
  if (!solo || !id) return;
  if (tunnel?.on) leaveTunnel();
  if (!solo.on) {
    comeBack = { pulled, cut: $('cutKind').value, at: $('cutAt').value };
    for (const list of engine.parts.values()) for (const { group } of list) group.visible = true;
    shown = pulled = 0;
  }
  $('cutKind').value = 'none'; cut();
  document.body.classList.add('solo');
  solo.enter(id, id === state.selected ? clicked : null);
  if (state.selected !== id) { state.selected = id; clicked = null; }
  refresh();
}
function together() {
  if (!solo?.on) return;
  solo.leave();
  document.body.classList.remove('solo');
  shown = state.explode; pulled = comeBack.pulled;
  $('cutKind').value = comeBack.cut; $('cutAt').value = comeBack.at; cut();
  housing(); cooling(); bodywork();
  mirrored = ''; hall?.touch();
  refresh();
}
/** After the part, or the way it is shown, has changed. */
function refresh() {
  mark(); drawCard(); wake();
  document.body.classList.toggle('placed', Boolean(solo?.placed));
  for (const b of $('list').querySelectorAll('button')) { const on = b.dataset.id === state.selected; b.setAttribute('aria-pressed', on); if (on && solo?.on) b.scrollIntoView({ block: 'center' }); }
}
function select(id) {
  if (solo?.on) { if (id) alone(id); else together(); return; }
  state.selected = id;
  mark(); drawCard();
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
  const held = card.contains(document.activeElement) ? document.activeElement.id : '';
  const close = el('button', '×', { className: 'close', onclick: () => { together(); select(null); } });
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
  const row = el('div', null, { className: 'alone' });
  if (solo) {
    const step = (by) => () => alone(PARTS[(PARTS.indexOf(p) + by + PARTS.length) % PARTS.length].id);
    const add = (id, text, onclick, props = {}) => row.append(el('button', text, { id, onclick, ...props }));
    if (!solo.on) add('alone', t('alone'), () => alone());
    else {
      add('together', t(CAR ? 'backCar' : 'back'), together);
      add('previous', '‹', step(-1), { title: t('previous'), ariaLabel: t('previous') });
      add('next', '›', step(1), { title: t('next'), ariaLabel: t('next') });
      add('where', t(solo.placed ? 'onlyPart' : 'where'), () => { $('cutKind').value = 'none'; cut(); solo.place(!solo.placed); refresh(); });
      if (solo.count > 1) add('allOf', solo.all ? t('oneOf') : `${t('allOf')} (${solo.count})`, () => { solo.showAll(!solo.all); $('cutKind').value = 'none'; cut(); refresh(); });
    }
  }
  card.replaceChildren(close, el('h2', p.name[lang]), row, el('p', p.text[lang]), table);
  if (held) ($(held) ?? row.firstChild)?.focus();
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
  $('lang').textContent = lang ? 'English' : 'Türkçe';
  $('play').textContent = t(state.playing ? 'pause' : 'play');
  $('tunnel').textContent = t(tunnel?.on ? 'leaveTunnel' : 'tunnel'); $('tunnel').setAttribute('aria-pressed', Boolean(tunnel?.on));
  drawSound();
  const heading = (p) => (CAR && p === PARTS[0] ? 'groupCar' : CAR && p.id === PARTS.find((q) => !engine.own.includes(q.id)).id ? 'groupEngine' : null);
  $('list').replaceChildren(...PARTS.flatMap((p) => {
    const b = el('button', p.name[lang], { onclick: () => select(state.selected === p.id && !solo?.on ? null : p.id) });
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', state.selected === p.id);
    return heading(p) ? [el('h3', t(heading(p))), b] : [b];
  }));
  $('live').replaceChildren(...(tunnel?.on ? ['drag', 'down', 'balance', ...PIECES] : CAR ? ['road', 'wheelTurn', 'crankTurn', 'turbo', 'flow', 'motor'] : WHOLE ? ['crankTurn', 'meanSpeed', 'peak', 'turbo', 'flow', ...(UNIT ? ['motor', 'boost'] : [])] : ['crank', 'speed', 'accel', 'volume', 'inLift', 'exLift', 'fuel']).map((k) => {
    const d = el('div');
    live[k] = el('dd');
    d.append(el('dt', t(k)), live[k]);
    return d;
  }));
  drawNumbers(K.wrap(state.deg)); // a paused view draws no further picture that would fill them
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
  if (tunnel?.on) { drawForces(); return; }
  const { rpm, deg } = state, turns = lang ? 'dev/dk' : 'rpm';
  if (CAR) {
    write(live.road, `${fmt(roadSpeed(rpm, state.gear))} km/${lang ? 'sa' : 'h'}`);
    write(live.wheelTurn, `${fmt(roadSpeed(rpm, state.gear) / 3.6 / (Math.PI * 0.71) * 60)} ${turns}`);
    write(live.crankTurn, `${fmt(a)}°`);
    write(live.turbo, `${fmt(turboRpm(rpm))} ${turns}`);
    write(live.flow, `${fmt(K.fuelEnergyFlow(rpm))} MJ/${lang ? 'sa' : 'h'}`);
    write(live.motor, `${fmt(motorRpm(rpm))} ${turns}`);
  } else if (WHOLE) {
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

// The sound follows the engine speed shown, not the slow motion, and stops with the engine or when the tab is hidden.
const sound = createSound();
function drawSound() { $('sound').textContent = t(sound.on ? 'soundOff' : 'soundOn'); $('sound').setAttribute('aria-pressed', sound.on); }
const hearEngine = () => sound.follow(state.rpm, state.playing && !document.hidden && !tunnel?.on);
$('sound').onclick = async () => { await sound.switch(!sound.on); drawSound(); hearEngine(); };
document.addEventListener('visibilitychange', hearEngine);
$('lang').onclick = () => { lang = 1 - lang; localStorage.setItem('lang', lang ? 'tr' : 'en'); drawText(); };
const toggle = () => { state.playing = !state.playing; $('play').textContent = t(state.playing ? 'pause' : 'play'); hearEngine(); };
$('play').onclick = toggle;
$('rpm').value = state.rpm;
$('rpm').oninput = (e) => { state.rpm = Number(e.target.value); hearEngine(); };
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
const bodywork = () => { for (const id of BODY) for (const g of groupsOf(id)) g.visible = $('bodywork').checked; };
$('bodywork').checked = query.get('body') !== '0';
$('bodywork').onchange = bodywork;
$('straight').checked = state.straight === 1;
$('straight').onchange = () => { state.straight = $('straight').checked ? 1 : 0; if (tunnel?.on) tunnel.use(state.straight ? 'straight' : 'corner').then(() => { drawForces(); wake(); }); };
for (const e of document.querySelectorAll('[data-only]')) e.hidden = e.dataset.only.split(' ').every((m) => m !== MODEL);
for (const [id, k, most] of [['steer', 'steer', STEER.wheels], ['travel', 'travel', TRAVEL]]) {
  $(id).value = state[k] / most;
  $(id).oninput = () => { state[k] = Number($(id).value) * most; };
}
$('gear').value = state.gear;
$('gear').onchange = () => { state.gear = Number($('gear').value); };
housing(); cooling(); bodywork();
for (const b of $('model').children) b.onclick = () => {
  const q = new URLSearchParams({ model: b.dataset.model, ...(gpu && { renderer: 'webgpu' }) });
  if (b.dataset.model !== MODEL) location.search = q;
};

// Section planes in the engine frame: normal towards the kept side, and how far the slider travels.
const CUTS = {
  ...(CAR && {
    through: { normal: [0, 0, -1], from: -1860, to: 3530, start: 640, view: 'through' }, level: { normal: [0, -1, 0], from: -110, to: 880, start: 132, view: 'level' },
  }),
  across: { normal: [0, 0, -1], from: -540, to: UNIT ? 780 : 195, start: UNIT ? 350 : 92, view: 'cross' },
  bank: { normal: [Math.SQRT1_2, -Math.SQRT1_2, 0], from: -110, to: 110, start: 0, view: 'bank' },
  middle: { normal: [-1, 0, 0], from: CAR ? -930 : -260, to: CAR ? 930 : 260, start: 0, view: 'side' },
};
$('cut').hidden = !section;
function cut() {
  const c = CUTS[$('cutKind').value];
  $('cutAt').hidden = !c;
  if (!section) return;
  if (!c) { section.set(null); return; }
  const { from, to } = solo?.on ? solo.range(c.normal) : c;
  const n = new THREE.Vector3(...c.normal), d = from + (to - from) * Number($('cutAt').value);
  // d is measured towards the removed side.
  const p = n.clone().multiplyScalar(-d * SCALE).add(engine.root.position);
  section.set(n, -n.dot(p));
}
$('cutKind').onchange = () => {
  const c = CUTS[$('cutKind').value];
  if (c && solo?.on) { $('cutAt').value = 0.5; solo.face(c.normal); } else if (c) {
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
  if (e.code === 'Escape') { if (solo?.on) together(); else if (tunnel?.on && !state.selected) leaveTunnel(); else select(null); }
  if (e.code === 'Space' && !e.target.closest('button,input,select')) { e.preventDefault(); toggle(); }
  if (e.target.closest('input,select')) return;
  const turn = { ArrowRight: 2, ArrowLeft: -2 }[e.code];
  if (turn) { state.deg += turn; state.total += turn; }
});

// The wind tunnel of the car. What it needs is loaded when it is first opened.
const newtons = (v) => `${fmt(v)} N (${fmt(v / 9.80665)} kg)`;
function drawForces() {
  if (!tunnel.flow) return;
  const f = forces(tunnel.flow, tunnel.speed);
  write(live.drag, newtons(f.drag)); write(live.down, newtons(f.down)); write(live.balance, f.front < 0 || f.front > 1 ? '–' : `${lang ? '%' : ''}${fmt(f.front * 100)}${lang ? '' : '%'}`); // nearly no downforce has no telling balance
  for (const k of PIECES) write(live[k], newtons(f.parts[k]));
  write($('airOut'), `${fmt(tunnel.speed)} km/${lang ? 'sa' : 'h'}`);
}
function tint(colour) {
  for (const m of marked) m.material = m.userData.own;
  marked = [];
  tunnel.tint(colour); mark();
  $('airScale').hidden = colour === 'smoke' || !tunnel.on;
  for (const [id, a, b] of [['scaleLow', 'suction', 'slowAir'], ['scaleHigh', 'pressure', 'fastAir']]) { $(id).dataset.t = colour === 'press' ? a : b; $(id).textContent = t($(id).dataset.t); }
}
const HELD = ['bodywork', 'housing', 'cooling'];
let outside = null, opening = false;
async function enterTunnel() {
  if (!CAR || gpu || tunnel?.on || opening) return;
  opening = true; $('tunnel').disabled = true;
  try {
    if (!tunnel) {
      const { createTunnel } = await import('./tunnel.js');
      tunnel = createTunnel({ scene, root: engine.root, metre: SCALE * 1000, floor: 0, meshes: () => engine.own.filter((id) => !BURIED.includes(id)).flatMap(meshesOf) });
      Object.assign(tunnel, { kind: $('smokeKind').value, place: Number($('smokePlace').value), colour: $('airColour').value });
    }
    await tunnel.use(state.straight ? 'straight' : 'corner');
    tunnel.group.visible = true; await renderer.compileAsync(tunnel.group, camera, scene);
  } catch (e) { console.warn(e.message); if (tunnel) tunnel.group.visible = false; $('tunnel').title = t('airFails'); return; } finally { opening = false; $('tunnel').disabled = false; }
  together();
  outside = { cut: $('cutKind').value, at: $('cutAt').value, explode: state.explode, steer: state.steer, travel: state.travel, held: HELD.map((id) => $(id).checked), eye: camera.position.clone(), aim: controls.target.clone() };
  $('cutKind').value = 'none'; cut();
  state.explode = state.steer = state.travel = 0; shown = 0; if (pulled) pullBack(0);
  for (const id of HELD) $(id).checked = true;
  housing(); cooling(); bodywork();
  document.body.classList.add('tunnel');
  tunnel.show(true); tint($('airColour').value);
  if (!query.has('view')) lookAt(VIEWS.tunnel);
  hearEngine(); drawText(); wake();
}
function leaveTunnel() {
  if (!tunnel?.on) return;
  tunnel.show(false); tint(tunnel.colour);
  document.body.classList.remove('tunnel');
  Object.assign(state, { explode: outside.explode, steer: outside.steer, travel: outside.travel });
  HELD.forEach((id, i) => { $(id).checked = outside.held[i]; });
  housing(); cooling(); bodywork();
  camera.position.copy(outside.eye); controls.target.copy(outside.aim);
  $('cutKind').value = outside.cut; $('cutAt').value = outside.at; cut();
  hearEngine(); drawText(); wake();
}
$('tunnel').hidden = !CAR || Boolean(gpu);
$('tunnel').onclick = () => (tunnel?.on ? leaveTunnel() : enterTunnel());
$('airSpeed').oninput = () => { tunnel.speed = Number($('airSpeed').value); drawForces(); };
$('smokeKind').onchange = () => { tunnel.kind = $('smokeKind').value; tunnel.trace(); };
// Moving the smoke while it streams everywhere leaves one row to move.
$('smokePlace').oninput = () => { if (tunnel.kind === 'all') $('smokeKind').value = tunnel.kind = 'row'; tunnel.place = Number($('smokePlace').value); tunnel.trace(); };
$('airColour').onchange = () => tint($('airColour').value);

/** Everything the core knows, as an ordinary glTF file in metres for Blender, Unity and others. */
export async function exportGlb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const was = state.selected;
  state.selected = null; mark(); // plain materials
  const painted = tunnel?.on ? tunnel.colour : null; if (painted) tunnel.tint('smoke');
  engine.setExplode(0); engine.pose(state.deg, drive());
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
  if (painted) tunnel.tint(painted);
  state.selected = was; mark();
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

/** What the car does besides the crank. */
function drive() { return { total: state.total, gear: state.gear, ...eased }; }

const ray = new THREE.Raycaster();
ray.layers.enableAll();
let down = null;
$('view').addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
$('view').addEventListener('pointerup', (e) => {
  if (solo?.on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
  const hit = ray.intersectObject(engine.root, true).find((h) => {
    if (section?.active() && section.plane.distanceToPoint(h.point) < 0) return false;
    for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
    return true;
  });
  let o = hit?.object;
  while (o && !o.userData.part) o = o.parent;
  clicked = o ?? null;
  select(o?.userData.part ?? null);
});

drawText();
if (query.has('part')) select(query.get('part'));

// Step back and up as the engine comes apart, keeping whatever angle the user chose.
function pullBack(to) {
  const far = CAR ? 0.55 : UNIT ? 0.8 : WHOLE ? 0.95 : 0.9, lift = WHOLE ? 0.75 : 1;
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
let frames = 0, since = performance.now(), shown = state.explode, drawn = '', cast = '', mirrored = '', skipped = 0, first = 0;
renderer.setAnimationLoop((now) => {
  clock.update(now);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (state.playing) {
    let on = dt * cyclesPerSecond() * 720;
    // In the tunnel the wheels keep pace with the belt; the engine merely turns along.
    if (tunnel?.on) { const far = dt * (0.8 + tunnel.speed / 90); run = (run + far) % 1000; on = far / (roadSpeed(state.rpm, state.gear) / 3.6 / (state.rpm * 6)); }
    state.deg = K.wrap(state.deg + on); state.total += on;
  }
  for (const k of Object.keys(eased)) { eased[k] += (state[k] - eased[k]) * Math.min(1, dt * 9); if (Math.abs(state[k] - eased[k]) < 1e-3) eased[k] = state[k]; }
  const apart = solo?.on ? 0 : state.explode;
  shown += (apart - shown) * Math.min(1, dt * 7);
  if (Math.abs(apart - shown) < 1e-4) shown = apart;
  if (shown !== pulled) pullBack(shown);
  const pose = `${state.deg} ${shown} ${state.gear} ${eased.steer} ${eased.travel} ${eased.straight}`, posed = pose !== drawn;
  const turned = controls.update();
  if (!turned && !posed && left <= 0) return;
  if (turned) left = Math.max(left, 3); // the floor's mirror catches up once the camera rests
  if (posed && gpu) left = SETTLE;
  left--;
  drawn = pose;
  engine.setExplode(shown);
  // Closed metal hides the burn, so it shines through. Above three firings a second it softens instead of flickering.
  const firings = state.playing ? cyclesPerSecond() * (WHOLE ? 6 : 1) : 0;
  engine.setFlame({ shown: $('flame').checked && !solo?.on && !tunnel?.on, gain: Math.min(1, 3 / Math.max(firings, 1e-3)), size: CAR ? SCALE / 0.006 : 1, through: WHOLE && $('housing').checked && !section.active() && !(CAR && $('bodywork').checked), clear });
  engine.pose(state.deg, drive());
  scene.updateMatrixWorld();
  section?.update();
  // Turning the camera does not move a shadow.
  const whole = shown === 0 && !section?.active() && !solo?.on, closed = $('housing').checked && (whole || (CAR && !section.active()));
  const covered = CAR && whole && closed && $('bodywork').checked, lit = section && !solo?.on ? skipHidden(closed, covered) : false;
  // With the car closed the lamp sees nothing of the engine, and turning wheels keep their outline.
  const outline = covered ? pose.slice(pose.indexOf(' ')) : pose;
  // A shadow one picture late does not show while the engine merely runs.
  if (hall && !solo?.on) {
    studio.floor.position.y = -2.4 * shown; // room for what comes off downwards
    const looks = `${covered ? outline : pose.slice(pose.indexOf(' '))} ${section.active() ? section.plane.constant + section.plane.normal.x : ''} ${$('bodywork').checked} ${$('housing').checked}`;
    if (looks !== mirrored) { mirrored = looks; hall.touch(); }
    hall.prepare(section.active() ? [section.plane] : null);
  }
  if (outline !== cast && (++skipped % 2 || !state.playing) || lit || left > 0) { shade.needsUpdate = true; cast = outline; }
  if (tunnel?.on) tunnel.frame(run);
  order();
  drawLive(now);
  studio.render();
  solo?.outline();
  if (++frames && now - since > 1000) { window.__apex.fps = (frames * 1000) / (now - since); frames = 0; since = now; }
  // The new view needs a few pictures before its reflections settle. The engine starts when the lights go out.
  if (first++ === (gpu ? 12 : 1)) loading.out().then(() => { state.playing = startPlaying; drawText(); window.__apex.ready = true; });
});
window.__apex = { solo, get tunnel() { return tunnel; }, enterTunnel, leaveTunnel, alone, THREE, section, sound, MODEL, engine, studio, state, exportGlb, core: K, inside: [...INSIDE, ...BURIED], wake, ready: false, fps: 0 };
// ?tunnel=1 opens the wind tunnel, &smoke=row|level|all, &smokeAt=0…1 and &colour=smoke|speed|press set it up.
if (query.get('tunnel') === '1' && CAR && !gpu) {
  if (query.has('smoke')) $('smokeKind').value = query.get('smoke');
  if (query.has('smokeAt')) $('smokePlace').value = query.get('smokeAt');
  if (query.has('colour')) $('airColour').value = query.get('colour');
  await enterTunnel();
}
// ?part=rod&solo=1 opens a part alone, &all=1 every piece of it, &place=1 with the rest around it, &cut= cut open.
if (query.get('solo') === '1' && state.selected && solo) {
  alone();
  if (query.get('all') === '1' && solo.count > 1) solo.showAll(true);
  if (query.get('place') === '1') solo.place(true);
  else if (section && CUTS[query.get('cut')]) { $('cutKind').value = query.get('cut'); $('cutKind').onchange(); if (query.has('at')) { const { from, to } = solo.range(CUTS[query.get('cut')].normal); $('cutAt').value = (Number(query.get('at')) - from) / (to - from); cut(); } }
  refresh();
}
