// The film's picture: every frame follows from its time alone. make.mjs loads this into the running app (window.__apex).
export const LENGTH = 74;
const A = window.__apex, { THREE, engine, studio, section, hall } = A, { scene, camera, renderer, key } = studio;
const S = A.SCALE, V = (x, y, z) => new THREE.Vector3(x, y, z), HOME = engine.root.position.clone();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, ramp = (t, a, b) => smooth((t - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------- when each part arrives, and from where
// [parts, start, seconds, from, stagger]. from: 'n' its own take-apart direction, else [x, y, z]; 'x' counts outwards.
const N = 'n', IN = [
  ['crankshaft', 8.1, 1.0, [0, 0, 3.4]], ['bearings', 9.0, 0.7, N, 0.06], ['rod', 9.3, 0.8, [0, 2.2, 0], 0.09], ['pistonPin', 10.0, 0.7, N, 0.06], ['piston', 10.3, 0.8, N, 0.09], ['rings', 10.5, 0.8, N, 0.09],
  ['crankcase', 11.4, 0.9, [0, 0, -4]], ['liner', 11.8, 0.8, N, 0.1], ['block', 12.2, 0.9, N, 0.12],
  ['head', 12.9, 0.9, N, 0.12], ['seats', 12.9, 0.9, N], ['intakeValves exhaustValves', 13.6, 0.8, N, 0.035], ['airSprings', 14.0, 0.8, N, 0.012],
  ['fingers', 14.3, 0.8, N, 0.02], ['camshafts', 14.7, 0.8, N, 0.1], ['gearTrain', 15.1, 0.8, [0, 0, 3], 0.02], ['frontCover', 15.7, 0.8, [0, 0, 3.2]],
  ['sparkPlug injector', 15.5, 0.7, N, 0.05], ['pumpDrive', 15.8, 0.7, [0, 0, 3], 0.03], ['waterPumps oilPumps', 16.1, 0.8, [3, 0, 0], 0.05],
  ['camCovers', 16.2, 0.8, N, 0.1], ['coilCovers fuelSystem', 16.6, 0.7, N, 0.06], ['mounts sideFrames valveAir', 16.8, 0.8, N, 0.08],
  ['exhaustHeaders', 17.3, 0.9, [3, 0, -0.6], 0.09], ['turboShaft bearingHousing', 18.0, 0.8, [0, 1.6, -2], 0.05], ['turbineWheel compressorWheel', 18.4, 0.8, [0, 0.5, -3], 0.2],
  ['turbineHousing', 18.9, 0.8, [0, 0, -3.2]], ['compressorHousing compressorInlet', 19.2, 0.8, [0, 2.4, -0.5], 0.1], ['wastegates tailpipe', 19.7, 0.8, [1.6, 0.3, -2.6], 0.1],
  ['intakeRunners throttles', 20.0, 0.7, [0, 2.2, 0], 0.08], ['plenum', 20.5, 0.8, [0, 2.4, 0]], ['wiring', 20.7, 0.8, N, 0.02],
  ['mguShaft mguGears', 21.4, 0.7, [0, 0, 3], 0.05], ['mguRotor', 21.8, 0.8, [0, 0, 3.2]], ['mguStator', 22.3, 0.8, [0, 0, 3.2]], ['mguHousing phaseCables', 22.8, 0.8, [0, 0, 3.2], 0.1],
  ['batteryCells', 23.5, 0.8, [0, 0, 4]], ['batteryBoards', 23.9, 0.7, [0, 2.2, 0]], ['powerElectronics hvSafety dcdc', 24.0, 0.7, [0, 2.2, 0], 0.1], ['batteryCase', 24.6, 0.9, [0, 1.9, 1.4], 0.12],
  // the car around it
  ['fuelCell', 32.0, 0.9, [0, 3.6, 1]], ['survivalCell', 32.5, 1.4, [0, 0, 9]],
  ['oilTank coolantTank', 33.6, 0.8, [0, 3, 0], 0.12], ['ersCoolers oilCoolers', 33.9, 0.8, [4, 0, 0], 0.05], ['radiators', 34.2, 0.8, [4, 0, 0], 0.05], ['chargeCoolers', 34.5, 0.8, [4, 0, 0], 0.05],
  ['clutch', 35.2, 0.7, [0, 0, -3.5]], ['gears', 35.4, 0.9, [0, 0, -4]], ['gearChange', 35.9, 0.7, [0, 2, 0]], ['finalDrive', 36.2, 0.7, [0, 0.6, -3.5]], ['differential', 36.5, 0.7, [0, 0.6, -3.5]],
  ['gearboxCase', 38.3, 0.9, [0, 0, -5]], ['crashStructure', 38.9, 0.8, [0, 0, -5]], ['exhaustTail', 39.2, 0.8, [0, 3, 0]],
  ['rearSuspension', 39.2, 0.8, [3.6, 0, 0], 0.03], ['driveShafts', 39.5, 0.7, [3.6, 0, 0]], ['uprights', 39.8, 0.8, [4, 0, 0], 0.06], ['brakes', 40.2, 0.8, [4, 0, 0], 0.04], ['frontSuspension', 39.6, 0.8, [3.6, 0, 0], 0.03], ['steering', 40.0, 0.8, [0, 0, 5], 0.03], ['brakeDucts', 40.7, 0.8, [4.5, 0, 0], 0.05],
  ['pedals', 41.2, 0.7, [0, 3.4, 0]], ['controlUnit dataRecorder', 41.3, 0.7, [0, 3.4, 0], 0.1], ['brakeLines', 41.3, 0.8, [2.6, 2, 0], 0.03], ['carWiring', 41.6, 0.8, [0, 3.4, 0], 0.03], ['seat', 41.7, 0.8, [0, 3.6, 0]], ['steeringWheel', 42.2, 0.8, [0, 3, 0]], ['headrest', 42.5, 0.7, [0, 3.2, 0]], ['halo', 42.9, 0.8, [0, 3.4, 0]],
  ['plank', 43.6, 0.8, [0, 0, 8]], ['floor', 43.7, 1.0, [0, 0, -8]], ['sidepods', 44.4, 0.9, [5, 0, 0], 0.1], ['floorBoards', 44.9, 0.7, [4, 0, 0], 0.08], ['airbox', 45.0, 0.7, [0, 3.6, 0]], ['engineCover', 45.4, 0.9, [0, 3.8, 0]],
  ['nose', 46.0, 0.9, [0, 0, 6]], ['rearWing', 46.3, 0.9, [0, 1.2, -5]], ['frontWing', 46.7, 0.9, [0, 0, 6]], ['mirrors sensors', 46.9, 0.7, [0, 2.8, 0], 0.1],
  ['rims', 47.3, 0.7, [4.5, 0, 0], 0.09], ['tyres', 47.7, 0.8, [5, 0, 0], 0.1],
];

// Pieces in their places, once, to learn on which side each one sits.
engine.setExplode(0); engine.pose(0, { total: 0 }); scene.updateMatrixWorld(true);
const items = [], hits = [], box = new THREE.Box3();
for (const [ids, at, long, from, step = 0] of IN) {
  const list = ids.split(' ').flatMap((id) => { const l = engine.parts.get(id); if (!l) throw new Error(`no part ${id}`); return l.map(({ group, explode }) => ({ id, group, explode })); });
  list.forEach((p, i) => {
    const mid = box.setFromObject(p.group).getCenter(V(0, 0, 0)), side = Math.abs(mid.x) > 0.04 ? Math.sign(mid.x) : 0, own = p.explode.clone().multiplyScalar(S);
    // The cable that runs into the nose comes with it.
    const late = p.id === 'carWiring' && box.max.z > 4.2 ? 46.9 : 0;
    let far;
    if (from === N) far = own.lengthSq() > 1e-6 ? own.clone().setLength(2.6) : V(0, 2.6, 0); else far = V(from[0] * side, from[1], from[2]);
    if (from !== N && from[0] && !side) far.set(0, far.y || 3, far.z);
    // The take-apart view of the opening: nothing may sink into the floor.
    if (own.y < 0) own.y *= 0.55;
    // Parts land on the beat (120 a minute); quick swarms keep their own pace.
    const land = late || at + i * step + long, beat = step && step < 0.06 ? land : Math.round(land * 8) / 8;
    items.push({ ...p, own, far, mid, at: beat - long, long }); hits.push([beat, p.id, box.getSize(V(0, 0, 0)).length(), +mid.x.toFixed(2)]);
  });
}
const covered = new Set(items.map((i) => i.id)); for (const id of engine.parts.keys()) if (!covered.has(id)) throw new Error(`part ${id} never arrives`);

/** What is left of the way: quick in, a moment's hover just before its seat, then home with a snap. */
const left = (u) => { if (u <= 0) return 1; if (u >= 1) return 0; return u < 0.7 ? 0.07 + 0.93 * (1 - u / 0.7) ** 3 : 0.07 * (1 - ((u - 0.7) / 0.3) ** 3); };

// ---------------------------------------------------------------- crank angle, gear, wings, height
const speed = (t) => 330 * ramp(t, 25.4, 26.6) * (1 - 0.35 * ramp(t, 31.5, 33)) * (1 - ramp(t, 45.5, 47)); // degrees a second
const turn = (() => { const step = 1 / 120, sum = [0]; for (let t = 0; t < LENGTH + 1; t += step) sum.push(sum.at(-1) + speed(t) * step); return (t) => sum[Math.max(0, Math.round(t / step))]; })();
const AIR = [60.5, 68];
const run = (t) => 3.4 * clamp(t - AIR[0], 0, AIR[1] - AIR[0]); // metres of belt
const gearAt = (t) => (t > 36.7 && t < 38.5 ? 1 + Math.min(7, Math.floor((t - 36.7) / 0.22)) : 4);
const wings = (t) => ramp(t, 51.6, 52.1) * (1 - ramp(t, 53.4, 53.9));
const lift = (t) => (t < 6.6 ? 1.35 * ramp(t, 2.7, 3.6) : t < 47 ? 0.95 : 0.95 * (1 - clamp((t - 49.08) / 0.42) ** 2.2));

// ---------------------------------------------------------------- camera: shots of [time, eye, aim, lens]
const E = [0, 1.55, -1.7], e = (x, y, z) => [E[0] + x, E[1] + y, E[2] + z];
const HERO = [[9.0, 1.75, 11.4], [0.15, 1.55, 0.75], 27];
export const SHOTS = [
  [[0, ...HERO], [2.7, [8.5, 1.7, 10.8], [0.12, 1.55, 0.7], 27], [4.2, [12.0, 4.4, 14.2], [0, 2.45, 0.75], 30], [6.3, [13.2, 4.7, 12.4], [0, 2.5, 0.6], 30], [8, [5.4, 2.7, 4.6], [0, 1.5, -1.6], 28], [9.6, e(1.9, 0.95, 1.9), e(0, -0.17, 0), 27], [11.2, e(2.1, 1.25, 2.0), e(0, -0.05, 0), 27], [13.6, e(2.7, 1.45, 1.6), e(0, 0.1, 0), 27], [16.6, e(3.6, 0.9, -0.3), e(0, 0.05, -0.05), 27], [19, e(2.5, 1.0, -2.9), e(0, 0.03, -0.35), 27], [21, e(-1.6, 1.75, -3.3), e(0, 0.08, -0.15), 27], [23.2, e(-3.7, 1.0, 1.9), e(0, -0.12, 0.6), 27], [25.5, e(-3.3, 1.35, 3.6), e(0, -0.15, 0.6), 27]],
  [[25.5, e(2.0, 1.0, 4.4), e(0, 0.0, 0.2), 25], [27.6, e(1.0, 0.7, 3.1), e(0, 0.08, 0), 25], [31.5, e(0.35, 0.5, 2.55), e(0, 0.08, 0), 25]],
  [[31.5, e(4.6, 1.5, 4.0), e(0, -0.05, 0.5), 27], [33.2, [9.4, 3.6, 6.6], [0, 1.6, 0.5], 27], [35, [6.2, 2.9, -4.8], [0, 1.45, -2.4], 27], [36.8, [2.5, 2.4, -5.9], [0, 1.4, -3.3], 26], [38.4, [2.3, 2.3, -6.1], [0, 1.4, -3.4], 26], [40.2, [10.2, 3.8, -7.4], [0, 1.5, -0.9], 28], [42.6, [6.8, 4.4, 5.6], [0, 1.85, 0.7], 27], [44.2, [10.4, 3.4, 6.4], [0, 1.6, 0.1], 28], [46.6, [10.0, 2.7, 11.0], [0, 1.6, 0.7], 28], [48.7, [9.4, 1.4, 11.4], [0.1, 1.5, 0.7], 27], [50.5, [8.8, 1.1, 10.9], [0.15, 1.15, 0.7], 27]],
  [[50.5, [5.3, 2.2, -11.0], [0, 1.3, -3.9], 27], [54, [3.8, 1.9, -10.6], [0, 1.35, -4.1], 27]],
  [[54, HERO[0], HERO[1], 27], [60.5, HERO[0], HERO[1], 27]], // the app itself is filmed here by make.mjs
  [[60.5, [-17.7, 2.2, 1.6], [0, 1.05, -0.05], 23.6], [64.5, [-17.7, 2.1, -1.6], [0, 1.05, -0.05], 23.6]],
  [[64.5, [-8.4, 3.8, 10.6], [0, 1.0, 0.6], 27], [68, [-10.4, 3.4, 8.4], [0, 1.0, 0.3], 27]],
  [[68, [10.2, 1.9, 12.4], [0.2, 1.75, 0.85], 27], [74, ...HERO]],
];
function look(t) {
  const shot = SHOTS.find((s) => t < s.at(-1)[0]) ?? SHOTS.at(-1); let i = 0; while (i < shot.length - 2 && t >= shot[i + 1][0]) i++;
  const k = [shot[Math.max(0, i - 1)], shot[i], shot[i + 1], shot[Math.min(shot.length - 1, i + 2)]], u = clamp((t - k[1][0]) / (k[2][0] - k[1][0])), h = k[2][0] - k[1][0];
  // Hermite curve through the points; the first and last of a shot keep a gentle drift.
  const at = (f) => { const [p0, p1, p2, p3] = k.map(f), m1 = k[0] === k[1] ? (p2 - p1) / h : (p2 - p0) / (k[2][0] - k[0][0]), m2 = k[3] === k[2] ? (p2 - p1) / h * (shot.length > 2 ? 0.35 : 1) : (p3 - p1) / (k[3][0] - k[1][0]);
    const a = u * u, b = a * u; return (2 * b - 3 * a + 1) * p1 + (b - 2 * a + u) * h * m1 + (3 * a - 2 * b) * p2 + (b - a) * h * m2; };
  camera.position.set(at((q) => q[1][0]), at((q) => q[1][1]), at((q) => q[1][2])); camera.fov = at((q) => q[3]); camera.updateProjectionMatrix();
  camera.lookAt(at((q) => q[2][0]), at((q) => q[2][1]), at((q) => q[2][2])); camera.updateMatrixWorld();
}

// The bare engine is mirrored by the floor too.
for (const id of engine.parts.keys()) if (!engine.own.includes(id)) for (const m of A.meshesOf(id)) if (box.setFromObject(m).getSize(V(0, 0, 0)).length() > 0.45) m.layers.enable(4);

const inv = new THREE.Matrix3(), off = V(0, 0, 0);
export function pose(t) {
  const crank = turn(t) + (run(t) / (0.355 * Math.PI * 2)) * 360 * 8; // in the tunnel the wheels keep pace with the belt, roughly
  engine.setExplode(0); engine.pose(crank % 720, { total: crank, gear: gearAt(t), steer: 0, travel: 0, straight: wings(t) });
}
function move(t) {
  engine.root.position.copy(HOME); engine.root.position.y += lift(t);
  scene.updateMatrixWorld();
  const apart = ramp(t, 2.7, 3.9) * (1 + 0.06 * ramp(t, 3.9, 6)), gone = clamp((t - 5.5) / 1.1) ** 2.4;
  for (const i of items) {
    if (t < 6.7) { off.copy(i.own).multiplyScalar(apart).addScaledVector(i.far, gone * 3.2); i.group.visible = gone < 1; } else {
      const u = (t - i.at) / i.long; i.group.visible = u > 0; if (u <= 0) continue; off.copy(i.far).multiplyScalar(left(u));
    }
    if (off.lengthSq() < 1e-10) { i.group.position.set(0, 0, 0); continue; }
    i.group.position.copy(off).applyMatrix3(inv.setFromMatrix4(i.group.parent.matrixWorld).invert());
  }
  scene.updateMatrixWorld();
}
let tunnel = null;
export async function ready() { await A.enterTunnel(); tunnel = A.tunnel; tunnel.speed = 250; tunnel.show(false); document.body.classList.remove('tunnel'); renderer.setAnimationLoop(null); }

const CUT = V(0, 0, -1);
export function frame(t) {
  engine.setFlame({ shown: t > 25.8 && t < 31.5, gain: 1, size: S / 0.006, through: false, clear: () => 1 }); // before posing, which draws the gas
  pose(t); move(t); look(t);
  // Cut across the running engine, in front of the first pair of cylinders.
  const open = ramp(t, 26.6, 27.7) * (1 - ramp(t, 30.7, 31.5)), z = mix(0.35, -1.638, open);
  if (t > 26.6 && t < 31.5) section.set(CUT, z); else if (section.active()) section.set(null);
  section.update();
  const air = t >= AIR[0] && t < AIR[1]; if (tunnel && tunnel.on !== air) tunnel.show(air);
  if (air) { const want = t < 64.5 ? 'smoke' : 'press'; if (tunnel.colour !== want) tunnel.tint(want); tunnel.frame(run(t)); }
  const shut = t > 49 || t < 2.7; A.skipHidden(shut, shut);
  if (hall && !air) { hall.touch(); hall.prepare(section.active() ? [section.plane] : null); }
  key.shadow.needsUpdate = true; studio.render();
}
/** Where a part is on the picture, 0 to 1 from the top left. */
export function spot(id, t) { pose(t); move(t); look(t); const l = items.filter((i) => i.id === id && i.group.visible), p = V(0, 0, 0); box.makeEmpty(); for (const i of l.slice(0, 1)) box.expandByObject(i.group); box.getCenter(p).project(camera); return [(p.x + 1) / 2, (1 - p.y) / 2]; }
export { hits };
