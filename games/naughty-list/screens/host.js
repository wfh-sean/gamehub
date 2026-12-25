/* TV screen: shows the game, plays music, and has Santa read everything out loud. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const A = window.GameAudio;
  const N = window.Narrator;
  const stage = $('#stage');
  const socket = io({ transports: ['websocket', 'polling'] });

  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  const prefs = Object.assign({ narrator: 'auto', music: true }, load('nl:prefs', {}));
  let session = load('nl:host', null);
  let S = null;
  let info = { joinBase: location.origin, others: [], tts: null };
  let skew = 0;
  let runTok = 0;
  let started = false;
  let paused = false;
  let pendingSay = [];
  let seenNames = new Set();
  let hurried = -1;
  let lastTick = null;

  // ───────────── tiny DOM helper ─────────────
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
  const P = (id) => (S && S.players.find((p) => p.id === id)) || { id, name: 'Someone', avatar: '❔', color: '#999' };
  const av = (p, cls = '') => h('span', { class: `avatar ${cls}`, style: `--c:${p.color}`, 'aria-hidden': 'true', text: p.avatar });
  const names = (ids) => {
    const n = ids.map((id) => P(id).name);
    return n.length <= 1 ? n[0] || '' : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
  };
  function withBlank(text) {
    const parts = String(text || '').split(/_{2,}/);
    const frag = [];
    parts.forEach((t, i) => {
      frag.push(t);
      if (i < parts.length - 1) frag.push(h('span', { class: 'blank', 'aria-label': 'blank' }));
    });
    return frag;
  }
  const stamp = (text, cls = '') => h('span', { class: `stamp slam ${cls}`, text });

  // ───────────── pacing helpers (pause-aware) ─────────────
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitUnpaused() { while (paused) await sleep(100); }
  async function wait(ms, alive) {
    let left = ms;
    while (left > 0 && alive()) {
      await sleep(Math.min(100, left));
      if (!paused) left -= 100;
    }
  }
  async function say(lines, alive) {
    const list = [].concat(lines || []).filter(Boolean);
    N.prefetch(list);
    for (const l of list) {
      await waitUnpaused();
      if (!alive()) return;
      await N.say(l);
    }
  }
  function ready(s) { socket.emit('host:ready', { phaseId: s.phaseId }); }
  async function done(s, alive) {
    await waitUnpaused();
    if (alive()) socket.emit('host:done', { phaseId: s.phaseId });
  }

  // ───────────── start-up ─────────────
  if (false) {
    const b = $('#btnResume');
    b.hidden = false;
    b.textContent = `Go back to room ${session.code}`;
  }
  setTimeout(() => begin(false), 0);

  async function begin(resume) {
    try { A.init(); } catch (e) { /* no audio available */ }
    ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => A.ctx && A.ctx.resume(), true));
    N.init(narratorMode());
    A.setMusicOn(prefs.music);
    $('#welcome').hidden = true;
    started = true;
    setupControls();
    if (resume && session) socket.emit('host:resume', session, (res) => (res && res.ok ? null : create()));
    else create();
  }

  function narratorMode() {
    if (prefs.narrator === 'auto') return info.tts ? 'ai' : 'browser';
    if (prefs.narrator === 'ai' && !info.tts) return 'browser';
    return prefs.narrator;
  }

  function create() {
    socket.emit('host:create', {}, (res) => {
      session = { code: res.code, hostToken: res.hostToken };
      save('nl:host', session);
    });
  }

  socket.on('connect', () => {
    if (started && session) socket.emit('host:resume', session, (res) => { if (!res || !res.ok) create(); });
  });

  N.onCaption = (text) => {
    const c = $('#caption');
    c.hidden = !text;
    $('.said', c).textContent = text || '';
  };
  N.onSpeaking = (on) => A.duck(on);
  A.onTrack = (title) => {
    const el = $('#nowPlaying');
    el.hidden = !title;
    el.textContent = title ? `♪ ${title}` : '';
  };

  // ───────────── state from the server ─────────────
  socket.on('host:state', (s) => {
    skew = s.now - Date.now();
    const prev = S;
    S = s;
    setPaused(s.paused);
    if (!started) return;
    if (!prev || prev.phaseId !== s.phaseId) enter(s, prev);
    else {
      const ph = PHASES[s.phase];
      if (ph && ph.update) ph.update(s, prev);
      renderStrip(s);
    }
  });

  socket.on('host:event', (e) => {
    if (!started) return;
    if (e.type === 'greet') setTimeout(() => greet(e), 80);
    if (e.type === 'say') pendingSay.push(e.line);
  });

  function greet(e) {
    const p = P(e.playerId);
    A.fx('join');
    // In the lobby the name appears on the list; mid-game, show a small note
    if (S && S.phase !== 'lobby') {
      const t = h('div', 'toast paper', av(p), `${p.name} joined`);
      $('#toasts').append(t);
      setTimeout(() => t.remove(), 4200);
    }
    if (!S || S.phase === 'lobby' || S.phase === 'intake') N.say(e.line);
  }

  function enter(s, prev) {
    const tok = ++runTok;
    const alive = () => tok === runTok;
    if (s.phase !== 'lobby') N.stop();
    if (pendingSay.length) {
      N.say(pendingSay.splice(0));
    }
    const ph = PHASES[s.phase] || PHASES.fallback;
    const keep = ph.view && stage.dataset.view === ph.view && stage.firstChild;
    if (!keep) {
      stage.className = 'stage';
      stage.replaceChildren();
      stage.dataset.view = ph.view || '';
      document.body.classList.remove('board-on');
    }
    hurried = -1;
    ph.enter(s, alive, prev);
    renderStrip(s);
  }

  function setPaused(on) {
    paused = !!on;
    $('#paused').hidden = !paused;
    const b = $('#ctlPause');
    if (b) b.firstChild.textContent = paused ? 'Resume' : 'Pause';
  }

  // ───────────── bottom strip: who has answered ─────────────
  function renderStrip(s) {
    let strip = $('#strip');
    const hideFor = ['mg-play', 'board-turn', 'board-fork', 'board-star', 'board-pick', 'board-quiz', 'board-vote'];
    const show = s.input && s.participants.length && !hideFor.includes(s.phase);
    stage.classList.toggle('no-strip', !show);
    if (!show) { if (strip) strip.remove(); return; }
    if (!strip) {
      strip = h('div', { id: 'strip', class: 'strip' });
      document.body.append(strip);
    }
    const sub = new Set(s.submitted);
    const prevIn = new Set([...strip.querySelectorAll('.tok.in')].map((e) => e.dataset.id));
    strip.replaceChildren(...s.participants.map((id) => {
      const p = P(id);
      const inNow = sub.has(id);
      if (inNow && !prevIn.has(id) && strip.dataset.phase === String(s.phaseId)) A.fx('pop');
      return h('div', { class: `tok ${inNow ? 'in' : ''} ${p.connected === false ? 'away' : ''}`, 'data-id': id }, av(p), p.name);
    }));
    strip.dataset.phase = s.phaseId;
  }

  // ───────────── timer ─────────────
  function timerLoop() {
    const t = $('#timer');
    const s = S;
    if (!s || !s.input || s.hideTimer || (!s.deadline && s.remaining == null)) {
      t.hidden = true;
      A.hype(false);
    } else {
      const left = s.remaining != null ? s.remaining : Math.max(0, s.deadline - (Date.now() + skew));
      const secs = Math.ceil(left / 1000);
      t.hidden = false;
      $('.cane i', t).style.transform = `scaleX(${s.duration ? Math.max(0, left / s.duration) : 0})`;
      $('.secs', t).textContent = secs;
      t.classList.toggle('urgent', secs <= 5);
      // Last five seconds: the music gets busier and a riser runs into the buzzer
      A.hype(!paused && secs <= 5 && secs > 0 && s.remaining == null, left / 1000);
      if (!paused && secs <= 5 && secs > 0 && lastTick !== `${s.phaseId}:${secs}`) {
        lastTick = `${s.phaseId}:${secs}`;
        A.fx('tick', secs <= 3);
      }
      if (s.phase === 'intake' && left < 30000 && left > 2000 && hurried !== s.phaseId && s.data.hurry) {
        hurried = s.phaseId;
        N.say(s.data.hurry);
      }
    }
    requestAnimationFrame(timerLoop);
  }
  requestAnimationFrame(timerLoop);

  // ───────────── phases ─────────────
  const PHASES = {};

  PHASES.fallback = {
    enter(s, alive) {
      stage.append(h('div', 'center', h('p', { class: 'lede', text: 'Look at your phones!' })));
      if (s.input) ready(s);
      else done(s, alive);
    },
  };

  // Lobby
  PHASES.lobby = {
    enter(s, alive) {
      A.music('carols');
      seenNames = new Set();
      const url = info.joinBase;
      const shortUrl = url.replace(/^https?:\/\//, '');
      const joinLink = `${url}/?r=${s.code}`; const isBoard = s.settings.mode === 'board';
      const fam = s.familyName ? `The ${s.familyName} Family Christmas. ` : '';
      stage.append(
        h('div', 'lobby',
          h('div', 'lobby-left',
            h('h1', 'logo', h('span', { text: isBoard ? 'North Pole' : 'The' }), isBoard ? 'Party' : 'Naughty List'),
            h('p', 'lobby-sub', fam, isBoard ? 'A board game with dice, stars and 20 minigames, hosted by ' : 'A Christmas game about the people in this room, hosted by ', h('b', { text: 'Santa' }), ' himself.'),
            h('div', 'scroll paper', h('h2', { text: 'Making a list' }), h('ul', { class: 'names', id: 'names' })),
            h('p', { class: 'hint', id: 'famOn' }),
            h('div', 'lobby-actions',
              h('button', { class: 'btn btn-big', id: 'btnStart', onclick: () => socket.emit('host:start', {}, (r) => r && !r.ok && flash(r.error)) }, 'Start the game'),
              h('button', { class: 'btn btn-ghost', onclick: openSettings }, 'Settings'),
              h('span', { class: 'hint', id: 'startHint' })),
            s.contentProblems && s.contentProblems.length
              ? h('div', 'warn', `Some questions in your files were skipped: ${s.contentProblems.slice(0, 3).join('; ')}`)
              : null),
          h('div', 'join-card paper',
            h('h2', { text: 'Join on your phone' }),
            h('div', { class: 'join-url', text: shortUrl }),
            h('img', { class: 'qr', alt: `QR code for ${shortUrl}`, src: window.__qr(joinLink) }),
            h('div', { class: 'code-label', text: 'Room code' }),
            h('div', 'code', ...s.code.split('').map((c) => h('span', { text: c }))),
            info.others && info.others.length ? h('div', { class: 'other-urls', text: `Not working? Try ${info.others.map((o) => o.replace(/^https?:\/\//, '')).join(' or ')}` }) : null)));
      this.update(s);
      // A nudge if nobody has joined yet
      wait(12000, alive).then(() => {
        if (alive() && S.players.length < 3) say('Grab your phone, go to the address on the screen, and type in the room code. Even Grandpa can do it. Probably.', alive);
      });
    },
    update(s) {
      const ul = $('#names');
      if (!ul) return;
      const items = s.players.map((p) => {
        const li = h('li', { class: `${seenNames.has(p.id) ? '' : 'new'} ${p.connected ? '' : 'away'}`, title: 'Click to remove' },
          av(p), p.name, p.vip ? h('span', { class: 'vip-tag', text: 'Starts the game' }) : null, h('span', { class: 'ticks', text: '✓✓' }));
        li.addEventListener('click', () => {
          if (li.querySelector('.kick')) return;
          li.append(h('button', { class: 'kick', onclick: (e) => { e.stopPropagation(); socket.emit('host:kick', { playerId: p.id }); } }, `Remove ${p.name}`));
          setTimeout(() => li.querySelector('.kick') && li.querySelector('.kick').remove(), 4000);
        });
        return li;
      });
      s.players.forEach((p) => seenNames.add(p.id));
      ul.replaceChildren(...(items.length ? items : [h('li', { class: 'empty', text: 'Nobody yet. Scan the code to get on the list.' })]));
      const modes = $('#modes');
      if (modes) {
        modes.replaceChildren(...(s.modes || []).map((m) => h('button', {
          class: 'mode', 'aria-pressed': String(s.settings.mode === m.key),
          onclick: () => socket.emit('host:settings', { mode: m.key }),
        }, h('span', { class: 'mode-icon', text: m.icon }), h('span', null, h('b', { text: m.title }), h('small', { text: m.blurb })))));
      }
      $('#famOn').textContent = s.familyOn ? '🔓 Family questions are on' : '';
      const btn = $('#btnStart');
      btn.disabled = !!s.startError;
      $('#startHint').textContent = s.startError || 'Or the first player can start from their phone.';
    },
  };

  function flash(msg) {
    const t = h('div', 'toast paper', msg);
    $('#toasts').append(t);
    setTimeout(() => t.remove(), 3500);
  }

  // Settings
  function openSettings() {
    if (!S) return;
    const overlay = h('div', { class: 'settings', onclick: (e) => e.target === overlay && overlay.remove() });
    const card = h('div', 'settings-card paper');
    const chipRow = (opts, isOn, onPick) => h('div', 'chips', ...opts.map(([val, label, disabled]) =>
      h('button', { class: 'chip', 'aria-pressed': String(isOn(val)), disabled, onclick: () => { onPick(val); rerender(); } }, label)));
    const rerender = () => {
      const st = S.settings;
      card.replaceChildren(...[
        h('h2', { text: 'Settings' }),
        st.mode !== 'quiz' ? null : h('div', 'setting', h('span', { text: 'Rounds' }), h('div', null,
          chipRow(S.rounds.map((r) => [r.key, `${r.icon} ${r.title}`]), (k) => st.rounds[k], (k) => socket.emit('host:settings', { rounds: { [k]: !st.rounds[k] } })),
          h('small', { text: 'Secret Files is the most personal round: everyone answers a few questions about themselves first.' }))),
        h('div', 'setting', h('span', { text: 'Game length' }),
          chipRow(st.mode === 'board' ? [['quick', '5 turns (~25 min)'], ['standard', '8 turns (~40 min)'], ['long', '12 turns (~60 min)']] : Object.entries(S.lengths), (k) => st.length === k, (k) => socket.emit('host:settings', { length: k }))),
        h('div', 'setting', h('span', { text: 'Answer time' }), h('div', null,
          chipRow([['normal', 'Normal'], ['relaxed', 'Relaxed'], ['off', 'No timer']], (k) => st.timer === k, (k) => socket.emit('host:settings', { timer: k })),
          h('small', { text: 'Relaxed gives everyone 60% more time. Good for little kids and grandparents.' }))),
        h('div', 'setting', h('span', { text: 'Narrator voice' }), h('div', null,
          chipRow([['auto', 'On'], ['off', 'Off (captions only)']], (k) => prefs.narrator === k, (k) => {
            prefs.narrator = k;
            save('nl:prefs', prefs);
            N.init(narratorMode());
          }),
          h('small', { text: 'Santa uses this browser’s built-in voice.' }),
          h('button', { class: 'btn btn-small', style: 'margin-top:.6em', onclick: () => N.say("Ho ho ho! It's Santa. I'll be your host tonight. I've read all your files, so try to behave.", { interrupt: true }) }, 'Test the voice'))),
        st.mode !== 'board' ? null : h('div', 'setting', h('span', { text: 'Board view' }), h('div', null,
          chipRow([[true, '3D'], [false, 'Flat']], (v) => (prefs.board3d !== false) === v, (v) => {
            prefs.board3d = v;
            save('nl:prefs', prefs);
          }),
          h('small', { text: 'Use Flat if the 3D board is choppy on this computer.' }))),
        h('div', 'setting', h('span', { text: 'Music' }),
          chipRow([[true, 'On'], [false, 'Off']], (v) => prefs.music === v, (v) => {
            prefs.music = v;
            save('nl:prefs', prefs);
            A.setMusicOn(v);
            if (v && S.phase === 'lobby') A.music('carols');
          })),
        h('button', { class: 'btn done', onclick: () => overlay.remove() }, 'Done')].filter(Boolean));
    };
    rerender();
    overlay.append(card);
    document.body.append(overlay);
    const unsub = setInterval(() => { if (!document.body.contains(overlay)) clearInterval(unsub); else rerender(); }, 1500);
  }

  // Intake: everyone fills in their secret file
  PHASES.intake = {
    enter(s, alive) {
      A.music('carols');
      stage.append(h('div', 'center',
        h('h1', { class: 'display big-title', text: 'Santa’s Secret Files' }),
        h('p', 'lede', 'Answer the questions about yourself on your phone. Tell the truth. It will be used against you.'),
        h('div', { class: 'files-grid', id: 'filesGrid' })));
      this.update(s);
      say(s.data.lines, alive).then(() => alive() && ready(s));
    },
    update(s) {
      const grid = $('#filesGrid');
      if (!grid) return;
      const prog = new Map((s.data.progress || []).map((x) => [x.id, x]));
      for (const p of s.players) {
        const pr = prog.get(p.id) || { done: 0, total: 0 };
        let f = grid.querySelector(`[data-id="${p.id}"]`);
        if (!f) {
          f = h('div', { class: 'mini-folder', 'data-id': p.id }, h('div', 'who', av(p), p.name), h('div', 'dots'));
          grid.append(f);
        }
        $('.dots', f).replaceChildren(...Array.from({ length: pr.total }, (_, i) => h('i', { class: i < pr.done ? 'on' : '' })));
        if (pr.total && pr.done >= pr.total && !$('.stamp', f)) {
          f.append(stamp('On file'));
          A.fx('stamp');
        }
      }
    },
  };

  // Round title card
  PHASES['round-intro'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('none');
      A.fx('whoosh');
      const card = h('div', { class: 'round-card paper enter', style: 'position:relative' },
        d.icon ? h('div', { class: 'icon', text: d.icon }) : null,
        h('h1', { class: 'display', text: d.title || '' }),
        d.tagline ? h('p', { text: d.tagline }) : null,
        d.mult > 1 ? h('span', { class: 'stamp mult gold', text: d.mult === 2 ? 'Double points' : `Points ×${d.mult}` }) : null);
      stage.append(h('div', 'center', d.number && d.total > 1 ? h('div', { class: 'round-num', text: `Round ${d.number} of ${d.total}` }) : null, card));
      (async () => {
        await wait(500, alive);
        A.fx('fanfare');
        await say(d.lines, alive);
        await wait(700, alive);
        done(s, alive);
      })();
    },
  };

  // Round 1: who's most likely to...
  function suspectCards(options) {
    return h('div', { class: 'suspects', id: 'suspects' }, ...options.map((p) => {
      const pp = P(p.id).name !== 'Someone' ? P(p.id) : p;
      return h('div', { class: 'suspect paper', 'data-id': p.id }, av(pp), h('div', { class: 'nm', text: pp.name }), h('div', 'count'), h('div', 'voters'));
    }));
  }

  PHASES['naughty-vote'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      stage.append(h('div', 'center',
        h('p', { class: 'kicker', text: `Naughty List question ${d.idx} of ${d.total}` }),
        h('div', { class: 'question paper', text: d.question }),
        suspectCards(d.options)));
      say(d.lines, alive).then(() => alive() && ready(s));
    },
  };

  PHASES['naughty-reveal'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('none');
      const options = S.players.filter((p) => d.counts.some((c) => c.id === p.id) || true);
      stage.append(h('div', 'center',
        h('div', { class: 'question paper small', text: d.question }),
        suspectCards(options),
        h('div', { class: 'points-note', id: 'pointsNote' })));
      (async () => {
        if (!d.counts.length) {
          A.fx('trombone');
          await say(d.lines, alive);
          await wait(800, alive);
          return done(s, alive);
        }
        A.fx('drumroll', 1.3);
        await wait(1500, alive);
        for (const c of d.counts.slice().reverse()) {
          const card = $(`.suspect[data-id="${c.id}"]`);
          if (!card || !alive()) continue;
          $('.count', card).textContent = c.votes;
          for (const v of c.voters) {
            $('.voters', card).append(av(P(v)));
            A.fx('pop');
            await wait(160, alive);
          }
          await wait(250, alive);
        }
        if (!alive()) return;
        document.querySelectorAll('.suspect').forEach((el) => el.classList.toggle('dim', !d.top.includes(el.dataset.id)));
        for (const id of d.top) {
          const card = $(`.suspect[data-id="${id}"]`);
          if (!card) continue;
          card.classList.add('top', 'shake');
          card.append(stamp('Naughty!'));
        }
        A.fx('stamp');
        const winners = Object.entries(d.points || {});
        if (winners.length) $('#pointsNote').textContent = `+${winners[0][1]} each for agreeing with the family: ${names(winners.map(([id]) => id))}`;
        await say(d.lines, alive);
        await wait(900, alive);
        done(s, alive);
      })();
    },
  };

  // Rounds 2 and 4: write a lie, pick the truth, reveal
  function folder(d, small) {
    const tab = d.subject
      ? h('div', 'tab', av(P(d.subject.id).name !== 'Someone' ? P(d.subject.id) : d.subject), `Secret file: ${d.subject.name}`)
      : h('div', 'tab', '📁 Family file');
    return h('div', `folder ${small ? 'small' : ''}`, tab, h('div', { class: 'counter', text: `File ${d.idx} of ${d.total}` }), h('div', 'sheet', ...withBlank(d.question)));
  }

  function frame(d, size) {
    const c = h('canvas', { width: 1000, height: 750, 'aria-label': `Drawing by ${d.subject ? d.subject.name : 'someone'}` });
    const f = h('div', `frame ${size}`, c);
    return { el: h('div', { style: 'display:flex;flex-direction:column;align-items:center' }, f, h('div', { class: 'plate', text: `By ${d.subject ? d.subject.name : '???'}` })), canvas: c };
  }

  function choiceCards(list, cols) {
    return h('div', { class: 'cards', style: `--cols:${cols}` }, ...list.map((c) => h('div', { class: 'icard', 'data-id': c.id }, h('div', { text: c.text }), h('div', 'pickers'))));
  }

  const colsFor = (n) => (n <= 4 ? 2 : 3);

  PHASES['files-write'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      stage.append(h('div', 'center',
        folder(d, false),
        h('div', 'sitting-out', d.subject
          ? [av(P(d.subject.id)), `${d.subject.name} sits this one out. Everyone else, write a believable lie on your phone.`]
          : 'Everyone, write a believable lie on your phone.')));
      say(d.lines, alive).then(() => alive() && ready(s));
    },
  };

  PHASES['files-pick'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      stage.append(h('div', 'center', folder(d, true), choiceCards(d.choices, colsFor(d.choices.length))));
      say(d.lines, alive).then(() => alive() && ready(s));
    },
  };

  PHASES['sketch-write'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      const fr = frame(d, 'big');
      stage.append(h('div', 'center', h('p', { class: 'kicker', text: `Masterpiece ${d.idx} of ${d.total}` }), fr.el, h('p', 'lede', 'What is it? Write a fake title on your phone.')));
      Sketch.draw(fr.canvas, []);
      Promise.all([Sketch.replay(fr.canvas, d.drawing, 3000, alive), say(d.lines, alive)]).then(() => alive() && ready(s));
    },
  };

  PHASES['sketch-pick'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      const fr = frame(d, 'mid');
      stage.append(h('div', 'center', h('div', 'gallery-row', fr.el, choiceCards(d.choices, 2))));
      requestAnimationFrame(() => Sketch.draw(fr.canvas, d.drawing));
      say(d.lines, alive).then(() => alive() && ready(s));
    },
  };

  function revealPhase(kind) {
    return {
      enter(s, alive) {
        const d = s.data;
        A.music('none');
        // Same cards, same order as the pick screen
        const list = (d.all || d.steps).map((c) => ({ id: c.id, text: c.text }));
        const cards = choiceCards(list, kind === 'sketch' ? 2 : colsFor(list.length));
        let fr = null;
        if (kind === 'sketch') {
          fr = frame(d, 'mid');
          stage.append(h('div', 'center', h('div', 'gallery-row', fr.el, cards), h('div', { class: 'points-note', id: 'pointsNote' })));
          requestAnimationFrame(() => Sketch.draw(fr.canvas, d.drawing));
        } else {
          stage.append(h('div', 'center', folder(d, true), cards, h('div', { class: 'points-note', id: 'pointsNote' })));
        }
        (async () => {
          await wait(500, alive);
          for (const st of d.steps) {
            if (!alive()) return;
            const card = $(`.icard[data-id="${st.id}"]`);
            document.querySelectorAll('.icard').forEach((el) => {
              el.classList.toggle('focus', el === card);
              el.classList.toggle('dim', el !== card && !el.classList.contains('done'));
            });
            for (const pid of st.pickers) {
              $('.pickers', card).append(av(P(pid)));
              A.fx('pop');
              await wait(180, alive);
            }
            await wait(450, alive);
            if (st.kind === 'truth') {
              card.classList.add('truth');
              card.append(stamp(kind === 'sketch' ? 'Real title!' : 'True!', 'green'));
              A.fx(st.pickers.length ? 'ding' : 'trombone');
            } else {
              card.append(stamp(st.kind === 'house' ? 'Fake!' : 'Lie!'));
              card.append(h('div', { class: 'by', text: st.kind === 'house' ? 'Written by Santa' : `Written by ${names(st.authors)}` }));
              A.fx('stamp');
            }
            card.classList.add('done');
            await say(st.line, alive);
            await wait(350, alive);
          }
          // Lies nobody fell for: show who wrote them
          for (const c of d.all || []) {
            if (c.kind !== 'lie' || d.steps.some((st) => st.id === c.id)) continue;
            const card = $(`.icard[data-id="${c.id}"]`);
            if (card) card.append(h('div', { class: 'by', text: `${names(c.authors)} (nobody fell for it)` }));
          }
          const gains = Object.entries(d.points || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
          if (gains.length && $('#pointsNote')) $('#pointsNote').textContent = gains.map(([id, v]) => `${P(id).name} +${v}`).join(',  ');
          await wait(1200, alive);
          if (d.story && d.subject && alive()) {
            const truth = d.steps[d.steps.length - 1].text;
            const sp = P(d.subject.id);
            stage.replaceChildren(h('div', 'center', h('div', 'story',
              av(sp.name !== 'Someone' ? sp : d.subject),
              h('h1', { class: 'display', text: `${d.subject.name}, tell us the story!` }),
              h('div', { class: 'answer', text: `“${truth}”` }),
              h('p', { class: 'lede muted', text: 'When the story is over, tap Skip ahead on the first player’s phone.' }))));
            A.fx('jingle');
            await say(d.story, alive);
            await wait(9000, alive);
          }
          done(s, alive);
        })();
      },
    };
  }
  PHASES['files-reveal'] = revealPhase('files');
  PHASES['sketch-reveal'] = revealPhase('sketch');


  // Round 3: Jingle Quips
  PHASES['quips-write'] = {
    enter(s, alive) {
      A.music('carols');
      stage.append(h('div', 'center',
        h('div', { class: 'icon', style: 'font-size:calc(var(--u)*8)', text: '🎤' }),
        h('h1', { class: 'display big-title', text: 'Check your phone' }),
        h('p', 'lede', 'You have two prompts. Write the funniest answers you can. Your answers go head to head against someone else’s.')));
      say(s.data.lines, alive).then(() => alive() && ready(s));
    },
  };

  function faceoff(d) {
    return h('div', 'faceoff',
      h('div', { class: 'quip paper left', id: 'qa' }, h('div', { text: d.a ? d.a.text : '' }), h('div', 'votes')),
      h('div', { class: 'vs', text: 'vs' }),
      h('div', { class: 'quip paper right', id: 'qb' }, h('div', { text: d.b ? d.b.text : '' }), h('div', 'votes')));
  }

  PHASES['quips-vote'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('think');
      stage.append(h('div', 'center',
        h('p', { class: 'kicker', text: `Face-off ${d.idx} of ${d.total}` }),
        h('div', { class: 'prompt-strip paper', text: d.prompt }),
        faceoff(d),
        h('p', { class: 'lede', style: 'margin-top:1.2em', text: 'Vote for your favorite on your phone.' })));
      say(d.lines, alive).then(() => alive() && ready(s));
    },
  };

  PHASES['quips-reveal'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('none');
      if (d.skipped) {
        stage.append(h('div', 'center', h('div', { class: 'prompt-strip paper', text: d.prompt }), h('p', { class: 'lede', text: 'Nobody answered this one.' })));
        say(d.line, alive).then(() => done(s, alive));
        return;
      }
      stage.append(h('div', 'center',
        h('p', { class: 'kicker', text: `Face-off ${d.idx} of ${d.total}` }),
        h('div', { class: 'prompt-strip paper', text: d.prompt }),
        faceoff(d),
        h('div', { id: 'sweep' })));
      (async () => {
        await wait(400, alive);
        const order = [];
        const n = Math.max(d.a.votes.length, d.b.votes.length);
        for (let i = 0; i < n; i++) {
          if (d.a.votes[i]) order.push(['qa', d.a.votes[i]]);
          if (d.b.votes[i]) order.push(['qb', d.b.votes[i]]);
        }
        for (const [box, pid] of order) {
          if (!alive()) return;
          $(`#${box} .votes`).append(av(P(pid)));
          A.fx('pop');
          await wait(230, alive);
        }
        await wait(500, alive);
        if (!alive()) return;
        for (const [box, side] of [['qa', d.a], ['qb', d.b]]) {
          const el = $(`#${box}`);
          el.append(h('div', 'author', av(P(side.author.id).name !== 'Someone' ? P(side.author.id) : side.author), side.author.name));
          if (side.points) el.append(h('div', { class: 'pts', text: `+${side.points}` }));
        }
        say(d.authorsLine, alive);
        if (d.winner) {
          const win = d.winner === d.a.author.id ? '#qa' : '#qb';
          const lose = win === '#qa' ? '#qb' : '#qa';
          $(win).classList.add('win');
          $(lose).classList.add('lose');
          if (d.sweep) {
            $(win).append(stamp('Sweep!', 'gold'));
            $('#sweep').append(h('div', { class: 'display sweep-banner', text: 'Jingle Sweep!' }));
            A.fx('stamp');
            setTimeout(() => A.fx('fanfare'), 250);
          } else A.fx('ding');
        }
        await wait(600, alive);
        await say(d.line, alive);
        await wait(900, alive);
        done(s, alive);
      })();
    },
  };

  // Round 4: drawing time
  PHASES['sketch-draw'] = {
    enter(s, alive) {
      A.music('carols');
      stage.append(h('div', 'center',
        h('h1', { class: 'display big-title', text: 'Draw your secret prompt' }),
        h('p', 'lede', 'It’s on your phone. Nobody else can see it. Stick figures are fine.'),
        h('div', { class: 'easels', id: 'easels' })));
      this.update(s);
      say(s.data.lines, alive).then(() => alive() && ready(s));
    },
    update(s) {
      const box = $('#easels');
      if (!box) return;
      const sub = new Set(s.submitted);
      box.replaceChildren(...s.participants.map((id) => {
        const p = P(id);
        return h('div', { class: `easel ${sub.has(id) ? 'in' : ''}` }, h('div', { class: 'canvas-ph', text: sub.has(id) ? '🖼️' : '✏️' }), p.name);
      }));
    },
  };

  // Scores
  PHASES.scores = {
    enter(s, alive) {
      const d = s.data;
      A.music('carols');
      const list = h('div', 'standings paper', h('h2', { text: d.isLast ? 'Final scores' : 'Scores so far' }));
      const rows = d.ranking.map((r, i) => {
        const rank = 1 + d.ranking.filter((x) => x.score > r.score).length;
        const sc = h('span', { class: 'score', text: String(r.score - r.delta) });
        const row = h('div', { class: `row ${i === 0 && r.score > 0 ? 'lead' : ''}`, style: 'visibility:hidden' },
          h('span', { class: 'rank', text: rank }), av(P(r.id).name !== 'Someone' ? P(r.id) : r), h('span', { class: 'nm', text: r.name }),
          h('span', { class: 'delta', text: r.delta > 0 ? `+${r.delta}` : '' }), sc);
        row._score = sc;
        row._to = r.score;
        row._from = r.score - r.delta;
        list.append(row);
        return row;
      });
      stage.append(h('div', 'center', list));
      (async () => {
        await wait(300, alive);
        for (const row of rows.slice().reverse()) {
          if (!alive()) return;
          row.style.visibility = '';
          row.classList.add('enter-row');
          countUp(row._score, row._from, row._to);
          await wait(220, alive);
        }
        A.fx('jingle');
        await say(d.lines, alive);
        await wait(1200, alive);
        done(s, alive);
      })();
    },
  };

  function countUp(el, from, to) {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 900);
      el.textContent = Math.round(from + (to - from) * k).toLocaleString();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Finale
  PHASES.final = {
    enter(s, alive) {
      const d = s.data;
      A.music('none');
      const box = h('div', 'center', h('p', { class: 'kicker', text: 'Santa’s verdict' }), h('h1', { class: 'display big-title', text: 'The awards' }), h('div', { class: 'awards', id: 'awards' }));
      stage.append(box);
      (async () => {
        A.fx('drumroll', 1.2);
        await wait(1300, alive);
        await say(d.lines.intro, alive);
        if (!d.awards.length) $('#awards').closest('.center').querySelector('h1').textContent = 'Final standings';
        if (!d.awards.length && d.mode === 'board') {
          $('#awards').replaceChildren(...d.ranking.map((r, i) => h('div', 'award paper',
            h('div', { class: 'em', text: i === 0 ? '🏆' : `#${1 + d.ranking.filter((x) => x.stars > r.stars || (x.stars === r.stars && x.cookies > r.cookies)).length}` }),
            h('h3', { text: r.name }), h('div', { class: 'who', text: `⭐ ${r.stars}   🍪 ${r.cookies}` }))));
          await wait(2500, alive);
        }
        for (let i = 0; i < d.awards.length; i++) {
          if (!alive()) return;
          const a = d.awards[i];
          $('#awards').append(h('div', 'award paper',
            h('div', { class: 'em', text: a.emoji }), h('h3', { text: a.title }),
            h('div', { class: 'who', text: names(a.players.map((p) => p.id)) }), h('div', { class: 'why', text: a.desc })));
          A.fx('ding');
          await say(d.lines.awards[i], alive);
          await wait(500, alive);
        }
        await wait(1200, alive);
        if (d.coal.length && alive()) {
          stage.replaceChildren(h('div', 'center',
            h('p', { class: 'kicker', text: 'Last place' }),
            h('div', 'coal paper', h('span', { class: 'lump', text: '🪨' }), h('div', null, h('div', { text: `A lump of coal for ${names(d.coal)}` }), h('div', { class: 'muted', style: 'font-size:.7em', text: 'Better luck next Christmas.' })))));
          A.fx('trombone');
          await wait(1800, alive);
          await say(d.lines.coal, alive);
          await wait(800, alive);
        }
        if (!alive()) return;
        stage.replaceChildren(h('div', 'center', h('h1', { class: 'display big-title', text: 'And the winner is…' })));
        A.fx('drumroll', 2);
        await wait(2300, alive);
        const w = d.winners.map(P);
        const lead = w[0] || { name: '?', avatar: '⭐', color: '#fff' };
        stage.replaceChildren(h('div', 'center',
          h('div', 'winner', h('div', { class: 'star', text: '⭐' }), av(lead), h('h1', { class: `display ${names(d.winners).length > 16 ? 'long' : ''}`, text: names(d.winners) }),
            h('p', { class: 'lede', text: `${d.winners.length > 1 ? 'win' : 'wins'} ${d.summary ? `North Pole Party ${d.summary}` : `the star on top of the tree with ${d.ranking[0].score.toLocaleString()} points`}` })),
          h('div', 'final-actions',
            h('button', { class: 'btn btn-big', onclick: () => socket.emit('host:lobby') }, 'Play again'))));
        A.fx('fanfare');
        FX.confetti($('#confetti'));
        A.music('finale');
        await say(d.lines.winner, alive);
        await wait(1500, alive);
        await say(d.lines.outro, alive);
      })();
    },
  };

  // ───────────── host controls ─────────────
  function setupControls() {
    const nav = $('#controls');
    let confirmLobby = null;
    const btn = (id, label, key, fn) => h('button', { id, onclick: fn, title: key ? `Shortcut: ${key}` : null }, label, key ? h('kbd', { text: key }) : null);
    nav.replaceChildren(
      btn('ctlSkip', 'Skip', 'N', () => socket.emit('host:skip')),
      btn('ctlMute', 'Sound on', 'M', () => toggleMute()),
      btn('ctlLobby', 'Back to lobby', null, (e) => {
        const b = e.currentTarget;
        if (confirmLobby) {
          clearTimeout(confirmLobby);
          confirmLobby = null;
          b.classList.remove('confirm');
          b.firstChild.textContent = 'Back to lobby';
          socket.emit('host:lobby');
        } else {
          b.classList.add('confirm');
          b.firstChild.textContent = 'Click again to end the game';
          confirmLobby = setTimeout(() => { confirmLobby = null; b.classList.remove('confirm'); b.firstChild.textContent = 'Back to lobby'; }, 3500);
        }
      }));
    nav.hidden = false;
    let idle;
    const wake = () => {
      nav.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => nav.classList.add('idle'), 3500);
    };
    addEventListener('mousemove', wake);
    wake();
    addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      if (e.key === 'n' || e.key === 'N') socket.emit('host:skip');
      else if (e.key === 'm' || e.key === 'M') toggleMute();
    });
  }
  function togglePause() {
    if (!S || S.phase === 'lobby' || S.phase === 'final') return;
    socket.emit('host:pause', { on: !paused });
  }
  function toggleMute() {
    const m = !A.muted;
    A.setMuted(m);
    N.setMuted(m);
    $('#ctlMute').firstChild.textContent = m ? 'Sound off' : 'Sound on';
  }
  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  // Shared with board-host.js (the board game screens)
  window.HostKit = {
    PHASES, h, av, P, names, say, wait, sleep, ready, done, stamp, withBlank, flash, countUp, socket, A, N,
    get S() { return S; },
    get skew() { return skew; },
    get paused() { return paused; },
    stage,
  };

  FX.snow($('#snow'));
  // For troubleshooting from the browser console
  window.__naughty = { get state() { return S; }, get session() { return session; } };
})();
