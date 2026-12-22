/* EBK Deep Bag v2 hero scene "back-to-back" (scene API 2, docs/deep-bag-v2.md).
   Study: tired-tax ("The Tired Tax"). Loaded with
   data-scene="back-to-back" data-scene-src="/js/deep-bag-v2-scenes/back-to-back.js"
   data-scene-data="tt-hero-data" (the study's outputs/web/hero.json, written by its 16_export_web.py).

   The second night of a road trip, as a lit still life on the hardwood (all modelled here,
   no external assets):
     - a split-flap schedule board hanging above the floor, three columns: GAME, REST, WIN
       CHANCE. Night one flips in (1 DAY OFF, NORMAL). A few seconds later night two flips in
       (0 DAYS OFF) and the last column lands on the study's number, read from the data
       block (-5.2), in the accent, with a soft glow.
     - a basketball bouncing on the court. On night one it bounces high; once night two lands
       its bounce sags to well under half the height: tired legs. The board clears, the
       bounce comes back, and the loop starts over (16 s).
     - a road suitcase with its handle up and a towel thrown over it, a luggage tag on the grip.
   Nothing but the board's last number is data. No data block: build() returns null and the
   static fallback stays.

   Layout: the scene measures .v2-standfirst and frames the composition in the band between
   the type and the bottom of the hero (a view offset on the core's camera), so it never sits
   behind the words. opts.band = [top, bottom] (fractions of the hero height) overrides the
   measurement (stills). opts.layout "tall" stacks the board above the floor props (phone stills).

   opts { layout: "wide" | "tall", band: [t, b], freeze: seconds (a still, no clock),
          cycle: loop seconds (16) }
   QA hooks: window.__backToBack = { seek(t | null), fit() }.

   Budget: about 16 meshes, MeshStandard + a hemisphere, a key and a rim light, no shadows
   (soft blob textures), no environment map. The board's canvas is repainted only while
   flaps are moving (about 3 s of every 16). */
export default function backToBack(ctx, opts = {}) {
  const { THREE, scene, camera, accent, hero, data } = ctx;
  const WIN = data && typeof data.win === "number" ? data.win : null;
  if (WIN == null) return null;

  const V3 = THREE.Vector3;
  const ACC = "#" + accent.getHexString();
  const F_MONO = '"Martian Mono", "Cascadia Mono", Consolas, ui-monospace, monospace';
  const F_TEXT = '"Inter", "Segoe UI", system-ui, sans-serif';
  const TALL = opts.layout === "tall";
  const CYCLE = opts.cycle || 16;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const seg = (T, a, b) => clamp01((T - a) / (b - a));
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const minus = (v) => (v < 0 ? "−" : "+") + Math.abs(v).toFixed(1);

  function ctex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const paint = (...a) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
    paint();
    tex.userData.paint = paint;
    return tex;
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function blob(size, inner, a) {
    return ctex(size, size, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(inner, `rgba(0,0,0,${a * 0.55})`); gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
  }

  const root = new THREE.Group();
  scene.add(root);

  /* ------------------------------------------------------------ lights -- */
  scene.add(new THREE.HemisphereLight(0xc4d2ff, 0x2a1d14, 1.15));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.1);
  key.position.set(-3.5, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fb4ff, 1.0);
  rim.position.set(4, 3, -5);
  scene.add(rim);
  const warm = new THREE.PointLight(new THREE.Color(ACC), 0, 6, 1.6);
  scene.add(warm);

  /* ------------------------------------------------------------- floor -- */
  const floorTex = ctex(1536, 768, (g, w, h) => {
    const PL = 64;                                   // plank width in px
    for (let i = 0; i * PL < w; i++) {
      const base = 0.5 + hash(i) * 0.35;
      const col = `rgb(${Math.round(104 * base + 34)},${Math.round(72 * base + 24)},${Math.round(46 * base + 18)})`;
      g.fillStyle = col; g.fillRect(i * PL, 0, PL - 2, h);
      for (let k = 0; k < 7; k++) {                 // grain
        g.fillStyle = `rgba(40,22,10,${0.05 + hash(i * 31 + k) * 0.06})`;
        g.fillRect(i * PL + hash(i * 7 + k) * PL, 0, 1.5, h);
      }
      const joint = hash(i * 13) * h;                // board ends
      g.fillStyle = "rgba(30,16,8,.45)"; g.fillRect(i * PL, joint, PL - 2, 2);
    }
    // painted court: a sideline and a bit of the lane, in white paint
    g.fillStyle = "rgba(240,236,226,.82)";
    g.fillRect(0, h * 0.78, w, 9);
    g.strokeStyle = "rgba(240,236,226,.7)"; g.lineWidth = 8;
    g.beginPath(); g.arc(w * 0.72, h * 0.78, h * 0.62, Math.PI * 1.05, Math.PI * 1.62); g.stroke();
    // varnish sheen, then melt to transparent at the edges
    const sh = g.createLinearGradient(0, 0, w, 0);
    sh.addColorStop(0, "rgba(255,230,190,0)"); sh.addColorStop(0.45, "rgba(255,230,190,.10)"); sh.addColorStop(1, "rgba(255,230,190,0)");
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    // melt: the far edge (canvas top) and the sides fade out, so the floor has no horizon line
    const fz = g.createLinearGradient(0, 0, 0, h);
    fz.addColorStop(0, "rgba(0,0,0,0)"); fz.addColorStop(0.42, "rgba(0,0,0,.55)"); fz.addColorStop(0.62, "rgba(0,0,0,1)"); fz.addColorStop(0.86, "rgba(0,0,0,1)"); fz.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fz; g.fillRect(0, 0, w, h);
    const fx = g.createLinearGradient(0, 0, w, 0);
    fx.addColorStop(0, "rgba(0,0,0,0)"); fx.addColorStop(0.18, "rgba(0,0,0,1)"); fx.addColorStop(0.82, "rgba(0,0,0,1)"); fx.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fx; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13, 8),
    new THREE.MeshStandardMaterial({ map: floorTex, transparent: true, roughness: 0.55, metalness: 0.0, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  root.add(floor);

  /* ------------------------------------------------- split-flap board -- */
  // three columns of character tiles; rows: night one and night two
  const COLS = [{ head: "GAME", n: 7 }, { head: "REST", n: 10 }, { head: "WIN CHANCE", n: 6 }];
  const BW = 1800, BH = 352, MX = 46, TW = 62, TH = 100, TG = 5, CG = 70, ROW_Y = [92, 216];
  const colX = [];
  { let x = MX; COLS.forEach(c => { colX.push(x); x += c.n * TW + (c.n - 1) * TG + CG; }); }
  const pad = (s, n, right) => (right ? s.padStart(n, " ") : s.padEnd(n, " ")).slice(0, n);
  const rowText = (a, b, c) => pad(a, 7) + pad(b, 10) + pad(c, 6, true);
  const ROW1 = rowText("NIGHT 1", "1 DAY OFF", "NORMAL");
  const ROW2 = rowText("NIGHT 2", "0 DAYS OFF", minus(WIN));
  const BLANK = " ".repeat(23);
  const accTile = (r, i) => r === 1 && i >= 17 && ROW2[i] !== " ";
  // events per row: [time in the loop, text]; the state before the first event is the last one's
  const EV = [[[0.5, ROW1], [13.3, BLANK]], [[4.7, ROW2], [13.5, BLANK]]];
  const FLIP = 0.075;
  const POOL = "ABCDEFGHIKLMNOPRSTUVWY0123456789";
  function tileState(r, i, T) {
    const ev = EV[r];
    let k = -1;
    for (let e = 0; e < ev.length; e++) if (ev[e][0] <= T) k = e;
    const cur = k < 0 ? ev[ev.length - 1] : ev[k];
    const prev = k < 0 ? ev[ev.length - 2] : (k === 0 ? ev[ev.length - 1] : ev[k - 1]);
    const tStart = (k < 0 ? cur[0] - CYCLE : cur[0]) + i * 0.035 + (r === 1 && i >= 17 ? 0.45 : 0);
    const target = cur[1][i], from = prev[1][i];
    if (target === from) return { a: target, b: target, p: 1 };
    const nf = 2 + Math.floor(hash(r * 97 + i * 13 + k * 7) * 5) + (target === " " ? -1 : 0);
    const seq = [];
    for (let s = 0; s < nf - 1; s++) seq.push(POOL[Math.floor(hash(r * 31 + i * 17 + s * 5 + k) * POOL.length)]);
    seq.push(target);
    const u = (T - tStart) / FLIP;
    if (u < 0) return { a: from, b: from, p: 1 };
    const j = Math.floor(u);
    if (j >= seq.length) return { a: target, b: target, p: 1 };
    return { a: j === 0 ? from : seq[j - 1], b: seq[j], p: u - j };
  }
  let lastSig = "";
  function drawChar(g, ch, x, y, acc) {
    if (ch === " ") return;
    g.fillStyle = acc ? ACC : "#f1f3f9";
    g.font = `600 ${Math.round(TH * 0.62)}px ${F_MONO}`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(ch, x + TW / 2, y + TH / 2 + 3);
  }
  function tileBg(g, x, y, h, dark) {
    g.fillStyle = dark ? "#10152a" : "#171d36";
    rr(g, x, y, TW, h, 7); g.fill();
  }
  // one tile, split at the middle; a flap falls from the top half to the bottom half
  function drawTile(g, x, y, st, acc) {
    const mid = y + TH / 2;
    const half = (ch, top, sy, dark) => {
      g.save();
      g.beginPath(); g.rect(x - 1, top ? y - 1 : mid, TW + 2, TH / 2 + 1); g.clip();
      g.translate(0, mid); g.scale(1, sy); g.translate(0, -mid);
      tileBg(g, x, y, TH, dark);
      drawChar(g, ch, x, y, acc);
      if (dark) { g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(x, y, TW, TH); }
      g.restore();
    };
    if (st.p >= 1) { half(st.a, true, 1, false); half(st.a, false, 1, false); }
    else if (st.p < 0.5) {
      half(st.b, true, 1, false);            // next char waiting behind the falling flap
      half(st.a, false, 1, false);
      half(st.a, true, 1 - st.p * 2, true);  // old top half folding down
    } else {
      half(st.b, true, 1, false);
      half(st.a, false, 1, false);
      half(st.b, false, (st.p - 0.5) * 2, true); // new bottom half landing
    }
    g.fillStyle = "rgba(4,6,14,.85)"; g.fillRect(x, mid - 1.5, TW, 3);   // the split
  }
  let boardT = 0;
  const boardTex = ctex(BW, BH, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#0d1222"); gr.addColorStop(1, "#080b17");
    g.fillStyle = gr; rr(g, 0, 0, w, h, 26); g.fill();
    g.strokeStyle = "rgba(255,255,255,.07)"; g.lineWidth = 3; rr(g, 1.5, 1.5, w - 3, h - 3, 25); g.stroke();
    g.font = `600 27px ${F_TEXT}`; g.textBaseline = "middle"; g.textAlign = "left";
    COLS.forEach((c, ci) => {
      g.fillStyle = ci === 2 ? ACC : "#8f9cc2";
      g.fillText(c.head.split("").join(" "), colX[ci] + 4, 54);
    });
    for (let r = 0; r < 2; r++) {
      let i = 0;
      COLS.forEach((c, ci) => {
        for (let q = 0; q < c.n; q++, i++) {
          const x = colX[ci] + q * (TW + TG);
          drawTile(g, x, ROW_Y[r], tileState(r, i, boardT), accTile(r, i));
        }
      });
    }
  });
  function paintBoard(T) {
    // only repaint when some tile is mid-flip or the settled text changed
    let sig = "";
    for (let r = 0; r < 2; r++) for (let i = 0; i < 23; i++) { const s = tileState(r, i, T); sig += s.p < 1 ? "~" + s.a + s.b + Math.round(s.p * 12) : s.a; }
    if (sig === lastSig) return;
    lastSig = sig; boardT = T;
    boardTex.userData.paint();
  }
  const BWW = 3.7, BHW = BWW * BH / BW, BD = 0.1;
  const boardBody = new THREE.MeshStandardMaterial({ color: 0x0b0f1d, roughness: 0.5, metalness: 0.35 });
  const boardFace = new THREE.MeshBasicMaterial({ map: boardTex, transparent: true });
  const board = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(BWW * 0.985, BHW * 0.96, BD), boardBody);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(BWW, BHW), boardFace);
  face.position.z = BD / 2 + 0.002;
  board.add(slab, face);
  // hanging cables
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x9aa4c4, roughness: 0.4, metalness: 0.8 });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3, 6), cableMat);
    c.position.set(s * BWW * 0.38, BHW / 2 + 1.5, 0);
    board.add(c);
  }
  // the glow behind the number when night two lands
  const glowTex = ctex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.35, "rgba(255,255,255,.28)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9),
    new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(ACC), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const valX = ((colX[2] + 3 * (TW + TG)) / BW - 0.5) * BWW, valY = (0.5 - (ROW_Y[1] + TH / 2) / BH) * BHW;
  glow.position.set(valX, valY, BD / 2 + 0.01);
  board.add(glow);
  root.add(board);

  /* -------------------------------------------------------------- ball -- */
  const R = 0.121;
  const ballTex = ctex(1024, 512, (g, w, h) => {
    g.fillStyle = "#c8612a"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9000; k++) {                 // pebbled leather
      g.fillStyle = `rgba(${hash(k) > 0.5 ? "255,190,140" : "70,25,5"},${0.05 + hash(k * 3) * 0.08})`;
      g.fillRect(hash(k * 7) * w, hash(k * 11) * h, 2, 2);
    }
    g.strokeStyle = "#1a0d06"; g.lineWidth = 9; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();             // equator
    for (const u of [0, 0.5]) { g.beginPath(); g.moveTo(u * w + 2, 0); g.lineTo(u * w + 2, h); g.stroke(); }
    for (const u of [0.25, 0.75]) {                                                   // the two curved seams
      g.beginPath();
      for (let v = 0; v <= 1.0001; v += 0.02) {
        const x = (u + 0.13 * Math.cos(v * Math.PI * 2) * (u < 0.5 ? 1 : -1)) * w;
        v === 0 ? g.moveTo(x, v * h) : g.lineTo(x, v * h);
      }
      g.stroke();
    }
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.78, metalness: 0 }));
  const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6),
    new THREE.MeshBasicMaterial({ map: blob(128, 0.35, 0.75), transparent: true, depthWrite: false }));
  ballShadow.rotation.x = -Math.PI / 2;
  root.add(ball, ballShadow);

  /* ---------------------------------------------------------- suitcase -- */
  const bag = new THREE.Group();
  const SW = 0.5, SH = 0.72, SD = 0.27;
  const shape = new THREE.Shape();
  { const r = 0.06, x = -SW / 2, y = 0;
    shape.moveTo(x + r, y); shape.lineTo(x + SW - r, y); shape.quadraticCurveTo(x + SW, y, x + SW, y + r);
    shape.lineTo(x + SW, y + SH - r); shape.quadraticCurveTo(x + SW, y + SH, x + SW - r, y + SH);
    shape.lineTo(x + r, y + SH); shape.quadraticCurveTo(x, y + SH, x, y + SH - r); shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y); }
  const shell = new THREE.MeshStandardMaterial({ color: 0x2b3a78, roughness: 0.38, metalness: 0.15 });
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: SD - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.018, bevelSegments: 3, curveSegments: 8 }), shell);
  body.position.set(0, 0.06, -(SD - 0.04) / 2);
  bag.add(body);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x34468c, roughness: 0.35, metalness: 0.15 });
  for (const x of [-0.13, 0, 0.13]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, SH - 0.12, 0.012), ribMat);
    rib.position.set(x, 0.06 + SH / 2, SD / 2 + 0.002);
    bag.add(rib);
  }
  const metal = new THREE.MeshStandardMaterial({ color: 0xb7bfd6, roughness: 0.3, metalness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x151a2c, roughness: 0.6, metalness: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 14), dark);
    w.rotation.z = Math.PI / 2; w.position.set(sx * (SW / 2 - 0.05), 0.03, sz * (SD / 2 - 0.05));
    bag.add(w);
  }
  const HH = 0.46;                                     // telescoping handle, pulled up
  for (const sx of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, HH, 8), metal);
    rod.position.set(sx * 0.12, 0.06 + SH + HH / 2, -SD / 2 + 0.05);
    bag.add(rod);
  }
  const gripY = 0.06 + SH + HH;
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.24, 4, 10), dark);
  grip.rotation.z = Math.PI / 2; grip.position.set(0, gripY, -SD / 2 + 0.05);
  bag.add(grip);
  // a towel thrown over the grip: one bent strip, hanging both sides
  const towelTex = ctex(256, 512, (g, w, h) => {
    g.fillStyle = "#e9e7e1"; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(120,110,95,${hash(k) * 0.08})`; g.fillRect(hash(k * 5) * w, hash(k * 9) * h, 2, 2); }
    g.fillStyle = ACC; g.fillRect(0, h * 0.1, w, 14); g.fillRect(0, h * 0.86, w, 14);
  });
  const tGeo = new THREE.PlaneGeometry(0.2, 0.86, 6, 40);
  { const p = tGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), s = p.getY(i);           // s: along the towel, -0.43..0.43
      const a = Math.abs(s), side = Math.sign(s) || 1;
      let y, z;
      if (a < 0.055) { const th = (s / 0.055) * (Math.PI / 2); y = Math.cos(th) * 0.03; z = Math.sin(th) * 0.03; }
      else { y = -(a - 0.055); z = side * (0.03 + (a - 0.055) * 0.12) + Math.sin(a * 22 + x * 9) * 0.006; }
      p.setXYZ(i, x * (1 + (a > 0.2 ? (a - 0.2) * 0.25 : 0)), y, z);
    }
    tGeo.computeVertexNormals(); }
  const towel = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ map: towelTex, roughness: 1, side: THREE.DoubleSide }));
  towel.position.set(0.035, gripY + 0.02, -SD / 2 + 0.05);
  towel.rotation.y = 0.12;
  bag.add(towel);
  // luggage tag on a strap
  const tagTex = ctex(256, 160, (g, w, h) => {
    g.fillStyle = "#f3eee2"; rr(g, 4, 4, w - 8, h - 8, 18); g.fill();
    g.fillStyle = "#1b2347"; g.font = `700 54px ${F_TEXT}`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("AWAY", w / 2, h / 2 + 4);
    g.fillStyle = "#8f9cc2"; g.beginPath(); g.arc(w - 30, 30, 9, 0, Math.PI * 2); g.fill();
  });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.094), new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.7, side: THREE.DoubleSide }));
  tag.position.set(-0.17, gripY - 0.12, -SD / 2 + 0.085);
  tag.rotation.z = -0.22;
  bag.add(tag);
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 5), dark);
  strap.position.set(-0.135, gripY - 0.05, -SD / 2 + 0.08); strap.rotation.z = -0.5;
  bag.add(strap);
  const bagShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8),
    new THREE.MeshBasicMaterial({ map: blob(128, 0.45, 0.7), transparent: true, depthWrite: false }));
  bagShadow.rotation.x = -Math.PI / 2; bagShadow.position.y = 0.004;
  root.add(bag, bagShadow);

  /* ------------------------------------------------------------ layout -- */
  // world positions (floor y = 0). wide: suitcase and ball left, board right; tall: board above.
  const L = TALL
    ? { board: new V3(0, 1.62, -1.3), bag: new V3(-0.7, 0, 0.75), bagRot: 0.42, ball: new V3(0.35, 0, 0.95), box: [-1.95, 1.95, -0.3, 2.05] }
    : { board: new V3(1.25, 1.3, -1.3), bag: new V3(-2.0, 0, 1.05), bagRot: 0.5, ball: new V3(-1.05, 0, 1.25), box: [-2.45, 3.2, -0.4, 1.72] };
  board.position.copy(L.board);
  bag.position.copy(L.bag); bag.rotation.y = L.bagRot;
  bagShadow.position.set(L.bag.x + 0.08, 0.004, L.bag.z + 0.04);
  floor.position.set((L.box[0] + L.box[1]) / 2, 0, -0.4);
  warm.position.set(L.board.x + valX, L.board.y - 0.2, L.board.z + 0.9);

  /* ------------------------------------------------------------- camera -- */
  const PITCH = THREE.MathUtils.degToRad(TALL ? 11 : 8), FOV = TALL ? 34 : 26;
  const center = new V3((L.box[0] + L.box[1]) / 2, (L.box[2] + L.box[3]) / 2, -0.35);
  const dir = new V3(0, Math.sin(PITCH), Math.cos(PITCH));
  const camBase = new V3();
  let fitW = 0, fitH = 0, dirty = true;
  function fit() {
    const W = hero.clientWidth || 1, H = hero.clientHeight || 1;
    let top, bot;
    if (opts.band) { top = opts.band[0] * H; bot = opts.band[1] * H; }
    else {
      const hr = hero.getBoundingClientRect();
      const sf = hero.querySelector(".v2-standfirst") || hero.querySelector(".v2-title");
      top = sf ? sf.getBoundingClientRect().bottom - hr.top + 26 : H * 0.5;
      bot = H - 70;
      if (bot - top < H * 0.26) { top = H * 0.6; bot = H - 40; }
    }
    const bandH = Math.max(80, bot - top), cw = L.box[1] - L.box[0], ch = (L.box[3] - L.box[2]) * 1.06;
    const tanH = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const ppu = Math.min(bandH * 0.94 / ch, W * (TALL ? 0.94 : 0.9) / cw);
    const D = H / (2 * tanH * ppu);
    camBase.copy(center).addScaledVector(dir, D);
    camera.fov = FOV;
    camera.setViewOffset(W, H, 0, -((top + bot) / 2 - H / 2), W, H);
    camera.updateProjectionMatrix();
    fitW = W; fitH = H; dirty = false;
  }
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { dirty = true; }).observe(hero);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { lastSig = ""; tagTex.userData.paint(); });

  /* -------------------------------------------------------------- loop -- */
  const FREEZE = typeof opts.freeze === "number" ? opts.freeze : null;
  let seekT = FREEZE, phase = 0.3, lastLoop = -1;
  const bounceH = (T) => 0.92 - 0.56 * ease(seg(T, 6.0, 9.4)) + 0.56 * ease(seg(T, 13.6, 15.8));
  const period = (h) => 2 * Math.sqrt(2 * Math.max(0.05, h) / 9.8) * 1.08;
  function pose(T, dt) {
    const h = bounceH(T);
    if (seekT != null) phase = T / period(h);
    else phase += dt / period(h);
    const f = phase - Math.floor(phase);
    const y = h * (1 - Math.pow(2 * f - 1, 2));
    const contact = Math.max(0, 1 - y / 0.02);
    ball.position.set(L.ball.x, R + y - contact * 0.012, L.ball.z);
    ball.scale.set(1 + contact * 0.06, 1 - contact * 0.08, 1 + contact * 0.06);
    ball.rotation.z = -phase * 0.9; ball.rotation.x = 0.4;
    const s = 0.55 + 0.45 * (1 - y / 1.1);
    ballShadow.position.set(L.ball.x + 0.03, 0.006, L.ball.z + 0.02);
    ballShadow.scale.set(s, s, s);
    ballShadow.material.opacity = 0.35 + 0.6 * (1 - y / 1.1);
    // night two lands: the number glows, a warm wash on the floor
    const land = EV[1][0][0] + 0.45 + 23 * 0.035 + 0.5;
    const g = seg(T, land - 0.1, land + 0.5) * (1 - seg(T, 12.6, 13.5));
    const pulse = g * (0.75 + 0.25 * Math.sin(T * 2.2));
    glow.material.opacity = 0.32 * pulse;
    warm.intensity = 1.6 * pulse;
    towel.rotation.z = Math.sin(T * 0.9) * 0.015;
    tag.rotation.z = -0.22 + Math.sin(T * 1.3 + 1) * 0.04;
    paintBoard(T);
  }

  if (FREEZE != null) pose(FREEZE % CYCLE, 0);

  window.__backToBack = {
    seek(t) { seekT = t == null ? null : t; if (t != null) pose(t % CYCLE, 0); },
    fit() { dirty = true; },
  };

  return {
    update(t, dt) {
      if (dirty || hero.clientWidth !== fitW || hero.clientHeight !== fitH) fit();
      const T = (seekT != null ? seekT : t) % CYCLE;
      if (seekT == null && T < lastLoop) lastSig = "";
      lastLoop = T;
      pose(T, dt || 0);
    },
    camera: {
      fov: [FOV, FOV], far: 120,
      move(cam, s) {
        if (dirty) fit();
        const sway = FREEZE != null ? 0 : Math.sin(s.t * 0.06) * 0.12;
        cam.position.set(camBase.x + sway + s.mx * 0.35, camBase.y - s.my * 0.15 + s.scroll * 0.4, camBase.z - s.scroll * 0.8);
        cam.lookAt(center.x + s.mx * 0.08, center.y + s.scroll * 0.25, center.z);
      },
    },
  };
}
