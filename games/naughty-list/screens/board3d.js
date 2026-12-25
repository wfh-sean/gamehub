/* The 3D North Pole Party board (Three.js). Same interface as the flat 2D board in board-host.js.
   Board coordinates (1600 x 800) map onto the ground: 40 board pixels = 1 unit. */
(function () {
  const U = 40;
  const toX = (x) => (x - 800) / U;
  const toZ = (y) => (y - 400) / U;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SPACE = {
    gift: { fill: '#23a566', ring: 0x0f6b3f, label: '+' },
    coal: { fill: '#2e2a28', ring: 0x111111, label: '−' },
    event: { fill: '#f3b61f', ring: 0xa87a00, label: '?' },
    item: { fill: '#7b2cbf', ring: 0x4a1878, label: '🎁' },
    santa: { fill: '#d7263d', ring: 0x8c1424, label: '🎅' },
  };
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  function supported() {
    if (!window.THREE) return false;
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) {
      return false;
    }
  }

  function canvasTex(T, w, hgt, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = hgt;
    draw(c.getContext('2d'), w, hgt);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function textSprite(T, text, { size = 64, color = '#fff', stroke = 'rgba(0,0,0,.55)', font = 'bold', height = 0.9, bg = null } = {}) {
    const fontStr = `${font} ${size}px "Atkinson Hyperlegible", ${EMOJI}`;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = fontStr;
    const w = Math.ceil(probe.measureText(text).width + size * 0.8);
    const hgt = Math.ceil(size * 1.5);
    const tex = canvasTex(T, w, hgt, (ctx) => {
      ctx.font = fontStr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (bg) {
        ctx.fillStyle = bg;
        const r = hgt / 2;
        ctx.beginPath();
        ctx.roundRect(2, 2, w - 4, hgt - 4, r);
        ctx.fill();
      }
      if (stroke) {
        ctx.lineWidth = size * 0.14;
        ctx.strokeStyle = stroke;
        ctx.strokeText(text, w / 2, hgt / 2);
      }
      ctx.fillStyle = color;
      ctx.fillText(text, w / 2, hgt / 2);
    });
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.scale.set((height * w) / hgt, height, 1);
    return sp;
  }

  function emojiSprite(T, emoji, scale) {
    const tex = canvasTex(T, 256, 256, (ctx) => {
      ctx.font = `200px ${EMOJI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, 128, 140);
    });
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true }));
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  function create(container, B) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const canvas = renderer.domElement;
    canvas.className = 'board3d';

    const scene = new T.Scene();
    scene.background = new T.Color(0x0d3125);
    scene.fog = new T.Fog(0x0d3125, 55, 110);
    const camera = new T.PerspectiveCamera(36, 16 / 9, 0.1, 300);

    // Lights
    scene.add(new T.HemisphereLight(0xe6f2ff, 0x29453a, 1.15));
    const sun = new T.DirectionalLight(0xfff4e0, 1.9);
    sun.position.set(-16, 30, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 18, bottom: -18, near: 1, far: 80 });
    sun.shadow.bias = -0.0006;
    scene.add(sun);

    // Snowy ground and a raised "island" under the board
    const ground = new T.Mesh(new T.CircleGeometry(95, 64), new T.MeshStandardMaterial({ color: 0xdde9f1, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const island = new T.Mesh(new T.CylinderGeometry(1, 1, 0.4, 64), new T.MeshStandardMaterial({ color: 0xf3f8fb, roughness: 0.95 }));
    island.scale.set(22, 1, 12.5);
    island.position.y = -0.18;
    island.receiveShadow = true;
    scene.add(island);

    const nodes = new Map(B.nodes.map((n) => [n.id, n]));

    // Paths: snowy trail boxes with candy-cane dashes
    const trailMat = new T.MeshStandardMaterial({ color: 0xf8f1e2, roughness: 0.9 });
    const dashGeo = new T.BoxGeometry(0.34, 0.04, 0.12);
    const dashMat = new T.MeshStandardMaterial({ color: 0xd7263d, roughness: 0.6 });
    const dashes = [];
    for (const n of B.nodes) {
      for (const nx of n.next) {
        const m = nodes.get(nx);
        const x1 = toX(n.x);
        const z1 = toZ(n.y);
        const x2 = toX(m.x);
        const z2 = toZ(m.y);
        const len = Math.hypot(x2 - x1, z2 - z1);
        const ang = -Math.atan2(z2 - z1, x2 - x1);
        const trail = new T.Mesh(new T.BoxGeometry(len, 0.16, 1.15), trailMat);
        trail.position.set((x1 + x2) / 2, 0.08, (z1 + z2) / 2);
        trail.rotation.y = ang;
        trail.receiveShadow = true;
        scene.add(trail);
        for (let d = 0.9; d < len - 0.9; d += 0.7) dashes.push({ x: x1 + ((x2 - x1) * d) / len, z: z1 + ((z2 - z1) * d) / len, ang });
      }
    }
    const dashMesh = new T.InstancedMesh(dashGeo, dashMat, dashes.length);
    const tmp = new T.Object3D();
    dashes.forEach((d, i) => {
      tmp.position.set(d.x, 0.18, d.z);
      tmp.rotation.set(0, d.ang, 0);
      tmp.updateMatrix();
      dashMesh.setMatrixAt(i, tmp.matrix);
    });
    scene.add(dashMesh);

    // Spaces
    const topTex = {};
    for (const [k, st] of Object.entries(SPACE)) {
      topTex[k] = canvasTex(T, 256, 256, (ctx) => {
        ctx.fillStyle = st.fill;
        ctx.beginPath();
        ctx.arc(128, 128, 126, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = st.label.length > 1 ? `130px ${EMOJI}` : 'bold 190px "Atkinson Hyperlegible", sans-serif';
        ctx.fillText(st.label, 128, st.label.length > 1 ? 140 : 140);
      });
    }
    const spaceGeo = new T.CylinderGeometry(0.82, 0.9, 0.34, 40);
    const topGeo = new T.CircleGeometry(0.74, 40);
    for (const n of B.nodes) {
      const st = SPACE[n.type] || SPACE.gift;
      const base = new T.Mesh(spaceGeo, new T.MeshStandardMaterial({ color: st.ring, roughness: 0.5 }));
      base.position.set(toX(n.x), 0.2, toZ(n.y));
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);
      const top = new T.Mesh(topGeo, new T.MeshStandardMaterial({ map: topTex[n.type] || topTex.gift, roughness: 0.4 }));
      top.rotation.x = -Math.PI / 2;
      top.position.set(toX(n.x), 0.375, toZ(n.y));
      scene.add(top);
    }
    const start = nodes.get(B.start);
    if (start) {
      const lbl = textSprite(T, 'START', { size: 56, color: '#f3b61f', height: 0.62 });
      lbl.position.set(toX(start.x) + 1.6, 0.6, toZ(start.y) + 0.2);
      scene.add(lbl);
    }
    const fork = nodes.get(B.fork);
    if (fork) {
      const a = textSprite(T, '⬆️ Scenic route', { size: 52, height: 0.62, bg: 'rgba(8,34,25,.75)', stroke: null });
      a.position.set(toX(fork.x) + 2.6, 0.9, toZ(fork.y) - 2.2);
      const b = textSprite(T, '➡️ Krampus Alley', { size: 52, height: 0.62, bg: 'rgba(140,20,36,.8)', stroke: null });
      b.position.set(toX(fork.x) + 2.8, 0.9, toZ(fork.y) + 1.5);
      scene.add(a, b);
    }

    // Landmarks: big emoji standing on snow mounds
    const moundGeo = new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const moundMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    for (const l of B.landmarks || []) {
      const x = toX(l.x);
      const z = toZ(l.y);
      const m = new T.Mesh(moundGeo, moundMat);
      m.scale.set(1.7, 0.55, 1.2);
      m.position.set(x, 0, z);
      m.receiveShadow = true;
      scene.add(m);
      const e = emojiSprite(T, l.emoji, 2.6);
      e.position.set(x, 1.75, z);
      scene.add(e);
      const t = textSprite(T, l.label, { size: 44, height: 0.5, bg: 'rgba(8,34,25,.7)', stroke: null });
      t.position.set(x, 0.42, z + 1.45);
      scene.add(t);
    }

    // Pine trees around the edge of the island and in a few open spots
    const treeSpots = [];
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + Math.random() * 0.08;
      const r = 1.08 + Math.random() * 0.16;
      treeSpots.push([Math.cos(a) * 22 * r, Math.sin(a) * 12.5 * r, 0.8 + Math.random() * 0.6]);
    }
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.35 + Math.random() * 0.9;
      treeSpots.push([Math.cos(a) * 22 * r, Math.sin(a) * 12.5 * r, 1 + Math.random() * 0.9]);
    }
    const coneGeo = new T.ConeGeometry(1, 1.6, 9);
    const coneMat = new T.MeshStandardMaterial({ color: 0x1d6b45, roughness: 0.85, flatShading: true });
    const capMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const trunkGeo = new T.CylinderGeometry(0.18, 0.22, 0.6, 6);
    const trunkMat = new T.MeshStandardMaterial({ color: 0x6b4423 });
    const levels = [[1, 0.8], [0.78, 1.5], [0.55, 2.15]];
    const cones = new T.InstancedMesh(coneGeo, coneMat, treeSpots.length * 3);
    const caps = new T.InstancedMesh(coneGeo, capMat, treeSpots.length);
    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
    cones.castShadow = true;
    caps.castShadow = true;
    treeSpots.forEach(([x, z, s], i) => {
      levels.forEach(([w, y], k) => {
        tmp.position.set(x, y * s, z);
        tmp.rotation.set(0, Math.random() * 3, 0);
        tmp.scale.set(w * s, s, w * s);
        tmp.updateMatrix();
        cones.setMatrixAt(i * 3 + k, tmp.matrix);
      });
      tmp.position.set(x, 2.55 * s, z);
      tmp.scale.set(0.3 * s, 0.32 * s, 0.3 * s);
      tmp.updateMatrix();
      caps.setMatrixAt(i, tmp.matrix);
      tmp.position.set(x, 0.3 * s, z);
      tmp.scale.set(s, s, s);
      tmp.updateMatrix();
      trunks.setMatrixAt(i, tmp.matrix);
    });
    scene.add(cones, caps, trunks);

    // Falling snow
    const flakes = 700;
    const snowGeo = new T.BufferGeometry();
    const snowPos = new Float32Array(flakes * 3);
    for (let i = 0; i < flakes; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 60;
      snowPos[i * 3 + 1] = Math.random() * 25;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    snowGeo.setAttribute('position', new T.BufferAttribute(snowPos, 3));
    const snow = new T.Points(snowGeo, new T.PointsMaterial({ color: 0xffffff, size: 0.14, transparent: true, opacity: 0.85, depthWrite: false }));
    if (!reduce) scene.add(snow);

    // The Christmas Star
    const shape = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.42 : 1;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const starGeo = new T.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
    starGeo.center();
    const starMesh = new T.Mesh(starGeo, new T.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffa000, emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.3 }));
    starMesh.castShadow = true;
    const glow = new T.Sprite(new T.SpriteMaterial({
      map: canvasTex(T, 128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,220,120,.9)');
        g.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
      }),
      transparent: true,
      depthWrite: false,
    }));
    glow.scale.set(5, 5, 1);
    starMesh.scale.set(1.35, 1.35, 1.35);
    const starLight = new T.PointLight(0xffc860, 30, 9, 1.6);
    const starG = new T.Group();
    starG.add(glow, starMesh, starLight);
    scene.add(starG);
    const starState = { from: null, to: null, t0: 0, dur: 1400 };

    // Tokens
    const tokens = new Map();
    const tokenTex = (p) => canvasTex(T, 256, 256, (ctx) => {
      ctx.fillStyle = '#fffdf6';
      ctx.beginPath();
      ctx.arc(128, 128, 112, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 22;
      ctx.strokeStyle = p.color;
      ctx.stroke();
      ctx.font = `150px ${EMOJI}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.avatar, 128, 142);
    });
    const ringGeo = new T.TorusGeometry(0.78, 0.09, 10, 40);
    const ringMat = new T.MeshStandardMaterial({ color: 0xf3b61f, emissive: 0xf3b61f, emissiveIntensity: 0.8 });
    function ensureToken(p) {
      let t = tokens.get(p.id);
      if (t) return t;
      const g = new T.Group();
      const base = new T.Mesh(new T.CylinderGeometry(0.42, 0.52, 0.3, 24), new T.MeshStandardMaterial({ color: p.color, roughness: 0.45 }));
      base.position.y = 0.15;
      base.castShadow = true;
      const pole = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.7, 8), new T.MeshStandardMaterial({ color: 0xeeeeee }));
      pole.position.y = 0.6;
      pole.castShadow = true;
      const face = new T.Sprite(new T.SpriteMaterial({ map: tokenTex(p) }));
      face.scale.set(1.25, 1.25, 1);
      face.position.y = 1.45;
      const ring = new T.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      ring.visible = false;
      g.add(base, pole, face, ring);
      g.position.set(0, 0.36, 0);
      scene.add(g);
      t = { g, ring, face, x: 800, y: 400, lift: 0, pulse: 0 };
      tokens.set(p.id, t);
      return t;
    }

    // Floating "+3 🍪" labels
    const floaters = [];
    function float(id, text, up) {
      const t = tokens.get(id);
      if (!t) return;
      const sp = textSprite(T, text, { size: 64, height: 0.8, color: up ? '#7dffb4' : '#ff8a95' });
      sp.position.copy(t.g.position).add(new T.Vector3(0, 2.4, 0));
      scene.add(sp);
      floaters.push({ sp, t0: performance.now() });
    }

    // Camera: overview of the whole board, or following one token
    const cam = { mode: 'overview', id: null, pos: new T.Vector3(), look: new T.Vector3(), want: new T.Vector3(), wantLook: new T.Vector3(), first: true };
    function overviewPose(aspect) {
      // Back the camera off until the whole board (about 36 x 19 units) fits
      const fovV = (camera.fov * Math.PI) / 180;
      const fovH = 2 * Math.atan(Math.tan(fovV / 2) * aspect);
      const needW = 35 / (2 * Math.tan(fovH / 2));
      const needH = 19.5 / (2 * Math.tan(fovV / 2));
      const d = Math.max(needW, needH);
      const tilt = 1.08; // radians from horizontal
      cam.want.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d + 0.8);
      cam.wantLook.set(0, 0, 0.9);
    }

    let size = { w: 1, h: 1 };
    function resize() {
      const r = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (w === size.w && h === size.h) return;
      size = { w, h };
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize);

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      resize();
      // tokens
      for (const t of tokens.values()) {
        t.g.position.set(toX(t.x), 0.36 + t.lift / U, toZ(t.y));
        if (t.pulse && now - t.pulse < 600) {
          const k = (now - t.pulse) / 600;
          const sc = 1 + Math.sin(Math.PI * k) * 0.45;
          t.g.scale.set(sc, sc, sc);
        } else t.g.scale.set(1, 1, 1);
        if (t.ring.visible) {
          t.ring.rotation.z += dt * 2;
          const s = 1 + Math.sin(now / 250) * 0.08;
          t.ring.scale.set(s, s, s);
        }
      }
      // star
      let sx;
      let sz;
      if (starState.to != null) {
        const to = nodes.get(starState.to);
        if (starState.from != null && now - starState.t0 < starState.dur) {
          const from = nodes.get(starState.from);
          const k = (now - starState.t0) / starState.dur;
          const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          sx = toX(from.x) + (toX(to.x) - toX(from.x)) * e;
          sz = toZ(from.y) + (toZ(to.y) - toZ(from.y)) * e;
          starG.position.set(sx, 2.3 + Math.sin(Math.PI * k) * 7, sz);
        } else {
          sx = toX(to.x);
          sz = toZ(to.y);
          starG.position.set(sx, 2.3 + Math.sin(now / 500) * 0.25, sz);
        }
        starMesh.rotation.y += dt * 1.6;
      }
      // snow
      if (!reduce) {
        const a = snowGeo.attributes.position.array;
        for (let i = 0; i < flakes; i++) {
          a[i * 3 + 1] -= dt * (1.2 + (i % 5) * 0.25);
          a[i * 3] += Math.sin(now / 900 + i) * dt * 0.3;
          if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 25;
        }
        snowGeo.attributes.position.needsUpdate = true;
      }
      // floaters
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        const k = (now - f.t0) / 2000;
        f.sp.position.y += dt * 1.2;
        f.sp.material.opacity = Math.max(0, 1 - k);
        if (k >= 1) {
          scene.remove(f.sp);
          f.sp.material.map.dispose();
          f.sp.material.dispose();
          floaters.splice(i, 1);
        }
      }
      // camera
      if (cam.mode === 'follow' && tokens.get(cam.id)) {
        const p = tokens.get(cam.id).g.position;
        cam.wantLook.set(p.x, 0.6, p.z);
        cam.want.set(p.x * 0.85, 13.5, p.z + 11.5);
      } else overviewPose(camera.aspect);
      const k = cam.first ? 1 : 1 - Math.exp(-dt * 2.6);
      cam.first = false;
      cam.pos.lerp(cam.want, k);
      cam.look.lerp(cam.wantLook, k);
      camera.position.copy(cam.pos);
      camera.lookAt(cam.look);
      renderer.render(scene, camera);
    }

    let running = false;
    const api = {
      kind: '3d',
      canvas,
      attach(box) {
        container = box;
        box.prepend(canvas);
        ro.disconnect();
        ro.observe(box);
        size = { w: 0, h: 0 };
        cam.first = true;
        if (!running) {
          running = true;
          last = performance.now();
          renderer.setAnimationLoop(frame);
        }
      },
      detachIfGone() {
        if (!canvas.isConnected && running) {
          running = false;
          renderer.setAnimationLoop(null);
        }
      },
      // A new game deals a new board: free this one's graphics memory
      destroy() {
        running = false;
        renderer.setAnimationLoop(null);
        clearInterval(api.timer);
        ro.disconnect();
        canvas.remove();
        renderer.dispose();
        if (renderer.forceContextLoss) renderer.forceContextLoss();
      },
      ensureToken: (p) => ensureToken(p),
      removeToken(id) {
        const t = tokens.get(id);
        if (t) scene.remove(t.g);
        tokens.delete(id);
      },
      tokenIds: () => [...tokens.keys()],
      setXY(id, x, y, lift = 0) {
        const t = tokens.get(id);
        if (!t) return;
        t.x = x;
        t.y = y;
        t.lift = lift;
      },
      getXY(id) {
        const t = tokens.get(id);
        return t ? [t.x, t.y] : null;
      },
      setActive(id) {
        for (const [k, t] of tokens) t.ring.visible = k === id;
      },
      placeStar(id, animate) {
        starState.from = animate ? starState.to : null;
        starState.to = id;
        starState.t0 = performance.now();
      },
      float,
      pulse(id) {
        const t = tokens.get(id);
        if (t) t.pulse = performance.now();
      },
      projectile(from, to, emoji) {
        return new Promise((resolve) => {
          const sp = emojiSprite(T, emoji, 1.1);
          scene.add(sp);
          const t0 = performance.now();
          const step = (now) => {
            const k = Math.min(1, (now - t0) / 750);
            sp.position.set(toX(from[0] + (to[0] - from[0]) * k), 1.6 + Math.sin(Math.PI * k) * 5, toZ(from[1] + (to[1] - from[1]) * k));
            if (k < 1) requestAnimationFrame(step);
            else {
              scene.remove(sp);
              resolve();
            }
          };
          requestAnimationFrame(step);
        });
      },
      focus(id) {
        if (id && tokens.get(id)) {
          cam.mode = 'follow';
          cam.id = id;
        } else {
          cam.mode = 'overview';
          cam.id = null;
        }
      },
    };
    // Stop rendering when the board is off screen (during minigames)
    api.timer = setInterval(() => api.detachIfGone(), 1000);
    return api;
  }

  let cached = null;
  window.Board3D = {
    supported,
    // Reuses one renderer for the whole game, so returning from a minigame is instant
    attach(container, B) {
      const key = B.id || `${B.nodes.length}:${(B.landmarks || []).map((l) => l.label).join('|')}`;
      if (!cached || cached.key !== key) {
        if (cached) cached.api.destroy();
        cached = { key, api: create(container, B) };
      }
      cached.api.attach(container);
      return cached.api;
    },
  };
})();
