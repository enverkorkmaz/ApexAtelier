# A turbocharged 90 degree V6 at racing speed, one firing at a time. Not a recording: pipe lengths are representative. The speeds
# (10,400 to 11,800 a minute on track) and how loud each tone is follow measurements of two recordings of 2026 cars.
import numpy as np
from scipy.signal import butter, fftconvolve, firwin2, lfilter, sosfilt

SR = 48000
_rng = np.random.default_rng(2026)
def _filter(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
# Fitted so that the tones at multiples of 1.5 a turn come out as loud, one against the other, as in the recordings: Hz, dB.
TONE = [(0, -40), (60, -7.0), (90, -3.0), (275, 0.0), (550, -5.6), (825, -10.1), (1100, -12.5), (1375, -11.9), (1650, -9.2), (1925, -7.4), (2200, -8.4), (2475, -9.6), (2750, -8.4), (3025, -10.6), (3300, -12.9), (3575, -12.4), (3850, -13.6), (4125, -16.5), (4400, -17.3), (8000, -23.3), (12000, -37.3), (24000, -67.3)]
def _shape(x):
    hz, db = np.array(TONE, float).T; grid = np.geomspace(20, SR/2, 240)
    return fftconvolve(x, firwin2(2047, np.r_[0, grid]/(SR/2), np.r_[0, 10**(np.interp(grid, hz, db)/20)]), 'same')

# No two cylinders are alike: this is the growl under the note.
CYLINDER = (1., .84, 1.12, .92, 1.08, .88)
def run(seconds, speed, load, firing, shifts=(), pops=(), turbo=1.):
    """speed: [second, rpm] points; load: [second, 0 to 1] points, how far the throttle is open; firing: crank degrees of
    the six burns; shifts: seconds at which the ignition is cut for an upshift; pops: [from, to] with unburnt fuel; turbo: how much of it is heard."""
    n = int(seconds*SR); t = np.arange(n)/SR
    rpm = np.interp(t, *zip(*speed)); throttle = np.interp(t, *zip(*load))
    rpm = rpm*(1 + .004*_filter(_rng.standard_normal(n), 'lowpass', 9)*25)  # never quite steady
    cut = np.ones(n)
    for s in shifts: cut *= 1 - ((t >= s) & (t < s+.024))*.80
    crank = np.cumsum(rpm*6/SR)
    # When each cylinder fires: its angle, once in every two turns.
    pulse = np.zeros(n+4096); weight = .30+.70*throttle
    for k, angle in enumerate(firing):
        turns = np.arange(np.ceil((crank[0]-angle)/720), np.floor((crank[-1]-angle)/720)+1)
        at = np.interp(turns*720+angle+1.6*_rng.standard_normal(len(turns)), crank, np.arange(n)) + (k%2)*.09/610*SR  # one bank's pipe is 9 cm longer
        for s in at:
            i = int(np.ceil(s)); j = min(i, n-1); fall = 30/(rpm[j]*6)*SR
            u = np.arange(i, i+int(fall*8)) - s
            size = (1+.26*_rng.standard_normal())*CYLINDER[k]*weight[j]*cut[j]
            pulse[i:i+len(u)] += size*(1-np.exp(-u/(.05e-3*SR)))*np.exp(-u/fall)
    pulse = pulse[:n]
    # The open end of the pipe gives off how fast the gas changes, not how much there is.
    x = .35*_filter(pulse, 'highpass', 60) + 5.5*np.diff(pulse, prepend=0)
    jet = _filter(_rng.standard_normal(n), 'bandpass', [900, 7500])*_filter(pulse, 'lowpass', 1500)
    x += .34*jet*(.3+.7*throttle)
    for a, b in pops:  # fuel that burns in the pipe after the throttle shuts
        s = a
        while s < b:
            i = int(s*SR); m = min(int(.05*SR), n-i)
            if m > 0: e = np.arange(m)/SR; x[i:i+m] += _rng.uniform(.8, 2.0)*_filter(_rng.standard_normal(m), 'bandpass', [180, 3800])*np.exp(-e/_rng.uniform(.004, .013))
            s += _rng.exponential(.055)+.018
    # Waves run up and down two pipe lengths: the tailpipe and the runners before the turbine.
    for metres, back in ((.95, .52), (.34, .33)):
        d = int(2*metres/610*SR); a = np.zeros(d+2); a[0] = 1; a[d-1:d+2] = np.array([.25, .5, .25])*back; x = lfilter([1], a, x)
    x = x/np.percentile(np.abs(x), 99); x = np.tanh(x*(1.1+1.5*throttle))
    x = _shape(x + .34*_filter(_rng.standard_normal(n), 'lowpass', 700)*(.4+.6*throttle))  # and the rumble of the gas itself
    x /= np.percentile(np.abs(x), 99.5)
    breath = _filter(_rng.standard_normal(n), 'lowpass', 24); x *= 1+.16*breath/breath.std()  # the gas never leaves evenly
    x = np.tanh(x*1.25)/1.1
    # The turbo runs up after the engine and falls slowly: one tone a turn of the shaft, about 125,000 a minute at most.
    want = np.clip(rpm/11800, 0, 1)*(.45+.55*throttle); spool = np.zeros(n); v = want[0]; hop = 48
    for i in range(0, n, hop): v += (want[i]-v)*(1-np.exp(-hop/SR/(.16 if want[i] > v else .5))); spool[i:i+hop] = v
    shaft = 2*np.pi*np.cumsum(500+1580*spool)/SR
    whistle = (np.sin(shaft+.25*np.sin(2*np.pi*31*t))+.35*np.sin(2*shaft+1))*spool**2.2
    hiss = _filter(_rng.standard_normal(n), 'bandpass', [3500, 9000])*spool**3
    loud = (.34+.66*throttle)*(.35+.65*np.clip(rpm/11500, 0, 1))
    out = x*loud*(.25+.75*cut) + turbo*(.040*whistle + .06*hiss)
    edge = int(.012*SR); out[:edge] *= np.linspace(0, 1, edge); out[-edge:] *= np.linspace(1, 0, edge)
    return out

def motor(seconds, speed, load):
    """The 350 kW electric motor on the same crank: 4.5 turns for each of the engine's, as in the app. It sings whether it
    drives or brakes, so load is how hard it works either way. Which tones stand out is representative."""
    n = int(seconds*SR); t = np.arange(n)/SR; rpm = np.interp(t, *zip(*speed)); work = _filter(np.interp(t, *zip(*load)), 'lowpass', 14)
    wander = _filter(_rng.standard_normal(n), 'lowpass', 12); shaft = 2*np.pi*np.cumsum(rpm*4.5/60*(1+.0012*wander/wander.std()))/SR
    fast = np.clip(rpm/11800, 0, 1.1); x = np.zeros(n)
    for order, gain in ((1, .10), (2, .30), (4, 1.), (4.67, .55), (8, .34), (12, .10)):  # magnets and coils; 4.67: the gear that ties it to the crank
        x += gain*np.sin(order*shaft+.35*np.sin(shaft)+order)*(1+.25*np.sin(shaft/4.5))
    grit = _filter(_rng.standard_normal(n), 'bandpass', [1800, 7000])*(1+np.sin(4*shaft))*.22
    x = np.tanh(1.3*(x+grit))*(.12+.88*np.clip(work, 0, 1))*fast**1.1
    return x*np.minimum(1, t/.01)*np.minimum(1, (seconds-t)/.02)

def around(x):
    """One microphone's sound, thrown back by walls near the track: left and right hear them apart."""
    out = np.stack([x, x], 1)
    for i, (ms, gain) in enumerate(((5.3, .34), (8.9, .30), (13.7, .25), (19.1, .20), (27.4, .15), (41., .10))):
        d = int(ms*SR/1000); y = _filter(x, 'lowpass', 5200-600*i)
        for c in (0, 1): e = d+int((17 if (i+c)%2 else 0)*(1+i*.5)); out[e:, c] += gain*(1 if (i+c)%2 else -.8)*y[:-e]
    return out*.82

def pull(start, gears, each, low=10300, high=11800):
    """Full throttle up through the gears: points for speed, and the shifts."""
    points, shifts = [], []
    for g in range(gears):
        a = start+g*each; points += [(a+.03 if g else a, low+g*40), (a+each, high)]
        if g < gears-1: shifts.append(a+each)
    return points, shifts

def pass_by(source, at, speed=78., gap=9.):
    """The same sound from a car that drives past, nearest at second `at`: left and right."""
    n = len(source); t = np.arange(n)/SR; sent = t.copy()
    for _ in range(12): sent = t - np.hypot(speed*(sent-at), gap)/343
    x = np.interp(sent, t, source, left=0, right=0); r = np.hypot(speed*(sent-at), gap); side = np.clip(speed*(sent-at)/r, -1, 1)
    x = x*(gap/r)**.85; angle = (side*.85+1)*np.pi/4
    return np.stack([x*np.cos(angle), x*np.sin(angle)], 1)*1.3
