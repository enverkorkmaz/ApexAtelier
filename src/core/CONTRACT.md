# Core contract

`src/core` holds dimensions and motion. It is plain JavaScript and must never import a renderer.
Units: mm, degrees at the API edge, seconds, m/s, m/s². All functions are pure.

## Frame
Cylinder frame. Origin on the crank axis. +Y runs up the cylinder axis, Z is the crank axis,
+X is the exhaust (outboard) side, -X the intake (inboard) side.

## Cycle
`deg` is the crank angle in a 720° cycle; any real number is accepted and wraps.
0 = top dead centre at the start of the power stroke. Power 0-180, exhaust 180-360, intake 360-540,
compression 540-720. The crank pin is at (r sin deg, r cos deg).

## spec.js
`SPEC` (frozen) contains: bore, displacementCc (whole engine), cylinders, stroke, rodLength, deckHeight,
compressionRatio, pinToCrown, injectorTilt, intake/exhaust `{ headDia, lift, opens, closes, tilt, x, z }`.
stroke is derived from bore, displacement and cylinder count.

## kinematics.js
- `wrap(deg)` -> [0,720)
- `strokeName(deg)` -> 'power' | 'exhaust' | 'intake' | 'compression'
- `pinHeight(deg)` -> piston-pin height above the crank axis, mm
- `crownHeight(deg)` -> pinHeight + pinToCrown (flat crown reference)
- `rodAngle(deg)` -> degrees, signed; rotating the rod's +Y axis by this angle about +Z (right-handed)
  aligns it from crank pin to piston pin
- `pistonVelocity(deg, rpm)` -> m/s, positive upward
- `pistonAcceleration(deg, rpm)` -> m/s², positive upward
- `meanPistonSpeed(rpm)` -> m/s
- `valveLift('intake'|'exhaust', deg)` -> mm along the valve axis, 0 when closed, `lift` at the middle of
  the open period, smooth and never negative
- `sweptVolume(deg)` -> cc above the flat crown reference relative to top dead centre
- `cylinderVolume(deg)` -> cc, clearance volume plus sweptVolume; max/min equals compressionRatio
- `fuelEnergyFlow(rpm)` -> MJ/h, FIA limit: 0.27 N + 165 below 10500 rpm, 3000 from there up
- `fuelEnergyPerCycle(rpm)` -> kJ per cylinder per four-stroke cycle at that limit

## clearance.js
- `valvePistonGap('intake'|'exhaust', deg)` -> smallest vertical gap in mm between valve head and the real
  piston crown, pockets included
- `minimumGap()` -> `{ gap, deg, valve }` over the whole cycle

## cam.js
- `followerPose(kind, deg)` -> `{ angle, lift }`, finger-follower angle in degrees and the lift it produces
- `camProfile(kind)` -> array of [u, v] points of one closed lobe in the cam's own frame
- `camGap(kind, deg)` -> smallest signed distance in mm between lobe and follower pad; ~0 means touching,
  negative means overlap. It must stay within ±0.05 mm at every angle.

# Whole engine

## Frames
Engine frame: origin on the crank axis under the middle row, +Z to the front of the car, +Y up, +X to the
right bank (the viewer's right when looking at the engine from the front). The crank turns clockwise seen
from the front, so a pin at the top moves towards +X.
Bank frame: the cylinder frame above, with origin on the crank axis. +Y along the bank's cylinders, +x
outboard (exhaust side) in BOTH banks, so the left bank is a mirror image. Banks lean 45° each side.

## v6.js
- `V6` `{ bankAngle, boreSpacing, rodOffset, throws }`. Both rods of a row share one crank pin and sit
  `rodOffset` in front of or behind its centre. `throws[row]` is the pin angle at crank angle 0, clockwise
  from +Y seen from the front.
- `CYLINDERS` six `{ id, bank, row, firesAt, z }`. 1-3 right bank, 4-6 left, row 0 at the front.
  `firesAt` is the crank angle (0..720) of the cylinder's firing top dead centre; there the shared pin must
  lie on that bank's axis.
- `FIRING_ORDER` ids in firing order. A 90° V6 on three pins fires at alternating 90° and 150° gaps.
- `cycleAngle(id, crankDeg)` -> angle for the kinematics functions
- `bankTilt(bank)` -> +45 right, -45 left (clockwise from +Y)
- `crankPin(row, crankDeg)` -> [x, y, z] in the engine frame
- `toEngine(bank, [x, y, z])` -> engine frame
- `TURBO` `{ axis:[x,y], compressorDia, compressorLength, turbineDia, turbineLength, gap, compressorRear,
  maxRpm }`; FIA C5.3: shaft within 25 mm of the centre plane, 100-110, 30-35, 90-100, 35-40, gap <= 175,
  150000 rpm. `turboRpm(rpm)` never exceeds maxRpm.
- `MOUNTS` `{ chassisFace, gearboxFace, studDia, front, rear }`: the FIA C5.4 studs in the engine frame, right side only.
  `fromCar([XPU, Y, Z])` turns the rule's car axes into it: x = Y, y = Z - 90, z = chassisFace - XPU. The faces are
  480 mm apart by rule. Where the block sits between them (`chassisFace`) is our choice.
- `GEAR_MODULE` and `GEARS` `{ id, teeth, x, y, turn, phase, meshes }` in the engine frame. Pitch diameter is
  teeth * module. `meshes` names the gear that drives it (null for 'crank'). `turn` is the signed speed ratio
  to the crank, + for clockwise like the crank. A gear is drawn at angle `phase - turn * crankDeg` degrees,
  counter-clockwise positive, with tooth centres at that angle + k*360/teeth. Meshing gears touch at their
  pitch circles, turn opposite ways, and on the line of centres a tooth of one faces a gap of the other at
  every crank angle. No two gears that do not mesh may overlap (outside radius = pitch radius + module).
  Cam gears are '<bank>-intake' and '<bank>-exhaust', turn at half crank speed, and sit on the camshaft
  axes. In the bank frame the exhaust cam turns counter-clockwise and the intake cam clockwise.
- `meshed(gear, id, teeth, [x, y])` -> a gear placed there, turned so that its teeth meet the gaps of `gear`.
- In the left bank's mirrored frame the crank turns the other way: the pin is at (-r sin a, r cos a) and the rod
  angle is -rodAngle(a), with a = cycleAngle. Heights, valves and cams need no change.

## pumps.js
- `PUMP_AXIS` [x, y] of the pumps' shaft line, right side; the left mirrors x. `PUMP_MODULE`, `PUMP_GEARS` (same fields as
  `GEARS`: 'pump-crank', 'pump-<side>-idler', 'pump-<side>') and `PUMP_RATIO`, pump speed against the crank.
- `GEROTOR` `{ inner, outer, eccentricity, pitch, tooth, ringDia, thick }`: the inner rotor turns on the origin, the ring on
  [-eccentricity, 0]. `innerRotor(n)` -> outline points. `ringHollow(x, y)` -> negative inside the ring's hollow, seen from the
  ring's centre. `rotorAngles(shaftDeg)` -> `{ inner, ring }`. The rotor touches the ring at every angle and never enters it.
- `FUEL_PUMP` `{ lobes, lift, near, roller, z }`, `plungerHeight(angle)` -> roller centre above the camshaft axis, and
  `fuelLobe(n)` -> the cam outline that produces it.

## ers.js
- `ERS_LIMITS` `{ power, efficiency, crankTorque, volts, windowMJ, rechargeMJ, motorRpm, motorKg, caseKg }`: FIA limits only
  (kW, Nm at the crank, V, MJ, rpm, kg).
- `MGUK`: the electric motor and its planetary gear, on the crank axis ahead of the engine; z values in the engine frame. The
  crank turns the carrier, the ring stands still, the sun turns the rotor `MOTOR_RATIO` = 1 + ring / sun times as fast, the same
  way. `motorRpm(rpm)` stays at or below the 60000 rpm limit up to 12000 rpm engine speed.
- `crankTorque(rpm)` -> most torque the motor may add at the crank: 500 Nm up to `FULL_POWER_RPM`, then 350 kW * 0.97.
- `PLANETARY` `{ sun, planets, reach }`, same fields as `GEARS`. Planet centres are given for crank angle 0 and travel with the
  crank; `turn` and `phase` are absolute. The ring has a tooth at angle 0 + k*360/ring. Teeth face gaps at every crank angle.
- `CELLS`, `CELL_COUNT`, `PACK_VOLTS`, `PACK_AMPS`, `FULL_POWER_SECONDS`: all cells in series, full voltage below 1000 V.
- `CASE`: outline of the battery case, a U around the motor. `inErsVolume([x, y, z])` tests a point against the cross-section of
  RV-PU-ERS (Appendix C2.3) and the chassis face. The front end of that volume is an FIA CAD surface that is not public.

## cooling.js
- `COOLING_LIMITS` FIA limits for coolers, the relief valve and how far out oil may be
- `COOLERS` three per side, rear to front: `{ id, length, angle, thick, pitch, tube, wall, tank, from, up, tubes }`. `from` is [y, z] of
  the lower rear end in the engine frame, `up` the [y, z] direction along the row. Each is flatter than the one behind it.
- `CORE` `{ centre, half, outer }`: middle and half width of every core across the car, depth of the outer tank
- `onCooler(id, side, [x, s, n])` -> engine frame; x outboard from the core's middle, s along the row, n towards the engine
- `tubeArea(cooler)` mm², `faceArea(id)` m² for both sides
- `OIL_TANK`, `TANK_SHAPE`, `OIL_TANK_LITRES`; `bow` and `narrowing` describe its rounded shape

# Whole car

## Frame
Car coordinates `[X, Y, Z]` in mm: X runs back from the front axle, Y outboard from the middle, Z up from the reference
plane, the flat bottom of the car. `place([X, Y, Z])` gives the engine frame `[Y, Z - 90, 2280 - X]`, in which everything
is drawn. The road lies at `CAR.ground`.

## car.js
- `CAR` stations the rules measure from; `CAR_LIMITS` the FIA numbers quoted on cards; `TYRES`, `HUBS`, `CAMBER`.
- `VOLUMES[name]([x, |y|, z])` -> how far a point lies outside an FIA reference volume, mm; zero or less is inside.
  `beyond(name, point)` does the same for both sides of the car. Drawn bodywork must stay inside.
- `GEAR_PAIRS`, `GEARBOX`, `PAIR_ORDER`, `pairX(gear)`: the gearbox. `totalRatio(gear)` is crank turns per turn of the rear
  wheels, `roadSpeed(rpm, gear)` km/h. The upper shaft turns `FIXED_RATIO` times as fast as the wheels.
- `LINKS` the ball joints of one side. `lift(axle, travel)` -> `{ low, top, lean }`, the outer joints and the lean of the
  wheel after it moved up by `travel` mm; the arms keep their length.
- `DIFF` the differential's sizes. `cornerSplit(steer)` -> the share by which the outer rear wheel runs ahead of the
  differential's case, and the inner one behind it, at a steering angle in degrees.
- `fuelLitres()` volume of the drawn fuel cell.

## tunnel.js
Metres in the car frame, wind along X, speeds as shares of the wind. Reads what `tools/tunnel` worked out beforehand.
- `readFlow(buffer)` -> `{ drag, lift, centre, parts, wheelbase, near, far, skin }` from an unzipped file of `src/assets/tunnel`.
  Forces are areas in m²: force / (½ density speed²), lift upward. `parts[name]` is [back, right half's side force, up].
- `airAt(flow, x, y, z, out)` -> share of air around the point; `out` = speed x, y, z and the energy left (1 undisturbed)
- `follow(flow, from, { count, step, seed }, way, look, at)` -> the way of the air as x, y, z, time, and beside it speed,
  how far it has been stirred, whether it goes on, a 1 that fades to its end
- `forces(flow, km/h)` -> newtons; `down` counts downwards, `front` is the front axle's share
- `nozzles('all' | 'row' | 'level', place)` -> [y, z above the ground] of the smoke rake

## carParts.js
Cards of the car's own parts, in the same form and under the same source rules as parts.js.
