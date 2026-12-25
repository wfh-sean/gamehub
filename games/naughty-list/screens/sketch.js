/* Drawing helpers shared by the TV and the phones.
   Drawings are stored as strokes on a 1000 x 750 board. */
(function () {
  const W = 1000;
  const H = 750;
  const PALETTE = ['#1d1d1f', '#e63946', '#2a9d8f', '#f4a261', '#3a86ff', '#ffffff', '#8d6e63', '#ffbe0b', '#7b2cbf', '#ff8fab'];

  function fit(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h };
  }

  function countPoints(strokes) {
    return strokes.reduce((n, s) => n + s.p.length / 2, 0);
  }

  /** Draws strokes; `limit` is how many points to draw (for the replay animation). */
  function draw(canvas, strokes, limit = Infinity) {
    const { w, h } = fit(canvas);
    const ctx = canvas.getContext('2d');
    const sx = w / W;
    const sy = h / H;
    const s = Math.min(sx, sy);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let left = limit;
    for (const st of strokes || []) {
      if (left <= 0) break;
      const pts = st.p;
      const n = Math.min(pts.length / 2, left);
      left -= n;
      ctx.strokeStyle = st.c;
      ctx.lineWidth = st.w * (s / Math.min(sx, sy));
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      if (n === 1) ctx.lineTo(pts[0] + 0.1, pts[1] + 0.1);
      for (let i = 1; i < n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
      ctx.stroke();
    }
  }

  /** Re-draws the picture stroke by stroke over `ms` milliseconds. */
  function replay(canvas, strokes, ms = 2600, alive = () => true) {
    const total = countPoints(strokes || []);
    return new Promise((resolve) => {
      if (!total || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        draw(canvas, strokes);
        return resolve();
      }
      const t0 = performance.now();
      const step = (t) => {
        if (!alive()) return resolve();
        const k = Math.min(1, (t - t0) / ms);
        draw(canvas, strokes, Math.ceil(total * k));
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  window.Sketch = { W, H, PALETTE, draw, replay, fit };
})();
