// How the burn is shown: representative timing on a Wiebe curve, not a combustion simulation.
import { SPEC } from './spec.js';
import { wrap, cylinderVolume, clearanceVolume } from './kinematics.js';

export const BURN = Object.freeze({ spark: -22, duration: 62, gamma: 1.3, reach: 47 });

/** deg: cycle angle, 0 = firing top dead centre.
 *  spark 0..1, burnt 0..1 (mass fraction), radius mm of the flame front from the plug, heat 0..1. */
export function combustion(deg) {
  const a = wrap(deg), d = a > 540 ? a - 720 : a, t = (d - BURN.spark) / BURN.duration;
  if (t <= 0 || d > 300) return { spark: 0, burnt: 0, radius: 0, heat: 0 };
  const burnt = 1 - Math.exp(-5 * t ** 2.6);
  // Burnt gas cools as it expands, then drops quickly once the exhaust valves open.
  const expansion = (cylinderVolume(d) / clearanceVolume) ** (1 - BURN.gamma);
  const blowdown = Math.exp(-Math.max(0, d - SPEC.exhaust.opens) / 28);
  return {
    spark: Math.exp(-(((d - BURN.spark - 5) / 6) ** 2)),
    burnt,
    radius: BURN.reach * Math.min(1, 0.06 + t * 1.25),
    heat: Math.min(1, t * 6) * expansion * blowdown,
  };
}

/** 0..1: a short mark for "this cylinder fires now". Over well before the next one, 90 degrees later at the soonest. */
export const flash = ({ spark, burnt, heat }) => Math.min(1, spark + 1.6 * heat * (1 - burnt));
