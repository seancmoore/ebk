/* ============================================================
   EBK · the sport hubs. One engine, six places (the places: /js/hub-places.js).
   The first screen is the league's own ground, seen from above. The games are painted on it and the
   links lie exactly over the paint. Point at one and the ball goes there; pick one and it is played.
     .hg            the ground: .hg-floor (still, then live), .hg-paint, .hg-fx, h1, nav > a[data-g]
   The paint is one function, used three times: into the turf by WebGL, and laid on the still by CSS
   (.hg-paint, matrix3d) while WebGL starts or where there is none. So nothing moves when it goes live.
   Reads bests and today's grid, never writes them. Words, links and focus work with no canvas at all.
   ============================================================ */
(function () {
  "use strict";
  var root = document.documentElement, body = document.body, SPORT = body.dataset.sport, PL = (window.EBKHubPlaces || {})[SPORT], hg = document.querySelector(".hg");
  if (!hg || !PL) return;
  var MOVE = !!(window.EBKMotion && EBKMotion.on), INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97";
  var LK = window.EBKLooks && EBKLooks.floor ? EBKLooks : null, box = hg.querySelector(".hg-floor"), pc = hg.querySelector(".hg-paint"), fx = hg.querySelector(".hg-fx"), fc = fx.getContext("2d");
  var pt2 = null, links = {}, tall = false, W = 1, H = 1, V = null, vp = null, floor = null, live = false, now = "", leaving = false, D = null, dpr = Math.min(2, window.devicePixelRatio || 1);
  [].forEach.call(hg.querySelectorAll("a[data-g]"), function (a) { links[a.dataset.g] = a; });
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function snd(n) { try { if (window.EBKS && EBKS.play) EBKS.play(n); } catch (e) {} }

  /* ---------- the camera, the same sums as ebk-floor.js, so links are right before WebGL is ---------- */
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function fovOf(p) { var asp = W / H, want = tall ? 0.462 : 1.6; return asp < want ? 2 * Math.atan(Math.tan(p[2] / 2) * Math.min(1.35, want / asp)) : p[2]; }
  function setCam() {
    var p = PL.cam[tall ? 1 : 0], e = p[0], z = norm([e[0] - p[1][0], e[1] - p[1][1], e[2] - p[1][2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x), t = 1 / Math.tan(fovOf(p) / 2), asp = W / H;
    vp = function (a) { var X = dot(x, a) - dot(x, e), Y = dot(y, a) - dot(y, e), q = -(dot(z, a) - dot(z, e)); return { x: (X * t / asp / q * 0.5 + 0.5) * W, y: (0.5 - Y * t / q * 0.5) * H, w: q }; };
    V = { x: x, y: y, z: z, e: e, t: t, asp: asp };
  }
  function pt(x, z, y) { return PL.wall && y == null ? vp([x, -z, PL.wall]) : vp([x, y || 0, z]); }
  function gp(x, z, y) { return vp([x, y || 0, z]); }
  // lay a w x h element on the ground between (x0,z0) and (x1,z1)
  function onGround(el, w, h, R, p) {
    p = p || pt; var a = p(R[0], R[1]), b = p(R[0] + R[2], R[1]), c = p(R[0], R[1] + R[3]), d = p(R[0] + R[2], R[1] + R[3]);
    // square to quad
    var dx1 = b.x - d.x, dx2 = c.x - d.x, dx3 = a.x - b.x + d.x - c.x, dy1 = b.y - d.y, dy2 = c.y - d.y, dy3 = a.y - b.y + d.y - c.y, den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
    el.style.transform = "matrix3d(" + [(b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w, (c.x - a.x + k * c.x) / h, (c.y - a.y + k * c.y) / h, 0, k / h, 0, 0, 1, 0, a.x, a.y, 0, 1].map(function (n) { return +n.toFixed(9); }).join(",") + ")";
  }

  /* ---------- paint ---------- */
  var mc = document.createElement("canvas").getContext("2d");
  function face(num) { var L = LK && LK.floor; return num ? [(L && L.numW) || 400, (L && L.num) || "Arial"] : [900, (L && L.name) || "Arial"]; }
  // text flat on the ground: centre (or left/right) x, base line z, cap height in metres
  function Pen(c, X, Z, q) {
    var pen = {
      c: c, X: X, Z: Z, q: q, tall: tall,
      word: function (t, x, z, cap, o) {
        o = o || {}; var f = face(o.num); c.save(); c.font = f[0] + " 100px " + f[1]; if ("letterSpacing" in c) c.letterSpacing = "0px"; var m = c.measureText(o.num ? "0" : "H"), k = cap * q / m.actualBoundingBoxAscent, w = c.measureText(t).width, sx = k * (o.wide || 1);
        if (o.fit) sx = o.fit * q / w; else if (o.max && Math.max(w, o.mate ? c.measureText(o.mate).width : 0) * sx > o.max * q) { sx = o.max * q / Math.max(w, o.mate ? c.measureText(o.mate).width : 0); k = Math.min(k, sx / 0.86); }   // letters keep their width: a long name is set a little smaller, never squeezed
        var ww = w * sx / q; if (o.keep) o.keep.ext = o.align === "left" ? [x, x + ww] : o.align === "right" ? [x - ww, x] : [x - ww / 2, x + ww / 2]; var x0 = o.align === "left" ? x : o.align === "right" ? x - ww : x - ww / 2; c.translate(X(x0), Z(z)); c.scale(sx, k); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
        (o.coat || [[24, INK]]).forEach(function (l) { c.strokeStyle = l[1]; c.lineWidth = l[0]; c.strokeText(t, 0, 0); }); c.fillStyle = o.color || CREAM; c.fillText(t, 0, 0); c.restore(); return [x0, x0 + ww];
      },
      // a hand-laid line: chalk has a ragged edge and thin places
      line: function (pts, w, col, o) {
        o = o || {}; c.save(); c.strokeStyle = c.fillStyle = col || CREAM; c.lineCap = o.cap || "butt"; c.lineJoin = "round"; c.lineWidth = w * q; if (o.dash) c.setLineDash(o.dash.map(function (d) { return d * q; })); if (o.a) c.globalAlpha = o.a;
        c.beginPath(); var P = smooth(pts); P.forEach(function (p, i) { c[i ? "lineTo" : "moveTo"](X(p[0]), Z(p[1])); }); c.stroke();
        if (o.arrow) { var n = P.length, e = P[n - 1], b = P[Math.max(0, n - 4)], a = Math.atan2(e[1] - b[1], e[0] - b[0]), s = o.arrow; c.setLineDash([]); c.beginPath(); c.moveTo(X(e[0] + Math.cos(a) * s * 0.7), Z(e[1] + Math.sin(a) * s * 0.7)); c.lineTo(X(e[0] + Math.cos(a + 2.45) * s), Z(e[1] + Math.sin(a + 2.45) * s)); c.lineTo(X(e[0] + Math.cos(a - 2.45) * s), Z(e[1] + Math.sin(a - 2.45) * s)); c.closePath(); c.fill(); }
        c.restore();
      },
      ring: function (x, z, r, w, col) { c.save(); c.strokeStyle = col || CREAM; c.lineWidth = w * q; c.beginPath(); c.arc(X(x), Z(z), r * q, 0, 6.2832); c.stroke(); c.restore(); },
      cross: function (x, z, r, w, col) { c.save(); c.strokeStyle = col || CREAM; c.lineWidth = w * q; c.beginPath(); c.moveTo(X(x - r), Z(z - r)); c.lineTo(X(x + r), Z(z + r)); c.moveTo(X(x + r), Z(z - r)); c.lineTo(X(x - r), Z(z + r)); c.stroke(); c.restore(); },
      worn: function (R, n, a) { c.save(); c.globalCompositeOperation = "destination-out"; for (var i = 0; i < n; i++) { var s = rnd(i * 3.1), t = rnd(i * 7.7 + 2), u = rnd(i * 1.9 + 5); c.globalAlpha = a * u; c.fillRect(X(R[0] + R[2] * s), Z(R[1] + R[3] * t), q * (0.03 + 0.10 * u), q * (0.02 + 0.05 * s)); } c.restore(); }
    };
    return pen;
  }
  function rnd(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  // round the corners of a path a little and sample it
  function smooth(p) {
    if (p.length < 3) { var o = [], i; for (i = 0; i <= 12; i++) o.push([p[0][0] + (p[1][0] - p[0][0]) * i / 12, p[0][1] + (p[1][1] - p[0][1]) * i / 12]); return o; }
    var out = [p[0]], r = 0.32; for (var k = 1; k < p.length - 1; k++) { var a = p[k - 1], b = p[k], c = p[k + 1]; for (var t = 0; t <= 1.001; t += 0.125) { var u = 1 - t, A = [b[0] + (a[0] - b[0]) * r, b[1] + (a[1] - b[1]) * r], C = [b[0] + (c[0] - b[0]) * r, b[1] + (c[1] - b[1]) * r]; out.push([u * u * A[0] + 2 * u * t * b[0] + t * t * C[0], u * u * A[1] + 2 * u * t * b[1] + t * t * C[1]]); } } out.push(p[p.length - 1]); return out;
  }
  function draw(c, X, Z, q) { PL.paint(Pen(c, X, Z, q), D, best); }

  /* ---------- your bests: read only ---------- */
  var KEYS = { "higher-lower": "best", "stat-line": "statline", "career-path": "careerpath", "player-grid": "grid" };
  function best(g, words) {
    if (words) { var d = today(); if (g === "player-grid" && d && d.state === "done") return "Today " + (d.score || 0) + " of 9"; if (g === "player-grid" && d && d.state === "partial") return tall && words !== 2 ? "Half done" : "Today’s is half done"; var b = best(g); return b ? "Your best " + b : ""; }
    var k = KEYS[g], n = 0, nfl = SPORT === "nfl"; if (!k) return 0;
    try {
      if (g === "higher-lower") { var o = JSON.parse(localStorage.getItem(nfl ? "ebk_best" : "ebk_" + SPORT + "_best") || "{}"); for (var c in o) n = Math.max(n, +o[c] || 0); }
      else if (g === "player-grid") n = +localStorage.getItem(nfl ? "ebk_grid_best" : "ebk_grid_" + SPORT + "_best") || 0;
      else n = +localStorage.getItem(nfl ? "ebk_" + k + "_best_v2" : "ebk_" + k + "_" + SPORT + "_best") || 0;
    } catch (e) {} return n;
  }
  function today() { try { return window.EBKDaily && EBKDaily.today()[SPORT] || null; } catch (e) { return null; } }
  function bests() { for (var g in links) { var e = links[g].querySelector("[data-best]"), n = best(g, 2); if (e) e.textContent = n; } }

  function edge() {
    var p = document.querySelector("[data-today]"), d = today(), a = document.querySelector(".hw-edge .btn-main"); if (!p || !d || SPORT === "cfb" || d.state === "none") return; var b = p.querySelector("b"), s = p.querySelector("span"), l = a.querySelector(".lb") || a;
    if (d.state === "done") { b.textContent = "Today’s grid: " + (d.score || 0) + " of 9"; s.textContent = "The next one is up in " + EBKDaily.hoursToReset(); l.textContent = "See your grid"; } else { b.textContent = "Today’s grid is half done"; s.textContent = EBKDaily.hoursToReset() + " left to finish it"; l.textContent = "Finish today’s grid"; }
  }
  function hall() {
    var day = window.EBKDaily ? EBKDaily.etDate() : "", K = { slate: "ebk_slate_" + day, mystery: "ebk_mystery_" + day, dcut: "ebk_dcut_" + day, rate: "ebk_rate" };
    for (var k in K) try { var v = JSON.parse(localStorage.getItem(K[k]) || "null"), e = document.querySelector('[data-way="' + k + '"] span'); if (!v || !e) continue; if (k === "rate") { if (v.best != null) e.textContent = "Your best rating is " + v.best + "."; } else if (k === "dcut") e.textContent = v.done ? (v.win ? "Solved today." : "Played today. A new one tomorrow.") : "You have started today’s."; else e.textContent = "You have opened today’s."; } catch (x) {}
  }
  /* ---------- layout ---------- */
  function layout() {
    W = box.clientWidth || 1; H = box.clientHeight || 1; tall = W / H < 0.85; D = PL[tall ? "tall" : "wide"]; hg.dataset.view = tall ? "tall" : "wide"; setCam();
    var h1 = hg.querySelector("h1"); if (D.h1 && h1) put(h1, D.h1, PL.wall && gp);
    for (var g in links) if (D.at[g]) put(links[g], D.at[g].hit);
    var R = D.rect, q = Math.min(PL.wall ? 260 : 110, 1900 / Math.max(R[2], R[3])), w = Math.round(R[2] * q), h = Math.round(R[3] * q);
    if (!live || PL.wall) { pc.width = w; pc.height = h; var c = pc.getContext("2d"); c.clearRect(0, 0, w, h); draw(c, function (x) { return (x - R[0]) * q; }, function (z) { return (z - R[1]) * q; }, q); onGround(pc, w, h, R); }
    if (PL.turf && !live) { if (!pt2) { pt2 = document.createElement("canvas"); pt2.className = "hg-paint hg-turf"; hg.insertBefore(pt2, pc); } R = D.turf; q = Math.min(110, 1500 / Math.max(R[2], R[3])); pt2.width = w = Math.round(R[2] * q); pt2.height = h = Math.round(R[3] * q); PL.turf(Pen(pt2.getContext("2d"), function (x) { return (x - R[0]) * q; }, function (z) { return (z - R[1]) * q; }, q), D); onGround(pt2, w, h, R, gp); }
    fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr); marks();
    hg.classList.add("is-laid");
  }
  function put(el, r, p) {
    p = p || pt; var a = p(r[0], r[1]), b = p(r[2], r[1]), c = p(r[0], r[3]), d = p(r[2], r[3]), x0 = Math.min(a.x, c.x), x1 = Math.max(b.x, d.x); x0 = Math.max(x0, 6); x1 = Math.min(x1, W - 6);
    el.style.left = x0 + "px"; el.style.top = a.y + "px"; el.style.width = (x1 - x0) + "px"; el.style.height = (c.y - a.y) + "px";
  }
  function paintLive() { if (floor && D) floor.text(function (c, X, Z, q) { if (PL.wall) PL.turf(Pen(c, X, Z, q), D); else draw(c, X, Z, q); }, { rect: PL.wall ? D.turf : D.rect }); }

  /* ---------- the marks that answer you: a ribbon of paint run along the ground ---------- */
  var S = {}, raf = 0, last = 0, down = "", hint = "", hintN = 0;      // S[g] = how far its line is drawn, 0..1
  function ribbon(pts, w, k, col, a) {
    var P = smooth(pts), L = [0], i, n = P.length; for (i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); var end = L[n - 1] * k, l = [], r = [];
    for (i = 0; i < n; i++) {
      var p = P[i], stop = false; if (L[i] > end) { var j = Math.max(1, i), t = (end - L[j - 1]) / (L[j] - L[j - 1] || 1); p = [P[j - 1][0] + (P[j][0] - P[j - 1][0]) * t, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * t]; stop = true; }
      var A = P[Math.max(0, i - 1)], B = P[Math.min(n - 1, i + 1)], d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / d * w / 2, nz = (B[0] - A[0]) / d * w / 2, u = pt(p[0] + nx, p[1] + nz), v = pt(p[0] - nx, p[1] - nz); l.push(u); r.push(v); if (stop) break;
    }
    fc.globalAlpha = a == null ? 1 : a; fc.fillStyle = col; fc.beginPath(); l.forEach(function (p, i) { fc[i ? "lineTo" : "moveTo"](p.x, p.y); }); r.reverse().forEach(function (p) { fc.lineTo(p.x, p.y); }); fc.closePath(); fc.fill(); fc.globalAlpha = 1;
  }
  function poly(pts, col, a) { fc.globalAlpha = a; fc.fillStyle = col; fc.beginPath(); pts.forEach(function (p, i) { var u = pt(p[0], p[1]); fc[i ? "lineTo" : "moveTo"](u.x, u.y); }); fc.closePath(); fc.fill(); fc.globalAlpha = 1; }
  var kit = { get c() { return fc; }, pt: pt, gp: gp, pc: pc, best: best, wake: function () { wake(); }, get dpr() { return dpr; }, get leaving() { return leaving; }, ribbon: ribbon, poly: poly, get tall() { return tall; }, get now() { return now; }, get W() { return W; }, get H() { return H; }, rnd: rnd, INK: INK, CREAM: CREAM, GREEN: GREEN, get live() { return live; }, get floor() { return floor; } };
  function marks(t) { fc.setTransform(dpr, 0, 0, dpr, 0, 0); fc.clearRect(0, 0, W, H); if (PL.under) PL.under(kit, D, S, t || 0, now || hint); if (down && D.at[down] && !PL.press) { var h = D.at[down].hit; poly([[h[0], h[1]], [h[2], h[1]], [h[2], h[3]], [h[0], h[3]]], SPORT === "nhl" ? "#0b7f52" : GREEN, 0.2); } for (var g in S) if (S[g] > 0.001 && D.at[g]) PL.mark(kit, D.at[g], S[g], g); if (PL.over) PL.over(kit, D, S, t || 0, now || hint); }
  function run(t) {
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016), busy = false; last = t;
    for (var g in links) { var to = g === now || g === hint ? 1 : 0, v = S[g] || 0; if (v !== to) { v += (to > v ? dt / 0.30 : -dt / 0.16); v = clamp(v, 0, 1); S[g] = v; if (v !== to) busy = true; } }
    if (PL.alive) busy = PL.alive(kit, D, dt, now || hint, t / 1000) || busy; marks(t / 1000); raf = busy ? requestAnimationFrame(run) : 0;
  }
  function wake() { if (!MOVE) { for (var g in links) S[g] = g === now ? 1 : 0; if (PL.alive) PL.alive(kit, D, 99, now, 0); marks(0); return; } if (!raf) { last = performance.now(); raf = requestAnimationFrame(run); } }

  function point(g, quiet) {
    if (leaving || g === now) return; now = g; if (g && !quiet) snd("click"); wake();
    if (live && PL.point && MOVE) PL.point(floor, g ? D.at[g] : null, D, g);
  }
  Object.keys(links).forEach(function (g) {
    var a = links[g];
    a.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") point(g); }); a.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") point(document.activeElement && document.activeElement.dataset.g && document.activeElement.matches(":focus-visible") ? document.activeElement.dataset.g : ""); });
    a.addEventListener("focus", function () { if (a.matches(":focus-visible")) point(g); }); a.addEventListener("blur", function () { point(""); });
    a.addEventListener("pointerdown", function () { down = g; hint = ""; wake(); if (!now) point(g, true); warm(a.href); });
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || !MOVE) return;
      e.preventDefault(); if (leaving) return; point(g, true); leaving = true; warm(a.href); hg.classList.add("is-going"); var d = D.at[g], gone = false;
      function go() { if (gone) return; gone = true; location.href = a.href; }
      var ms = 640; if (PL.go) ms = PL.go(kit, d, D, g, snd, floor) || ms; else if (live && PL.act) { try { ms = PL.act(floor, d, D, g, snd) || ms; } catch (er) {} }
      if (live) setTimeout(function () { floor.camera("go-" + g, 460); }, ms - 420); else { var o = pt(d.end[0], d.end[1]); hg.style.setProperty("--ox", o.x + "px"); hg.style.setProperty("--oy", o.y + "px"); }
      setTimeout(function () { hg.classList.add("is-gone"); }, ms - 200); setTimeout(go, ms);
    });
  });
  ["pointerup", "pointercancel", "pagehide"].forEach(function (n) { window.addEventListener(n, function () { if (down) { down = ""; wake(); } }); });
  // nobody is pointing at anything (a phone, mostly): the lines run by themselves, one after the other, so it is plain that they are plays
  if (MOVE) setInterval(function () { if (hint) { hint = ""; wake(); return; } if (now || leaving || document.hidden || window.pageYOffset > H * 0.6) return; var k = Object.keys(links); hint = k[hintN++ % k.length]; wake(); }, 1500);
  var warmed = {}; function warm(h) { if (warmed[h]) return; warmed[h] = 1; var l = document.createElement("link"); l.rel = "prefetch"; l.href = h; document.head.appendChild(l); }
  window.addEventListener("pageshow", function (e) { if (!e.persisted && !leaving) return; leaving = false; now = ""; S = {}; if (PL.back) PL.back(kit, D); hg.classList.remove("is-going", "is-gone"); bests(); edge(); hall(); layout(); if (live) { floor.camera("hub", 0); paintLive(); } });

  /* ---------- the live ground: shown only when its first picture is really on the screen (see games-v2.js) ---------- */
  function mount() {
    if (!window.EBKFloor || !EBKFloor.mount || !EBKFloor.create) return;
    var make = EBKFloor.create; EBKFloor.create = function (cv, cb, def) {
      def.cams.hub = PL.cam; var at = [PL.wide.at, PL.tall.at];
      for (var g in links) def.cams["go-" + g] = at.map(function (A, i) { if (PL.near) return PL.near(A[g], i); var e = A[g].end, u = PL.push || [4.6, 4.8]; return [[e[0] * 0.92, u[0], e[1] + u[1]], [e[0], PL.pushY || 0, e[1]], 0.8]; });
      if (D.ball) def.spot = D.ball.slice(); if (PL.def) PL.def(def, D); EBKFloor.create = make; return make.call(EBKFloor, cv, cb, def);
    };
    try { floor = EBKFloor.mount(box, { surface: SPORT, camera: "hub", ball: PL.ball !== false, tee: false }); } catch (e) { floor = null; return; }
    floor.on("ready", function () {
      var F = floor.F; if (!floor.live || !F) { floor = null; return; }
      var St = floor._S(), dr = F.draw, rs = F.resize; F.draw = function () { if (!leaving) St.eye = PL.cam[tall ? 1 : 0][0].slice(); if (PL.frame) PL.frame(St, floor); dr(); }; F.resize = function () { rs(); F.draw(); };
      box.querySelector(".floor-cv").addEventListener("webglcontextlost", function () { live = false; hg.classList.remove("is-live"); floor = null; layout(); });
      paintLive(); if (!MOVE) F.draw();
      var gl = F.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), n = 0, px = new Uint8Array(4); gl.flush();
      (function look() {
        if (gl.isContextLost()) return; var r = s ? gl.clientWaitSync(s, 0, 0) : gl.ALREADY_SIGNALED; if (r === gl.TIMEOUT_EXPIRED) { setTimeout(look, 30); return; } if (s) { gl.deleteSync(s); s = null; }
        F.draw(); var sum = 0; [[0.5, 0.2], [0.8, 0.4], [0.3, 0.5], [0.65, 0.7]].forEach(function (a) { gl.readPixels(gl.drawingBufferWidth * a[0] | 0, gl.drawingBufferHeight * a[1] | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sum += px[0] + px[1] + px[2]; });
        if (sum < 12) { if (++n < 20) setTimeout(look, 150); return; } live = true; hg.classList.add("is-live"); if (PL.ready) PL.ready(floor, D);
      })();
    });
  }
  if (PL.boot) PL.boot(kit);
  bests(); edge(); hall(); layout(); if (PL.alive) wake(); (LK ? LK.ready : Promise.resolve()).then(function () { layout(); paintLive(); });
  var rt = 0, was = W + "x" + H; if ("ResizeObserver" in window) new ResizeObserver(function () { var k = box.clientWidth + "x" + box.clientHeight; if (k === was) return; was = k; var t0 = tall; layout(); clearTimeout(rt); rt = setTimeout(function () { if (floor && t0 !== tall && D.ball) { floor.ball.home(D.ball[0], D.ball[1]); } paintLive(); }, 80); }).observe(box);
  window.addEventListener("load", mount);
  document.addEventListener("pointerdown", function () { if (window.EBKS && EBKS.jingle) try { EBKS.jingle(SPORT); } catch (e) {} }, { once: true });
  window.EBKHub = { get floor() { return floor; }, get live() { return live; }, point: point, pt: pt, layout: layout };
})();
