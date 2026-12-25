'use strict';
// One game room: players, settings, and the whole game flow.
// The flow is written as an async script (runGame) that awaits each phase.
// Input phases end when everyone has answered or the timer runs out.
// Show phases (reveals, scores) end when the TV says it's done animating.

const { loadAll, findPerson } = require('./content');
const LINES = require('./lines');
const history = require('./history');
const { clean, normalize, sameAnswer, matchesTruth, shuffle, pick, listNames, fill } = require('./text');

const FAST = process.env.FAST === '1';
const MAX_PLAYERS = 10;
const MIN_PLAYERS = 3;

const AVATARS = ['🎅', '🤶', '🦌', '⛄', '🧝', '🐧', '🍪', '🎁', '🎄', '⭐', '🔔', '🧦', '🐻‍❄️', '🍭', '❄️', '🕯️'];
const COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#7b2cbf', '#3a86ff', '#ff006e', '#06d6a0', '#ffbe0b', '#8d6e63', '#ef476f'];

const ROUNDS = {
  naughty: { title: 'The Naughty List', icon: '📜', mult: 1, tagline: "Who's most likely to...?" },
  files: { title: 'Secret Files', icon: '🗂️', mult: 1, tagline: 'Lie about each other. Find the truth.' },
  quips: { title: 'Jingle Quips', icon: '🎤', mult: 1.5, tagline: 'Funniest answer wins' },
  sketch: { title: 'Sketchy Santa', icon: '🎨', mult: 2, tagline: 'Draw it. Fake it. Guess it.' },
};
const ROUND_ORDER = ['naughty', 'files', 'quips', 'sketch'];

const LENGTHS = {
  quick: { naughty: 4, files: 4, intake: 2, label: 'Quick (~20 min)' },
  standard: { naughty: 5, files: 6, intake: 3, label: 'Standard (~35 min)' },
  long: { naughty: 7, files: 10, intake: 3, label: 'Long (~50 min)' },
};

// Seconds for each input phase (multiplied by the timer setting)
const TIMES = {
  intake: 150, 'naughty-vote': 25, 'files-write': 50, 'files-pick': 25,
  'quips-write': 100, 'quips-vote': 20, 'sketch-draw': 90, 'sketch-write': 45, 'sketch-pick': 25,
  'board-turn': 30, 'board-fork': 15, 'board-star': 20, 'board-vote': 20, 'board-pick': 20, 'board-quiz': 20,
};
const MODES = {
  quiz: { title: 'The Naughty List', icon: '📜', blurb: 'Party quiz about each other. 4 rounds.', min: 3 },
  board: { title: 'North Pole Party', icon: '🛷', blurb: 'Board game with dice, stars and minigames.', min: 2 },
};
const TIMER_MULT = { normal: 1, relaxed: 1.6, off: null };
// Longest a show phase can run if the TV never reports back
const SHOW_FALLBACK = { 'round-intro': 45, 'naughty-reveal': 45, 'files-reveal': 120, 'quips-reveal': 45, 'sketch-reveal': 120, scores: 45 };

const POINTS = { crowd: 100, truth: 500, fool: 250, reputation: 150, artist: 250, quipVote: 100, sweep: 250 };

class Abort extends Error {}

const ms = (sec) => (FAST ? Math.min(sec * 1000, 1200) : sec * 1000);
const token = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

class Room {
  constructor(code, io, onEmpty) {
    this.code = code;
    this.io = io;
    this.onEmpty = onEmpty;
    this.hostToken = token();
    this.players = new Map();
    this.hostSockets = new Set();
    this.settings = {
      mode: 'quiz',
      rounds: { naughty: true, files: true, quips: true, sketch: true },
      length: 'standard',
      timer: 'normal',
    };
    this.board = null;
    this.mg = null;
    this.gen = 0;
    this.phaseSeq = 0;
    this.paused = false;
    this.st = { name: 'lobby', id: 0, data: {}, input: false };
    this.content = loadAll();
    this.lastActive = Date.now();
    this.usedBanter = new Set();
    this.lobbyTimers = new Map();
  }

  // ───────────────────────────── connections ─────────────────────────────

  hostJoin(socket) {
    this.hostSockets.add(socket.id);
    socket.join(`host:${this.code}`);
    this.touch();
    // A phase waiting on the TV that was opened while no TV was connected
    this.sync();
  }

  hostLeave(socket) {
    this.hostSockets.delete(socket.id);
  }

  get hostConnected() {
    return this.hostSockets.size > 0;
  }

  playerJoin(socket, { name, avatar, token: tok }) {
    this.touch();
    // 1) Same phone coming back
    let p = tok ? [...this.players.values()].find((x) => x.token === tok) : null;
    if (!p) {
      const cleanName = clean(name, 14);
      if (!cleanName || !normalize(cleanName).replace(/ /g, '')) return { ok: false, error: 'Type your name first.' };
      // 2) Same name, but their old phone is gone: let them take the seat back
      const sameName = [...this.players.values()].find((x) => normalize(x.name) === normalize(cleanName));
      if (sameName && sameName.connected) return { ok: false, error: `Someone named ${sameName.name} is already playing. Try a nickname.` };
      if (sameName) p = sameName;
      else {
        if (this.players.size >= MAX_PLAYERS) return { ok: false, error: `This room is full (${MAX_PLAYERS} players max).` };
        p = this.addPlayer(cleanName, avatar);
      }
    }
    if (p.socketId && p.socketId !== socket.id) {
      const old = this.io.sockets.sockets.get(p.socketId);
      if (old) old.emit('p:kicked', { reason: 'You opened the game on another screen.' });
    }
    p.socketId = socket.id;
    p.connected = true;
    clearTimeout(this.lobbyTimers.get(p.id));
    socket.data.playerId = p.id;
    socket.data.code = this.code;
    socket.join(`room:${this.code}`);
    this.ensureVip();
    this.sync();
    this.checkComplete();
    return { ok: true, token: p.token, playerId: p.id };
  }

  addPlayer(name, avatar) {
    const used = new Set([...this.players.values()].map((x) => x.avatar));
    const av = AVATARS.includes(avatar) && !used.has(avatar) ? avatar : AVATARS.find((a) => !used.has(a)) || '🎄';
    const usedColors = new Set([...this.players.values()].map((x) => x.color));
    const color = COLORS.find((c) => !usedColors.has(c)) || pick(COLORS);
    const person = findPerson(this.content, name);
    const p = {
      id: 'p' + Math.random().toString(36).slice(2, 8),
      token: token(),
      name,
      avatar: av,
      color,
      person,
      score: 0,
      lastScore: 0,
      connected: true,
      socketId: null,
      joinedAt: Date.now(),
      vip: false,
      intake: { qids: [], answers: {}, swaps: 0 },
      stats: emptyStats(),
    };
    this.players.set(p.id, p);
    const line = person && person.greetings.length ? pick(person.greetings) : fill(pick(LINES.join), { name });
    this.hostEvent('greet', { playerId: p.id, line });
    // Someone who joins mid-game gets intake questions if there's still time to use them
    if (this.st.name === 'intake') this.assignIntake(p);
    if (this.board) this.initBoardPlayer(p);
    return p;
  }

  playerLeave(socket) {
    const p = this.players.get(socket.data.playerId);
    if (!p || p.socketId !== socket.id) return;
    p.connected = false;
    p.socketId = null;
    if (this.st.name === 'lobby') {
      // Give them a minute to come back (phone locked, page refresh), then free the seat
      clearTimeout(this.lobbyTimers.get(p.id));
      this.lobbyTimers.set(p.id, setTimeout(() => {
        if (!p.connected && this.st.name === 'lobby') {
          this.players.delete(p.id);
          this.ensureVip();
          this.sync();
        }
      }, FAST ? 500 : 60000));
    }
    this.ensureVip();
    this.sync();
    this.checkComplete();
  }

  kick(playerId) {
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.socketId) {
      const s = this.io.sockets.sockets.get(p.socketId);
      if (s) {
        s.emit('p:kicked', { reason: 'The host removed you from the game.' });
        s.leave(`room:${this.code}`);
        s.data.playerId = null;
      }
    }
    this.players.delete(playerId);
    if (this.st.participants) this.st.participants = this.st.participants.filter((id) => id !== playerId);
    this.ensureVip();
    this.sync();
    this.checkComplete();
  }

  ensureVip() {
    const list = [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt);
    const current = list.find((p) => p.vip && p.connected);
    if (current) return;
    list.forEach((p) => (p.vip = false));
    const next = list.find((p) => p.connected);
    if (next) next.vip = true;
  }

  touch() {
    this.lastActive = Date.now();
  }

  hostEvent(type, payload) {
    this.io.to(`host:${this.code}`).emit('host:event', { type, ...payload });
  }

  // ───────────────────────────── settings & control ─────────────────────────────

  updateSettings(s) {
    if (this.st.name !== 'lobby' || !s || typeof s !== 'object') return;
    const st = this.settings;
    if (s.rounds && typeof s.rounds === 'object') {
      for (const r of ROUND_ORDER) if (typeof s.rounds[r] === 'boolean') st.rounds[r] = s.rounds[r];
      if (!ROUND_ORDER.some((r) => st.rounds[r])) st.rounds.naughty = true;
    }
    if (LENGTHS[s.length]) st.length = s.length;
    if (MODES[s.mode]) st.mode = s.mode;
    if (s.timer in TIMER_MULT) st.timer = s.timer;
    this.sync();
  }

  canStart() {
    const n = [...this.players.values()].filter((p) => p.connected).length;
    const min = MODES[this.settings.mode].min;
    if (n < min) return `Need at least ${min} players (${n} so far).`;
    return null;
  }

  start() {
    if (this.st.name !== 'lobby') return { ok: false, error: 'The game already started.' };
    const err = this.canStart();
    if (err) return { ok: false, error: err };
    this.content = loadAll();
    if (this.content.problems.length) console.log('⚠️  Content problems (these items were skipped):\n   ' + this.content.problems.join('\n   '));
    for (const p of this.players.values()) {
      p.person = findPerson(this.content, p.name);
      p.score = 0;
      p.lastScore = 0;
      p.stats = emptyStats();
      p.intake = { qids: [], answers: {}, swaps: 0 };
      p.b = null;
    }
    this.board = null;
    this.mg = null;
    this.usedBanter.clear();
    this.gen++;
    this.paused = false;
    this.runGame(this.gen);
    return { ok: true };
  }

  toLobby() {
    this.gen++;
    this.clearTimers();
    const pending = this.resolvePhase;
    this.resolvePhase = null;
    if (pending) pending('abort');
    this.paused = false;
    this.phaseSeq++;
    this.st = { name: 'lobby', id: this.phaseSeq, data: {}, input: false };
    this.board = null;
    this.mg = null;
    for (const p of this.players.values()) {
      if (!p.connected) this.players.delete(p.id);
    }
    this.ensureVip();
    this.sync();
  }

  skip() {
    if (this.paused) this.setPaused(false);
    if (this.resolvePhase) this.resolvePhase('skip');
  }

  setPaused(on) {
    if (on === this.paused || this.st.name === 'lobby' || this.st.name === 'final') return;
    this.paused = on;
    if (on) {
      this.st.remaining = this.st.deadline ? Math.max(0, this.st.deadline - Date.now()) : null;
      this.st.fallbackRemaining = this.st.fallbackAt ? Math.max(0, this.st.fallbackAt - Date.now()) : null;
      this.clearTimers();
    } else {
      if (this.st.remaining != null) this.armTimer(this.st.remaining);
      if (this.st.fallbackRemaining != null) this.armFallback(this.st.fallbackRemaining);
      if (this.st.input && !this.st.hostReady) this.armReadyFallback();
      this.st.remaining = null;
      this.st.fallbackRemaining = null;
      this.checkComplete();
    }
    this.sync();
  }

  // The TV finished reading the question out loud
  hostReady(phaseId) {
    if (phaseId !== this.st.id || !this.st.input || this.st.hostReady) return;
    this.st.hostReady = true;
    clearTimeout(this.readyTimer);
    this.checkComplete();
  }

  // The TV finished a reveal / scoreboard
  hostDone(phaseId) {
    if (phaseId !== this.st.id || this.st.input || this.paused) return;
    if (this.resolvePhase) this.resolvePhase('done');
  }

  // ───────────────────────────── phase machinery ─────────────────────────────

  clearTimers() {
    clearTimeout(this.timer);
    clearTimeout(this.fallbackTimer);
    clearTimeout(this.readyTimer);
    clearTimeout(this.hurryTimer);
  }

  armTimer(msLeft) {
    clearTimeout(this.timer);
    this.st.deadline = Date.now() + msLeft;
    this.timer = setTimeout(() => this.resolvePhase && this.resolvePhase('time'), msLeft);
  }

  armFallback(msLeft) {
    clearTimeout(this.fallbackTimer);
    this.st.fallbackAt = Date.now() + msLeft;
    this.fallbackTimer = setTimeout(() => this.resolvePhase && this.resolvePhase('fallback'), msLeft);
  }

  armReadyFallback() {
    clearTimeout(this.readyTimer);
    this.readyTimer = setTimeout(() => {
      this.st.hostReady = true;
      this.checkComplete();
    }, FAST ? 50 : 20000);
  }

  /**
   * Runs one phase and resolves when it ends.
   * opts.input: players answer during it. opts.participants: who's expected to answer.
   * opts.complete(): true when everyone expected has answered.
   */
  phase(name, data, opts = {}) {
    const gen = this.gen;
    if (gen !== this.runningGen) throw new Abort();
    this.clearTimers();
    return new Promise((resolve, reject) => {
      const id = ++this.phaseSeq;
      this.st = {
        name,
        id,
        data: data || {},
        input: !!opts.input,
        participants: opts.participants || [],
        subs: {},
        hostReady: !opts.input || !this.hostConnected || FAST,
        complete: opts.complete || null,
        deadline: null,
        startedAt: Date.now(),
      };
      this.resolvePhase = (reason) => {
        if (this.st.id !== id) return;
        this.resolvePhase = null;
        this.clearTimers();
        this.st.endedBy = reason;
        if (gen !== this.gen) reject(new Abort());
        else resolve(reason);
      };
      if (opts.input) {
        const mult = TIMER_MULT[this.settings.timer];
        const base = TIMES[name] || 30;
        let total = mult == null ? (FAST ? 1200 : 10 * 60 * 1000) : ms(base * mult);
        this.st.hideTimer = mult == null;
        if (opts.durationMs) {
          total = FAST ? Math.min(opts.durationMs, 1500) : opts.durationMs;
          this.st.hideTimer = !!opts.hideTimer;
        }
        this.st.totalMs = total;
        this.armTimer(total);
        if (!this.st.hostReady) this.armReadyFallback();
      } else if (name !== 'final') {
        this.armFallback(this.hostConnected && !FAST ? (SHOW_FALLBACK[name] || 45) * 1000 : FAST ? 150 : 4000);
      }
      if (opts.onStart) opts.onStart();
      this.sync();
      this.checkComplete();
    });
  }

  checkComplete() {
    const st = this.st;
    if (!st.input || !st.complete || !this.resolvePhase || this.paused) return;
    if (!st.hostReady) return;
    const expected = st.participants.map((id) => this.players.get(id)).filter((p) => p && p.connected);
    if (expected.length === 0 && st.participants.length > 0) return; // everyone dropped: wait for the timer
    if (st.complete(expected)) {
      const id = st.id;
      clearTimeout(this.timer);
      setTimeout(() => {
        if (this.st.id === id && this.resolvePhase) this.resolvePhase('all-in');
      }, FAST ? 10 : 700);
    }
  }

  // Coalesces rapid updates (minigame taps) into at most 5 syncs a second
  scheduleSync() {
    if (this.syncTimer) return;
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.sync();
    }, 200);
  }

  sync() {
    clearTimeout(this.syncTimer);
    this.syncTimer = null;
    this.touch();
    const host = this.hostView();
    this.io.to(`host:${this.code}`).emit('host:state', host);
    for (const p of this.players.values()) {
      if (p.socketId) this.io.to(p.socketId).emit('p:state', this.playerView(p));
    }
  }

  // ───────────────────────────── the game ─────────────────────────────

  async runGame(gen) {
    this.runningGen = gen;
    if (this.settings.mode === 'board') {
      try {
        await this.runBoardGame();
      } catch (err) {
        if (err instanceof Abort) return;
        console.error('Game error:', err);
        this.toLobby();
      }
      return;
    }
    try {
      const rounds = ROUND_ORDER.filter((r) => this.settings.rounds[r]);
      if (rounds.includes('files')) await this.doIntake();
      for (let i = 0; i < rounds.length; i++) {
        const r = rounds[i];
        const info = ROUNDS[r];
        const label = rounds.length > 1 && i === rounds.length - 1 ? 'Final round' : `Round ${['one', 'two', 'three', 'four'][i]}`;
        await this.phase('round-intro', {
          round: r,
          title: info.title,
          icon: info.icon,
          tagline: info.tagline,
          number: i + 1,
          total: rounds.length,
          mult: info.mult,
          lines: [`${label}: ${info.title}!`, pick(LINES.roundIntro[r])],
        });
        if (r === 'naughty') await this.roundNaughty(info.mult);
        if (r === 'files') await this.roundFiles(info.mult);
        if (r === 'quips') await this.roundQuips(info.mult);
        if (r === 'sketch') await this.roundSketch(info.mult);
        await this.showScores(i === rounds.length - 1);
      }
      await this.finale();
    } catch (err) {
      if (err instanceof Abort) return;
      console.error('Game error:', err);
      this.toLobby();
    }
  }

  activeIds() {
    return [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt).map((p) => p.id);
  }

  name(id) {
    const p = this.players.get(id);
    return p ? p.name : 'Someone';
  }

  // Replaces {player} with a random player's name, avoiding the people in `avoid`
  fillPlayer(text, avoid = []) {
    if (!text.includes('{player}')) return text;
    const all = [...this.players.values()];
    const pool = all.filter((p) => !avoid.includes(p.id));
    const who = pick(pool.length ? pool : all);
    return text.replace(/\{player\}/g, who ? who.name : 'Santa');
  }

  presentNames() {
    return new Set([...this.players.values()].flatMap((p) => [normalize(p.name), p.person ? normalize(p.person.name) : null]).filter(Boolean));
  }

  addPoints(id, pts, stat, n = 1) {
    const p = this.players.get(id);
    if (!p) return 0;
    const v = Math.round(pts);
    p.score += v;
    if (stat) p.stats[stat] += n;
    return v;
  }

  // ── Intake: everyone fills in their "Secret File" ──

  assignIntake(p) {
    const per = LENGTHS[this.settings.length].intake;
    const taken = new Set([...this.players.values()].flatMap((x) => x.intake.qids));
    // Questions not asked in recent games come first
    const pool = history.freshFirst('intake', shuffle(this.content.intake), (q) => q.id);
    const fresh = pool.filter((q) => !taken.has(q.id));
    const chosen = [...fresh, ...pool.filter((q) => taken.has(q.id))].slice(0, per);
    p.intake = { qids: chosen.map((q) => q.id), answers: {}, swaps: 0 };
    history.use('intake', p.intake.qids);
  }

  async doIntake() {
    for (const p of this.players.values()) this.assignIntake(p);
    const title = this.content.familyName ? `the ${this.content.familyName} Family Christmas edition of The Naughty List` : 'The Naughty List';
    await this.phase('intake', {
      lines: LINES.intakeIntro.map((l) => fill(l, { title })),
      hurry: LINES.intakeHurry[0],
    }, {
      input: true,
      participants: this.activeIds(),
      complete: (expected) => expected.every((p) => p.intake.qids.every((q) => p.intake.answers[q])),
    });
  }

  intakeAnswer(p, qid, text) {
    if (this.st.name !== 'intake') return { ok: false, error: 'Too late for that one.' };
    if (!p.intake.qids.includes(qid)) return { ok: false, error: 'That question expired.' };
    const t = clean(text, 45);
    if (!t) return { ok: false, error: 'Type an answer first.' };
    p.intake.answers[qid] = t;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  intakeSwap(p, qid) {
    if (this.st.name !== 'intake') return { ok: false };
    const idx = p.intake.qids.indexOf(qid);
    if (idx < 0 || p.intake.answers[qid]) return { ok: false };
    if (p.intake.swaps >= 3) return { ok: false, error: 'No more swaps. Santa needs an answer.' };
    const taken = new Set([...this.players.values()].flatMap((x) => x.intake.qids));
    const options = this.content.intake.filter((q) => !taken.has(q.id));
    const next = pick(options.length ? options : this.content.intake.filter((q) => !p.intake.qids.includes(q.id)));
    if (!next) return { ok: false };
    p.intake.qids[idx] = next.id;
    p.intake.swaps++;
    this.sync();
    return { ok: true };
  }

  // ── Round 1: The Naughty List (who's most likely to...) ──

  async roundNaughty(mult) {
    const count = LENGTHS[this.settings.length].naughty;
    const present = this.presentNames();
    const eligible = this.content.naughty.filter((q) => q.requires.every((r) => present.has(normalize(r))));
    const fam = history.freshFirst('naughty', shuffle(eligible.filter((q) => q.family)), (q) => q.text);
    const gen = history.freshFirst('naughty', shuffle(eligible.filter((q) => !q.family)), (q) => q.text);
    // About half family questions (when there are enough), mixed in
    const famCount = Math.min(fam.length, Math.ceil(count / 2));
    const qs = shuffle([...fam.slice(0, famCount), ...gen.slice(0, count - famCount)]);
    history.use('naughty', qs.map((q) => q.text));

    for (let i = 0; i < qs.length; i++) {
      const question = this.fillPlayer(qs[i].text);
      const voters = this.activeIds();
      const options = this.activeIds().map((id) => this.publicPlayer(this.players.get(id)));
      await this.phase('naughty-vote', { question, idx: i + 1, total: qs.length, options, lines: [question] }, {
        input: true,
        participants: voters,
        complete: (expected) => expected.every((p) => this.st.subs[p.id]),
      });
      const votes = { ...this.st.subs };
      const tally = {};
      for (const [voter, target] of Object.entries(votes)) {
        if (!this.players.has(target)) continue;
        (tally[target] = tally[target] || []).push(voter);
      }
      const counts = Object.entries(tally).map(([id, vs]) => ({ id, votes: vs.length, voters: vs })).sort((a, b) => b.votes - a.votes);
      const lines = [];
      const points = {};
      let top = [];
      if (!counts.length) {
        lines.push(pick(LINES.naughty.noVotes));
      } else {
        const max = counts[0].votes;
        top = counts.filter((c) => c.votes === max).map((c) => c.id);
        const totalVotes = Object.keys(votes).length;
        if (top.length === 1) {
          const p = this.players.get(top[0]);
          if (max === totalVotes && totalVotes >= 3) lines.push(fill(pick(LINES.naughty.unanimous), { name: p.name }));
          else lines.push(fill(pick(LINES.naughty.single), { name: p.name }));
          if (votes[p.id] === p.id) lines.push(fill(pick(LINES.naughty.selfVote), { name: p.name }));
          lines.push(p.person && p.person.roasts.length ? pick(p.person.roasts) : `${p.name}, ${lowerFirst(pick(LINES.naughty.roast))}`);
        } else {
          lines.push(fill(pick(LINES.naughty.tie), { names: listNames(top.map((id) => this.name(id))) }));
        }
        top.forEach((id) => this.players.get(id) && this.players.get(id).stats.naughty++);
        for (const [voter, target] of Object.entries(votes)) {
          if (top.includes(target)) points[voter] = this.addPoints(voter, POINTS.crowd * mult);
        }
      }
      await this.phase('naughty-reveal', { question, counts, top, points, lines, idx: i + 1, total: qs.length });
    }
  }

  vote(p, targetId) {
    if (this.st.name !== 'naughty-vote' || !this.st.participants.includes(p.id)) return { ok: false, error: 'Voting is closed.' };
    if (!this.players.has(targetId)) return { ok: false, error: "That player isn't here." };
    this.st.subs[p.id] = targetId;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  // ── Bluffing engine, shared by Secret Files and Sketchy Santa ──

  async runBluff({ kind, subjectId, question, sayQuestion, truth, alts, decoys, mult, drawing, idx, total, lead }) {
    const writers = this.activeIds().filter((id) => id !== subjectId);
    if (writers.length === 0) return;
    const writePhase = kind === 'files' ? 'files-write' : 'sketch-write';
    const pickPhase = kind === 'files' ? 'files-pick' : 'sketch-pick';
    const revealPhase = kind === 'files' ? 'files-reveal' : 'sketch-reveal';
    const subjectName = subjectId ? this.name(subjectId) : null;
    const subject = subjectId ? this.publicPlayer(this.players.get(subjectId)) : null;

    await this.phase(writePhase, { question, subject, drawing, idx, total, lines: [...lead, ...(sayQuestion ? [sayQuestion] : [])] }, {
      input: true,
      participants: writers,
      complete: (expected) => expected.every((p) => this.st.subs[p.id]),
      onStart: () => (this.st.truth = { truth, alts }),
    });
    const lieSubs = { ...this.st.subs };

    // Merge identical lies, add the truth, pad with house decoys
    const lies = [];
    for (const [author, text] of Object.entries(lieSubs)) {
      const same = lies.find((l) => sameAnswer(l.text, text));
      if (same) same.authors.push(author);
      else lies.push({ text, authors: [author] });
    }
    let choices = lies.map((l) => ({ text: l.text, kind: 'lie', authors: l.authors }));
    choices.push({ text: truth, kind: 'truth', authors: [] });
    const minChoices = Math.min(5, Math.max(4, writers.length + 1));
    for (const d of shuffle(decoys)) {
      if (choices.length >= minChoices) break;
      if (choices.some((c) => sameAnswer(c.text, d)) || matchesTruth(d, truth, alts)) continue;
      choices.push({ text: d, kind: 'house', authors: [] });
    }
    choices = shuffle(choices).map((c, i) => ({ ...c, id: 'c' + i }));

    await this.phase(pickPhase, {
      question, subject, drawing, idx, total,
      choices: choices.map((c) => ({ id: c.id, text: c.text })),
      lines: [pick(kind === 'files' ? LINES.files.pick : LINES.sketch.pick)],
    }, {
      input: true,
      participants: writers,
      complete: (expected) => expected.every((p) => this.st.subs[p.id]),
      onStart: () => (this.st.choiceMeta = choices),
    });
    const picks = { ...this.st.subs };

    // Score it
    const points = {};
    const add = (id, v, stat, n) => (points[id] = (points[id] || 0) + this.addPoints(id, v, stat, n));
    const steps = [];
    const pickersOf = (cid) => Object.entries(picks).filter(([, c]) => c === cid).map(([pid]) => pid);
    const L = kind === 'files' ? LINES.files : LINES.sketch;
    const lieLines = LINES.files;

    for (const c of choices.filter((c) => c.kind !== 'truth')) {
      const pickers = pickersOf(c.id);
      if (!pickers.length) continue;
      pickers.forEach((id) => this.players.get(id) && this.players.get(id).stats.gullible++);
      let line;
      if (c.kind === 'house') {
        line = fill(pick(lieLines.house), { pickers: listNames(pickers.map((id) => this.name(id))), answer: c.text });
      } else {
        for (const a of c.authors) add(a, POINTS.fool * mult * pickers.length, 'fooled', pickers.length);
        line = fill(pick(lieLines.lie), {
          pickers: listNames(pickers.map((id) => this.name(id))),
          answer: c.text,
          authors: listNames(c.authors.map((id) => this.name(id))),
        });
      }
      steps.push({ id: c.id, text: c.text, kind: c.kind, authors: c.authors, pickers, line });
    }
    steps.sort((a, b) => a.pickers.length - b.pickers.length);

    const truthChoice = choices.find((c) => c.kind === 'truth');
    const finders = pickersOf(truthChoice.id);
    finders.forEach((id) => add(id, POINTS.truth * mult, 'truths'));
    if (subjectId && finders.length) {
      add(subjectId, (kind === 'files' ? POINTS.reputation : POINTS.artist) * mult * finders.length, kind === 'sketch' ? 'sketchHits' : null, finders.length);
    }
    const vars = { subject: subjectName, artist: subjectName, answer: truth, pickers: listNames(finders.map((id) => this.name(id))) };
    const truthLines = [fill(pick(L.truth), vars)];
    const voters = Object.keys(picks).length;
    const noSubject = !subjectId;
    if (!finders.length) truthLines.push(fill(pick(noSubject ? LINES.files.truthNobodyFamily : L.truthNobody), vars));
    else if (finders.length === voters && voters >= 2) truthLines.push(fill(pick(noSubject ? LINES.files.truthEveryoneFamily : L.truthEveryone), vars));
    else truthLines.push(fill(pick(LINES.files.truthFound), vars));
    steps.push({ id: truthChoice.id, text: truth, kind: 'truth', authors: [], pickers: finders, line: truthLines.join(' ') });

    const story = kind === 'files' && subjectId ? fill(pick(LINES.files.story), { subject: subjectName }) : null;
    const all = choices.map((c) => ({ id: c.id, text: c.text, kind: c.kind, authors: c.authors }));
    await this.phase(revealPhase, { question, subject, drawing, idx, total, steps, all, points, story });
  }

  submitLie(p, text) {
    const phases = ['files-write', 'sketch-write'];
    if (!phases.includes(this.st.name) || !this.st.participants.includes(p.id)) return { ok: false, error: 'Too late!' };
    const t = clean(text, 45);
    if (!t) return { ok: false, error: 'Type something first.' };
    const { truth, alts } = this.st.truth || {};
    if (truth && matchesTruth(t, truth, alts)) {
      return { ok: false, truth: true, error: this.st.name === 'files-write' ? "That's actually the truth! Nice. Now write a LIE." : "That's the real title! Great guess. Now write a FAKE one." };
    }
    this.st.subs[p.id] = t;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  submitPick(p, choiceId) {
    if (!['files-pick', 'sketch-pick'].includes(this.st.name) || !this.st.participants.includes(p.id)) return { ok: false, error: 'Too late!' };
    const c = (this.st.choiceMeta || []).find((x) => x.id === choiceId);
    if (!c) return { ok: false, error: "That's not an option." };
    if (c.authors.includes(p.id)) return { ok: false, error: "You can't pick your own lie!" };
    this.st.subs[p.id] = choiceId;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  // ── Round 2: Secret Files (lies about each other) ──

  async roundFiles(mult) {
    const cap = LENGTHS[this.settings.length].files;
    const byPlayer = [];
    for (const id of shuffle(this.activeIds())) {
      const p = this.players.get(id);
      const items = shuffle(p.intake.qids.filter((q) => p.intake.answers[q]).map((qid) => {
        const q = this.content.intake.find((x) => x.id === qid);
        return q ? { subjectId: id, question: fill(q.them, { name: p.name }), truth: p.intake.answers[qid], alts: [], decoys: q.decoys } : null;
      }).filter(Boolean));
      if (items.length) byPlayer.push(items);
    }
    // One question per person, round-robin, until we hit the cap
    const queue = [];
    while (queue.length < cap && byPlayer.some((l) => l.length)) {
      for (const list of byPlayer) if (list.length && queue.length < cap) queue.push(list.shift());
    }
    // Family facts from family.json about someone here (or someone who isn't playing, like the dog)
    const players = [...this.players.values()];
    const facts = shuffle(this.content.facts).map((f) => {
      const who = f.about ? players.find((p) => [normalize(p.name), p.person && normalize(p.person.name)].includes(normalize(f.about))) : null;
      const aboutKnownPerson = f.about && this.content.people.some((pp) => normalize(pp.name) === normalize(f.about));
      if (f.about && !who && !aboutKnownPerson) return null;
      return { subjectId: who ? who.id : null, question: f.them, truth: f.truth, alts: f.alts, decoys: f.decoys };
    }).filter(Boolean);
    // Up to 2 family facts, never pushing a player's own question out
    const factSlots = Math.min(facts.length, 2, Math.max(1, cap - queue.length));
    for (let i = 0; i < factSlots; i++) queue.splice(Math.min(queue.length, 1 + i * 3), 0, facts[i]);
    if (!queue.length) {
      await this.phase('round-intro', { round: 'files', title: 'Secret Files', icon: '🗂️', tagline: 'Nobody filled in their file. Suspicious.', lines: ['Nobody filled in their file. Very suspicious. Moving on.'] });
      return;
    }
    for (let i = 0; i < queue.length; i++) {
      const it = queue[i];
      const subjectName = it.subjectId ? this.name(it.subjectId) : null;
      const say = it.question.replace(/_{2,}/g, 'blank');
      const lead = subjectName ? [fill(pick(LINES.files.ask), { subject: subjectName })] : ['From the family file.'];
      const writeLine = subjectName ? fill(pick(LINES.files.write), { subject: subjectName }) : 'Everybody, write something believable.';
      await this.runBluff({
        kind: 'files', subjectId: it.subjectId, question: it.question, sayQuestion: `${say} ${writeLine}`,
        truth: it.truth, alts: it.alts, decoys: it.decoys.length ? it.decoys : ['Nobody knows', 'A llama', 'Ohio'],
        mult, idx: i + 1, total: queue.length, lead,
      });
    }
  }

  // ── Round 3: Jingle Quips (head-to-head funny answers) ──

  async roundQuips(mult) {
    const ids = shuffle(this.activeIds());
    const n = ids.length;
    if (n < 2) return;
    const fam = history.freshFirst('quips', shuffle(this.content.quips.filter((q) => q.family)), (q) => q.text);
    const gen = history.freshFirst('quips', shuffle(this.content.quips.filter((q) => !q.family)), (q) => q.text);
    const famCount = Math.min(fam.length, Math.ceil(n / 2));
    const prompts = shuffle([...fam.slice(0, famCount), ...gen.slice(0, n - famCount)]);
    while (prompts.length < n) prompts.push(pick(gen.length ? gen : fam));
    history.use('quips', prompts.map((q) => q.text));
    const matchups = prompts.map((pr, i) => {
      const authors = n === 2 ? (i === 0 ? [ids[0], ids[1]] : [ids[1], ids[0]]) : [ids[i], ids[(i + 1) % n]];
      return { prompt: this.fillPlayer(pr.text, authors), authors, answers: {} };
    }).slice(0, n === 2 ? 1 : n);
    this.quipMatchups = matchups;

    await this.phase('quips-write', { lines: [pick(LINES.quips.write)], count: matchups.length }, {
      input: true,
      participants: ids,
      complete: (expected) => expected.every((p) => matchups.filter((m) => m.authors.includes(p.id)).every((m) => m.answers[p.id])),
    });

    const order = shuffle(matchups.map((m, i) => i));
    for (let k = 0; k < order.length; k++) {
      const m = matchups[order[k]];
      const [aId, bId] = m.authors;
      const aText = m.answers[aId];
      const bText = m.answers[bId];
      const base = { prompt: m.prompt, idx: k + 1, total: order.length };
      if (!aText && !bText) {
        await this.phase('quips-reveal', { ...base, a: null, b: null, line: pick(LINES.quips.nobody), skipped: true });
        continue;
      }
      const voters = this.activeIds().filter((id) => !m.authors.includes(id));
      const a = { text: aText || null };
      const b = { text: bText || null };
      const forfeit = !aText || !bText;
      if (!forfeit) {
        await this.phase('quips-vote', { ...base, a, b, lines: [m.prompt, aText, pick(LINES.quips.or), bText] }, {
          input: true,
          participants: voters,
          complete: (expected) => expected.every((p) => this.st.subs[p.id]),
        });
      }
      const votes = forfeit ? {} : { ...this.st.subs };
      const aVotes = Object.entries(votes).filter(([, s]) => s === 'a').map(([id]) => id);
      const bVotes = Object.entries(votes).filter(([, s]) => s === 'b').map(([id]) => id);
      const points = {};
      let line;
      let sweep = false;
      let winner = null;
      if (forfeit) {
        winner = aText ? aId : bId;
        const loser = aText ? bId : aId;
        points[winner] = this.addPoints(winner, POINTS.quipVote * mult * Math.max(1, voters.length), 'quipVotes', 0);
        line = fill(pick(LINES.quips.forfeit), { winner: this.name(winner), loser: this.name(loser) });
      } else {
        points[aId] = this.addPoints(aId, POINTS.quipVote * mult * aVotes.length, 'quipVotes', aVotes.length);
        points[bId] = this.addPoints(bId, POINTS.quipVote * mult * bVotes.length, 'quipVotes', bVotes.length);
        if (aVotes.length === bVotes.length) line = pick(LINES.quips.tie);
        else {
          winner = aVotes.length > bVotes.length ? aId : bId;
          const loser = winner === aId ? bId : aId;
          const total = aVotes.length + bVotes.length;
          const wv = Math.max(aVotes.length, bVotes.length);
          if (total >= 2 && wv === total) {
            sweep = true;
            points[winner] += this.addPoints(winner, POINTS.sweep * mult);
            line = fill(pick(LINES.quips.sweep), { winner: this.name(winner), loser: this.name(loser) });
          } else line = fill(pick(LINES.quips.win), { winner: this.name(winner), loser: this.name(loser) });
        }
      }
      const pub = (id) => this.publicPlayer(this.players.get(id)) || { id, name: 'Someone', avatar: '❔', color: '#999' };
      await this.phase('quips-reveal', {
        ...base,
        a: { text: aText || '(no answer)', author: pub(aId), votes: aVotes, points: points[aId] || 0 },
        b: { text: bText || '(no answer)', author: pub(bId), votes: bVotes, points: points[bId] || 0 },
        winner, sweep, line, forfeit,
        authorsLine: fill(pick(LINES.quips.authors), { a: this.name(aId), b: this.name(bId) }),
      });
    }
  }

  quipAnswer(p, idx, text) {
    if (this.st.name !== 'quips-write') return { ok: false, error: 'Too late!' };
    const m = this.quipMatchups && this.quipMatchups[idx];
    if (!m || !m.authors.includes(p.id)) return { ok: false, error: "That's not your prompt." };
    const t = clean(text, 70);
    if (!t) return { ok: false, error: 'Type something funny first.' };
    m.answers[p.id] = t;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  safetyQuip() {
    return pick(this.content.safety);
  }

  quipVote(p, side) {
    if (this.st.name !== 'quips-vote' || !this.st.participants.includes(p.id)) return { ok: false, error: "You can't vote on this one." };
    if (side !== 'a' && side !== 'b') return { ok: false };
    this.st.subs[p.id] = side;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  // ── Round 4: Sketchy Santa (draw, fake titles, guess) ──

  async roundSketch(mult) {
    const ids = shuffle(this.activeIds());
    const fam = history.freshFirst('sketches', shuffle(this.content.sketches.filter((q) => q.family)), (q) => q.text);
    const gen = history.freshFirst('sketches', shuffle(this.content.sketches.filter((q) => !q.family)), (q) => q.text);
    const famCount = Math.min(fam.length, Math.ceil(ids.length / 2));
    const prompts = shuffle([...fam.slice(0, famCount), ...gen.slice(0, ids.length - famCount)]);
    history.use('sketches', prompts.map((q) => q.text));
    this.sketches = ids.map((id, i) => ({
      artist: id,
      prompt: this.fillPlayer((prompts[i] || pick(gen)).text, [id]),
      strokes: null,
    }));
    await this.phase('sketch-draw', { lines: [pick(LINES.sketch.draw)] }, {
      input: true,
      participants: ids,
      complete: (expected) => expected.every((p) => this.sketches.find((s) => s.artist === p.id && s.strokes)),
    });
    const done = shuffle(this.sketches.filter((s) => s.strokes && s.strokes.length));
    const empty = this.sketches.filter((s) => !s.strokes || !s.strokes.length);
    if (!done.length) {
      await this.phase('round-intro', { round: 'sketch', title: 'Sketchy Santa', icon: '🎨', tagline: 'Nobody drew anything. Wow.', lines: ['Nobody drew anything. The art world weeps.'] });
      return;
    }
    if (empty.length) {
      // A quick shout-out for anyone who drew nothing
      this.hostEvent('say', { line: fill(pick(LINES.sketch.empty), { artist: listNames(empty.map((s) => this.name(s.artist))) }) });
    }
    for (let i = 0; i < done.length; i++) {
      const s = done[i];
      const artistName = this.name(s.artist);
      await this.runBluff({
        kind: 'sketch', subjectId: s.artist, question: null, sayQuestion: null,
        truth: s.prompt, alts: [], decoys: this.content.sketchDecoys,
        mult, drawing: s.strokes, idx: i + 1, total: done.length,
        lead: [fill(pick(LINES.sketch.ask), { artist: artistName })],
      });
    }
  }

  submitDrawing(p, strokes) {
    if (this.st.name !== 'sketch-draw') return { ok: false, error: 'Too late!' };
    const s = (this.sketches || []).find((x) => x.artist === p.id);
    if (!s) return { ok: false, error: "You don't have a drawing this round." };
    const clean = sanitizeStrokes(strokes);
    if (!clean.length) return { ok: false, error: 'Draw something first!' };
    s.strokes = clean;
    this.sync();
    this.checkComplete();
    return { ok: true };
  }

  // ── Scores and the finale ──

  ranking() {
    return [...this.players.values()]
      .map((p) => ({ ...this.publicPlayer(p), score: p.score, delta: p.score - p.lastScore }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }

  async showScores(isLast) {
    const ranking = this.ranking();
    const lines = [pick(LINES.scores.intro)];
    if (ranking.length && !isLast) {
      lines.push(fill(pick(LINES.scores.leader), { name: ranking[0].name }));
      if (ranking.length > 2 && ranking[ranking.length - 1].score < ranking[0].score) lines.push(fill(pick(LINES.scores.last), { name: ranking[ranking.length - 1].name }));
      const banter = this.content.banter.filter((b) => !this.usedBanter.has(b));
      if (banter.length && Math.random() < 0.85) {
        const b = pick(banter);
        this.usedBanter.add(b);
        lines.push(b);
      }
    }
    await this.phase('scores', { ranking, lines, isLast });
    for (const p of this.players.values()) p.lastScore = p.score;
  }

  awards() {
    const defs = [
      { key: 'naughty', stat: 'naughty', title: 'Naughtiest Elf', emoji: '😈', desc: (n) => `Voted onto the Naughty List ${times(n)}` },
      { key: 'liar', stat: 'fooled', title: 'Biggest Fibber', emoji: '🤥', desc: (n) => `Fooled ${n} ${n === 1 ? 'person' : 'people'}` },
      { key: 'funny', stat: 'quipVotes', title: 'Funniest Elf', emoji: '🤣', desc: (n) => `${n} ${n === 1 ? 'vote' : 'votes'} for their jokes` },
      { key: 'gullible', stat: 'gullible', title: 'Most Gullible Gingerbread', emoji: '🍪', desc: (n) => `Fell for ${n} ${n === 1 ? 'lie' : 'lies'}` },
      { key: 'detective', stat: 'truths', title: 'Best Detective', emoji: '🔍', desc: (n) => `Found the truth ${times(n)}` },
      { key: 'picasso', stat: 'sketchHits', title: 'Picasso Award', emoji: '🖼️', desc: (n) => `${n} ${n === 1 ? 'person' : 'people'} guessed their drawing` },
    ];
    const players = [...this.players.values()];
    const out = [];
    for (const d of defs) {
      const max = Math.max(0, ...players.map((p) => p.stats[d.stat]));
      if (max < 1) continue;
      const winners = players.filter((p) => p.stats[d.stat] === max);
      if (winners.length > 3) continue;
      out.push({ key: d.key, title: d.title, emoji: d.emoji, desc: d.desc(max), players: winners.map((p) => this.publicPlayer(p)) });
    }
    return out.slice(0, 5);
  }

  async finale() {
    const ranking = this.ranking();
    const top = ranking.length ? ranking[0].score : 0;
    const winners = ranking.filter((r) => r.score === top);
    const bottom = ranking.length ? ranking[ranking.length - 1].score : 0;
    const coal = ranking.length > 2 && bottom < top ? ranking.filter((r) => r.score === bottom) : [];
    const awards = this.awards();
    const lines = {
      intro: pick(LINES.final.intro),
      awards: awards.map((a) => fill(pick(LINES.final.award), { award: a.title, name: listNames(a.players.map((p) => p.name)) })),
      coal: coal.length ? fill(pick(LINES.final.coal), { name: listNames(coal.map((c) => c.name)) }) : null,
      winner: fill(pick(LINES.final.winner), { name: listNames(winners.map((w) => w.name)) }),
      outro: fill(pick(LINES.final.outro), { name: pick(ranking).name }),
    };
    await this.phase('final', { ranking, winners: winners.map((w) => w.id), coal: coal.map((c) => c.id), awards, lines });
  }

  // ───────────────────────────── views ─────────────────────────────

  publicPlayer(p) {
    if (!p) return null;
    return { id: p.id, name: p.name, avatar: p.avatar, color: p.color };
  }

  submittedIds() {
    const st = this.st;
    const ids = new Set(Object.keys(st.subs || {}));
    if (st.name === 'intake') {
      for (const p of this.players.values()) if (p.intake.qids.length && p.intake.qids.every((q) => p.intake.answers[q])) ids.add(p.id);
    }
    if (st.name === 'quips-write' && this.quipMatchups) {
      for (const p of this.players.values()) {
        const mine = this.quipMatchups.filter((m) => m.authors.includes(p.id));
        if (mine.length && mine.every((m) => m.answers[p.id])) ids.add(p.id);
      }
    }
    if (st.name === 'sketch-draw' && this.sketches) {
      for (const s of this.sketches) if (s.strokes) ids.add(s.artist);
    }
    return [...ids];
  }

  timing() {
    return {
      deadline: this.paused ? null : this.st.deadline || null,
      remaining: this.paused ? this.st.remaining : null,
      duration: this.st.totalMs || null,
      hideTimer: !!this.st.hideTimer,
      now: Date.now(),
    };
  }

  loadAll() { return loadAll(); }

  hostView() {
    const st = this.st;
    let data = st.data;
    if (st.name === 'intake') {
      data = {
        ...data,
        progress: [...this.players.values()].map((p) => ({ id: p.id, done: Object.keys(p.intake.answers).length, total: p.intake.qids.length })),
      };
    }
    if (st.name === 'mg-play') data = { ...data, ...this.mgLiveView() };
    return {
      code: this.code,
      phase: st.name,
      phaseId: st.id,
      input: st.input,
      hostReady: st.hostReady,
      paused: this.paused,
      ...this.timing(),
      data,
      participants: st.participants || [],
      submitted: this.submittedIds(),
      players: [...this.players.values()].sort((a, b) => a.joinedAt - b.joinedAt).map((p) => ({
        ...this.publicPlayer(p), score: p.score, connected: p.connected, vip: p.vip, family: !!p.person,
      })),
      settings: this.settings,
      lengths: Object.fromEntries(Object.entries(LENGTHS).map(([k, v]) => [k, v.label])),
      rounds: ROUND_ORDER.map((r) => ({ key: r, ...ROUNDS[r] })),
      minPlayers: MIN_PLAYERS,
      maxPlayers: MAX_PLAYERS,
      startError: st.name === 'lobby' ? this.canStart() : null,
      familyName: this.content.familyName,
      familyOn: !!this.familyOn,
      contentProblems: this.content.problems,
      modes: Object.entries(MODES).map(([key, m]) => ({ key, ...m })),
      board: this.board ? this.boardHostView() : null,
    };
  }

  playerView(p) {
    const st = this.st;
    const base = {
      code: this.code,
      phase: st.name,
      phaseId: st.id,
      input: st.input,
      paused: this.paused,
      ...this.timing(),
      me: { ...this.publicPlayer(p), score: p.score, vip: p.vip, rank: this.rankOf(p.id) },
      playerCount: this.players.size,
      minPlayers: MIN_PLAYERS,
      canStart: st.name === 'lobby' ? !this.canStart() : false,
      startError: st.name === 'lobby' ? this.canStart() : null,
    };
    const d = st.data || {};
    const inIt = (st.participants || []).includes(p.id);
    const mine = st.subs ? st.subs[p.id] : undefined;
    if (this.board && st.name !== 'final' && st.name !== 'lobby') return this.boardPlayerView(p, base);
    switch (st.name) {
      case 'lobby':
        return { ...base, mode: MODES[this.settings.mode].title, length: this.settings.length, timer: this.settings.timer, board: null, isBoard: this.settings.mode === 'board', familyOn: !!this.familyOn, players: [...this.players.values()].map((x) => this.publicPlayer(x)) };
      case 'intake': {
        const qs = p.intake.qids.map((qid) => {
          const q = this.content.intake.find((x) => x.id === qid);
          return { id: qid, text: q ? q.me : '___', answer: p.intake.answers[qid] || null };
        });
        return { ...base, questions: qs, swapsLeft: 3 - p.intake.swaps };
      }
      case 'naughty-vote':
        return { ...base, question: d.question, options: d.options, voted: mine || null, canAnswer: inIt };
      case 'naughty-reveal':
        return { ...base, question: d.question, top: d.top, gained: (d.points || {})[p.id] || 0, wasTop: (d.top || []).includes(p.id) };
      case 'files-write':
      case 'sketch-write':
        return {
          ...base, question: d.question, subject: d.subject, drawing: d.drawing, isSubject: !!(d.subject && d.subject.id === p.id),
          canAnswer: inIt, submitted: mine || null, idx: d.idx, total: d.total,
        };
      case 'files-pick':
      case 'sketch-pick': {
        const meta = st.choiceMeta || [];
        const choices = (d.choices || []).filter((c) => {
          const m = meta.find((x) => x.id === c.id);
          return !(m && m.authors.includes(p.id));
        });
        return {
          ...base, question: d.question, subject: d.subject, drawing: d.drawing, isSubject: !!(d.subject && d.subject.id === p.id),
          canAnswer: inIt, choices, picked: mine || null, idx: d.idx, total: d.total,
        };
      }
      case 'files-reveal':
      case 'sketch-reveal':
        return { ...base, gained: (d.points || {})[p.id] || 0 };
      case 'quips-write': {
        const prompts = (this.quipMatchups || []).map((m, i) => ({ idx: i, prompt: m.prompt, answer: m.answers[p.id] || null, mine: m.authors.includes(p.id) })).filter((m) => m.mine);
        return { ...base, prompts };
      }
      case 'quips-vote':
        return { ...base, prompt: d.prompt, a: d.a, b: d.b, canAnswer: inIt, voted: mine || null, isAuthor: !inIt };
      case 'quips-reveal':
        return { ...base, gained: (d.points || {})[p.id] || 0 };
      case 'sketch-draw': {
        const s = (this.sketches || []).find((x) => x.artist === p.id);
        return { ...base, prompt: s ? s.prompt : null, submitted: !!(s && s.strokes) };
      }
      case 'scores':
        return { ...base, isLast: d.isLast };
      case 'final':
        return {
          ...base,
          won: (d.winners || []).includes(p.id),
          coal: (d.coal || []).includes(p.id),
          board: p.b ? { stars: p.b.stars, cookies: p.b.cookies } : null,
          awards: (d.awards || []).filter((a) => a.players.some((x) => x.id === p.id)).map((a) => ({ title: a.title, emoji: a.emoji, desc: a.desc })),
        };
      default:
        return { ...base, round: d.round, title: d.title, icon: d.icon, tagline: d.tagline };
    }
  }

  rankOf(id) {
    const r = this.board ? this.boardRanking() : this.ranking();
    const me = r.find((x) => x.id === id);
    if (!me) return null;
    return 1 + r.filter((x) => x.score > me.score).length;
  }
}

function emptyStats() {
  return { naughty: 0, fooled: 0, gullible: 0, quipVotes: 0, truths: 0, sketchHits: 0 };
}

function times(n) {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

function lowerFirst(s) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// Drawings arrive as [{c: color, w: width, p: [x0,y0,x1,y1,...]}] on a 1000x750 board
const PALETTE = new Set(['#1d1d1f', '#e63946', '#2a9d8f', '#f4a261', '#3a86ff', '#ffffff', '#8d6e63', '#ffbe0b', '#7b2cbf', '#ff8fab']);
function sanitizeStrokes(strokes) {
  if (!Array.isArray(strokes)) return [];
  const out = [];
  let budget = 12000;
  for (const s of strokes.slice(0, 400)) {
    if (!s || !Array.isArray(s.p)) continue;
    const c = PALETTE.has(s.c) ? s.c : '#1d1d1f';
    const w = Math.max(2, Math.min(60, Number(s.w) || 8));
    const pts = [];
    for (let i = 0; i + 1 < s.p.length && budget > 0; i += 2) {
      const x = Math.round(Number(s.p[i]));
      const y = Math.round(Number(s.p[i + 1]));
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      pts.push(Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(750, y)));
      budget--;
    }
    if (pts.length >= 2) out.push({ c, w, p: pts });
  }
  return out;
}

require('./board')(Room);

module.exports = { Room, ROUNDS, MODES, MIN_PLAYERS, MAX_PLAYERS, AVATARS, sanitizeStrokes };
