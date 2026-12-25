/* The other 14 North Pole Party minigames, played on the phone. */
(function () {
  const { GAMES, runner, startAt, h, av, emit, buzz, onCleanup, setUpdate } = window.MG;
  const rnd = (n) => Math.floor(Math.random() * n);
  const pickOne = (a) => a[rnd(a.length)];

  // A crisp canvas with logical width/height, plus pointer → logical coordinates
  function board(w, hgt) {
    const c = h('canvas', { class: 'mg-canvas', style: `aspect-ratio:${w}/${hgt}` });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(hgt * dpr);
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * hgt];
    };
    return { c, ctx, W: w, H: hgt, pos };
  }

  function frames(fn) {
    let raf;
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      fn(t, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    onCleanup(() => cancelAnimationFrame(raf));
  }

  // Sends progress at most ~4 times a second
  function reporter() {
    let sent = null;
    let val = 0;
    const iv = setInterval(() => {
      if (val !== sent) {
        sent = val;
        emit('p:mg', { progress: val });
      }
    }, 250);
    onCleanup(() => clearInterval(iv));
    return (v) => (val = v);
  }

  const scoreBox = () => h('div', { class: 'tap-count display', text: '0' });
  const note = (t) => h('p', { class: 'msg white', text: t });
  const emojiFont = (px) => `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;

  function finishWith(score, el, text) {
    emit('p:mg', { progress: score, done: true, score });
    if (el) el.textContent = text;
  }

  // ❄️ Snowflake Catch
  GAMES.flakes = (s) => {
    const B = board(300, 420);
    const sc = scoreBox();
    const msg = note('Tap the snowflakes! Not the coal.');
    const report = reporter();
    let items = [];
    let score = 0;
    let running = false;
    let elapsed = 0;
    let spawn = 0;
    let pops = [];
    frames((t, dt) => {
      const { ctx, W, H } = B;
      if (running) {
        elapsed += dt;
        spawn -= dt;
        if (spawn <= 0) {
          spawn = Math.max(0.28, 0.75 - elapsed * 0.025);
          items.push({ x: 25 + Math.random() * (W - 50), y: -20, vy: 70 + Math.random() * 60 + elapsed * 4, coal: Math.random() < 0.22, wob: Math.random() * 6 });
        }
        items.forEach((it) => { it.y += it.vy * dt; it.wob += dt * 2; });
        items = items.filter((it) => it.y < H + 30);
      }
      ctx.fillStyle = '#123f30';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = emojiFont(34);
      for (const it of items) ctx.fillText(it.coal ? '🪨' : '❄️', it.x + Math.sin(it.wob) * 8, it.y);
      pops = pops.filter((p) => t - p.t < 500);
      ctx.font = 'bold 22px Atkinson Hyperlegible, sans-serif';
      for (const p of pops) {
        ctx.fillStyle = p.good ? '#7dffb4' : '#ff8a95';
        ctx.fillText(p.text, p.x, p.y - (t - p.t) / 20);
      }
    });
    B.c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running) return;
      const [x, y] = B.pos(e);
      let best = null;
      let bd = 40;
      for (const it of items) {
        const d = Math.hypot(it.x - x, it.y - y);
        if (d < bd) { bd = d; best = it; }
      }
      if (!best) return;
      items.splice(items.indexOf(best), 1);
      if (best.coal) { score = Math.max(0, score - 2); buzz([40, 40]); pops.push({ x, y, t: performance.now(), text: '−2', good: false }); }
      else { score++; pops.push({ x, y, t: performance.now(), text: '+1', good: true }); }
      sc.textContent = score;
      report(score);
    });
    runner(s, { start: () => (running = true), finish: () => { running = false; finishWith(score, msg, `You caught ${score} snowflakes!`); } });
    return [h('div', 'mg-col', sc, B.c, msg)];
  };

  // 🎀 Wrap It Up (swipes)
  GAMES.swipe = (s) => {
    const DIRS = [['⬆️', 0, -1], ['➡️', 1, 0], ['⬇️', 0, 1], ['⬅️', -1, 0]];
    const sc = scoreBox();
    const arrow = h('div', { class: 'swipe-arrow' });
    const pad = h('div', { class: 'swipe-pad' }, arrow, h('small', { text: 'Swipe anywhere in this box' }));
    const msg = note('Swipe the way the arrow points. Red means opposite!');
    const report = reporter();
    let score = 0;
    let running = false;
    let cur = null;
    let start = null;
    const next = () => {
      cur = { d: rnd(4), flip: Math.random() < 0.28 };
      arrow.textContent = DIRS[cur.d][0];
      pad.classList.toggle('flip', cur.flip);
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); start = [e.clientX, e.clientY]; });
    pad.addEventListener('pointerup', (e) => {
      if (!running || !start) return;
      const dx = e.clientX - start[0];
      const dy = e.clientY - start[1];
      start = null;
      if (Math.hypot(dx, dy) < 30) return;
      const got = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
      const want = cur.flip ? (cur.d + 2) % 4 : cur.d;
      if (got === want) { score++; pad.classList.add('good'); }
      else { score = Math.max(0, score - 1); pad.classList.add('bad'); buzz([40, 40]); }
      setTimeout(() => pad.classList.remove('good', 'bad'), 160);
      sc.textContent = score;
      report(score);
      next();
    });
    arrow.textContent = '🎁';
    runner(s, { start: () => { running = true; next(); }, finish: () => { running = false; finishWith(score, msg, `${score} perfect swipes!`); } });
    return [h('div', 'mg-col', sc, pad, msg)];
  };

  // ⛄ Snowball Fight (flick)
  GAMES.snowball = (s) => {
    const B = board(300, 460);
    const sc = scoreBox();
    const msg = note('Flick up to throw!');
    const report = reporter();
    let hits = 0;
    let running = false;
    let balls = [];
    let start = null;
    let t0 = 0;
    let flinch = 0;
    let lastThrow = 0;
    const manX = (t) => 150 + Math.sin(((t - t0) / 1000) * (1.3 + hits * 0.08)) * 115;
    frames((t, dt) => {
      const { ctx, W, H } = B;
      ctx.fillStyle = '#123f30';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e8f0f5';
      ctx.fillRect(0, H - 40, W, 40);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const mx = running ? manX(t) : 150;
      ctx.font = emojiFont(70);
      ctx.save();
      ctx.translate(mx, 70);
      if (t - flinch < 250) ctx.rotate(0.3);
      ctx.fillText('⛄', 0, 0);
      ctx.restore();
      for (const b of balls) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (!b.done && b.y <= 80) {
          b.done = true;
          if (Math.abs(b.x - mx) < 38) {
            hits++;
            flinch = t;
            sc.textContent = hits;
            report(hits);
            buzz(25);
          }
        }
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      balls = balls.filter((b) => b.y > -20 && b.x > -20 && b.x < W + 20);
      ctx.font = emojiFont(30);
      ctx.fillText('🧤', 150, H - 22);
    });
    B.c.addEventListener('pointerdown', (e) => { e.preventDefault(); start = B.pos(e); });
    B.c.addEventListener('pointerup', (e) => {
      if (!running || !start) return;
      const [x, y] = B.pos(e);
      const dx = x - start[0];
      const dy = y - start[1];
      start = null;
      const now = performance.now();
      if (dy > -20 || now - lastThrow < 220) return;
      lastThrow = now;
      const len = Math.hypot(dx, dy);
      balls.push({ x: 150, y: B.H - 50, vx: (dx / len) * 650, vy: (dy / len) * 650 });
    });
    runner(s, { start: () => { running = true; t0 = performance.now(); }, finish: () => { running = false; finishWith(hits, msg, `${hits} direct hits!`); } });
    return [h('div', 'mg-col', sc, B.c, msg)];
  };

  // 🧝 Elf Says
  GAMES.elfsays = (s) => {
    const COLORS = [['red', 'RED'], ['green', 'GREEN'], ['gold', 'GOLD'], ['blue', 'BLUE']];
    const sc = scoreBox();
    const say = h('div', { class: 'elf-say', text: 'Get ready…' });
    const btns = COLORS.map(([c, label], i) => h('button', { class: `elf-btn bell-${c}`, 'data-i': i, text: label }));
    const report = reporter();
    let score = 0;
    let running = false;
    let cmd = null;
    let timer = null;
    let n = 0;
    onCleanup(() => clearTimeout(timer));
    const resolve = (good) => {
      clearTimeout(timer);
      if (good) score++;
      else { score = Math.max(0, score - 1); buzz([40, 40]); }
      say.classList.add(good ? 'good' : 'bad');
      sc.textContent = score;
      report(score);
      cmd = null;
      timer = setTimeout(next, 450);
    };
    const next = () => {
      if (!running) return;
      say.classList.remove('good', 'bad');
      n++;
      cmd = { c: rnd(4), says: Math.random() < 0.6 };
      say.textContent = `${cmd.says ? 'Elf says: tap ' : 'Tap '}${COLORS[cmd.c][1]}!`;
      timer = setTimeout(() => cmd && resolve(!cmd.says), Math.max(1100, 1900 - n * 40));
    };
    btns.forEach((b) => b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || !cmd) return;
      resolve(cmd.says && +b.dataset.i === cmd.c);
    }));
    runner(s, { start: () => { running = true; next(); }, finish: () => { running = false; clearTimeout(timer); finishWith(score, say, `Done! ${score} points`); } });
    return [h('div', 'mg-col', sc, say, h('div', 'elf-grid', ...btns))];
  };

  // 🎄 Light Up the Tree (whack-a-mole)
  GAMES.whack = (s) => {
    const sc = scoreBox();
    const cells = Array.from({ length: 9 }, (_, i) => h('button', { class: 'hole', 'data-i': i }));
    const msg = note('Tap the stars. Leave Krampus alone!');
    const report = reporter();
    const state = Array(9).fill(null);
    let score = 0;
    let running = false;
    let iv = null;
    let elapsed = 0;
    const timers = [];
    onCleanup(() => { clearInterval(iv); timers.forEach(clearTimeout); });
    const pop = () => {
      const free = state.map((v, i) => (v ? null : i)).filter((v) => v !== null);
      if (!free.length) return;
      const i = pickOne(free);
      const bad = Math.random() < 0.2;
      state[i] = bad ? 'k' : 's';
      cells[i].textContent = bad ? '👹' : '🌟';
      cells[i].classList.add(bad ? 'bad' : 'lit');
      const life = Math.max(550, 1000 - elapsed * 20);
      timers.push(setTimeout(() => { if (state[i]) clear(i); }, life));
    };
    const clear = (i) => {
      state[i] = null;
      cells[i].textContent = '';
      cells[i].classList.remove('lit', 'bad');
    };
    cells.forEach((c, i) => c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || !state[i]) return;
      if (state[i] === 's') score++;
      else { score = Math.max(0, score - 2); buzz([50, 50]); }
      clear(i);
      sc.textContent = score;
      report(score);
    }));
    runner(s, {
      start: () => {
        running = true;
        iv = setInterval(() => { elapsed += 0.42; pop(); if (Math.random() < 0.35) pop(); }, 420);
      },
      finish: () => { running = false; clearInterval(iv); finishWith(score, msg, `You lit ${score} stars!`); },
    });
    return [h('div', 'mg-col', sc, h('div', 'whack-grid', ...cells), msg)];
  };

  // 🌲 Sleigh Ride (dodge)
  GAMES.dodge = (s) => {
    const B = board(300, 450);
    const sc = scoreBox();
    const msg = note('Drag to steer!');
    const report = reporter();
    let x = 150;
    let target = 150;
    let items = [];
    let running = false;
    let crashed = false;
    let elapsed = 0;
    let gifts = 0;
    let spawn = 0;
    let r = null;
    const pts = () => gifts * 3 + Math.floor(elapsed);
    frames((t, dt) => {
      const { ctx, W, H } = B;
      if (running && !crashed) {
        elapsed += dt;
        x += (target - x) * Math.min(1, dt * 12);
        spawn -= dt;
        if (spawn <= 0) {
          spawn = Math.max(0.3, 0.8 - elapsed * 0.02);
          items.push({ x: 20 + Math.random() * (W - 40), y: -25, tree: Math.random() < 0.65, v: 160 + elapsed * 9 });
        }
        for (const it of items) {
          it.y += it.v * dt;
          if (!it.gone && Math.abs(it.y - (H - 55)) < 24 && Math.abs(it.x - x) < 26) {
            it.gone = true;
            if (it.tree) {
              crashed = true;
              buzz([80, 40, 80]);
              msg.textContent = 'Crash!';
              r && r.stop();
              finishWith(pts(), msg, `Crashed! ${pts()} points`);
            } else {
              gifts++;
              buzz(20);
            }
          }
        }
        items = items.filter((it) => it.y < H + 30 && !(it.gone && !it.tree));
        sc.textContent = pts();
        report(pts());
      }
      ctx.fillStyle = '#e8f0f5';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#c9d8e2';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const yy = ((elapsed * 180 + i * 80) % (H + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(40, yy);
        ctx.lineTo(60, yy + 20);
        ctx.moveTo(240, yy + 30);
        ctx.lineTo(260, yy + 50);
        ctx.stroke();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = emojiFont(36);
      for (const it of items) ctx.fillText(it.tree ? '🌲' : '🎁', it.x, it.y);
      ctx.font = emojiFont(40);
      ctx.fillText(crashed ? '💥' : '🛷', x, H - 55);
    });
    const steer = (e) => {
      e.preventDefault();
      target = Math.max(18, Math.min(B.W - 18, B.pos(e)[0]));
    };
    B.c.addEventListener('pointerdown', steer);
    B.c.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') steer(e); });
    r = runner(s, { start: () => (running = true), finish: () => { running = false; if (!crashed) finishWith(pts(), msg, `You made it! ${pts()} points`); } });
    return [h('div', 'mg-col', sc, B.c, msg)];
  };

  // 🍪 Cookie Cutter (trace a shape)
  const SHAPES = {
    star: () => {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 52 : 125;
        pts.push([150 + Math.cos(a) * r, 160 + Math.sin(a) * r]);
      }
      return pts;
    },
    heart: () => {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = (i / 80) * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(t), 3);
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        pts.push([150 + x * 7.5, 150 - y * 7.5]);
      }
      return pts;
    },
    tree: () => [[150, 30], [235, 140], [195, 140], [255, 240], [172, 240], [172, 285], [128, 285], [128, 240], [45, 240], [105, 140], [65, 140], [150, 30]],
  };
  function densify(poly, step = 4) {
    const out = [];
    for (let i = 0; i < poly.length - 1; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
      for (let k = 0; k < n; k++) out.push([x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n]);
    }
    return out;
  }
  GAMES.trace = (s) => {
    const kind = pickOne(Object.keys(SHAPES));
    const target = densify(SHAPES[kind]());
    const B = board(300, 310);
    const msg = note(`Trace the ${kind}!`);
    const strokes = [];
    let cur = null;
    let running = false;
    let finished = false;
    const draw = () => {
      const { ctx, W, H } = B;
      ctx.fillStyle = '#f6e2c0';
      ctx.fillRect(0, 0, W, H);
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = '#a0522d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      target.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#d7263d';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const st of strokes) {
        ctx.beginPath();
        st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
    };
    draw();
    B.c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || finished) return;
      try { B.c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
      cur = [B.pos(e)];
      strokes.push(cur);
    });
    B.c.addEventListener('pointermove', (e) => {
      if (!cur) return;
      cur.push(B.pos(e));
      draw();
    });
    const up = () => (cur = null);
    B.c.addEventListener('pointerup', up);
    B.c.addEventListener('pointercancel', up);
    const score = () => {
      const drawn = strokes.flat();
      if (drawn.length < 5) return 0;
      const near = (p, set) => set.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 16);
      const cover = target.filter((p) => near(p, drawn)).length / target.length;
      const sample = drawn.filter((_, i) => i % 2 === 0);
      const acc = sample.filter((p) => near(p, target)).length / sample.length;
      return Math.round(100 * cover * acc);
    };
    let r = null;
    const done = () => {
      if (finished) return;
      finished = true;
      running = false;
      const sc = score();
      finishWith(sc, msg, `${sc}% perfect cookie!`);
      doneBtn.disabled = true;
      r && r.stop();
    };
    const doneBtn = h('button', { class: 'pbtn green', onclick: done }, 'Done');
    r = runner(s, { start: () => (running = true), finish: done });
    return [h('div', 'mg-col', h('div', { class: 'big-emoji', style: 'margin-top:0', text: '🍪' }), B.c, msg, doneBtn)];
  };

  // 🧮 Elf School (math)
  GAMES.math = (s) => {
    const sc = scoreBox();
    const q = h('div', { class: 'math-q display', text: '…' });
    const opts = h('div', 'math-opts');
    const report = reporter();
    let score = 0;
    let running = false;
    const next = () => {
      const plus = Math.random() < 0.6;
      let a = 1 + rnd(10);
      let b = 1 + rnd(10);
      if (!plus && b > a) [a, b] = [b, a];
      const ans = plus ? a + b : a - b;
      q.textContent = `${a} ${plus ? '+' : '−'} ${b} = ?`;
      const set = new Set([ans]);
      while (set.size < 3) set.add(Math.max(0, ans + (rnd(7) - 3)));
      opts.replaceChildren(...[...set].sort(() => Math.random() - 0.5).map((v) => h('button', { class: 'math-btn', onpointerdown: (e) => {
        e.preventDefault();
        if (!running) return;
        if (v === ans) score++;
        else { score = Math.max(0, score - 1); buzz([40, 40]); q.classList.add('bad'); setTimeout(() => q.classList.remove('bad'), 200); }
        sc.textContent = score;
        report(score);
        next();
      } }, String(v))));
    };
    runner(s, { start: () => { running = true; next(); }, finish: () => { running = false; opts.replaceChildren(); finishWith(score, q, `${score} right!`); } });
    return [h('div', 'mg-col', sc, q, opts)];
  };

  // 🧦 Stocking Match (pairs)
  GAMES.pairs = (s) => {
    const FACES = ['🎅', '🦌', '⛄', '🎁', '🍪', '🔔'];
    const deck = [...FACES, ...FACES].sort(() => Math.random() - 0.5);
    const sc = scoreBox();
    const msg = note('Find all 6 pairs!');
    const report = reporter();
    const open = [];
    const matched = new Set();
    let running = false;
    let busy = false;
    let goAt = 0;
    let r = null;
    const cards = deck.map((f, i) => {
      const b = h('button', { class: 'card-flip', text: '🧦' });
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!running || busy || matched.has(i) || open.includes(i)) return;
        b.textContent = f;
        b.classList.add('up');
        open.push(i);
        if (open.length === 2) {
          const [a, c] = open;
          if (deck[a] === deck[c]) {
            matched.add(a);
            matched.add(c);
            open.length = 0;
            buzz(25);
            const pairs = matched.size / 2;
            sc.textContent = pairs;
            report(pairs);
            if (pairs === 6) {
              const left = Math.max(0, (s.playMs || 35000) - (Date.now() - goAt));
              const score = 6 + Math.ceil(left / 3000);
              running = false;
              r && r.stop();
              finishWith(score, msg, `All pairs! ${score} points`);
            }
          } else {
            busy = true;
            setTimeout(() => {
              open.forEach((k) => { cards[k].textContent = '🧦'; cards[k].classList.remove('up'); });
              open.length = 0;
              busy = false;
            }, 650);
          }
        }
      });
      return b;
    });
    r = runner(s, {
      start: () => { running = true; goAt = Date.now(); },
      finish: () => { if (!running) return; running = false; finishWith(matched.size / 2, msg, `${matched.size / 2} pairs found`); },
    });
    return [h('div', 'mg-col', sc, h('div', 'pairs-grid', ...cards), msg)];
  };

  // 🔍 Odd Elf Out
  GAMES.odd = (s) => {
    const PAIRS = [['🎄', '🌲'], ['⛄', '☃️'], ['🎅', '🤶'], ['🍪', '🥠'], ['🔔', '🛎️'], ['⭐', '🌟'], ['🦌', '🐐'], ['🎁', '📦'], ['🍬', '🍭'], ['❄️', '💧'], ['🧦', '🧤']];
    const sc = scoreBox();
    const grid = h('div', 'odd-grid');
    const msg = note('Tap the one that’s different!');
    const report = reporter();
    let found = 0;
    let running = false;
    let frozen = false;
    const next = () => {
      const n = Math.min(6, 3 + Math.floor(found / 3));
      const [a, b] = pickOne(PAIRS).slice().sort(() => Math.random() - 0.5);
      const odd = rnd(n * n);
      grid.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
      grid.style.fontSize = `${Math.round(150 / n)}px`;
      grid.replaceChildren(...Array.from({ length: n * n }, (_, i) => h('button', { class: 'odd-cell', text: i === odd ? b : a, onpointerdown: (e) => {
        e.preventDefault();
        if (!running || frozen) return;
        if (i === odd) {
          found++;
          sc.textContent = found;
          report(found);
          buzz(20);
          next();
        } else {
          frozen = true;
          buzz([60, 40]);
          grid.classList.add('bad');
          setTimeout(() => { frozen = false; grid.classList.remove('bad'); }, 800);
        }
      } })));
    };
    runner(s, { start: () => { running = true; next(); }, finish: () => { running = false; finishWith(found, msg, `You found ${found}!`); } });
    return [h('div', 'mg-col', sc, grid, msg)];
  };

  // 🦌 Reindeer Roll Call (count on the TV)
  GAMES.count = (s) => {
    let n = 0;
    let locked = false;
    const val = h('div', { class: 'tap-count display', text: '0' });
    const msg = note('Watch the TV! Count only the reindeer 🦌.');
    const step = (d) => h('button', { class: 'step-btn', onpointerdown: (e) => {
      e.preventDefault();
      if (locked) return;
      n = Math.max(0, Math.min(40, n + d));
      val.textContent = n;
    } }, d > 0 ? `+${d}` : `−${-d}`);
    const lock = h('button', { class: 'pbtn green', onclick: () => {
      if (locked) return;
      locked = true;
      emit('p:mg', { answer: n });
      lock.disabled = true;
      lock.textContent = `Locked in: ${n}`;
      msg.textContent = 'Locked in! Let’s see who was closest.';
    } }, 'Lock in my answer');
    const mine = s.myLive && s.myLive.guess;
    if (mine != null) { locked = true; n = mine; val.textContent = n; lock.disabled = true; lock.textContent = `Locked in: ${n}`; }
    runner(s, { start: () => {}, finish: () => { if (!locked) { locked = true; emit('p:mg', { answer: n }); } } });
    return [h('div', 'mg-col', h('div', { class: 'big-emoji', style: 'margin-top:0', text: '🦌' }), msg, val, h('div', 'step-row', step(-1), step(1), step(5)), lock)];
  };

  // 🎁 Present Shuffle (shell game on the TV)
  GAMES.shell = (s) => {
    const rounds = s.rounds || [];
    const picks = Object.assign({}, (s.myLive && s.myLive.picks) || {});
    const msg = note('Watch the presents on the TV…');
    const label = ['Left', 'Middle', 'Right'];
    const btns = label.map((l, i) => h('button', { class: 'shell-btn', disabled: true, onpointerdown: (e) => {
      e.preventDefault();
      const r = current();
      if (r < 0 || picks[r] !== undefined) return;
      picks[r] = i;
      emit('p:mg', { round: r, pick: i });
      buzz(30);
      paint();
    } }, h('span', { class: 'shell-gift', text: '🎁' }), l));
    const go = startAt(s);
    const current = () => {
      const t = Date.now() - go;
      return rounds.findIndex((r) => t >= r.tPick && t < r.tEnd);
    };
    const paint = () => {
      const r = current();
      const t = Date.now() - go;
      btns.forEach((b, i) => {
        b.disabled = r < 0 || picks[r] !== undefined;
        b.classList.toggle('chosen', r >= 0 && picks[r] === i);
      });
      if (r >= 0) msg.textContent = picks[r] !== undefined ? `Round ${r + 1}: locked in ${label[picks[r]]}` : `Round ${r + 1}: where’s the star? Pick!`;
      else {
        const nextR = rounds.findIndex((x) => t < x.tPick);
        msg.textContent = nextR >= 0 ? `Round ${nextR + 1}: watch the TV…` : 'All done! Look at the TV.';
      }
    };
    frames(paint);
    runner(s, { start: () => {}, finish: () => {} });
    return [h('div', 'mg-col', h('div', { class: 'big-emoji', style: 'margin-top:0', text: '⭐' }), msg, h('div', 'shell-row', ...btns))];
  };

  // 🔢 Lonely Snowflake (lowest unique number)
  GAMES.unique = (s) => {
    const msg = note('Pick the lowest number that nobody else picks.');
    let locked = s.myLive && s.myLive.pick;
    const grid = h('div', 'num-grid', ...Array.from({ length: 10 }, (_, i) => h('button', { class: `num-btn ${locked === i + 1 ? 'chosen' : ''}`, disabled: !!locked, onclick: () => {
      if (locked) return;
      locked = i + 1;
      emit('p:mg', { pick: locked });
      buzz(30);
      grid.querySelectorAll('button').forEach((b, k) => { b.disabled = true; b.classList.toggle('chosen', k === i); });
      msg.textContent = `You picked ${locked}. Fingers crossed!`;
    } }, String(i + 1))));
    if (locked) msg.textContent = `You picked ${locked}. Fingers crossed!`;
    runner(s, { start: () => {}, finish: () => {} });
    return [h('div', 'mg-col', h('div', { class: 'big-emoji', style: 'margin-top:0', text: '❄️' }), msg, grid)];
  };

  // 🫠 Snowman Meltdown (hold your nerve)
  GAMES.melt = (s) => {
    const me = s.myLive || {};
    let holding = !!me.holding;
    let done = me.releasedAt != null;
    let started = Date.now() >= startAt(s);
    const msg = note(done ? `You let go at ${(me.releasedAt / 1000).toFixed(1)}s` : 'Press and HOLD the button…');
    const btn = h('button', { class: `melt-btn ${holding ? 'holding' : ''}`, disabled: done }, done ? 'Safe!' : 'HOLD');
    const go = startAt(s);
    const release = () => {
      if (!holding || done) return;
      holding = false;
      done = true;
      emit('p:mg', { release: true });
      const t = Math.max(0, (Date.now() - go) / 1000);
      btn.classList.remove('holding');
      btn.disabled = true;
      btn.textContent = 'Safe!';
      msg.textContent = `You let go at ${t.toFixed(1)}s. Now pray he holds on longer than everyone else…`;
      buzz(40);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (holding || done) return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
      holding = true;
      btn.classList.add('holding');
      btn.textContent = 'Holding…';
      emit('p:mg', { hold: true });
      msg.textContent = started ? 'Let go before he melts!' : 'Keep holding… wait for Go!';
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, release));
    const vis = () => document.hidden && release();
    document.addEventListener('visibilitychange', vis);
    onCleanup(() => document.removeEventListener('visibilitychange', vis));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    runner(s, { start: () => { started = true; if (holding) msg.textContent = 'Let go before he melts!'; }, finish: () => {} });
    return [h('div', 'mg-col', h('div', { class: 'big-emoji', style: 'margin-top:0', text: '⛄' }), msg, btn)];
  };
})();
