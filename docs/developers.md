# For developers

[Back to the README](../README.md) · [Türkçe](developers.tr.md)

## Where things are

| Folder | Holds |
|---|---|
| `src/core` | Dimensions, motion, part texts, sound and the stored air flow. Never imports a renderer; [its contract](../src/core/CONTRACT.md) lists units, axes and functions |
| `src/view` | Shapes, materials and everything on the screen, drawn with Three.js |
| `src/assets/tunnel` | The computed air flow, 1.5 MB for each wing position, loaded when the tunnel is opened |
| `tests` | Motion, FIA limits, and gaps measured on the drawn surfaces |
| `tools` | Checks in a real browser, speed, pictures, and the flow solver in `tools/tunnel` |

Every shape is made in code; no 3D models or textures are downloaded. The GLB file is in metres and holds shapes, part names and base materials in the current pose, without the motion or the fine surface grain.

## Speed

Frames per second at 1280x720, no cap, engine running, one run each:

| | GTX 1050 | Intel HD 630 |
|---|---|---|
| Whole car | 250 | 36 |
| One part alone | 332 | 220 |
| Wind tunnel | 228 | 35 |
| Bodywork off | 139 | 31 |
| Cut down the middle | 120 | 24 |
| Power unit | 185 | 45 |

The numbers change from run to run and fall when the chip gets hot. On the Intel chip the picture also slowed for up to a second about every five seconds here, even with the crank held still; the cause is not known. A paused engine is not drawn again until something changes, so it leaves the graphics chip alone.

## Check it

    npm test                  # motion, FIA limits, gaps and the stored air flow
    npm run build             # makes the version to put online, in dist

These drive the app in Chrome and need `npm run dev`. They ask for the fast graphics chip themselves:

    node tools/check.mjs      # goes through the whole app
    node tools/gpu.mjs        # the same for the shelved WebGPU view
    node tools/speed.mjs "?model=v6"   # uncapped fps; with the variable PLAIN=1 it uses the chip Chrome picks
    node tools/hidden.mjs     # which parts nobody can see while the engine is closed
    node tools/docs.mjs       # retakes the pictures in docs, all or those named
    node tools/look.mjs hero "?deg=60&view=hero"   # saves shots/hero.png

## Compute the air again

Needs a graphics chip with WebGPU and `npm run dev`. On a GTX 1050 one wing position took about 12 minutes, including pauses to let the chip cool.

    node tools/tunnel/trial.mjs              # tries the solver on a cube, a sphere and a wing
    node tools/tunnel/car.mjs shots/tunnel   # blows the wind at the drawn car, both wing positions
    node tools/tunnel/pack.mjs shots/tunnel  # packs the result into the files the app loads

With the environment variable `QUICK=1` the second line uses boxes of 20 mm, for a rough look.

## Make the film

A 74-second film of the app, in English: the car comes apart, is built again from the crankshaft outwards, and goes into the wind tunnel. Needs `npm run dev`, [ffmpeg](https://ffmpeg.org), and Python with `numpy` and `scipy`.

    node tools/film/make.mjs               # the whole film, to shots/film/apex-atelier.mp4
    node tools/film/make.mjs words join    # only new words on the pictures already there

`FPS=2` gives a quick look, `FPS=60` a smoother film, `WORKERS=3` draws in three browsers at once. When and from where each part arrives, and the camera, are lists at the top of `tools/film/film.js`; the words are in `words.js`, the sound in `sound.py` and `engine.py`.

## Address options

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
| `housing=0`, `cooling=0`, `flame=0` | Hides the housings, the cooling, the combustion (on a closed engine: the light on the coil cover of the firing cylinder) |
| `tunnel=1` | Opens the wind tunnel |
| `smoke`, `smokeAt` | In the tunnel: `all`, `row` or `level`, and 0 to 1 for the place of the row |
| `colour` | In the tunnel: `smoke`, `speed` or `press` |
| `lang`, `clean=1` | `en` or `tr`; hides the controls |
| `view` | Where the camera stands, see below |

- Car: `hero`, `front`, `rear`, `side`, `top`, `nose`, `cockpit`, `pod`, `engine`, `gearbox`, `differential`, `wheel`, `brakeLines`, `rearBrakes`, `tail`
- Power unit: `hero`, `front`, `rear`, `side`, `top`, `battery`, `motor`, `cooling`
- V6: `hero`, `front`, `rear`, `side`, `top`, `turbo`, `header`, `gears`, `bank`
- Cylinder: `hero`, `front`, `crown`, `train`, `crank`, `chamber`

## Shelved: the WebGPU view

`?renderer=webgpu` draws the same model with WebGPU: contact shadows, reflections between parts and steadier edges. It gained too little for its cost, so it has no button, no wind tunnel, and not the finishes of stage 4.6. `?fx=base` turns its effects off; `?fx=ao,ssr,bloom` picks them.
