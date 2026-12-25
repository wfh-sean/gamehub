/* Background snow and the winner confetti, drawn on canvases behind/above the stage. */
(function () {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function sizeCanvas(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    c.style.width = innerWidth + 'px';
    c.style.height = innerHeight + 'px';
    return dpr;
  }

  function snow(canvas) {
    if (!canvas) return;
    let dpr = sizeCanvas(canvas);
    addEventListener('resize', () => (dpr = sizeCanvas(canvas)));
    const ctx = canvas.getContext('2d');
    const flakes = Array.from({ length: reduce ? 0 : 70 }, () => ({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3.2, s: 0.00012 + Math.random() * 0.0003, d: Math.random() * Math.PI * 2,
    }));
    let last = performance.now();
    function frame(t) {
      const dt = Math.min(60, t - last);
      last = t;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (const f of flakes) {
        f.y += f.s * dt;
        f.d += 0.0008 * dt;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        const x = (f.x + Math.sin(f.d) * 0.01) * canvas.width;
        ctx.beginPath();
        ctx.arc(x, f.y * canvas.height, f.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  const COLORS = ['#d7263d', '#f3b61f', '#23a566', '#ffffff', '#3a86ff'];
  function confetti(canvas, ms = 4500) {
    if (!canvas || reduce) return;
    const dpr = sizeCanvas(canvas);
    const ctx = canvas.getContext('2d');
    const bits = Array.from({ length: 220 }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * canvas.width * 0.3,
      y: canvas.height * 0.55,
      vx: (Math.random() - 0.5) * 18 * dpr,
      vy: (-12 - Math.random() * 16) * dpr,
      w: (6 + Math.random() * 8) * dpr,
      h: (8 + Math.random() * 12) * dpr,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
    const t0 = performance.now();
    function frame(t) {
      const k = t - t0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const b of bits) {
        b.vy += 0.42 * dpr;
        b.vx *= 0.99;
        b.x += b.vx;
        b.y += b.vy;
        b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.globalAlpha = Math.max(0, 1 - k / ms);
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.r * 2)));
        ctx.restore();
      }
      if (k < ms) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(frame);
  }

  window.FX = { snow, confetti };
})();
