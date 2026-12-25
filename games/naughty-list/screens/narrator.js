/* Santa, the narrator. Uses the AI voice from the server when one is set up
   (OpenAI or ElevenLabs key in .env), and the browser's built-in voice otherwise. */
(function () {
  const N = {
    mode: 'browser', // 'ai' | 'browser' | 'off'
    gen: 0,
    queue: Promise.resolve(),
    cache: new Map(),
    voice: null,
    muted: false,
    onCaption: () => {},
    onSpeaking: () => {},
    current: null,
  };

  // Deep, older male voices first, so the browser voice sounds as much like Santa as it can
  const PREFER = [
    /Microsoft (Davis|Guy|Christopher|Roger|Eric|Steffan|Andrew|Brian).*Online/i, // Edge, natural voices
    /^Grandpa.*English/i, // Mac and iPhone
    /Microsoft .*Online.*Natural/i,
    /Google UK English Male/i,
    /Microsoft (David|Mark|George)/i, // Windows built-in
    /^(Daniel|Arthur|Aaron|Fred|Ralph|Alex|Evan|Nathan)/i,
    /Google US English/i,
  ];

  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
    for (const re of PREFER) {
      const v = voices.find((x) => re.test(x.name));
      if (v) return v;
    }
    return voices.find((v) => /en-US/i.test(v.lang)) || voices[0] || null;
  }

  N.init = function (mode) {
    N.mode = mode;
    if ('speechSynthesis' in window) {
      N.voice = pickVoice();
      speechSynthesis.onvoiceschanged = () => (N.voice = pickVoice());
    }
  };

  N.setMuted = function (m) {
    N.muted = m;
    if (N.current && N.current.audio) N.current.audio.muted = m;
  };

  function fetchLine(text) {
    if (N.mode !== 'ai') return Promise.resolve(null);
    if (!N.cache.has(text)) {
      N.cache.set(text, fetch('/api/tts?text=' + encodeURIComponent(text))
        .then((r) => (r.ok ? r.blob() : null))
        .then((b) => (b && b.size > 200 ? URL.createObjectURL(b) : null))
        .catch(() => null)
        .then((url) => {
          if (!url) N.cache.delete(text);
          return url;
        }));
    }
    return N.cache.get(text);
  }

  // Start downloading lines before they're needed
  N.prefetch = function (lines) {
    (lines || []).filter(Boolean).forEach((l) => fetchLine(clean(l)));
  };

  function clean(text) {
    return String(text).replace(/_{2,}/g, 'blank').replace(/\s+/g, ' ').trim();
  }

  function playUrl(url, gen) {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      audio.muted = N.muted;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        N.current = null;
        resolve(true);
      };
      N.current = { audio, stop: () => { audio.pause(); done(); } };
      audio.addEventListener('ended', done);
      audio.addEventListener('error', () => { finished = true; N.current = null; resolve(false); });
      audio.play().catch(() => { finished = true; N.current = null; resolve(false); });
      // Safety net in case 'ended' never fires
      audio.addEventListener('loadedmetadata', () => {
        if (isFinite(audio.duration)) setTimeout(done, audio.duration * 1000 + 1500);
      });
      setTimeout(done, 30000);
      if (gen !== N.gen) N.current && N.current.stop();
    });
  }

  function browserSay(text, gen) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window) || N.muted || !speechSynthesis.getVoices().length) return setTimeout(resolve, Math.min(4000, 400 + text.length * 45));
      const u = new SpeechSynthesisUtterance(text);
      if (N.voice) u.voice = N.voice;
      u.lang = (N.voice && N.voice.lang) || 'en-US';
      // Slower and lower, for a big jolly Santa (some natural voices ignore pitch)
      u.rate = 0.94;
      u.pitch = 0.7;
      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        N.current = null;
        resolve();
      };
      u.onend = done;
      // Blocked or missing voice: keep the caption up long enough to read instead
      u.onerror = () => setTimeout(done, Math.min(4000, 400 + text.length * 45));
      N.current = { stop: () => { speechSynthesis.cancel(); done(); } };
      // Chrome sometimes never fires onend: fall back on an estimate
      setTimeout(done, 2500 + text.length * 95);
      speechSynthesis.speak(u);
      if (gen !== N.gen) N.current && N.current.stop();
    });
  }

  async function speakOne(text, gen) {
    if (gen !== N.gen) return;
    N.onCaption(text);
    N.onSpeaking(true);
    try {
      if (N.mode === 'off') {
        await new Promise((r) => setTimeout(r, Math.min(3500, 600 + text.length * 40)));
      } else {
        let ok = false;
        if (N.mode === 'ai') {
          const url = await fetchLine(text);
          if (gen !== N.gen) return;
          if (url) ok = await playUrl(url, gen);
        }
        if (!ok && gen === N.gen) await browserSay(text, gen);
      }
    } finally {
      if (gen === N.gen) N.onSpeaking(false);
    }
  }

  /** Speak lines in order. Resolves when they've all been said (or interrupted). */
  N.say = function (lines, opts = {}) {
    const list = (Array.isArray(lines) ? lines : [lines]).filter(Boolean).map(clean);
    if (opts.interrupt) N.stop();
    list.forEach((l) => fetchLine(l));
    const gen = N.gen;
    const p = N.queue.then(async () => {
      for (const l of list) {
        if (gen !== N.gen) return;
        await speakOne(l, gen);
        if (gen === N.gen && opts.gap !== 0) await new Promise((r) => setTimeout(r, opts.gap || 180));
      }
    });
    N.queue = p.catch(() => {});
    return p;
  };

  N.stop = function () {
    N.gen++;
    if (N.current) N.current.stop();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    N.onSpeaking(false);
    N.onCaption('');
    N.queue = Promise.resolve();
  };

  window.Narrator = N;
})();
