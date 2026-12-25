/* ============================================================
   EBK · the question lies on the ground (/rate/ and /slate/). Loaded after depth.js, before the page's own script.
   It wraps two things of EBKDepth and changes neither its rules nor its markup:
     ground().set / .preload   a question's ground (o.under) gets the "ask" camera below
     ask(o)                    once the question stands, its words are painted on the ground exactly where they stand in the
                               page. The words stay in the page (colour off): a screen reader, a test and a browser without
                               WebGL get the same words in the same place. The ball waits just above the answers.
   Needs ebk-floor.js or ebk-surfaces.js (EBKFloor), looks.js, depth.js. CSS: /css/depth.css, ".dp-ask".
   ============================================================ */
(function () {
  "use strict";
  var D = window.EBKDepth, INK = "#0c1613", CREAM = "#f3ead6", NAVY = "#0c2238"; if (!D || !window.EBKFloor) return;
  // [wide, tall], a pose is [[eye], [at], field of view]: low enough to see the goal, high enough that three lines read
  var CAMS = {
    nba: [[[0, 5.6, 1.6], [0, 1.0, -11.2], 0.86], [[0, 7, -1.3], [0, -0.6, -11], 0.95]],
    nhl: [[[0, 5.6, 1.2], [0, 0.0, -11], 0.86], [[0, 7, -1.8], [0, -2.0, -11], 0.95]],
    nfl: [[[0, 5.6, 3.6], [0, 1.5, -11], 0.86], [[0, 7, 2.6], [0, 0, -11], 0.95]],
    cfb: [[[0, 5.6, 3.6], [0, 1.5, -11], 0.86], [[0, 7, 2.6], [0, 0, -11], 0.95]],
    mlb: [[[0, 5.6, 1.4], [0, 0.1, -11], 0.86], [[0, 7, -0.6], [0, -1.7, -11], 0.95]],
    soccer: [[[0, 5.6, 1.8], [0, 1.0, -11], 0.86], [[0, 7, -0.2], [0, 0.1, -11], 0.95]],
  };
  var ground = D.ground, ask = D.ask, on = null, last = null, make = EBKFloor.create;
  // the ground's program comes with the first ground; when it does, every surface's list of cameras gets this one
  // the last thing at the far end that a word may not run into: the net, the crease, the goal line
  var FAR = { nba: [0, 2.0, -12.5], nhl: [0, 0, -12.3], nfl: [0, 0, -20], cfb: [0, 0, -20], mlb: [0, 0, -13.5], soccer: [0, 0, -18.4] };
  function more(fn) { return fn && function (cv, cb, def) { if (def && def.cams && CAMS[def.id]) { def.cams.ask = CAMS[def.id].slice(); cv._ask = def.cams.ask; }
    if (def && def.id === "nba" && def.idle) { var idle = def.idle; def.idle = function (b, t, dt, m) { if (last) b.p[1] = m.r; else idle(b, t, dt, m); }; }      // nobody dribbles over a question: the ball lies still
    return fn.call(EBKFloor, cv, cb, def); }; }
  make = more(make); Object.defineProperty(EBKFloor, "create", { configurable: true, get: function () { return make; }, set: function (fn) { make = more(fn); } });

  D.ground = function (box) {
    var G = ground(box), set = G.set, pre = G.preload;
    function own(o) { return o && o.under ? Object.assign({}, o, { camera: "ask", shift: [0, 0], under: 0 }) : o; }
    G.set = function (s, o) { if (last) { last.text([], {}); last = null; } return set(s, own(o)); };
    G.preload = function (s, o) { return pre(s, own(o)); };
    return G;
  };

  /* ---------- the words, line by line, as the page has set them ---------- */
  var mc = document.createElement("canvas").getContext("2d");
  function lines(el, out) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, r = document.createRange();
    while ((n = w.nextNode())) {
      var cs = getComputedStyle(n.parentElement), fs = parseFloat(cs.fontSize), font = cs.fontWeight + " 200px " + cs.fontFamily, re = /[^\s-]*-|[^\s-]+/g, m, cur = null, end = -1;   // a line may break after a hyphen
      mc.font = font; var a = mc.measureText("H"), up = a.fontBoundingBoxAscent / 200 * fs, all = (a.fontBoundingBoxAscent + a.fontBoundingBoxDescent) / 200 * fs, cap = a.actualBoundingBoxAscent / 200 * fs;
      while ((m = re.exec(n.data))) {
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        var bx = r.getBoundingClientRect(), base = bx.top + (bx.height - all) / 2 + up;
        if (cur && Math.abs(cur.base - base) < 3) { cur.t += (m.index > end ? " " : "") + m[0]; cur.x1 = bx.right; }
        else { cur = { t: m[0], x0: bx.left, x1: bx.right, base: base, cap: cap, font: font, fs: fs, num: /^[\d.,]+$/.test(m[0]) && fs > 30 }; out.push(cur); }
        end = m.index + m[0].length;
      }
    }
    return out;
  }

  function paint() {
    if (!on) return; var f = on.f, band = on.band, F = f.F, S = f._S && f._S(), box = f.host; if (!F || !S || !band.isConnected) return;
    var b = box.getBoundingClientRect(), tall = b.width / Math.max(1, b.height) < 0.85, p = CAMS[f.surface][tall ? 1 : 0], list = box.querySelector("canvas") && box.querySelector("canvas")._ask, ice = f.surface === "nhl", off = b.left - on.stage.getBoundingClientRect().left;   // a ground still waiting off screen
    var asp = b.width / Math.max(1, b.height), want = tall ? 0.462 : 1.6, fv = asp < want ? 2 * Math.atan(Math.tan(p[2] / 2) * Math.min(1.35, want / asp)) : p[2];
    var keep = [S.eye, S.at, S.fov, S.shift, S.roll], L = [], R = [1e9, 1e9, -1e9, -1e9], els = band.querySelectorAll("h2, .dp-line"), picks = band.querySelector(".dp-picks");
    function grow(x, z) { R[0] = Math.min(R[0], x); R[1] = Math.min(R[1], z); R[2] = Math.max(R[2], x); R[3] = Math.max(R[3], z); }
    S.eye = p[0]; S.at = p[1]; S.fov = fv; S.shift = [0, 0]; S.roll = 0; F.camera();
    // a long question on a low screen: the camera looks further down until all of it lies in front of the goal
    var top = els[0].getBoundingClientRect().top - b.top + 4, way = FAR[f.surface], n = 0, at0 = p[1].slice();
    while (list && F.project(way).y > top && n++ < 24) { at0[1] -= 0.25; S.at = at0; F.camera(); }
    if (list && String(list[tall ? 1 : 0][1]) !== String(at0)) { list[tall ? 1 : 0] = [p[0], at0, p[2]]; f.camera("ask", 0); }
    function at(x, y) { return F.pick(x - b.left + off, y - b.top); }
    [].forEach.call(els, function (e) { lines(e, []).forEach(function (l) {
      var m = (l.x0 + l.x1) / 2, y0 = l.base - l.cap, a = at(m, l.base), d = at(m, y0), q0 = at(l.x0, l.base), q1 = at(l.x1, l.base); if (!a || !d || !q0 || !q1) return;
      l.X0 = q0[0]; l.X1 = q1[0]; l.Z1 = a[1]; l.Z0 = d[1]; l.lean = (d[0] - a[0]) * 0.55; L.push(l); var h = l.Z1 - l.Z0; grow(l.X0 - h * 0.6 + Math.min(0, l.lean * 1.3), l.Z0 - h * 0.7); grow(l.X1 + h * 0.6 + Math.max(0, l.lean * 1.3), l.Z1 + h * 0.7);
    }); });
    var pr = picks.getBoundingClientRect(), g = parseFloat(getComputedStyle(picks).getPropertyValue("--ball")) || 0, home = g ? at(pr.left + pr.width / 2, pr.top - g) : null, need = 0;
    // the waiting ball never touches the words, whatever the sport and the screen: if it would, the words move up
    if (home) { var rr = S.ballR, up = F.project([0, 2 * rr + 0.06, home[1]]).y, low = Math.max.apply(null, [].map.call(els, function (e) { return e.getBoundingClientRect().bottom; })) - b.top; need = Math.ceil(low + 8 - up); }
    S.eye = keep[0]; S.at = keep[1]; S.fov = keep[2]; S.shift = keep[3]; S.roll = keep[4]; F.camera();
    if (need > 0 && (on.moved = (on.moved || 0) + 1) < 4) { picks.style.marginTop = parseFloat(getComputedStyle(picks).marginTop) + need + "px"; return paint(); }
    if (home && !band.querySelector(".is-right")) { f.ball.home(0, home[1]); f.ball.show(); } else if (!g) f.ball.hide();
    // marks fade under the words; words that land on home plate take the whole plate and its boxes away, so no corner of them sticks out
    if (S.extra && "uHush" in S.extra) S.extra.uHush = f.surface === "mlb" && L.some(function (l) { return l.Z1 > -8.15 && l.Z0 < -6.6 && l.X0 < 1 && l.X1 > -1; }) ? 2 : 1; S.noBat = true;
    if (!L.length) return; var hush = S.extra && "uHush" in S.extra, bx = 0.9, bz = 0.75, rect = [R[0] - bx * 2, R[1] - bz * 2, R[2] - R[0] + bx * 4, R[3] - R[1] + bz * 4];
    f.text(function (c, X, Z, q) {
      // the ground goes quieter under the words, with no edge to it
      // (a soft box round all of the words, drawn as the shadow of a box that lies off the canvas); on turf and dirt it also fades the marks
      c.save(); c.shadowColor = "rgba(" + (ice ? "236,244,248,.6" : hush ? "6,14,9,.5" : "6,14,9,.56") + ")"; c.shadowBlur = bz * q * 1.5; c.shadowOffsetX = 9000; c.fillStyle = "#000"; c.fillRect(X(R[0]) - 9000, Z(R[1]), (R[2] - R[0]) * q, (R[3] - R[1]) * q); c.restore();
      L.forEach(function (l) {
        c.save(); c.font = l.font; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; var tw = c.measureText(l.t).width, h = c.measureText("H").actualBoundingBoxAscent, x0 = X(l.X0), k = (X(l.X1) - x0) / tw, y1 = Z(l.Z1);
        c.translate(x0, y1); c.scale(k, (y1 - Z(l.Z0)) / h); if (l.lean) c.transform(1, 0, -(X(l.X0 + l.lean) - x0) / k / h, 1, 0, 0);
        if (!ice) { c.strokeStyle = INK; c.lineWidth = l.fs > 40 ? 26 : 36; c.strokeText(l.t, 0, 0); } else if (l.num) { c.strokeStyle = "#fff"; c.lineWidth = 24; c.strokeText(l.t, 0, 0); }
        c.fillStyle = ice ? NAVY : CREAM; c.fillText(l.t, 0, 0); c.restore();
      });
    }, { rect: rect });
  }

  // a name stays whole: its size goes down until the longest word fits the lane (never below 13px); words wrap, letters never do
  function fitNames(band) {
    [].forEach.call(band.querySelectorAll(".pick .lb b"), function (b) {
      b.style.fontSize = ""; var lb = b.parentNode, room = lb.parentNode.clientWidth; if (!room) return; var cs = getComputedStyle(b), fs = parseFloat(cs.fontSize), wide = innerWidth > 820, two = band.classList.contains("dp-two");
      var max = room * (wide ? (two ? 0.8 : 0.72) : two ? 0.8 : 0.48); mc.font = cs.fontWeight + " 200px " + cs.fontFamily;
      var w = Math.max.apply(null, b.textContent.split(/\s+/).map(function (t) { return mc.measureText(t).width / 200 * fs; })); if (w > max) b.style.fontSize = Math.max(13, Math.floor(fs * max / w * 10) / 10) + "px";
    });
  }

  D.ask = function (o) {
    var r = ask(o), band = o.band, f = o.floor(), me = { f: f, band: band, stage: band.parentNode }; on = me; last = f;
    band.classList.add("dp-ask"); if (o.call) { var h = band.querySelector("h2"); h.innerHTML = h.innerHTML.replace(/\d{4}-\d\d/g, '<span class="nb">$&</span>'); }     // a season never breaks over two lines
    function live() { if (on === me) band.classList.toggle("dp-live", !!f.live && f.host.classList.contains("floor-live")); }
    fitNames(band); if (window.EBKLooks && EBKLooks.ready) EBKLooks.ready.then(function () { if (on === me) fitNames(band); });
    if (!f.host) return r;                                    // no ground at all: the words stay in the page
    f.on("ready", function () {
      if (on !== me || !f.live) return; if (/nfl|cfb/.test(f.surface)) f.F.paint("hero", function () {}, 64, 32);      // no yard numbers under the words
      paint(); if (window.EBKLooks && EBKLooks.ready) EBKLooks.ready.then(function () { if (on === me) paint(); }); live();
    });
    if (me.ob) me.ob.disconnect(); if ("MutationObserver" in window) { me.ob = new MutationObserver(function () { if (on !== me) return me.ob.disconnect(); live(); }); me.ob.observe(f.host, { attributes: true, attributeFilter: ["class"] }); }
    return r;
  };
  D.asked = function () { return on; };                      // the question on screen { f, band }: for the tests
  var t = 0; addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (on && on.band.isConnected) { fitNames(on.band); var p = on.band.querySelector(".dp-picks"); if (p) p.style.marginTop = ""; on.moved = 0; } paint(); }, 140); });
})();
