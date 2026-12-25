// Cooling: where the coolers, the oil tank and the coolant tank sit, and how their cores are built. Renderer-free.
// Limits marked FIA come from 2026 Section C issue 21 (C5.22, C7, C3.8); every other dimension here is our own choice.
import { RAD } from './spec.js';

/** FIA C7.4.1 and C5.22.1: tube wall and inner cross-section, fin thickness, opening pressure of the relief valve. */
export const COOLING_LIMITS = Object.freeze({ tubeWall: 0.18, tubeArea: 10, fin: 0.05, reliefBar: 3.75, bodyHalf: 715, bodyTop: 600, oilHalf: 750 });

/**
 * Three coolers in a row on each side, from the rear up to the front. Each one is flatter than the one behind it,
 * so together they follow a sidepod's roof. `length` runs along the row, `thick` is the way of the air.
 * Tubes run across the car: `tube` is their outer height, `pitch` the distance from one to the next. `tank` is the
 * depth of the tank on the engine's side, which carries both connections; the liquid turns back in the outer one.
 */
export const COOLERS = Object.freeze((() => {
  const list = [
    { id: 'charge', length: 300, angle: 50, thick: 74, pitch: 11.5, tube: 5, wall: 0.4, tank: 46 },
    { id: 'water', length: 240, angle: 38, thick: 60, pitch: 7.5, tube: 1.9, wall: 0.25, tank: 34 },
    { id: 'ers', length: 126, angle: 26, thick: 48, pitch: 6.3, tube: 1.7, wall: 0.25, tank: 25 },
  ], GAP = 13;
  let [z, y] = [100, -30];
  return list.map((c) => {
    const s = Math.sin(c.angle * RAD), q = Math.cos(c.angle * RAD), from = Object.freeze([y, z]);
    z += (c.length + GAP) * q; y += (c.length + GAP) * s;
    return Object.freeze({ ...c, from, up: Object.freeze([s, q]), tubes: Math.floor(c.length / c.pitch) });
  });
})());
/** Middle of a core across the car, its half width, and the depth of the outer tank. */
export const CORE = Object.freeze({ centre: 550, half: 128, outer: 22 });
export const cooler = (id) => COOLERS.find((c) => c.id === id);
/** A point of a cooler in the engine frame: x outboard from its middle, s mm along the row, n mm to its engine side. */
export const onCooler = (id, side, [x, s, n]) => {
  const { from: [y, z], up: [a, b] } = cooler(id);
  return [side * (CORE.centre + x), y + a * s + b * n, z + b * s - a * n];
};
/** Clear cross-section of one tube, mm². */
export const tubeArea = (c) => (c.tube - 2 * c.wall) * (c.thick - 2 * c.wall);
/** Face area of a cooler type on both sides together, m². */
export const faceArea = (id) => (2 * 2 * CORE.half * cooler(id).length) / 1e6;

/** Oil tank: upright in front of the engine, over the electric motor. */
export const OIL_TANK = Object.freeze({ half: [90, 58], bottom: 116, top: 408, z: 264, wall: 1.8 });
/** How round its ends and its cross-section are: 1 is an ellipse, 0 a box. */
export const TANK_SHAPE = Object.freeze({ ends: 0.36, sides: 0.6 });
export const bow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
/** Height t (-1 to 1) to the share of the full width that is left there. */
export const narrowing = (t, e) => (1 - Math.abs(t) ** (2 / e)) ** (e / 2);
/** Volume inside the tank's walls, litres. */
export const OIL_TANK_LITRES = (() => {
  const { half: [a, b], bottom, top, wall } = OIL_TANK, n = 2000, mean = (f) => Array.from({ length: n }, (_, i) => f(((i + 0.5) / n) * 2 - 1)).reduce((x, y) => x + y) / n;
  const section = 4 * (a - wall) * (b - wall) * mean((t) => narrowing(t, TANK_SHAPE.sides)); // superellipse
  return (section * mean((t) => narrowing(t, TANK_SHAPE.ends) ** 2) * (top - bottom - 2 * wall)) / 1e6;
})();
