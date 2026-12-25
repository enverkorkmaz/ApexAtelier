# Apex Atelier

**A 2026 Formula 1 power unit you can run, cut open and take apart.**

![The whole power unit: the orange battery case around the electric motor, the running V6 behind it and a row of coolers on each side](docs/engine.jpg)

The whole V6 moves as it should: crankshaft, six cylinders, both heads, 24 valves, four camshafts and their gear train, turbocharger, foil-wrapped exhaust headers, wastegates, throttles, plenum, fuel lines, wiring, and water and oil pumps whose rotors turn inside their casings. Ahead of it sits the electric side: the motor that drives the crank through its own planetary gear, and the battery with its power electronics. A sloping row of coolers stands on each side, joined to the engine by water, oil and air pipes. It is the first step towards a whole car that you can explore down to its smallest part.

## Look inside

![A cut across the engine: two cylinders, pistons, a connecting rod, valves and cams](docs/section.jpg)

Cut the engine across, along a bank or down the middle while it runs.

![The engine taken apart](docs/parts.jpg)

Pull it apart with one slider, or hide the housings and watch the moving parts.

| Inside the battery case | The electric motor, cut open |
|---|---|
| ![Four stacks of cells under their monitoring boards, the bars and the power electronics](docs/battery.jpg) | ![Rotor, stator, cooling jacket, planetary gear and the shaft to the crank](docs/motor.jpg) |

![The cooling seen from behind: three coolers on each side, the pipes to the turbo and the engine, the oil tank and the coolant tank](docs/cooling.jpg)

Three coolers on each side: the rear one for the turbo's hot air, the middle one for the engine's water, the front one for the battery or the electric motor. A checkbox hides the cooling, so you can see the engine behind it.

![The app with the exhaust headers selected and their card open](docs/app.jpg)

Click any part for a card in English or Turkish. Every number says where it comes from.

| Turbo and exhaust | One cylinder up close |
|---|---|
| ![Turbocharger, tailpipe and wastegates](docs/turbo.jpg) | ![One cylinder at the moment of ignition](docs/cylinder.jpg) |

## Run it

Needs Node.js. Double-click `Start.cmd`, or:

    npm ci
    npm run dev

Open http://127.0.0.1:5328. Drag to rotate, scroll to zoom, click a part to read about it. The model is built in your browser, which takes a few seconds: five red lights come on as the work advances, and the engine runs when they go out. Space pauses, the arrow keys turn the crank by two degrees, Escape closes the card. English and Turkish.

## What is real

Every number on a part card says where it comes from:

- **FIA rule**: inside the limits of the 2026 Formula 1 Regulations, Section C, issue 21 (19 October 2026).
- **Calculated**: follows from those limits, such as the 53.05 mm stroke.
- **Representative**: our own plausible choice. Teams keep their real designs secret.

The engine is bolted into the car where the rules say: six studs to the chassis, four to the gearbox, 480 mm between the two faces. The turbo sits close behind the block with its nose in the V, and each bank's exhaust enters it from its own side, as in the FIA's own sketch. Its exact place is our choice. The rules also keep it inside a volume that the FIA publishes only as CAD data for teams and engine makers; we have not seen that file, so the turbo is not checked against it.

The electric motor and battery follow the rules on place, speed, torque, voltage and colour: at least 70 % of the battery case must be orange. Their shapes follow published photos and drawings; sizes, gear ratio and the U-shaped case are our own. The front end of the space the FIA reserves for them is again CAD data we have not seen.

The coolers follow the rules on material, tube wall and tube size, and stay inside the space the bodywork rules leave. There is one oil tank, and the coolant tank has its relief valve with a pressure sensor beside it. Where the coolers stand, their shape and their size are our own, after published photos of real cars. How much heat they carry away is not calculated.

The motion is exact for these dimensions. Cam lobes are computed from the path of the follower, and the piston crown is shaped so the closed chamber gives 16:1. The six cylinders fire 1-5-2-6-3-4 at gaps of 150° and 90°, as a 90° V6 with three crank pins must. Turbo speed is drawn at a fixed 12 times crank speed; the real one follows the exhaust gas. The flame starts at the plug, spreads, cools as the gas expands and leaves with the exhaust; its timing is representative and its look is a visual aid. Closed metal lets it shine through, and `?flame=0` hides it. This is not a combustion simulation.

## Roadmap

| | Stage | Status |
|---|---|---|
| 1 | One running cylinder with part cards | Done |
| 2 | The whole V6: block, heads, camshafts, turbo, exhaust, sections | Done |
| 2.5 | A more realistic look. WebGPU was tried and helped only a little. The outside now follows photos of real engines and the FIA mounting points: triangular side frames, slim cam covers, one foil-wrapped exhaust bundle, a round plenum, a front cover, a compact turbo tucked in behind the block, and the pipes, cables and sensors around it. The pumps have real insides and are driven by gears from the crank | Done |
| 3 | The power unit: MGU-K, battery, and cooling with its radiators, oil coolers, tanks, pumps and pipes | Done |
| 4 | The whole car | Planned |
| 5 | Workshop: change dimensions and see what happens | Planned |
| 6 | A second vehicle | Planned |

## Built to change renderer

`src/core` holds dimensions, motion and part texts, and never imports a renderer. `src/view` draws them with Three.js. The GLB button saves the model in metres for Blender, Unity or Unreal. The file holds shapes, part names and base materials in the current pose, without the motion or the fine surface grain.

## New view (trial)

The **New view** button, or `?renderer=webgpu`, draws the same engine with WebGPU: contact shadows, reflections between parts and in the floor, and steadier edges. The standard view stays the default and opens by itself where WebGPU is missing. `?fx=base` turns the effects off; `?fx=ao,ssr,bloom` picks them.

Frames per second of the whole power unit at 1280x720, no cap, playing:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Standard | 165 | 27 |
| New view | 76 | 16 |
| Standard, cut across | 97 | 18 |
| New view, cut across | 50 | 14 |

The Intel numbers changed from run to run, between 27 and 42 for the standard view.

A paused engine is not drawn again until something changes, so it leaves the graphics chip alone.

**Laptops with two graphics chips:** Chrome on Windows picked the slow Intel chip here. In Windows Settings, Display, Graphics, set Chrome to High performance and restart it. The tools below ask for the fast chip themselves.

## Check it

    npm test                  # motion, FIA limits, and gaps measured on the drawn surfaces
    node tools/check.mjs      # drives the app in Chrome; needs npm run dev
    node tools/gpu.mjs        # the same for the new view
    node tools/speed.mjs "?model=v6"   # uncapped fps; PLAIN=1 uses the chip Chrome picks
    node tools/hidden.mjs     # which parts nobody can see while the engine is closed
    node tools/docs.mjs       # retakes the pictures on this page
    node tools/look.mjs hero "?deg=60&view=hero"   # saves shots/hero.png

`?model=` is unit (the default), v6 (the engine alone) or cylinder. `?deg=` freezes the crank. `?cut=` is across, bank or middle, with `?at=` in mm. `?view=` accepts hero, front, rear, side, top, turbo, header, gears and bank for the V6, hero, front, rear, side, top, battery, motor and cooling for the whole power unit, and hero, front, crown, train, crank and chamber for the cylinder. `?explode=1`, `?part=rod`, `?housing=0`, `?cooling=0` and `?clean=1` also work.

An [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) project, under the [MIT License](LICENSE). Not affiliated with Formula 1, the FIA or any team.

[Türkçe](README.tr.md)
