# Plays the score with a free General MIDI sound set (FluidR3 GM, MIT license) and saves each piece as a loop.
#   SF2=/path/FluidR3_GM.sf2 python3 score/score.py [piece ...]
# The tunes are ours, except two that are long out of copyright: the Dies irae chant (13th century) and Strauss's Blue Danube (1866).
# Every file starts and ends with a little extra from the other end of the loop, so players can loop inside it without a click.
import os, sys, json, subprocess, numpy as np, tinysoundfont as tsf
SR = 44100; OUT = 'art/music/'; PAD = .25; rng = np.random.default_rng(7)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(n):
    if isinstance(n, (int, np.integer)): return int(n)
    k = NOTE[n[0]]; i = 1
    while n[i] in '#b': k += 1 if n[i] == '#' else -1; i += 1
    return k + 12 * (int(n[i:]) + 1)
class Track:
    def __init__(s, prog, gain=1., pan=0., rev=.25, bank=0, vel=90, lp=0, hp=0, cents=0, late=0., loose=.008, scoop=0):
        s.prog, s.gain, s.pan, s.rev, s.bank, s.vel, s.lp, s.hp, s.cents, s.late, s.loose, s.scoop, s.L = prog, gain, pan, rev, bank, vel, lp, hp, cents, late, loose, scoop, []
    def n(s, t, d, note, v=None): 
        for q in (note if isinstance(note, (list, tuple)) else [note]): s.L.append((t, d, m(q), v or s.vel))
        return s
    def line(s, t, txt, v=None, up=0):   # "E5:2 G5:1 -:1"
        for w in txt.split():
            if w == '|': continue
            a, d = w.split(':'); d = float(d)
            if a != '-': s.n(t, d, m(a) + up, v)
            t += d
        return t
SF = None
def play(tr, beats, bpm):
    """Render the loop twice and keep the second time round, so tails wrap."""
    global SF
    sy = tsf.Synth(gain=-6, samplerate=SR); SF = os.environ.get('SF2', '/home/claude/pif/music/deb/usr/share/sounds/sf2/FluidR3_GM.sf2')
    if not hasattr(play, 'id'): pass
    sid = sy.sfload(SF); sec = 60 / bpm; N = int(round(beats * sec * SR)); ev = []
    ch = 9 if tr.bank == 128 else 0; sy.program_select(ch, sid, tr.bank, tr.prog, tr.bank == 128) if tr.bank == 128 else sy.program_select(ch, sid, tr.bank, tr.prog)
    for p in range(2):
        for (t, d, k, v) in tr.L:
            a = (t % beats) * sec + p * N / SR + tr.late + rng.uniform(-tr.loose, tr.loose) + .004; a = max(0, a); ev.append((int(a * SR), 1, k, v)); ev.append((int((a + d * sec * .96) * SR), 0, k, 0))
            if tr.scoop: ev.append((int(a * SR) - 1, 2, tr.cents - tr.scoop * rng.uniform(.5, 1.2), 0)); ev += [(int(a * SR) + int(SR * .012 * j), 2, tr.cents - tr.scoop * (1 - j / 10) + rng.uniform(-3, 3), 0) for j in range(1, 11)]
    if tr.cents and not tr.scoop: ev.append((0, 2, tr.cents, 0))
    ev.sort(key=lambda e: (e[0], e[1])); out = np.zeros((2 * N, 2), np.float32); at = 0
    for (t, k, a, v) in ev:
        t = min(max(t, at), 2 * N)
        while at < t: c = min(4096, t - at); out[at:at + c] = np.frombuffer(sy.generate(c), np.float32).reshape(-1, 2); at += c
        if k == 1: sy.noteon(ch, a, int(np.clip(v + rng.integers(-5, 6), 1, 127)))
        elif k == 0: sy.noteoff(ch, a)
        else: sy.pitchbend(ch, int(np.clip(8192 + a / 200 * 8192, 0, 16383)))
    while at < 2 * N: c = min(4096, 2 * N - at); out[at:at + c] = np.frombuffer(sy.generate(c), np.float32).reshape(-1, 2); at += c
    return out[N:].astype(np.float64)
def curve(N, lp=0, hp=0): f = np.fft.rfftfreq(N, 1 / SR); g = np.ones_like(f); g = g / np.sqrt(1 + (f / lp) ** 4) if lp else g; return g * (f ** 2 / (f ** 2 + hp ** 2)) if hp else g
def eq(x, lp=0, hp=0): return np.fft.irfft(np.fft.rfft(x, axis=0) * curve(len(x), lp, hp)[:, None], len(x), axis=0) if lp or hp else x
def hall(x, sec, dark, pre=.02):
    N = len(x); n = min(N, int(sec * 1.6 * SR)); r = np.random.default_rng(3); t = np.arange(n) / SR; ir = np.zeros((N, 2)); k = int(pre * SR); w = r.normal(size=(n, 2)); hi = eq(w, dark); lo = eq(w, dark / 4); e = np.exp(-6.9 * t / sec)[:, None]; b = hi * e ** 1.7 + lo * e * 1.5; b[:int(.01 * SR)] *= np.linspace(0, 1, int(.01 * SR))[:, None]; ir[k:n] = b[:n - k]; ir /= np.sqrt((ir ** 2).sum(0)); return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(ir, axis=0), N, axis=0)
def wow(x, cents, cycles):   # a tired tape machine; whole turns per loop, so it stays seamless
    N = len(x); t = np.arange(N); a = sum((2 ** (c / 1200) - 1) * N / (2 * np.pi * k) * np.sin(2 * np.pi * k * t / N + k) for c, k in ((cents, cycles), (cents * .4, cycles * 7))); q = (t + a) % N; i = np.floor(q).astype(int); f = (q - i)[:, None]; return x[i] * (1 - f) + x[(i + 1) % N] * f
def mix(name, beats, bpm, tracks, room=(2.2, 5200), rms=-20, tape=0, lp=0, hp=28):
    N = int(round(beats * 60 / bpm * SR)); dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
    for tr in tracks: x = eq(play(tr, beats, bpm), tr.lp, tr.hp) * tr.gain; p = (tr.pan + 1) * np.pi / 4; x = x * [np.cos(p) * 1.414, np.sin(p) * 1.414]; dry += x * (1 - tr.rev * .4); wet += x * tr.rev
    y = dry + hall(wet, *room) * 1.15; y = wow(y, tape, max(1, round(N / SR * .35))) if tape else y; y = eq(y, lp, hp); y *= 10 ** (rms / 20) / np.sqrt((y ** 2).mean()); y = np.tanh(y * 1.15) / 1.15 if np.abs(y).max() > .8 else y; y *= min(1, .94 / np.abs(y).max()); P = int(PAD * SR); y = np.concatenate([y[-P:], y, y[:P]])
    os.makedirs(OUT, exist_ok=True); raw = (np.clip(y, -1, 1) * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', OUT + name + '.mp3'], input=raw, check=True); print(name, round(N / SR, 2), 's', 'peak', round(float(np.abs(y).max()), 2), os.path.getsize(OUT + name + '.mp3') // 1024, 'KB', flush=True); return [PAD, PAD + N / SR]
P = {}
def piece(f): P[f.__name__.strip('_')] = f; return f
KIT = lambda g=1, pan=0, rev=.25, **k: Track(0, g, pan, rev, bank=128, **k); ORCH = lambda g=1, pan=0, rev=.25, **k: Track(48, g, pan, rev, bank=128, **k)
CLAP, SIDE, KICK, SNARE, WOODH, WOODL, TAMB, TRI, SHAKE = 39, 37, 36, 38, 76, 77, 54, 81, 82
TUNE = "E5:2 E5:1 G5:2 E5:1 | A5:2 G5:1 E5:3 | E5:2 E5:1 G5:2 E5:1 | F#5:2 E5:1 B4:3 | E5:2 E5:1 G5:2 E5:1 | A5:2 B5:1 C6:2 B5:1 | A5:2 F#5:1 D#5:2 F#5:1 | E5:5 -:1"
TUNE2 = "B5:3 A5:2 G5:1 | A5:2 G5:1 F#5:3 | G5:3 F#5:2 E5:1 | D#5:6 | E5:2 E5:1 G5:2 E5:1 | C6:2 B5:1 A5:2 G5:1 | F#5:2 A5:1 G5:1 F#5:1 D#5:1 | E5:4 -:2"
LOW2 = "G5:3 F#5:2 E5:1 | F#5:2 E5:1 D#5:3 | E5:3 D#5:2 B4:1 | B4:6 | B4:2 B4:1 E5:2 B4:1 | A5:2 G5:1 F#5:2 E5:1 | D#5:2 F#5:1 E5:1 D#5:1 B4:1 | B4:4 -:2"
CH = {'Em': ['E3', 'G3', 'B3'], 'Am': ['E3', 'A3', 'C4'], 'B7': ['D#3', 'A3', 'B3'], 'G': ['D3', 'G3', 'B3'], 'C': ['E3', 'G3', 'C4']}
@piece
def theme():   # skip-rope song, out of tune
    a = Track(74, .85, -.2, .3, vel=96, cents=-9, scoop=34, loose=.012); b = Track(74, .55, .35, .35, vel=84, cents=19, scoop=42, late=.024, loose=.018); a.line(0, TUNE); a.line(48, TUNE2); b.line(0, TUNE); b.line(48, LOW2)
    toy = Track(8, .4, .5, .4, vel=70, cents=12); pz = Track(45, .9, -.1, .2, vel=88); tu = Track(43, .5, 0, .15, vel=78); cl = KIT(1.1, rev=.3, vel=104); rope = KIT(.8, rev=.18, vel=84); dr = Track(116, .7, 0, .4, vel=74); oo = Track(53, .5, 0, .6, vel=60)
    for i, c in enumerate('Em Em Em B7 Em Am B7 Em Em B7 Em B7 Em Am B7 Em'.split()):
        t = i * 6; r = {'Em': 'E2', 'B7': 'B1', 'Am': 'A1'}[c]; pz.n(t, 1.5, r); pz.n(t + 3, 1.5, m(r) + 7); tu.n(t, 2.5, r); [pz.n(t + k, .8, CH[c], 62) for k in (2, 5)]; rope.n(t, .5, SIDE); rope.n(t + 3, .5, SIDE, 62); cl.n(t + 3, .5, CLAP); dr.n(t, 2, 45 if i % 4 else 40)
        if i % 2: cl.n(t + 5, .5, CLAP, 88)
        if i > 7: oo.n(t, 6, CH[c]); toy.n(t + 1, 1, m(CH[c][2]) + 24); toy.n(t + 4, 1, m(CH[c][1]) + 24)
        if i in (7, 15): [rope.n(t + 3 + j / 3, .3, SNARE, 40 + j * 7) for j in range(9)]
    return 96, 228, [a, b, toy, pz, tu, cl, rope, dr, oo], dict(tape=7, room=(1.5, 4600), lp=9000)
@piece
def choir():   # the letter; the oldest tune about a day of reckoning there is
    lo = Track(52, 1.1, -.1, .7, vel=84, late=.03, lp=2600); l2 = Track(52, .8, .25, .8, vel=70, cents=-7, late=.05, lp=2000); s = "G3:2 F#3:2 G3:2 E3:2 | F#3:2 D3:2 E3:4 | G3:1 G3:1 A3:2 G3:1 F#3:1 E3:2 | D3:1 F#3:1 G3:2 F#3:2 E3:2"; lo.line(0, s); l2.line(0, s, up=-12); d = Track(43, .8, 0, .4, vel=66); d2 = Track(49, .35, 0, .6, vel=54, lp=1500); [d.n(t, 8.2, ['E1', 'E2']) for t in (0, 8, 16, 24)]; [d2.n(t, 8.2, ['E2', 'B2']) for t in (0, 8, 16, 24)]
    be = Track(14, .55, .3, .8, vel=70); be.n(0, 6, 'E4'); be.n(16, 6, 'E4'); be.n(24, 4, 'B3', 54); bd = ORCH(.9, rev=.7, vel=70); [bd.n(t, 2, 36, v) for t, v in ((0, 84), (8, 58), (16, 80), (24, 58), (31, 44))]; g = Track(92, .25, -.4, .7, vel=50); g.n(4, 10, 'B5'); g.n(20, 10, 'C6')
    return 32, 60, [lo, l2, d, d2, be, bd, g], dict(room=(4.2, 3600), rms=-21)
DAN = "D4:1 | D4:1 F#4:1 A4:1 | A4:2 -:1 | -:3 | -:2 D4:1 | D4:1 F#4:1 A4:1 | A4:2 -:1 | -:3 | -:2 C#4:1 | C#4:1 E4:1 B4:1 | B4:2 -:1 | -:3 | -:2 C#4:1 | C#4:1 E4:1 B4:1 | B4:2 -:1 | -:3 | -:2 D4:1 | D4:1 F#4:1 A4:1 | D5:2 -:1 | -:3 | -:2 D4:1 | D4:1 F#4:1 A4:1 | D5:2 -:1 | -:3 | -:2 E4:1 | E4:1 G4:1 B4:1 | B4:3 | B4:1 G#4:1 A4:1 | F#5:3 | F#5:1 D5:1 F#4:1 | F#4:2 E4:1 | B4:2 A4:1 | D4:2"
@piece
def stairs():   # up the stairs to the next game: a music box that needs winding
    a = Track(10, 1.2, -.15, .35, vel=100, cents=8, loose=.012); b = Track(8, .5, .2, .4, vel=74, cents=-10, late=.02); a.line(-1, DAN, up=12); b.line(-1, DAN, up=12); ec = Track(9, .4, .5, .45, vel=66); pz = Track(45, .8, -.2, .3, vel=78); bs = Track(45, 1., 0, .25, vel=92); hp = Track(46, .45, .3, .4, vel=60)
    for k, e in enumerate((['A5', 'F#5'], ['A5', 'G5'], ['B5', 'G5'], ['B5', 'F#5'], ['D6', 'A5'], ['D6', 'B5'])): t = k * 12; [ec.n(t + q, .7, m(e[j])) for q, j in ((5, 0), (6, 0), (8, 1), (9, 1))]; [hp.n(t + q, .7, [m(e[j]) - 12, m(e[j]) - 16]) for q, j in ((5, 0), (6, 0), (8, 1), (9, 1))]
    D, A7, G, Em, Gd, E7 = ('D2', ['F#3', 'A3', 'D4']), ('A1', ['G3', 'A3', 'C#4']), ('G1', ['G3', 'B3', 'D4']), ('E2', ['G3', 'B3', 'E4']), ('A1', ['F#3', 'A3', 'D4']), ('E2', ['G#3', 'B3', 'D4'])
    for i, (r, c) in enumerate([D] * 4 + [D] * 2 + [A7] * 6 + [A7] * 2 + [D] * 2 + [D] * 6 + [G] * 2 + [Em] * 2 + [Em, Gd, Gd, E7, A7, D]): t = i * 3; bs.n(t, .9, m(r) + 12 if i % 2 and m(r) < 36 else m(r)); [pz.n(t + q, .6, c) for q in (1, 2)]
    return 96, 158, [a, b, ec, pz, bs, hp], dict(tape=9, room=(2.0, 4200), lp=8000)
@piece
def cross():   # waiting for her to turn round
    d = Track(43, 1, 0, .4, vel=74); d2 = Track(48, .4, 0, .6, vel=52, lp=1400); ck = KIT(.55, .2, .35, vel=78); pz = Track(45, .9, -.25, .4, vel=80); tr = Track(44, .5, .2, .6, vel=46); oo = Track(52, .45, -.1, .8, vel=52, lp=1800); hb = Track(116, .7, 0, .5, vel=62); rc = Track(74, .35, .45, .7, vel=60, cents=-22, scoop=60)
    [d.n(t, 8.1, 'E1') for t in range(0, 32, 8)]; d2.n(0, 16, ['E2', 'B2']); d2.n(16, 8, ['E2', 'C3']); d2.n(24, 8, ['D#2', 'B2']); [ck.n(t, .3, WOODH if t % 2 else WOODL, 82 if t % 4 == 0 else 58) for t in range(32)]; [pz.n(b * 8 + t, .8, n) for b in range(4) for t, n in ((0, 'E2'), (2.5, 'F2'), (3, 'E2'), (6.5, 'D#2'), (7, 'E2'))]
    tr.n(12, 4, ['E5', 'F5'], 38); tr.n(28, 4, ['D#5', 'E5'], 50); oo.n(8, 8, ['E3', 'B3']); oo.n(24, 7, ['D#3', 'A3']); [hb.n(t + q, 1, 38, v) for t in range(0, 32, 4) for q, v in ((0, 66), (.45, 42))]; rc.line(16, "E5:1 G5:1 E5:2"); rc.line(20, "A5:1.5 G5:.5 E5:2")
    return 32, 84, [d, d2, ck, pz, tr, oo, hb, rc], dict(room=(3., 3800), rms=-22)
@piece
def lunch():   # a clock, and candy that must not break
    ce = Track(8, .75, -.2, .4, vel=74, cents=5); ck = KIT(.6, .35, .3, vel=74); pz = Track(45, 1, .1, .3, vel=84); bn = Track(70, .55, -.35, .35, vel=70); oo = Track(53, .5, .1, .7, vel=54); tr = Track(44, .3, .3, .6, vel=40); g = Track(9, .3, .55, .5, vel=56)
    cel = {0: 'E5 B5 F5 B5 E5 B5 C6 B5', 1: 'F5 C6 E5 C6 F5 C6 A5 C6', 2: 'D#5 A5 E5 A5 D#5 B5 F#5 B5'}; plan = [0, 0, 1, 0, 0, 0, 1, 2, 0, 1, 2, 0]
    for b, k in enumerate(plan):
        t = b * 4; [ce.n(t + j * .5, .5, n, 80 if j % 4 == 0 else 62) for j, n in enumerate(cel[k].split())]; [ck.n(t + q, .2, WOODH if q % 1 else WOODL, 70 if q == 0 else 44) for q in np.arange(0, 4, .5)]; r = ['E2', 'F2', 'B1'][k]; pz.n(t, .7, r); pz.n(t + 1.5, .5, m(r) + 12, 66); pz.n(t + 3, .5, m(r) + (7 if k != 2 else 6), 70); oo.n(t, 4, [['E3', 'B3'], ['F3', 'C4'], ['D#3', 'A3']][k])
    bn.line(16, "E3:1 F3:1 G3:1 F3:.5 E3:.5 | B2:2 D3:1 D#3:1 | F3:1 A3:1 C4:1 B3:.5 A3:.5 | F#3:1 D#3:1 B2:2"); tr.n(24, 8, ['A4', 'C5']); tr.n(40, 4, ['D#5', 'F#5']); [g.n(t, 1, n) for t, n in ((15, 'B6'), (15.5, 'C7'), (47, 'B6'))]
    return 48, 104, [ce, ck, pz, bn, oo, tr, g], dict(room=(2.2, 4800), rms=-22, tape=4)
@piece
def tug():   # no beat of its own: the drums are played live, on the heave
    lo = Track(44, .9, 0, .4, vel=78, lp=2600); br = Track(61, .5, .1, .5, vel=64, lp=1600); ch = Track(52, .8, -.1, .7, vel=74, lp=2400); d = Track(43, 1, 0, .3, vel=84); hi = Track(44, .4, .3, .6, vel=52)
    for i, (r, c, h) in enumerate([('D2', ['D3', 'F3', 'A3'], ['A4', 'D5']), ('Bb1', ['D3', 'F3', 'Bb3'], ['Bb4', 'D5']), ('G1', ['D3', 'G3', 'Bb3'], ['Bb4', 'E5']), ('A1', ['C#3', 'E3', 'A3'], ['C#5', 'E5'])]): t = i * 8; d.n(t, 8.1, r); lo.n(t, 8.1, [m(r) + 12] + c); ch.n(t + 1, 6.6, c); br.n(t + 4, 4, [m(r) + 12, m(r) + 19]); hi.n(t + 2, 6, h, 44 + i * 6)
    return 32, 80, [lo, br, ch, d, hi], dict(room=(2.8, 4200), rms=-21)
@piece
def street():   # two friends, twenty marbles
    gt = Track(24, .95, -.25, .3, vel=70); ce = Track(42, .95, .1, .45, vel=78, scoop=14); mb = Track(10, .5, .5, .5, vel=60, cents=7); rc = Track(74, .5, .25, .5, vel=70, cents=-12, scoop=30); st = Track(49, .4, 0, .6, vel=50); bs = Track(43, .6, 0, .3, vel=66)
    C = {'Am': ['A2', 'E3', 'A3', 'C4'], 'F': ['F2', 'C3', 'A3', 'C4'], 'C': ['C3', 'G3', 'C4', 'E4'], 'E7': ['E2', 'B2', 'G#3', 'D4'], 'Dm': ['D3', 'A3', 'D4', 'F4'], 'Bo': ['B2', 'F3', 'B3', 'D4']}
    for i, c in enumerate('Am F C E7 Am Dm E7 Am F C Dm Am Bo E7 Am E7'.split()): t = i * 3; q = C[c]; [gt.n(t + j * .5, 1.2, q[k], 78 if j == 0 else 58) for j, k in enumerate((0, 1, 2, 3, 2, 1))]; st.n(t, 3.05, q[1:]); bs.n(t, 2.8, m(q[0]) - 12 if m(q[0]) > 42 else m(q[0]), 60)
    ce.line(0, "C4:2 B3:1 | A3:2 C4:1 | G3:3 | E3:2 G#3:1 | A3:2 B3:1 | D4:2 F4:1 | E4:2 D4:1 | C4:3"); ce.line(24, "A3:3 | G3:3 | A3:2 G3:1 | E3:3 | F3:3 | E3:2 G#3:1 | A3:3 | G#3:3", 62); rc.line(24, "A5:2 C6:1 | E6:2 D6:1 | F6:2 E6:1 | C6:3 | D6:2 F6:1 | E6:2 D6:1 | C6:2 B5:1 | B5:3"); mb.line(10.5, "E6:.5 G6:.5 E6:.5"); mb.line(22.5, "C6:.5 E6:.5 A6:.5"); mb.line(46.5, "B6:.5 G#6:.5 E6:.5")
    return 48, 78, [gt, ce, mb, rc, st, bs], dict(room=(2.6, 4600), rms=-21, tape=5)
@piece
def hop():   # a long way down
    gl = Track(92, .6, -.2, .7, vel=62); g2 = Track(94, .35, .3, .7, vel=50); tr = Track(44, .35, .2, .7, vel=40); ce = Track(8, .45, .45, .7, vel=56); hb = ORCH(1, rev=.35, vel=80); lo = Track(43, .8, 0, .4, vel=66); ch = Track(53, .5, 0, .8, vel=54)
    for i, (r, c, h) in enumerate([('C2', ['C4', 'Eb4', 'B4'], 'G6'), ('Ab1', ['C4', 'Eb4', 'Ab4'], 'Eb6'), ('F1', ['C4', 'F4', 'Ab4'], 'C7'), ('G1', ['B3', 'F4', 'G4'], 'B6')]): t = i * 8; lo.n(t, 8.1, r); gl.n(t, 8.2, c); g2.n(t + 2, 6, [m(x) + 12 for x in c]); ch.n(t, 7.6, [m(c[0]) - 12, m(c[1]) - 12]); tr.n(t + 4, 4, [m(c[2]) + 12, m(c[2]) + 13], 34 + i * 4); [ce.n(t + q, 1.5, m(h) - k, 58 - k * 2) for q, k in ((3, 0), (3.5, 1), (6.25, 5))]
    [hb.n(t + q, .6, 36, v) for t in range(32) for q, v in ((0, 82), (.32, 52))]
    return 32, 66, [gl, g2, tr, ce, hb, lo, ch], dict(room=(4., 5200), rms=-22)
@piece
def final():   # the last game
    os_ = Track(48, .8, -.2, .3, vel=84); lo = Track(43, 1, .1, .25, vel=92); ch = Track(52, 1.2, 0, .6, vel=94, lp=4200); c2 = Track(52, .9, .2, .6, vel=84, lp=3000); hi = Track(48, .75, .25, .5, vel=88); br = Track(61, .5, -.1, .4, vel=74, lp=2600); tk = Track(116, 1.2, 0, .4, vel=98); cy = ORCH(.5, rev=.5, vel=62); be = Track(14, .5, .35, .6, vel=76)
    B = 'D D C D Bb Bb A A D D G G Bb A D A'.split(); T = {'D': ['D3', 'F3', 'A3'], 'C': ['C3', 'E3', 'G3'], 'Bb': ['D3', 'F3', 'Bb3'], 'A': ['C#3', 'E3', 'A3'], 'G': ['D3', 'G3', 'Bb3']}; R = {'D': 'D2', 'C': 'C2', 'Bb': 'Bb1', 'A': 'A1', 'G': 'G1'}
    for i, b in enumerate(B): t = i * 4; q = T[b]; [os_.n(t + j * .5, .45, q[k], 92 if j in (0, 3, 6) else 66) for j, k in enumerate((0, 0, 1, 0, 2, 0, 1, 0))]; lo.n(t, 1.4, R[b]); lo.n(t + 1.5, 1.4, R[b]); lo.n(t + 3, .9, R[b]); [tk.n(t + a, .8, n, v) for a, n, v in ((0, 40, 104), (1.5, 43, 78), (3, 43, 88), (3.5, 45, 66))]; [br.n(t, 3.8, q)] if i > 7 else 0
    s = "F3:2 E3:2 | F3:2 D3:2 | E3:2 C3:2 | D3:4 | F3:2 F3:2 | G3:2 F3:2 | E3:2 D3:2 | C#3:2 E3:2"; ch.line(0, s, up=12); c2.line(0, s); ch.line(32, s.replace('C3', 'D3').replace('E3:2 D3:2 | D3', 'G3:2 D3'), 70); hi.line(32, "D5:2 A5:2 | F5:4 | G5:2 Bb5:2 | D5:4 | D5:2 F5:2 | E5:2 C#5:2 | D5:4 | C#5:2 E5:2"); hi.line(32, "F4:2 F4:2 | A4:4 | Bb4:2 D5:2 | G4:4 | F4:2 Bb4:2 | A4:2 A4:2 | A4:4 | A4:2 C#5:2", 70); [be.n(t, 4, n) for t, n in ((0, 'D4'), (16, 'D4'), (32, 'D4'), (48, 'Bb3'))]; [cy.n(t, 4, 49, v) for t, v in ((0, 60), (32, 78))]
    return 64, 96, [os_, lo, ch, c2, hi, br, tk, cy, be], dict(room=(2.8, 4800), rms=-19)
@piece
def vote():   # go home, or don't
    ck = KIT(.6, .25, .35, vel=80); pz = Track(45, .95, -.15, .3, vel=82); hp = Track(46, .6, .3, .45, vel=62); cl = Track(71, .55, -.3, .45, vel=64); rc = Track(74, .5, .2, .5, vel=68, cents=-14, scoop=36); st = Track(49, .5, 0, .6, vel=50, lp=2200)
    for i, c in enumerate('Em C Am B7 Em C Am B7'.split()): t = i * 4; q = CH[c]; r = {'Em': 'E2', 'C': 'C2', 'Am': 'A1', 'B7': 'B1'}[c]; pz.n(t, 1, r); pz.n(t + 2, .8, m(r) + 7, 64); st.n(t, 4.05, q); [hp.n(t + j * .5, 1, m(q[k % 3]) + 12 * (1 + k // 3), 66 - j * 3) for j, k in enumerate((0, 1, 2, 3, 4, 3, 2, 1))]; [ck.n(t + k, .2, WOODL if k % 2 else WOODH, 84 if k == 0 else 66) for k in range(4)]
    cl.line(0, "B3:3 A3:1 | G3:3 E3:1 | A3:2 C4:2 | B3:4"); rc.line(16, "E5:1.5 G5:.5 E5:2 | E5:1.5 A5:.5 G5:2 | A5:1.5 C6:.5 B5:1 A5:1 | F#5:2 D#5:2")
    return 32, 76, [ck, pz, hp, cl, rc, st], dict(room=(2.2, 4600), rms=-22, tape=4)
@piece
def pot():   # so much money
    ch = Track(52, 1, -.1, .7, vel=80); c2 = Track(53, .7, .2, .7, vel=70); hp = Track(46, .7, .35, .5, vel=70); ce = Track(8, .5, -.35, .6, vel=60); st = Track(48, .5, 0, .6, vel=60); bs = Track(43, .7, 0, .3, vel=70)
    for i, (r, c) in enumerate([('G1', ['G3', 'B3', 'D4', 'A4']), ('C2', ['G3', 'C4', 'E4', 'B4']), ('Eb2', ['G3', 'Bb3', 'Eb4', 'Bb4']), ('D2', ['F#3', 'A3', 'D4', 'A4'])]): t = i * 4; ch.n(t, 4.05, c); c2.n(t, 4.05, [m(x) + 12 for x in c[1:]], 58); st.n(t, 4.05, c); bs.n(t, 4, r); [hp.n(t + j * .25, 1.2, m(c[j % 4]) + 12 * (j // 4), 58 + j * 2) for j in range(12)]; [ce.n(t + 2 + j * .25, .8, m(c[3 - j % 4]) + 24 - 12 * (j // 4), 60 - j * 3) for j in range(8)]
    return 16, 62, [ch, c2, hp, ce, st, bs], dict(room=(3.4, 6000), rms=-20)
@piece
def win():   # the same skipping song, with nobody left to skip
    rc = Track(74, .9, 0, .55, vel=80, cents=-8, scoop=30, loose=.02); st = Track(49, .8, 0, .6, vel=60); ce = Track(42, .6, -.25, .5, vel=62); mb = Track(10, .4, .4, .5, vel=56, cents=6); rc.line(0, TUNE.replace('E5:5 -:1', 'E5:6'))
    for i, c in enumerate('Em Am Em B7 C Am B7 Em'.split()): t = i * 6; q = CH[c]; st.n(t, 6.05, q); st.n(t, 6.05, m(q[2]) + 12, 44); ce.n(t, 6, {'Em': 'E2', 'Am': 'A2', 'B7': 'B2', 'C': 'C3'}[c]); [mb.n(t + 3 + j, 2, m(q[j]) + 24) for j in range(3)]
    return 48, 118, [rc, st, ce, mb], dict(room=(3.4, 4200), rms=-22, tape=5)
if __name__ == '__main__':
    J = OUT + 'loops.json'; L = json.load(open(J)) if os.path.exists(J) else {}
    for k in sys.argv[1:] or list(P): b, bpm, tr, o = P[k](); L[k] = [round(x, 4) for x in mix(k, b, bpm, tr, **o)]
    json.dump(L, open(J, 'w'))
