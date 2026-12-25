/* Phone controller: join, answer, vote, draw. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const socket = io({ transports: ['websocket', 'polling'] });
  const AVATARS = ['🎅', '🤶', '🦌', '⛄', '🧝', '🐧', '🍪', '🎁', '🎄', '⭐', '🔔', '🧦', '🐻‍❄️', '🍭', '❄️', '🕯️'];

  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  const params = new URLSearchParams(location.search);
  let code = (params.get('r') || '').toUpperCase().slice(0, 4);
  const hubName = (params.get('n') || 'Player').slice(0, 14);
  const words = load('nl:family', null);
  let me = load(`nl:player:${code}`, null); // { token, name, avatar }
  let S = null;
  let joined = false;
  let skew = 0;
  let screenKey = '';
  let autoSend = null; // called just before time runs out
  let autoSent = '';

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (typeof props === 'string') el.className = props;
    else if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const av = (p) => h('span', { class: 'avatar', style: `--c:${p.color}`, 'aria-hidden': 'true', text: p.avatar });
  const withBlank = (text) => String(text || '').split(/_{2,}/).flatMap((t, i, a) => (i < a.length - 1 ? [t, h('span', { class: 'blank', 'aria-label': 'blank' })] : [t]));
  const emit = (ev, payload) => new Promise((resolve) => socket.emit(ev, payload || {}, (res) => resolve(res || {})));
  const buzz = (ms = 60) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* not supported */ } };

  let cleanups = [];
  const onCleanup = (fn) => cleanups.push(fn);
  function show(key, build) {
    if (key === screenKey) return false;
    screenKey = key;
    autoSend = null;
    cleanups.splice(0).forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });
    app.replaceChildren(...[].concat(build()).filter(Boolean));
    window.scrollTo(0, 0);
    return true;
  }

  // ───────────── joining ─────────────
  // The shelf already knows who this is, so there is no join form.
  async function autoJoin(again) {
    const avatar = (me && me.avatar) || AVATARS[Math.floor(Math.random() * AVATARS.length)];
    let res, name = hubName;
    for (let i = 2; i < 6; i++) {
      res = await emit('p:join', { code, name, avatar, words });
      if (res.ok || !/already playing/.test(res.error || '')) break;
      name = `${hubName.slice(0, 12)} ${i}`;
    }
    if (!res.ok) return gone(res.error || 'Could not join.');
    me = { token: res.token, name, avatar };
    save(`nl:player:${code}`, me);
    joined = true;
    if (S) applyState(S, null);
  }
  function gone(msg) {
    screenKey = 'gone';
    $('#bar').hidden = $('#ptimer').hidden = true;
    app.replaceChildren(h('div', 'card center', h('p', { class: 'prompt', text: msg }), h('button', { class: 'pbtn', onclick: () => autoJoin() }, 'Join again')));
  }

  async function rejoin() {
    if (!code || !me || !me.token) return false;
    const res = await emit('p:join', { code, name: me.name, avatar: me.avatar, token: me.token, words });
    if (res.ok) {
      joined = true;
      me.token = res.token;
      save(`nl:player:${code}`, me);
      screenKey = '';
      if (S) applyState(S, null);
      return true;
    }
    return false;
  }

  socket.on('connect', async () => {
    $('#offline').hidden = true;
    if (!(me && me.token && await rejoin())) await autoJoin();
  });
  socket.on('disconnect', () => { if (joined) $('#offline').hidden = false; });
  socket.on('p:kicked', ({ reason }) => {
    joined = false;
    if (me) { me.token = null; save(`nl:player:${code}`, me); }
    gone(reason);
  });

  // ───────────── game state ─────────────
  socket.on('p:state', (s) => {
    const prev = S;
    S = s;
    skew = s.now - Date.now();
    if (!joined) return;
    applyState(s, prev);
  });

  function applyState(s, prev) {
    $('#bar').hidden = false;
    const m = s.me;
    const a = $('#meAvatar');
    a.textContent = m.avatar;
    a.style.setProperty('--c', m.color);
    $('#meName').textContent = m.name;
    $('#meScore').textContent = s.board ? `⭐ ${s.board.stars}  🍪 ${s.board.cookies}` : `${m.score.toLocaleString()} pts`;
    $('#ppaused').hidden = !s.paused;
    if (!prev || prev.phaseId !== s.phaseId) {
      autoSent = '';
      if (['naughty-vote', 'files-write', 'files-pick', 'quips-write', 'quips-vote', 'sketch-draw', 'sketch-write', 'sketch-pick', 'intake', 'mg-intro'].includes(s.phase)) buzz(80);
      if (s.canAnswer && s.phase.startsWith('board-') && s.phase !== 'board-vote') buzz([80, 60, 80]);
    }
    render(s);
  }

  function render(s) {
    const r = RENDER[s.phase] || RENDER.watch;
    r(s);
  }

  const watch = (title, sub, extra) => [
    h('div', { class: 'big-emoji', text: '📺' }),
    h('h1', { class: 'title center', text: title }),
    sub ? h('p', { class: 'msg white', text: sub }) : null,
    extra || null,
    S && S.me && S.me.vip && !S.input ? h('button', { class: 'linkish', style: 'color:#fff;opacity:.8;display:block;margin:22px auto 0;padding:10px 18px', onclick: (e) => { e.currentTarget.disabled = true; emit('p:skip', { phaseId: S.phaseId }); } }, 'Skip ahead') : null,
  ];

  const RENDER = {};

  RENDER.watch = (s) => show(`watch:${s.phaseId}`, () => watch('Look at the TV', s.title ? `${s.icon || ''} ${s.title}`.trim() : null));

  const LEN = { quiz: [['quick', '20 min'], ['standard', '35 min'], ['long', '50 min']], board: [['quick', '25 min'], ['standard', '40 min'], ['long', '60 min']] };
  const chips = (list, now, key) => h('div', { style: 'display:flex;gap:8px;margin:6px 0 14px' }, ...list.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === now), style: `flex:1;min-height:46px;border-radius:12px;border:2px solid #14281d;font:inherit;font-weight:700;color:${k === now ? '#fff' : '#14281d'};background:${k === now ? '#1c6b4a' : 'transparent'}`, onclick: () => emit('p:settings', { [key]: k }) }, t)));
  function familyBox(s) {
    if (s.familyOn) return h('p', { class: 'note', text: '🔓 Family questions are on.' });
    const b = h('button', { class: 'linkish', type: 'button', onclick: async () => {
      const w = prompt('Type the family words');
      if (!w) return;
      const v = w.trim().toLowerCase().replace(/[^a-z]+/g, '-');
      b.textContent = 'Checking…';
      const r = await emit('p:family', { words: v });
      if (r.ok) save('nl:family', v); else { b.textContent = 'Unlock family questions'; alertBox(r.error); }
    } }, 'Unlock family questions');
    return b;
  }
  RENDER.lobby = (s) => show(`lobby:${s.canStart}:${s.me.vip}:${s.playerCount}:${s.startError}:${s.mode}:${s.length}:${s.timer}:${s.familyOn}`, () => [
    h('div', 'card center',
      h('div', { style: `font-size:${s.me.vip ? 40 : 72}px;line-height:1.1`, text: s.me.avatar }),
      h('h1', { class: 'title ink', text: 'You’re on the list!' }),
      s.mode ? h('p', { class: 'note', style: 'font-weight:700', text: `Playing: ${s.mode}` }) : null,
      h('p', { class: 'note', text: `${s.playerCount} ${s.playerCount === 1 ? 'person has' : 'people have'} joined. Waiting for everyone else.` })),
    s.me.vip
      ? h('div', 'card',
        s.canStart ? null : h('p', { class: 'note', style: 'margin-top:0', text: s.startError }),
        h('span', { class: 'label', text: 'How long?' }), chips(LEN[s.isBoard ? 'board' : 'quiz'], s.length, 'length'),
        h('span', { class: 'label', text: 'Time to answer' }), chips([['normal', 'Normal'], ['relaxed', 'Extra'], ['off', 'No limit']], s.timer, 'timer'),
        h('button', { class: 'pbtn', disabled: !s.canStart, onclick: async (e) => { e.currentTarget.disabled = true; const r = await emit('p:start'); if (!r.ok) alertBox(r.error); } }, 'Start the game'), familyBox(s))
      : h('p', { class: 'msg white', text: 'The first player to join starts the game.' }),
  ]);

  function alertBox(msg) {
    const e = h('div', { class: 'error', text: msg });
    app.append(e);
    setTimeout(() => e.remove(), 4000);
  }

  // Secret file questions
  RENDER.intake = (s) => {
    const next = s.questions.find((q) => !q.answer);
    const doneCount = s.questions.filter((q) => q.answer).length;
    if (!next) return show(`intake:${s.phaseId}:done`, () => [
      h('div', 'card manila center', h('div', { style: 'font-size:56px', text: '🗂️' }), h('h1', { class: 'title ink', text: 'File complete' }), h('p', { class: 'note', text: 'Santa thanks you for your honesty. Watch the TV while everyone else finishes.' })),
    ]);
    show(`intake:${s.phaseId}:${next.id}`, () => {
      const input = h('input', { type: 'text', maxlength: 45, placeholder: 'Your true answer', autocomplete: 'off', enterkeyhint: 'send' });
      const err = h('div', { class: 'error', hidden: true });
      const send = async () => {
        const text = input.value.trim();
        if (!text) return;
        const r = await emit('p:intake', { qid: next.id, text });
        if (!r.ok) { err.textContent = r.error; err.hidden = false; }
      };
      autoSend = () => input.value.trim() && send();
      const form = h('form', { class: 'card manila', onsubmit: (e) => { e.preventDefault(); send(); } },
        h('span', { class: 'label', text: `Your secret file: question ${doneCount + 1} of ${s.questions.length}` }),
        h('div', 'prompt', ...withBlank(next.text)),
        input, err,
        h('button', { class: 'pbtn', type: 'submit' }, 'Save to my file'),
        s.swapsLeft > 0 ? h('button', { class: 'linkish', type: 'button', onclick: () => emit('p:intakeSwap', { qid: next.id }) }, 'Give me a different question') : null);
      setTimeout(() => input.focus({ preventScroll: true }), 60);
      return [h('p', { class: 'msg white', text: 'Tell the truth. Everyone will try to guess it later.' }), form];
    });
  };

  // Who's most likely to...
  RENDER['naughty-vote'] = (s) => show(`nv:${s.phaseId}:${s.voted}`, () => {
    if (!s.canAnswer) return watch('Look at the TV', 'You joined mid-question. You can vote on the next one.');
    return [
      h('div', 'card', h('span', { class: 'label', text: 'Vote for one person' }), h('div', { class: 'prompt', text: s.question })),
      h('div', 'options', ...s.options.map((p) => h('button', {
        class: 'option', 'aria-pressed': String(s.voted === p.id),
        onclick: () => { buzz(30); emit('p:vote', { targetId: p.id }); },
      }, av(p), p.id === s.me.id ? `${p.name} (you)` : p.name))),
      s.voted ? h('p', { class: 'msg white', text: 'Vote locked in. You can still change it.' }) : null,
    ];
  });

  RENDER['naughty-reveal'] = (s) => show(`nr:${s.phaseId}`, () => [
    ...watch(s.wasTop ? 'You made the list!' : 'Look at the TV', s.wasTop ? 'The family has spoken.' : null),
    s.gained ? h('div', 'result', h('div', { class: 'gain', text: `+${s.gained}` }), h('p', { class: 'msg white', text: 'You voted with the family.' })) : null,
  ]);

  // Write a lie (Secret Files and Sketchy Santa)
  function writeScreen(s, isSketch) {
    show(`w:${s.phaseId}:${s.submitted ? 1 : 0}`, () => {
      if (s.isSubject) return [
        h('div', { class: 'big-emoji', text: isSketch ? '🎨' : '🤫' }),
        h('h1', { class: 'title center', text: isSketch ? 'That’s your drawing!' : 'This one is about you' }),
        h('p', { class: 'msg white', text: isSketch ? 'Don’t give it away. Everyone else is writing fake titles.' : 'Sit back and look innocent. Everyone else is writing lies about you.' }),
      ];
      if (!s.canAnswer) return watch('Look at the TV', 'You can join in on the next one.');
      if (s.submitted) return [
        h('div', { class: 'big-emoji', text: '✅' }),
        h('h1', { class: 'title center', text: isSketch ? 'Title submitted' : 'Lie submitted' }),
        h('p', { class: 'msg white', text: `“${s.submitted}”` }),
        h('p', { class: 'msg white', style: 'font-size:16px;opacity:.8', text: 'Waiting for everyone else.' }),
      ];
      const input = h('input', { type: 'text', maxlength: 45, placeholder: isSketch ? 'A fake title' : 'A believable lie', autocomplete: 'off', enterkeyhint: 'send' });
      const err = h('div', { class: 'error', hidden: true });
      const send = async () => {
        const text = input.value.trim();
        if (!text) return;
        const r = await emit('p:lie', { text });
        if (!r.ok) {
          err.textContent = r.error;
          err.hidden = false;
          if (r.truth) { input.value = ''; buzz([60, 60, 60]); }
        }
      };
      autoSend = () => input.value.trim() && send();
      let top;
      if (isSketch) {
        const c = h('canvas', { class: 'thumb', width: 1000, height: 750 });
        requestAnimationFrame(() => Sketch.draw(c, s.drawing || []));
        top = h('div', null, h('span', { class: 'label', text: `What did ${s.subject ? s.subject.name : 'they'} draw? Make up a title that sounds real.` }), c);
      } else {
        top = h('div', null, h('span', { class: 'label', text: s.subject ? `Write a lie about ${s.subject.name}` : 'Write a believable lie' }), h('div', 'prompt', ...withBlank(s.question)));
      }
      setTimeout(() => input.focus({ preventScroll: true }), 60);
      return h('form', { class: `card ${isSketch ? '' : 'manila'}`, onsubmit: (e) => { e.preventDefault(); send(); } },
        top, input, err, h('button', { class: 'pbtn', type: 'submit' }, isSketch ? 'Send my fake title' : 'Send my lie'),
        h('p', { class: 'note', text: 'You get points for everyone who falls for it.' }));
    });
  }
  RENDER['files-write'] = (s) => writeScreen(s, false);
  RENDER['sketch-write'] = (s) => writeScreen(s, true);

  // Pick the truth
  function pickScreen(s, isSketch) {
    show(`p:${s.phaseId}:${s.picked}`, () => {
      if (s.isSubject) return [
        h('div', { class: 'big-emoji', text: '😇' }),
        h('h1', { class: 'title center', text: 'Keep a straight face' }),
        h('p', { class: 'msg white', text: isSketch ? 'They’re guessing what you drew. You get points for everyone who gets it right.' : 'They’re guessing your real answer. You get points for everyone who gets it right.' }),
      ];
      if (!s.canAnswer) return watch('Look at the TV');
      return [
        h('div', 'card', h('span', { class: 'label', text: isSketch ? 'Which title is real?' : 'Which one is the truth?' }), isSketch ? null : h('div', 'prompt', ...withBlank(s.question))),
        h('div', 'options', ...s.choices.map((c) => h('button', {
          class: 'option', 'aria-pressed': String(s.picked === c.id),
          onclick: async () => { buzz(30); const r = await emit('p:pick', { choiceId: c.id }); if (!r.ok) alertBox(r.error); },
        }, c.text))),
        s.picked ? h('p', { class: 'msg white', text: 'Locked in. You can still change your mind.' }) : null,
      ];
    });
  }
  RENDER['files-pick'] = (s) => pickScreen(s, false);
  RENDER['sketch-pick'] = (s) => pickScreen(s, true);

  const gainScreen = (s) => show(`g:${s.phaseId}`, () => [
    ...watch('Look at the TV'),
    s.gained ? h('div', 'result', h('div', { class: 'gain', text: `+${s.gained}` })) : null,
  ]);
  RENDER['files-reveal'] = gainScreen;
  RENDER['sketch-reveal'] = gainScreen;
  RENDER['quips-reveal'] = gainScreen;

  // Jingle Quips
  RENDER['quips-write'] = (s) => {
    const next = s.prompts.find((p) => !p.answer);
    if (!s.prompts.length) return show(`qw:${s.phaseId}:none`, () => watch('Look at the TV', 'You joined mid-round. You can vote in the next part.'));
    if (!next) return show(`qw:${s.phaseId}:done`, () => [
      h('div', { class: 'big-emoji', text: '🎤' }),
      h('h1', { class: 'title center', text: 'Both answers in!' }),
      h('p', { class: 'msg white', text: 'Waiting for everyone else to be funny.' }),
    ]);
    const n = s.prompts.indexOf(next) + 1;
    show(`qw:${s.phaseId}:${next.idx}`, () => {
      const ta = h('textarea', { maxlength: 70, placeholder: 'Your funniest answer', enterkeyhint: 'send' });
      const count = h('div', { class: 'counter', text: '0 / 70' });
      ta.addEventListener('input', () => (count.textContent = `${ta.value.length} / 70`));
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      const err = h('div', { class: 'error', hidden: true });
      const send = async () => {
        const text = ta.value.trim();
        if (!text) return;
        const r = await emit('p:quip', { idx: next.idx, text });
        if (!r.ok) { err.textContent = r.error; err.hidden = false; }
      };
      autoSend = () => ta.value.trim() && send();
      setTimeout(() => ta.focus({ preventScroll: true }), 60);
      return h('form', { class: 'card', onsubmit: (e) => { e.preventDefault(); send(); } },
        h('span', { class: 'label', text: `Prompt ${n} of ${s.prompts.length}` }),
        h('div', { class: 'prompt', text: next.prompt }),
        ta, count, err,
        h('button', { class: 'pbtn', type: 'submit' }, 'Send answer'),
        h('button', { class: 'pbtn ghost', type: 'button', onclick: async () => {
          const r = await emit('p:safety');
          if (r.text) { ta.value = r.text; count.textContent = `${r.text.length} / 70`; }
        } }, 'Stuck? Give me a backup answer'));
    });
  };

  RENDER['quips-vote'] = (s) => show(`qv:${s.phaseId}:${s.voted}`, () => {
    if (s.isAuthor && !s.canAnswer) return [
      h('div', { class: 'big-emoji', text: '🎭' }),
      h('h1', { class: 'title center', text: 'This is your face-off!' }),
      h('p', { class: 'msg white', text: 'Look at the TV and act natural.' }),
    ];
    return [
      h('div', 'card', h('span', { class: 'label', text: 'Vote for the funnier answer' }), h('div', { class: 'prompt', text: s.prompt })),
      h('div', 'options', ...['a', 'b'].map((side) => h('button', {
        class: 'option quip', 'aria-pressed': String(s.voted === side),
        onclick: () => { buzz(30); emit('p:quipVote', { side }); },
      }, s[side].text))),
      s.voted ? h('p', { class: 'msg white', text: 'Vote locked in.' }) : null,
    ];
  });

  // Sketchy Santa drawing board
  RENDER['sketch-draw'] = (s) => {
    if (!s.prompt) return show(`sd:${s.phaseId}:none`, () => watch('Look at the TV', 'You joined mid-round. You can guess the drawings next.'));
    if (s.submitted) return show(`sd:${s.phaseId}:done`, () => [
      h('div', { class: 'big-emoji', text: '🖼️' }),
      h('h1', { class: 'title center', text: 'Masterpiece submitted' }),
      h('p', { class: 'msg white', text: 'The art world will never be the same.' }),
    ]);
    show(`sd:${s.phaseId}:draw`, () => drawingBoard(s));
  };

  function drawingBoard(s) {
    const strokes = [];
    let color = Sketch.PALETTE[0];
    let size = 10;
    let cur = null;
    const canvas = h('canvas', { width: 1000, height: 750, 'aria-label': 'Drawing board' });
    const err = h('div', { class: 'error', hidden: true });
    const redraw = () => Sketch.draw(canvas, strokes);
    requestAnimationFrame(redraw);
    addEventListener('resize', redraw);

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 750)];
    };
    const seg = (a, b, st) => {
      const ctx = canvas.getContext('2d');
      const sx = canvas.width / 1000;
      const sy = canvas.height / 750;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.strokeStyle = st.c;
      ctx.lineWidth = st.w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0] + (a[0] === b[0] && a[1] === b[1] ? 0.1 : 0), b[1]);
      ctx.stroke();
    };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
      const p = pos(e);
      cur = { c: color, w: size, p: [p[0], p[1]] };
      strokes.push(cur);
      seg(p, p, cur);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!cur) return;
      const p = pos(e);
      const n = cur.p.length;
      const last = [cur.p[n - 2], cur.p[n - 1]];
      if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) return;
      cur.p.push(p[0], p[1]);
      seg(last, p, cur);
    });
    const end = () => { cur = null; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    const swatches = Sketch.PALETTE.map((c) => h('button', {
      class: 'swatch', type: 'button', style: `background:${c}`, 'aria-label': c === '#ffffff' ? 'White (eraser)' : `Color ${c}`, 'aria-pressed': String(c === color),
      onclick: (e) => { color = c; swatches.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
    }));
    const sizes = [[5, 8], [12, 14], [26, 22]].map(([w, dot]) => h('button', {
      class: 'size', type: 'button', 'aria-label': `Brush ${w}`, 'aria-pressed': String(w === 12),
      onclick: (e) => { size = w; sizes.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); },
    }, h('i', { style: `width:${dot}px;height:${dot}px` })));
    size = 12;

    const submit = async () => {
      if (!strokes.length) { err.textContent = 'Draw something first!'; err.hidden = false; return; }
      const r = await emit('p:drawing', { strokes });
      if (!r.ok) { err.textContent = r.error; err.hidden = false; }
    };
    autoSend = () => strokes.length && submit();

    return [
      h('div', 'card',
        h('span', { class: 'label', text: 'Draw this (it’s a secret!)' }),
        h('div', { class: 'prompt', text: s.prompt }),
        h('div', 'board', canvas),
        h('div', 'tools', ...swatches, h('div', 'sizes', ...sizes)),
        h('div', 'tool-row',
          h('button', { class: 'pbtn ghost', type: 'button', onclick: () => { strokes.pop(); redraw(); } }, 'Undo'),
          h('button', { class: 'pbtn ghost', type: 'button', onclick: () => { strokes.length = 0; redraw(); } }, 'Clear')),
        err,
        h('button', { class: 'pbtn green', type: 'button', onclick: submit }, 'I’m done')),
    ];
  }

  RENDER.scores = (s) => show(`sc:${s.phaseId}`, () => watch(
    'Look at the TV',
    s.me.rank ? `You're in ${ordinal(s.me.rank)} place with ${s.me.score.toLocaleString()} points.` : null,
  ));

  RENDER.final = (s) => show(`fin:${s.phaseId}`, () => [
    h('div', { class: 'big-emoji', text: s.won ? '⭐' : s.coal ? '🪨' : '🎄' }),
    h('h1', { class: 'title center', text: s.won ? 'You won!' : s.coal ? 'Lump of coal' : 'Thanks for playing!' }),
    h('p', { class: 'msg white', text: s.board ? `${ordinal(s.me.rank)} place: ⭐ ${s.board.stars}, 🍪 ${s.board.cookies}` : `${ordinal(s.me.rank)} place, ${s.me.score.toLocaleString()} points.` }),
    s.awards && s.awards.length
      ? h('div', 'card', h('span', { class: 'label', text: 'Your awards' }), ...s.awards.map((a) => h('div', 'award-mini', h('span', { class: 'em', text: a.emoji }), h('div', null, h('b', { text: a.title }), h('div', { class: 'note', style: 'margin:0', text: a.desc })))))
      : null,
    s.me.vip ? h('button', { class: 'pbtn', onclick: () => emit('p:lobby') }, 'Play again') : null,
  ]);

  function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  // ───────────── timer + "send it before time runs out" ─────────────
  function loop() {
    const t = $('#ptimer');
    const s = S;
    if (joined && s && s.deadline && !s.hideTimer && s.duration) {
      const left = Math.max(0, s.deadline - (Date.now() + skew));
      t.hidden = false;
      $('i', t).style.transform = `scaleX(${left / s.duration})`;
      if (left < 1500 && autoSend && autoSent !== screenKey && !s.paused) {
        autoSent = screenKey;
        autoSend();
      }
    } else if (joined && s && s.paused && s.remaining != null && s.duration) {
      t.hidden = false;
      $('i', t).style.transform = `scaleX(${s.remaining / s.duration})`;
    } else t.hidden = true;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Shared with board-play.js (the board game screens)
  window.PlayKit = {
    RENDER, h, av, show, emit, buzz, watch, withBlank, alertBox, ordinal, onCleanup,
    get S() { return S; },
    get skew() { return skew; },
    get screenKey() { return screenKey; },
  };

  app.replaceChildren(h('h1', { class: 'title center', text: 'Finding Santa…' }));
})();
