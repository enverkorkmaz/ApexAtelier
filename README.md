# Apex Atelier

**A 2026 Formula 1 car you can run, cut open and take apart, down to the piston rings. It runs in your browser.**

[Türkçe](README.tr.md) · [Run it](#run-it) · [The wind tunnel](#the-wind-tunnel) · [What is real](#what-is-real) · [Roadmap](#roadmap) · [For developers](#for-developers)

![The whole car: ivory and orange over bare carbon, the ivory breaking up into slats towards the tail](docs/car.jpg)

The car is built from the inside out. A running V6 with its electric motor, battery and cooling sits behind the driver's cell. A gearbox with eight real gear pairs takes the drive to the rear wheels. Around them stand suspension that moves, front wheels that steer, brakes, a cockpit, a floor and wings whose flaps lie flat for the straights. Apart from a few small markings, every part is a closed solid that you can click, cut or pull away. The carbon weave, the paint, the joints between panels and their screws are drawn on the surface.

[![The film: the car coming apart, with the words Now see everything inside](docs/film.jpg)](docs/film.mp4)

[Watch the film](docs/film.mp4), 74 seconds with sound, or [download it in full quality](<https://github.com/enverkorkmaz/ApexAtelier/raw/film/apex-atelier-film.mp4>) (66 MB). Every picture in it comes from the app.

## What you can do

- **Run it.** Set the engine speed, slow it down to watch one stroke, change gear, steer, and switch the sound on.
- **Cut it open** while it runs: across, down the middle, along a cylinder bank or level from above.
- **Take it apart** with one slider, or take off the bodywork, the housings or the cooling.
- **Click a part.** The whole car has 100 part cards, each telling what the part does and where every number comes from. Any part can be shown alone.
- **Put it in the wind tunnel** and see smoke, air speed and pressure around the whole car.
- **Take it with you.** One button saves the model as a GLB file for Blender, Unity or Unreal.

| Model | What it shows |
|---|---|
| Whole car | Everything, 5.4 m from nose to tail |
| Power unit | The V6 with its electric motor, battery and cooling |
| V6 engine | The engine alone, with its turbo and exhaust |
| One cylinder | Piston, valves, plug and injector up close |

## The car

| Without its bodywork | Down the middle |
|---|---|
| ![The engine, coolers and gearbox behind the survival cell, bodywork hidden](docs/open.jpg) | ![A cut along the middle of the car: nose, steering column, seat, fuel cell, battery, engine, gearbox](docs/car-section.jpg) |

Change gear and the shafts, the rear wheels and the road speed follow. Sliders steer the front wheels and move the suspension. One checkbox takes the bodywork off, another puts the wings into the position for straights.

![The car taken apart](docs/car-parts.jpg)

| Eight gears, the differential and the drive shafts | The cockpit |
|---|---|
| ![The gears without their case, with the tailpipe above them](docs/gearbox.jpg) | ![Steering wheel, seat and halo](docs/cockpit.jpg) |

## The wind tunnel

![White smoke flowing in unbroken streams along the car and over the rear wing](docs/tunnel.jpg)

**Wind tunnel** at the top puts the car on a moving belt and lets white smoke stream along it, over the rear wing and into the wake.

![The wind tunnel with its controls: air speed, smoke, colours and wing position, and the forces below them](docs/tunnel-app.jpg)

- **Smoke**: over the whole car, or as one upright or level row that you move with a slider.
- **Air speed**: 60 to 340 km/h. The forces follow at once.
- **Colours**: white smoke, smoke coloured by its speed, or pressure painted on the car.
- **Wings: straight mode**: lays the flaps flat and loads the flow computed for that position.

| Pressure on the car | Smoke coloured by its speed |
|---|---|
| ![Red where the air pushes, blue where it sucks](docs/tunnel-pressure.jpg) | ![The slow air behind the car in blue](docs/tunnel-tail.jpg) |

The flow was computed beforehand from the car as it is drawn, with a solver written for this project. The app only shows the result, so it runs on an ordinary graphics chip.

**The forces are not those of a real car.** This is a first, coarse version. Next to [a published computation of a 2026 concept car](https://www.mayahtt.com/blog/chasing-400-kmh-how-fast-will-the-2026-f1-cars-be/) it finds far too little downforce and too much drag:

| Area times coefficient, m² | Drag here | Drag, published | Downforce here | Downforce, published |
|---|---|---|---|---|
| Wings set for corners | 1.24 | 0.88 | 0.50 | 2.18 |
| Wings set for straights | 1.20 | 0.69 | 0.07 | 1.29 |

The direction is right: with the flaps flat, the rear wing loses 93 % of its downforce and the front wing 29 %. But drag falls by only 3 % here, against 22 % in the published computation. [What is real](#what-is-real) says why.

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

You need [Node.js](https://nodejs.org) 20.19 or newer (22.12 or newer if you use version 22) and a browser with WebGL 2. On Windows, double-click `Start.cmd`. Anywhere else:

    git clone https://github.com/enverkorkmaz/ApexAtelier.git
    cd ApexAtelier
    npm ci
    npm run dev

Then open http://127.0.0.1:5328. The model is built in your browser, which took nine seconds here the first time and five after that. Five red lights come on as the work advances, and the engine runs when they go out.

| Do this | To |
|---|---|
| Drag | turn the view |
| Scroll | zoom |
| Click a part, or its name in the list | open its card |
| Space | pause and go on |
| Left and right arrow | turn the crank by two degrees |
| Escape | close the card, leave the single part or the wind tunnel |

The app speaks English and Turkish; the button at the top switches.

**Laptops with two graphics chips:** Chrome on Windows picked the slow Intel chip here. In Windows Settings, Display, Graphics, set Chrome to High performance and restart it.

## What is real

Every number on a part card says where it comes from:

- **FIA rule**: inside the limits of the 2026 Formula 1 Regulations, Section C, issue 21 (19 October 2026).
- **Calculated**: follows from those limits, such as the 53.05 mm stroke.
- **Representative**: our own plausible choice. Teams keep their real designs secret.

The bodywork is our own drawing. The rules give each piece a space it must stay inside, and a test measures every drawn surface of the nose, survival cell, sidepods, engine cover, floor, wings, mirrors, rear crash structure and tailpipe against that space. The rules contain many more demands, on curves, gaps, loads and crash tests for example. Those are not checked, so this is not a legal car. Wheelbase, gears, shafts, brakes and hubs keep to the limits named on their cards. Tyre sizes are the ones a team has published. The halo is a standard part whose drawing is not public; ours follows pictures. The gurney strips, floor vanes, cooling gills and the fins on the brake drums are our own drawing too. The floor has no slots, because the rules ask for one piece without holes. One small winglet that the FIA prescribes for the floor is missing: its shape is published only as CAD data we have not seen. Brake pipes and cables follow routes of our own choice. The outside was compared with photos of 2026 cars, but the place of the camera and aerials, the spokes, the panel joints and the screws are our choice. The livery is our own and belongs to no team. Grip and lap times are not calculated.

The engine is bolted into the car where the rules say: six studs to the chassis, four to the gearbox, 480 mm between the two faces. The turbo sits close behind the block with its nose in the V, and each bank's exhaust enters it from its own side, as in the FIA's own sketch. Its exact place is our choice. The rules also keep it inside a volume that the FIA publishes only as CAD data for teams and engine makers; we have not seen that file, so the turbo is not checked against it.

The electric motor and battery follow the rules on place, speed, torque, voltage and colour: at least 70 % of the battery case must be orange. Their shapes follow published photos and drawings; sizes, gear ratio and the U-shaped case are our own. The front end of the space the FIA reserves for them is again CAD data we have not seen.

The coolers follow the rules on material, tube wall and tube size, and stay inside the space the bodywork rules leave. There is one oil tank, and the coolant tank has its relief valve with a pressure sensor beside it. Where the coolers stand, their shape and their size are our own, after published photos of real cars. How much heat they carry away is not calculated.

The motion is exact for these dimensions. Cam lobes are computed from the path of the follower, and the piston crown is shaped so the closed chamber gives 16:1. The six cylinders fire 1-5-2-6-3-4 at gaps of 150° and 90°, as a 90° V6 with three crank pins must. Turbo speed is drawn at a fixed 12 times crank speed; the real one follows the exhaust gas. The flame starts at the plug, spreads, cools as the gas expands and leaves with the exhaust; its timing is representative and its look is a visual aid. Closed metal lets it shine through, and `?flame=0` hides it. This is not a combustion simulation.

The sound is made in the browser, without recordings. Its pulses come at the gaps of 150° and 90° in which the cylinders fire, at the real speed of the engine even when the picture runs slower. The tone is representative.

The wind tunnel solves the motion of air that cannot be squeezed, in boxes of 12.5 mm close to the car and larger ones further away. Only one half of the car is computed; the other half is its mirror image. The wheels turn, but as full discs without spokes, and no air passes through the coolers. The result is an average over time.

We tried the solver on shapes whose values are known. A cube comes out right: drag 1.06, known 1.05. A sphere gives 0.39, close to the 0.4 to 0.5 of slow flow but far above the 0.1 to 0.2 of fast flow. A thin wing gets only about 60 % of its lift and more than twice its drag. The wings and the floor of the car are thin too, which is probably the main reason why its downforce is so low. Look at the picture of the flow and at where the car is pushed or sucked, not at the newtons. The smoke follows the computed average flow; its small waves are drawn on top.

## Roadmap

| | Stage | Status |
|---|---|---|
| 1 | One running cylinder with part cards | Done |
| 2 | The whole V6: block, heads, camshafts, turbo, exhaust, sections | Done |
| 2.5 | A more realistic engine, after photos of real ones and the FIA mounting points, with pumps that have real insides. WebGPU was tried and helped only a little | Done |
| 3 | The power unit: MGU-K, battery, and cooling with its radiators, oil coolers, tanks, pumps and pipes | Done |
| 4 | The whole car: survival cell, cockpit, gearbox, wheels, brakes, suspension, steering, floor, wings and bodywork, with gear changes, steering, sections and taking apart | Done |
| 4.5 | The small parts: the inside of the differential, brake pipes and hoses, cables and sensors, small fins and gills. Faster drawing, cutting and opening | Done |
| 4.6 | Realism: the outside compared with photos of 2026 cars, a hall with a floor that mirrors the car, lacquered carbon, a livery, and engine sound | Done |
| 5 | Wind tunnel: smoke, pressure, drag and downforce of the whole car in a first, coarse version | Done |
| 5.5 | A finer computation of the air, and a flow view of water, oil, fuel and electricity | Planned |
| 6 | Workshop: change sizes and ratios and see what happens to top speed and acceleration | Planned |
| 7 | A guided tour, the app online, and a layout for phones | Planned |
| 8 | Rule check: test the bodywork against the FIA's demands on curves and gaps, and estimate the load and crash tests | Planned |

## For developers

### Where things are

| Folder | Holds |
|---|---|
| `src/core` | Dimensions, motion, part texts, sound and the stored air flow. Never imports a renderer; [its contract](src/core/CONTRACT.md) lists units, axes and functions |
| `src/view` | Shapes, materials and everything on the screen, drawn with Three.js |
| `src/assets/tunnel` | The computed air flow, 1.5 MB for each wing position, loaded when the tunnel is opened |
| `tests` | Motion, FIA limits, and gaps measured on the drawn surfaces |
| `tools` | Checks in a real browser, speed, pictures, and the flow solver in `tools/tunnel` |

Every shape is made in code; no 3D models or textures are downloaded. The GLB file is in metres and holds shapes, part names and base materials in the current pose, without the motion or the fine surface grain.

### Speed

Frames per second at 1280x720, no cap, engine running:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Whole car | 218 to 233 | 32 to 42 |
| One part alone | 345 | 206 |
| Wind tunnel | 182 to 232 | 27 |
| Whole car, camera turning | 160 | 33 to 37 |
| Bodywork off | 118 to 129 | 28 to 35 |
| Cut down the middle | 78 to 81 | 20 to 27 |
| Power unit | 180 | 32 to 36 |

The numbers change from run to run and fall when the chip gets hot. A paused engine is not drawn again until something changes, so it leaves the graphics chip alone.

### Check it

    npm test                  # motion, FIA limits, gaps and the stored air flow
    npm run build             # makes the version to put online, in dist

These drive the app in Chrome and need `npm run dev`. They ask for the fast graphics chip themselves:

    node tools/check.mjs      # goes through the whole app
    node tools/gpu.mjs        # the same for the shelved WebGPU view
    node tools/speed.mjs "?model=v6"   # uncapped fps; with the variable PLAIN=1 it uses the chip Chrome picks
    node tools/hidden.mjs     # which parts nobody can see while the engine is closed
    node tools/docs.mjs       # retakes the pictures on this page, all or those named
    node tools/look.mjs hero "?deg=60&view=hero"   # saves shots/hero.png

### Compute the air again

Needs a graphics chip with WebGPU and `npm run dev`. On a GTX 1050 one wing position took about 12 minutes, including pauses to let the chip cool.

    node tools/tunnel/trial.mjs              # tries the solver on a cube, a sphere and a wing
    node tools/tunnel/car.mjs shots/tunnel   # blows the wind at the drawn car, both wing positions
    node tools/tunnel/pack.mjs shots/tunnel  # packs the result into the files the app loads

With the environment variable `QUICK=1` the second line uses boxes of 20 mm, for a rough look.

### Make the film

A 74-second film of the app, in English: the car comes apart, is built again from the crankshaft outwards, and goes into the wind tunnel. Needs `npm run dev`, [ffmpeg](https://ffmpeg.org), and Python with `numpy` and `scipy`.

    node tools/film/make.mjs               # the whole film, to shots/film/apex-atelier.mp4
    node tools/film/make.mjs words join    # only new words on the pictures already there

`FPS=2` gives a quick look, `FPS=60` a smoother film, `WORKERS=3` draws in three browsers at once. When and from where each part arrives, and the camera, are lists at the top of `tools/film/film.js`; the words are in `words.js`, the sound in `sound.py` and `engine.py`.

### Address options

Add these to the address, joined with `&`, for example `?model=v6&cut=across&deg=60`.

| Option | Values |
|---|---|
| `model` | `car` (the default), `unit` (the power unit), `v6`, `cylinder` |
| `deg` | Freezes the crank at this angle |
| `cut`, `at` | `across`, `bank` or `middle`; for the car `through`, `middle` or `level`. `at` places the cut, in mm |
| `explode` | 0 to 1, how far it is taken apart |
| `part` | Opens a part's card, for example `rod` |
| `solo=1` | With `part`: shows it alone. `all=1` shows every piece of it, `place=1` where it sits |
| `gear`, `steer`, `travel` | Car: gear 1 to 8, steering in degrees, suspension in mm |
| `straight=1`, `body=0` | Car: wings flat, bodywork off |
| `housing=0`, `cooling=0`, `flame=0` | Hides the housings, the cooling, the combustion |
| `tunnel=1` | Opens the wind tunnel |
| `smoke`, `smokeAt` | In the tunnel: `all`, `row` or `level`, and 0 to 1 for the place of the row |
| `colour` | In the tunnel: `smoke`, `speed` or `press` |
| `lang`, `clean=1` | `en` or `tr`; hides the controls |
| `view` | Where the camera stands, see below |

- Car: `hero`, `front`, `rear`, `side`, `top`, `nose`, `cockpit`, `pod`, `engine`, `gearbox`, `differential`, `wheel`, `brakeLines`, `rearBrakes`, `tail`
- Power unit: `hero`, `front`, `rear`, `side`, `top`, `battery`, `motor`, `cooling`
- V6: `hero`, `front`, `rear`, `side`, `top`, `turbo`, `header`, `gears`, `bank`
- Cylinder: `hero`, `front`, `crown`, `train`, `crank`, `chamber`

### Shelved: the WebGPU view

`?renderer=webgpu` draws the same model with WebGPU: contact shadows, reflections between parts and steadier edges. It gained too little for its cost, so it has no button, no wind tunnel, and not the finishes of stage 4.6. `?fx=base` turns its effects off; `?fx=ao,ssr,bloom` picks them.

## License

An [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) project, under the [MIT License](LICENSE). Not affiliated with Formula 1, the FIA or any team.
