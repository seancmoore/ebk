/* EBK Deep Bag v2 hero scene "draft-scale" (scene API 2, docs/deep-bag-v2.md).
   Study: trade-up-tax ("The Trade-Up Tax"). Loaded with
   data-scene="draft-scale" data-scene-src="/js/deep-bag-v2-scenes/draft-scale.js"
   data-scene-data="<id of a JSON script>" ({ given_per_100, received }).

   Draft night, told as a still life: a brass balance scale on a draft-room table, a dim
   draft board on the wall behind. One gold draft card (round 1, No. 3: the pick a team
   trades up for) drops onto the right pan and the beam tips its way. Then the price lands
   on the left pan one card at a time, the four picks San Francisco paid for No. 3 in 2021
   (No. 12, a 2022 first, a 2023 first, a 2022 third). It takes three cards to bring the
   beam back to level and the fourth tips it well past: the cards weigh the study's real
   price, about 144 given for every 100 received, so the scale never settles at even.
   Then the cards lift away and the deal starts again (18 s loop).

   Light: an equirect canvas environment (warm softbox, cool rim; three converts it for
   the standard materials itself), one key light. No shadows, no post. About 40 draw calls.

   opts { cycle:  seconds for one loop (default 18),
          freeze: seconds into the loop to hold (stills for the static fallback),
          layout: "wide" | "tall" (default: from the canvas aspect),
          frame:  [px, py, pz, lx, ly, lz, fov] fixed camera (share-card art) }
   QA hooks: window.__draftScale = { seek(t | null), tilt() } */
const TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => { t = cl(t); return t * t * (3 - 2 * t); };

export default function draftScale(ctx, opts = {}) {
  const { THREE, scene, accent } = ctx;
  const data = ctx.data || {};
  const GIVEN = +data.given_per_100 || 144, GOT = +data.received || 100;
  const ACC = "#" + accent.getHexString();
  const NAVY = "#141c3f";
  const F_DISP = '"Bricolage Grotesque", "Inter", "Segoe UI", system-ui, sans-serif';
  const F_TEXT = '"Inter", "Segoe UI", system-ui, sans-serif';
  const CYCLE = opts.cycle || 18;

  /* ------------------------------------------------------------- light -- */
  {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, "#1b2450"); sky.addColorStop(0.5, "#0b1024"); sky.addColorStop(1, "#05070f");
    g.fillStyle = sky; g.fillRect(0, 0, 256, 128);
    const box = (x, y, w, h, col, blur) => { g.filter = `blur(${blur}px)`; g.fillStyle = col; g.fillRect(x, y, w, h); g.filter = "none"; };
    box(150, 22, 60, 26, "#fff1d6", 6);     // warm key softbox, front right
    box(20, 30, 40, 14, "#9fb4ff", 5);      // cool rim, back left
    box(90, 8, 70, 8, "#ffe2a8", 4);        // top strip
    const env = new THREE.CanvasTexture(c);
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.colorSpace = THREE.SRGBColorSpace;
    scene.environment = env;
  }
  scene.fog = new THREE.Fog(0x080b17, 46, 120);
  scene.add(new THREE.HemisphereLight(0x9fb0e8, 0x05070f, 0.55));
  const key = new THREE.DirectionalLight(0xffe6c2, 1.6); key.position.set(10, 18, 14); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fa6ff, 0.7); rim.position.set(-14, 8, -10); scene.add(rim);

  /* --------------------------------------------------------- materials -- */
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a25a, metalness: 1, roughness: 0.32 });
  const brassDark = new THREE.MeshStandardMaterial({ color: 0x8a6a33, metalness: 1, roughness: 0.45 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x1a1f36, metalness: 0.1, roughness: 0.55 });
  const cardEdge = new THREE.MeshStandardMaterial({ color: 0xd9dbe4, metalness: 0, roughness: 0.6 });
  const goldEdge = new THREE.MeshStandardMaterial({ color: accent.clone().multiplyScalar(0.8), metalness: 0.2, roughness: 0.5 });

  /* ------------------------------------------------- canvas textures -- */
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const textures = [];
  function cardTexture(spec) {
    const W = 320, H = 440, c = document.createElement("canvas"); c.width = W; c.height = H;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const draw = () => {
      const g = c.getContext("2d");
      g.clearRect(0, 0, W, H);
      rr(g, 6, 6, W - 12, H - 12, 30);
      g.fillStyle = spec.gold ? ACC : "#f1f2f6"; g.fill();
      g.lineWidth = 3; g.strokeStyle = spec.gold ? "rgba(20,28,63,.35)" : "rgba(20,28,63,.14)";
      rr(g, 22, 22, W - 44, H - 44, 20); g.stroke();
      g.fillStyle = NAVY; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.font = `700 24px ${F_TEXT}`; g.globalAlpha = 0.72;
      g.fillText("DRAFT CARD", W / 2 + 44, 70);
      g.globalAlpha = 1;
      g.font = `600 24px ${F_TEXT}`; g.fillText(spec.top, W / 2 + 44, 104);
      g.font = `800 ${spec.big.length > 2 ? 150 : 190}px ${F_DISP}`;
      g.fillText(spec.big, W / 2, 316);
      g.font = `600 30px ${F_TEXT}`; g.globalAlpha = 0.75; g.fillText(spec.bottom, W / 2, 384);
      g.textAlign = "left"; g.font = `800 42px ${F_DISP}`; g.fillText(spec.big, 32, 88);
      g.globalAlpha = 1;
      tex.needsUpdate = true;
    };
    draw(); textures.push(draw);
    return tex;
  }
  // redraw once the page fonts are in, so the cards use the site's faces
  if (document.fonts && document.fonts.load) {
    Promise.all([`800 120px "Bricolage Grotesque"`, `700 30px "Inter"`, `600 30px "Inter"`].map(f => document.fonts.load(f).catch(() => null)))
      .then(() => textures.forEach(d => d()));
  }

  /* ------------------------------------------------------------ cards -- */
  const CW = 2.75, CH = 3.75, CT = 0.1, LEAN = 0.24;
  const cardShape = new THREE.Shape();
  { const r = 0.22, x = -CW / 2, y = -CH / 2;
    cardShape.moveTo(x + r, y); cardShape.lineTo(x + CW - r, y); cardShape.quadraticCurveTo(x + CW, y, x + CW, y + r);
    cardShape.lineTo(x + CW, y + CH - r); cardShape.quadraticCurveTo(x + CW, y + CH, x + CW - r, y + CH);
    cardShape.lineTo(x + r, y + CH); cardShape.quadraticCurveTo(x, y + CH, x, y + CH - r);
    cardShape.lineTo(x, y + r); cardShape.quadraticCurveTo(x, y, x + r, y); }
  const cardGeo = new THREE.ExtrudeGeometry(cardShape, { depth: CT, bevelEnabled: false, curveSegments: 4 });
  { const p = cardGeo.attributes.position, uv = cardGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + CW / 2) / CW, (p.getY(i) + CH / 2) / CH); }
  cardGeo.rotateX(-Math.PI / 2);          // lie flat, face up (+y), top edge away from the camera
  cardGeo.translate(0, 0, 0);

  function makeCard(spec) {
    const face = new THREE.MeshStandardMaterial({ map: cardTexture(spec), metalness: 0, roughness: spec.gold ? 0.38 : 0.5, transparent: true });
    const m = new THREE.Mesh(cardGeo, [face, spec.gold ? goldEdge : cardEdge]);
    m.userData = spec;
    return m;
  }
  const gold = makeCard({ gold: true, top: "ROUND 1", big: "3", bottom: "2021 DRAFT" });
  const price = [
    makeCard({ top: "ROUND 1", big: "12", bottom: "2021 DRAFT" }),
    makeCard({ top: "ROUND 1", big: "1st", bottom: "2022 DRAFT" }),
    makeCard({ top: "ROUND 1", big: "1st", bottom: "2023 DRAFT" }),
    makeCard({ top: "ROUND 3", big: "3rd", bottom: "2022 DRAFT" }),
  ];

  /* ------------------------------------------------------------ scale -- */
  const L = 9.4;                 // half beam
  const PIVOT_Y = 12.4, CHAIN = 7.2, PAN_R = 3.25;
  const rig = new THREE.Group(); scene.add(rig);
  // table
  const table = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 0.6, 72), wood);
  table.position.y = -0.3; rig.add(table);
  // base and post
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.55, 48), brassDark); base1.position.y = 0.28; rig.add(base1);
  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.4, 0.7, 48), brass); base2.position.y = 0.9; rig.add(base2);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, PIVOT_Y - 1.2, 24), brass); post.position.y = 1.2 + (PIVOT_Y - 1.2) / 2 - 0.1; rig.add(post);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), brass); finial.position.y = PIVOT_Y + 0.75; rig.add(finial);
  // the dial behind the needle: a brass arc with ticks, the gold one at level
  const dial = new THREE.Group(); dial.position.set(0, PIVOT_Y, -0.35); rig.add(dial);
  dial.add(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.06, 8, 48, Math.PI * 0.42), brassDark));
  dial.children[0].rotation.z = Math.PI / 2 - Math.PI * 0.21;
  for (let i = -4; i <= 4; i++) {
    const a = Math.PI / 2 + i * 0.09;
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, i === 0 ? 0.55 : 0.32, 0.06), i === 0 ? goldEdge : brassDark);
    t.position.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0); t.rotation.z = a - Math.PI / 2; dial.add(t);
  }
  // beam (rotates about z at the pivot)
  const beam = new THREE.Group(); beam.position.y = PIVOT_Y; rig.add(beam);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * L, 0.36, 0.42), brass); beam.add(bar);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 32), brassDark); hub.rotation.x = Math.PI / 2; beam.add(hub);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.3, 12), goldEdge); needle.position.y = 1.35; beam.add(needle);
  for (const s of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), brass); knob.position.x = s * L; beam.add(knob);
  }
  // pans hang from the beam ends and stay level
  function makePan() {
    const g = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R, PAN_R * 0.78, 0.36, 48, 1, true), brass);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(PAN_R * 0.78, 40), brassDark); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.17;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(PAN_R, 0.07, 8, 48), brass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.18;
    dish.position.y = 0; g.add(dish, floor, lip);
    const chainMat = brassDark;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + Math.PI / 6;
      const bot = new THREE.Vector3(Math.cos(a) * PAN_R * 0.97, 0.18, Math.sin(a) * PAN_R * 0.97), top = new THREE.Vector3(0, CHAIN, 0);
      const len = bot.distanceTo(top);
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), chainMat);
      ch.position.copy(bot).add(top).multiplyScalar(0.5);
      ch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
      g.add(ch);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 20), brass); hook.position.y = CHAIN + 0.1; g.add(hook);
    rig.add(g);
    return g;
  }
  const panL = makePan(), panR = makePan();

  /* ----------------------------------------------------- draft board -- */
  {
    const c = document.createElement("canvas"); c.width = 256; c.height = 80;
    const g = c.getContext("2d");
    rr(g, 4, 4, 248, 72, 14); g.fillStyle = "rgba(170,185,235,0.22)"; g.fill();
    g.fillStyle = "rgba(225,232,255,0.55)"; rr(g, 20, 22, 120, 12, 6); g.fill();
    g.fillStyle = "rgba(225,232,255,0.3)"; rr(g, 20, 46, 80, 9, 5); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const COLS = 14, ROWS = 7, TW = 3.2, TH = 1.0;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.42, fog: false });
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(TW, TH), mat, COLS * ROWS);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    let k = 0;
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      m4.makeTranslation((q - (COLS - 1) / 2) * (TW + 0.35), 4 + r * (TH + 0.35), -16);
      inst.setMatrixAt(k, m4);
      // the board fills from the top-left, as names come off it; a few lit tiles in gold
      const lit = (r * 7 + q * 13) % 23 === 0;
      inst.setColorAt(k, lit ? col.set(ACC) : col.setRGB(0.75, 0.8, 1));
      k++;
    }
    rig.add(inst);
  }

  /* ---------------------------------------------------------- the loop -- */
  // beats (seconds into the loop): gold card lands, then each priced card
  const T_GOLD = 1.4, T_PRICE = [4.2, 5.9, 7.6, 9.3], T_LIFT = 15.0, FALL = 0.9;
  const W_GOLD = GOT, W_CARD = GIVEN / price.length;
  // stacks: slight fan so the faces read
  // the price lies in a fanned hand (each card's corner index stays readable); the gold card alone
  const stackPose = (i, n) => {
    if (n === 1) return { x: 0, z: 0.1, rot: -0.08, y: 0.02 + Math.sin(LEAN) * CH * 0.5 };
    const th = 0.6 - i * 0.4, d = 1.25;
    return { x: -Math.sin(th) * d - 0.1, z: 1.2 - Math.cos(th) * d, rot: th, y: 0.02 + Math.sin(LEAN) * CH * 0.5 + i * (CT + 0.02) };
  };
  const all = [gold, ...price];
  all.forEach(c => rig.add(c));

  let tilt = 0, vel = 0, seekT = null;
  const fz = opts.freeze == null ? null : +opts.freeze;
  const targetAt = (p) => {
    const wR = p >= T_GOLD + FALL && p < T_LIFT + 0.4 ? W_GOLD : 0;
    let wL = 0;
    T_PRICE.forEach(t => { if (p >= t + FALL && p < T_LIFT + 0.4) wL += W_CARD; });
    // positive tilt = left side (the price) down
    return 0.26 * Math.tanh((wL - wR) / 45);
  };

  function cardPose(card, p, landT, pan, i, n) {
    const pose = stackPose(i, n);
    const lifted = p >= T_LIFT;
    const k = lifted ? smooth((p - T_LIFT) / 2.2) : 0;
    let y;
    if (p < landT) { card.visible = false; return; }
    card.visible = true;
    const f = (p - landT) / FALL;
    if (f < 1) {
      const e = f * f;                       // falling, gravity-like
      y = pose.y + (1 - e) * 7.5;
      card.rotation.set(LEAN * f, pose.rot + (1 - f) * 0.9, (1 - f) * 0.35 * (i % 2 ? 1 : -1));
    } else {
      const b = Math.max(0, 1 - (f - 1) * 3);
      y = pose.y + Math.abs(Math.sin((f - 1) * 9)) * 0.18 * b;  // a small bounce on landing
      card.rotation.set(LEAN, pose.rot, 0);
    }
    y += k * 9;
    card.position.set(pan.position.x + pose.x, pan.position.y + y, pan.position.z + pose.z);
    const fade = 1 - k;
    card.material[0].opacity = fade; card.material[0].transparent = fade < 1;
    card.scale.setScalar(1 - k * 0.15);
  }

  function place(p, dt) {
    const tgt = targetAt(p);
    if (dt === 0) { tilt = tgt; vel = 0; }
    else {
      // an underdamped spring: the beam swings past and settles, like a real scale
      const acc = (tgt - tilt) * 26 - vel * 4.2;
      vel += acc * dt; tilt += vel * dt;
    }
    beam.rotation.z = tilt;
    const ex = Math.cos(tilt) * L, ey = Math.sin(tilt) * L;
    panL.position.set(-ex, PIVOT_Y - ey - CHAIN, 0);
    panR.position.set(ex, PIVOT_Y + ey - CHAIN, 0);
    cardPose(gold, p, T_GOLD, panR, 0, 1);
    price.forEach((c, i) => cardPose(c, p, T_PRICE[i], panL, i, price.length));
  }

  // settle the spring when starting from a still or a seek
  function settle(p) {
    tilt = targetAt(p); vel = 0;
    for (let i = 0; i < 90; i++) place(Math.max(0, p - 3 + i / 30), 1 / 30);
    place(p, 1 / 30);
  }
  if (fz != null) settle(fz % CYCLE); else place(0, 0);

  if (typeof window !== "undefined") {
    window.__draftScale = { seek(t) { seekT = t == null ? null : +t; if (seekT != null) settle(seekT % CYCLE); }, tilt: () => tilt };
  }

  /* ------------------------------------------------------------ camera -- */
  const look = new THREE.Vector3(), pos = new THREE.Vector3();
  const layout = opts.layout;
  function frame(aspect) {
    if (Array.isArray(opts.frame) && opts.frame.length >= 7) {   // stills: [px, py, pz, lx, ly, lz, fov]
      pos.set(opts.frame[0], opts.frame[1], opts.frame[2]); look.set(opts.frame[3], opts.frame[4], opts.frame[5]); return opts.frame[6];
    }
    const tall = layout ? layout === "tall" : aspect < 1.05;
    if (tall) { pos.set(0, 17, 51); look.set(0, -5.6, 0); return 52; }
    // wide: the beam above the title, the pans flanking the standfirst
    pos.set(0, 13.5, 30.5); look.set(0, 6.6, 0);
    return aspect < 1.45 ? 44 : 36;
  }
  return {
    update(t, dt) {
      if (fz != null) return;
      const p = seekT != null ? seekT % CYCLE : t % CYCLE;
      place(p, Math.min(dt || 0, 1 / 20));
    },
    camera: {
      pos: new THREE.Vector3(0, 13.5, 30.5), look: new THREE.Vector3(0, 6.6, 0), fov: [36, 52], far: 260,
      move(camera, s) {
        const fov = frame(camera.aspect);
        if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
        const sway = fz != null ? 0 : Math.sin(s.t * 0.05) * 1.2;
        camera.position.set(pos.x + sway + s.mx * 2.2, pos.y + s.my * 1.2 + s.scroll * 4, pos.z - s.scroll * 3);
        camera.lookAt(look.x + s.mx * 0.6, look.y - s.scroll * 2.5, look.z);
      },
    },
  };
}
