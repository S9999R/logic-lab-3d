/* Logic Lab 3D — Three.js board: PCB, parts, sockets, jumper wires, picking, camera. */
(function (global) {
  'use strict';
  const T = global.THREE;
  const SEGS = global.LogicSim.SEGS;

  const HIGH = new T.Color('#39ff88');
  const LOWC = new T.Color('#1b2a22');
  const SOCK_TOP = 0.18, PLUG_H = 0.26, WIRE_Y = SOCK_TOP + PLUG_H + 0.06;   // plugs stack PLUG_H high on a socket

  // ---------- geometry per part type ----------
  function geom(p) {
    const t = p.type;
    const range = (n, start, step) => Array.from({ length: n }, (_, i) => start + i * step);
    if (t === 'switch' || t === 'button') {
      const d = p.small ? 1.5 : 2.0, w = 1.3;
      return { w, d, pins: { out: p.pin === 'right' ? [w / 2 + 0.45, 0] : [0, -d / 2 - 0.45] } };
    }
    if (t === 'railH' || t === 'railL') return { w: 1.4, d: 1.2, pins: { out: [0.25, 0] } };
    if (t === 'led') return { w: 1.4, d: 1.2, pins: { in: [-0.75, 0] } };
    if (t === 'not1') return { w: 2.0, d: 1.3, pins: { a: [-1.35, 0], y: [1.35, 0] } };
    if (t === 'and4') return { w: 2.0, d: 2.2, pins: { a: [-1.35, -0.84], b: [-1.35, -0.28], c: [-1.35, 0.28], d: [-1.35, 0.84], y: [1.35, 0] } };
    if (t === 'and3' || t === 'or3') return { w: 2.0, d: 1.7, pins: { a: [-1.35, -0.55], b: [-1.35, 0], c: [-1.35, 0.55], y: [1.35, 0] } };
    if (t === 'or8') { const pins = { y: [1.35, 0] }; range(8, -1.75, 0.5).forEach((z, k) => pins['i' + k] = [-1.35, z]); return { w: 2.0, d: 4.6, pins }; }
    if (t === 'fa') return { w: 2.6, d: 2.4, pins: { A: [-0.55, 1.55], B: [0.55, 1.55], S: [0.6, -1.55], Cin: [1.65, 0], Cout: [-1.65, 0] } };
    if (t === 'dec38') { const pins = { A2: [-1.65, -1.2], A1: [-1.65, 0], A0: [-1.65, 1.2] }; range(8, -1.75, 0.5).forEach((z, k) => pins['D' + k] = [1.65, z]); return { w: 2.6, d: 4.6, pins }; }
    if (t === 'bcd7') { const pins = { D3: [-1.65, -1.2], D2: [-1.65, -0.4], D1: [-1.65, 0.4], D0: [-1.65, 1.2] }; SEGS.forEach((s, k) => pins[s] = [1.65, -1.5 + 0.5 * k]); return { w: 2.6, d: 4.0, pins }; }
    if (t === 'seg7') { const pins = {}; SEGS.forEach((s, k) => pins[s] = [-1.85, -1.5 + 0.5 * k]); return { w: 3.0, d: 4.0, pins }; }
    if (t === 'jkff') return { w: 2.4, d: 2.6, pins: { J: [-1.55, -0.8], C: [-1.55, 0], K: [-1.55, 0.8], Q: [1.55, -0.8], Qn: [1.55, 0.8] } };
    // 2-input gates
    const d = p.compact ? 1.3 : 1.6, o = p.compact ? 0.3 : 0.4;
    return { w: 2.0, d, pins: { a: [-1.35, -o], b: [-1.35, o], y: [1.35, 0] } };
  }

  const SYMBOL = { and2: '&', and3: '&', and4: '&', or2: '≥1', or3: '≥1', or8: '≥1', xor2: '=1', nand2: '&', nor2: '≥1', not1: '1' };
  const PIN_LABEL = { Qn: 'Q̄', Cin: 'Cin', Cout: 'Co' };

  function canvasTex(wu, du, draw, ppu) {
    ppu = ppu || 96;
    const c = document.createElement('canvas');
    c.width = Math.max(32, Math.round(wu * ppu)); c.height = Math.max(32, Math.round(du * ppu));
    const g = c.getContext('2d');
    draw(g, c.width, c.height, ppu);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  function pcbTexture() {
    return canvasTex(28, 18, (g, W, H, s) => {
      g.fillStyle = '#16783c'; g.fillRect(0, 0, W, H);
      // copper traces
      let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.strokeStyle = 'rgba(120,220,120,0.16)'; g.lineWidth = 3;
      for (let i = 0; i < 90; i++) {
        let x = rnd() * W, y = rnd() * H; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { if (rnd() < 0.5) x += (rnd() - 0.5) * 500; else y += (rnd() - 0.5) * 300; g.lineTo(x, y); }
        g.stroke();
      }
      g.fillStyle = 'rgba(160,230,160,0.18)';
      for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(rnd() * W, rnd() * H, 5, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 4; g.strokeRect(0.35 * s, 0.35 * s, W - 0.7 * s, H - 0.7 * s);
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold ' + (0.42 * s) + 'px Arial'; g.textAlign = 'right';
      g.fillText('DIGITAL TRAINER · LOGIC LAB 3D', W - 0.7 * s, 0.95 * s);
    }, 64);
  }

  function silkLabel(text, sub, color) {
    const w = 2.2, d = sub ? 0.95 : 0.6;
    const tex = canvasTex(w, d, (g, W, H, s) => {
      g.fillStyle = color || 'rgba(255,255,255,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold ' + (0.42 * s) + 'px Arial'; g.fillText(text, W / 2, sub ? 0.3 * s : H / 2);
      if (sub) { g.font = (0.3 * s) + 'px Arial'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText(sub, W / 2, 0.7 * s); }
    }, 128);
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  function chipTopTexture(p, G) {
    return canvasTex(G.w, G.d, (g, W, H, s) => {
      g.fillStyle = '#17191e'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#3a3f4a'; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
      g.fillStyle = '#2b2f38'; g.beginPath(); g.arc(0.22 * s, 0.22 * s, 0.09 * s, 0, 7); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const sym = SYMBOL[p.type];
      g.fillStyle = '#f4f4f4';
      if (sym) {
        g.font = 'bold ' + (Math.min(G.d, 1.6) * 0.55 * s) + 'px Arial';
        g.fillText(sym, W / 2, H / 2 - (p.compact ? 0 : 0.08 * s));
        if (p.type === 'nand2' || p.type === 'nor2' || p.type === 'not1') { g.strokeStyle = '#f4f4f4'; g.lineWidth = 4; g.beginPath(); g.arc(W - 0.25 * s, H / 2, 0.11 * s, 0, 7); g.stroke(); }
        if (!p.compact) { g.font = (0.22 * s) + 'px Arial'; g.fillStyle = '#9aa3b2'; g.fillText(p.label || '', W / 2, H - 0.2 * s); }
      } else {
        g.font = 'bold ' + (0.32 * s) + 'px Arial';
        g.fillText(p.label || p.type, W / 2, p.type === 'seg7' ? 0.25 * s : H / 2);
      }
      // pin names along edges
      g.font = 'bold ' + (0.2 * s) + 'px Arial'; g.fillStyle = '#cfd6e2';
      for (const [name, [dx, dz]] of Object.entries(G.pins)) {
        if (sym) continue;
        const px = (dx / G.w + 0.5) * W, pz = (dz / G.d + 0.5) * H;
        const label = PIN_LABEL[name] || name;
        let x = Math.min(Math.max(px, 0.25 * s), W - 0.25 * s), z = Math.min(Math.max(pz, 0.16 * s), H - 0.16 * s);
        if (dx < -G.w / 2) { g.textAlign = 'left'; x = 0.08 * s; }
        else if (dx > G.w / 2) { g.textAlign = 'right'; x = W - 0.08 * s; }
        else g.textAlign = 'center';
        g.fillText(label, x, z);
      }
    }, 110);
  }

  // ---------- Board class ----------
  class Board3D {
    constructor(container, cb) {
      this.container = container;
      this.cb = cb;
      this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
      this.renderer.toneMapping = T.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      container.appendChild(this.renderer.domElement);
      this.canvas = this.renderer.domElement;

      this.scene = new T.Scene();
      this.scene.background = new T.Color('#0e1116');
      this.scene.fog = new T.Fog('#0e1116', 45, 90);
      this.camera = new T.PerspectiveCamera(42, 1, 0.1, 200);
      this.cam = { theta: 0, phi: 0.62, r: 27, target: new T.Vector3(0, 0, 0.6) };
      this.camGoal = null;

      const hemi = new T.HemisphereLight('#dfe8ff', '#1a2418', 1.15); this.scene.add(hemi);
      const key = new T.DirectionalLight('#ffffff', 2.2);
      key.position.set(-8, 22, 12); key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      Object.assign(key.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 1, far: 60 });
      key.shadow.bias = -0.0005;
      this.scene.add(key);
      const fill = new T.DirectionalLight('#9fc4ff', 0.5); fill.position.set(10, 8, -10); this.scene.add(fill);

      // base + PCB
      const base = new T.Mesh(new T.BoxGeometry(30, 0.8, 20), new T.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.7 }));
      base.position.y = -0.7; base.receiveShadow = true; this.scene.add(base);
      const pcbMat = [null, null, null, null, null, null].map((_, i) => i === 2 ? new T.MeshStandardMaterial({ map: pcbTexture(), roughness: 0.55, metalness: 0.05 }) : new T.MeshStandardMaterial({ color: '#0f5f2e', roughness: 0.6 }));
      const pcb = new T.Mesh(new T.BoxGeometry(28, 0.3, 18), pcbMat);
      pcb.position.y = -0.15; pcb.receiveShadow = true; this.scene.add(pcb);
      const desk = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#1a1d23', roughness: 0.95 }));
      desk.rotation.x = -Math.PI / 2; desk.position.y = -1.1; desk.receiveShadow = true; this.scene.add(desk);
      this.boardPlane = new T.Plane(new T.Vector3(0, 1, 0), -0.35);

      this.levelGroup = new T.Group(); this.scene.add(this.levelGroup);
      this.wireGroup = new T.Group(); this.scene.add(this.wireGroup);

      // shared resources
      this.mat = {
        sockIn: new T.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.85, roughness: 0.3 }),
        sockOut: new T.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.85, roughness: 0.3 }),
        hole: new T.MeshBasicMaterial({ color: '#050505' }),
        hit: new T.MeshBasicMaterial({ visible: false }),
        dot: new T.MeshBasicMaterial({ color: '#fffbd0' }),
        plug: new T.MeshStandardMaterial({ color: '#141416', roughness: 0.35, metalness: 0.15 }),
      };
      this.geo = {
        sock: new T.CylinderGeometry(0.2, 0.22, 0.16, 20),
        hole: new T.CylinderGeometry(0.09, 0.09, 0.17, 12),
        ring: new T.TorusGeometry(0.29, 0.045, 8, 28),
        hit: new T.SphereGeometry(0.34, 10, 8),
        dot: new T.SphereGeometry(0.075, 8, 6),
        plug: new T.CylinderGeometry(0.27, 0.29, PLUG_H, 28),   // black round banana-plug head
        collar: new T.CylinderGeometry(0.12, 0.17, 0.07, 16),    // wire-coloured collar on top
      };
      this.haloTex = canvasTex(1, 1, (g, W, H) => { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(255,80,60,1)'); gr.addColorStop(0.35, 'rgba(255,40,30,0.45)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }, 128);

      this.ray = new T.Raycaster();
      this.mouse = new T.Vector2();
      this.pins = {};      // pinId -> {pos, ring, hit, isOut}
      this.parts = {};     // partId -> visuals
      this.wireMeshes = [];
      this.pending = null; // pinId being wired
      this.hoverPin = null;
      this.hoverWire = null;
      this.selectedWire = null;
      this.color = '#e53935';
      this.time = 0;

      const tmpMat = new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
      this.tempLine = new T.Line(new T.BufferGeometry().setFromPoints(Array.from({ length: 32 }, () => new T.Vector3())), tmpMat);
      this.tempLine.visible = false; this.tempLine.frustumCulled = false; this.scene.add(this.tempLine);

      this.bindInput();
      this.resize();
      new ResizeObserver(() => this.resize()).observe(container);
    }

    resize() {
      const w = this.container.clientWidth || 800, h = this.container.clientHeight || 600;
      this.renderer.setSize(w, h, false);
      this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
      this.camera.aspect = w / h;
      // keep the whole board in view on narrow screens
      this.fitR = Math.min(60, Math.max(27, 15.5 / (Math.tan(T.MathUtils.degToRad(21)) * (w / h))));
      if (this.cam && !this.camGoal && this._lastFit && Math.abs(this.cam.r - this._lastFit) < 0.5) this.cam.r = this.fitR;
      this._lastFit = this.fitR;
      this.camera.updateProjectionMatrix();
    }

    // ---------- level ----------
    load(level) {
      this.clearGroup(this.levelGroup);
      this.pins = {}; this.parts = {}; this.pending = null; this.selectedWire = null;
      this.tempLine.visible = false;
      for (const p of level.parts) this.addPart(p);
      this.resetView(true);
    }

    clearGroup(g) {
      while (g.children.length) {
        const o = g.children.pop();
        o.traverse(n => {
          if (n.geometry && !n.isSprite && !Object.values(this.geo).includes(n.geometry)) n.geometry.dispose();
          const mats = Array.isArray(n.material) ? n.material : n.material ? [n.material] : [];
          for (const m of mats) { if (m.map && m.map !== this.haloTex && m.map.isTexture) m.map.dispose(); if (!Object.values(this.mat).includes(m)) m.dispose(); }
        });
      }
    }

    addSocket(group, partId, name, dx, dz, isOut, p) {
      const s = new T.Group();
      s.position.set(dx, 0, dz);
      const body = new T.Mesh(this.geo.sock, isOut ? this.mat.sockOut : this.mat.sockIn); body.position.y = 0.08; body.castShadow = true;
      const hole = new T.Mesh(this.geo.hole, this.mat.hole); hole.position.y = 0.09;
      const ring = new T.Mesh(this.geo.ring, new T.MeshStandardMaterial({ color: '#222', emissive: LOWC.clone(), emissiveIntensity: 1 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.02;
      const hit = new T.Mesh(this.geo.hit, this.mat.hit); hit.position.y = 0.2;
      const pinId = partId + '.' + name;
      hit.userData = { kind: 'pin', pin: pinId };
      s.add(body, hole, ring, hit);
      group.add(s);
      const world = new T.Vector3(p.x + dx, 0.18, p.z + dz);
      this.pins[pinId] = { pos: world, ring, hit, isOut, body, part: p, name };
    }

    addPart(p) {
      const G = geom(p);
      const grp = new T.Group(); grp.position.set(p.x, 0, p.z); this.levelGroup.add(grp);
      const V = { p, G, grp };
      this.parts[p.id] = V;
      const def = global.LogicSim.TYPES[p.type];
      for (const [name, [dx, dz]] of Object.entries(G.pins)) this.addSocket(grp, p.id, name, dx, dz, def.outs.includes(name), p);

      if (p.type === 'switch' || p.type === 'button') {
        const baseM = new T.Mesh(new T.BoxGeometry(G.w, 0.35, G.d), new T.MeshStandardMaterial({ color: '#e7e9ec', roughness: 0.4 }));
        baseM.position.y = 0.18; baseM.castShadow = true; baseM.userData = { kind: 'switch', id: p.id };
        grp.add(baseM);
        const slot = new T.Mesh(new T.BoxGeometry(0.42, 0.02, G.d * 0.62), new T.MeshStandardMaterial({ color: '#1d1f24' }));
        slot.position.y = 0.36; grp.add(slot);
        if (p.type === 'switch') {
          const lever = new T.Mesh(new T.BoxGeometry(0.36, 0.42, G.d * 0.34), new T.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.5 }));
          lever.castShadow = true; lever.userData = { kind: 'switch', id: p.id }; grp.add(lever); V.lever = lever;
          const hl = silkLabel('H', null); hl.scale.set(0.35, 0.35, 1); hl.position.set(-0.45, 0.37, -G.d * 0.3); grp.add(hl);
          const ll = silkLabel('L', null); ll.scale.set(0.35, 0.35, 1); ll.position.set(-0.45, 0.37, G.d * 0.3); grp.add(ll);
        } else {
          const cap = new T.Mesh(new T.CylinderGeometry(0.42, 0.46, 0.3, 24), new T.MeshStandardMaterial({ color: '#d32f2f', roughness: 0.35 }));
          cap.position.y = 0.5; cap.castShadow = true; cap.userData = { kind: 'switch', id: p.id }; grp.add(cap); V.cap = cap;
        }
        const ind = new T.Mesh(new T.SphereGeometry(0.13, 12, 8), new T.MeshStandardMaterial({ color: '#400', emissive: new T.Color('#ff2a1a'), emissiveIntensity: 0 }));
        ind.position.set(G.w / 2 - 0.2, 0.4, G.d / 2 - 0.25); grp.add(ind); V.ind = ind;
        const lab = silkLabel(p.label, p.sub); lab.position.set(0, 0.01, G.d / 2 + (p.sub ? 0.6 : 0.42)); grp.add(lab);
        if (p.pin === 'right') { lab.position.set(-G.w / 2 - 0.62, 0.01, 0); lab.scale.set(0.6, 0.75, 1); }
      } else if (p.type === 'led') {
        const baseM = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.16, 20), new T.MeshStandardMaterial({ color: '#ddd', metalness: 0.4, roughness: 0.4 }));
        baseM.position.set(0.25, 0.08, 0); grp.add(baseM);
        const dome = new T.Mesh(new T.SphereGeometry(0.36, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#5a0d0d', emissive: new T.Color('#ff2414'), emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.95 }));
        dome.position.set(0.25, 0.16, 0); dome.castShadow = true; grp.add(dome); V.dome = dome;
        const halo = new T.Sprite(new T.SpriteMaterial({ map: this.haloTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        halo.position.set(0.25, 0.45, 0); halo.scale.set(2.4, 2.4, 1); grp.add(halo); V.halo = halo;
        const lab = silkLabel(p.label, p.sub); lab.position.set(0, 0.01, 0.95); grp.add(lab);
      } else if (p.type === 'railH' || p.type === 'railL') {
        const isH = p.type === 'railH';
        const plate = silkLabel(isH ? 'H  (logic 1)' : 'L  (logic 0)', null, isH ? '#ff8a80' : '#90caf9');
        plate.position.set(0.1, 0.01, 0.65); plate.scale.set(0.9, 0.9, 1); grp.add(plate);
        const bar = new T.Mesh(new T.BoxGeometry(1.6, 0.05, 0.12), new T.MeshStandardMaterial({ color: isH ? '#e53935' : '#1e88e5', emissive: isH ? '#5a0000' : '#001a40' }));
        bar.position.set(0.25, 0.03, -0.38); grp.add(bar);
      } else {
        // chip / block
        const h = p.type === 'seg7' ? 0.5 : 0.38;
        const mats = Array.from({ length: 6 }, (_, i) => i === 2 ? new T.MeshStandardMaterial({ map: chipTopTexture(p, G), roughness: 0.6 }) : new T.MeshStandardMaterial({ color: '#15171b', roughness: 0.6 }));
        const body = new T.Mesh(new T.BoxGeometry(G.w - 0.2, h, G.d - 0.1), mats);
        body.position.y = h / 2 + 0.02; body.castShadow = true; body.receiveShadow = true; grp.add(body);
        // silkscreen outline
        const outline = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(G.w + 0.5, G.d + 0.4)), new T.LineBasicMaterial({ color: '#f2f2f2', transparent: true, opacity: 0.7 }));
        outline.rotation.x = -Math.PI / 2; outline.position.y = 0.005; grp.add(outline);
        if (p.type === 'seg7') this.addDigit(grp, V, h);
        if (p.type === 'jkff') { // clock bubble + triangle hint
          const bub = new T.Mesh(new T.TorusGeometry(0.12, 0.03, 6, 16), new T.MeshBasicMaterial({ color: '#ffffff' }));
          bub.rotation.x = Math.PI / 2; bub.position.set(-G.w / 2 + 0.25, h + 0.04, 0); grp.add(bub);
        }
      }
    }

    addDigit(grp, V, h) {
      const face = new T.Mesh(new T.BoxGeometry(1.9, 0.04, 3.0), new T.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.3 }));
      face.position.set(0.3, h + 0.03, 0.15); grp.add(face);
      const S = {
        a: [0, -1.2, 1], b: [0.62, -0.6, 0], c: [0.62, 0.6, 0], d: [0, 1.2, 1], e: [-0.62, 0.6, 0], f: [-0.62, -0.6, 0], g: [0, 0, 1],
      };
      V.segs = {};
      for (const k of SEGS) {
        const [x, z, horiz] = S[k];
        const m = new T.Mesh(new T.BoxGeometry(horiz ? 0.95 : 0.2, 0.05, horiz ? 0.2 : 0.95), new T.MeshStandardMaterial({ color: '#2a0806', emissive: new T.Color('#ff2a12'), emissiveIntensity: 0 }));
        m.position.set(0.3 + x, h + 0.07, 0.15 + z); grp.add(m); V.segs[k] = m;
      }
      const dp = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), new T.MeshStandardMaterial({ color: '#2a0806' })); dp.position.set(1.05, h + 0.07, 1.45); grp.add(dp);
    }

    // ---------- wires ----------
    curveFor(a, b, ya = WIRE_Y, yb = WIRE_Y) {
      const pa = this.pins[a].pos, pb = this.pins[b].pos;
      const dist = pa.distanceTo(pb);
      const h = Math.max(ya, yb) - WIRE_Y + Math.min(3.6, 0.55 + dist * 0.2);
      const p0 = pa.clone().setY(ya), p3 = pb.clone().setY(yb);
      const dir = p3.clone().sub(p0).multiplyScalar(0.12);
      return new T.CubicBezierCurve3(p0, p0.clone().add(new T.Vector3(dir.x, h, dir.z)), p3.clone().add(new T.Vector3(-dir.x, h, -dir.z)), p3);
    }

    setWires(wires) {
      this.clearGroup(this.wireGroup);
      this.wireMeshes = [];
      this.plugHits = [];
      this.stack = {};   // how many plugs already sit on each socket: the next one goes on top
      const slot = pid => (this.stack[pid] = (this.stack[pid] || 0) + 1) - 1;
      for (const w of wires) {
        if (!this.pins[w.a] || !this.pins[w.b]) continue;
        const ka = slot(w.a), kb = slot(w.b);
        const curve = this.curveFor(w.a, w.b, WIRE_Y + ka * PLUG_H, WIRE_Y + kb * PLUG_H);
        const col = new T.Color(w.locked ? '#9aa4b5' : w.color);
        const mat = new T.MeshStandardMaterial({ color: col, emissive: col.clone(), emissiveIntensity: 0, roughness: 0.45, metalness: 0.05 });
        const tube = new T.Mesh(new T.TubeGeometry(curve, 48, w.locked ? 0.05 : 0.075, 8, false), mat);
        tube.castShadow = false; // a wire shadow on the PCB looked like a second wire and drew clicks
        tube.userData = { kind: 'wire', wire: w };
        this.wireGroup.add(tube);
        // the visible tube is only a few pixels wide: click a fat invisible tube around it instead
        const hit = new T.Mesh(new T.TubeGeometry(curve, 24, 0.34, 6, false), this.mat.hit);
        hit.userData = { kind: 'wire', wire: w };
        this.wireGroup.add(hit);
        const collarMat = new T.MeshStandardMaterial({ color: col, roughness: 0.5 });
        const plugs = [[w.a, ka], [w.b, kb]].map(([pid, k]) => {
          const base = SOCK_TOP + k * PLUG_H;
          const pl = new T.Mesh(this.geo.plug, this.mat.plug);
          pl.position.copy(this.pins[pid].pos).setY(base + PLUG_H / 2);
          pl.castShadow = true;
          pl.userData = { kind: 'pin', pin: pid };   // click a plug = start a new wire from that socket (stacking)
          const collar = new T.Mesh(this.geo.collar, collarMat);
          collar.position.copy(this.pins[pid].pos).setY(base + PLUG_H + 0.03);
          this.wireGroup.add(pl, collar);
          this.plugHits.push(pl);
          return pl;
        });
        const dots = [0, 1].map(() => { const d = new T.Mesh(this.geo.dot, this.mat.dot); d.visible = false; this.wireGroup.add(d); return d; });
        this.wireMeshes.push({ w, tube, hit, mat, curve, dots, plugs, base: col });
      }
    }

    // ---------- per-frame sync with simulator ----------
    sync(sim, dt) {
      this.time += dt;
      for (const [pid, P] of Object.entries(this.pins)) {
        const connected = sim.pinConnected(pid) || P.isOut;
        const v = sim.read(pid);
        const shorted = sim.shorts.some(s => s.includes(pid));
        const m = P.ring.material;
        if (shorted) { m.emissive.set('#ff1744'); m.emissiveIntensity = 0.6 + 0.6 * Math.sin(this.time * 14); }
        else if (!connected) { m.emissive.copy(LOWC); m.emissiveIntensity = 0.4; }
        else { m.emissive.copy(v ? HIGH : LOWC); m.emissiveIntensity = v ? 1.4 : 0.8; }
        const hov = pid === this.hoverPin || pid === this.pending;
        const sc = pid === this.pending ? 1.25 + 0.12 * Math.sin(this.time * 8) : hov ? 1.25 : 1;
        P.ring.scale.setScalar(sc);
        if (pid === this.pending) { m.emissive.set('#ffd54f'); m.emissiveIntensity = 1.6; }
      }
      for (const V of Object.values(this.parts)) {
        const p = V.p;
        if (p.type === 'switch') { const on = sim.get(p.id); const tgt = on ? -0.42 : 0.42; V.lever.rotation.x += ((on ? -0.6 : 0.6) - V.lever.rotation.x) * Math.min(1, dt * 18); V.lever.position.set(0, 0.5, tgt * V.G.d * 0.45 * 0.9); V.ind.material.emissiveIntensity = on ? 2.2 : 0; }
        if (p.type === 'button') { const on = sim.get(p.id); V.cap.position.y = on ? 0.4 : 0.5; V.ind.material.emissiveIntensity = on ? 2.2 : 0; }
        if (p.type === 'led') { const on = sim.read(p.id + '.in'); V.dome.material.emissiveIntensity += ((on ? 3.2 : 0) - V.dome.material.emissiveIntensity) * Math.min(1, dt * 20); V.halo.material.opacity = V.dome.material.emissiveIntensity / 3.2 * 0.95; }
        if (p.type === 'seg7') { for (const k of SEGS) { const on = sim.read(p.id + '.' + k); V.segs[k].material.emissiveIntensity = on ? 3.0 : 0.04; } }
      }
      for (const W of this.wireMeshes) {
        const v = sim.read(W.w.a);
        const sel = W.w === this.selectedWire, hov = W.w === this.hoverWire;
        const shorted = sim.shorts.some(s => s.includes(W.w.a) || s.includes(W.w.b)) && false;
        W.mat.emissiveIntensity = (v ? 0.95 : 0.0) + (sel ? 0.6 + 0.4 * Math.sin(this.time * 10) : hov ? 0.35 : 0);
        if (sel) W.mat.emissive.set('#ffffff'); else W.mat.emissive.copy(W.base);
        W.mat.color.copy(W.base).multiplyScalar(v ? 1 : 0.55);
        // travelling signal dots, from the driving end
        const fromA = sim.isOutput(W.w.a) || !sim.isOutput(W.w.b) && W.w.a < W.w.b;
        W.dots.forEach((d, i) => {
          d.visible = !!v && !shorted;
          if (!d.visible) return;
          let t = ((this.time * 0.55 + i * 0.5) % 1);
          if (!fromA) t = 1 - t;
          d.position.copy(W.curve.getPoint(t));
        });
      }
    }

    // ---------- camera ----------
    resetView(instant) { this.goCam({ theta: 0, phi: 0.62, r: this.fitR || 27, target: new T.Vector3(0, 0, 0.6) }, instant); }
    topView() { this.goCam({ theta: 0, phi: 0.02, r: (this.fitR || 27) * 1.02, target: new T.Vector3(0, 0, 0) }); }
    goCam(g, instant) { if (instant) { Object.assign(this.cam, g); this.cam.target = g.target.clone(); this.camGoal = null; } else this.camGoal = g; }
    updateCamera(dt) {
      if (this.camGoal) {
        const k = Math.min(1, dt * 6), c = this.cam, g = this.camGoal;
        c.theta += (g.theta - c.theta) * k; c.phi += (g.phi - c.phi) * k; c.r += (g.r - c.r) * k; c.target.lerp(g.target, k);
        if (Math.abs(g.phi - c.phi) < 0.001 && Math.abs(g.r - c.r) < 0.01) this.camGoal = null;
      }
      const c = this.cam;
      const sp = Math.sin(c.phi), cp = Math.cos(c.phi);
      this.camera.position.set(c.target.x + c.r * sp * Math.sin(c.theta), c.target.y + c.r * cp, c.target.z + c.r * sp * Math.cos(c.theta));
      this.camera.up.set(-Math.sin(c.theta) * (c.phi < 0.05 ? 1 : 0), c.phi < 0.05 ? 0 : 1, -Math.cos(c.theta) * (c.phi < 0.05 ? 1 : 0));
      this.camera.lookAt(c.target);
    }

    // ---------- input ----------
    setPointer(e) {
      const r = this.canvas.getBoundingClientRect();
      this.lastClient = { x: e.clientX, y: e.clientY };
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(this.mouse, this.camera);
    }
    pick() {
      const pinHits = this.ray.intersectObjects(Object.values(this.pins).map(p => p.hit).concat(this.plugHits || []), false);
      if (pinHits.length) return pinHits[0].object.userData;
      const objs = [];
      this.levelGroup.traverse(o => { if (o.userData && o.userData.kind === 'switch') objs.push(o); });
      const sw = this.ray.intersectObjects(objs, false);
      const exact = this.ray.intersectObjects(this.wireMeshes.map(w => w.tube), false);
      if (exact.length && (!sw.length || exact[0].distance < sw[0].distance)) return exact[0].object.userData;
      if (sw.length) return sw[0].object.userData;
      const wh = this.ray.intersectObjects(this.wireMeshes.map(w => w.hit), false);
      if (wh.length) return wh[0].object.userData;
      return null;
    }

    bindInput() {
      const el = this.canvas;
      el.style.touchAction = 'none';
      const pointers = new Map();
      let down = null, pinch = null;
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('pointerdown', e => {
        el.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), r: this.cam.r }; down = null; return; }
        down = { x: e.clientX, y: e.clientY, button: e.button, moved: false, shift: e.shiftKey, theta: this.cam.theta, phi: this.cam.phi, target: this.cam.target.clone() };
        this.camGoal = null;
      });
      el.addEventListener('pointermove', e => {
        if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.cam.r = Math.min(55, Math.max(9, pinch.r * pinch.d / Math.max(20, d))); return; }
        this.setPointer(e);
        if (down) {
          const dx = e.clientX - down.x, dy = e.clientY - down.y;
          if (Math.hypot(dx, dy) > 6) down.moved = true;
          if (down.moved) {
            if (down.button === 2 || down.shift || down.button === 1) { // pan
              const s = this.cam.r * 0.0016;
              const right = new T.Vector3(Math.cos(this.cam.theta), 0, -Math.sin(this.cam.theta));
              const fwd = new T.Vector3(Math.sin(this.cam.theta), 0, Math.cos(this.cam.theta));
              this.cam.target.copy(down.target).addScaledVector(right, -dx * s).addScaledVector(fwd, -dy * s);
              this.cam.target.x = Math.max(-14, Math.min(14, this.cam.target.x)); this.cam.target.z = Math.max(-10, Math.min(10, this.cam.target.z));
            } else {
              this.cam.theta = Math.max(-1.3, Math.min(1.3, down.theta - dx * 0.006));
              this.cam.phi = Math.max(0.02, Math.min(1.3, down.phi - dy * 0.005));
            }
          }
        }
        if (!down || !down.moved) this.hover();
        if (this.pending) this.updateTemp();
      });
      const up = e => {
        pointers.delete(e.pointerId);
        if (pinch) { if (pointers.size < 2) pinch = null; down = null; return; }
        if (down && !down.moved) { this.setPointer(e); this.click(down.button); }
        down = null;
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); down = null; pinch = null; });
      el.addEventListener('wheel', e => { e.preventDefault(); this.camGoal = null; this.cam.r = Math.min(55, Math.max(9, this.cam.r * (1 + Math.sign(e.deltaY) * 0.09))); }, { passive: false });
      el.addEventListener('pointerleave', () => { this.hoverPin = null; this.hoverWire = null; this.cb.onHover && this.cb.onHover(null); });
    }

    hover() {
      const h = this.pick();
      this.hoverPin = h && h.kind === 'pin' ? h.pin : null;
      this.hoverWire = h && h.kind === 'wire' ? h.wire : null;
      this.canvas.style.cursor = h ? 'pointer' : (this.pending ? 'crosshair' : 'grab');
      this.cb.onHover && this.cb.onHover(h, this.lastClient);
    }

    updateTemp() {
      const a = this.pins[this.pending];
      if (!a) return;
      let end = new T.Vector3();
      if (this.hoverPin && this.pins[this.hoverPin]) end.copy(this.pins[this.hoverPin].pos);
      else if (!this.ray.ray.intersectPlane(this.boardPlane, end)) return;
      const p0 = a.pos.clone().setY(WIRE_Y + ((this.stack && this.stack[this.pending]) || 0) * PLUG_H), p3 = end.clone().setY(WIRE_Y);
      const h = Math.min(3.6, 0.55 + p0.distanceTo(p3) * 0.2);
      const c = new T.CubicBezierCurve3(p0, p0.clone().setY(h), p3.clone().setY(h), p3);
      const pts = c.getPoints(31);
      this.tempLine.geometry.setFromPoints(pts);
      this.tempLine.material.color.set(this.color);
      this.tempLine.visible = true;
    }

    click(button) {
      const h = this.pick();
      if (button === 2) { // right click: delete wire / cancel
        if (h && h.kind === 'wire') this.cb.onWireDelete(h.wire);
        this.cancelPending();
        return;
      }
      if (h && h.kind === 'pin') {
        if (!this.pending) { this.pending = h.pin; this.selectWire(null); this.updateTemp(); this.cb.onPinStart && this.cb.onPinStart(h.pin); }
        else if (this.pending === h.pin) this.cancelPending();
        else { const a = this.pending; this.cancelPending(); this.cb.onConnect(a, h.pin); }
        return;
      }
      if (h && h.kind === 'switch') { this.cb.onToggle(h.id); return; }
      if (h && h.kind === 'wire') { this.cancelPending(); this.selectWire(this.selectedWire === h.wire ? null : h.wire); return; }
      this.cancelPending(); this.selectWire(null);
    }
    cancelPending() { if (this.pending) { this.pending = null; this.tempLine.visible = false; this.cb.onPinStart && this.cb.onPinStart(null); } }
    selectWire(w) { this.selectedWire = w; this.cb.onSelectWire && this.cb.onSelectWire(w); }

    screenOf(pinId) {
      const P = this.pins[pinId]; if (!P) return null;
      const v = P.pos.clone().project(this.camera);
      const r = this.canvas.getBoundingClientRect();
      return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
    }

    render(dt) { this.updateCamera(dt); this.renderer.render(this.scene, this.camera); }
  }

  global.Board3D = Board3D;
  global.BoardGeom = geom;
})(window);
