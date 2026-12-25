// The build puts this at the top of every game page. It gives the hub a pause button and a volume knob for any game:
// the game's clocks, timers, frames and sound all stop together, and all sound goes through one knob.
(() => {
  if (window.parent === window) return;
  const w = window, N = Date.now.bind(Date), P = performance.now.bind(performance), T = w.setTimeout.bind(w), CT = w.clearTimeout.bind(w), I = w.setInterval.bind(w), CI = w.clearInterval.bind(w), R = w.requestAnimationFrame.bind(w), CR = w.cancelAnimationFrame.bind(w);
  let off = 0, at = 0, still = 0, vol = 1, id = 1, frames = []; const jobs = new Map(), acs = new Set(), KEY = 'hub-off';
  const keep = held => { try { sessionStorage.setItem(KEY, JSON.stringify([off, held])); } catch (e) { } };
  try { const [o, held] = JSON.parse(sessionStorage.getItem(KEY)) || [0, 0]; off = o + (held ? N() - held : 0); } catch (e) { } // refreshed during a pause: skip that time too
  const gap = () => off + (at ? P() - at : 0), base = off, now = () => at ? at - (off - base) : P() - (off - base);
  Date.now = () => at ? still : Math.round(N() - gap()); performance.now = now;
  const arm = (k, j) => { j.t = T(() => { if (at) return; jobs.delete(k); j.f(...j.a); }, Math.max(0, j.due - now())); };
  w.setTimeout = (f, ms, ...a) => { const k = id++, j = { f: typeof f === 'function' ? f : () => { }, a, due: now() + (+ms || 0) }; jobs.set(k, j); arm(k, j); return k; };
  // The 12-second timer keeps the phone connection open, so it runs during a pause too.
  w.setInterval = (f, ms, ...a) => { const k = id++; jobs.set(k, { i: I(() => { if (!at || ms === 12000) f(...a); }, ms) }); return k; };
  w.clearTimeout = w.clearInterval = k => { const j = jobs.get(k); if (j) { jobs.delete(k); j.i ? CI(j.i) : CT(j.t); } };
  w.requestAnimationFrame = f => { const o = { f, k: id++ }; frames.push(o); if (!at) o.n = R(() => run(o)); return o.k; };
  w.cancelAnimationFrame = k => { const o = frames.find(o => o.k === k); if (o) { CR(o.n); frames = frames.filter(x => x !== o); } };
  const run = o => { if (at) { o.n = 0; return; } frames = frames.filter(x => x !== o); o.f(now()); };
  const A = w.AudioContext || w.webkitAudioContext, talk = w.speechSynthesis;
  if (A && w.AudioNode) {
    const con = AudioNode.prototype.connect, res = A.prototype.resume, sus = A.prototype.suspend;
    AudioNode.prototype.connect = function (to, ...r) { const c = this.context; if (to !== c.destination || !(c instanceof A)) return con.call(this, to, ...r); if (!c.__v) { c.__v = c.createGain(); c.__v.gain.value = vol; con.call(c.__v, c.destination); acs.add(c); if (at) sus.call(c); } con.call(this, c.__v); return to; };
    A.prototype.resume = function () { return at ? Promise.resolve() : res.call(this); };
    w.__hold = on => acs.forEach(c => { (on ? sus : res).call(c).catch(() => { }); });
  }
  if (talk) { const sp = talk.speak.bind(talk); try { talk.speak = u => { u.volume *= vol; sp(u); }; } catch (e) { } }
  // Says when the TV's game starts listening for phones (its first MQTT subscribe), so the party's host can go in first.
  if (/[?&]tv\b/.test(location.search)) { const send = WebSocket.prototype.send; let told = 0; WebSocket.prototype.send = function (d) { if (!told && d && d[0] === 0x82) { told = 1; T(() => parent.postMessage({ hub: 'up' }, location.origin), 200); } return send.call(this, d); }; }
  const css = document.createElement('style'); css.textContent = '.hub-hold *{animation-play-state:paused!important}'; document.head.appendChild(css);
  const hold = on => {
    if (on === !!at) return; document.documentElement.classList.toggle('hub-hold', on);
    if (on) { still = Date.now(); at = P(); keep(N()); frames.forEach(o => { CR(o.n); o.n = 0; }); if (talk) talk.pause(); }
    else { off = gap(); at = 0; keep(0); jobs.forEach((j, k) => { if (!j.i) { CT(j.t); arm(k, j); } }); frames.forEach(o => { if (!o.n) o.n = R(() => run(o)); }); if (talk) talk.resume(); }
    if (w.__hold) w.__hold(on);
  };
  w.addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin || !e.data || e.data.hub !== 'ctl') return; w.hubLead = e.data.lead || '';
    vol = Math.pow(Math.max(0, Math.min(10, e.data.vol)) / 10, 2); acs.forEach(c => c.__v.gain.setTargetAtTime(vol, c.currentTime, .03)); hold(!!e.data.pz);
  });
  parent.postMessage({ hub: 'ready' }, location.origin);
})();
