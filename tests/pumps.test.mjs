// The pumps' gears, rotors and fuel-pump cam, checked by calculation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PUMP_AXIS, PUMP_GEARS, PUMP_MODULE, PUMP_RATIO, GEROTOR, innerRotor, ringHollow, rotorAngles, FUEL_PUMP, plungerHeight, fuelLobe } from '../src/core/pumps.js';

const RAD = Math.PI / 180, turn = ([x, y], deg) => [x * Math.cos(deg * RAD) - y * Math.sin(deg * RAD), x * Math.sin(deg * RAD) + y * Math.cos(deg * RAD)];

test('pump gears touch at their pitch circles, tooth against gap, at every crank angle', () => {
  for (const g of PUMP_GEARS) {
    if (!g.meshes) continue;
    const a = PUMP_GEARS.find((q) => q.id === g.meshes), line = Math.atan2(g.y - a.y, g.x - a.x) / RAD;
    assert.ok(Math.abs(Math.hypot(g.x - a.x, g.y - a.y) - ((g.teeth + a.teeth) * PUMP_MODULE) / 2) < 1e-9);
    assert.equal(Math.sign(g.turn), -Math.sign(a.turn));
    for (let c = 0; c < 720; c += 7) {
      const at = (q, dir) => ((((dir - (q.phase - q.turn * c)) * q.teeth) / 360) % 1 + 1) % 1;
      const sum = (at(a, line) + at(g, line + 180)) % 1;
      assert.ok(Math.abs(sum - 0.5) < 1e-6, `${g.id} at ${c}: ${sum}`);
    }
  }
  for (const side of ['right', 'left']) {
    const g = PUMP_GEARS.find((q) => q.id === `pump-${side}`);
    assert.ok(Math.abs(Math.abs(g.x) - PUMP_AXIS[0]) < 1e-9 && Math.abs(g.turn - PUMP_RATIO) < 1e-12);
  }
});

test('the inner rotor always touches the ring and never enters it', () => {
  const pts = innerRotor(1440);
  for (let s = 0; s < 360; s += 5) {
    const { inner, ring } = rotorAngles(s);
    let near = Infinity; const touching = new Set();
    for (const p of pts) {
      const [x, y] = turn(p, inner), [u, v] = turn([x + GEROTOR.eccentricity, y], -ring), d = -ringHollow(u, v);
      near = Math.min(near, d);
      if (d < 0.12) touching.add(Math.round(Math.atan2(v, u) / RAD / 72));
    }
    assert.ok(near > -1e-6 && near < 0.1, `${s}: ${near}`);
    assert.ok(touching.size >= 4, `only ${touching.size} seals at ${s}`);
  }
});

test('the roller of the fuel pump rides on its cam all the way round', () => {
  const lobe = fuelLobe(720);
  for (let a = 0; a < 360; a += 3) {
    const h = plungerHeight(a), c = [h * Math.cos(a * RAD), h * Math.sin(a * RAD)];
    const near = Math.min(...lobe.map(([x, y]) => Math.hypot(x - c[0], y - c[1])));
    assert.ok(Math.abs(near - FUEL_PUMP.roller) < 0.03, `${a}: ${near}`);
  }
  const r = lobe.map((p) => Math.hypot(...p));
  assert.ok(Math.min(...r) > 14.7 && Math.max(...r) < 29.4, 'bigger than the journals, inside the cam cover');
});
