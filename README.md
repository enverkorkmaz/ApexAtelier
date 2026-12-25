# Apex Atelier

**A 2026 Formula 1 car you can run, cut open and take apart, down to the piston rings.**

![The whole car: ivory and orange over bare carbon, the ivory breaking up into slats towards the tail](docs/car.jpg)

The car is built from the inside out. A running V6 with its electric motor, battery and cooling sits behind the driver's cell. A gearbox with eight real gear pairs takes the drive to the rear wheels. Around them stand suspension that moves, front wheels that steer, brakes, a cockpit, a floor and wings whose flaps lie flat for the straights. Apart from a few small markings, every part is a closed solid that you can click, cut or pull away. The carbon weave, the paint, the joints between panels and their screws are drawn on the surface.

## The car

| Without its bodywork | Down the middle |
|---|---|
| ![The engine, coolers and gearbox behind the survival cell, bodywork hidden](docs/open.jpg) | ![A cut along the middle of the car: nose, steering column, seat, fuel cell, battery, engine, gearbox](docs/car-section.jpg) |

Change gear and the shafts, the rear wheels and the road speed follow. Sliders steer the front wheels and move the suspension. One checkbox takes the bodywork off, another puts the wings into the position for straights.

![The car taken apart](docs/car-parts.jpg)

| Eight gears, the differential and the drive shafts | The cockpit |
|---|---|
| ![The gears without their case, with the tailpipe above them](docs/gearbox.jpg) | ![Steering wheel, seat and halo](docs/cockpit.jpg) |

## The power unit

![The whole power unit: the orange battery case around the electric motor, the running V6 behind it and a row of coolers on each side](docs/engine.jpg)

Buttons at the top switch between the whole car, the power unit, the engine alone and one cylinder. The V6 moves as it should: crankshaft, six cylinders, both heads, 24 valves, four camshafts and their gear train, turbocharger, wastegates, throttles, and water and oil pumps whose rotors turn inside their casings. Ahead of it sits the electric side: the motor that drives the crank through its own planetary gear, and the battery with its power electronics. A sloping row of coolers stands on each side.

![A cut across the engine: two cylinders, pistons, a connecting rod, valves and cams](docs/section.jpg)

Cut the engine across, along a bank or down the middle while it runs. **Sound on** lets you hear it: the note follows the engine speed you set.

![The engine taken apart](docs/parts.jpg)

Pull it apart with one slider, or hide the housings and watch the moving parts.

| Inside the battery case | The electric motor, cut open |
|---|---|
| ![Four stacks of cells under their monitoring boards, the bars and the power electronics](docs/battery.jpg) | ![Rotor, stator, cooling jacket, planetary gear and the shaft to the crank](docs/motor.jpg) |

![The cooling seen from behind: three coolers on each side, the pipes to the turbo and the engine, the oil tank and the coolant tank](docs/cooling.jpg)

Three coolers on each side: the rear one for the turbo's hot air, the middle one for the engine's water, the front one for the battery or the electric motor. A checkbox hides the cooling, so you can see the engine behind it.

![The app with the exhaust headers selected and their card open](docs/app.jpg)

Click any part for a card in English or Turkish. Every number says where it comes from.

**Show it alone** on the card clears everything else away, so you can turn, run and cut that one part. Two arrow buttons go through all the parts, and **Where it sits** draws the rest faintly around it.

| The steering wheel alone | Where the gears sit |
|---|---|
| ![The steering wheel by itself](docs/alone.jpg) | ![The gears inside a faint outline of the car](docs/place.jpg) |

| Turbo and exhaust | One cylinder up close |
|---|---|
| ![Turbocharger, tailpipe and wastegates](docs/turbo.jpg) | ![One cylinder at the moment of ignition](docs/cylinder.jpg) |

## Run it

Needs Node.js. Double-click `Start.cmd`, or:

    npm ci
    npm run dev

Open http://127.0.0.1:5328. Drag to rotate, scroll to zoom, click a part to read about it. The model is built in your browser, which took nine seconds here the first time and five after that: five red lights come on as the work advances, and the engine runs when they go out. Space pauses, the arrow keys turn the crank by two degrees, Escape closes the card. English and Turkish.

## What is real

Every number on a part card says where it comes from:

- **FIA rule**: inside the limits of the 2026 Formula 1 Regulations, Section C, issue 21 (19 October 2026).
- **Calculated**: follows from those limits, such as the 53.05 mm stroke.
- **Representative**: our own plausible choice. Teams keep their real designs secret.

The bodywork is our own drawing. The rules give each piece a space it must stay inside, and a test measures every drawn surface of the nose, survival cell, sidepods, engine cover, floor, wings, mirrors, rear crash structure and tailpipe against that space. The rules contain many more demands, on curves, gaps, loads and crash tests for example. Those are not checked, so this is not a legal car. Wheelbase, gears, shafts, brakes and hubs keep to the limits named on their cards. Tyre sizes are the ones a team has published. The halo is a standard part whose drawing is not public; ours follows pictures. The gurney strips, floor vanes, cooling gills and the fins on the brake drums are our own drawing too. The floor has no slots, because the rules ask for one piece without holes. One small winglet that the FIA prescribes for the floor is missing: its shape is published only as CAD data we have not seen. Brake pipes and cables follow routes of our own choice. The outside was compared with photos of 2026 cars, but the place of the camera and aerials, the spokes, the panel joints and the screws are our choice. The livery is our own and belongs to no team. Air flow, grip and lap times are not calculated.

The engine is bolted into the car where the rules say: six studs to the chassis, four to the gearbox, 480 mm between the two faces. The turbo sits close behind the block with its nose in the V, and each bank's exhaust enters it from its own side, as in the FIA's own sketch. Its exact place is our choice. The rules also keep it inside a volume that the FIA publishes only as CAD data for teams and engine makers; we have not seen that file, so the turbo is not checked against it.

The electric motor and battery follow the rules on place, speed, torque, voltage and colour: at least 70 % of the battery case must be orange. Their shapes follow published photos and drawings; sizes, gear ratio and the U-shaped case are our own. The front end of the space the FIA reserves for them is again CAD data we have not seen.

The coolers follow the rules on material, tube wall and tube size, and stay inside the space the bodywork rules leave. There is one oil tank, and the coolant tank has its relief valve with a pressure sensor beside it. Where the coolers stand, their shape and their size are our own, after published photos of real cars. How much heat they carry away is not calculated.

The motion is exact for these dimensions. Cam lobes are computed from the path of the follower, and the piston crown is shaped so the closed chamber gives 16:1. The six cylinders fire 1-5-2-6-3-4 at gaps of 150° and 90°, as a 90° V6 with three crank pins must. Turbo speed is drawn at a fixed 12 times crank speed; the real one follows the exhaust gas. The flame starts at the plug, spreads, cools as the gas expands and leaves with the exhaust; its timing is representative and its look is a visual aid. Closed metal lets it shine through, and `?flame=0` hides it. This is not a combustion simulation.

The sound is made in the browser, without recordings. Its pulses come at the gaps of 150° and 90° in which the cylinders fire, at the real speed of the engine even when the picture runs slower. The tone is representative.

## Roadmap

| | Stage | Status |
|---|---|---|
| 1 | One running cylinder with part cards | Done |
| 2 | The whole V6: block, heads, camshafts, turbo, exhaust, sections | Done |
| 2.5 | A more realistic look. WebGPU was tried and helped only a little. The outside now follows photos of real engines and the FIA mounting points: triangular side frames, slim cam covers, one foil-wrapped exhaust bundle, a round plenum, a front cover, a compact turbo tucked in behind the block, and the pipes, cables and sensors around it. The pumps have real insides and are driven by gears from the crank | Done |
| 3 | The power unit: MGU-K, battery, and cooling with its radiators, oil coolers, tanks, pumps and pipes | Done |
| 4 | The whole car: survival cell, cockpit, gearbox, wheels, brakes, suspension, steering, floor, wings and bodywork, with gear changes, steering, sections and taking apart | Done |
| 4.5 | The small parts: the inside of the differential, brake pipes and hoses, cables and sensors, small fins and gills. Faster drawing, cutting and opening | Done |
| 4.6 | Realism: the outside compared with photos of 2026 cars, a hall with a floor that mirrors the car, lacquered carbon, a livery, and engine sound | Done |
| 5 | Wind tunnel: a small trial first, then the whole car, and a flow view of air, water, oil, fuel and electricity | Planned |
| 6 | Workshop: change sizes and ratios and see what happens to top speed and acceleration | Planned |
| 7 | A guided tour, the app online, and a layout for phones | Planned |
| 8 | Rule check: test the bodywork against the FIA's demands on curves and gaps, and estimate the load and crash tests | Planned |

## Built to change renderer

`src/core` holds dimensions, motion and part texts, and never imports a renderer. `src/view` draws them with Three.js. The GLB button saves the model in metres for Blender, Unity or Unreal. The file holds shapes, part names and base materials in the current pose, without the motion or the fine surface grain.

## Speed

Frames per second at 1280x720, no cap, engine running:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Whole car | 230 | 32 to 42 |
| Bodywork off | 120 to 129 | 28 to 35 |
| Cut down the middle | 81 | 20 to 27 |
| Power unit alone | 180 | 32 to 36 |
| Whole car, camera turning | 160 | 33 to 37 |

The numbers change from run to run and fall when the chip gets hot.

A paused engine is not drawn again until something changes, so it leaves the graphics chip alone.

**Laptops with two graphics chips:** Chrome on Windows picked the slow Intel chip here. In Windows Settings, Display, Graphics, set Chrome to High performance and restart it. The tools below ask for the fast chip themselves.

## Shelved: the WebGPU view

`?renderer=webgpu` draws the same model with WebGPU: contact shadows, reflections between parts and steadier edges. It gained too little for its cost, so it has no button and does not get the finishes of stage 4.6. `?fx=base` turns its effects off; `?fx=ao,ssr,bloom` picks them.

## Check it

    npm test                  # motion, FIA limits, and gaps measured on the drawn surfaces
    node tools/check.mjs      # drives the app in Chrome; needs npm run dev
    node tools/gpu.mjs        # the same for the shelved WebGPU view
    node tools/speed.mjs "?model=v6"   # uncapped fps; PLAIN=1 uses the chip Chrome picks
    node tools/hidden.mjs     # which parts nobody can see while the engine is closed
    node tools/docs.mjs       # retakes the pictures on this page
    node tools/look.mjs hero "?deg=60&view=hero"   # saves shots/hero.png

`?model=` is car (the default), unit (the power unit), v6 (the engine alone) or cylinder. `?deg=` freezes the crank. `?cut=` is across, bank or middle, and through, middle or level for the car, with `?at=` in mm. `?view=` accepts hero, front, rear, side, top, nose, cockpit, pod, engine, gearbox, differential, wheel, brakeLines, rearBrakes and tail for the car, hero, front, rear, side, top, turbo, header, gears and bank for the V6, hero, front, rear, side, top, battery, motor and cooling for the whole power unit, and hero, front, crown, train, crank and chamber for the cylinder. For the car, `?gear=` is 1 to 8, `?steer=` is in degrees, `?travel=` in mm, `?straight=1` lays the wings flat and `?body=0` takes the bodywork off. `?explode=1`, `?part=rod`, `?housing=0`, `?cooling=0` and `?clean=1` also work. `?part=rod&solo=1` shows a part alone, with `&all=1` for every piece of it, `&place=1` for its place, or `&cut=` for a section.

An [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) project, under the [MIT License](LICENSE). Not affiliated with Formula 1, the FIA or any team.

[Türkçe](README.tr.md)
