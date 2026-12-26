# The film's sound, all made here: the V6 of engine.py, a click for every part that lands, and a driving score at 120 beats a minute.
# make.mjs calls it with the folder that holds hits.json and firing.json. Needs numpy and scipy.
import json, os, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt
import engine
os.chdir(sys.argv[1])
SR, LEN = 48000, 74.0; N = int(SR*LEN); rng = np.random.default_rng(26); T = np.arange(N)/SR
bus = lambda: np.zeros((N, 2))
music, drums, fx, motor, wet, duck = bus(), bus(), bus(), bus(), bus(), np.ones(N)
def bp(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def put(to, at, x, gain=1., pan=0.):
    i = int(round(at*SR)); skip = max(0, -i); i = max(0, i); x = x[skip:skip+N-i]
    if x.ndim == 1: a = (np.clip(pan, -1, 1)+1)*np.pi/4; x = np.stack([x*np.cos(a), x*np.sin(a)], 1)*1.414
    to[i:i+len(x)] += x*gain
noise = lambda n: rng.standard_normal(n)
smooth = lambda x: (lambda y: y*y*(3-2*y))(np.clip(x, 0, 1))
ramp = lambda a, b: smooth((T-a)/(b-a))

# ---- parts landing: metal on metal, dry. A knock as they meet, a clack as they lock, weight under the large ones.
def struck(size, bright, long):
    n = int(SR*.16); t = np.arange(n)/SR; low = 900/(1+.45*min(size, 4)); x = np.zeros(n)
    for f in low*np.exp(rng.uniform(0, np.log(9500/low), 22)): x += np.sin(2*np.pi*f*t+rng.uniform(0, 6))*np.exp(-t/(long*rng.uniform(.35, 1.)*(1500/f)**.35))*rng.uniform(.3, 1)*(f/2500)**(bright-.5)
    return x*.20 + bp(noise(n), 'bandpass', [1400, 9000])*np.exp(-t/.0028)*.9 + bp(noise(n), 'bandpass', [300, 1600])*np.exp(-t/.009)*.7
def click(size):
    n = int(SR*.36); out = np.zeros(n); t = np.arange(n)/SR; gap = int(SR*rng.uniform(.024, .034)*(1+.22*min(size, 4)))
    a, b = struck(size, .45, .013+.004*min(size, 4)), struck(size*.5, .75, .010)
    out[:len(a)] += a*.8; out[gap:gap+len(b)] += b*.95
    out += (np.sin(2*np.pi*(74*t+1.5*(1-np.exp(-t/.014))))*np.exp(-t/.055)+bp(noise(n), 'lowpass', 260)*np.exp(-t/.03)*1.6)*min(1.5, size*.42)
    return np.tanh(1.5*out)*.75
hits = json.load(open('hits.json')); groups = {}
for hit in hits: groups.setdefault(round(hit[0]*40), []).append(hit)
for g in groups.values():
    for at, _, size, x in g[:4]: s = click(size)/len(g[:4])**.6; put(fx, at, s, .52*(.55+min(size, 3)*.28), x*.35); put(wet, at, s, .035, x*.35)
def whoosh(d, lo, hi, peak=.6):
    n = int(SR*d); u = np.arange(n)/n; x = noise(n); k = np.where(u < peak, u/peak, (1-u)/(1-peak))
    return (bp(x, 'bandpass', [lo, lo*2.2])*(1-k)+bp(x, 'bandpass', [hi, hi*2])*k)*k**2
for at, _, size, x in hits:
    if size > 1.6: put(fx, at-.75, whoosh(.8, 180, 900, .75), .11, x*.5)
put(fx, 2.45, whoosh(1.5, 150, 1800, .45), .5); put(fx, 5.35, whoosh(1.35, 200, 2600, .8), .55)
for c in (25.5, 31.5, 50.5, 54., 60.5, 64.5, 68.): put(fx, c-.55, whoosh(.65, 300, 2400, .85), .25)
def boom(d=1.6, f=44): n = int(SR*d); t = np.arange(n)/SR; return np.sin(2*np.pi*(f*t+2.2*(1-np.exp(-t/.05))))*np.exp(-t/(d/3.6)) + bp(noise(n), 'lowpass', 300)*np.exp(-t/.05)*.8
for at, g in [(3., .55), (6.7, .5), (8, .7), (25.5, .5), (32, .7), (49.5, .95), (50.5, .5), (54, .35), (60.5, .55), (68.5, .8)]: put(fx, at, boom(), g); put(wet, at, boom(), g*.2)
wind = bp(noise(N), 'bandpass', [250, 900])*(1+.35*np.sin(2*np.pi*.6*T)) + .5*bp(noise(N), 'bandpass', [1200, 3200]); wind *= ramp(60.3, 61.2)*(1-ramp(67.6, 68.3)); fx += np.stack([wind, np.roll(wind, 3000)], 1)*.07

# ---- engine and electric motor, on what the picture shows
firing = json.load(open('firing.json'))
def drive(at, gain, seconds, speed, load, electric=None, **k):
    x = engine.around(engine.run(seconds, speed, load, firing, **k)); put(motor, at, x, gain); put(wet, at, x, gain*.12)
    if electric: x = engine.motor(seconds, speed, electric); put(motor, at, x, gain*.18, .12); put(wet, at, x, gain*.03)
# Before the car comes apart: it idles, then two blips.
drive(0, .50, 3.1, [(0, 4300), (1.55, 4300), (1.75, 8800), (2.05, 5200), (2.3, 11200), (2.55, 11600), (3.1, 5200)], [(0, .12), (1.5, .12), (1.56, 1), (1.75, 1), (1.8, 0), (2.05, 0), (2.1, 1), (2.55, 1), (2.6, 0)], [(0, .1), (1.56, .8), (3.1, .4)], pops=[(2.62, 3.0)])
# The V6 grows: from the crankshaft on, the engine alone answers every large part, higher each time. The turbo joins in with its housing.
def answer(beats, first, last, idle, start, seconds):
    points, load = [(0, idle[0])], [(0, .12)]
    for i, b in enumerate(beats):
        u = i/max(1, len(beats)-1); b -= start; rest = idle[0]+(idle[1]-idle[0])*u; room = min(.55, (beats[i+1]-beats[i]) if i+1 < len(beats) else .6)
        points += [(b-.02, rest), (b+room*.52, first+(last-first)*u), (b+room*.95, rest+250)]; load += [(b-.03, .12), (b, 1), (b+room*.52, 1), (b+room*.57, .05), (b+room*.95, .12)]
    return points+[(seconds, idle[1])], load+[(seconds, .12)]
parts = [9.1, 10.1, 11.1, 12.2, 13.1, 13.85, 14.6, 15.5, 16.5, 17.1, 17.7, 18.2, 18.8]
drive(9.0, .92, 10.6, *answer(parts, 5600, 10800, (3300, 5200), 9.0, 10.6), turbo=0, pops=[(9.45, 9.7), (10.05, 10.3)])
drive(19.6, .86, 2.9, [(0, 5200), (.2, 5400), (.62, 10900), (.85, 7000), (1.2, 7200), (1.6, 11400), (1.95, 7200), (2.9, 6200)], [(0, .12), (.18, .12), (.22, 1), (.62, 1), (.66, 0), (1.15, .1), (1.2, 1), (1.6, 1), (1.64, 0), (2.1, .15)], pops=[(.68, .85), (1.66, 2.0)])
# The electric motor: its rotor spins up alone, then both pull together.
n = 1.1; x = engine.motor(n, [(0, 0), (.12, 500), (.95, 10400), (n, 10800)], [(0, .9), (n, 1)]); put(motor, 22.45, x, .34, .1); put(wet, 22.45, x, .08)
drive(22.4, .34, 1.1, [(0, 6200), (1.1, 5600)], [(0, .12), (1.1, .15)])
drive(23.45, .78, 2.0, [(0, 5600), (.12, 7000), (.55, 11600), (.58, 10300), (1.05, 11800), (1.3, 8600), (1.33, 9700), (2., 4300)], [(0, .6), (.08, 1), (1.05, 1), (1.09, 0), (1.3, 0), (1.31, .6), (1.36, 0)], [(0, 1), (1.05, 1), (1.2, .8), (2., .5)], shifts=[.55], pops=[(1.1, 1.8)])
# "It runs": it catches, blips, then goes to the top and back.
drive(25.5, .90, 6.6, [(0, 2200), (.16, 7200), (.5, 4600), (.9, 4500), (1.1, 9800), (1.38, 5400), (1.6, 11200), (1.9, 5600), (2.15, 5800), (3.7, 11900), (4.1, 12000), (4.55, 7600), (4.75, 7800), (5.7, 12100), (5.95, 12100), (6.6, 5000)],
      [(0, 1), (.16, 1), (.2, .1), (.88, .1), (.92, 1), (1.1, 1), (1.14, 0), (1.36, 0), (1.4, 1), (1.6, 1), (1.64, 0), (2.0, 0), (2.12, 1), (4.1, 1), (4.14, 0), (4.6, 0), (4.72, 1), (5.95, 1), (6.0, 0)],
      [(0, .5), (.5, .2), (2.1, .3), (2.2, 1), (4.1, 1), (4.5, .9), (4.7, 1), (5.95, 1), (6.6, .7)], pops=[(1.16, 1.36), (1.66, 2.0), (4.16, 4.6), (6.0, 6.5)])
# The car closes round it: on each large part again, now with both.
beats = [32.9, 33.9, 34.5, 35.05]
drive(32.4, .72, 3.7, *answer(beats, 8200, 10800, (4600, 5400), 32.4, 3.7), electric=[(0, .3), (3.7, .8)])
# Eight gears in the time the gearbox shows them, then back down.
up = [(0, 5200), (.7, 11800)]; shifts = []
for g in range(1, 8): s = .7+.22*g; up += [(s, 11800), (s+.03, 10300)]; shifts.append(s)
drive(36., .86, 4.4, up+[(2.9, 11900), (3.2, 10300), (3.23, 11900), (3.5, 9500), (3.53, 11300), (3.8, 8700), (3.83, 10300), (4.4, 6000)], [(0, .4), (.3, 1), (2.9, 1), (2.94, 0), (3.2, 0), (3.21, .7), (3.27, 0), (3.5, 0), (3.51, .7), (3.57, 0), (3.8, 0), (3.81, .7), (3.87, 0)],
      [(0, .8), (2.9, 1), (4.0, 1), (4.4, .5)], shifts=shifts, pops=[(2.95, 4.1)])
# Two stretches of a lap while the wheels and the bodywork arrive.
flat, cuts = engine.pull(.1, 4, .85); drive(40.3, .60, 4.6, [(0, 7600)]+flat+[(3.8, 10000), (3.83, 11500), (4.1, 9300), (4.13, 10900), (4.6, 6800)], [(0, 1), (3.5, 1), (3.54, 0), (3.8, 0), (3.81, .7), (3.86, 0), (4.1, 0), (4.11, .7), (4.16, 0)], [(0, 1), (4.2, 1), (4.6, .6)], shifts=cuts, pops=[(3.56, 4.5)])
flat, cuts = engine.pull(.1, 5, .74); drive(44.9, .66, 4.35, [(0, 6800)]+flat+[(4.35, 8400)], [(0, 1), (3.8, 1), (3.84, 0)], [(0, 1), (4.35, .8)], shifts=cuts, pops=[(3.86, 4.3)])
drive(49.5, .55, 1.0, [(0, 5000), (.18, 10800), (.4, 10200), (1., 5200)], [(0, 1), (.3, 1), (.34, 0)], [(0, .8), (1., .4)], pops=[(.36, .8)])
# The straight: flat out while the flaps are down, brakes as they come up.
flat, cuts = engine.pull(0, 5, .58)
drive(50.5, .74, 3.65, flat+[(3.0, 10200), (3.03, 12000), (3.2, 10000), (3.23, 11700), (3.42, 9500), (3.65, 7000)], [(0, 1), (2.88, 1), (2.92, 0), (3.0, 0), (3.01, .8), (3.06, 0), (3.2, 0), (3.21, .8), (3.26, 0)], [(0, 1), (3.65, .9)], shifts=cuts, pops=[(2.94, 3.6)])
# The end: it goes past, nearest on the last hit.
flat, cuts = engine.pull(0, 7, .62); flat += [(4.4, 11900)]
x = engine.pass_by(engine.run(4.4, flat, [(0, 1), (4.4, 1)], firing, cuts)+.18*engine.motor(4.4, flat, [(0, 1), (4.4, 1)]), 1.5); put(motor, 67., x, 1.9); put(wet, 67., x, .4)
# A starter whine that leads in to the first start.
n = int(.95*SR); u = np.arange(n)/n; put(motor, 24.6, np.tanh(2*np.sin(2*np.pi*np.cumsum(190+520*u**.6)/SR))*np.minimum(1, u*8)*(.6+.4*np.sin(2*np.pi*19*u)), .05)

# ---- score: D minor, one chord a bar. Each section starts on its own cut.
note = lambda m: 440*2**((m-69)/12); CH = [[38, 57, 62, 65, 69], [34, 58, 62, 65, 70], [41, 57, 60, 65, 69], [36, 55, 60, 64, 67]]
def saw(f, t, phase=0.): p = f*t+phase; k = np.arange(1, max(2, min(26, int(11000/f)))); return sum(np.sin(2*np.pi*h*p)/h for h in k)
def held(f, n, wide=.12):  # a wide stack of slightly different saws
    t = np.arange(n)/SR; out = np.zeros((n, 2))
    for i, d in enumerate((-1, -.45, 0, .45, 1)): s = saw(f*2**(d*wide/12), t, rng.uniform()); out[:, 0] += s*(1-.35*d); out[:, 1] += s*(1+.35*d)
    return out/5
STEP = .125
stab = {(m, L): held(note(m), int(L*SR)) for c in CH for m in c[1:] for L in (.36, 2.1)}
kn = int(.34*SR); kt = np.arange(kn)/SR; KICK = np.tanh(1.8*np.sin(2*np.pi*(46*kt+5.2*(1-np.exp(-kt/.038))))*np.exp(-kt/.13)) + bp(noise(kn), 'highpass', 2500)*np.exp(-kt/.003)*.25
cn = int(.22*SR); ct = np.arange(cn)/SR; CLAP = bp(noise(cn), 'bandpass', [900, 5200])*(np.exp(-ct/.055)+.8*np.exp(-np.maximum(0, ct-.012)/.006)*(ct > .012))
SNARE = CLAP*.7 + np.sin(2*np.pi*185*ct)*np.exp(-ct/.05)*.6
hn = int(.09*SR); ht = np.arange(hn)/SR; HAT = bp(noise(hn), 'highpass', 7800)*np.exp(-ht/.013); OPEN = bp(noise(hn), 'highpass', 6800)*np.exp(-ht/.045)
CRASH = bp(noise(int(1.8*SR)), 'highpass', 4200)*np.exp(-np.arange(int(1.8*SR))/SR/.5)
def bass(m, d, bright): n = int(d*SR); t = np.arange(n)/SR; s = saw(note(m), t)+saw(note(m)*1.006, t); return np.tanh((bp(s, 'lowpass', 180+1500*bright)*.55+np.sin(2*np.pi*note(m)*t)*.9))*np.minimum(1, t/.003)*np.clip((d-t)/.03, 0, 1)*np.exp(-t/.22)
def pluck(m, bright): n = int(.3*SR); t = np.arange(n)/SR; return bp(saw(note(m), t)+saw(note(m)*1.005, t), 'lowpass', 900+3800*bright)*np.exp(-t/.075)*np.minimum(1, t/.002)
PLUCK = {(m, b): pluck(m, b) for c in CH for m in [x+12 for x in c[1:]] for b in (.2, .6, 1.)}; BASS = {(c[0]+o, b): bass(c[0]+o, .125 if o else .24, b) for c in CH for o in (0, 12) for b in (.2, .6, 1.)}
# from, to, how full (1 = everything), kick, plucks, how bright
for a, b, full, beat, arp, bright in [(8, 16, .55, 1, 0, .2), (16, 25.5, .75, 1, 0, .2), (32, 40, .8, 1, 0, .6), (40, 49, 1., 1, 1, 1.), (50.5, 54, 1., 1, 1, 1.), (54, 60.5, .65, 1, 1, .6), (60.5, 68, .9, 1, 1, .6), (68.5, 72.5, 1., 1, 1, 1.)]:
    for q in range(int(round((b-a)/STEP))):
        t = a+q*STEP; bar, s = divmod(q, 16); ch = CH[bar%4]
        if beat and s%4 == 0: put(drums, t, KICK, .62); i = int(t*SR); m = min(int(.24*SR), N-i); duck[i:i+m] = np.minimum(duck[i:i+m], .30+.70*np.linspace(0, 1, m)**1.4)
        if full >= .65 and s in (4, 12): put(drums, t, CLAP, .34*full); put(wet, t, CLAP, .10*full)
        if full >= .65 and s%4 == 2: put(drums, t, OPEN, .16*full, .15)
        if full >= .8: put(drums, t, HAT, (.10 if s%2 == 0 else .06)*full, -.2)
        if s%4: put(music, t, BASS[ch[0]+(12 if s%4 == 3 else 0), bright], .40)
        if arp: m = ch[1+(0, 2, 3, 1, 2, 3, 0, 2)[q%8]]+12; put(music, t, PLUCK[m, bright], .050*(1 if q%3 == 0 else .6), .5*(-1)**q); put(wet, t, PLUCK[m, bright], .015)
        if full >= .8 and s in (0, 3, 6, 10, 12):  # the hook: stabs that push against the beat
            for m in ch[1:]: x = stab[m, .36]; e = np.exp(-np.arange(len(x))/SR/.17)[:, None]; put(music, t, x*e, .15*full); put(wet, t, x*e, .035*full)
        if s == 0:
            for m in ch[1:4]: n = int(min(2.1, b-t+.1)*SR); x = stab[m, 2.1][:n]; e = np.minimum(1, np.arange(n)/SR/.05)*np.clip((n-np.arange(n))/(.1*SR), 0, 1); put(music, t, np.stack([bp(x[:, c], 'lowpass', 700+2600*bright) for c in (0, 1)], 1)*e[:, None], .10+.05*full)
    level = (T >= a) & (T < b); music[level] *= .45+.55*full; drums[level] *= .5+.5*full
    put(drums, a, CRASH, .20*full); put(wet, a, CRASH, .05)
# Low notes under the quiet places, a pulse under the engine.
for a, b, m, g in [(0, 7.9, 38, .11), (25.5, 32, 38, .20), (49.5, 50.5, 38, .2), (72.5, 74, 38, .30)]:
    n = int((b-a)*SR); t = np.arange(n)/SR; x = (np.sin(2*np.pi*note(m)*t)+.35*bp(saw(note(m), t)+saw(note(m+7)*1.003, t), 'lowpass', 420))*np.minimum(1, t/.2)*np.clip((b-a-t)/.25, 0, 1); put(music, a, x, g)
for q in range(8): put(drums, 4+q*.5, KICK, .30+.03*q)
for t in np.arange(25.5, 31.5, 1.): put(drums, t, KICK, .42)
for m in CH[0][1:]: n = int(1.45*SR); x = held(note(m), n); put(music, 72.5, x*np.exp(-np.arange(n)/SR/.55)[:, None], .2); put(wet, 72.5, x*np.exp(-np.arange(n)/SR/.55)[:, None], .07)
# Before each drop: a rise and a snare that doubles its pace. Then a breath of silence.
for drop, d in [(8, 2.), (32, 1.), (49.5, 2.), (60.5, 1.5), (68.5, 2.)]:
    n = int(d*SR); u = np.arange(n)/n; f = 240*2**(2.3*u); x = saw(1, np.cumsum(f)/SR)*.25+bp(noise(n), 'highpass', 1800)*.4*u; put(drums, drop-d, x*u**1.6, .17)
    k = 0.
    while k < d-.13: put(drums, drop-d+k, SNARE, .06+.24*(k/d)**1.5); k += .25 if k < d*.5 else .125 if k < d*.8 else .0625
music *= duck[:, None]
hush = np.ones(N)
for drop in (8, 32, 49.5, 68.5): hush *= 1-.85*((T > drop-.11) & (T < drop-.002))
under = np.sqrt(np.maximum(0, bp((motor**2).mean(1), 'lowpass', 6))); under = 1-.62*np.clip(under/.13, 0, 1)  # the score steps back for the engine
music *= (hush*under)[:, None]; drums *= (hush*(.35+.65*under))[:, None]

# ---- one room for everything, then level
rn = int(2.*SR); rt = np.arange(rn)/SR; room = np.stack([bp(noise(rn), 'bandpass', [240, 6000])*np.exp(-rt/.42) for _ in (0, 1)], 1); room /= np.sqrt((room**2).sum(0))
back = np.stack([fftconvolve(wet[:, c], room[:, c])[:N] for c in (0, 1)], 1)
mix = music*.80 + drums*.85 + fx*.85 + motor*.80 + back; mix = np.stack([bp(mix[:, c], 'highpass', 30) for c in (0, 1)], 1)
mix *= (np.minimum(1, T/.03)*(1-ramp(73.3, 73.95)))[:, None]
mix = np.tanh(mix*.85/np.percentile(np.abs(mix), 99.7)); mix *= .86/np.abs(mix).max()
wavfile.write('sound.wav', SR, (mix*32767).astype(np.int16))
if os.environ.get('STEMS'):
    for name, x in dict(engine=motor, music=music, drums=drums, parts=fx).items(): wavfile.write(f'stem-{name}.wav', SR, (x/max(1e-9, np.abs(x).max())*.9*32767).astype(np.int16)); print(name, 'level', round(float(np.sqrt((x**2).mean())), 3))
