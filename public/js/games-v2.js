/* ============================================================
   EBK · what the four solo games share. window.EBKG:
     stage(box, sport, o)   the live ground, with this game's own cameras
        o.cams  { name: [wide, tall] }   a pose is [[eye], [at], field of view]
        o.layout()                       called when the picture changes size: paint again
        o.bare                           football: no yard numbers under our own numbers
        .paint(cam, els, extra)          paints real page text on the ground where it stands on the page
        .board(v, tone)                  the scoreboard: the stadium's own, or .g2-board where it is out of shot
        .floor                           the EBKFloor api
     words that are painted stay in the page (colour off), so a screen reader, a test and a browser
     without WebGL all get the same words in the same place.
     short(name)            "Shai Gilgeous-Alexander" -> "S. Gilgeous-Alexander"
     face(img, url, done)   a headshot; without one our own dark figure. photo(url, w) is the address to ask for
     result(host, o)        EBKResult.show, plus the old end ids the page and the tests know
     fail(band, again)      the data did not load
     start(box, o, go)      the moment before the clock: o.rule, one sentence, and one button (#start-btn, words o.go).
                            Space and Enter start too. go() runs once; .stop() takes it away without starting
   Needs ebk-floor.js then ebk-surfaces.js, looks.js, ebk-motion.js. CSS: /css/games-v2.css.
   ============================================================ */
(function () {
  "use strict";
  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97", RED = "#ff929b", NAVY = "#0c2238";
  var LK = window.EBKLooks && EBKLooks.floor ? EBKLooks : null;
  function moves() { return !!(window.EBKMotion && EBKMotion.on); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function dress(n) { if (window.EBKLooks) EBKLooks.dress(n); }
  function short(n, max) {
    n = String(n); max = max || 15; if (n.length <= max) return n;
    var p = n.split(" "), suf = /^(jr\.?|sr\.?|i{2,3}|iv|v)$/i; if (p.length < 2) return n;
    var last = p.length > 2 && suf.test(p[p.length - 1]) ? p.slice(-2).join(" ") : p[p.length - 1];
    if (/^(van|von|de|da|di|del|la|le|st\.?|el)$/i.test(p[p.length - 2]) && p.length > 2) last = p[p.length - 2] + " " + last;
    return p[0].charAt(0) + ". " + last;
  }

  /* the cameras are added to the surface's own, so no shared file changes */
  var extra = null;
  if (window.EBKFloor && EBKFloor.create && !EBKFloor.g2) {
    var make = EBKFloor.create; EBKFloor.g2 = true;
    EBKFloor.create = function (cv, cb, def) { if (extra && def && def.cams) for (var k in extra) def.cams[k] = extra[k]; return make.call(EBKFloor, cv, cb, def); };
  }

  // ebk-motion.js is loaded async and can come after the ground: until it is here its loop is this one, which hands over to it
  (function () {
    var M = window.EBKMotion; if (!M || !M.on || M.loop) return;
    M.loop = function mine(fn, el) {
      var h = null, dead = false, t0 = performance.now(), last = 0;
      (function step(t) {
        if (dead) return; if (M.loop !== mine) { h = M.loop(fn, el); return; }
        if (t && t - t0 > 400 && !document.hidden) { fn(last ? Math.min(0.1, (t - last) / 1000) : 0.016, t / 1000); last = t; } requestAnimationFrame(step);
      })(0);
      return { stop: function () { dead = true; if (h) h.stop(); } };
    };
  })();

  function stage(box, sport, o) {
    o = o || {}; var NONE = {}, f = null, root = document.documentElement, app = o.app || document.body;
    ["play", "heat", "text", "board", "camera", "light", "lay", "on", "destroy"].forEach(function (k) { NONE[k] = function () { return NONE; }; });
    NONE.ball = { show: function () {}, hide: function () {}, to: function () {}, hop: function () {} };
    extra = o.cams || null;
    try { f = EBKFloor.mount(box, { surface: sport, camera: o.camera || "play", heat: 0, shift: o.shift || [0, 0], ball: o.ball !== false, tee: o.tee !== false, quality: o.quality || "auto" }); } catch (e) { box.classList.add("floor", "floor--" + sport); f = NONE; }
    app.classList.add("g2-wait");
    var G = { floor: f, live: false, sport: sport, ice: sport === "nhl", last: null, tall: function () { return box.clientWidth / Math.max(1, box.clientHeight) < 0.85; } };
    var bd = o.board ? document.querySelector(o.board) : null;
    // the stadium has its own board in these; everywhere else ours hangs from the roof
    G.ownBoard = function () { return !!G.live && !G.tall() && (sport === "nba" || sport === "nfl" || sport === "cfb"); };
    G.board = function (v, tone) {
      v = v == null ? "" : String(v); f.board(G.ownBoard() ? v : "", tone);
      if (bd) { bd.hidden = G.ownBoard() || !v; bd.dataset.tone = tone || ""; var b = bd.querySelector("b"); if (b.textContent !== v) b.textContent = v; b.style.setProperty("--n", Math.max(3, v.length)); }
      G._bd = [v, tone];
    };
    // where a point of the page lies on the ground, once the camera has arrived
    G.at = function (cam, fn) {
      var F = f.F, S = f._S && f._S(); if (!F || !S) return null;
      var tall = G.tall(), p = (o.cams && o.cams[cam] || [])[tall ? 1 : 0]; if (!p) return null;
      var keep = [S.eye, S.at, S.fov, S.shift, S.roll], asp = box.clientWidth / Math.max(1, box.clientHeight), want = tall ? 0.462 : 1.6, fv = p[2];
      if (asp < want) fv = 2 * Math.atan(Math.tan(p[2] / 2) * Math.min(1.35, want / asp));
      S.eye = p[0]; S.at = p[1]; S.fov = fv; S.roll = 0; S.shift = f._shift || [0, 0]; F.camera();
      var out = fn(F.pick, F.project); S.eye = keep[0]; S.at = keep[1]; S.fov = keep[2]; S.shift = keep[3]; S.roll = keep[4]; F.camera(); return out;
    };
    /* paint(cam, [elements], extra): extra(pick, project) runs with the camera in place and returns fn(c, X, Z, q) */
    G.paint = function (cam, els, more) {
      G.last = [cam, els, more]; if (!G.live) return;
      var b = box.getBoundingClientRect(), list = [], R = [1e9, 1e9, -1e9, -1e9], draw = null;
      function grow(x, z) { if (x < R[0]) R[0] = x; if (z < R[1]) R[1] = z; if (x > R[2]) R[2] = x; if (z > R[3]) R[3] = z; }
      G.at(cam, function (pick, project) {
        els.forEach(function (el) {
          if (!el || !el.offsetParent) return; var t = (el.dataset.paint != null ? el.dataset.paint : el.textContent).trim(); if (!t) return;
          var r = el.getBoundingClientRect(), cs = getComputedStyle(el), num = el.dataset.f === "num"; if (r.width < 4) return;
          lines(el, t, r, parseFloat(cs.fontSize), num, cs.textAlign).forEach(function (l) {
            var y1 = l.base - b.top, y0 = y1 - l.cap, m = (l.x0 + l.x1) / 2 - b.left, a = pick(m, y1), d = pick(m, y0), w0 = pick(l.x0 - b.left, y1), w1 = pick(l.x1 - b.left, y1); if (!a || !d || !w0 || !w1) return;
            l.X0 = w0[0]; l.X1 = w1[0]; l.lean = (d[0] - a[0]) * 0.8; l.Z0 = d[1]; l.Z1 = a[1]; l.color = el.dataset.c || ""; l.num = num; l.fs = parseFloat(cs.fontSize); list.push(l);
            var px = (l.x1 - l.x0) * 0.04, pz = (l.Z1 - l.Z0) * 0.5; grow(l.X0 - 0.12 + Math.min(0, l.lean * 1.2), l.Z0 - pz); grow(l.X1 + 0.12 + Math.max(0, l.lean * 1.2), l.Z1 + pz);
          });
        });
        if (more) draw = more(pick, project, grow);
        return 1;
      });
      if (R[0] > R[2]) { f.text([], {}); return; }
      f.text(function (c, X, Z, q) {
        if (draw) draw(c, X, Z, q);
        list.forEach(function (l) { letter(c, l, X, Z); });
        if (draw && draw.after) draw.after(c, X, Z, q);
      }, { rect: [R[0], R[1], R[2] - R[0], R[3] - R[1]] });
    };
    // follow spots (the arena only: the other grounds are lit all over). list: [x, z, radius, strength] x 2
    G.spots = null;
    G.again = function () { if (G.last) G.paint.apply(G, G.last); };
    function faceOf(num) { var L = LK && LK.floor; return num ? [(L && L.numW) || 400, (L && L.num) || "Arial"] : [(L && L.numW && false) || 900, (L && L.name) || "Arial"]; }
    var mc = document.createElement("canvas").getContext("2d");
    function width(t, num) { var a = faceOf(num); mc.font = a[0] + " 200px " + a[1]; return mc.measureText(t).width / 200; }
    function capOf(num) { var a = faceOf(num); mc.font = a[0] + " 200px " + a[1]; return mc.measureText(num ? "0" : "H").actualBoundingBoxAscent / 200; }
    // the same words, the same place, the same size: never narrower, only smaller
    function lines(el, t, r, fs, num, al) {
      var n = +el.dataset.lines || 1, w = width(t, num) * fs, parts = [t];
      if (n > 1 && w > r.width && t.indexOf(" ") > 0) { var best = 1e9; t.split(" ").forEach(function (_, i, a) { if (!i) return; var p = [a.slice(0, i).join(" "), a.slice(i).join(" ")], m = Math.max(width(p[0], num), width(p[1], num)); if (m < best) { best = m; parts = p; } }); w = best * fs; }
      var k = Math.min(1, r.width / w), lh = r.height / Math.max(n, parts.length), top = r.top + (el.dataset.v === "bottom" ? r.height - lh * parts.length : (r.height - lh * parts.length) / 2);
      return parts.map(function (p, i) {
        var pw = width(p, num) * fs * k, x = al === "right" || al === "end" ? r.right - pw : al === "center" ? r.left + (r.width - pw) / 2 : r.left, cap = capOf(num) * fs * k;
        return { t: p, x0: x, x1: x + pw, cap: cap, base: top + lh * i + (lh + cap) / 2 };
      });
    }
    function letter(c, l, X, Z) {
      var a = faceOf(l.num), L = LK && LK.floor, x0 = X(l.X0), x1 = X(l.X1), y1 = Z(l.Z1), y0 = Z(l.Z0); c.save(); c.font = a[0] + " 200px " + a[1]; c.textAlign = "left"; c.textBaseline = "alphabetic"; if ("letterSpacing" in c) c.letterSpacing = "0px";
      var w = c.measureText(l.t).width, h = c.measureText(l.num ? "0" : "H").actualBoundingBoxAscent; c.translate(x0, y1); c.scale((x1 - x0) / w, (y1 - y0) / h); c.lineJoin = "round";
      if (l.lean) c.transform(1, 0, -(X(l.X0 + l.lean) - x0) / ((x1 - x0) / w) / h, 1, 0, 0);          // far off the middle the ground pulls a word askew: most of that is taken back, so it stands and reads
      if (G.ice && !l.num) l.color = "";      // on ice every word is dark ink: 4.5:1 and more
      var col = l.color === "green" ? GREEN : l.color === "red" ? RED : l.color || (G.ice ? NAVY : CREAM), coat = [];
      if (G.ice && l.num) coat = [[26, "#fff"]];          // a number is solid paint, never an outline
      else if (!G.ice || l.color) coat = [[l.num ? 30 : l.fs > 40 ? 24 : 34, INK]];
      coat.forEach(function (k) { c.strokeStyle = k[1]; c.lineWidth = k[0]; c.strokeText(l.t, 0, 0); }); c.fillStyle = col; c.fillText(l.t, 0, 0); c.restore();
    }
    G.tee = function (on) { var S = f._S && f._S(); G._tee = on; if (S) S.tee = on; };
    G.shift = function (x, y) { f._shift = [x, y]; if (o.shift) { o.shift[0] = x; o.shift[1] = y; } };
    f._shift = o.shift || [0, 0];
    /* The ground is shown only when its first picture is really on the screen. The first draw can take the graphics chip a
       second or two (it builds its programs then), and until it is done the canvas is a black sheet. So: draw, ask for a
       fence, look at four pixels, and only then switch from the still to the live ground. A chip that never answers, a
       black picture and a lost context all leave the still with the same marks drawn on it, and the game goes on. */
    function flat() { if (G.live || !app.classList.contains("g2-wait")) return; app.classList.remove("g2-wait"); app.classList.add("g2-flat"); if (o.layout) o.layout(); }
    var late = setTimeout(flat, 1500);
    function lost() { if (!G.live) return; G.live = false; app.classList.remove("g2-paint"); app.classList.add("g2-flat"); if (G._bd) G.board.apply(G, G._bd); if (o.layout) o.layout(); }
    function black(F) {
      var gl = F.gl, p = new Uint8Array(4), n = 0; F.draw();
      [[0.5, 0.2], [0.8, 0.4], [0.3, 0.5], [0.65, 0.7]].forEach(function (a) { gl.readPixels(gl.drawingBufferWidth * a[0] | 0, gl.drawingBufferHeight * a[1] | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); n += p[0] + p[1] + p[2]; });
      return n < 12;
    }
    function shown(F, then) {
      var gl = F.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), tries = 0; gl.flush();
      (function look() {
        if (gl.isContextLost()) return flat();
        var r = s ? gl.clientWaitSync(s, 0, 0) : gl.ALREADY_SIGNALED; if (r === gl.TIMEOUT_EXPIRED) { setTimeout(look, 30); return; }
        if (s) { gl.deleteSync(s); s = null; }
        if (black(F)) { if (++tries < 20) setTimeout(look, 150); else flat(); return; }
        then();
      })();
    }
    function go() {
      clearTimeout(late); app.classList.remove("g2-wait", "g2-flat"); app.classList.toggle("g2-paint", G.live); app.classList.toggle("g2-flat", !G.live);
      if (window.EBKFX && EBKFX.streak) try { EBKFX.streak(0, { scene: true, silent: true }); } catch (e) {}
      if (G._tee != null) G.tee(G._tee); if (G._bd) G.board.apply(G, G._bd); if (o.bare && G.live && (sport === "nfl" || sport === "cfb")) f.F.paint("hero", function () {}, 64, 32); if (o.ready) o.ready(G); if (o.layout) o.layout(); G.again();
      (LK ? LK.ready : Promise.resolve()).then(function () { G.again(); });
    }
    f.on("ready", function () {
      var F = f.F; if (!f.live || !F) { go(); return; }
      var dr = F.draw, rs = F.resize; F.draw = function () { var S = f._S(); if (G.steady) { S.eye = G.steady.slice(); } var bl = f._b; if (bl && bl.mode === "rest" && bl.goTo) bl.p[1] += (S.ballR * (sport === "nhl" ? 0.3 : 1) - bl.p[1]) * 0.18; if (G.spots) { S.spot[0] = G.spots[0]; S.spot[1] = G.spots[1]; } dr(); };
      F.resize = function () { rs(); F.draw(); };             // a new size wipes the canvas: fill it again in the same frame
      box.querySelector(".floor-cv").addEventListener("webglcontextlost", lost);
      F.heat(5); var S = f._S(), fl = S.flame; S.flame = [fl[0], fl[1], fl[2], 1]; F.draw(); S.flame = fl;      // the fire of a long streak is built now, not in the middle of a round
      var t0 = performance.now(); shown(F, function () { G.first = f._first = Math.round(performance.now() - t0); G.live = true; go(); });
    });
    if (f === NONE) { app.classList.remove("g2-wait"); app.classList.add("g2-flat"); }
    var t = 0, was = ""; if ("ResizeObserver" in window) new ResizeObserver(function () { var k = box.clientWidth + "x" + box.clientHeight; if (k === was) return; was = k; clearTimeout(t); t = setTimeout(function () { if (G._bd) G.board.apply(G, G._bd); if (o.layout) o.layout(); G.again(); }, 60); }).observe(box);
    return G;
  }

  /* a headshot, else our own dark figure. MLB answers with a stand-in when a photo is missing (a flat grey figure), and with
     a blue home plate for some players. The address keeps the stand-in, so a missing photo is never a 404; stand() knows both by their pixels. */
  var WHO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 206"><path d="M8 224c2-48 22-64 58-74 10-3 12-9 11-18-14-12-21-30-21-52C56 42 74 18 100 18s44 24 44 62c0 22-7 40-21 52-1 9 1 15 11 18 36 10 56 26 58 74z" fill="#141d19" stroke="#f7f1e3" stroke-width="5"/></svg>');
  var OLD = ["d_people:generic:headshot:67:current.png", "/headshot/67/current.png"], CUT = ["d_people:generic:headshot:silo:current.png", "/headshot/silo/current.png"];      // MLB: the same photo cut out, then the one with the grey wall
  function photo(url, w) { return url && (window.EBKD && EBKD.img ? EBKD.img(url, w) : url).replace(OLD[0], CUT[0]).replace(OLD[1], CUT[1]); }
  function stand(img) {
    try {
      var c = document.createElement("canvas"), x = c.getContext("2d"), d, i, p, m; c.width = c.height = 20; x.drawImage(img, 0, 0, 20, 20); d = x.getImageData(0, 0, 20, 20).data;
      for (i = 0; i < 4; i++) { p = [0, 19, 380, 399][i] * 4; if (d[p + 3] < 200 || d[p] > 90 || d[p + 2] < d[p] + 25) break; } if (i === 4) return "plate";
      for (i = 0, m = (8 * 20 + 10) * 4; i < 5; i++) { p = [[10, 8], [10, 12], [8, 10], [12, 10], [10, 19]][i]; p = (p[1] * 20 + p[0]) * 4; if (d[p + 3] < 150 || Math.abs(d[p] - d[p + 1]) > 4 || Math.abs(d[p] - d[p + 2]) > 4 || Math.abs(d[p] - d[m]) > 5) return ""; } return "figure";
    } catch (e) { return ""; }
  }
  var _faces; function faces() { return _faces || (_faces = fetch("/data/mlb/faces.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })); }
  function face(img, url, done) {   // done(true) once a real photo is in, done(false) when there is none
    var man = /mlbstatic.*people\/(\d+)\//.exec(url || ""), asked = false; img._face = url;
    // baseball: MLB takes the photos of today's players down in the winter, ESPN keeps them (tools/mlb_faces.cjs)
    function none() {
      if (!man || asked) return dark(); asked = true;
      faces().then(function (m) { if (img._face !== url) return; var id = m[man[1]]; if (!id) return dark(); img.removeAttribute("crossorigin"); img.onerror = dark; img.onload = function () { if (done) done(true); }; img.src = photo("https://a.espncdn.com/i/headshots/mlb/players/full/" + id + ".png", 320); });
    }
    function dark() { img.onerror = img.onload = null; img.removeAttribute("crossorigin"); img.classList.add("is-sil"); img.src = WHO; if (done) done(false); }
    function next() { if (img.src.indexOf(CUT[1]) > 0) img.src = url.replace(CUT[0], OLD[0]).replace(CUT[1], OLD[1]); else none(); }
    img.classList.remove("is-sil"); if (!url) return none();
    img.onerror = next; img.onload = function () { var k = /mlbstatic/.test(url) && stand(img); if (k === "plate") none(); else if (k) next(); else if (done) done(true); };
    if (/mlbstatic/.test(url)) img.crossOrigin = "anonymous"; img.src = url;
  }

  /* chalk tallies, five to a bundle: draws n of them from x to the right, between two lines */
  function tallies(c, X, Z, x, z0, z1, n, w, color) {
    c.save(); c.strokeStyle = color || CREAM; c.lineCap = "round"; c.lineWidth = Math.abs(X(w) - X(0)) * 0.34; var cx = x, i;
    for (i = 0; i < n; i++) { c.beginPath(); if (i % 5 === 4) { c.moveTo(X(cx - w * 4.6), Z(z1 - (z1 - z0) * 0.22)); c.lineTo(X(cx), Z(z0 + (z1 - z0) * 0.22)); cx += w * 0.8; } else { c.moveTo(X(cx + w * 0.1), Z(z0)); c.lineTo(X(cx - w * 0.1), Z(z1)); cx += w; } c.stroke(); }
    c.restore(); return cx;
  }

  function result(host, o) {
    if (!window.EBKResult) return null; if (host._rz) { host._rz.destroy(); host._rz = null; }
    [].forEach.call(host.querySelectorAll(".rz"), function (e) { e.remove(); });
    var r = EBKResult.show(Object.assign({ host: host }, o)); host._rz = r; return r;
  }
  function fail(band, words, again) {
    band.innerHTML = '<div class="dp-say"><h1 tabindex="-1">' + esc(words) + '</h1><p>Check your connection, then try again. Your bests are safe on this device.</p></div><div class="dp-do"><button type="button" class="btn-main" data-stub="Retry">Try again</button></div>';
    dress(band); band.querySelector("button").onclick = function () { this.setAttribute("aria-busy", "true"); again(); }; band.querySelector("h1").focus({ preventScroll: true });
  }
  function start(box, o, go) {
    var e = document.createElement("div"), over = false; e.className = "g2-start";
    e.innerHTML = '<p>' + o.rule + '</p><button type="button" class="btn-main" id="start-btn" data-stub="' + esc(o.stub || "Go") + '">' + esc(o.go) + "</button>";
    box.appendChild(e); dress(e); var b = e.querySelector("button");
    function stop() { over = true; document.removeEventListener("keydown", key); e.remove(); }
    function run() { if (over) return; stop(); go(); }
    function key(k) {
      if (!/^(Enter| )$/.test(k.key) || k.repeat || k.ctrlKey || k.metaKey || k.altKey || document.documentElement.classList.contains("menu-open") || (k.target.closest && k.target.closest("a, button, input, textarea, select, .ebk-modal-back"))) return;
      k.preventDefault(); run();
    }
    b.addEventListener("click", function (k) { k.stopPropagation(); run(); }); document.addEventListener("keydown", key); b.focus({ preventScroll: true });
    return { stop: stop };
  }
  /* A run a friend can take up (Career Path, Guess the Stat Line): the link carries the seed, the score and a print of the rounds.
     o = { key, path, title, sport, name, best: the number's element, deal(seed) -> { next() -> { who, sign } } } */
  function runs(o) {
    var Q = window.EBKQuiz, store = "ebk_" + o.key + "_seen_" + o.sport, asked = new URLSearchParams(location.search).get("vs");
    var ask = null, said = "", vs = null, seed = "", top = 15;      // pages above 15 share one: page_meta.py
    function seen() { try { return JSON.parse(localStorage.getItem(store)) || {}; } catch (e) { return {}; } }
    function mark(n) { var all = seen(), k; delete all[seed]; all[seed] = n; k = Object.keys(all); k.slice(0, Math.max(0, k.length - 60)).forEach(function (x) { delete all[x]; }); try { localStorage.setItem(store, JSON.stringify(all)); } catch (e) {} }
    function rounds(s, n) { var r = o.deal(s), out = []; while (out.length < n) out.push(r.next()); return out; }
    function signs(s, n) { return rounds(s, n).map(function (r) { return r.sign; }); }
    return {
      // the words of the opening screen, for somebody who came by link their friend's number
      open: function (w) {
        if (asked) {
          var r = Q.readRun(asked, signs), mine = r && r.seed ? seen()[r.seed] : null; ask = null;
          if (!r || r.stale) said = "The players behind that link have changed since it was sent, so this is a fresh run.";
          else if (mine == null) ask = r;
          else said = mine === r.streak ? "You got " + mine + " in a row on that link too. This is a fresh run." : "You have already met those players: they got " + r.streak + ", you got " + mine + ". This is a fresh run to send back.";
        }
        if (ask) return Object.assign({}, w, { rule: "<b>" + (ask.streak ? "Your friend got " + ask.streak + " in a row. Beat it." : "Your friend went out on the first one.") + "</b> " + w.same, go: "Take them on" });
        return said ? Object.assign({}, w, { rule: said }) : w;
      },
      begin: function (best) {
        vs = ask; ask = null; seed = vs ? vs.seed : Q.newSeed(); mark(0);
        if (asked && /[?&]vs=/.test(location.search)) try { history.replaceState(null, "", location.pathname); } catch (e) {}
        asked = null; said = ""; o.best.textContent = vs ? vs.streak : best; o.best.nextElementSibling.textContent = vs ? "to beat" : "best";
        return o.deal(seed);
      },
      // one more right: the word for it. A best of your own only shows when no friend's number stands there
      right: function (n, best) { mark(n); if (!vs) o.best.textContent = best; return !vs || n < vs.streak ? "Correct!" : n === vs.streak ? "Level with them!" : n === vs.streak + 1 ? "You beat them!" : "Correct!"; },
      // what the end card says and sends
      end: function (n, answer) {
        var F = vs, w = { shareLabel: F ? "Send yours back" : "Challenge a friend",
          shareText: "EBK " + o.title + ", " + o.name + ": " + (n ? n + " in a row" : "out on the first one") + ".\nSame players for you. Beat it:\nhttps://eliteballknowledge.web.app/" + o.sport + "/" + o.path + (n ? "/beat/" + (n > top ? "more" : n) : "") + "?vs=" + Q.runCode(seed, n, signs(seed, n + 1)) + "&utm_source=challenge" };
        if (!F) return Object.assign(w, { answer: answer });
        w.line = n > F.streak ? "You win, " + n + " to " + F.streak + "." : n < F.streak ? "They hold on, " + F.streak + " to " + n + "." : n ? "Dead level at " + n + "." : "Dead level. Both out on the first one.";
        w.note = answer + (n > F.streak ? " They went out on " + rounds(F.seed, F.streak + 1).pop().who.replace(/\.$/, "") + "." : n === F.streak ? " The same one stopped you both." : "");
        return w;
      },
    };
  }
  // the button that had the focus is gone: the heading of what came up takes it
  function focus(h) { if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13l6 6L21 5"/></svg>', CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  window.EBKG = { stage: stage, short: short, esc: esc, dress: dress, moves: moves, photo: photo, face: face, tallies: tallies, result: result, fail: fail, start: start, runs: runs, focus: focus, TICK: TICK, CROSS: CROSS, INK: INK, CREAM: CREAM, GREEN: GREEN, RED: RED, NAVY: NAVY };
})();
