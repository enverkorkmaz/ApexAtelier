// The whole car around the engine: where the axles, the driver and the wings sit, and which space the rules leave
// for each piece of bodywork. Renderer-free. Car coordinates [X, Y, Z] in mm: X runs back from the front axle,
// Y outboard from the middle, Z up from the reference plane (the flat bottom). See CONTRACT.md.
// Limits marked FIA come from 2026 Section C issue 21 (C2, C3, C9 to C12, Appendix C2).
import { RAD } from './spec.js';

/** Stations the rules measure from: front axle, front bulkhead, cockpit back, engine face, rear axle, final drive. */
export const CAR = Object.freeze({ XF: 0, XA: -140, XC: 1710, XPU: 2080, XR: 3400, XDIF: 3380, ground: -64 });
/** Car coordinates to the engine frame the model is built in. */
export const place = ([x, y, z]) => [y, z - 90, CAR.XPU + 200 - x];

/** FIA limits quoted on the cards. */
export const CAR_LIMITS = Object.freeze({
  wheelbase: 3400, half: 950, rimFront: 463, rimRear: 463, hubFront: 603, hubRear: 525, discThick: 34, discFront: [325, 345], discRear: [260, 280],
  discHole: 2.5, brakeBar: 150, gears: 8, gearWide: 12, gearMass: 600, gearPack: 175, shafts: [90, 110], finalTip: 205, drivelineMass: 22,
  plank: 10, headrest: 95, haloFront: 660, members: 6, swap: 7, wingSwitch: 0.4, wingParts: 3, coverSwing: 200,
});

/** Tyres as a team published them for 2026: diameter and tread width. */
export const TYRES = Object.freeze({
  front: Object.freeze({ dia: 705, tread: 280, rim: 334, bead: 315 }), rear: Object.freeze({ dia: 710, tread: 375, rim: 420.3, bead: 401.3 }),
});
/** Wheel centres on the inboard rim plane, where FIA C10 measures them. */
export const HUBS = Object.freeze({ front: Object.freeze([CAR.XF, 600, 290]), rear: Object.freeze([CAR.XR, 522, 285]) });
/** Camber at rest, degrees: the top leans in. */
export const CAMBER = Object.freeze({ front: -3, rear: -1 });

// ================================================================ gearbox
/** Teeth of each forward pair: on the lower shaft, driven by the engine, and on the upper one. */
export const GEAR_PAIRS = Object.freeze([[14, 44], [17, 41], [19, 38], [22, 37], [24, 35], [25, 32], [27, 30], [30, 29]].map(Object.freeze));
export const GEARBOX = Object.freeze({
  shafts: 100, // between the two shafts
  first: 2960, // X of the first pair's front face
  wide: 13, pitch: 26, // width of a gear, and from one pair to the next
  bevel: Object.freeze([19, 36]), final: Object.freeze([17, 41]),
  crossX: 3238, // the cross shaft that carries the bevel gear and the final pinion
});
export const LAY = Object.freeze([0, 90]), MAIN = Object.freeze([0, 90 + GEARBOX.shafts]); // Y, Z
/** Order of the pairs from front to rear: each selector ring slides between two neighbours. */
export const PAIR_ORDER = Object.freeze([1, 3, 2, 4, 5, 7, 6, 8]);
export const pairX = (gear) => GEARBOX.first + PAIR_ORDER.indexOf(gear) * GEARBOX.pitch;
export const packLength = () => (PAIR_ORDER.length - 1) * GEARBOX.pitch + GEARBOX.wide;
export const FIXED_RATIO = (GEARBOX.bevel[1] / GEARBOX.bevel[0]) * (GEARBOX.final[1] / GEARBOX.final[0]);
export const gearRatio = (gear) => GEAR_PAIRS[gear - 1][1] / GEAR_PAIRS[gear - 1][0];
/** Engine turns per turn of the rear wheels. */
export const totalRatio = (gear) => gearRatio(gear) * FIXED_RATIO;
/** Road speed in km/h. */
export const roadSpeed = (rpm, gear) => (rpm / totalRatio(gear) / 60) * Math.PI * (TYRES.rear.dia / 1000) * 3.6;
/** Differential: teeth of the two side gears and of the four small gears between them, pitch radii, all mm. */
export const DIFF = Object.freeze({ middle: -12, side: 24, planet: 14, sideR: 24, planetR: 14, plates: 10 });
/** Share by which the outer wheel turns faster, and the inner one slower, than the differential at a steering angle. */
export const cornerSplit = (steer) => (Math.tan(steer * RAD) * HUBS.rear[1]) / (CAR.XR - CAR.XF);
export const finalTip = () => { const m = finalModule(); return m * (GEARBOX.final[1] + 2); };
export const finalModule = () => (2 * Math.hypot(CAR.XDIF - GEARBOX.crossX, 270 - MAIN[1])) / (GEARBOX.final[0] + GEARBOX.final[1]);

// ================================================================ suspension
/** Ball joints of one side: inner legs front and rear, outer end. Upper and lower arm, track rod, push rod. */
export const LINKS = Object.freeze({
  front: Object.freeze({
    upper: { in: [[-105, 146, 474], [330, 182, 492]], out: [22, 640, 432] },
    lower: { in: [[-118, 140, 312], [345, 174, 306]], out: [-8, 655, 204] },
    track: { in: [-70, 146, 352], out: [-116, 640, 262] },
    push: { in: [70, 134, 540], out: [10, 612, 222] },
  }),
  rear: Object.freeze({
    upper: { in: [[3020, 124, 372], [3462, 118, 350]], out: [3392, 566, 414] },
    lower: { in: [[2985, 150, 226], [3440, 144, 206]], out: [3412, 572, 196] },
    track: { in: [3478, 126, 268], out: [3522, 566, 318] },
    push: { in: [3080, 112, 425], out: [3366, 536, 214] },
  }),
});
const axisAt = (arm, x) => { const [a, b] = arm.in, t = (x - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
/**
 * Seen from the front, the two arms and the upright are four bars. Raising the wheel by `travel` mm gives where the
 * outer joints go and how far the wheel leans (degrees, top outwards positive).
 */
export function lift(axle, travel) {
  const { upper: u, lower: l } = LINKS[axle], pu = axisAt(u, u.out[0]), pl = axisAt(l, l.out[0]);
  const swing = (p, o, up) => { const r = Math.hypot(o[1] - p[0], o[2] - p[1]), z = o[2] + up - p[1]; return [p[0] + Math.sqrt(r * r - z * z), p[1] + z]; };
  const low = swing(pl, l.out, travel), bar = Math.hypot(u.out[1] - l.out[1], u.out[2] - l.out[2]);
  let lo = travel - 25, hi = travel + 25;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2, top = swing(pu, u.out, mid); if (Math.hypot(top[0] - low[0], top[1] - low[1]) < bar) lo = mid; else hi = mid; }
  const top = swing(pu, u.out, lo), rest = Math.atan2(u.out[1] - l.out[1], u.out[2] - l.out[2]);
  return { low, top, lean: (Math.atan2(top[0] - low[0], top[1] - low[1]) - rest) / RAD };
}
/** How far the steering rack moves for a wheel angle, mm. */
export const rackTravel = (deg) => { const { track, lower } = LINKS.front; return (lower.out[0] - track.out[0]) * Math.sin(deg * RAD); };
export const STEER = Object.freeze({ wheels: 18, hand: 190 }); // degrees: road wheels and steering wheel at full lock
export const TRAVEL = 30; // mm shown up and down

// ================================================================ space the rules leave for bodywork
/** Straight lines through [x, value] pairs. */
export const table = (rows) => (x) => {
  if (x <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i++) if (x <= rows[i][0]) { const [a, b] = [rows[i - 1], rows[i]]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1); }
  return rows.at(-1)[1];
};
/** Distance of a point from a polygon, negative inside. */
export const outside = (poly, x, y) => {
  let d = Infinity, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, Math.hypot(x - ax - t * ex, y - ay - t * ey));
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * ex) inside = !inside;
  }
  return inside ? -d : d;
};
const { XC, XR, XDIF } = CAR, plane = (a, b, c) => {
  const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
  return (p) => p.reduce((s, q, i) => s + ((q - a[i]) * n[i]) / l, 0);
};
const boxed = ([a, b, c], [d, e, f]) => ([x, y, z]) => Math.max(Math.min(a, d) - x, x - Math.max(a, d), Math.min(b, e) - y, y - Math.max(b, e), Math.min(c, f) - z, z - Math.max(c, f));
const both = (...f) => (p) => Math.max(...f.map((q) => q(p))), any = (...f) => (p) => Math.min(...f.map((q) => q(p)));
/** The half space of a plane that holds the point `keep`. */
const side = (pts, keep) => { const f = plane(...pts), s = Math.sign(f(keep)); return (p) => -s * f(p); };
const plan = (poly, z0, z1) => ([x, y, z]) => Math.max(outside(poly, x, y), z0 - z, z - z1);
const seen = (poly, y0, y1) => ([x, y, z]) => Math.max(outside(poly, x, z), y0 - y, y - y1);
const front = (poly, x0, x1) => ([x, y, z]) => Math.max(outside(poly, y, z), x0 - x, x - x1);
export const arch = (x) => Math.sqrt(5500 ** 2 - (x - XC + 1000) ** 2) - 4853; // top of nose and forward chassis

const swept = side([[-1250, 100, 0], [-1025, 700, 0], [-1025, 700, 275]], [0, 0, 100]);
const wheelRoom = ([x, , z]) => 462.5 - Math.hypot(x, z - 360);
/**
 * FIA Appendix C2 reference volumes. Each takes [X, |Y|, Z] and returns how far the point lies outside, mm;
 * negative means inside. Only volumes that the rules give in numbers are here.
 */
export const VOLUMES = Object.freeze({
  bodyFront: both(plan([[-1300, 0], [-1300, 150], [XC - 1830, 200], [XC - 1015, 265], [XC - 400, 400], [XC + 75, 400], [XC + 75, 170], [XC + 320, 170], [XC + 320, 0]], 75, 970), any(
    both(seen([[XC - 875, 195], [XC - 875, 645], [-1300, 645], [-1300, 125], [-1000, 125], [XC - 1830, 225]], 0, 400), ([x, , z]) => z - arch(x)),
    seen([[XC - 875, 75], [XC + 320, 75], [XC + 320, 680], [XC, 680], [XC, 770], [XC - 350, 770], [XC - 350, 645], [XC - 875, 645]], 0, 400),
    boxed([XC, 170, 680], [XC + 75, 400, 970]))),
  rollHoop: boxed([XC, 0, 680], [XC + 320, 170, 970]),
  sidepod: plan([[900, 0], [900, 275], [1200, 715], [1300, 715], [1300, 0]], 125, 600),
  engineCover: any(
    both(plan([[1300, 0], [1300, 715], [XR - 1500, 715], [XR - 500, 575], [XR - 500, 350], [XR - 50, 300], [XR - 50, 0]], 50, 650), side([[XC, 0, 600], [XC, 725, 600], [XR - 50, 0, 350]], [XC, 0, 0]), ([, , z]) => z - 600),
    both(seen([[XC + 320, 50], [XR - 50, 50], [XR - 50, 600], [XC + 500, 970], [XC + 320, 970]], 0, 400), side([[XR - 500, 350, 50], [XR - 50, 300, 50], [XR - 50, 300, 600]], [XR, 0, 50])),
    seen([[XR - 150, 825], [XR - 900, 950], [XC + 500, 970], [XC + 500, 500], [XR - 50, 500]], 0, 25),
    boxed([XC + 75, 170, 50], [XC + 320, 400, 970])),
  floor: any(
    plan([[350, 0], [350, 25], [1250, 340], [1400, 390], [XR - 1050, 390], [XR - 775, 350], [XR - 625, 300], [XR - 475, 240], [XR + 300, 75], [XR + 300, 0]], 0, 275),
    both(plan([[1100, 0], [1100, 770], [XR - 335, 700], [XR - 335, 400], [XR - 150, 365], [XR + 300, 365], [XR + 300, 0]], 50, 250), ([x, , z]) => z - table([[1100, 175], [1775, 75], [XR - 600, 75], [XR - 350, 175], [XR + 300, 250]])(x))),
  floorFoot: plan([[650, 650], [650, 890], [825, 890], [1350, 760], [1350, 625]], 50, 100),
  floorBoard: both(plan([[650, 890], [825, 890], [1350, 750], [1350, 710], [750, 800], [650, 800]], 70, 450), side([[1350, 730, 200], [1350, 710, 200], [1000, 890, 400]], [1000, 800, 0])),
  floorBib: plan([[425, 0], [425, 100], [1075, 300], [1200, 300], [1200, 0]], 0, 50),
  mirror: plan([[XC - 830, 470], [XC - 730, 470], [XC - 650, 680], [XC - 750, 680]], 640, 720),
  tail: both(seen([[XDIF - 110, 0], [XDIF - 110, 500], [XDIF + 260, 500], [XDIF + 450, 380], [XDIF + 760, 380], [XDIF + 760, 175], [XDIF + 450, 175], [XDIF + 10, 0]], 0, 145),
    plan([[XDIF - 110, 0], [XDIF + 760, 0], [XDIF + 760, 60], [XDIF + 10, 145], [XDIF - 110, 145]], 0, 500)),
  tailpipe: boxed([XR - 55, 0, 350], [XR + 400, 75, 550]),
  frontWing: both(front([[0, 60], [100, 60], [675, 115], [675, 275], [400, 300], [0, 200]], -1250, -475), swept, side([[-750, 0, 0], [-500, 400, 0], [-500, 400, 275]], [-1000, 0, 100])),
  frontEndplate: both(boxed([-1250, 575, 75], [-300, 680, 375]), swept, wheelRoom, side([[-750, 675, 375], [-1050, 675, 250], [-1050, 600, 250]], [-750, 600, 0])),
  footplate: both(any(boxed([-1250, 750, 75], [-300, 900, 170]), boxed([-1250, 560, 75], [-300, 750, 120])), swept, wheelRoom),
  diveplane: both(boxed([-950, 575, 175], [-550, 900, 340]), side([[-750, 675, 375], [-1050, 675, 250], [-1050, 600, 250]], [-750, 600, 0])),
  frontPylon: boxed([-1200, 0, 60], [-950, 150, 275]),
  rearWing: both(boxed([XR + 165, 0, 725], [XR + 630, 575, 880]), side([[XR + 165, 150, 725], [XR + 165, 575, 785], [XR + 630, 575, 785]], [XR + 300, 300, 880])),
  rearEndplate: both(front([[345, 250], [345, 425], [535, 700], [535, 880], [575, 880], [575, 675], [375, 375], [375, 250]], XR + 150, XR + 750),
    side([[XR + 160, 575, 700], [XR + 375, 575, 250], [XR + 375, 375, 250]], [XR + 700, 500, 700]), side([[XR + 750, 575, 625], [XR + 625, 575, 250], [XR + 625, 375, 250]], [XR + 300, 500, 700]),
    side([[XR + 450, 425, 250], [XR + 750, 425, 325], [XR + 750, 400, 325]], [XR + 500, 400, 700])),
  frontStrake: both(boxed([-1125, 450, 75], [-375, 555, 200]), swept),
  frontDrive: any(boxed([-1025, 0, 60], [-700, 25, 300]), boxed([-1150, 0, 60], [-700, 200, 300])),
  floorLead: both(boxed([1075, 310, 50], [1225, 600, 150]), ([, y, z]) => z - table([[350, 175], [650, 125], [770, 75]])(y)),
  bibStay: boxed([425, 0, 0], [625, 35, 275]),
  rearBrace: boxed([XR + 375, 0, 310], [XR + 625, 375, 350]),
  rearDrive: boxed([XR + 165, 0, 725], [XR + 630, 25, 1000]),
  rearPylon: seen([[XR, 300], [XR, 450], [XR + 200, 825], [XR + 450, 825], [XDIF + 400, 300]], 50, 110),
});
/** How far a point of the car lies outside a volume; the left side is mirrored. */
export const beyond = (name, [x, y, z]) => VOLUMES[name]([x, Math.abs(y), z]);

/** Smallest survival cell in front of the cockpit (FIA RV-CH-FRONT-MIN): half width and height at X. */
export const cellMin = (x) => ({ half: table([[XC - 2030, 134], [XC - 1330, 190], [XC - 875, 245]])(x), height: table([[XC - 2030, 300], [XC - 875, 415]])(x) });

/** Fuel cell: outline seen from the side, half width, wall. */
export const FUEL_CELL = Object.freeze({ side: Object.freeze([[1496, 202], [2060, 202], [2060, 548], [1712, 584]].map(Object.freeze)), half: 304, bay: 124 });
/** Litres in the drawn cell, less the room it leaves for the two tanks behind it and its rounded edges (tests/car.test.mjs measures it). */
export const fuelLitres = () => {
  const p = FUEL_CELL.side, area = Math.abs(p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * z; }, 0)) / 2;
  return (area * 2 * FUEL_CELL.half - FUEL_CELL.bay * 300 * 380) / 1e6 - 3;
};
export const LENGTH = 1245 + 4140; // nose tip to rear light, mm
