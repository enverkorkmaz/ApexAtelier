# Apex Atelier

**You know the outside of a Formula 1 car. This one you can run, cut open and take apart, down to the piston rings.**

It is a whole 2026 car, built from the inside out, and it runs in your browser. Free and open source.

[![The film: the car coming apart, with the words Now see everything inside](docs/film.jpg)](docs/film.mp4)

**[Watch the film](docs/film.mp4)** (74 seconds, with sound, 66 MB). The car comes apart, is built again from the crankshaft outwards, runs while it is cut open, and goes into the wind tunnel. Every picture of the car comes from the app.

[Türkçe](README.tr.md) · [Try it](#try-it) · [What you can do](#what-you-can-do) · [How real is it?](#how-real-is-it) · [Roadmap](#roadmap) · [For developers](docs/developers.md)

## Try it

You need [Node.js](https://nodejs.org) 20.19 or newer (22.12 or newer if you use version 22) and a browser with WebGL 2.

**Windows:** download or clone the project and double-click `Start.cmd`.

**Anywhere else:**

    git clone https://github.com/enverkorkmaz/ApexAtelier.git
    cd ApexAtelier
    npm ci
    npm run dev

Then open http://127.0.0.1:5328. Your browser builds the car itself, which takes a few seconds. Five red lights come on as the work advances, and the engine runs when they go out.

| Do this | To |
|---|---|
| Drag, scroll | turn the view, zoom |
| Click a part, or its name in the list | open its card |
| Space | pause and go on |
| Left and right arrow | turn the crank by two degrees |
| Escape | close the card, leave the single part or the wind tunnel |

**Laptops with two graphics chips:** Chrome on Windows may pick the slow one. `Start.cmd` opens the app in a Chrome window of its own that uses the fast one; the rest of your Chrome stays as it is. If you open the page yourself, set Chrome to High performance in Windows Settings, Display, Graphics, and restart it.

## What you can do

### Cut it open while it runs

![A cut across the running engine: burning gas above one piston, a connecting rod, valves and cams](docs/section.jpg)

Slow the engine down until you can follow a single stroke. The flame starts at the plug, pushes the piston down and leaves with the exhaust. Cut across the engine, along a cylinder bank or down the middle of the whole car.

With the metal closed you see no fire, as on a real engine. The cover over the coil of the firing cylinder lights up instead, so you can still follow the firing order. **Sound on** lets you hear it at the speed you set.

![A cut along the middle of the car: nose, steering column, seat, fuel cell, battery, engine, gearbox](docs/car-section.jpg)

### Take it apart

![The car taken apart](docs/car-parts.jpg)

One slider pulls the car apart. Checkboxes take off the bodywork, the housings or the cooling. Change gear, steer, move the suspension or lay the wings flat for the straights, and the parts connected to it follow.

| Bodywork off | Eight real gear pairs |
|---|---|
| ![The engine, coolers and gearbox behind the survival cell](docs/open.jpg) | ![The gears without their case, with the tailpipe above them](docs/gearbox.jpg) |

| The engine taken apart | The cockpit |
|---|---|
| ![The engine taken apart](docs/parts.jpg) | ![Steering wheel, seat and halo](docs/cockpit.jpg) |

### Click any part

![The app with the exhaust headers selected, their card open, and the coil cover of the firing cylinder lit](docs/app.jpg)

The whole car has 100 part cards, in English and Turkish. Each says what the part does and where every number comes from. **Show it alone** clears everything else away, and **Where it sits** draws the rest faintly around it.

| The steering wheel alone | Where the gears sit |
|---|---|
| ![The steering wheel by itself](docs/alone.jpg) | ![The gears inside a faint outline of the car](docs/place.jpg) |

### Put it in the wind tunnel

![White smoke flowing in unbroken streams along the car and over the rear wing](docs/tunnel.jpg)

Let smoke stream along the car at 60 to 340 km/h, and see where the air pushes, where it pulls and where it slows down. The flow was computed beforehand from the car as it is drawn, with a solver written for this project.

| Pressure: red pushes, blue pulls | Speed: the slow air behind the car in blue |
|---|---|
| ![The car painted with the pressure on it](docs/tunnel-pressure.jpg) | ![Smoke behind the car, coloured by its speed](docs/tunnel-tail.jpg) |

### Look closer

Buttons at the top switch between the whole car, the power unit, the V6 alone and a single cylinder.

| The power unit | One cylinder at the moment of ignition |
|---|---|
| ![The orange battery case, the running V6 behind it and a row of coolers on each side](docs/engine.jpg) | ![Piston, valves, plug and injector](docs/cylinder.jpg) |

| Inside the battery case | The electric motor, cut open |
|---|---|
| ![Four stacks of cells under their monitoring boards](docs/battery.jpg) | ![Rotor, stator, cooling jacket and planetary gear](docs/motor.jpg) |

| The turbo and the exhaust | The cooling |
|---|---|
| ![Turbocharger, tailpipe and wastegates](docs/turbo.jpg) | ![Coolers, pipes, oil tank and coolant tank from behind](docs/cooling.jpg) |

### Take it with you

One button saves the model, in the pose you see, as a GLB file for Blender, Unity or Unreal.

## How real is it?

Every number on a part card carries its source:

- **FIA rule**: inside the limits of the 2026 Formula 1 Regulations, Section C, issue 21.
- **Calculated**: follows from those limits.
- **Representative**: our own plausible choice, because teams keep their real designs secret.

The motion is exact for the drawn dimensions: crankshaft, pistons, 24 valves, camshafts and gears all move as they must, and the cylinders fire in their real order. A test measures the bodywork against the space the rules give it.

It has limits. It is no team's car, and not one that would pass inspection, because many rules are not checked. The fire is a visual aid, not a combustion simulation. The wind tunnel is a first, coarse version: trust the picture of the flow, not the forces, because it finds far too little downforce.

[What is real, in full](docs/real.md) goes through the car part by part and compares the wind tunnel with published values.

## Roadmap

| | Stage | Status |
|---|---|---|
| 1 | One running cylinder with part cards | Done |
| 2 | The whole V6, then a more realistic one | Done |
| 3 | The power unit: electric motor, battery and cooling | Done |
| 4 | The whole car, its small parts, its finish and its sound | Done |
| 5 | Wind tunnel, in a first, coarse version | Done |
| 5.5 | A finer computation of the air, and a flow view of water, oil, fuel and electricity | Planned |
| 6 | Workshop: change sizes and ratios and see what happens to top speed and acceleration | Planned |
| 7 | A guided tour, the app online, and a layout for phones | Planned |
| 8 | Rule check: test the bodywork against the FIA's demands on curves and gaps, and estimate the load and crash tests | Planned |

## For developers

Every shape is made in code with Three.js; no 3D models or textures are downloaded. [For developers](docs/developers.md) covers the folders, the checks, measured speeds, every address option, and how to compute the air or make the film again.

## License

An [Ancalimon AI Lab](https://github.com/enverkorkmaz/AncalimonAILab) project, under the [MIT License](LICENSE). Not affiliated with Formula 1, the FIA or any team.
