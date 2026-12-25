// Plays the engine: the pulses of core/sound.js through a pipe, with the rush of the intake and the whistle of the turbo.
// Everything is made here with Web Audio; there are no recordings. The timing is the V6's own, the tone representative.
import { cycleRate, exhaustPulses } from '../core/sound.js';
import { turboRpm } from '../core/v6.js';

const PER_CYCLE = 1024;

/** Silent until switch(true), which browsers only allow after a click. */
export function createSound() {
  let ctx = null, voices = null, on = false, loud = 0;
  function build() {
    ctx = new AudioContext();
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filter = (type, frequency, Q = 0.7, db = 0) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = Q; f.gain.value = db; return f; };
    const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); return nodes.at(-1); };
    const looped = (data) => { const b = ctx.createBuffer(1, data.length, ctx.sampleRate), s = ctx.createBufferSource(); b.copyToChannel(data, 0); s.buffer = b; s.loop = true; s.start(); return s; };
    const out = gain(0), level = ctx.createDynamicsCompressor(), listen = ctx.createAnalyser();
    listen.fftSize = 16384;
    chain(out, level, gain(0.55), listen, ctx.destination);
    // Exhaust: hard pulses, bent a little by the pipe, whose own tones stay where they are while the engine revs up.
    const pulses = looped(exhaustPulses({ perCycle: PER_CYCLE })), bent = ctx.createWaveShaper();
    bent.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(((i / 512) - 1) * 2.4) / Math.tanh(2.4));
    const open = filter('lowpass', 3000, 0.5);
    chain(pulses, bent, filter('highpass', 70), filter('peaking', 310, 1.1, 5), filter('peaking', 820, 1.4, 6), filter('peaking', 1900, 1.8, 4), open, gain(0.75), out);
    // Air: noise that breathes with the pulses.
    const hiss = Float32Array.from({ length: ctx.sampleRate * 2 }, () => Math.random() * 2 - 1), air = gain(0.05), breath = gain(0.05);
    pulses.connect(breath); breath.connect(air.gain);
    chain(looped(hiss), filter('bandpass', 2600, 0.6), air, out);
    // Turbo: one faint tone per turn of its shaft.
    const whistle = ctx.createOscillator(), faint = gain(0.012);
    whistle.start(); chain(whistle, faint, out);
    voices = { out, pulses, open, whistle, air, listen };
  }
  return {
    get on() { return on; },
    async switch(to) {
      on = to;
      if (on && !ctx) build();
      if (on) await ctx.resume();
    },
    /** rpm: the engine's real speed, whatever the playback shows. running: false while it is paused. */
    follow(rpm, running) {
      if (!ctx) return;
      const now = ctx.currentTime, want = on && running ? 1 : 0, slide = (p, v, s = 0.07) => p.setTargetAtTime(v, now, s);
      if (want !== loud) { loud = want; slide(voices.out.gain, want ? 0.9 : 0, want ? 0.12 : 0.05); }
      slide(voices.pulses.playbackRate, (cycleRate(rpm) * PER_CYCLE) / ctx.sampleRate);
      slide(voices.open.frequency, 900 + rpm * 0.36);
      slide(voices.whistle.frequency, turboRpm(rpm) / 60);
    },
    /** For tools/check.mjs: how loud it is, and the frequencies heard now. */
    hear() {
      if (!ctx) return null;
      const { listen } = voices, wave = new Float32Array(listen.fftSize), tones = new Float32Array(listen.frequencyBinCount);
      listen.getFloatTimeDomainData(wave); listen.getFloatFrequencyData(tones);
      return { loud: Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length), step: ctx.sampleRate / listen.fftSize, tones: Array.from(tones.subarray(0, 700)) };
    },
  };
}
