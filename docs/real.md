# What is real

[Back to the README](../README.md) · [Türkçe](real.tr.md)

Every number on a part card says where it comes from:

- **FIA rule**: inside the limits of the 2026 Formula 1 Regulations, Section C, issue 21 (19 October 2026).
- **Calculated**: follows from those limits, such as the 53.05 mm stroke.
- **Representative**: our own plausible choice. Teams keep their real designs secret.

## The car

The bodywork is our own drawing. The rules give each piece a space it must stay inside, and a test measures every drawn surface of the nose, survival cell, sidepods, engine cover, floor, wings, mirrors, rear crash structure and tailpipe against that space. The rules contain many more demands, on curves, gaps, loads and crash tests for example. Those are not checked, so this is not a legal car. Wheelbase, gears, shafts, brakes and hubs keep to the limits named on their cards. Tyre sizes are the ones a team has published. The halo is a standard part whose drawing is not public; ours follows pictures. The gurney strips, floor vanes, cooling gills and the fins on the brake drums are our own drawing too. The floor has no slots, because the rules ask for one piece without holes. One small winglet that the FIA prescribes for the floor is missing: its shape is published only as CAD data we have not seen. Brake pipes and cables follow routes of our own choice. The outside was compared with photos of 2026 cars, but the place of the camera and aerials, the spokes, the panel joints and the screws are our choice. The livery is our own and belongs to no team. Grip and lap times are not calculated.

## The engine, the battery and the cooling

The engine is bolted into the car where the rules say: six studs to the chassis, four to the gearbox, 480 mm between the two faces. The turbo sits close behind the block with its nose in the V, and each bank's exhaust enters it from its own side, as in the FIA's own sketch. Its exact place is our choice. The rules also keep it inside a volume that the FIA publishes only as CAD data for teams and engine makers; we have not seen that file, so the turbo is not checked against it.

The electric motor and battery follow the rules on place, speed, torque, voltage and colour: at least 70 % of the battery case must be orange. Their shapes follow published photos and drawings; sizes, gear ratio and the U-shaped case are our own. The front end of the space the FIA reserves for them is again CAD data we have not seen.

The coolers follow the rules on material, tube wall and tube size, and stay inside the space the bodywork rules leave. There is one oil tank, and the coolant tank has its relief valve with a pressure sensor beside it. Where the coolers stand, their shape and their size are our own, after published photos of real cars. How much heat they carry away is not calculated.

## Motion, fire and sound

The motion is exact for these dimensions. Cam lobes are computed from the path of the follower, and the piston crown is shaped so the closed chamber gives 16:1. The six cylinders fire 1-5-2-6-3-4 at gaps of 150° and 90°, as a 90° V6 with three crank pins must. Turbo speed is drawn at a fixed 12 times crank speed; the real one follows the exhaust gas. The flame starts at the plug, spreads, cools as the gas expands and leaves with the exhaust; its timing is representative and its look is a visual aid. A closed engine shows no fire; the cover over the coil of the firing cylinder lights up instead. `?flame=0` hides both. This is not a combustion simulation.

The sound is made in the browser, without recordings. Its pulses come at the gaps of 150° and 90° in which the cylinders fire, at the real speed of the engine even when the picture runs slower. The tone is representative.

## The wind tunnel

The wind tunnel solves the motion of air that cannot be squeezed, in boxes of 12.5 mm close to the car and larger ones further away. Only one half of the car is computed; the other half is its mirror image. The wheels turn, but as full discs without spokes, and no air passes through the coolers. The result is an average over time.

We tried the solver on shapes whose values are known. A cube comes out right: drag 1.06, known 1.05. A sphere gives 0.39, close to the 0.4 to 0.5 of slow flow but far above the 0.1 to 0.2 of fast flow. A thin wing gets only about 60 % of its lift and more than twice its drag. The wings and the floor of the car are thin too, which is probably the main reason why its downforce is so low. Look at the picture of the flow and at where the car is pushed or sucked, not at the newtons. The smoke follows the computed average flow; its small waves are drawn on top.

**The forces are not those of a real car.** This is a first, coarse version. Next to [a published computation of a 2026 concept car](https://www.mayahtt.com/blog/chasing-400-kmh-how-fast-will-the-2026-f1-cars-be/) it finds far too little downforce and too much drag:

| Area times coefficient, m² | Drag here | Drag, published | Downforce here | Downforce, published |
|---|---|---|---|---|
| Wings set for corners | 1.24 | 0.88 | 0.50 | 2.18 |
| Wings set for straights | 1.20 | 0.69 | 0.07 | 1.29 |

The direction is right: with the flaps flat, the rear wing loses 93 % of its downforce and the front wing 29 %. But drag falls by only 3 % here, against 22 % in the published computation.
