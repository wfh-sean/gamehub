/* North Pole Party on the phone: rolling, choices, and the six minigames. */
(function () {
  const K = window.PlayKit;
  const { RENDER, h, av, show, emit, buzz, watch, onCleanup } = K;

  const gainBadge = (n, label = '🍪') => (n ? h('div', 'result', h('div', { class: `gain ${n < 0 ? 'neg' : ''}`, text: `${n > 0 ? '+' : '−'}${Math.abs(n)} ${label}` })) : null);
  const itemsLine = (s) => (s.board && s.board.items.length ? h('p', { class: 'msg white small', text: `Your items: ${s.board.items.map((i) => `${i.emoji} ${i.name}`).join(', ')}` }) : null);

  function watchBoard(s, title, sub) {
    show(`bw:${s.phaseId}:${title}`, () => [...watch(title, sub), gainBadge(s.gained), itemsLine(s)]);
  }

  RENDER['board-intro'] = (s) => watchBoard(s, 'North Pole Party', 'The rules are on the TV. You roll the dice from your phone when it’s your turn.');
  RENDER['board-round'] = (s) => watchBoard(s, `Turn ${s.turn} of ${s.turns}`);
  RENDER['board-roll'] = (s) => watchBoard(s, s.myTurn ? 'Rolling…' : `${s.active ? s.active.name : 'Someone'} is rolling`);
  RENDER['board-move'] = (s) => watchBoard(s, s.myTurn ? 'Here you go!' : 'Look at the TV');
  ['board-land', 'board-item', 'board-star-result', 'board-bonus'].forEach((ph) => (RENDER[ph] = (s) => watchBoard(s, 'Look at the TV')));

  // Your turn: roll, or use an item first
  RENDER['board-turn'] = (s) => {
    if (!s.myTurn || !s.canAnswer) return watchBoard(s, `${s.active ? s.active.name : 'Someone'}’s turn`, 'Watch the TV. Your turn is coming.');
    if (s.answered) return watchBoard(s, 'Rolling…');
    show(`bt:${s.phaseId}`, () => {
      let useDouble = false;
      const items = s.board.items;
      const area = h('div');
      const roll = h('button', { class: 'roll-btn', onclick: async (e) => {
        e.currentTarget.disabled = true;
        buzz(60);
        await emit('p:board', { action: 'roll', double: useDouble });
      } }, h('span', { class: 'roll-die', text: '🎲' }), h('span', { text: 'Roll the dice!' }));
      const picker = (item, verb) => {
        area.replaceChildren(
          h('div', 'card', h('span', { class: 'label', text: verb }),
            h('div', 'options', ...s.others.map((o) => h('button', { class: 'option', onclick: async () => {
              buzz(40);
              const r = await emit('p:board', { action: 'item', item: item.key, target: o.id });
              if (!r.ok) K.alertBox(r.error || 'That didn’t work.');
            } }, av(o), `${o.name} (${o.cookies} 🍪)`))),
            h('button', { class: 'pbtn ghost', onclick: () => area.replaceChildren(itemButtons()) }, 'Never mind')));
      };
      const itemButtons = () => h('div', null, ...items.map((it) => {
        if (it.key === 'double') {
          const b = h('button', { class: 'pbtn ghost item-btn', 'aria-pressed': String(useDouble), onclick: () => {
            useDouble = !useDouble;
            b.setAttribute('aria-pressed', String(useDouble));
            b.textContent = useDouble ? '🎲🎲 Double dice: ON' : '🎲 Use Double Dice';
          } }, '🎲 Use Double Dice');
          return b;
        }
        return h('button', { class: 'pbtn ghost item-btn', onclick: () => picker(it, it.key === 'coal' ? 'Throw coal at who? They lose 5 cookies.' : 'Swap places with who?') },
          it.key === 'coal' ? '🪨 Throw coal at someone' : '🔮 Swap places with someone');
      }));
      if (items.length) area.append(itemButtons());
      return [
        h('h1', { class: 'title center', text: 'Your turn!' }),
        s.rule ? h('div', 'rule-note', h('span', { class: 'rule-icon', text: s.rule.icon }), h('span', null, h('b', { text: s.rule.title }), ` ${s.rule.text}`)) : null,
        h('p', { class: 'msg white', text: `You have ${s.board.cookies} 🍪 and ${s.board.stars} ⭐. A star costs ${s.starCost} 🍪.` }),
        roll,
        items.length ? h('p', { class: 'msg white small', text: 'Use an item before you roll:' }) : null,
        area,
      ];
    });
  };

  RENDER['board-fork'] = (s) => {
    if (!s.myTurn || !s.canAnswer || s.answered) return watchBoard(s, s.myTurn ? 'Off you go!' : `${s.active ? s.active.name : 'Someone'} is picking a path`);
    show(`bf:${s.phaseId}`, () => [
      h('h1', { class: 'title center', text: 'Which way?' }),
      h('p', { class: 'msg white', text: `${s.board ? '' : ''}You still have spaces to move.` }),
      h('div', 'options', ...s.options.map((o) => h('button', { class: 'option big-opt', onclick: () => { buzz(40); emit('p:board', { choice: o.id }); } },
        h('span', { class: 'opt-arrow', text: o.arrow || '➡️' }), h('span', null, h('b', { text: o.label || 'This way' }), h('small', { text: o.hint || '' }))))),
    ]);
  };

  RENDER['board-star'] = (s) => {
    if (!s.myTurn || !s.canAnswer || s.answered) return watchBoard(s, 'Look at the TV');
    show(`bs:${s.phaseId}`, () => [
      h('div', { class: 'big-emoji', text: '⭐' }),
      h('h1', { class: 'title center', text: 'The Christmas Star!' }),
      h('p', { class: 'msg white', text: `Buy it for ${s.cost} cookies? You have ${s.board.cookies}.` }),
      h('button', { class: 'pbtn', onclick: () => { buzz(60); emit('p:board', { buy: true }); } }, `Buy the star (−${s.cost} 🍪)`),
      h('button', { class: 'pbtn ghost', style: 'color:#fff;box-shadow:inset 0 0 0 3px #fff', onclick: () => emit('p:board', { buy: false }) }, 'No thanks'),
    ]);
  };

  function optionsScreen(s, label) {
    show(`bo:${s.phaseId}:${s.choice}`, () => [
      h('div', 'card', s.icon ? h('div', { style: 'font-size:44px', text: s.icon }) : null, h('span', { class: 'label', text: label }),
        h('div', 'prompt', ...K.withBlank(s.text || s.title || ''))),
      h('div', 'options', ...s.options.map((o) => h('button', {
        class: 'option', 'aria-pressed': String(s.choice === o.id),
        onclick: () => { buzz(30); emit('p:board', { choice: o.id }); },
      }, o.player ? av(o.player) : null, o.label))),
      s.choice ? h('p', { class: 'msg white', text: 'Locked in.' }) : null,
    ]);
  }

  RENDER['board-vote'] = (s) => {
    if (!s.canAnswer) {
      const mine = s.subject && s.subject.id === s.me.id;
      return watchBoard(s, mine ? 'Everyone is judging you' : 'Look at the TV', mine ? 'They’re voting on whether you were naughty or nice. Act innocent. 😇' : null);
    }
    optionsScreen(s, s.kind === 'nn' ? 'Vote' : 'Vote for one person');
  };
  RENDER['board-pick'] = (s) => (s.myTurn && s.canAnswer ? optionsScreen(s, s.title) : watchBoard(s, `${s.active ? s.active.name : 'Someone'} is choosing`, 'Watch the TV.'));
  RENDER['board-quiz'] = (s) => (s.myTurn && s.canAnswer ? optionsScreen(s, 'Pop quiz! Pick the right answer.') : watchBoard(s, `Pop quiz for ${s.active ? s.active.name : 'someone'}`, 'Watch the TV.'));

  // ───────────── minigames ─────────────
  RENDER['mg-intro'] = (s) => show(`mi:${s.phaseId}`, () => {
    let badge = null;
    if (s.format === 'solo') badge = h('div', { class: `team-badge team-${s.team}`, text: s.isSolo ? 'It’s you against everybody!' : `Team up against ${s.solo ? s.solo.name : 'them'}!` });
    else if (s.team) badge = h('div', { class: `team-badge team-${s.team}`, text: s.team === 'red' ? 'You’re on the Red team' : 'You’re on the Green team' });
    return [
      h('div', `card center mg-intro ${s.team ? `team-${s.team}` : ''}`,
        h('div', { style: 'font-size:64px;line-height:1.1', text: s.icon }),
        h('h1', { class: 'title ink', text: s.title }),
        badge,
        s.twist ? h('div', 'twist-note', h('b', { text: `${s.twist.icon} ${s.twist.title}` }), h('span', { text: s.twist.text })) : null,
        h('p', { class: 'prompt', style: 'font-size:20px;margin-top:10px', text: s.how }),
        s.prizeText ? h('p', { class: 'msg small', text: s.prizeText }) : null),
      h('p', { class: 'msg white', text: 'Get ready! The countdown is on the TV.' }),
    ];
  });

  RENDER['mg-results'] = (s) => show(`mr:${s.phaseId}`, () => {
    const r = s.row;
    let title = 'Look at the TV';
    if (s.spilled) title = 'You spilled it!';
    else if (s.star) title = 'You won a star!';
    else if (r && r.team && s.format === 'solo' && r.team === 'red') title = s.won ? 'You beat everyone!' : 'They beat you!';
    else if (r && r.team && (s.format === 'solo' || s.format === 'teams')) title = s.won ? 'Your team won!' : 'Your team lost';
    else if (s.won) title = 'You won!';
    else if (r && r.place) title = `${K.ordinal(r.place)} place`;
    return [
      h('div', { class: 'big-emoji', text: s.spilled ? '☕💥' : s.star ? '⭐' : s.won ? '🏆' : '🎄' }),
      h('h1', { class: 'title center', text: title }),
      gainBadge(s.gained),
    ];
  });

  let currentUpdate = null;
  RENDER['mg-play'] = (s) => {
    if (!s.canAnswer) return watchBoard(s, 'Look at the TV', 'You can play the next minigame.');
    if (s.done && !K.screenKey.startsWith(`mg:${s.phaseId}`)) return show(`mg:${s.phaseId}:done`, () => doneScreen('You’re done!'));
    const key = s.game === 'cocoa' ? `mg:${s.phaseId}:cocoa:${s.cocoa && s.cocoa.holder}` : `mg:${s.phaseId}`;
    const fresh = show(key, () => {
      currentUpdate = null;
      const g = GAMES[s.game];
      return g ? g(s) : watch('Play on the TV');
    });
    if (!fresh && currentUpdate) currentUpdate(s);
  };

  const startAt = (s) => (s.deadline - s.duration) + (s.countdown || 0) - K.skew;
  const doneScreen = (title, sub) => [h('div', { class: 'big-emoji', text: '✅' }), h('h1', { class: 'title center', text: title }), h('p', { class: 'msg white', text: sub || 'Waiting for everyone else. Look at the TV!' })];

  // Runs a minigame: countdown, then start(), then finish() when time is up
  function runner(s, { start, finish }) {
    const timers = [];
    let raf = null;
    const cover = h('div', { class: 'mg-cover display' });
    document.body.append(cover);
    const go = startAt(s);
    const end = go + (s.playMs || 10000);
    let started = false;
    let ended = false;
    const loop = () => {
      const now = Date.now();
      if (!started) {
        const left = go - now;
        if (left > 0) cover.textContent = String(Math.ceil(left / 1000));
        else {
          started = true;
          cover.textContent = 'Go!';
          cover.classList.add('go');
          setTimeout(() => cover.remove(), 450);
          buzz(120);
          start();
        }
      } else if (!ended && now >= end) {
        ended = true;
        finish();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    onCleanup(() => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      cover.remove();
    });
    return {
      later: (fn, ms) => timers.push(setTimeout(fn, ms)),
      stop: () => { ended = true; },
      get ended() { return ended; },
    };
  }

  const GAMES = {};
  // Shared with minigames-play.js (the other 14 minigames)
  window.MG = {
    GAMES, runner, startAt, doneScreen, h, av, emit, buzz, onCleanup,
    setUpdate: (fn) => (currentUpdate = fn),
  };

  // Sleigh Dash and Tug-of-War: tap as fast as you can
  function tapGame(s) {
    let taps = 0;
    let sent = 0;
    let running = false;
    let last = 0;
    const count = h('div', { class: 'tap-count display', text: '0' });
    const btn = h('button', { class: `tap-btn ${s.team ? `team-${s.team}` : ''}`, 'aria-label': 'Tap' }, s.game === 'tug' ? 'PULL!' : 'TAP!');
    const rope = s.game === 'tug' ? h('div', 'mini-rope', h('div', 'mini-mid'), h('div', { class: 'mini-cane', text: '🍬' })) : null;
    const wrap = h('div', 'tap-wrap', h('p', { class: 'msg white', text: s.game === 'tug' ? (s.team === 'red' ? 'Red team: pull left!' : 'Green team: pull right!') : 'Tap as fast as you can!' }), rope, count, btn);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running) return;
      const now = performance.now();
      if (now - last < 45) return;
      last = now;
      taps++;
      count.textContent = taps;
      btn.classList.remove('pulse');
      void btn.offsetWidth;
      btn.classList.add('pulse');
    });
    const iv = setInterval(() => {
      if (running && taps !== sent) {
        sent = taps;
        emit('p:mg', { progress: taps });
      }
    }, 150);
    onCleanup(() => clearInterval(iv));
    currentUpdate = (st) => {
      if (rope && st.rope) {
        const diff = st.rope.red - st.rope.green;
        const off = Math.max(-45, Math.min(45, diff * 1.6));
        rope.querySelector('.mini-cane').style.left = `calc(50% - ${off}%)`;
      }
    };
    runner(s, {
      start: () => (running = true),
      finish: () => {
        running = false;
        emit('p:mg', { progress: taps, done: true, score: taps });
        btn.disabled = true;
        btn.textContent = `${taps} taps!`;
      },
    });
    return [wrap];
  }
  GAMES.dash = tapGame;
  GAMES.tug = tapGame;

  // Rudolph's Reflexes: tap when the nose turns red
  GAMES.reflex = (s) => {
    const results = [];
    let state = 'idle';
    let t0 = 0;
    let wait = null;
    const nose = h('button', { class: 'nose', 'aria-label': "Rudolph's nose" });
    const msg = h('p', { class: 'msg white reflex-msg', text: 'Get ready…' });
    const tries = h('div', 'tries');
    const drawTries = () => tries.replaceChildren(...[0, 1, 2].map((i) => h('span', { class: `try ${results[i] === -1 ? 'bad' : results[i] ? 'ok' : ''}`, text: results[i] === -1 ? 'Too soon' : results[i] ? `${results[i]} ms` : `Try ${i + 1}` })));
    drawTries();
    let r = null;
    const finish = () => {
      if (state === 'done') return;
      state = 'done';
      clearTimeout(wait);
      while (results.length < 3) results.push(1500);
      const score = Math.round(results.reduce((a, v) => a + (v === -1 ? 1000 : v), 0) / 3);
      emit('p:mg', { done: true, score, detail: results });
      nose.className = 'nose';
      msg.textContent = `Average: ${score} ms`;
      r && r.stop();
    };
    const nextRound = () => {
      if (results.length >= 3) return finish();
      state = 'waiting';
      nose.className = 'nose';
      msg.textContent = 'Wait for it…';
      wait = setTimeout(() => {
        if (state !== 'waiting') return;
        state = 'red';
        nose.className = 'nose on';
        msg.textContent = 'TAP!';
        t0 = performance.now();
        buzz(30);
        wait = setTimeout(() => { if (state === 'red') record(2000); }, 2000);
      }, 1300 + Math.random() * 2700);
    };
    const record = (v) => {
      clearTimeout(wait);
      results.push(v);
      drawTries();
      emit('p:mg', { detail: results });
      state = 'pause';
      setTimeout(nextRound, 1100);
    };
    nose.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (state === 'waiting') {
        clearTimeout(wait);
        msg.textContent = 'Too soon! +1 second penalty';
        nose.className = 'nose bad';
        buzz([40, 40, 40]);
        record(-1);
      } else if (state === 'red') {
        const v = Math.round(performance.now() - t0);
        msg.textContent = `${v} ms!`;
        record(v);
      }
    });
    onCleanup(() => clearTimeout(wait));
    r = runner(s, { start: nextRound, finish });
    return [h('div', 'reflex', msg, nose, tries)];
  };

  // Present Stack
  GAMES.stack = (s) => {
    const canvas = h('canvas', { class: 'stack-canvas', width: 600, height: 800 });
    const scoreEl = h('div', { class: 'tap-count display', text: '0' });
    const note = h('p', { class: 'msg white', text: 'Tap anywhere to drop the present' });
    const W = 300;
    const BH = 26;
    const blocks = [{ x: 75, w: 150 }];
    let cur = null;
    let running = false;
    let raf = null;
    let t0 = 0;
    let camera = 0;
    let flash = null;
    const hue = (i) => (i * 47) % 360;
    const spawn = () => {
      const top = blocks[blocks.length - 1];
      cur = { w: top.w, speed: 1.6 + blocks.length * 0.12, phase: Math.random() * Math.PI * 2 };
    };
    const curX = (t) => (W - cur.w) * (0.5 + 0.5 * Math.sin(cur.phase + (t / 1000) * cur.speed));
    const draw = (t) => {
      const ctx = canvas.getContext('2d');
      const k = canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = '#123f30';
      ctx.fillRect(0, 0, W, 400);
      const target = Math.max(0, blocks.length * BH - 220);
      camera += (target - camera) * 0.15;
      const yOf = (i) => 400 - 20 - (i + 1) * BH + camera;
      blocks.forEach((b, i) => present(ctx, b.x, yOf(i), b.w, BH - 2, hue(i)));
      if (cur && running) present(ctx, curX(t), yOf(blocks.length) - 30, cur.w, BH - 2, hue(blocks.length));
      if (flash && t - flash.t < 700) {
        ctx.fillStyle = '#f3b61f';
        ctx.font = 'bold 30px Shrikhand, Georgia';
        ctx.textAlign = 'center';
        ctx.fillText(flash.text, W / 2, 60);
      }
    };
    const present = (ctx, x, y, w, hgt, hh) => {
      ctx.fillStyle = `hsl(${hh} 70% 50%)`;
      ctx.fillRect(x, y, w, hgt);
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect(x + w / 2 - 3, y, 6, hgt);
      ctx.fillRect(x, y + hgt / 2 - 3, w, 6);
    };
    const loop = (t) => {
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    onCleanup(() => cancelAnimationFrame(raf));
    let r = null;
    const finish = () => {
      if (!running && cur === null) return;
      running = false;
      cur = null;
      emit('p:mg', { progress: blocks.length - 1, done: true, score: blocks.length - 1 });
      note.textContent = `You stacked ${blocks.length - 1} presents!`;
      r && r.stop();
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || !cur) return;
      const t = performance.now();
      const x = curX(t);
      const top = blocks[blocks.length - 1];
      let left = Math.max(top.x, x);
      let right = Math.min(top.x + top.w, x + cur.w);
      if (Math.abs(x - top.x) < 4) { left = top.x; right = top.x + top.w; flash = { t, text: 'Perfect!' }; buzz(30); }
      if (right - left < 3) {
        flash = { t, text: 'Missed!' };
        buzz([60, 60, 60]);
        return finish();
      }
      blocks.push({ x: left, w: right - left });
      scoreEl.textContent = blocks.length - 1;
      emit('p:mg', { progress: blocks.length - 1 });
      spawn();
    });
    r = runner(s, { start: () => { running = true; t0 = performance.now(); spawn(); }, finish });
    return [h('div', 'stack', scoreEl, canvas, note)];
  };

  // Jingle Bell Memory
  GAMES.memory = (s) => {
    const COLORS = ['red', 'green', 'gold', 'blue'];
    const bells = COLORS.map((c, i) => h('button', { class: `bell bell-${c}`, 'data-i': i, 'aria-label': `${c} bell`, text: '🔔' }));
    const msg = h('p', { class: 'msg white', text: 'Watch the bells…' });
    const lvl = h('div', { class: 'tap-count display', text: '0' });
    const seq = [];
    let idx = 0;
    let accepting = false;
    let level = 0;
    let over = false;
    const timers = [];
    onCleanup(() => timers.forEach(clearTimeout));
    const flash = (i, ms = 420) => {
      bells[i].classList.add('lit');
      timers.push(setTimeout(() => bells[i].classList.remove('lit'), ms));
    };
    const play = () => {
      accepting = false;
      msg.textContent = 'Watch…';
      seq.push(Math.floor(Math.random() * 4));
      if (seq.length < 3) return play();
      seq.forEach((b, k) => timers.push(setTimeout(() => flash(b), 500 + k * 620)));
      timers.push(setTimeout(() => {
        if (over) return;
        accepting = true;
        idx = 0;
        msg.textContent = 'Your turn! Repeat the pattern.';
      }, 500 + seq.length * 620));
    };
    let r = null;
    const finish = () => {
      if (over) return;
      over = true;
      accepting = false;
      emit('p:mg', { progress: level, done: true, score: level });
      msg.textContent = `You remembered ${level} bells!`;
      r && r.stop();
    };
    bells.forEach((b) => b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!accepting) return;
      const i = +b.dataset.i;
      flash(i, 200);
      if (i !== seq[idx]) {
        buzz([60, 60, 60]);
        msg.textContent = 'Wrong bell!';
        return finish();
      }
      idx++;
      if (idx === seq.length) {
        level = seq.length;
        lvl.textContent = level;
        emit('p:mg', { progress: level });
        buzz(30);
        msg.textContent = 'Nice!';
        accepting = false;
        timers.push(setTimeout(play, 700));
      }
    }));
    r = runner(s, { start: play, finish });
    return [h('div', 'memory', lvl, msg, h('div', 'bells', ...bells))];
  };

  // Hot Cocoa Hot Potato
  GAMES.cocoa = (s) => {
    const c = s.cocoa || {};
    if (!c.mine) {
      return [h('div', 'cocoa-wait',
        h('div', { class: 'big-emoji', text: '☕' }),
        h('h1', { class: 'title center', text: `${c.holderName || 'Someone'} has the cocoa` }),
        h('p', { class: 'msg white', text: 'Stay away from it! If it comes to you, tap the marshmallows and pass it on fast.' }))];
    }
    buzz([120, 50, 120]);
    const area = h('div', 'mallow-area');
    const msg = h('p', { class: 'msg white', text: 'Tap the 3 marshmallows!' });
    let tapped = 0;
    const place = () => {
      const m = h('button', { class: 'mallow', 'aria-label': 'Marshmallow', style: `left:${8 + Math.random() * 70}%;top:${8 + Math.random() * 70}%` });
      m.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!started) return;
        m.remove();
        tapped++;
        buzz(20);
        if (tapped < 3) place();
        else passList();
      });
      area.replaceChildren(m);
    };
    const passList = () => {
      msg.textContent = 'Pass it to…';
      area.replaceChildren(h('div', 'options', ...c.others.map((o) => h('button', { class: 'option', onclick: () => { buzz(40); emit('p:mg', { pass: o.id }); } }, av(o), o.name))));
      area.classList.add('list');
    };
    let started = Date.now() >= startAt(s);
    if (started) place();
    else {
      area.replaceChildren(h('p', { class: 'msg white', text: 'Wait for “Go!”…' }));
      runner(s, { start: () => { started = true; place(); }, finish: () => {} });
    }
    return [h('div', 'cocoa-hot', h('div', { class: 'big-emoji', text: '☕🔥' }), h('h1', { class: 'title center', text: 'You have the cocoa!' }), msg, area)];
  };
})();
