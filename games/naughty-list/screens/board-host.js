/* North Pole Party on the TV: the board, tokens, dice, events and minigames. */
(function () {
  const K = window.HostKit;
  const { PHASES, h, av, P, names, say, wait, sleep, ready, done, stamp, socket, A } = K;
  const $ = (s, el = document) => el.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function svg(tag, attrs, ...kids) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }

  const SPACE = {
    gift: { fill: '#23a566', ring: '#0f6b3f', label: '+' },
    coal: { fill: '#2e2a28', ring: '#000', label: '−' },
    event: { fill: '#f3b61f', ring: '#a87a00', label: '?' },
    item: { fill: '#7b2cbf', ring: '#4a1878', label: '🎁' },
    santa: { fill: '#d7263d', ring: '#8c1424', label: '🎅' },
  };
  const ITEM_EMOJI = { double: '🎲', coal: '🪨', globe: '🔮' };

  let V = null; // the board view

  // ───────────── building the board ─────────────
  // The flat SVG board. Same interface as the 3D board in board3d.js.
  function make2D(box, B) {
    const nodes = new Map(B.nodes.map((n) => [n.id, n]));
    const map = svg('svg', { viewBox: `0 0 ${B.W} ${B.H}`, class: 'bsvg', role: 'img', 'aria-label': 'Game board' });
    const gPaths = svg('g', { class: 'paths' });
    const gSpaces = svg('g', { class: 'spaces' });
    const gMarks = svg('g', { class: 'marks' });
    const gTokens = svg('g', { class: 'tokens' });
    for (const l of B.landmarks || []) {
      gMarks.append(svg('g', { transform: `translate(${l.x} ${l.y})` },
        svg('text', { class: 'mark-emoji', 'text-anchor': 'middle', y: 10 }, l.emoji),
        svg('text', { class: 'mark-label', 'text-anchor': 'middle', y: 58 }, l.label)));
    }
    for (const n of B.nodes) {
      for (const nx of n.next) {
        const m = nodes.get(nx);
        gPaths.append(svg('line', { x1: n.x, y1: n.y, x2: m.x, y2: m.y, class: 'trail' }));
        gPaths.append(svg('line', { x1: n.x, y1: n.y, x2: m.x, y2: m.y, class: 'trail-dash' }));
      }
    }
    for (const n of B.nodes) {
      const st = SPACE[n.type] || SPACE.gift;
      const g = svg('g', { transform: `translate(${n.x} ${n.y})`, class: `space space-${n.type}` });
      g.append(svg('circle', { r: 31, fill: st.ring }), svg('circle', { r: 26, fill: st.fill }));
      g.append(svg('text', { class: st.label.length > 1 ? 'space-emoji' : 'space-label', 'text-anchor': 'middle', y: st.label.length > 1 ? 9 : 11 }, st.label));
      if (n.id === B.start) g.append(svg('text', { class: 'space-tag', 'text-anchor': 'middle', y: 58 }, 'START'));
      gSpaces.append(g);
    }
    const fork = nodes.get(B.fork);
    if (fork) {
      gSpaces.append(svg('text', { class: 'sign', x: fork.x + 40, y: fork.y - 112 }, '⬆️ Scenic route'));
      gSpaces.append(svg('text', { class: 'sign', x: fork.x + 40, y: fork.y + 62 }, '➡️ Krampus Alley'));
    }
    const starG = svg('g', { class: 'star-g' }, svg('circle', { r: 46, class: 'star-glow' }), svg('text', { class: 'star-emoji', 'text-anchor': 'middle', y: 22 }, '⭐'));
    map.append(gMarks, gPaths, gSpaces, starG, gTokens);
    box.prepend(map);
    const tokens = new Map();
    const pos = {};
    return {
      kind: '2d',
      ensureToken(p) {
        if (tokens.has(p.id)) return;
        const g = svg('g', { class: 'token', 'data-id': p.id },
          svg('circle', { r: 30, class: 'token-ring' }),
          svg('circle', { r: 25, fill: '#fffdf6', stroke: p.color, 'stroke-width': 6 }),
          svg('text', { 'text-anchor': 'middle', y: 10, class: 'token-emoji' }, p.avatar));
        gTokens.append(g);
        tokens.set(p.id, g);
      },
      removeToken(id) { const g = tokens.get(id); if (g) g.remove(); tokens.delete(id); },
      tokenIds: () => [...tokens.keys()],
      setXY(id, x, y, lift = 0) {
        const g = tokens.get(id);
        pos[id] = [x, y];
        if (g) g.setAttribute('transform', `translate(${x} ${y - lift})`);
      },
      getXY: (id) => pos[id] || null,
      setActive(id) { for (const [k, g] of tokens) g.classList.toggle('active', k === id); },
      placeStar(id, animate) {
        const n = nodes.get(id);
        if (!n) return;
        starG.style.transition = animate ? 'transform 1.4s cubic-bezier(.5,-0.4,.3,1.4)' : 'none';
        starG.setAttribute('transform', `translate(${n.x} ${n.y - 52})`);
      },
      float(id, text, up) {
        const g = tokens.get(id);
        if (!g) return;
        const t = svg('text', { class: `float ${up ? 'up' : 'down'}`, 'text-anchor': 'middle', y: -46 }, text);
        g.append(t);
        setTimeout(() => t.remove(), 2200);
      },
      pulse(id) {
        const g = tokens.get(id);
        if (g) { g.classList.add('land'); setTimeout(() => g.classList.remove('land'), 700); }
      },
      projectile(from, to, emoji) {
        const rock = svg('text', { class: 'projectile', 'text-anchor': 'middle' }, emoji);
        map.append(rock);
        return new Promise((res) => {
          const t0 = performance.now();
          const step = (tt) => {
            const k = Math.min(1, (tt - t0) / 700);
            rock.setAttribute('x', from[0] + (to[0] - from[0]) * k);
            rock.setAttribute('y', from[1] + (to[1] - from[1]) * k - Math.sin(Math.PI * k) * 160);
            if (k < 1) requestAnimationFrame(step);
            else { rock.remove(); res(); }
          };
          requestAnimationFrame(step);
        });
      },
      focus() {},
    };
  }

  const use3D = () => {
    let pref = true;
    try { pref = (JSON.parse(localStorage.getItem('nl:prefs')) || {}).board3d !== false; } catch (e) { /* default on */ }
    return pref && window.Board3D && window.Board3D.supported();
  };

  function ensureView(s) {
    const B = s.board;
    if (V && document.body.contains(V.root) && V.layoutKey === (B.id || B.nodes.length)) return V;
    K.stage.classList.add('board-stage');
    document.body.classList.add('board-on');
    const nodes = new Map(B.nodes.map((n) => [n.id, n]));
    const head = h('div', { class: 'bhead', id: 'bhead' });
    const overlay = h('div', { class: 'boverlay', id: 'boverlay' });
    const mapBox = h('div', 'bmap', overlay);
    const hud = h('div', { class: 'bhud', id: 'bhud' });
    const root = h('div', 'bview', head, mapBox, h('div', 'bcap'), hud);
    K.stage.replaceChildren(root);
    let r = null;
    if (use3D()) {
      try { r = window.Board3D.attach(mapBox, B); } catch (e) { console.warn('3D board failed, using the flat board', e); r = null; }
    }
    if (!r) r = make2D(mapBox, B);
    mapBox.classList.toggle('is3d', r.kind === '3d');
    V = { root, r, overlay, hud, head, nodes, visual: {}, animating: false, star: null, layoutKey: B.id || B.nodes.length, mapBox };
    placeStar(B.star, false);
    return V;
  }

  function nodeXY(id) {
    const n = V.nodes.get(id);
    return n ? [n.x, n.y] : [0, 0];
  }

  function placeStar(id, animate) {
    V.star = id;
    V.r.placeStar(id, animate);
  }

  const tokenXY = (id, fallbackNode) => V.r.getXY(id) || nodeXY(fallbackNode);

  // Spread tokens that share a space
  function layoutTokens(s) {
    const B = s.board;
    const groups = {};
    for (const [id, bp] of Object.entries(B.players)) {
      if (!P(id).name || P(id).name === 'Someone') continue;
      V.r.ensureToken(P(id));
      V.visual[id] = bp.pos;
      (groups[bp.pos] = groups[bp.pos] || []).push(id);
    }
    for (const [pos, ids] of Object.entries(groups)) {
      const [x, y] = nodeXY(+pos);
      ids.forEach((id, i) => {
        const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2;
        const r = ids.length > 1 ? 26 : 0;
        V.r.setXY(id, x + Math.cos(a) * r, y + Math.sin(a) * r);
      });
    }
    for (const id of V.r.tokenIds()) if (!B.players[id]) V.r.removeToken(id);
    V.r.setActive(B.active);
  }

  function animateXY(id, from, to, ms, arc) {
    return new Promise((resolve) => {
      if (reduce) { V.r.setXY(id, to[0], to[1]); return resolve(); }
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        V.r.setXY(id, from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e, Math.sin(Math.PI * k) * arc);
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  // ───────────── HUD and header ─────────────
  function ordinal(n) {
    const sfx = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]);
  }

  function renderHud(s) {
    const B = s.board;
    const ids = (B.order || []).filter((id) => B.players[id]);
    const rankOf = (id) => 1 + ids.filter((o) => B.players[o].stars > B.players[id].stars || (B.players[o].stars === B.players[id].stars && B.players[o].cookies > B.players[id].cookies)).length;
    V.hud.replaceChildren(...ids.map((id) => {
      const p = P(id);
      const bp = B.players[id];
      return h('div', { class: `pcard paper ${B.active === id ? 'active' : ''} ${p.connected === false ? 'away' : ''}`, 'data-id': id, style: `--c:${p.color}` },
        h('span', { class: 'rank', text: ordinal(rankOf(id)) }),
        av(p),
        h('div', 'pinfo', h('div', { class: 'pname', text: p.name }),
          h('div', 'pstats', h('span', { class: 'stars', text: `⭐ ${bp.stars}` }), h('span', { class: 'cookies', text: `🍪 ${bp.cookies}` }),
            h('span', { class: 'items', text: (bp.items || []).map((k) => ITEM_EMOJI[k] || '').join('') }))));
    }));
    V.head.replaceChildren(...[
      h('span', { class: 'turn', text: B.turn ? `Turn ${B.turn} of ${B.turns}` : 'North Pole Party' }),
      B.lastThree ? h('span', { class: 'last3', text: 'Last 3 turns: gifts and coal count double' }) : null,
      B.rule ? h('span', { class: 'rule-pill', text: `${B.rule.icon} ${B.rule.title}: ${B.rule.text}` }) : null,
      h('span', { class: `cost ${B.starCost < 20 ? 'sale' : ''}`, text: `A star costs ${B.starCost} 🍪` })].filter(Boolean));
  }

  // snap=false keeps tokens and the star where they are on screen, so a phase can animate them
  function refresh(s, snap = true) {
    ensureView(s);
    renderHud(s);
    if (!V.animating && (snap || V.r.tokenIds().length === 0)) {
      layoutTokens(s);
      if (V.star !== s.board.star) placeStar(s.board.star, false);
    }
  }

  // Floating "+3 🍪" over a token and its card
  function popDeltas(deltas, label = '🍪') {
    for (const [id, d] of Object.entries(deltas || {})) {
      if (!d) continue;
      const txt = `${d > 0 ? '+' : '−'}${Math.abs(d)} ${label}`;
      const card = V.hud.querySelector(`.pcard[data-id="${id}"]`);
      if (card) {
        const b = h('span', { class: `bump ${d > 0 ? 'up' : 'down'}`, text: txt });
        card.append(b);
        setTimeout(() => b.remove(), 2600);
      }
      V.r.float(id, txt, d > 0);
    }
    const any = Object.values(deltas || {}).some((d) => d > 0);
    const bad = Object.values(deltas || {}).some((d) => d < 0);
    if (any) A.fx('ding');
    else if (bad) A.fx('buzz');
  }

  function overlay(...kids) {
    V.overlay.replaceChildren(...kids.flat().filter(Boolean));
    V.overlay.classList.toggle('on', kids.flat().filter(Boolean).length > 0);
  }

  function card(title, icon, text, extra) {
    return h('div', 'ecard paper enter-pop', icon ? h('div', { class: 'eicon', text: icon }) : null, h('h2', { class: 'display', text: title }), text ? h('p', { text }) : null, extra || null);
  }

  const ANIMATED = ['board-move', 'board-land', 'board-item', 'board-star-result'];
  function boardPhase(fn) {
    return {
      view: 'board',
      enter(s, alive, prev) {
        refresh(s, !ANIMATED.includes(s.phase));
        // Camera: whole board between turns, follow the player during a turn
        if (['board-intro', 'board-round', 'board-bonus'].includes(s.phase)) V.r.focus(null);
        else if (s.board.active) V.r.focus(s.board.active);
        if (!['board-vote', 'board-pick', 'board-quiz', 'board-star', 'board-fork'].includes(s.phase)) overlay();
        fn(s, alive, prev);
      },
      update(s) {
        if (V && document.body.contains(V.root)) {
          renderHud(s);
          if (!V.animating) layoutTokens(s);
        }
      },
    };
  }

  // ───────────── board phases ─────────────
  PHASES['board-intro'] = boardPhase(async (s, alive) => {
    A.music('carols');
    const order = (s.data.order || []).map(P);
    overlay(h('div', 'ecard paper intro enter-pop',
      h('h1', { class: 'display', text: 'North Pole Party' }),
      h('ul', 'rules',
        h('li', null, '🎲 Roll on your phone and race around the board'),
        h('li', null, '🍪 Gift spaces give cookies, coal takes them away'),
        h('li', null, `⭐ Reach the star with ${s.board.starCost} cookies to buy it`),
        h('li', null, '🎮 A minigame after every turn'),
        h('li', null, `🏆 Most stars after ${s.data.turns} turns wins`)),
      h('div', 'order', h('span', { text: 'Turn order: ' }), ...order.map((p, i) => h('span', 'ord', `${i + 1}. `, av(p), p.name)))));
    await say(s.data.lines, alive);
    await wait(1200, alive);
    done(s, alive);
  });

  PHASES['board-round'] = boardPhase(async (s, alive) => {
    A.music('carols');
    const rule = s.data.rule;
    overlay(h('div', 'banner enter-pop', h('div', { class: 'display', text: `Turn ${s.data.turn}` }), h('small', { text: `of ${s.data.turns}` }),
      s.data.lastThree && s.data.turn === s.data.turns - 2 ? h('div', 'stamp slam gold last-stamp', 'Double trouble!') : null,
      rule ? h('div', 'rule-card paper', h('span', { class: 'rule-icon', text: rule.icon }),
        h('div', 'rule-words', h('small', { text: 'Santa’s rule of the round' }), h('b', { text: rule.title }), h('span', { text: rule.text }))) : null));
    A.fx('whoosh');
    if (rule) setTimeout(() => alive() && A.fx('stamp'), 700);
    if (s.data.deltas) popDeltas(s.data.deltas);
    if (rule && rule.key === 'starHop' && V.star !== s.board.star) setTimeout(() => alive() && placeStar(s.board.star, true), 1200);
    await say(s.data.lines, alive);
    await wait(600, alive);
    done(s, alive);
  });

  PHASES['board-turn'] = boardPhase(async (s, alive) => {
    A.music('carols');
    const p = P(s.data.playerId);
    overlay(h('div', 'turn-tag enter-pop', av(p), h('span', null, h('b', { text: `${p.name}'s turn` }), h('small', { text: 'Roll the dice on your phone' }))));
    await say(s.data.lines, alive);
    if (alive()) ready(s);
  });

  PHASES['board-roll'] = boardPhase(async (s, alive) => {
    const d = s.data;
    const dice = d.dice.map(() => h('div', { class: 'die paper', text: '?' }));
    overlay(h('div', 'dice', ...dice));
    A.fx('jingle');
    const t0 = performance.now();
    while (performance.now() - t0 < 1100 && alive()) {
      dice.forEach((el) => (el.textContent = 1 + Math.floor(Math.random() * 10)));
      await sleep(70);
    }
    dice.forEach((el, i) => { el.textContent = d.dice[i]; el.classList.add('landed'); });
    A.fx('stamp');
    const sum = d.dice.reduce((a, c) => a + c, 0);
    if (d.dice.length > 1 && !d.mod) $('.dice', V.overlay).append(h('div', { class: 'die-total display', text: `= ${d.total}` }));
    if (d.mod) $('.dice', V.overlay).append(h('div', 'die-mod', h('small', { text: d.mod }), h('div', { class: 'die-total display', text: `${sum} → ${d.total}` })));
    if (d.deltas) popDeltas(d.deltas);
    await say(d.lines, alive);
    await wait(500, alive);
    done(s, alive);
  });

  PHASES['board-move'] = boardPhase(async (s, alive) => {
    const d = s.data;
    const id = d.playerId;
    V.animating = true;
    let at = V.visual[id];
    let from = tokenXY(id, at);
    V.r.focus(id);
    const counter = h('div', { class: 'steps-left display', text: String(d.path.length + d.left) });
    overlay(counter);
    let left = d.path.length + d.left;
    for (const nid of d.path) {
      if (!alive()) break;
      const to = nodeXY(nid);
      await animateXY(id, from, to, 230, 34);
      A.fx('tick');
      from = to;
      at = nid;
      left--;
      counter.textContent = left > 0 ? String(left) : '';
    }
    V.visual[id] = at;
    V.animating = false;
    overlay();
    if (alive()) layoutTokens(K.S);
    await wait(250, alive);
    done(s, alive);
  });

  PHASES['board-fork'] = boardPhase(async (s, alive) => {
    const p = P(s.data.playerId);
    overlay(card(`${p.name} is choosing a path`, '🪧', 'Pick on your phone.',
      h('div', 'fork-opts', ...s.data.options.map((o) => h('div', 'fork-opt', h('b', { text: `${o.arrow || ''} ${o.label || 'This way'}` }), h('small', { text: o.hint || '' }))))));
    await say(s.data.lines, alive);
    if (alive()) ready(s);
  });

  PHASES['board-star'] = boardPhase(async (s, alive) => {
    const p = P(s.data.playerId);
    overlay(card('The Christmas Star!', '⭐', `${p.name}, buy it for ${s.data.cost} cookies? Answer on your phone.`));
    A.fx('fanfare');
    await say(s.data.lines, alive);
    if (alive()) ready(s);
  });

  PHASES['board-star-result'] = boardPhase(async (s, alive) => {
    const d = s.data;
    const p = P(d.playerId);
    if (d.bought) {
      overlay(card(`${p.name} got a star!`, '⭐', null, h('div', 'stamp slam gold', '+1 star')));
      A.fx('fanfare');
      popDeltas({ [d.playerId]: 1 }, '⭐');
      setTimeout(() => popDeltas(d.deltas), 900);
      await say(d.lines.slice(0, 1), alive);
      overlay();
      V.animating = true;
      A.fx('whoosh', 1.2);
      V.r.focus(null);
      placeStar(d.to, true);
      await wait(1500, alive);
      V.animating = false;
      await say(d.lines.slice(1), alive);
    } else {
      overlay(card(d.poor ? 'Not enough cookies' : 'No thanks', '⭐', d.poor ? `${p.name} needs ${K.S.board.starCost} cookies.` : `${p.name} passed on the star.`));
      if (d.poor) A.fx('trombone');
      await say(d.lines, alive);
    }
    await wait(500, alive);
    done(s, alive);
  });

  PHASES['board-item'] = boardPhase(async (s, alive) => {
    const d = s.data;
    const p = P(d.playerId);
    const t = P(d.target);
    if (d.item === 'coal') {
      overlay(card(`${p.name} throws coal at ${t.name}!`, '🪨'));
      A.fx('whoosh', 0.6);
      await V.r.projectile(tokenXY(d.playerId, 0), tokenXY(d.target, 0), '🪨');
      A.fx('stamp');
      V.r.pulse(d.target);
      popDeltas(d.deltas);
    } else if (d.item === 'globe') {
      overlay(card(`${p.name} swaps places with ${t.name}!`, '🔮'));
      A.fx('whoosh', 0.9);
      await teleport(d.teleports);
    }
    if (!d.teleports) layoutTokens(K.S);
    await say(d.lines, alive);
    await wait(500, alive);
    done(s, alive);
  });

  async function teleport(map) {
    if (!map) return;
    V.animating = true;
    const jobs = Object.entries(map).map(([id, nid]) => {
      const from = tokenXY(id, nid);
      V.visual[id] = nid;
      return animateXY(id, from, nodeXY(nid), 900, 140);
    });
    await Promise.all(jobs);
    V.animating = false;
    layoutTokens(K.S);
  }

  PHASES['board-land'] = boardPhase(async (s, alive) => {
    const d = s.data;
    const p = P(d.playerId);
    if (d.title) {
      let extra = null;
      if (d.tally) {
        extra = h('div', 'tally', ...Object.entries(d.tally).sort((a, b) => b[1] - a[1]).map(([id, n]) => h('span', 'tally-item', av(P(id)), `${P(id).name}: ${n}`)));
      }
      if (d.verdict) extra = h('div', `stamp slam ${d.verdict === 'nice' ? 'green' : ''}`, d.verdict === 'nice' ? 'Nice!' : 'Naughty!');
      overlay(card(d.title, d.icon, d.text, extra));
      if (d.verdict || d.tally) A.fx('stamp');
      else A.fx('jingle');
    } else {
      V.r.pulse(d.playerId);
    }
    if (d.teleports) await teleport(d.teleports);
    else layoutTokens(K.S);
    popDeltas(d.deltas);
    if (d.space === 'coal' && !d.title) A.fx('trombone');
    await say(d.lines, alive);
    await wait(d.title ? 900 : 300, alive);
    done(s, alive);
  });

  function choiceCard(s) {
    const d = s.data;
    const opts = h('div', 'eopts', ...(d.options || []).map((o) => h('div', 'eopt', o.player ? av(P(o.player.id).name !== 'Someone' ? P(o.player.id) : o.player) : null, h('span', { text: o.label }))));
    return card(d.title || '', d.icon, d.text, opts);
  }

  PHASES['board-vote'] = boardPhase(async (s, alive) => {
    A.music('think');
    overlay(choiceCard(s));
    await say(s.data.lines, alive);
    if (alive()) ready(s);
  });
  PHASES['board-pick'] = boardPhase(async (s, alive) => {
    overlay(choiceCard(s));
    await say(s.data.lines, alive);
    if (alive()) ready(s);
  });
  PHASES['board-quiz'] = boardPhase(async (s, alive) => {
    A.music('think');
    const d = s.data;
    overlay(card(d.title, d.icon, null, h('div', null,
      h('p', { class: 'quiz-q' }, ...K.withBlank(d.text)),
      h('div', 'eopts', ...d.options.map((o) => h('div', 'eopt', h('span', { text: o.label })))))));
    await say(d.lines, alive);
    if (alive()) ready(s);
  });

  PHASES['board-bonus'] = boardPhase(async (s, alive) => {
    A.music('none');
    const d = s.data;
    const wrap = h('div', 'bonus-wrap', h('h1', { class: 'display', text: 'Bonus Stars' }), h('div', 'awards'));
    overlay(wrap);
    A.fx('drumroll', 1.2);
    await wait(1300, alive);
    await say(d.lines, alive);
    for (const b of d.bonuses) {
      if (!alive()) return;
      $('.awards', wrap).append(h('div', 'award paper',
        h('div', { class: 'em', text: b.emoji }), h('h3', { text: b.title }),
        h('div', { class: 'who', text: b.players.length ? names(b.players.map((x) => x.id)) : 'Nobody' }), h('div', { class: 'why', text: b.desc })));
      A.fx(b.players.length ? 'fanfare' : 'trombone');
      if (b.players.length) popDeltas(Object.fromEntries(b.players.map((x) => [x.id, 1])), '⭐');
      await say(b.line, alive);
      await wait(500, alive);
    }
    await wait(1500, alive);
    done(s, alive);
  });

  // ───────────── minigames ─────────────
  const UNIT = { dash: 'taps', tug: 'taps', reflex: 'ms', stack: 'presents', memory: 'bells', cocoa: '', trace: '%' };

  PHASES['mg-intro'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('none');
      A.fx('whoosh');
      let teams = null;
      if (d.teams) {
        const labels = d.teamLabels || { red: 'Red team', green: 'Green team' };
        const col = (team) => h('div', `team team-${team}`, h('h3', { text: labels[team] }), ...d.teams[team].map((id) => h('div', 'team-p', av(P(id)), P(id).name)));
        teams = h('div', `teams ${d.format === 'solo' ? 'solo' : ''}`, col('red'), d.format === 'solo' ? h('div', { class: 'vs display', text: 'vs' }) : null, col('green'));
      }
      const twist = d.twist ? h('div', 'twist', h('div', { class: 'stamp slam twist-stamp', text: `${d.twist.icon} ${d.twist.title}` }), h('p', { class: 'twist-text', text: d.twist.text })) : null;
      K.stage.append(h('div', 'center',
        h('p', { class: 'kicker', text: d.format && d.format !== 'ffa' ? `Minigame: ${d.formatTitle}` : 'Minigame' }),
        h('div', 'round-card paper enter mg-card',
          h('div', { class: 'icon', text: d.icon }),
          h('h1', { class: 'display', text: d.title }),
          h('p', { class: 'mg-how', text: d.how }),
          h('p', { class: 'mg-prize', text: d.prizeText || '1st: 10 cookies, 2nd: 6, 3rd: 4' }),
          twist),
        teams));
      (async () => {
        await wait(400, alive);
        A.fx('fanfare');
        await say(d.lines, alive);
        await wait(1500, alive);
        done(s, alive);
      })();
    },
  };

  function startAt(s) {
    // When the game starts on everyone's phone (after the 3-2-1)
    const serverStart = s.deadline != null && s.duration != null ? s.deadline - s.duration : s.now;
    return serverStart + (s.data.countdown || 0) - K.skew;
  }

  function countdownOverlay(s, alive) {
    const box = h('div', { class: 'mg-count display' });
    K.stage.append(box);
    const go = startAt(s);
    (async () => {
      let last = null;
      while (alive()) {
        const left = go - Date.now();
        if (left <= -900) break;
        const txt = left > 0 ? String(Math.ceil(left / 1000)) : 'Go!';
        if (txt !== last) {
          last = txt;
          box.textContent = txt;
          box.classList.remove('beat');
          void box.offsetWidth;
          box.classList.add('beat');
          A.fx(left > 0 ? 'tick' : 'fanfare');
        }
        await sleep(50);
      }
      box.remove();
    })();
  }

  const LIVE = {
    lanes(s, max) {
      const live = s.data.live || {};
      return h('div', 'lanes', ...s.participants.map((id) => {
        const p = P(id);
        const v = (live[id] && live[id].v) || 0;
        return h('div', 'lane', h('div', 'lane-who', av(p), p.name),
          h('div', 'track', h('div', { class: 'runner', style: `left:calc(${Math.min(100, (v / max) * 100)}% - 1.2em)` }, '🛷'), h('div', 'finish', '🏁')),
          h('div', { class: 'lane-n', text: v }));
      }));
    },
    dash(s) {
      const vals = Object.values(s.data.live || {}).map((l) => l.v || 0);
      return this.lanes(s, Math.max(80, Math.max(0, ...vals) * 1.1));
    },
    tug(s) {
      const r = s.data.rope || { red: 0, green: 0 };
      const diff = r.red - r.green;
      const off = Math.max(-45, Math.min(45, diff * 1.6));
      const team = (t) => h('div', `tug-team team-${t}`, ...(s.data.teams[t] || []).map((id) => h('div', 'team-p', av(P(id)), P(id).name)));
      return h('div', 'tug',
        h('div', 'tug-row', team('red'),
          h('div', 'rope-wrap', h('div', 'rope'), h('div', { class: 'tug-cane', style: `left:calc(50% - ${off}%)` }, '🍬'), h('div', 'mid-line')),
          team('green')),
        h('div', 'tug-score', h('span', { class: 'red', text: `Red ${Math.round(r.red)}` }), h('span', { class: 'green', text: `Green ${Math.round(r.green)}` })));
    },
    reflex(s) {
      const live = s.data.live || {};
      return h('div', 'rgrid', ...s.participants.map((id) => {
        const p = P(id);
        const det = (live[id] && live[id].detail) || [];
        return h('div', 'rcard paper', av(p), h('b', { text: p.name }),
          h('div', 'rtries', ...[0, 1, 2].map((i) => h('span', { class: `rtry ${det[i] === -1 ? 'bad' : det[i] ? 'ok' : ''}`, text: det[i] === -1 ? 'Too soon!' : det[i] ? `${det[i]} ms` : '…' }))));
      }));
    },
    stack(s) {
      const live = s.data.live || {};
      return h('div', 'towers', ...s.participants.map((id) => {
        const p = P(id);
        const v = (live[id] && live[id].v) || 0;
        const done = live[id] && live[id].done;
        return h('div', 'tower', h('div', 'tower-stack', ...Array.from({ length: Math.min(v, 18) }, (_, i) => h('i', { style: `--h:${(i * 47) % 360}` }))),
          h('div', { class: 'tower-n display', text: v }), av(p), h('div', { class: 'tower-name', text: done ? `${p.name} ✓` : p.name }));
      }));
    },
    memory(s) {
      const live = s.data.live || {};
      return h('div', 'rgrid', ...s.participants.map((id) => {
        const p = P(id);
        const v = (live[id] && live[id].v) || 0;
        const done = live[id] && live[id].done;
        return h('div', `rcard paper ${done ? 'out' : ''}`, av(p), h('b', { text: p.name }), h('div', { class: 'mem-level display', text: v ? `${v} 🔔` : '…' }), done ? h('small', { text: 'Out!' }) : null);
      }));
    },
    cocoa(s) {
      const c = s.data.cocoa || {};
      const ids = s.participants;
      const ring = h('div', 'cocoa-ring');
      ids.forEach((id, i) => {
        const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2;
        const p = P(id);
        ring.append(h('div', { class: `cocoa-p ${c.holder === id ? 'hot' : ''}`, style: `left:${50 + Math.cos(a) * 40}%;top:${50 + Math.sin(a) * 40}%` },
          av(p), h('span', { text: p.name }), c.holder === id ? h('div', { class: 'mug', text: '☕' }) : null));
      });
      ring.append(h('div', 'cocoa-center', h('div', { class: 'steam', text: '♨️' }), h('small', { text: 'It could spill any second…' })));
      return ring;
    },
  };

  // Live scoreboard used by most of the newer minigames
  LIVE.bars = function (s) {
    const live = s.data.live || {};
    const val = (l) => (l ? (l.done && typeof l.score === 'number' ? l.score : l.v || 0) : 0);
    const vals = s.participants.map((id) => val(live[id]));
    const max = Math.max(5, ...vals) * 1.15;
    const unit = UNIT[s.data.game] || '';
    return h('div', 'lanes', ...s.participants.map((id) => {
      const p = P(id);
      const l = live[id] || {};
      const v = Math.round(val(l));
      return h('div', 'lane', h('div', 'lane-who', av(p), p.name),
        h('div', 'track bar-track', h('div', { class: 'bar-fill', style: `width:${Math.min(100, (v / max) * 100)}%;--c:${p.color}` })),
        h('div', { class: 'lane-n', text: l.done ? `${v} ✓` : `${v}${unit === '%' ? '%' : ''}` }));
    }));
  };

  const sinceGo = (s) => Date.now() - startAt(s);

  // Reindeer Roll Call: the stampede runs across the TV
  LIVE.count = {
    build(s, el) {
      const field = h('div', 'parade');
      for (let i = 0; i < 6; i++) field.append(h('div', { class: 'parade-lane', style: `top:${8 + i * 15}%` }));
      const elapsed = sinceGo(s);
      for (const r of s.data.runners || []) {
        const sp = h('span', { class: `runner-e ${r.dir > 0 ? 'ltr' : 'rtl'}`, text: r.e, style: `top:${4 + r.lane * 15}%;animation-duration:${r.dur}ms;animation-delay:${r.delay - elapsed}ms` });
        field.append(sp);
      }
      const ask = h('div', { class: 'parade-ask', hidden: true }, h('div', { class: 'display', text: 'How many reindeer? 🦌' }), h('p', { text: 'Lock in your answer on your phone.' }), h('div', { class: 'who-in', id: 'countIn' }));
      el.replaceChildren(h('div', 'parade-wrap', field, ask));
      const wait = Math.max(0, (s.data.paradeMs || 9000) - elapsed);
      setTimeout(() => { field.classList.add('over'); ask.hidden = false; }, wait);
    },
    update(s) {
      const box = $('#countIn');
      if (!box) return;
      const live = s.data.live || {};
      box.replaceChildren(...s.participants.map((id) => h('span', { class: `who ${live[id] && live[id].done ? 'in' : ''}` }, av(P(id)), P(id).name)));
    },
  };

  // Present Shuffle: three presents, one star, lots of swapping
  LIVE.shell = {
    build(s, el, alive) {
      const rounds = s.data.rounds || [];
      const stage = h('div', 'shell-stage');
      const boxes = [0, 1, 2].map(() => h('div', { class: 'shell-box', text: '🎁' }));
      const star = h('div', { class: 'shell-star', text: '⭐' });
      const label = h('div', { class: 'shell-label display' });
      const pickers = h('div', { class: 'shell-pickers' });
      stage.append(star, ...boxes);
      el.replaceChildren(h('div', 'shell-wrap', label, stage, pickers));
      const X = (slot) => (slot - 1) * 34;
      let lastPhase = '';
      const step = () => {
        if (!alive() || !document.body.contains(stage)) return;
        const t = sinceGo(s);
        let ri = rounds.findIndex((r, i) => t < (rounds[i + 1] ? rounds[i + 1].tShow : r.tEnd + 2200));
        if (ri < 0) ri = rounds.length - 1;
        const r = rounds[ri];
        if (!r) return;
        const slots = [0, 1, 2];
        const pos = slots.slice(); // pos[box] = slot
        let lift = -1;
        let movers = null;
        let ph = 'show';
        if (t < r.tShuffle) {
          if (t - r.tShow < 1300) lift = r.start;
          label.textContent = t < 0 ? 'Get ready…' : `Round ${ri + 1}: watch the star!`;
        } else if (t < r.tPick) {
          ph = 'shuffle';
          const k = Math.floor((t - r.tShuffle) / r.swapMs);
          const frac = ((t - r.tShuffle) % r.swapMs) / r.swapMs;
          for (let i = 0; i < Math.min(k, r.swaps.length); i++) {
            const [a, b] = r.swaps[i];
            const ba = pos.indexOf(a);
            const bb = pos.indexOf(b);
            pos[ba] = b;
            pos[bb] = a;
          }
          if (k < r.swaps.length) movers = { swap: r.swaps[k], frac };
          label.textContent = `Round ${ri + 1}: shuffling…`;
        } else {
          for (const [a, b] of r.swaps) {
            const ba = pos.indexOf(a);
            const bb = pos.indexOf(b);
            pos[ba] = b;
            pos[bb] = a;
          }
          if (t < r.tEnd) {
            ph = 'pick';
            label.textContent = `Where’s the star? Pick on your phone! ${Math.ceil((r.tEnd - t) / 1000)}`;
          } else {
            ph = 'reveal';
            lift = r.start;
            label.textContent = `It was under the ${['left', 'middle', 'right'][r.final]} present!`;
          }
        }
        boxes.forEach((b, i) => {
          let x = X(pos[i]);
          let y = 0;
          if (movers) {
            const [a, c] = movers.swap;
            const e = movers.frac < 0.5 ? 2 * movers.frac * movers.frac : 1 - Math.pow(-2 * movers.frac + 2, 2) / 2;
            if (pos[i] === a) { x = X(a) + (X(c) - X(a)) * e; y = -Math.sin(Math.PI * e) * 14; }
            else if (pos[i] === c) { x = X(c) + (X(a) - X(c)) * e; y = Math.sin(Math.PI * e) * 8; }
          }
          if (i === lift) y = -17;
          b.style.transform = `translate(${x}vmin, ${y}vmin)`;
        });
        star.style.transform = `translate(${X(pos[r.start])}vmin, 0)`;
        star.style.opacity = lift === r.start ? 1 : 0;
        if (ph !== lastPhase) {
          lastPhase = ph;
          if (ph === 'reveal') {
            A.fx('ding');
            const live = (K.S && K.S.data.live) || {};
            const right = s.participants.filter((id) => live[id] && live[id].picks && live[id].picks[ri] === r.final);
            pickers.replaceChildren(h('span', { text: right.length ? 'Got it: ' : 'Nobody got it!' }), ...right.map((id) => h('span', 'who in', av(P(id)), P(id).name)));
          } else if (ph === 'pick') pickers.replaceChildren();
          else if (ph === 'shuffle') A.fx('whoosh', 0.5);
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };

  // Lonely Snowflake: who has picked (numbers stay secret)
  LIVE.unique = {
    build(s, el) {
      el.replaceChildren(h('div', 'uniq', h('div', 'uniq-nums', ...Array.from({ length: 10 }, (_, i) => h('span', { text: i + 1 }))),
        h('p', { class: 'lede', text: 'Lowest number that nobody else picks wins.' }), h('div', { class: 'who-in', id: 'uniqIn' })));
    },
    update(s) {
      const box = $('#uniqIn');
      if (!box) return;
      const live = s.data.live || {};
      box.replaceChildren(...s.participants.map((id) => h('span', { class: `who ${live[id] && live[id].done ? 'in' : ''}` }, av(P(id)), live[id] && live[id].done ? `${P(id).name} 🔒` : P(id).name)));
    },
  };

  // Snowman Meltdown: the snowman slowly melts; who's still holding?
  LIVE.melt = {
    build(s, el) {
      const man = h('div', { class: 'melt-man', text: '⛄', style: `animation-delay:${-Math.max(0, sinceGo(s))}ms` });
      el.replaceChildren(h('div', 'melt-wrap', h('div', 'melt-stage', man, h('div', 'puddle')), h('div', { class: 'melt-list', id: 'meltList' })));
    },
    update(s) {
      const box = $('#meltList');
      if (!box) return;
      const live = s.data.live || {};
      box.replaceChildren(...s.participants.map((id) => {
        const l = live[id] || {};
        const p = P(id);
        const st = l.done ? `Let go at ${Number(l.v).toFixed(1)}s` : l.holding ? 'Holding… ✋' : 'Not holding';
        return h('div', { class: `melt-row ${l.holding ? 'holding' : l.done ? 'safe' : ''}` }, av(p), h('b', { text: p.name }), h('span', { text: st }));
      }));
    },
  };

  PHASES['mg-play'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('race');
      K.stage.append(h('div', 'mg-play', h('div', 'mg-top', h('span', { class: 'mg-title', text: `${d.icon} ${d.title}` }), h('span', { class: 'mg-sub', text: d.phone })), h('div', { class: 'mg-live', id: 'mgLive' })));
      const L = LIVE[d.game] || LIVE.bars;
      if (L.build) L.build(s, $('#mgLive'), alive);
      this.update(s);
      countdownOverlay(s, alive);
      ready(s);
      let lastHolder = d.cocoa && d.cocoa.holder;
      this.onHolder = (h2) => {
        if (h2 !== lastHolder) { lastHolder = h2; A.fx('pop'); }
      };
    },
    update(s) {
      const el = $('#mgLive');
      if (!el) return;
      const L = LIVE[s.data.game] || LIVE.bars;
      if (L.build) { if (L.update) L.update(s, el); }
      else el.replaceChildren(L.call(LIVE, s));
      if (s.data.cocoa && this.onHolder) this.onHolder(s.data.cocoa.holder);
    },
  };

  PHASES['mg-results'] = {
    enter(s, alive) {
      const d = s.data;
      A.music('carols');
      const unit = UNIT[d.game] || '';
      const fmt = (r) => {
        if (d.game === 'cocoa') return r.spilled ? 'Spilled it! ☕💥' : `Passed ${r.passes} time${r.passes === 1 ? '' : 's'}`;
        if (d.game === 'tug') return `${r.team === 'red' ? 'Red' : 'Green'} team, ${Math.round(r.score)} taps`;
        if (r.team && r.score == null) return 'No score';
        if (r.info) return r.info;
        if (r.score == null) return 'No score';
        return `${Math.round(r.score).toLocaleString()} ${unit}`;
      };
      const teamy = !!d.teamTotals;
      const signed = (n) => (n ? `${n > 0 ? '+' : '−'}${Math.abs(n)} 🍪` : '');
      const rows = d.rows.map((r) => {
        const p = P(r.id);
        const star = d.stars && d.stars[r.id] ? '+1 ⭐' : '';
        return h('div', { class: `row ${d.winners.includes(r.id) ? 'lead' : ''} ${teamy && r.team ? `team-row team-${r.team}` : ''}`, style: 'visibility:hidden' },
          h('span', { class: 'rank', text: d.game === 'cocoa' || teamy ? (d.winners.includes(r.id) ? '★' : '') : r.place || '–' }),
          av(p), h('span', { class: 'nm', text: p.name }), h('span', { class: `delta ${r.cookies < 0 ? 'neg' : ''}`, text: [star, signed(r.cookies)].filter(Boolean).join(' ') }), h('span', { class: 'score mg-score', text: fmt(r) }));
      });
      const soloName = d.solo ? P(d.solo).name : '';
      const title = d.format === 'solo' ? (d.winTeam === 'red' ? `${soloName} beat everyone!` : d.winTeam === 'green' ? `Everyone beat ${soloName}!` : 'It’s a tie!')
        : teamy && d.game !== 'tug' && d.format === 'teams' ? (d.winTeam ? `${d.winTeam === 'red' ? 'Red' : 'Green'} team wins!` : 'It’s a tie!')
        : d.game === 'count' ? `There were ${d.answer} reindeer!` : d.game === 'melt' ? `He melted at ${d.meltAt}s!` : d.game === 'tug' && d.winTeam ? `${d.winTeam === 'red' ? 'Red' : 'Green'} team wins!` : d.game === 'cocoa' ? `${P(d.spiller).name} spilled it!` : d.winners.length ? `${names(d.winners)} ${d.winners.length > 1 ? 'win' : 'wins'}!` : 'Results';
      const kicker = `${d.icon} ${d.title}${d.twist ? `  ·  ${d.twist.icon} ${d.twist.title}` : ''}`;
      K.stage.append(h('div', 'center', h('p', { class: 'kicker', text: kicker }), h('div', 'standings paper', h('h2', { text: title }), ...rows)));
      (async () => {
        await wait(300, alive);
        for (const r of rows.slice().reverse()) {
          if (!alive()) return;
          r.style.visibility = '';
          r.classList.add('enter-row');
          await wait(180, alive);
        }
        A.fx(d.game === 'cocoa' ? 'trombone' : 'fanfare');
        await say(d.lines, alive);
        await wait(1500, alive);
        done(s, alive);
      })();
    },
  };
})();
