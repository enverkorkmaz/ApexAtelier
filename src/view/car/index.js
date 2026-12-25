// The whole car: our power unit in its place, and around it the gearbox, the running gear, the cockpit and the bodywork.
import { FIXED_RATIO, cornerSplit, totalRatio } from '../../core/car.js';
import { RAD } from '../../core/spec.js';
import { createRig } from '../rig.js';
import { v6Steps } from '../v6.js';
import { bodySteps } from './body.js';
import { wheelSteps } from './wheels.js';
import { gearboxSteps } from './gearbox.js';
import { cockpitSteps } from './cockpit.js';
import { lineSteps } from './lines.js';

export function* carSteps() {
  const rig = createRig('car');
  const moving = [];
  for (const steps of [bodySteps, wheelSteps, gearboxSteps, cockpitSteps]) moving.push(yield* steps(rig));
  // Last of the car's own parts: the lines hang on the arms, so they are posed after them.
  moving.push(yield* lineSteps(rig, moving[1]));
  const engine = yield* v6Steps({ electric: true });
  rig.root.add(engine.root);
  // The car's own parts first, then the engine's. Taking the car apart leaves the engine in one piece.
  const parts = new Map([...rig.parts, ...engine.parts]);
  const road = { turned: null, roll: 0, split: 0 };
  /** total: crank degrees that never wrap; gear 1 to 8; steer in degrees at the wheels; travel in mm; straight 0 to 1. */
  function pose(deg, { total = deg, gear = 4, steer = 0, travel = 0, straight = 0 } = {}) {
    engine.pose(deg);
    const on = ((total - (road.turned ?? 0)) * RAD) / totalRatio(gear);
    road.roll += on; road.split += on * cornerSplit(steer);
    road.turned = total;
    const now = { lay: -total * RAD, main: road.roll * FIXED_RATIO, roll: road.roll, split: road.split, gear, steer, travel, straight };
    rig.place();
    for (const m of moving) m.pose(now);
  }
  return { root: rig.root, parts, own: [...rig.parts.keys()], engine, pose, setExplode: rig.setExplode, setFlame: engine.setFlame };
}
