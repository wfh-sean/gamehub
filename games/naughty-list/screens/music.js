/* The music engine: dance-floor arrangements of public-domain carols, synthesized live.
   Drums, pumping bass, supersaw leads, arpeggios, risers and drops, with reverb, delay and a limiter.
   Melodies are public domain: Jingle Bells (1857), Deck the Halls (traditional),
   We Wish You a Merry Christmas (traditional), Carol of the Bells (Leontovych, 1914).
   "Snowstorm Rush" is an original tune written for this game. */
(function () {
  const SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const midi = (n) => {
    const m = /^([A-G][#b]?)(-?\d)$/.exec(n);
    return 12 * (+m[2] + 1) + SEMI[m[1]];
  };
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const seq = (s) => s.trim().split(/\s+/).map((t) => {
    const [n, b] = t.split(':');
    return { note: n === 'R' ? null : n, beats: parseFloat(b) };
  });
  const CHORDS = {
    C: ['C', 'E', 'G'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], G7: ['G', 'B', 'D', 'F'], D7: ['D', 'F#', 'A', 'C'], D: ['D', 'F#', 'A'],
    E: ['E', 'G#', 'B'], Am: ['A', 'C', 'E'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'],
    Gm: ['G', 'Bb', 'D'], Eb: ['Eb', 'G', 'Bb'], Bb: ['Bb', 'D', 'F'],
  };
  const chordNotes = (name, oct, tr) => {
    let prev = -1;
    return CHORDS[name].map((t) => {
      let m = 12 * (oct + 1) + SEMI[t] + tr;
      while (m <= prev) m += 12;
      prev = m;
      return m;
    });
  };
  const rootNote = (name, oct, tr) => 12 * (oct + 1) + SEMI[CHORDS[name][0]] + tr;
  const bars = (s) => s.trim().split(/\s+/);

  // ───────────── melodies ─────────────
  const M = {
    chorusA: seq(`E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4
      F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2`),
    chorusB: seq(`E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4
      F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4`),
    verse: seq(`G4:1 E5:1 D5:1 C5:1 G4:3 G4:.5 G4:.5 G4:1 E5:1 D5:1 C5:1 A4:4
      A4:1 F5:1 E5:1 D5:1 B4:4 G5:1 G5:1 F5:1 D5:1 E5:4
      G4:1 E5:1 D5:1 C5:1 G4:4 G4:1 E5:1 D5:1 C5:1 A4:3 A4:1
      A4:1 F5:1 E5:1 D5:1 G5:1 G5:1 G5:1 G5:1 A5:1 G5:1 F5:1 D5:1 C5:2 G5:2`),
    deck: seq(`G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2
      G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2
      D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2
      G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2`),
    wish: seq(`R:2 G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1
      E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3`),
    ostinato: seq('Bb4:1 A4:.5 Bb4:.5 G4:1 '.repeat(8)),
    rush: seq(`E5:.5 A5:.5 E5:.5 A5:.5 C6:1 B5:1 A5:.5 F5:.5 A5:.5 C6:.5 A5:1 G5:1
      G5:.5 E5:.5 G5:.5 C6:.5 E6:1 D6:1 D6:.5 B5:.5 G5:.5 B5:.5 D6:1 E6:1
      E5:.5 A5:.5 E5:.5 A5:.5 C6:1 B5:1 A5:.5 F5:.5 A5:.5 C6:.5 A5:1 G5:1
      G5:.5 E5:.5 G5:.5 C6:.5 E6:1 D6:1 D6:.5 B5:.5 G5:.5 B5:.5 D6:2`),
  };

  // ───────────── drum patterns (16 steps a bar in 4/4, 12 in 3/4) ─────────────
  const P = {
    four: 'x...x...x...x...',
    clap: '....x.......x...',
    hat8: 'x.o.x.o.x.o.x.o.',
    ohat: '..x...x...x...x.',
    hat16: 'xoooxoooxoooxooo',
    tamb: 'o.o.o.o.o.o.o.o.',
    dnbKick: 'x.........x.....',
    dnbKick2: 'x.x.......x..x..',
    dnbSnare: '....x.......x...',
    wKick: 'x...........',
    wKick2: 'x.......x...',
    wClap: '....x...x...',
    wHat: 'x.o.x.o.x.o.',
    wTom: 'x...........',
  };

  // ───────────── the tracks ─────────────
  const JB_CHORUS = 'C C C C F C D7 G C C C C F C G7 C';
  const JB_VERSE = 'C C C F F G G7 C C C C F F G G7 C';
  const WISH = 'G C F D G E Am G C';
  const WISH_BIG = { kick: P.wKick2, clap: P.wClap, hat: P.wHat, tamb: 'o.o.o.o.o.o.' };
  const groove = { kick: P.four, clap: P.clap, hat: P.hat8, ohat: P.ohat };
  const big = { kick: P.four, clap: P.clap, hat: P.hat16, ohat: P.ohat, tamb: P.tamb };

  const TRACKS = {
    jingle: {
      title: 'Jingle Bells (North Pole Dance Mix)', bpm: 128, meter: 4,
      sections: [
        { bars: 4, chords: 'C C C C', pad: true, arp: true, drums: { hat: P.ohat } },
        { bars: 4, chords: 'F C D7 G', pad: true, arp: true, drums: { kick: P.four, hat: P.hat8 }, build: true },
        { bars: 16, chords: JB_VERSE, mel: M.verse, lead: 'bells', drums: groove, bass: 'pump', pad: true, crash: true },
        { bars: 4, chords: 'F F G G', pad: true, arp: true, drums: { kick: P.four, hat: P.hat8 }, build: true },
        { bars: 8, chords: JB_CHORUS, mel: M.chorusA, lead: 'sawbells', drums: big, bass: 'octave', arp: true, pad: true, crash: true },
        { bars: 8, chords: bars(JB_CHORUS).slice(8).join(' '), mel: M.chorusB, lead: 'sawbells', drums: big, bass: 'octave', arp: true, pad: true },
        { bars: 8, chords: JB_CHORUS, mel: M.chorusA, lead: 'bells', pad: true, drums: { hat: P.ohat } },
        { bars: 4, chords: 'F F G G', pad: true, arp: true, drums: { kick: P.four, hat: P.hat8 }, build: true },
        { bars: 8, chords: JB_CHORUS, mel: M.chorusA, lead: 'sawbells', oct: 0, drums: big, bass: 'octave', arp: true, pad: true, crash: true },
        { bars: 8, chords: bars(JB_CHORUS).slice(8).join(' '), mel: M.chorusB, lead: 'sawbells', drums: big, bass: 'octave', arp: true, pad: true },
        { bars: 4, chords: 'C C C C', pad: true, arp: true, drums: { kick: P.four, hat: P.ohat }, crash: true },
      ],
    },
    deck: {
      title: 'Deck the Halls (Disco Fa-La-La)', bpm: 122, meter: 4,
      sections: [
        { bars: 4, chords: 'C C G C', drums: groove, bass: 'octave', stabs: true },
        { bars: 16, chords: 'C C G C C C G C G C D G C C F C', mel: M.deck, lead: 'pluckbells', drums: groove, bass: 'octave', stabs: true, pad: true, crash: true },
        { bars: 8, chords: 'C C G C C C G C', mel: M.deck, lead: 'bells', pad: true, drums: { hat: P.ohat } },
        { bars: 4, chords: 'G G G G', pad: true, arp: true, drums: { kick: P.four, hat: P.hat8 }, build: true },
        { bars: 16, chords: 'C C G C C C G C G C D G C C F C', mel: M.deck, lead: 'sawbells', drums: big, bass: 'octave', stabs: true, arp: true, pad: true, crash: true },
        { bars: 4, chords: 'C C G C', drums: groove, bass: 'octave', stabs: true, crash: true },
      ],
    },
    wish: {
      title: 'We Wish You a Merry Christmas (Stomp)', bpm: 152, meter: 3, loopFrom: 2,
      sections: [
        { bars: 4, chords: 'C F G C', drums: { kick: P.wKick, hat: P.wHat }, bass: 'waltz', pad: true },
        { bars: 9, chords: WISH, mel: M.wish, lead: 'bells', drums: { kick: P.wKick, clap: P.wClap, hat: P.wHat }, bass: 'waltz', pad: true, crash: true },
        { bars: 9, chords: WISH, mel: M.wish, lead: 'sawbells', drums: WISH_BIG, bass: 'waltz', arp: true, pad: true, crash: true },
        { bars: 6, chords: 'F F G G G G', pad: true, arp: true, drums: { kick: P.wKick, hat: P.wHat }, build: true },
        { bars: 9, chords: WISH, mel: M.wish, lead: 'sawbells', tr: 2, drums: WISH_BIG, bass: 'waltz', arp: true, pad: true, crash: true },
        { bars: 9, chords: WISH, mel: M.wish, lead: 'sawbells', tr: 2, drums: WISH_BIG, bass: 'waltz', stabs: true, arp: true, pad: true, crash: true },
        { bars: 3, chords: 'D D D', tr: 0, pad: true, drums: { kick: P.wKick }, crash: true },
      ],
    },
    carol: {
      title: 'Carol of the Bells (Countdown)', bpm: 140, meter: 3, loopFrom: 2,
      sections: [
        { bars: 8, chords: 'Gm Gm F F Eb Eb D D', mel: M.ostinato, lead: 'pluck', drums: { tom: P.wTom }, pad: true },
        { bars: 8, chords: 'Gm Gm F F Eb Eb D D', mel: M.ostinato, lead: 'pluck', mel2: M.ostinato, lead2: 'bells', oct2: 1, drums: { kick: P.wKick, hat: P.wHat, tom: P.wTom }, pad: true, bass: 'root' },
        { bars: 8, chords: 'Gm Gm F F Eb Eb D D', mel: M.ostinato, lead: 'saw', mel2: M.ostinato, lead2: 'bells', oct2: 1, drums: { kick: P.wKick2, clap: P.wClap, hat: P.wHat }, pad: true, bass: 'octave', arp: true, crash: true },
        { bars: 8, chords: 'Gm Gm F F Eb Eb D D', mel: M.ostinato, lead: 'sawbells', oct: 1, mel2: M.ostinato, lead2: 'pluck', drums: { kick: P.wKick2, clap: P.wClap, hat: 'xoooxoooxooo', tom: 'x.......x...' }, pad: true, bass: 'octave', arp: true, crash: true },
      ],
    },
    turbo: {
      title: 'Jingle Bells (Turbo Sleigh)', bpm: 174, meter: 4, loopFrom: 1,
      sections: [
        { bars: 4, chords: 'C C G G', drums: { hat: P.hat16 }, arp: true, build: true },
        { bars: 8, chords: JB_CHORUS, mel: M.chorusA, lead: 'saw', drums: { kick: P.dnbKick, snare: P.dnbSnare, hat: P.hat8 }, bass: 'reese', crash: true },
        { bars: 8, chords: bars(JB_CHORUS).slice(8).join(' '), mel: M.chorusB, lead: 'saw', drums: { kick: P.dnbKick, snare: P.dnbSnare, hat: P.hat8 }, bass: 'reese' },
        { bars: 8, chords: JB_CHORUS, mel: M.chorusA, lead: 'sawbells', oct: 0, drums: { kick: P.dnbKick2, snare: P.dnbSnare, hat: P.hat16, tamb: P.tamb }, bass: 'reese', arp: true, crash: true },
        { bars: 8, chords: bars(JB_CHORUS).slice(8).join(' '), mel: M.chorusB, lead: 'sawbells', drums: { kick: P.dnbKick2, snare: P.dnbSnare, hat: P.hat16, tamb: P.tamb }, bass: 'reese', arp: true },
      ],
    },
    rush: {
      title: 'Snowstorm Rush', bpm: 150, meter: 4, loopFrom: 1,
      sections: [
        { bars: 4, chords: 'Am F C G', arp: true, pad: true, drums: { hat: P.hat8 }, build: true },
        { bars: 8, chords: 'Am F C G Am F C G', mel: M.rush, lead: 'pluckbells', oct: -1, drums: groove, bass: 'pump', pad: true, crash: true },
        { bars: 8, chords: 'Am F C G Am F C G', mel: M.rush, lead: 'sawbells', oct: -1, drums: big, bass: 'octave', arp: true, pad: true, crash: true },
        { bars: 4, chords: 'F F G G', pad: true, arp: true, drums: { kick: P.four, hat: P.hat8 }, build: true },
        { bars: 8, chords: 'Am F C G Am F C G', mel: M.rush, lead: 'sawbells', oct: 0, drums: big, bass: 'octave', arp: true, pad: true, crash: true },
      ],
    },
  };

  // Turns a track into a sorted list of timed events (in beats)
  function build(def) {
    const ev = [];
    const bpb = def.meter;
    const steps = bpb * 4;
    let beat = 0;
    let loopBeat = 0;
    def.sections.forEach((sec, si) => {
      if (si === (def.loopFrom || 0)) loopBeat = beat;
      const tr = sec.tr || 0;
      const ch = bars(sec.chords);
      const drums = sec.drums || {};
      for (let b = 0; b < sec.bars; b++) {
        const bar0 = beat + b * bpb;
        const chord = ch[b % ch.length];
        const lastBar = b === sec.bars - 1;
        for (const [kind, pat] of Object.entries(drums)) {
          if (sec.build && lastBar && kind === 'kick') continue;
          for (let st = 0; st < steps; st++) {
            const c = pat[st % pat.length];
            if (c === 'x' || c === 'o') ev.push({ beat: bar0 + st / 4, kind, vel: c === 'x' ? 1 : 0.55 });
          }
        }
        if (drums.kick) {
          // Extra energy that only plays when the game says "hype" (last seconds of a timer)
          for (let st = 0; st < steps; st++) ev.push({ beat: bar0 + st / 4, kind: 'hat', vel: st % 4 === 2 ? 0.9 : 0.45, hype: true });
          for (let k = 0; k < bpb; k++) ev.push({ beat: bar0 + k, kind: 'ride', vel: 1, hype: true });
          ev.push({ beat: bar0, kind: 'crash', vel: 0.6, hype: true, every: 4 });
        }
        if (sec.build) {
          const total = sec.bars * bpb;
          const sub = b < sec.bars / 2 ? 2 : lastBar ? 8 : 4;
          for (let k = 0; k < bpb * sub; k++) {
            const at = bar0 + k / sub;
            ev.push({ beat: at, kind: 'snare', vel: 0.25 + 0.75 * ((at - beat) / total) });
          }
        }
        const root = rootNote(chord, 2, tr);
        const fifth = root + 7;
        const bassOff = sec.build && lastBar;
        if (sec.bass && !bassOff) {
          if (sec.bass === 'pump') for (let k = 0; k < bpb; k++) ev.push({ beat: bar0 + k + 0.5, kind: 'bass', m: root, dur: 0.42 });
          if (sec.bass === 'octave') for (let k = 0; k < bpb * 2; k++) ev.push({ beat: bar0 + k / 2, kind: 'bass', m: k % 2 ? root + 12 : root, dur: 0.4 });
          if (sec.bass === 'root') ev.push({ beat: bar0, kind: 'bass', m: root, dur: bpb - 0.1 });
          if (sec.bass === 'waltz') {
            ev.push({ beat: bar0, kind: 'bass', m: root, dur: 0.9 });
            ev.push({ beat: bar0 + 1, kind: 'bass', m: fifth, dur: 0.45 });
            ev.push({ beat: bar0 + 2, kind: 'bass', m: root + 12, dur: 0.45 });
          }
          if (sec.bass === 'reese') {
            ev.push({ beat: bar0, kind: 'reese', m: root, dur: 1.5 });
            ev.push({ beat: bar0 + 1.5, kind: 'reese', m: root, dur: 1 });
            ev.push({ beat: bar0 + 2.75, kind: 'reese', m: lastBar ? fifth : root, dur: 1.2 });
          }
        }
        if (sec.pad) ev.push({ beat: bar0, kind: 'pad', ms: chordNotes(chord, 3, tr), dur: bpb });
        if (sec.stabs) for (let k = 0; k < bpb; k++) ev.push({ beat: bar0 + k + 0.5, kind: 'stab', ms: chordNotes(chord, 4, tr) });
        if (sec.arp) {
          const tones = chordNotes(chord, 4, tr);
          const up = [...tones, tones[0] + 12];
          const pat = [...up, ...up.slice(1, -1).reverse()];
          for (let st = 0; st < steps; st++) ev.push({ beat: bar0 + st / 4, kind: 'arp', m: pat[st % pat.length], pan: st % 2 ? 0.35 : -0.35 });
        }
      }
      if (sec.build) ev.push({ beat, kind: 'riser', dur: sec.bars * bpb });
      if (sec.crash) ev.push({ beat, kind: 'crash', vel: 1 }, { beat, kind: 'impact' });
      for (const [mel, lead, oct] of [[sec.mel, sec.lead, sec.oct || 0], [sec.mel2, sec.lead2, sec.oct2 || 0]]) {
        if (!mel) continue;
        let mb = 0;
        const total = sec.bars * bpb;
        for (const n of mel) {
          if (mb >= total) break;
          if (n.note) ev.push({ beat: beat + mb, kind: 'lead', inst: lead, m: midi(n.note) + oct * 12 + tr, dur: n.beats });
          mb += n.beats;
        }
      }
      beat += sec.bars * bpb;
    });
    ev.sort((a, b) => a.beat - b.beat);
    return { ev, total: beat, loopBeat };
  }

  function impulse(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // ───────────── the synth ─────────────
  function create(ctx, dest) {
    const E = { ctx, hypeOn: false, current: null };
    const nlen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;

    const master = ctx.createGain();
    master.gain.value = 0.85;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 32;
    const shelf = ctx.createBiquadFilter();
    shelf.type = 'highshelf';
    shelf.frequency.value = 2500;
    shelf.gain.value = 3;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 2.5;
    comp.knee.value = 6;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3;
    lim.ratio.value = 20;
    lim.knee.value = 0;
    lim.attack.value = 0.001;
    lim.release.value = 0.08;
    master.connect(hp).connect(shelf).connect(comp).connect(lim).connect(dest);

    const verbIn = ctx.createGain();
    const verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 2.4, 3);
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.3;
    verbIn.connect(verb).connect(verbOut).connect(master);

    const dlyIn = ctx.createGain();
    const dly = ctx.createDelay(2);
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const dlf = ctx.createBiquadFilter();
    dlf.type = 'lowpass';
    dlf.frequency.value = 3000;
    const dlyOut = ctx.createGain();
    dlyOut.gain.value = 0.2;
    dlyIn.connect(dly);
    dly.connect(dlf);
    dlf.connect(fb).connect(dly);
    dlf.connect(dlyOut).connect(master);

    const osc = (type, f, t, out, stop, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (detune) o.detune.setValueAtTime(detune, t);
      o.connect(out);
      o.start(t);
      o.stop(stop);
      return o;
    };
    const noise = (t, dur, out) => {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true; // risers and crashes run longer than the 2-second noise buffer
      s.connect(out);
      s.start(t, Math.random() * 1.5);
      s.stop(t + dur);
    };
    const filt = (type, f, q, out) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      if (q) b.Q.value = q;
      b.connect(out);
      return b;
    };
    const send = (node, target, amount) => {
      const g = ctx.createGain();
      g.gain.value = amount;
      node.connect(g).connect(target);
    };
    const env = (out, t, peak, a, d) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      g.connect(out);
      return g;
    };
    const pan = (p, out) => {
      if (!ctx.createStereoPanner) return out;
      const s = ctx.createStereoPanner();
      s.pan.value = p;
      s.connect(out);
      return s;
    };
    // gain that holds for a note's length, then releases
    const hold = (out, t, peak, attack, dur, release) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setValueAtTime(peak, t + Math.max(attack, dur));
      g.gain.linearRampToValueAtTime(0.0001, t + Math.max(attack, dur) + release);
      g.connect(out);
      return g;
    };

    const I = {
      kick(t, v, out) {
        const g = env(out, t, 0.8 * v, 0.002, 0.36);
        const o = osc('sine', 190, t, g, t + 0.45);
        o.frequency.exponentialRampToValueAtTime(50, t + 0.09);
        osc('triangle', 520, t, env(out, t, 0.12 * v, 0.001, 0.03), t + 0.05).frequency.exponentialRampToValueAtTime(140, t + 0.03);
        noise(t, 0.02, filt('highpass', 2500, 0, env(out, t, 0.32 * v, 0.001, 0.015)));
      },
      snare(t, v, out) {
        const g = env(out, t, 0.5 * v, 0.001, 0.17);
        send(g, verbIn, 0.35);
        noise(t, 0.22, filt('bandpass', 1900, 0.7, g));
        const o = osc('triangle', 210, t, env(out, t, 0.22 * v, 0.001, 0.08), t + 0.12);
        o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      },
      clap(t, v, out) {
        const g = ctx.createGain();
        g.connect(out);
        send(g, verbIn, 0.4);
        g.gain.setValueAtTime(0.0001, t);
        for (const k of [0, 0.011, 0.022]) {
          g.gain.setValueAtTime(0.75 * v, t + k);
          g.gain.exponentialRampToValueAtTime(0.05, t + k + 0.01);
        }
        g.gain.setValueAtTime(0.75 * v, t + 0.033);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
        noise(t, 0.25, filt('bandpass', 1300, 1.1, g));
      },
      hat(t, v, out) {
        noise(t, 0.06, filt('highpass', 7600, 0.5, env(pan(0.22, out), t, 0.24 * v, 0.001, 0.045)));
      },
      ohat(t, v, out) {
        noise(t, 0.32, filt('highpass', 6800, 0.5, env(pan(-0.18, out), t, 0.18 * v, 0.002, 0.26)));
      },
      tamb(t, v, out) {
        noise(t, 0.08, filt('bandpass', 9500, 1, env(pan(-0.4, out), t, 0.16 * v, 0.001, 0.06)));
      },
      ride(t, v, out) {
        const g = env(pan(0.35, out), t, 0.08 * v, 0.001, 0.35);
        noise(t, 0.4, filt('highpass', 5200, 0.8, g));
        osc('square', 5900, t, filt('bandpass', 5900, 8, env(g, t, 0.3, 0.001, 0.3)), t + 0.35);
      },
      crash(t, v, out) {
        const g = env(out, t, 0.3 * v, 0.002, 1.8);
        send(g, verbIn, 0.5);
        noise(t, 2, filt('highpass', 3600, 0.3, g));
      },
      tom(t, v, out) {
        const g = env(out, t, 0.8 * v, 0.002, 0.5);
        send(g, verbIn, 0.4);
        const o = osc('sine', 120, t, g, t + 0.6);
        o.frequency.exponentialRampToValueAtTime(62, t + 0.4);
        noise(t, 0.08, filt('lowpass', 700, 0, env(out, t, 0.25 * v, 0.001, 0.07)));
      },
      impact(t, out) {
        const g = env(out, t, 0.55, 0.003, 1.2);
        const o = osc('sine', 75, t, g, t + 1.3);
        o.frequency.exponentialRampToValueAtTime(32, t + 1);
      },
      bass(m, t, dur, out, spb) {
        const f = mtof(m);
        const len = dur * spb;
        const g = hold(out, t, 0.22, 0.006, len - 0.03, 0.06);
        const lp = filt('lowpass', 2200, 6, g);
        lp.frequency.setValueAtTime(2600, t);
        lp.frequency.exponentialRampToValueAtTime(620, t + Math.min(0.2, len));
        osc('sawtooth', f, t, lp, t + len + 0.1);
        const sub = ctx.createGain();
        sub.gain.value = 0.7;
        sub.connect(g);
        osc('sine', f, t, sub, t + len + 0.1);
      },
      reese(m, t, dur, out, spb) {
        const f = mtof(m);
        const len = dur * spb;
        const g = hold(out, t, 0.2, 0.01, len - 0.05, 0.08);
        const lp = filt('lowpass', 900, 3, g);
        const wob = ctx.createOscillator();
        const wg = ctx.createGain();
        wob.frequency.value = 2 / spb;
        wg.gain.value = 450;
        wob.connect(wg).connect(lp.frequency);
        wob.start(t);
        wob.stop(t + len + 0.15);
        osc('sawtooth', f, t, lp, t + len + 0.15, -14);
        osc('sawtooth', f, t, lp, t + len + 0.15, 14);
        osc('sine', f, t, g, t + len + 0.15);
      },
      pad(ms, t, dur, out, spb) {
        const len = dur * spb;
        const g = hold(out, t, 0.032, 0.3, len - 0.1, 0.5);
        send(g, verbIn, 0.6);
        const lp = filt('lowpass', 1300, 0.4, g);
        for (const m of ms) {
          osc('sawtooth', mtof(m), t, lp, t + len + 0.7, -9);
          osc('sawtooth', mtof(m), t, lp, t + len + 0.7, 9);
        }
      },
      stab(ms, t, out) {
        const g = env(out, t, 0.06, 0.004, 0.17);
        send(g, verbIn, 0.4);
        const lp = filt('lowpass', 2600, 1, g);
        for (const m of ms) osc('sawtooth', mtof(m), t, lp, t + 0.25, 6);
      },
      pluck(m, t, dur, v, out, p = 0) {
        const len = Math.min(0.45, dur);
        const g = env(pan(p, out), t, 0.15 * v, 0.003, len);
        send(g, dlyIn, 0.35);
        const lp = filt('lowpass', 3400, 2, g);
        lp.frequency.setValueAtTime(3600, t);
        lp.frequency.exponentialRampToValueAtTime(420, t + 0.22);
        osc('sawtooth', mtof(m), t, lp, t + len + 0.1);
        osc('square', mtof(m), t, lp, t + len + 0.1, 7);
      },
      bell(m, t, dur, v, out) {
        const f = mtof(m);
        const decay = Math.min(2, dur * 0.9 + 0.5);
        const g = env(out, t, 0.3 * v, 0.004, decay);
        send(g, verbIn, 0.45);
        send(g, dlyIn, 0.25);
        const car = osc('sine', f, t, g, t + decay + 0.1);
        const mg = ctx.createGain();
        mg.gain.setValueAtTime(f * 1.6, t);
        mg.gain.exponentialRampToValueAtTime(f * 0.05, t + decay);
        osc('sine', f * 3.5, t, mg, t + decay + 0.1);
        mg.connect(car.frequency);
        osc('sine', f * 2, t, env(out, t, 0.05 * v, 0.002, 0.3), t + 0.4);
      },
      saw(m, t, dur, v, out, spb) {
        const f = mtof(m);
        const len = Math.max(0.08, dur * spb - 0.03);
        const g = hold(out, t, 0.085 * v, 0.008, len, 0.14);
        send(g, verbIn, 0.35);
        send(g, dlyIn, 0.22);
        const lp = filt('lowpass', 4200, 0.6, g);
        for (const d of [-17, -7, 0, 7, 17]) osc('sawtooth', f, t, lp, t + len + 0.2, d);
      },
      riser(t, dur, out, level = 0.2) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(level, t + dur);
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
        g.connect(out);
        send(g, verbIn, 0.5);
        const bp = filt('bandpass', 300, 1.6, g);
        bp.frequency.setValueAtTime(300, t);
        bp.frequency.exponentialRampToValueAtTime(7500, t + dur);
        noise(t, dur + 0.1, bp);
        const o = osc('sine', 220, t, env(out, t, 0.035, dur * 0.9, 0.1), t + dur + 0.1);
        o.frequency.exponentialRampToValueAtTime(1760, t + dur);
      },
    };
    E.instruments = I;
    E.master = master;

    class Player {
      constructor(name, opts) {
        this.def = TRACKS[name];
        this.name = name;
        const { ev, total, loopBeat } = build(this.def);
        this.ev = ev;
        this.total = total;
        this.loopBeat = loopBeat;
        this.loopI = ev.findIndex((e) => e.beat >= loopBeat);
        this.spb = 60 / this.def.bpm;
        this.out = ctx.createGain();
        this.out.connect(master);
        this.pump = ctx.createGain();
        this.pump.connect(this.out);
        this.drums = ctx.createGain();
        this.drums.gain.value = 0.9;
        this.drums.connect(this.out);
        this.lead = ctx.createGain();
        this.lead.connect(this.out);
        this.loops = opts.loops == null ? 1 : opts.loops;
        this.onEnd = opts.onEnd || null;
        this.hypeAt = opts.hypeAt == null ? null : opts.hypeAt;
        this.t0 = (opts.at == null ? ctx.currentTime : opts.at) + 0.08;
        this.base = this.t0; // time of beat 0 for the current pass
        this.i = 0;
        this.loopN = 0;
        this.done = false;
        this.barCount = 0;
        dly.delayTime.setValueAtTime(this.spb * 0.75, ctx.currentTime);
      }
      schedule(until) {
        while (!this.done) {
          const e = this.ev[this.i];
          const t = this.base + e.beat * this.spb;
          if (t > until) break;
          this.play(e, t);
          this.i++;
          if (this.i >= this.ev.length) {
            this.loopN++;
            const endAt = this.base + this.total * this.spb;
            this.i = this.loopI;
            this.base = endAt - this.loopBeat * this.spb;
            if (this.loopN >= this.loops) {
              this.done = true;
              if (this.onEnd && typeof setTimeout === 'function') setTimeout(() => this.onEnd && this.onEnd(), Math.max(0, (endAt - ctx.currentTime) * 1000));
            }
          }
        }
      }
      play(e, t) {
        if (e.hype) {
          const on = this.hypeAt != null ? t >= this.t0 + this.hypeAt : E.hypeOn && t >= E.hypeFrom;
          if (!on) return;
          if (e.every && Math.round(e.beat / this.def.meter) % e.every) return;
        }
        const s = this.spb;
        switch (e.kind) {
          case 'kick':
            I.kick(t, e.vel, this.drums);
            this.pump.gain.setValueAtTime(0.3, t);
            this.pump.gain.linearRampToValueAtTime(1, t + Math.min(0.24, s * 0.55));
            break;
          case 'snare': I.snare(t, e.vel, this.drums); break;
          case 'clap': I.clap(t, e.vel, this.drums); break;
          case 'hat': I.hat(t, e.vel, this.drums); break;
          case 'ohat': I.ohat(t, e.vel, this.drums); break;
          case 'tamb': I.tamb(t, e.vel, this.drums); break;
          case 'ride': I.ride(t, e.vel, this.drums); break;
          case 'crash': I.crash(t, e.vel, this.drums); break;
          case 'tom': I.tom(t, e.vel, this.drums); break;
          case 'impact': I.impact(t, this.drums); break;
          case 'riser': I.riser(t, e.dur * s, this.out); break;
          case 'bass': I.bass(e.m, t, e.dur, this.pump, s); break;
          case 'reese': I.reese(e.m, t, e.dur, this.pump, s); break;
          case 'pad': I.pad(e.ms, t, e.dur, this.pump, s); break;
          case 'stab': I.stab(e.ms, t, this.pump); break;
          case 'arp': I.pluck(e.m, t, 0.2, 0.55, this.pump, e.pan); break;
          case 'lead': {
            const inst = e.inst || 'bells';
            if (inst.includes('saw')) I.saw(e.m, t, e.dur, 1, this.lead, s);
            if (inst.includes('pluck')) I.pluck(e.m, t, e.dur * s, 1.4, this.lead, 0);
            if (inst === 'bells' || inst === 'pluckbells') I.bell(e.m, t, e.dur * s, 1, this.lead);
            if (inst === 'sawbells') I.bell(e.m + 12, t, e.dur * s, 0.55, this.lead);
            break;
          }
          default:
        }
      }
      stop(fade = 0.6) {
        this.done = true;
        this.onEnd = null;
        const t = ctx.currentTime;
        this.out.gain.cancelScheduledValues(t);
        this.out.gain.setValueAtTime(this.out.gain.value, t);
        this.out.gain.linearRampToValueAtTime(0.0001, t + fade);
        if (typeof setTimeout === 'function') setTimeout(() => this.out.disconnect(), fade * 1000 + 3000);
      }
    }

    E.play = (name, opts = {}) => {
      if (E.current) E.current.stop(0.5);
      E.current = new Player(name, opts);
      return TRACKS[name].title;
    };
    E.stop = (fade = 0.8) => {
      if (E.current) E.current.stop(fade);
      E.current = null;
    };
    E.tick = () => {
      if (E.current) E.current.schedule(ctx.currentTime + 0.2);
    };
    // Last seconds of a timer: extra hats, ride, crashes and a riser
    E.hypeFrom = 0;
    // The countdown build: a riser plus a snare roll that speeds up into the buzzer, on its own bus
    // so it can be cut the moment everyone has answered
    const hypeFx = (p, t, dur) => {
      const bus = ctx.createGain();
      bus.connect(p.out);
      I.riser(t, dur, bus, 0.32);
      const step16 = p.spb / 4;
      let x = Math.ceil((t - p.base) / step16) * step16 + p.base - t; // start on the next 16th
      while (x < dur) {
        const f = x / dur;
        I.snare(t + x, 0.3 + 0.6 * f, bus);
        x += f < 0.45 ? step16 * 2 : f < 0.8 ? step16 : step16 / 2;
      }
      return bus;
    };
    E.hype = (on, secs) => {
      const p = E.current;
      if (on && !E.hypeOn && p) {
        const t = ctx.currentTime + 0.02;
        E.hypeFrom = t;
        E.hypeBus = hypeFx(p, t, Math.max(1.5, Math.min(6, secs || 5)));
      }
      if (!on && E.hypeOn && E.hypeBus) {
        const t = ctx.currentTime;
        E.hypeBus.gain.setTargetAtTime(0.0001, t, 0.03);
        E.hypeBus = null;
        I.crash(t + 0.01, 0.9, master);
        I.impact(t + 0.01, master);
      }
      E.hypeOn = !!on;
    };
    E.hypeFx = hypeFx;
    E.Player = Player;
    return E;
  }

  // Renders a track to an AudioBuffer (used to make preview files and to test the mix)
  async function render(name, seconds, { sampleRate = 44100, hypeAt = null } = {}) {
    const off = new OfflineAudioContext(2, Math.ceil(sampleRate * seconds), sampleRate);
    const eng = create(off, off.destination);
    const p = new eng.Player(name, { loops: 100, at: 0, hypeAt });
    if (hypeAt != null) {
      // same as a live countdown: 5 seconds of build, then the buzzer hit
      const at = p.t0 + hypeAt;
      eng.hypeFx(p, at, 5);
      eng.instruments.crash(at + 5, 0.9, eng.master);
      eng.instruments.impact(at + 5, eng.master);
    }
    // Schedule a second at a time, the same way live playback does, so the graph stays small
    p.schedule(1.5);
    for (let t = 1; t < seconds; t += 1) {
      off.suspend(t).then(() => {
        p.schedule(t + 1.5);
        off.resume();
      });
    }
    return off.startRendering();
  }

  window.MusicEngine = { create, render, TRACKS, build };
})();
