import { SPEC, RAD, crankRadius as r } from './spec.js';

const L = SPEC.rodLength;
const area = Math.PI * (SPEC.bore / 2) ** 2;

export const wrap = (deg) => ((deg % 720) + 720) % 720;
export const strokeName = (deg) =>
  ['power', 'exhaust', 'intake', 'compression'][Math.min(3, Math.floor(wrap(deg) / 180))];

export const pinHeight = (deg) => {
  const a = deg * RAD;
  return r * Math.cos(a) + Math.sqrt(L * L - (r * Math.sin(a)) ** 2);
};
export const crownHeight = (deg) => pinHeight(deg) + SPEC.pinToCrown;
export const rodAngle = (deg) => Math.asin((r * Math.sin(deg * RAD)) / L) / RAD;

const omega = (rpm) => (rpm * 2 * Math.PI) / 60;

export const pistonVelocity = (deg, rpm) => {
  const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD);
  const q = Math.sqrt(L * L - r * r * s * s);
  return ((-r * s - (r * r * s * c) / q) * omega(rpm)) / 1000;
};
export const pistonAcceleration = (deg, rpm) => {
  const s = Math.sin(deg * RAD), c = Math.cos(deg * RAD);
  const q = Math.sqrt(L * L - r * r * s * s);
  const second = -r * c - (r * r * (c * c - s * s)) / q - (r ** 4 * s * s * c * c) / q ** 3;
  return (second * omega(rpm) ** 2) / 1000;
};
export const meanPistonSpeed = (rpm) => (2 * SPEC.stroke * rpm) / 60000;

export const valveLift = (kind, deg) => {
  const { opens, closes, lift } = SPEC[kind];
  const t = wrap(deg - opens) / (closes - opens);
  return t < 1 ? lift * Math.sin(Math.PI * t) ** 2 : 0;
};

export const sweptVolume = (deg) => (area * (r + L - pinHeight(deg))) / 1000;
export const clearanceVolume = (area * SPEC.stroke) / 1000 / (SPEC.compressionRatio - 1);
export const cylinderVolume = (deg) => clearanceVolume + sweptVolume(deg);

export const fuelEnergyFlow = (rpm) => (rpm < 10500 ? 0.27 * rpm + 165 : 3000);
export const fuelEnergyPerCycle = (rpm) =>
  (fuelEnergyFlow(rpm) * 1000) / ((rpm / 2) * 60 * SPEC.cylinders);
