// The electric side: MGU-K with its planetary gear, and the battery with its power electronics. Renderer-free.
// Limits marked FIA come from 2026 Section C issue 21; every other dimension here is our own choice.
import { MOUNTS, fromCar, meshed } from './v6.js';

/** FIA C5.2, C5.17, C5.18: electrical power, recharge and torque limits. Torque is counted at the crankshaft. */
export const ERS_LIMITS = Object.freeze({ power: 350, efficiency: 0.97, crankTorque: 500, volts: 1000, windowMJ: 4, rechargeMJ: 8.5, motorRpm: 60000, motorKg: 20, caseKg: 35 });

/**
 * Motor and gear on the crankshaft's own axis, ahead of the engine. z values in the engine frame.
 * The crank turns the planet carrier, the ring stands still in the casing, the sun sits on the motor's shaft.
 */
export const MGUK = Object.freeze({
  sun: 16, planet: 20, ring: 56, planets: 4, module: 2, gearZ: [234, 250],
  rotorDia: 80, airGap: 1.2, statorDia: 136, stack: [284, 414], slots: 24, poles: 4, casingDia: 154, ends: [200, 455],
});
/** Motor turns per crank turn. */
export const MOTOR_RATIO = 1 + MGUK.ring / MGUK.sun;
export const motorRpm = (rpm) => rpm * MOTOR_RATIO;
/** Most torque the motor may add at the crank, Nm: the torque limit at low speed, the power limit above it. */
export const crankTorque = (rpm) => Math.min(ERS_LIMITS.crankTorque, (ERS_LIMITS.power * 1000 * ERS_LIMITS.efficiency) / ((rpm * Math.PI) / 30));
/** Crank speed from which the full 350 kW can be used. */
export const FULL_POWER_RPM = (ERS_LIMITS.power * 1000 * ERS_LIMITS.efficiency) / ERS_LIMITS.crankTorque / (Math.PI / 30);

/** Sun and planets as in v6.js GEARS, at the carrier's zero position; the planets' centres travel with the crank. */
export const PLANETARY = (() => {
  const sun = { id: 'sun', teeth: MGUK.sun, x: 0, y: 0, turn: MOTOR_RATIO, phase: 0, meshes: null };
  const reach = ((MGUK.sun + MGUK.planet) * MGUK.module) / 2;
  const planets = Array.from({ length: MGUK.planets }, (_, i) => {
    const a = (i / MGUK.planets) * 2 * Math.PI;
    return Object.freeze({ ...meshed(sun, `planet${i + 1}`, MGUK.planet, [reach * Math.cos(a), reach * Math.sin(a)]), turn: 1 - ((MOTOR_RATIO - 1) * MGUK.sun) / MGUK.planet });
  });
  return Object.freeze({ sun: Object.freeze(sun), planets: Object.freeze(planets), reach });
})();

/** Battery: thin pouch cells, all in series, in four stacks of 54. */
export const CELLS = Object.freeze({ stacks: 4, perStack: 54, size: [205, 114, 2], pitch: 2.5, fullVolts: 4.2, volts: 3.7 });
export const CELL_COUNT = CELLS.stacks * CELLS.perStack;
export const PACK_VOLTS = Object.freeze({ full: CELL_COUNT * CELLS.fullVolts, nominal: CELL_COUNT * CELLS.volts });
/** Current at full power and nominal voltage, A. */
export const PACK_AMPS = (ERS_LIMITS.power * 1000) / PACK_VOLTS.nominal;
/** Seconds of full power that the 4 MJ window holds. */
export const FULL_POWER_SECONDS = (ERS_LIMITS.windowMJ * 1000) / ERS_LIMITS.power;

/**
 * Battery case: a U seen from above, its two arms on either side of the motor. Half widths and z in the engine frame.
 * The lid steps up over the cells, from `top` to `crown`.
 */
export const CASE = Object.freeze({ half: 224, flange: 5, tunnel: 96, rear: 212, tunnelEnd: 462, front: 790, floor: -88.5, joint: -14, top: 58, crown: 71, crownZ: [472, 782], crownHalf: 214 });

/** FIA Appendix C2.3, RV-PU-ERS: is the point inside the cross-section and ahead of the chassis face? Its front surface is not public. */
const SECTION = [[0, 1], [240, 1], [280, 4.1], [280, 51], [230, 51], [230, 380], [0, 380]].map(([y, z]) => { const p = fromCar([0, y, z]); return [p[0], p[1]]; });
export const inErsVolume = ([x, y, z]) => {
  const X = Math.abs(x);
  if (z < MOUNTS.chassisFace - 1e-6) return false;
  const near = 1e-6;
  let odd = false;
  for (let i = 0, j = SECTION.length - 1; i < SECTION.length; j = i++) {
    const [ax, ay] = SECTION[j], [bx, by] = SECTION[i];
    if ((ax || bx) && ay > y !== by > y && X - near < ax + ((y - ay) * (bx - ax)) / (by - ay)) odd = !odd;
  }
  return odd;
};
