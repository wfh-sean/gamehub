/* Music and sound effects, all synthesized in the browser (no files needed).
   Carols are public domain: Jingle Bells (1857), Deck the Halls (traditional),
   We Wish You a Merry Christmas (traditional), Carol of the Bells (Leontovych, 1914).
   Songs dropped in the music/ folder replace the built-in carols. */
(function () {
  const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const hz = (n) => {
    const m = /^([A-G][#b]?)(-?\d)$/.exec(n);
    return 440 * Math.pow(2, (12 * (+m[2] + 1) + SEMI[m[1]] - 69) / 12);
  };
  // "E5:1 E5:1 R:2" -> [{note, beats}]
  const seq = (s) => s.trim().split(/\s+/).map((t) => {
    const [n, b] = t.split(':');
    return { note: n === 'R' ? null : n, beats: parseFloat(b) };
  });

  // Music arrangements live in music.js (window.MusicEngine). This file keeps the sound effects
  // and decides which track plays when.
  const CAROLS = ['jingle', 'deck', 'wish'];
  const RACE = ['turbo', 'rush'];

  const A = {
    ctx: null, muted: false, musicOn: true, mode: 'none', tracks: [], level: 0.42, hypeOn: false,
  };

  A.init = function () {
    if (A.ctx) return A.ctx.resume();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (A.ctx = new Ctx());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    A.master = ctx.createGain();
    A.master.gain.value = 0.9;
    A.master.connect(comp).connect(ctx.destination);
    A.musicBus = ctx.createGain();
    A.musicBus.gain.value = A.level;
    A.musicBus.connect(A.master);
    A.sfx = ctx.createGain();
    A.sfx.gain.value = 0.75;
    A.sfx.connect(A.master);
    const len = ctx.sampleRate * 2;
    A.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = A.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.trackEl = new Audio();
    A.trackEl.preload = 'auto';
    A.trackGain = ctx.createGain();
    try {
      ctx.createMediaElementSource(A.trackEl).connect(A.trackGain);
    } catch (e) { /* older browsers: track plays without ducking */ }
    A.trackGain.connect(A.musicBus);
    A.trackEl.addEventListener('ended', () => A.nextTrack());
    A.trackEl.addEventListener('error', () => setTimeout(() => A.nextTrack(), 300));
    A.engine = window.MusicEngine ? window.MusicEngine.create(ctx, A.musicBus) : null;
    setInterval(tick, 25);
    return ctx.resume();
  };

  const now = () => (A.ctx ? A.ctx.currentTime : 0);

  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function osc(type, f, t, dest, stopAt) {
    const o = A.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(dest);
    o.start(t);
    o.stop(stopAt);
    return o;
  }

  function noise(t, dur, dest) {
    const s = A.ctx.createBufferSource();
    s.buffer = A.noise;
    s.loop = true; // the drumroll and crash outlast the 2-second buffer
    s.connect(dest);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur);
    return s;
  }

  // ── Instruments ──
  function bell(f, t, dur, vol, dest) {
    const g = A.ctx.createGain();
    g.connect(dest);
    const decay = Math.min(2.2, dur * 1.4 + 0.5);
    env(g, t, vol, 0.004, decay);
    const car = osc('sine', f, t, g, t + decay + 0.1);
    const modG = A.ctx.createGain();
    modG.gain.setValueAtTime(f * 1.6, t);
    modG.gain.exponentialRampToValueAtTime(f * 0.05, t + decay);
    const mod = osc('sine', f * 3.5, t, modG, t + decay + 0.1);
    modG.connect(car.frequency);
    const g2 = A.ctx.createGain();
    g2.connect(dest);
    env(g2, t, vol * 0.25, 0.002, 0.35);
    osc('sine', f * 2, t, g2, t + 0.5);
    return mod;
  }

  function pluck(f, t, dur, vol, dest, bright = 1400) {
    const g = A.ctx.createGain();
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + 0.3);
    lp.connect(g).connect(dest);
    env(g, t, vol, 0.006, Math.min(0.6, dur * 0.9 + 0.15));
    osc('triangle', f, t, lp, t + 0.8);
    osc('sawtooth', f, t, lp, t + 0.8).detune.value = 6;
  }

  function pad(freqs, t, dur, vol, dest) {
    const g = A.ctx.createGain();
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    lp.connect(g).connect(dest);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.25);
    g.gain.setValueAtTime(vol, t + Math.max(0.3, dur - 0.2));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
    for (const f of freqs) {
      osc('sawtooth', f, t, lp, t + dur + 0.4).detune.value = -7;
      osc('sawtooth', f, t, lp, t + dur + 0.4).detune.value = 7;
    }
  }

  function sleigh(t, vol, dest) {
    const g = A.ctx.createGain();
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 9000;
    bp.Q.value = 1.2;
    bp.connect(g).connect(dest);
    env(g, t, vol, 0.003, 0.11);
    noise(t, 0.16, bp);
  }

  function woodblock(t, f, vol, dest) {
    const g = A.ctx.createGain();
    g.connect(dest);
    env(g, t, vol, 0.002, 0.07);
    osc('sine', f, t, g, t + 0.1);
  }

  // ── Track player ──
  let carolIdx = Math.floor(Math.random() * CAROLS.length);
  let raceIdx = Math.floor(Math.random() * RACE.length);

  function tick() {
    if (A.engine) A.engine.tick();
  }

  function stopSynth(fade) {
    if (A.engine) A.engine.stop(fade);
  }

  function playSynth(name, opts) {
    if (!A.engine) return;
    const title = A.engine.play(name, opts || { loops: Infinity });
    if (title) A.onTrack && A.onTrack(title);
    return title;
  }

  function rotate() {
    if (A.mode !== 'carols') return;
    const name = CAROLS[carolIdx++ % CAROLS.length];
    playSynth(name, { loops: 1, onEnd: () => A.mode === 'carols' && rotate() });
  }

  A.setTracks = function (tracks) {
    A.tracks = Array.isArray(tracks) ? tracks : [];
    A.order = shuffle(A.tracks.map((_, i) => i));
    A.trackPos = 0;
  };

  A.nextTrack = function () {
    if (A.mode !== 'carols' || !A.tracks.length) return;
    if (A.trackPos >= A.order.length) {
      A.order = shuffle(A.order);
      A.trackPos = 0;
    }
    const t = A.tracks[A.order[A.trackPos++]];
    A.trackEl.src = t.url;
    A.trackEl.play().catch(() => {});
    A.onTrack && A.onTrack(t.title);
  };

  function fadeTrack(on) {
    if (!A.ctx) return;
    const t = now();
    A.trackGain.gain.cancelScheduledValues(t);
    A.trackGain.gain.setValueAtTime(A.trackGain.gain.value, t);
    A.trackGain.gain.linearRampToValueAtTime(on ? 1 : 0.0001, t + (on ? 0.4 : 0.8));
    if (!on) setTimeout(() => { if (A.mode !== 'carols') A.trackEl.pause(); }, 900);
  }

  /** mode: 'carols' (lobby/background), 'think' (answering), 'finale', 'none' */
  A.music = function (mode) {
    if (!A.ctx) return;
    if (!A.musicOn) mode = 'none';
    if (mode === A.mode) return;
    const prev = A.mode;
    A.mode = mode;
    if (prev === 'carols' && A.tracks.length) fadeTrack(false);
    A.hype(false);
    if (mode === 'none') return stopSynth(0.8);
    if (mode === 'think') return playSynth('carol');
    if (mode === 'race') return playSynth(RACE[raceIdx++ % RACE.length]);
    if (mode === 'finale') {
      if (A.tracks.length) {
        stopSynth(0.4);
        A.mode = 'carols';
        fadeTrack(true);
        if (A.trackEl.paused) A.nextTrack();
        return;
      }
      return playSynth('wish');
    }
    if (mode === 'carols') {
      if (A.tracks.length) {
        stopSynth(0.6);
        fadeTrack(true);
        if (A.trackEl.paused || !A.trackEl.src) A.nextTrack();
        else A.trackEl.play().catch(() => {});
      } else rotate();
    }
  };

  /** Last seconds of a timer: the music gets busier (16th hats, ride, crashes) with a riser into the buzzer */
  A.hype = function (on, secs) {
    if (!A.engine || !!on === A.hypeOn) return;
    A.hypeOn = !!on;
    if (A.mode === 'carols' && A.tracks.length) return;
    A.engine.hype(on, secs);
  };

  A.setMusicOn = function (on) {
    A.musicOn = on;
    if (!on) A.music('none');
  };

  // Lower the music while the narrator talks
  A.duck = function (on) {
    if (!A.ctx) return;
    const t = now();
    A.musicBus.gain.cancelScheduledValues(t);
    A.musicBus.gain.setValueAtTime(A.musicBus.gain.value, t);
    A.musicBus.gain.linearRampToValueAtTime(on ? A.level * 0.22 : A.level, t + (on ? 0.15 : 0.7));
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.05);
  };

  // ── Sound effects ──
  const fx = {};
  fx.join = () => {
    const t = now();
    for (let i = 0; i < 6; i++) sleigh(t + i * 0.045, 0.16, A.sfx);
    const base = [523.25, 659.25, 783.99, 1046.5];
    const shift = Math.pow(2, (Math.floor(Math.random() * 5) - 2) / 12);
    base.forEach((f, i) => bell(f * shift, t + 0.08 + i * 0.07, 0.3, 0.16, A.sfx));
  };
  fx.pop = () => {
    const t = now();
    const g = A.ctx.createGain();
    g.connect(A.sfx);
    env(g, t, 0.5, 0.003, 0.09);
    const o = osc('sine', 520, t, g, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(1300, t + 0.07);
  };
  fx.tick = (urgent) => woodblock(now(), urgent ? 1500 : 1100, urgent ? 0.7 : 0.45, A.sfx);
  fx.stamp = () => {
    const t = now();
    const g = A.ctx.createGain();
    g.connect(A.sfx);
    env(g, t, 0.9, 0.003, 0.28);
    const o = osc('sine', 150, t, g, t + 0.35);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g2 = A.ctx.createGain();
    lp.connect(g2).connect(A.sfx);
    env(g2, t, 0.6, 0.002, 0.09);
    noise(t, 0.12, lp);
  };
  fx.whoosh = (dur = 0.7) => {
    const t = now();
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(4000, t + dur);
    const g = A.ctx.createGain();
    bp.connect(g).connect(A.sfx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    noise(t, dur, bp);
  };
  fx.drumroll = (dur = 1.6) => {
    const t = now();
    const bp = A.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.7;
    const g = A.ctx.createGain();
    bp.connect(g).connect(A.sfx);
    g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.045) {
      const v = 0.1 + 0.25 * (x / dur);
      g.gain.setValueAtTime(v, t + x);
      g.gain.exponentialRampToValueAtTime(0.02, t + x + 0.04);
    }
    g.gain.setValueAtTime(0.0001, t + dur);
    noise(t, dur, bp);
    // crash
    const hp = A.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4500;
    const g2 = A.ctx.createGain();
    hp.connect(g2).connect(A.sfx);
    env(g2, t + dur, 0.35, 0.005, 1.4);
    noise(t + dur, 1.5, hp);
    const g3 = A.ctx.createGain();
    g3.connect(A.sfx);
    env(g3, t + dur, 0.7, 0.003, 0.3);
    const k = osc('sine', 120, t + dur, g3, t + dur + 0.4);
    k.frequency.exponentialRampToValueAtTime(45, t + dur + 0.25);
  };
  fx.fanfare = () => {
    const t = now();
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => bell(hz(n), t + i * 0.11, 0.5, 0.22, A.sfx));
    bell(hz('E6'), t + 0.5, 1.2, 0.16, A.sfx);
    bell(hz('G6'), t + 0.5, 1.2, 0.12, A.sfx);
    pad([hz('C4'), hz('E4'), hz('G4')], t + 0.45, 1.4, 0.05, A.sfx);
    for (let i = 0; i < 10; i++) sleigh(t + 0.45 + i * 0.06, 0.12, A.sfx);
  };
  fx.ding = () => {
    const t = now();
    bell(hz('E6'), t, 0.8, 0.22, A.sfx);
    bell(hz('B6'), t + 0.09, 0.9, 0.16, A.sfx);
  };
  fx.buzz = () => {
    const t = now();
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = A.ctx.createGain();
    lp.connect(g).connect(A.sfx);
    env(g, t, 0.22, 0.01, 0.35);
    osc('square', 98, t, lp, t + 0.4);
    osc('square', 104, t, lp, t + 0.4);
  };
  fx.trombone = () => {
    const t = now();
    const notes = ['G3', 'F#3', 'F3', 'E3'];
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 3;
    lp.connect(A.sfx);
    notes.forEach((n, i) => {
      const start = t + i * 0.42;
      const len = i === 3 ? 1.1 : 0.38;
      const g = A.ctx.createGain();
      g.connect(lp);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.28, start + 0.05);
      g.gain.setValueAtTime(0.28, start + len - 0.08);
      g.gain.linearRampToValueAtTime(0.0001, start + len);
      const o = osc('sawtooth', hz(n), start, g, start + len + 0.05);
      if (i === 3) {
        const lfo = A.ctx.createOscillator();
        const lg = A.ctx.createGain();
        lfo.frequency.value = 6;
        lg.gain.value = 22;
        lfo.connect(lg).connect(o.detune);
        lfo.start(start);
        lfo.stop(start + len);
      }
    });
  };
  fx.jingle = () => {
    const t = now();
    for (let i = 0; i < 8; i++) sleigh(t + i * 0.07 + Math.random() * 0.02, 0.26, A.sfx);
  };

  A.fx = (name, arg) => {
    if (!A.ctx || A.muted) return;
    try {
      fx[name] && fx[name](arg);
    } catch (e) { /* never let a sound break the game */ }
  };

  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  A._fx = fx; // used by the test script
  window.GameAudio = A;
})();
