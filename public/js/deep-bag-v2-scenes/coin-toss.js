/* EBK Deep Bag v2 hero scene "coin-toss" (scene API 2, docs/deep-bag-v2.md).
   Study: close-games ("Clutch or Coin Flip?"). Loaded with
   data-scene="coin-toss" data-scene-src="/js/deep-bag-v2-scenes/coin-toss.js" data-scene-data="ct-hero-data".

   A midfield coin toss, played once for every one-score game the Kansas City Chiefs had in
   2024 and 2025, in the real order (data: outputs/web/hero_data.json from the study's
   scripts/15_export_web.py). Each game is one flip of a two-tone coin: a gold W face and a
   pewter L face. The coin pops up off the 50-yard line, tumbles, and lands on the WON stack
   (left) or the LOST stack (right). A glass column on each stack shows how many a team of
   that strength usually wins (2024: about 6.0 of 11), so the 2024 gold stack towers over its
   glass and the 2025 one never reaches it. Then the stacks clear and the next season flips.
   The finding in motion: the same coin, two very different seasons, and neither one is a
   promise about the next.

   data  { v: 1, seasons: [{ season, r: "WWL...", exp, record }] }   (no data: the still stays)
   opts  { freeze: seconds  (render one moment with no clock: stills for the static fallback),
           layout: "wide" | "tall" (default by aspect),
           cam: [x, y, z, lx, ly, lz] (override the resting camera) }

   Light: a procedural studio environment through PMREM (a warm key softbox, a cool rim, in the
   spirit of three's RoomEnvironment) plus one key light. The core does not hand scenes the
   renderer, so it is taken from scene.onBeforeRender on the first frame and nothing is shown
   until the environment is ready on the second (the same approach as trade-desk). The turf,
   the shadows and the labels are unlit and not tone-mapped. Stacked coins are one
   InstancedMesh; about 20 draw calls in all, no shadow maps, labels redrawn only when a count
   changes.

   QA hooks: window.__coinToss.seek(seconds | null), .T, .layout */
export default function coinToss(ctx, opts = {}) {
  const { THREE, scene, camera, accent, hero, data } = ctx;
  const seasons = data && Array.isArray(data.seasons) ? data.seasons.filter(s => s && typeof s.r === "string" && s.r.length) : [];
  if (!seasons.length) return null;
  const V3 = THREE.Vector3;
  const ACC = "#" + accent.getHexString();
  const F_DISP = '"Bricolage Grotesque", "Inter", "Segoe UI", system-ui, sans-serif';
  const F_TEXT = '"Inter", "Segoe UI", system-ui, sans-serif';
  const F_NUM = '"Martian Mono", "Cascadia Mono", Consolas, ui-monospace, monospace';

  /* ------------------------------------------------------------ helpers -- */
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const easeOut = x => 1 - Math.pow(1 - cl(x), 3);
  const seg = (T, a, b) => cl((T - a) / (b - a));
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const redraws = [];
  function ctex(w, h, draw, o = {}) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    if (o.repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(o.repeat[0], o.repeat[1]); }
    const paint = (...a) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
    paint();
    tex.userData.paint = paint;
    if (o.text) redraws.push(() => paint());
    return tex;
  }

  /* --------------------------------------------------------- the coin -- */
  const R = 0.95, H = 0.17;
  function face(g, w, h, letter, tone) {
    const cx = w / 2, cy = h / 2, r = w / 2;
    const gold = tone === "gold";
    const grd = g.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.05, cx, cy, r);
    if (gold) { grd.addColorStop(0, "#fff1c4"); grd.addColorStop(0.45, ACC); grd.addColorStop(1, "#9c6f1e"); }
    else { grd.addColorStop(0, "#f1f4fb"); grd.addColorStop(0.5, "#aeb8d0"); grd.addColorStop(1, "#5d6784"); }
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const dark = gold ? "rgba(92,58,8,0.75)" : "rgba(34,42,70,0.7)";
    const lite = gold ? "rgba(255,248,220,0.85)" : "rgba(255,255,255,0.85)";
    g.lineWidth = r * 0.05; g.strokeStyle = dark;
    g.beginPath(); g.arc(cx, cy, r * 0.92, 0, Math.PI * 2); g.stroke();
    g.lineWidth = r * 0.018; g.strokeStyle = lite;
    g.beginPath(); g.arc(cx, cy, r * 0.86, 0, Math.PI * 2); g.stroke();
    g.lineWidth = r * 0.014; g.strokeStyle = dark;
    g.beginPath(); g.arc(cx, cy, r * 0.70, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 40; i++) {           // a beaded ring between the rims
      const a = (i / 40) * Math.PI * 2;
      g.fillStyle = i % 2 ? dark : lite;
      g.beginPath(); g.arc(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, r * 0.018, 0, Math.PI * 2); g.fill();
    }
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `800 ${Math.round(r * 0.98)}px ${F_DISP}`;
    const ly = cy + r * 0.04;
    g.fillStyle = dark; g.fillText(letter, cx + r * 0.035, ly + r * 0.04);     // struck: shadow, highlight, face
    g.fillStyle = lite; g.fillText(letter, cx - r * 0.022, ly - r * 0.026);
    g.fillStyle = gold ? "#d9a53c" : "#9aa5c2"; g.fillText(letter, cx, ly);
  }
  const wTex = ctex(512, 512, (g, w, h) => face(g, w, h, "W", "gold"), { text: true });
  const lTex = ctex(512, 512, (g, w, h) => face(g, w, h, "L", "pewter"), { text: true });
  const reed = (a, b) => ctex(64, 16, (g, w, h) => {      // the reeded edge
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, a); grd.addColorStop(0.5, b); grd.addColorStop(1, a);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }, { repeat: [90, 1] });
  const coinGeo = new THREE.CylinderGeometry(R, R, H, 72, 1, false);
  // the face art also feeds the emissive channel, so the coin reads in a dark room
  const metal = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.3 }, o));
  const mEdgeW = metal(reed("#c49a48", "#ffe6a8"), { metalness: 0.6, roughness: 0.32, emissiveIntensity: 0.22 });
  const mEdgeL = metal(reed("#6f7894", "#e3e8f4"), { metalness: 0.55, roughness: 0.36, emissiveIntensity: 0.2 });
  const mW = metal(wTex, { metalness: 0.65, roughness: 0.3 });
  const mL = metal(lTex, { metalness: 0.55, roughness: 0.36 });
  const matsW = [mEdgeW, mW, mL], matsL = [mEdgeL, mW, mL];

  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  /* ------------------------------------------------------------- turf -- */
  // 1 unit = 1 yard. The 50-yard line runs toward the camera through x = 0.
  const TW = 70, TD = 44;
  const turfTex = ctex(2048, 1288, (g, w, h) => {
    const sx = w / TW, sz = h / TD;
    const X = x => (x + TW / 2) * sx, Z = z => (z + TD / 2 + 8) * sz;      // field centred a little behind the toss
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, "rgba(22,30,64,0)"); base.addColorStop(0.32, "rgba(22,30,64,0.85)"); base.addColorStop(1, "rgba(26,36,78,1)");
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = -30; x <= 30; x += 5) {                // yard lines; the 50 a touch brighter
      g.strokeStyle = "rgba(214,222,250,0.18)";
      g.lineWidth = 0.12 * sx;
      g.beginPath(); g.moveTo(X(x), Z(-26)); g.lineTo(X(x), Z(16)); g.stroke();
    }
    g.fillStyle = "rgba(214,222,250,0.18)";            // hash marks, every yard
    for (let x = -30; x <= 30; x += 1) for (const z of [-9.5, 2.5]) g.fillRect(X(x) - 0.06 * sx, Z(z) - 0.5 * sz, 0.12 * sx, sz);
    g.save();                                            // field numbers, read from the near sideline
    g.fillStyle = "rgba(220,228,255,0.2)";
    g.font = `700 ${Math.round(3.6 * sz)}px ${F_DISP}`; g.textAlign = "center"; g.textBaseline = "middle";
    for (const [x, t] of [[-20, "3 0"], [-10, "4 0"], [0, "5 0"], [10, "4 0"], [20, "3 0"]]) {
      g.save(); g.translate(X(x), Z(-15)); g.scale(1, 0.55); g.fillText(t, 0, 0); g.restore();
    }
    g.restore();
    // melt the sides and the far edge into the page
    g.globalCompositeOperation = "destination-in";
    const fx = g.createLinearGradient(0, 0, w, 0);
    fx.addColorStop(0, "rgba(0,0,0,0)"); fx.addColorStop(0.16, "rgba(0,0,0,1)"); fx.addColorStop(0.84, "rgba(0,0,0,1)"); fx.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fx; g.fillRect(0, 0, w, h);
    const fz = g.createLinearGradient(0, 0, 0, h);
    fz.addColorStop(0, "rgba(0,0,0,0)"); fz.addColorStop(0.4, "rgba(0,0,0,1)"); fz.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = fz; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "source-over";
  }, { text: true });
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshBasicMaterial({ map: turfTex, transparent: true, depthWrite: false, toneMapped: false }));
  turf.rotation.x = -Math.PI / 2; turf.position.set(0, 0, -8);
  turf.renderOrder = -2;
  root.add(turf);

  /* soft contact shadows (unlit) */
  const shTex = ctex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, "rgba(2,4,12,0.75)"); grd.addColorStop(0.55, "rgba(2,4,12,0.32)"); grd.addColorStop(1, "rgba(2,4,12,0)");
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const shadow = (s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.renderOrder = -1;
    root.add(m); return m;
  };

  /* ----------------------------------------------------------- stacks -- */
  const MAXN = Math.max(...seasons.map(s => s.r.length));
  const stacks = [0, 1].map(k => {
    const grp = new THREE.Group();
    root.add(grp);
    const sh = shadow(3.4);
    // the glass column: what a team of this strength usually wins in these games
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.12, R * 1.12, 1, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xdfe6ff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    grp.add(glass);
    const rim = new THREE.Mesh(new THREE.RingGeometry(R * 1.06, R * 1.2, 64),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    rim.rotation.x = -Math.PI / 2;
    grp.add(rim);
    return { k, grp, sh, glass, rim, jit: Array.from({ length: MAXN + 1 }, () => [(rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.5]) };
  });
  // one instanced mesh per stack: gold-edged wins, pewter-edged losses
  const insts = [matsW, matsL].map(m => {
    const im = new THREE.InstancedMesh(coinGeo, m, MAXN + 1);
    im.count = 0; im.frustumCulled = false; root.add(im); return im;
  });

  /* the coin in the air */
  const flyer = new THREE.Mesh(coinGeo, matsW);
  root.add(flyer);
  const flySh = shadow(2.4);
  /* a ring that runs out across the turf when a coin lands */
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.02;
  root.add(ripple);

  /* ----------------------------------------------------------- labels -- */
  function label(w, h, draw) {
    const tex = ctex(w, h, draw, { text: true });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    sp.renderOrder = 5;
    root.add(sp);
    return { sp, tex };
  }
  const lab = { season: seasons[0].season, won: 0, lost: 0, exp: seasons[0].exp, n: seasons[0].r.length };
  const big = (g, w, txt, y, col) => {
    g.font = `600 ${Math.round(w * 0.3)}px ${F_NUM}`;
    g.fillStyle = col; g.fillText(txt, w / 2, y);
  };
  const head = (g, w, txt, y) => {
    g.font = `600 ${Math.round(w * 0.066)}px ${F_TEXT}`;
    g.fillStyle = "rgba(232,237,250,0.96)";
    if ("letterSpacing" in g) g.letterSpacing = `${Math.round(w * 0.012)}px`;
    g.fillText(txt, w / 2, y);
    if ("letterSpacing" in g) g.letterSpacing = "0px";
  };
  const sub = (g, w, txt, y) => {
    g.font = `500 ${Math.round(w * 0.05)}px ${F_TEXT}`;
    g.fillStyle = "rgba(205,213,236,0.9)";
    g.fillText(txt, w / 2, y);
  };
  // count labels: season and side, the running count, and what the team's strength said
  const LBL_H = 430;
  const wonL = label(640, LBL_H, (g, w, h) => {
    g.textAlign = "center"; g.textBaseline = "middle";
    head(g, w, `${lab.season}  ·  WON`, h * 0.12);
    big(g, w, String(lab.won), h * 0.47, "#ffd56e");
    sub(g, w, `strength said about ${Number(lab.exp).toFixed(1)}`, h * 0.86);
  });
  const lostL = label(640, LBL_H, (g, w, h) => {
    g.textAlign = "center"; g.textBaseline = "middle";
    head(g, w, `${lab.season}  ·  LOST`, h * 0.12);
    big(g, w, String(lab.lost), h * 0.47, "#ffffff");
    sub(g, w, `strength said about ${Number(lab.n - lab.exp).toFixed(1)}`, h * 0.86);
  });
  const LW = 2.25, LH = LW * LBL_H / 640;
  wonL.sp.scale.set(LW, LH, 1); lostL.sp.scale.set(LW, LH, 1);
  wonL.sp.center.set(0.5, 1); lostL.sp.center.set(0.5, 1);

  /* ------------------------------------------------------------ light -- */
  const key = new THREE.DirectionalLight(0xfff0dc, 1.5);
  key.position.set(-7, 11, 9);
  root.add(key);
  root.add(new THREE.AmbientLight(0x8090c0, 0.22));

  /* ----------------------------------------------------------- layout -- */
  const REST = { pos: new V3(0, 5.0, 15.2), look: new V3(0, 1.2, 0) };
  const TALL = { pos: new V3(0, 8.6, 13.2), look: new V3(0, 0.6, -1.4) };
  const LAY = { stack: [new V3(-5.6, 0, 0), new V3(5.6, 0, 0)], origin: new V3(0, 0, 2.6), apex: 3.9, tall: false };
  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new V3(0, 1, 0), 0);
  const onGround = (nx, ny) => { ray.setFromCamera({ x: nx, y: ny }, camera); return ray.ray.intersectPlane(ground, new V3()); };
  function textBox() {
    const hr = hero.getBoundingClientRect();
    if (!hr.width || !hr.height) return null;
    const q = s => { const e = hero.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
    const t = q(".v2-title"), s = q(".v2-standfirst") || t;
    if (!t) return null;
    let tl = t.left, tr = t.right;
    try {
      const rg = document.createRange(); rg.selectNodeContents(hero.querySelector(".v2-title"));
      const rs = rg.getClientRects(); if (rs.length) { tl = Math.min(...[...rs].map(r => r.left)); tr = Math.max(...[...rs].map(r => r.right)); }
    } catch (e) { /* keep the box */ }
    const nx = x => ((x - hr.left) / hr.width) * 2 - 1, ny = y => 1 - ((y - hr.top) / hr.height) * 2;
    return { L: Math.min(nx(tl), nx(s.left)), Rr: Math.max(nx(tr), nx(s.right)), top: ny(t.top), bottom: ny(s.bottom) };
  }
  let lastAspect = 0, dirty = true, force = null;
  function layout() {
    const tall = opts.layout ? opts.layout === "tall" : camera.aspect < 1.1;
    LAY.tall = tall;
    const rest = opts.cam ? { pos: new V3(...opts.cam.slice(0, 3)), look: new V3(...opts.cam.slice(3, 6)) } : tall ? TALL : REST;
    REST_NOW.pos.copy(rest.pos); REST_NOW.look.copy(rest.look);
    camera.position.copy(rest.pos); camera.lookAt(rest.look); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const T = textBox();
    let sx = 0.66, sy = -0.46, oy = -0.84;
    if (tall) { sx = 0.44; sy = 0.24; oy = 0.04; }
    else if (T) {
      // the stacks sit in the bands beside the type, centred in each
      const band = Math.min(T.L + 1, 1 - T.Rr);
      sx = band > 0.34 ? cl(1 - band / 2, 0.58, 0.72) : 0.7;
      sy = cl(T.bottom + 0.14, -0.5, -0.22);
    }
    let a = onGround(-sx, sy), b = onGround(sx, sy), o = onGround(0, oy);
    if (force) { a = onGround(...force.l); b = onGround(...force.r); o = onGround(...force.o); }   // share-art / QA framing
    if (a && b) { LAY.stack[0].copy(a); LAY.stack[1].copy(b); }
    if (o) LAY.origin.copy(o);
    LAY.apex = tall ? 4.6 : 3.9;
    stacks.forEach((s, i) => {
      s.grp.position.copy(LAY.stack[i]);
      s.sh.position.set(LAY.stack[i].x, 0.01, LAY.stack[i].z);
    });
    // the counts sit on the turf in front of each stack, out of the coin's flight path
    const fz = tall ? 0.9 : 0.75;
    wonL.sp.position.set(LAY.stack[0].x, 0, LAY.stack[0].z + fz);
    lostL.sp.position.set(LAY.stack[1].x, 0, LAY.stack[1].z + fz);
  }
  const REST_NOW = { pos: REST.pos.clone(), look: REST.look.clone() };
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => { dirty = true; });
    ro.observe(hero);
    [".v2-title", ".v2-standfirst"].forEach(s => { const e = hero.querySelector(s); if (e) ro.observe(e); });
  }

  /* --------------------------------------------------------- timeline -- */
  const D = 1.02, GAP = 0.3, INTRO = 0.9, HOLD = 3.6, CLEAR = 0.9, STEP = D + GAP;
  const plan = [];
  let tAcc = 0;
  seasons.forEach(s => {
    const n = s.r.length, len = INTRO + n * STEP + HOLD + CLEAR;
    plan.push({ s, n, t0: tAcc, len, spins: Array.from({ length: n }, () => 3 + Math.floor(rnd() * 3)), tilt: Array.from({ length: n }, () => (rnd() - 0.5) * 0.5) });
    tAcc += len;
  });
  const LOOP = tAcc;
  function stateAt(T) {
    T = ((T % LOOP) + LOOP) % LOOP;
    let p = plan[plan.length - 1];
    for (const q of plan) if (T >= q.t0 && T < q.t0 + q.len) { p = q; break; }
    const local = T - p.t0, tossT = local - INTRO;
    let landed = 0, fly = -1, u = 0, since = 99;
    if (tossT >= 0) {
      const i = Math.floor(tossT / STEP);
      if (i < p.n) {
        const w = tossT - i * STEP;
        if (w < D) { fly = i; u = w / D; landed = i; since = i > 0 ? w + GAP : 99; }
        else { landed = i + 1; since = w - D; }
      } else { landed = p.n; since = tossT - p.n * STEP + GAP; }
    }
    const clearK = seg(local, INTRO + p.n * STEP + HOLD, p.len);
    const intro = seg(local, 0, INTRO * 0.8);
    return { p, landed, fly, u, since, clearK, intro, local };
  }

  /* --------------------------------------------------------- renderer -- */
  let RR = null, ready = false, t0 = 0, seekT = null;
  if (opts.freeze != null) seekT = +opts.freeze;
  scene.onBeforeRender = (r) => { if (!RR) RR = r; };
  function studio() {
    const s = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 30), new THREE.MeshBasicMaterial({ color: 0x0a0e20, side: THREE.BackSide }));
    box.position.y = 5; s.add(box);
    const panel = (w, h, col, k, p, look) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(...look); s.add(m);
    };
    panel(10, 7, 0xfff1de, 5.2, [-8, 10, 10], [0, 0, 0]);   // warm key softbox, upper left front
    panel(16, 3, 0xdfe6ff, 1.5, [0, 13, -2], [0, 0, 0]);    // top strip
    panel(2.2, 12, 0x9fb2ff, 3.0, [13, 4, -6], [0, 2, 0]);  // cool rim, right back
    panel(9, 4, 0x5f78d0, 0.6, [7, 1, 13], [0, 2, 0]);      // low navy fill
    return s;
  }
  function init(t) {
    try {
      RR.toneMapping = THREE.ACESFilmicToneMapping;
      RR.toneMappingExposure = 1.05;
      const pm = new THREE.PMREMGenerator(RR);
      const env = studio();
      scene.environment = pm.fromScene(env, 0.035).texture;
      pm.dispose();
      env.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    } catch (e) { /* no environment: the key light still models the coins */ }
    root.visible = true;
    ready = true;
    t0 = t;
  }
  if (document.fonts && document.fonts.load) {
    Promise.all([`800 200px ${F_DISP}`, `700 60px ${F_DISP}`, `600 40px ${F_TEXT}`, `500 40px ${F_TEXT}`, `600 90px ${F_NUM}`]
      .map(f => document.fonts.load(f).catch(() => null)))
      .then(() => { redraws.forEach(f => f()); });
  }

  /* ----------------------------------------------------------- update -- */
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p4 = new V3(), s4 = new V3();
  const FLIP = Math.PI;
  // turn each face so its letter reads upright from the near sideline: the top cap's UVs put canvas-up along +x,
  // the bottom cap's along -x, and the L side is shown by a half turn about x, so both need a quarter turn about y
  const FACE_W = opts.faceW != null ? opts.faceW : Math.PI / 2, FACE_L = opts.faceL != null ? opts.faceL : Math.PI / 2;
  let shown = "";
  function placeStackCoin(stackK, level, drop, scale) {
    const S = stacks[stackK], j = S.jit[level % S.jit.length];
    p4.set(S.grp.position.x + j[0], H / 2 + level * H - drop, S.grp.position.z + j[1]);
    e4.set(stackK === 0 ? 0 : FLIP, (stackK === 0 ? FACE_W : FACE_L) + j[2], 0);
    q4.setFromEuler(e4);
    s4.setScalar(scale);
    m4.compose(p4, q4, s4);
    insts[stackK].setMatrixAt(level, m4);
  }
  function update(t) {
    if (!ready) { if (RR) init(t); else return; }
    if (dirty || camera.aspect !== lastAspect) { dirty = false; lastAspect = camera.aspect; layout(); }
    const T = seekT !== null ? seekT : t - t0;
    const st = stateAt(T), p = st.p, res = p.s.r;
    let won = 0, lost = 0;
    for (let i = 0; i < st.landed; i++) res[i] === "W" ? won++ : lost++;

    /* stacked coins (the newest one settles with a small bounce) */
    const drop = st.clearK * 0.9, sc = 1 - easeOut(st.clearK) * 0.15;
    let wl = 0, ll = 0;
    for (let i = 0; i < st.landed; i++) {
      const k = res[i] === "W" ? 0 : 1, lvl = k ? ll++ : wl++;
      const bounce = i === st.landed - 1 && st.since < 0.45 ? Math.abs(Math.sin(st.since * 14)) * 0.16 * Math.exp(-st.since * 9) : 0;
      placeStackCoin(k, lvl, drop - bounce, sc);
    }
    const fade = 1 - st.clearK;
    insts[0].count = wl; insts[1].count = ll;
    insts.forEach(im => { im.instanceMatrix.needsUpdate = true; im.visible = fade > 0.02; });

    /* glass columns and rims: wins expected on the left, losses expected on the right */
    const expW = p.s.exp, expL = p.n - p.s.exp;
    stacks.forEach((S, k) => {
      const e = Math.max(0.02, (k ? expL : expW) * H);
      const g = ease(st.intro) * fade;
      S.glass.scale.set(1, e, 1); S.glass.position.y = e / 2;
      S.glass.material.opacity = 0.075 * g;
      S.rim.position.y = e + 0.004;
      S.rim.material.opacity = (k ? 0.32 : 0.68) * g;
      const hgt = (k ? ll : wl) * H;
      S.sh.scale.setScalar(0.9 + Math.min(1, hgt / 1.5) * 0.25);
      S.sh.material.opacity = 0.55 + 0.35 * Math.min(1, hgt / 1.2);
    });

    /* the coin in the air */
    if (st.fly >= 0) {
      const i = st.fly, isW = res[i] === "W", k = isW ? 0 : 1;
      const lvl = isW ? wl : ll;
      const tgt = p4.set(LAY.stack[k].x, H / 2 + lvl * H, LAY.stack[k].z);
      const u = st.u, uu = ease(u) * 0.35 + u * 0.65;
      const x = LAY.origin.x + (tgt.x - LAY.origin.x) * uu, z = LAY.origin.z + (tgt.z - LAY.origin.z) * uu;
      const y = H / 2 + (tgt.y - H / 2) * uu + 4 * LAY.apex * u * (1 - u);
      flyer.position.set(x, y, z);
      const spin = p.spins[i] * Math.PI * 2 * (1 - easeOut(u));
      flyer.rotation.set((isW ? 0 : FLIP) + spin, (isW ? FACE_W : FACE_L) + (1 - u) * 2.2 + p.tilt[i] * 0.4, p.tilt[i] * (1 - u));
      flyer.material = isW ? matsW : matsL;
      flyer.visible = true;
      flySh.visible = true;
      flySh.position.set(x, 0.012, z);
      const hh = Math.max(0, y - H / 2);
      flySh.scale.setScalar(0.7 + hh * 0.35);
      flySh.material.opacity = 0.55 / (1 + hh * 0.9);
    } else { flyer.visible = false; flySh.visible = false; }

    /* landing ripple */
    if (st.landed > 0 && st.since < 1.0 && st.clearK === 0) {
      const k = res[st.landed - 1] === "W" ? 0 : 1, r = easeOut(st.since);
      ripple.position.set(LAY.stack[k].x, 0.02, LAY.stack[k].z);
      ripple.scale.setScalar(1.15 + r * 1.3);
      ripple.material.color.set(k ? 0xdfe6ff : accent);
      ripple.material.opacity = (k ? 0.35 : 0.75) * (1 - r);
      ripple.visible = true;
    } else ripple.visible = false;

    /* labels: redraw only when a number changes */
    const sig = `${p.s.season}|${won}|${lost}|${p.s.exp}`;
    if (sig !== shown) {
      shown = sig;
      lab.season = p.s.season; lab.won = won; lab.lost = lost; lab.exp = p.s.exp; lab.n = p.n;
      wonL.tex.userData.paint(); lostL.tex.userData.paint();
    }
    const lf = ease(st.intro) * fade;
    wonL.sp.material.opacity = lf; lostL.sp.material.opacity = lf;
    key.intensity = 1.5 + Math.sin(t * 0.3) * 0.06;
  }
  /* ----------------------------------------------------------- camera -- */
  const cpos = new V3(), clook = new V3();
  function move(cam, s) {
    const k = ease(Math.min(1, s.scroll * 1.6));
    const still = opts.freeze != null;
    cpos.copy(REST_NOW.pos);
    clook.copy(REST_NOW.look);
    if (!still) {
      cpos.x += Math.sin(s.t * 0.05) * 0.45 + s.mx * 1.1;
      cpos.y += Math.sin(s.t * 0.04) * 0.18 - s.my * 0.5;
      clook.x += s.mx * 0.35;
      cpos.z -= k * 2.2; cpos.y += k * 0.9;          // a slow lean in as the reader scrolls on
    }
    cam.position.copy(cpos);
    cam.lookAt(clook);
  }

  window.__coinToss = {
    seek(v) { seekT = v === null || v === undefined ? null : +v; },
    force(v) { force = v || null; dirty = true; },   // { l: [nx, ny], r: [nx, ny], o: [nx, ny] } stack and toss positions in NDC
    get T() { return seekT; },
    get loop() { return LOOP; },
    get layout() { return { tall: LAY.tall, stacks: LAY.stack.map(v => v.toArray().map(n => +n.toFixed(2))), origin: LAY.origin.toArray() }; },
  };

  return {
    update,
    camera: { pos: REST.pos.clone(), look: REST.look.clone(), fov: opts.fov || [34, 50], far: 200, move },
  };
}
