// Dimensions of one cylinder of a 2026 F1 V6. See CONTRACT.md for frame and units.
const freeze = (o) => {
  Object.values(o).forEach((v) => v && typeof v === 'object' && freeze(v));
  return Object.freeze(o);
};

const bore = 80;
const displacementCc = 1600;
const cylinders = 6;

export const SPEC = freeze({
  bore,
  displacementCc,
  cylinders,
  stroke: (displacementCc * 1000) / cylinders / (Math.PI * (bore / 2) ** 2),
  rodLength: 120,
  deckHeight: 168,
  compressionRatio: 16,
  pinToCrown: 21,
  pistonPinDia: 18.5,
  crankPinDia: 42,
  mainJournalDia: 45,
  // x, z: valve-head centre on the chamber roof. opens/closes: cycle degrees.
  intake: { headDia: 32.6, lift: 12, opens: 345, closes: 590, tilt: 10, x: -15, z: 17.4 },
  exhaust: { headDia: 28, lift: 11, opens: 130, closes: 375, tilt: 10, x: 18, z: 16 },
  injectorTilt: 74, // degrees between injector and cylinder axis; leaves room for the intake pipe above it
  valveStemDia: 5,
  valveLength: 100,
});

export const RAD = Math.PI / 180;
export const crankRadius = SPEC.stroke / 2;
export const sideOf = (kind) => (kind === 'intake' ? -1 : 1);
// Underside of the pent roof above the deck, ridge along Z.
export const roofHeight = (x) =>
  SPEC.deckHeight + (SPEC.bore / 2 - Math.abs(x)) * Math.tan(SPEC.intake.tilt * RAD);
