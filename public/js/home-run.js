/* ============================================================
   EBK · home: ONE POSSESSION. A ten second film, then a playable shot.
   Drives /js/ebk-floor.js in real time; nothing here is a video file.

   THE FILM (seconds, FT below) plays once on load and ends on the shot:
     0    a ball falls into a dark arena          .8   it lands, the first lights bang on
     2.7  PROVE IT., held                         3.5  the drive, low behind the ball
     5.1  the shot, seen from under the rim       6.1  it lands and the boards lift off the ice
     7.0  the puck writes the line, held          8.9  the boards slam down, the ball is on its mark
   Any scroll, tap or key ends it at once. A second visit in the session gets
   a two second version. Motion off: no film, composed stills.

   THE SCROLL, in viewport heights inside #run (v = 1 - s below):
     0 the shot    0 .. 1 back up the floor to PROVE IT.    1 .. 1.45 the ball rolls out of frame

   LETTERING goes through one function, letter(): it asks EBKLooks (looks.js) for
   drawn paths first and falls back to a font, so a look can be swapped in.
   Without WebGL2 the .no-floor layout in home-floor.css shows the same copy and
   the same playable question on printed floors.
   ============================================================ */
(function () {
  "use strict";
  // copy first, floor second: the renderer (shaders, wood, ice) starts after the first paint
  var went = 0; function once() { if (!went) { went = 1; main(); } }
  requestAnimationFrame(function () { setTimeout(once, 0); }); setTimeout(once, 600);

  function main() {
  var run = document.getElementById("run"), pin = run && run.querySelector(".pin"), cv = document.getElementById("floor");
  if (!run) return;
  var root = document.documentElement, MOVE = !!(window.EBKMotion && EBKMotion.on);
  var $ = function (s) { return run.querySelector(s); };
  var F = null, S = null, api = null;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ss(a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function snd(n) { if (window.EBKS) EBKS.play(n); }

  // a tap, key or wheel before the floor is even there still means: skip the film
  var early = 0; ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (n) { window.addEventListener(n, function (e) { if (n === "keydown" ? /^(Tab|Shift|Control|Alt|Meta)$/.test(e.key) : e.target && e.target.closest && e.target.closest("a,button,.menu")) return; early = 1; }, { passive: true, once: false, capture: true }); });
  // "Take the shot" pressed that early: no film, straight to the shot, as soon as the floor is there
  var asked = 0; function plain(e) { return !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey); }
  function ask(e) { if (plain(e)) { e.preventDefault(); early = asked = 1; } }
  var take = $("[data-take]"); if (take && cv && window.EBKFloor) take.addEventListener("click", ask);
  // a slow first compile: show the printed court meanwhile, and skip the blackout when the floor arrives
  var late = setTimeout(function () { pin.classList.add("floor-wait"); }, 700);
  if (window.EBKFloor && cv) EBKFloor.create(cv, begin); else begin(null);

  function begin(floor) {
  F = floor; clearTimeout(late); if (take) take.removeEventListener("click", ask); var waited = pin.classList.contains("floor-wait");

  /* ================= the game (runs with or without the floor) ================= */
  var STAT = [{ k: 3, label: "Points", min: 1550, f: "points" }, { k: 4, label: "Rebounds", min: 700, f: "rebounds" }, { k: 5, label: "Assists", min: 500, f: "assists" }];
  var pool = null, G = { a: null, b: null, st: STAT[0], streak: 0, best: 0, rounds: 0, state: "wait", shown: false };
  try { G.best = +localStorage.getItem("ebk_home_best") || 0; } catch (e) {}
  function num(n) { return Number(n).toLocaleString("en-US"); }
  function brief(n) { return n.length > 15 ? n.replace(/^(\S)\S*\s/, "$1. ") : n; }
  function season(y) { return (y - 1) + "-" + String(y).slice(2); }
  function load() {
    return fetch("/data/stat-lab/nba.json?v=20").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      pool = STAT.map(function () { return []; });
      d.players.forEach(function (p) { p[3].forEach(function (r) { if (r[0] >= 2008) STAT.forEach(function (s, i) { if (r[s.k] >= s.min) pool[i].push({ n: p[0], y: r[0], t: r[1], v: r[s.k] }); }); }); });
      next(true);
    });
  }
  function pick(list, not) {
    for (var i = 0; i < 60; i++) {
      var c = list[Math.random() * list.length | 0];
      if (!not) return c;
      var d = Math.abs(c.v - not.v) / not.v;
      if (c.n !== not.n && d > 0.04 && d < 0.75) return c;
    }
    return list.find(function (c) { return c.v !== not.v && c.n !== not.n; });
  }
  function next(fresh) {
    if (!pool) return;
    var i = G.rounds % 9 < 5 ? 0 : G.rounds % 9 < 7 ? 1 : 2;       // mostly points; the odd rebound or assist
    var same = !fresh && STAT[i] === G.st && G.b;
    G.st = STAT[i]; G.a = same ? G.b : pick(pool[i]); G.b = pick(pool[i], G.a); G.state = "ask"; G.shown = false; G.rounds++;
    text(); if (F) { L.lay = 0; clearMarks(); layPlay(); clockSpin(null); if (!MOVE) still(); }
  }
  function text() {
    var a = G.a, b = G.b;
    $("[data-a-n]").textContent = a.n; $("[data-a-m]").textContent = season(a.y) + " " + a.t; $("[data-a-v]").textContent = num(a.v);
    $("[data-b-n]").textContent = b.n; $("[data-b-m]").textContent = season(b.y) + " " + b.t; $("[data-b-v]").textContent = G.shown ? num(b.v) : "?";
    [].forEach.call(run.querySelectorAll("[data-stat]"), function (e) { e.textContent = G.st.f; });
    $("#shot-hi").setAttribute("aria-label", "Higher: " + b.n + " had more than " + num(a.v) + " " + G.st.f);
    $("#shot-lo").setAttribute("aria-label", "Lower: " + b.n + " had fewer than " + num(a.v) + " " + G.st.f);
    $("[data-streak]").textContent = G.streak;
  }
  var nextT = 0;
  // dir 1 = higher, -1 = lower. Everything below starts in this same call.
  function answer(dir) {
    if (G.state === "wait") return;
    if (G.state === "done") { clearTimeout(nextT); ball.mode = ball.mode === "carry" ? "carry" : "back"; next(); return; }   // a tap never waits for the celebration
    var right = dir > 0 ? G.b.v > G.a.v : G.b.v < G.a.v, was = G.streak, i = dir > 0 ? 1 : 0;
    G.state = "done"; G.shown = true; G.last = { dir: dir, right: right };
    G.streak = right ? was + 1 : 0;
    var best = !right && was > 1 && was > G.best;
    if (G.streak > G.best && right) { /* saved when the run ends */ }
    if (best || (!right && was > G.best)) { G.best = was; try { localStorage.setItem("ebk_home_best", was); } catch (e) {} }
    text();
    var word = right ? (G.streak >= 5 ? "On fire" : G.streak >= 3 ? "Heat check" : "Bucket") : "No good";
    var line = $("[data-say]"); line.textContent = "";
    line.textContent = word + ". " + G.b.n + " had " + num(G.b.v) + " " + G.st.f + "." + (right ? " Streak " + G.streak + "." : was ? " Streak over at " + was + "." : "");
    G.word = word;
    if (F) { shoot(dir, right); marks(i, right); clockSpin(G.b.v, right); if (!MOVE) still(); }
    else if (window.EBKFX) { var el = i ? $("#shot-hi") : $("#shot-lo"); right ? EBKFX.right(el, { text: word }) : EBKFX.wrong(el, { text: word }); }
    if (window.EBKFX) { EBKFX.streak(G.streak, { scene: !!F, silent: true }); if (best) setTimeout(function () { EBKFX.newBest(was); }, 620); }
    if (api && api.manual) return;
    nextT = setTimeout(function () { if (!F && window.EBKFX) { EBKFX.clear($("#shot-hi")); EBKFX.clear($("#shot-lo")); } next(); }, right ? 1650 : best ? 2900 : 2100);
  }
  $("#shot-hi").addEventListener("click", function () { answer(1); });
  $("#shot-lo").addEventListener("click", function () { answer(-1); });
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) || root.classList.contains("menu-open")) return;
    if (!pin.classList.contains("at-shot")) return;
    if (film || justSkipped(e)) return;
    var way = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];          // lower stands left, higher right
    if (way) { e.preventDefault(); if (!e.repeat) answer(way); }
  });

  /* ================= scroll ================= */
  var film = null, skipAt = 0;
  function justSkipped(e) { return e.timeStamp && e.timeStamp === skipAt; }
  var vh = 1, top = 0;
  function measure() { vh = pin.clientHeight || window.innerHeight; top = run.getBoundingClientRect().top + window.pageYOffset; }
  function raw() { return clamp((window.pageYOffset - top) / vh, 0, 1.45); }

  if (!F) { pin.classList.remove("floor-wait"); root.classList.add("no-floor"); load().catch(function () { run.classList.add("no-data"); }); return; }
  S = F.S; root.classList.add("has-floor");
  measure();
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); root.classList.add("no-floor"); root.classList.remove("has-floor"); });

  /* ================= paint ================= */
  var LK = window.EBKLooks && EBKLooks.look ? EBKLooks : null, css = getComputedStyle(document.body);
  function face(v, d) { return (css.getPropertyValue(v) || "").trim() || d; }
  var DISP = LK ? LK.floor.name : face("--font-display", "Impact,sans-serif"), JERSEY = LK ? LK.floor.num : face("--font-num", face("--font-jersey", DISP)), LED = LK ? LK.floor.led : DISP;
  var UP = LK ? LK.word : function (t) { return String(t).toUpperCase(); };
  // the big floor lettering. part: "wide" | "prove" | "it". Paths from the look if there are any, else the display face
  function letter(c, part, x0, y0, x1, y1) {
    if (LK) return LK.paint(c, part, x0, y0, x1, y1);
    var big = part === "wide"; fitTrack(c, { wide: "PROVE IT", prove: "PROVE", it: "IT" }[part], x0, y0, x1, y1, { track: 0.055, color: INK, lines: big ? [[62, INK], [40, CREAM], [17, INK]] : [[50, INK], [32, CREAM], [13, INK]] });
  }
  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97", RED = "#ff929b";   // the tape red, lifted so it holds 4.5:1 painted on the dark lane

  var tall = false;
  // one word stretched to an exact box, the way floor lettering is laid out with tape
  function fit(c, str, x0, y0, x1, y1, o) {
    o = o || {}; var size = 200; c.save(); c.font = (o.w || 900) + " " + size + "px " + (o.font || DISP); c.textAlign = "left"; c.textBaseline = "alphabetic"; if ("letterSpacing" in c) c.letterSpacing = o.font ? "0px" : "7px";
    var m = c.measureText(str), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent, H = y1 - y0, W = x1 - x0;
    if (o.caps) h = c.measureText(LK ? "0" : "H").actualBoundingBoxAscent;
    var sy = H / h, sx = W / w; if (!o.fill) sx = Math.min(sx, sy * (LK ? (o.font === JERSEY && LK.floor.numMax) || 0.58 : o.wide || 0.62));
    if (LK && !o.fill && sx < sy * 0.48) { sy = sx / 0.48; y1 -= (H - h * sy) / 2; }     // never squeezed: a long name is set smaller, not narrower (0.48 = natural width from this camera)
        // floor text reads from a low angle: tall, not wide
    var ww = w * sx, x = o.align === "right" ? x1 - ww : o.align === "center" ? (x0 + x1 - ww) / 2 : x0;
    c.translate(x, y1); c.scale(sx, sy); c.translate(m.actualBoundingBoxLeft, 0);
    if (o.lines) o.lines.forEach(function (l) { c.lineJoin = "miter"; c.miterLimit = 3; c.strokeStyle = l[1]; c.lineWidth = l[0] / Math.sqrt(sx * sy); c.strokeText(str, 0, 0); });
    c.fillStyle = o.color || INK; if (o.color !== "none") c.fillText(str, 0, 0);
    c.restore(); return [x, x + ww];
  }
  // the same, letter by letter, with air between the outlines (o.track, in ems)
  function fitTrack(c, str, x0, y0, x1, y1, o) {
    c.save(); c.font = "900 200px " + DISP; c.textAlign = "left"; c.textBaseline = "alphabetic";
    var tr = o.track * 200, xs = [], x = 0, i, m = c.measureText("H"), ch = str.split("");
    ch.forEach(function (l) { xs.push(x); x += c.measureText(l).width + (l === " " ? -tr * 0.6 : tr); });
    var sx = (x1 - x0) / (x - tr), sy = (y1 - y0) / m.actualBoundingBoxAscent; c.translate(x0, y1); c.scale(sx, sy);
    o.lines.forEach(function (l) { c.lineJoin = "miter"; c.miterLimit = 3; c.strokeStyle = l[1]; c.lineWidth = l[0] / Math.sqrt(sx * sy); ch.forEach(function (t, i) { c.strokeText(t, xs[i], 0); }); });
    c.fillStyle = o.color; ch.forEach(function (t, i) { c.fillText(t, xs[i], 0); }); c.restore();
  }
  var DOT = [0, 0];
  function layHero() {
    tall = pin.clientWidth / pin.clientHeight < 0.85;
    if (!tall) {
      S.heroR = [-4.35, -3.75, 8.7, 6.0]; var ppm = 235; DOT = [3.62, 1.72];
      F.paint("hero", function (c) {
        var X = function (x) { return (x + 4.35) * ppm; }, Z = function (z) { return (z + 3.75) * ppm; };
        letter(c, "wide", X(-4.05), Z(-3.35), X(3.02), Z(2.02));
        dot(c, X(DOT[0]), Z(DOT[1]), 0.40 * ppm);
      }, 2044, 1410);
      S.apron = 2.62;
    } else {
      S.heroR = [-2.05, -6.2, 4.1, 8.2]; var pp = 240; DOT = [1.16, 0.98];
      F.paint("hero", function (c) {
        var X = function (x) { return (x + 2.05) * pp; }, Z = function (z) { return (z + 6.2) * pp; };
        letter(c, "prove", X(-1.66), Z(-5.75), X(1.66), Z(-2.3));
        letter(c, "it", X(-1.52), Z(-1.8), X(0.52), Z(1.32));
        dot(c, X(DOT[0]), Z(DOT[1]), 0.36 * pp);
      }, 984, 1968);
      S.apron = 1.75;
    }
  }
  function dot(c, x, y, r) { if (LK) return LK.stop(c, x, y, r); [[r, INK], [r * 0.90, CREAM], [r * 0.80, INK], [r * 0.72, GREEN]].forEach(function (d) { c.fillStyle = d[1]; c.beginPath(); c.arc(x, y, d[0], 0, 7); c.fill(); }); }

  var ZA = null, OFF = [[99, 99, 1, 1], [99, 99, 1, 1]];      // the two answer zones; with a look only its buttons stand there
  function layPlay() {
    if (!G.a) return;
    var a = G.a, b = G.b, done = G.shown, R, ppm;
    if (!tall) {
      R = S.playR = [-6.4, -13.1, 12.8, 6.2]; ppm = 160;
      ZA = [[-3.42, -7.62, 1.55, 0.50], [3.42, -7.62, 1.55, 0.50]]; S.zone = LK ? OFF : ZA;
      F.paint("play", function (c) {
        var X = function (x) { return (x + 6.4) * ppm; }, Z = function (z) { return (z + 13.1) * ppm; };
        side(c, X, Z, -5.62, -2.2, "right", a, String(a.v), INK);
        side(c, X, Z, 2.2, 5.62, "left", b, done ? String(b.v) : "?", INK);
        // the lane: what is being asked
        fit(c, UP(G.st.label), X(-1.5), Z(-12.2), X(1.5), Z(-11.25), { color: CREAM, align: "center", wide: 0.75 });
        streakPaint(c, X, Z, 0, -11.0, -9.6);
        zones(c, X, Z);
      }, 2048, 992);
    } else {
      R = S.playR = [-2.3, -13.9, 4.6, 7.6]; ppm = 220;
      ZA = [[-0.93, -7.0, 0.87, 0.56], [0.93, -7.0, 0.87, 0.56]]; S.zone = LK ? OFF : ZA;
      F.paint("play", function (c) {
        var X = function (x) { return (x + 2.3) * ppm; }, Z = function (z) { return (z + 13.9) * ppm; };
        row(c, X, Z, -13.45, a, String(a.v)); row(c, X, Z, -11.3, b, done ? String(b.v) : "?");
        if (G.shown && G.last && !G.last.right) fit(c, UP("No good"), X(-1.62), Z(-9.2), X(-0.45), Z(-8.6), { color: RED, wide: 0.9 }); else if (G.streak) streakPaint(c, X, Z, -1.05, -9.3, -8.5);
        zones(c, X, Z);
      }, 1012, 1672);
    }
    function side(c, X, Z, x0, x1, al, p, v, col) {
      fit(c, UP(brief(p.n)), X(x0), Z(-12.3), X(x1), Z(-11.36), { color: col, align: al, wide: 0.74 });
      fit(c, UP(season(p.y) + "  " + p.t), X(x0), Z(-11.2), X(x1), Z(-10.6), { color: col, align: al, wide: 0.84, w: 900 });
      fit(c, v, X(x0), Z(-10.3), X(x1), Z(-8.62), { color: (LK && LK.floor.numFill) || col, lines: LK && LK.floor.numCoat, align: al, wide: 0.80, font: JERSEY, w: (LK && LK.floor.numW) || 400, caps: true });
    }
    function row(c, X, Z, z, p, v) {
      fit(c, UP(brief(p.n)), X(-1.62), Z(z), X(1.62), Z(z + 0.62), { color: CREAM, align: "left", wide: 0.72 });
      fit(c, UP(season(p.y) + " " + p.t), X(-1.62), Z(z + 0.86), X(-0.1), Z(z + 1.22), { color: CREAM, align: "left", wide: 0.9, w: 700 });
      fit(c, UP(G.st.label), X(-1.62), Z(z + 1.42), X(-0.1), Z(z + 1.78), { color: CREAM, align: "left", wide: 0.9, w: 700 });
      fit(c, v, X(0), Z(z + 0.80), X(1.62), Z(z + 1.82), { color: CREAM, align: "right", wide: 0.95, font: JERSEY, w: (LK && LK.floor.numW) || 400, caps: true });
    }
    function streakPaint(c, X, Z, x, z0, z1) {
      if (G.shown && G.last && !G.last.right) { fit(c, UP("No good"), X(x - 1.45), Z(z0 - 0.02), X(x + 1.45), Z(z0 + 0.92), { color: RED, align: "center", wide: 0.8 }); return; }
      if (!G.streak) { fit(c, UP("Higher or lower?"), X(x - 1.45), Z(z0 + 0.1), X(x + 1.45), Z(z0 + 0.72), { color: CREAM, align: "center", wide: 0.8 }); return; }
      // chalk tallies, five to a bundle
      var n = Math.min(G.streak, 15), i, w = 0.2, wd = 0; for (i = 0; i < n; i++) wd += i % 5 === 4 ? 0.34 : w; var cx = x - wd / 2 + 0.05;
      c.strokeStyle = CREAM; c.lineCap = "round"; c.lineWidth = 11;
      for (i = 0; i < n; i++) {
        c.beginPath();
        if (i % 5 === 4) { c.moveTo(X(cx - 0.9), Z(z1 - 0.35)); c.lineTo(X(cx + 0.02), Z(z0 + 0.42)); cx += 0.34; }
        else { c.moveTo(X(cx + 0.02), Z(z0 + 0.12)); c.lineTo(X(cx - 0.02), Z(z1 - 0.12)); cx += w; }
        c.stroke();
      }
    }
    function zones(c, X, Z) {
      if (LK) return;                             // the look brings its own answer buttons, see answersAt()
      [["Lower", 0], ["Higher", 1]].forEach(function (d) {
        var z = S.zone[d[1]], up = d[1] === 1, h = z[3] * 0.56, sz = z[3] * 0.62, L = z[0] - z[2] * 0.80, Rr = z[0] + z[2] * 0.80, tw = tall ? 0.34 : 0.62;
        var said = G.shown && G.last && (G.last.dir > 0) === up;
        if (said) { fit(c, UP(G.word), X(L), Z(z[1] - h), X(Rr), Z(z[1] + h), { color: G.last.right ? INK : "none", align: "center", wide: 0.8 }); return; }
        fit(c, UP(d[0]), X(up ? L + tw : L), Z(z[1] - h), X(up ? Rr : Rr - tw), Z(z[1] + h), { color: CREAM, align: up ? "left" : "right", wide: 0.8 });
        var ax = X(up ? L + tw * 0.36 : Rr - tw * 0.36), aw = tw * 0.30 * ppm, s = up ? 1 : -1, y0 = Z(z[1] + s * sz * 0.72), y1 = Z(z[1] - s * sz * 0.72);
        c.fillStyle = CREAM; c.beginPath(); c.moveTo(ax, y1); c.lineTo(ax + aw, lerp(y1, y0, 0.55)); c.lineTo(ax + aw * 0.42, lerp(y1, y0, 0.55)); c.lineTo(ax + aw * 0.42, y0); c.lineTo(ax - aw * 0.42, y0); c.lineTo(ax - aw * 0.42, lerp(y1, y0, 0.55)); c.lineTo(ax - aw, lerp(y1, y0, 0.55)); c.fill();
      });
    }
  }

  var PUCK = { x0: 0, x1: 1, rows: [0, 0], end: 0 };
  // the line in the ice: two passes of the puck, two lines of type each, every line as wide as the face really is
  function iceLines(c, L, W, H, max) {
    var end = 0, half = H / 2; c.save(); c.fillStyle = "#0c2238"; c.textAlign = "left"; c.textBaseline = "alphabetic"; if ("letterSpacing" in c) c.letterSpacing = "0px";
    L.forEach(function (two, h) {
      var S = two.map(function (t) { c.font = "900 200px " + DISP; return Math.min(max, 200 * W / c.measureText(t).width); }), cap = 0.74, gap = 0.387, tot = S[0] * cap + S[1] * (cap + gap), y = h * half + (half - tot) / 2;
      two.forEach(function (t, i) { y += S[i] * (cap + (i ? gap : 0)); c.font = "900 " + S[i] + "px " + DISP; c.fillText(t, 0, y); end = c.measureText(t).width; });
    });
    c.restore(); return end;
  }
  function layIce() {
    var R, q, w, end;
    if (!tall) { R = S.iceR = [-6.2, -11.9, 12.4, 6.4]; q = 165; F.paint("ice", function (c) { c.translate(1.1 * q, 0); end = iceLines(c, [[UP("Everybody"), UP("says they")], [UP("know"), UP("ball.")]], 11.8 * q, 6.4 * q, 1.42 * q); }, 2046, 1056); PUCK.rows = [-10.1, -6.75]; }
    else { R = S.iceR = [-2.1, -13.2, 4.2, 7.2]; q = 230; F.paint("ice", function (c) { c.translate(0.15 * q, 0); end = iceLines(c, [[UP("Everybody"), UP("says")], [UP("they know"), UP("ball.")]], 3.9 * q, 7.2 * q, 1.5 * q); }, 966, 1656); PUCK.rows = [-11.3, -6.9]; }
    PUCK.x0 = R[0]; PUCK.x1 = R[0] + R[2]; PUCK.end = Math.min(R[0] + R[2] - 0.35, R[0] + end / q + (tall ? 0.55 : 1.9));
  }
  function layLed() {
    F.paint("led", function (c, w, h) {
      c.fillStyle = "#020604"; c.fillRect(0, 0, w, h); c.textBaseline = "middle"; c.font = "900 104px " + LED;
      var T = [UP("Elite Ball Knowledge"), "NFL", "NBA", "MLB", "NHL", "CFB", UP("Premier League")], gap = 84, tot = T.reduce(function (n, t) { return n + c.measureText(t).width + gap; }, 0), x = gap / 2;
      if (LK && w / tot < 0.86) { var k = w / tot / 0.86; c.font = "900 " + 104 * k + "px " + LED; gap *= k; tot *= k; x = gap / 2; }     // smaller rather than narrower
      c.scale(w / tot, 1);                       // exactly one loop per texture
      T.forEach(function (t, i) { c.fillStyle = i ? CREAM : GREEN; c.fillText(t, x, h * 0.56); x += c.measureText(t).width + gap; c.fillStyle = "#e9791f"; [x - gap / 2, x - gap / 2 - tot].forEach(function (d) { c.beginPath(); c.arc(d, h / 2, 17, 0, 7); c.fill(); }); });
    }, 2048, 128);
  }

  // the shot clock on top of the glass: flip digits
  var ck = { shown: "", to: "", t: 1, st: "ask" };
  function clockSpin(v, right) {
    ck.from = v == null ? "" : ck.shown; ck.to = v == null ? "?" : String(v); ck.st = v == null ? "ask" : right ? "right" : "wrong"; ck.t = MOVE && v != null ? 0 : 1; clockDraw();
  }
  function clockDraw() {
    var s = ck.to; if (ck.t < 1) s = ck.to.replace(/\d/g, function (d, i) { return ck.t > 0.35 + i * 0.13 ? d : String(Math.random() * 10 | 0); });
    ck.shown = s;
    F.paint("clock", function (c, w, h) {
      c.fillStyle = "#050606"; c.fillRect(0, 0, w, h);
      var col = ck.st === "right" ? GREEN : ck.st === "wrong" ? RED : "#ffb648", n = s.length, cw = Math.min(118, (w - 24) / n), x = (w - cw * n) / 2;
      c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = s === "?" ? "900 230px " + DISP : "400 " + Math.round(cw * 1.72) + "px " + JERSEY;
      for (var i = 0; i < n; i++) {
        var wd = s[i] === "," ? cw * 0.5 : cw;
        if (s[i] !== ",") { c.fillStyle = "#121414"; c.fillRect(x + 4, 14, wd - 8, h - 28); }
        c.fillStyle = col; c.fillText(s[i], x + wd / 2, h * 0.86); if (s[i] !== ",") { c.fillStyle = "rgba(0,0,0,.75)"; c.fillRect(x + 4, h / 2 - 2, wd - 8, 4); }
        x += wd;
      }
    }, 512, 230);
  }

  /* ================= light, marks, heat ================= */
  var L = { bank: [0, 0, 0, 0], dim: 1, dimT: 1, crowd: 0, crowdT: 0, exc: 0 };
  var zst = [{ press: 0, right: 0, wrong: 0, hover: 0 }, { press: 0, right: 0, wrong: 0, hover: 0 }], zgo = [{}, {}];
  function mark(i, k) { var b = i ? $("#shot-hi") : $("#shot-lo"); b.classList.remove("is-right", "is-wrong"); if (k) b.classList.add(k); }
  function clearMarks() { mark(0); mark(1); zst.forEach(function (z) { z.press = z.right = z.wrong = 0; }); zgo = [{}, {}]; L.dimT = 1; }
  function marks(i, right) {
    mark(i, right ? "is-right" : "is-wrong"); if (!right) mark(1 - i, "is-right");
    zst[i].press = 1; zgo[i] = right ? { right: 1 } : { wrong: 1 }; if (!right) zgo[1 - i] = { right: 1, late: 0.42 };   // the side that was right lights up a beat later
    if (!MOVE) { zst[i].right = right ? 1 : 0; zst[i].wrong = right ? 0 : 1; if (!right) zst[1 - i].right = 1; layPlay(); heatNow(); still(); return; }
    L.lay = 1;                              // the fill / tape start now, the words are re-laid on the next frame
    if (right) { L.crowdT = 1; S.crowdC = [0.10, 0.95, 0.46]; L.dimT = 1.12; }
    else { L.crowdT = 0; L.crowd = 0; L.dimT = 0.20; snd("whistle"); setTimeout(function () { L.dimT = 1; }, 1150); }
  }
  // heat: the engine's own table (EBKFloor heat 0..5), eased towards in frame()
  var H = null, hv = { edge: 11, glow: 0, goal: 0, house: 1, warm: 0, flame: 0, ball: 0 };
  function heatTo(n) { H = F.heat(n); }
  function heatNow() { heatTo(G.streak); Object.keys(hv).forEach(function (k) { hv[k] = H[k]; }); }

  /* ================= the ball ================= */
  var ball = { mode: "carry", u: 0, amp: 1, p: [0, 5, 0], v: [0, 0, 0], sq: 0, drag: null, dropped: false };
  var SPOT = [0, 0, -8.15];
  function shoot(dir, right) {
    ball.drag = null; snd(dir > 0 ? "fill" : "bounce");
    if (!MOVE) return;
    ball.mode = "shot"; ball.dir = dir; ball.right = right; ball.t = 0; ball.from = ball.p.slice(); ball.hit = false; ball.done = 0;
    var R = F.RIM, r = S.ballR;
    ball.to = right ? [R.x, R.y + 0.05, R.z] : [R.x + (Math.random() < 0.5 ? -1 : 1) * 0.30, R.y + r * 0.92, R.z - 0.42];
    ball.T = dir > 0 ? 0.70 : 0.66; ball.floor = [lerp(ball.from[0], 0, 0.6), r, -10.6]; ball.T1 = 0.17;
    F.burst("dust", ball.p[0], 0.05, ball.p[2], 10, 0.7);
  }
  function arc(a, b, apex, T, t) {            // ballistic path through a and b with a given peak
    var h0 = Math.sqrt(Math.max(0.01, apex - a[1])), h1 = Math.sqrt(Math.max(0.01, apex - b[1])), g = 2 * Math.pow((h0 + h1) / T, 2), vy = h0 * Math.sqrt(2 * g), k = t / T;
    return { p: [lerp(a[0], b[0], k), a[1] + vy * t - g * t * t / 2, lerp(a[2], b[2], k)], v: [(b[0] - a[0]) / T, vy - g * t, (b[2] - a[2]) / T] };
  }
  function floorHit(x, z, speed) {
    ball.sq = Math.min(0.30, 0.05 + speed * 0.034);
    if (S.lift < 0.3) { F.ring(x, z, Math.min(0.5, speed * 0.055)); F.burst("dust", x, 0.04, z, speed > 5 ? 9 : 4, Math.min(1.2, speed * 0.14)); }
  }
  function ballStep(dt, s, ds) {
    var r = S.ballR, p = ball.p, old = p.slice();
    if (ball.mode === "shot") {
      ball.t += dt; var q;
      if (ball.dir > 0) q = arc(ball.from, ball.to, F.RIM.y + 1.75, ball.T, Math.min(ball.t, ball.T));
      else if (ball.t < ball.T1) { var k = ball.t / ball.T1; q = { p: mix3(ball.from, ball.floor, k), v: [0, -9, -9] }; }
      else { if (!ball.hit) { ball.hit = true; floorHit(ball.floor[0], ball.floor[2], 9); snd("bounce"); } q = arc(ball.floor, ball.to, F.RIM.y + 0.70, ball.T - ball.T1, Math.min(ball.t - ball.T1, ball.T - ball.T1)); }
      ball.p = p = q.p; ball.v = q.v;
      if (ball.t >= ball.T) {
        ball.mode = "loose"; ball.done = 0;
        if (ball.right) made(); else missed();
      }
    } else if (ball.mode === "loose") {
      ball.done += dt; ball.v[1] -= 15 * dt;
      if (ball.right && p[1] > F.RIM.y - 1.15 && p[1] < F.RIM.y + 0.2) { ball.v[1] = Math.max(ball.v[1], -4.2); ball.v[0] *= 0.9; ball.v[2] *= 0.9; }     // the net slows it
      for (var i = 0; i < 3; i++) p[i] += ball.v[i] * dt;
      if (p[1] < r && ball.v[1] < 0) { var sp = -ball.v[1]; p[1] = r; ball.v[1] = sp > 1 ? sp * 0.66 : 0; ball.v[0] *= 0.86; ball.v[2] *= 0.86; if (sp > 1) { floorHit(p[0], p[2], sp); if (sp > 2.4) snd("bounce"); } }
      if (ball.done > (ball.right ? 1.05 : 1.5)) ball.mode = "back";
    } else {
      // carry: scroll says where on the floor, the dribble says how high; past the hero it stops bouncing and rolls out
      var kx = 1 - ss(0, 0.94, s), home = [DOT[0], DOT[1]], tgt = place(s), rest = ss(0.72, 1.0, s) * (1 - ss(1.28, 1.42, s));
      var move = Math.abs(ds) * 2.6; ball.amp += (lerp(lerp(1.05, 0.80, 1 - kx), 0.13, rest) * (1 - ss(0, 0.07, -s)) - ball.amp) * (1 - Math.exp(-dt * 5));
      if (ball.drag) { tgt = [ball.drag[0], ball.drag[1]]; ball.amp = 0; }
      var follow = ball.mode === "back" ? 1 - Math.exp(-dt * 9) : ball.drag ? 1 - Math.exp(-dt * 26) : 1;
      p[0] += (tgt[0] - p[0]) * follow; p[2] += (tgt[1] - p[2]) * follow;
      if (ball.mode === "back") { p[1] += ((ball.drag ? ball.drag[2] : r) - p[1]) * follow; if (Math.hypot(p[0] - tgt[0], p[2] - tgt[1]) < 0.05) { ball.mode = "carry"; ball.u = 0; } }
      else {
        var pu = ball.u; ball.u += dt * lerp(1.42, 1.9, rest) * (ball.amp > 0.02 ? 1 : 0) + move * 0.55;
        if (Math.floor(ball.u) !== Math.floor(pu) && ball.amp > 0.05) floorHit(p[0], p[2], 8 * Math.sqrt(ball.amp));
        var f = ball.u % 1, ly = r + 4 * f * (1 - f) * ball.amp; p[1] = ball.drag ? p[1] + (ball.drag[2] - p[1]) * follow : ly;
      }
    }
    // the ball rolls and spins with the way it really moved
    var vx = (p[0] - old[0]) / dt, vz = (p[2] - old[2]) / dt, g = p[1] < r * 1.2 ? 1 : 0.55;
    if (ball.mode === "shot") F.spin(ball.dir > 0 ? 13 : -10, 0, 0, dt); else F.spin(vz / r * g, 0.55 * (1 - S.morph), -vx / r * g, dt);
    ball.sq *= Math.exp(-dt * 17);
  }
  function place(s) {                             // floor position [x, z] for a scroll position
    if (s < 0) { var q = clamp(-s / 0.40, 0, 1); return [lerp(DOT[0], tall ? 0.5 : 1.1, q), lerp(DOT[1], tall ? 8.6 : 10.6, q * q)]; }
    var k = ss(0.02, 0.96, s), x = lerp(DOT[0], SPOT[0], k) + Math.sin(k * Math.PI * 2) * (tall ? 0.55 : 1.25) * (1 - k * 0.4);
    return [x, lerp(DOT[1], SPOT[2], k)];
  }
  function made() {
    snd("swish"); ball.v = [0, -7.5, 0]; F.netHit(0, -11, 0);
    var R = F.RIM; F.burst("chalk", R.x, R.y - 0.3, R.z, 46, 1.25); F.burst("spark", R.x, R.y, R.z, G.streak >= 3 ? 40 : 14, 1);
    heatTo(G.streak); if (G.streak >= 3) F.burst("ember", 0, 0.05, -11.2, 60, 1.6);
    if (G.streak === 3 || G.streak === 5) { snd("heat"); L.exc = 1; }
    L.exc = Math.max(L.exc, 0.7);
  }
  function missed() {
    snd("rim"); var sd = ball.to[0] > 0 ? 1 : -1; ball.v = [sd * 3.1, 3.3, 3.4]; F.netHit(sd * 2.4, 2.2, 1.2);
    F.burst("dust", ball.p[0], ball.p[1], ball.p[2], 8, 0.8); heatTo(0);
  }
  // the puck writes: k 0..1 along two lines of lettering; sets how much of it is cut
  function write(k) {
    var W = PUCK.x1 - PUCK.x0, x, z, c, turn;
    if (k < 0.42) { c = k / 0.42; S.carve = c * 0.5; x = PUCK.x0 + c * W; z = PUCK.rows[0] + Math.sin(c * 9) * 0.28; }
    else if (k < 0.58) { turn = (k - 0.42) / 0.16; S.carve = 0.5; x = lerp(PUCK.x1, PUCK.x0, ss(0, 1, turn)); z = lerp(PUCK.rows[0], PUCK.rows[1], ss(0, 1, turn)) + Math.sin(turn * Math.PI) * 0.35; }
    else { c = (k - 0.58) / 0.42; S.carve = 0.5 + c * 0.5; x = Math.min(PUCK.x0 + c * W, lerp(PUCK.x0 + c * W, PUCK.end, ss(0.85, 1, c))); z = PUCK.rows[1] + Math.sin(c * 9) * 0.28 * (1 - c); }
    return [x, z];
  }
  // the turn that takes the face-up puck to the ball's last pose, unwound by k = 1..0 with one extra flip
  function axis(R) { var c = clamp((R[0] + R[4] + R[8] - 1) / 2, -1, 1), a = Math.acos(c), x = R[5] - R[7], y = R[6] - R[2], z = R[1] - R[3], l = Math.hypot(x, y, z); return l < 1e-3 ? [1, 0, 0, 0] : [x / l, y / l, z / l, a]; }
  function turnTo(q, k, yaw) { S.rot = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); F.spin(q[0], q[1], q[2], q[3] * k); F.spin(1, 0, 0.35, 6.283 * k); F.spin(0, 1, 0, yaw * (1 - k)); }
  function ortho(R) { for (var c = 0; c < 2; c++) { var o = c * 3, l = Math.hypot(R[o], R[o + 1], R[o + 2]) || 1; R[o] /= l; R[o + 1] /= l; R[o + 2] /= l; if (!c) { var d = R[0] * R[3] + R[1] * R[4] + R[2] * R[5]; R[3] -= d * R[0]; R[4] -= d * R[1]; R[5] -= d * R[2]; } } R[6] = R[1] * R[5] - R[2] * R[4]; R[7] = R[2] * R[3] - R[0] * R[5]; R[8] = R[0] * R[4] - R[1] * R[3]; }

  /* ================= camera ================= */
  // the scroll path: s 1 = the shot (page at the top), 0 = back over PROVE IT.
  var POSE = {
    wide: [
      { s: 0, e: [0.0, 3.75, 10.2], a: [0.08, 0.50, 0.05], f: 0.60 },
      { s: 0.52, e: [-0.9, 2.1, 1.6], a: [0.15, 0.55, -8.0], f: 0.72, r: -0.035 },
      { s: 1, e: [0, 5.5, -0.35], a: [0, 0.22, -11.2], f: 0.82 }],
    tall: [
      { s: 0, e: [0, 5.6, 8.8], a: [0, 0.42, -1.15], f: 0.83 },
      { s: 0.52, e: [-0.4, 2.6, 0.6], a: [0.1, 0.8, -8.6], f: 0.92, r: -0.03 },
      { s: 1, e: [0, 8.0, -0.45], a: [0, -0.80, -10.35], f: 0.87 }],
  };
  var OVER = { wide: { e: [0, 12.4, -6.65], a: [0, 0, -7.65], f: 0.80 }, tall: { e: [0, 12.6, -7.3], a: [0, 0, -8.0], f: 0.86 } };      // straight down on the ice
  var mouse = [0, 0], mTo = [0, 0], shake = 0;
  function poseAt(s) {
    var P = tall ? POSE.tall : POSE.wide, i = 0; s = Math.max(0, s); while (i < P.length - 2 && s > P[i + 1].s) i++;
    var A = P[i], B = P[i + 1], k = ss(A.s, B.s, s);
    return { e: mix3(A.e, B.e, k), a: mix3(A.a, B.a, k), f: lerp(A.f, B.f, k), r: lerp(A.r || 0, B.r || 0, k) };
  }
  function blend(A, B, k) { return { e: mix3(A.e, B.e, k), a: mix3(A.a, B.a, k), f: lerp(A.f, B.f, k), r: lerp(A.r || 0, B.r || 0, k) }; }
  function aim(p, calm) {
    var asp = pin.clientWidth / pin.clientHeight, want = tall ? 0.462 : 1.6, f = p.f, t = S.t, e = p.e.slice(), a = p.a;
    if (asp < want) f = 2 * Math.atan(Math.tan(f / 2) * Math.min(1.5, want / asp));      // narrower window: keep the width
    e[0] += (mouse[0] * 0.55 + Math.sin(t * 0.23) * 0.07) * calm; e[1] += (-mouse[1] * 0.28 + Math.sin(t * 0.31 + 1) * 0.035) * calm;
    if (shake > 0.002) { e[0] += Math.sin(t * 71) * shake * 0.05; e[1] += Math.sin(t * 83) * shake * 0.05; }
    S.eye = e; S.at = a; S.fov = f; S.roll = p.r || 0;
  }

  /* ================= the film ================= */
  // every time in seconds; the ball, the lights, the goal and the camera are all pure functions of t
  var FT = { hits: [0.80, 1.42, 1.96, 2.42, 2.88, 3.34, 3.70, 4.06, 4.42, 4.78], shoot: 5.02, rim: 5.64, land: 6.12, ice: 6.90, write: 6.98, wrote: 8.12, slam: 8.95, back: 9.62, rest: [9.62, 9.94, 10.12, 10.22], end: 10.5 };
  var BANK = [0.80, 1.42, 1.96, 2.42];
  function hop(t, H, g) { for (var i = 0; i < H.length - 1; i++) if (t >= H[i] && t < H[i + 1]) { var a = t - H[i], b = H[i + 1] - t; return 0.5 * (g || 20) * a * b; } return 0; }
  function filmBall(t, d) {
    var r = S.ballR, R = F.RIM, q, k, p; S.morph = 0; S.carve = 0;
    if (t < FT.shoot) {
      k = clamp((t - 3.34) / (FT.shoot - 3.34), 0, 1); k = k * k * (1.6 - 0.6 * k);
      p = [lerp(DOT[0], 0, k) + Math.sin(k * Math.PI * 2) * (tall ? 0.35 : 0.8) * (1 - k), 0, lerp(DOT[1], -9.4, k)];
      var u = FT.hits[0] - t; p[1] = r + (u > 0 ? 15 * u - 9 * u * u : t < 4.78 ? hop(t, FT.hits) : 11 * (t - 4.78) - 10 * (t - 4.78) * (t - 4.78));
      F.spin(u > 0 ? 2.2 : k > 0 ? -11 : -2.4, 0.5, u > 0 ? 1.1 : 0.4, d);
    } else if (t < FT.rim) {
      q = arc([0, r + 2.06, -9.4], [R.x, R.y + 0.05, R.z], R.y + 1.15, FT.rim - FT.shoot, t - FT.shoot); p = q.p; F.spin(12, 0, 0, d);
    } else if (t < FT.land) {
      k = (t - FT.rim) / (FT.land - FT.rim); p = [0, lerp(R.y + 0.05, r, Math.pow(k, 1.55)), R.z]; F.spin(4, 0, 0, d);
    } else if (t < FT.ice) {
      k = (t - FT.land) / (FT.ice - FT.land); S.morph = ss(0.12, 0.72, k); var h = lerp(r, r * 0.40, S.morph);
      p = [lerp(0, PUCK.x0, ss(0, 1, k)), h + 5.6 * k * (1 - k), lerp(R.z, PUCK.rows[0], k)];
      if (!film.r0) film.r0 = axis(S.rot); turnTo(film.r0, 1 - ss(0, 0.9, k), 0);
    } else if (t < FT.slam) {
      k = clamp((t - FT.write) / (FT.wrote - FT.write), 0, 1); S.morph = 1; q = write(k); p = [q[0], r * 0.40, q[1]]; S.rot = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); F.spin(0, 1, 0, k * 9);
    } else if (t < FT.back) {
      k = (t - FT.slam) / (FT.back - FT.slam); S.carve = 1; S.morph = 1 - ss(0.15, 0.62, k); q = write(1);
      p = [lerp(q[0], SPOT[0], k), lerp(r * 0.40, r, S.morph < 1 ? 1 - S.morph : 0) + 9.5 * k * (1 - k), lerp(q[1], SPOT[2], k)]; F.spin(10, 0, 4, d);
    } else p = [SPOT[0], r + hop(t, FT.rest), SPOT[2]];
    ball.p = p; ball.sq *= Math.exp(-d * 17);
  }
  function filmCam(t) {
    var X = DOT[0], Z = DOT[1], hero = poseAt(0), shot = poseAt(1), over = tall ? OVER.tall : OVER.wide, b = ball.p, w = tall ? 1 : 0, k;
    if (t < 1.06) { k = ss(0, 1.06, t); return { e: [X - lerp(1.7, 1.35, k), lerp(1.05, 0.62, k), Z + lerp(3.5, 2.6, k)], a: [X - 0.10 * k, lerp(0.42, 0.50, k), Z], f: w ? 0.86 : 0.62, r: 0.02 }; }
    if (t < 3.42) {                                           // up through the lights to the wide view, then hold it
      k = 1 - Math.pow(1 - clamp((t - 1.06) / 1.75, 0, 1), 3);
      return blend({ e: [X + 1.9, 0.62, Z + 4.9], a: [w ? -0.1 : -0.6, 1.9, -12], f: w ? 0.98 : 0.80, r: -0.03 }, hero, k);
    }
    if (t < FT.shoot + 0.10) {                                // low behind the ball
      k = ss(3.42, 4.18, t); var c = { e: [b[0] * 0.55 - 0.55, 0.92, b[2] + (w ? 3.5 : 2.9)], a: [b[0] * 0.7, lerp(0.8, 1.75, ss(4.1, 5.0, t)), b[2] - 4.4], f: w ? 0.98 : 0.86, r: -0.045 * Math.sin((t - 3.42) * 2.1) };
      return blend(hero, c, k);
    }
    if (t < FT.land) {                                        // under the net, looking up
      k = ss(FT.shoot, FT.land, t); return { e: [w ? 0.65 : 1.15, lerp(0.75, 0.95, k), F.RIM.z + (w ? 3.5 : 2.55)], a: [0, lerp(2.75, 1.35, ss(FT.rim, FT.land, t)), F.RIM.z], f: w ? 0.98 : 0.92, r: 0.05 };
    }
    if (t < FT.slam) { k = ss(FT.land + 0.12, FT.ice + 0.12, t); var st = { e: [w ? 0.6 : 1.6, 3.9, -3.2], a: [0, 0.5, -11.6], f: w ? 0.96 : 0.86, r: 0.04 }; return blend(st, over, k); }
    return blend(over, shot, ss(FT.slam, FT.back + 0.42, t));
  }
  var CUES = [
    [0.80, function () { hit(DOT[0], DOT[1], 15, 60); shake = 1.5; L.exc = 0.4; snd("thunk"); }],
    [1.42, function () { hit(DOT[0], DOT[1], 9, 14); shake = 0.7; snd("thunk"); }], [1.96, function () { hit(DOT[0], DOT[1], 8, 10); shake = 0.6; snd("thunk"); }], [2.42, function () { hit(DOT[0], DOT[1], 7, 8); shake = 0.6; snd("thunk"); }],
    [2.88, step1], [3.34, step1], [3.70, step1], [4.06, step1], [4.42, step1], [4.78, step1],
    [5.64, function () { snd("swish"); F.netHit(0, -13, 0); var R = F.RIM; F.burst("chalk", R.x, R.y - 0.3, R.z, 60, 1.3); F.burst("spark", R.x, R.y, R.z, 24, 1); L.crowdT = 1; S.crowdC = [0.10, 0.95, 0.46]; }],
    [6.12, function () { hit(0, F.RIM.z, 13, 40); shake = 1.4; snd("thunk"); }],
    [6.90, function () { F.burst("snow", PUCK.x0, 0.06, PUCK.rows[0], 60, 1.1); snd("scrape"); }], [7.55, function () { snd("scrape"); }],
    [8.95, function () { snd("scrape"); F.burst("snow", ball.p[0], 0.06, ball.p[2], 40, 1.1); }],
    [9.46, function () { shake = 1.3; snd("thunk"); for (var i = 0; i < 6; i++) F.burst("dust", (i - 2.5) * (tall ? 0.7 : 1.9), 0.05, -6.2, 7, 1); }],
    [9.62, function () { hit(SPOT[0], SPOT[2], 9, 18); snd("bounce"); }], [9.94, function () { hit(SPOT[0], SPOT[2], 4, 3); }]];
  function hit(x, z, v, n) { ball.sq = Math.min(0.17, 0.04 + v * 0.012); F.ring(x, z, Math.min(0.7, v * 0.055)); F.burst("dust", x, 0.04, z, n, Math.min(1.5, 0.35 + v * 0.08)); if (n > 20) F.burst("chalk", x, 0.08, z, n * 0.6 | 0, 1.1); }
  function step1() { hit(ball.p[0], ball.p[2], 6, 6); snd("bounce"); }
  function filmStep(t, d) {
    var i, on;
    if (film.brief) {                                         // seen it already: lights up on the shot
      for (i = 0; i < 4; i++) { on = t - (0.12 + i * 0.17); S.bank[i] = bang(on); }
      S.playA = ss(0.2, 0.6, t); S.lift = S.cold = S.morph = S.carve = 0; S.hoist = (1 - ss(0.05, 0.85, t)) * 3; S.expo = 1.06;
      var u = 0.95 - t; ball.p = [SPOT[0], S.ballR + (u > 0 ? 9 * u + 7 * u * u : hop(t, [0.95, 1.40, 1.68, 1.84])), SPOT[2]]; ball.sq *= Math.exp(-d * 17); F.spin(-5 * Math.max(0, 1.8 - t), 0.4, 0.6, d);
      cue(t, [[0.12, function () { snd("thunk"); }], [0.95, function () { hit(SPOT[0], SPOT[2], 11, 26); shake = 0.9; snd("bounce"); }], [1.40, function () { hit(SPOT[0], SPOT[2], 6, 5); }]]);
      var s1 = poseAt(1), far = blend(s1, poseAt(0.52), 0.42); aim(blend(far, s1, 1 - Math.pow(1 - clamp(t / 1.75, 0, 1), 3)), 0.25); return t >= 2;
    }
    filmBall(t, d); cue(t, CUES);
    for (i = 0; i < 4; i++) S.bank[i] = bang(t - BANK[i]);
    var up = ss(FT.land + 0.02, FT.land + 0.92, t), dn = ss(FT.slam, FT.slam + 0.62, t);
    S.lift = t < FT.slam ? clamp((t - FT.land) / 0.92, 0, 1) : 1 - dn; S.cold = up * (1 - ss(FT.slam + 0.05, FT.slam + 0.7, t)); S.playA = t >= FT.slam ? 1 : 0;
    S.hoist = t < 4.6 ? (1 - ss(3.42, 4.5, t)) * 7 : t < FT.slam ? Math.pow(ss(FT.land + 0.05, FT.land + 0.6, t), 2) * 10 : (1 - ss(FT.slam + 0.05, FT.back, t)) * 10; S.expo = lerp(1.06, 0.90, S.cold);
    aim(filmCam(t), t > 1.2 && t < 3.4 ? 0.5 : 0.1); return t >= FT.end;
  }
  function bang(on) { return on < 0 ? 0 : on < 0.05 ? 1.25 : on < 0.10 ? 0.3 : 1 + 0.35 * Math.exp(-(on - 0.1) * 5); }
  function cue(t, C) { while (film.i < C.length && t >= C[film.i][0]) C[film.i++][1](); }
  function roll(brief) {
    film = { t: 0, i: 0, brief: brief }; pin.classList.add("filming"); if (skipB) skipB.textContent = "Skip the film"; L.crowd = L.crowdT = 0; L.dim = L.dimT = 1; S.hot = 0; clearMarks();
    ball.drag = null; ball.mode = "carry"; ball.sq = 0; S.rot = new Float32Array([0.80, 0.14, -0.58, -0.32, 0.92, -0.22, 0.51, 0.36, 0.78]); ortho(S.rot); F.clear();
    try { sessionStorage.setItem("ebk_film", "1"); } catch (e) {}
  }
  // the end state, whether it played out or was cut short
  function cutTo() {
    if (!film) return; film = null; go(); pin.classList.remove("filming"); if (skipB) skipB.textContent = "Replay the film";
    S.bank = [1, 1, 1, 1]; S.morph = S.carve = S.lift = S.cold = S.hoist = 0; ball.mode = "carry"; ball.u = 0; ball.amp = 0.05; shake = 0; sNow = sLast = 1 - raw();
    var p = place(sNow); ball.p = [p[0], S.ballR, p[1]];
  }
  var skipB = $("[data-film]");
  if (skipB && MOVE) {
    skipB.hidden = false;
    skipB.addEventListener("click", function (e) { e.stopPropagation(); if (film) cutTo(); else { window.scrollTo({ top: top, behavior: "auto" }); clearTimeout(nextT); if (G.state === "done") next(); roll(false); } });
    var skip = function (e) { if (!film) return; if (e.type === "keydown" && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return; if (e.target && e.target.closest && e.target.closest("a,button,.menu")) { if (e.type !== "keydown" || e.key !== "Tab") return; } skipAt = e.timeStamp; cutTo(); };
    ["pointerdown", "keydown", "wheel", "touchmove"].forEach(function (n) { window.addEventListener(n, skip, { passive: true, capture: true }); });
    window.addEventListener("scroll", function () { if (film && raw() > 0.01) cutTo(); }, { passive: true });
  }

  /* ================= DOM laid on the floor ================= */
  var hi = $("#shot-hi"), lo = $("#shot-lo"), grab = $("#shot-ball"), lastC = "at-shot";      // the class the page is served with
  // a look brings its own answer buttons: they stand on the two floor zones, square to the screen
  var row = $(".answers"), rowC = "";
  function answersAt() {
    if (!ZA) return;
    var y = 0, k = "", P = [lo, hi].map(function (el, i) { var z = ZA[i], a = F.project([z[0] - z[2], 0, z[1]]), b = F.project([z[0] + z[2], 0, z[1]]); y = a.y; return [(a.x + b.x) / 2, Math.abs(b.x - a.x)]; });
    k = Math.round(y) + "|" + P.map(function (p) { return Math.round(p[0]) + "," + Math.round(p[1]); }); if (k === rowC) return; rowC = k;
    row.style.top = Math.round(y) + "px"; [lo, hi].forEach(function (el, i) { el.style.left = Math.round(P[i][0]) + "px"; el.style.width = Math.round(P[i][1]) + "px"; });
  }
  function dom(s) {
    var c = film ? "at-film" : s > 0.86 ? "at-shot" : s > 0.42 ? "at-drive" : "at-tip";
    if (c !== lastC) { pin.classList.remove(lastC); pin.classList.add(c); lastC = c; if (c !== "at-shot") { zst[0].hover = zst[1].hover = 0; } }
    if (c === "at-shot") {
      if (LK) answersAt(); else [lo, hi].forEach(function (el, i) { var z = S.zone[i]; F.onFloor(el, z[0] - z[2], z[1] - z[3], z[0] + z[2], z[1] + z[3]); });
      var b = F.project(ball.mode === "carry" || ball.mode === "back" ? ball.p : [SPOT[0], S.ballR, SPOT[2]]); grab.style.transform = "translate(" + b.x.toFixed(1) + "px," + b.y.toFixed(1) + "px)";
    }
  }

  /* ================= input ================= */
  [lo, hi].forEach(function (el, i) {
    el.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { zst[i].hover = 1; if (!MOVE) still(); } });
    el.addEventListener("pointerleave", function () { zst[i].hover = 0; if (!MOVE) still(); });
  });
  grab.addEventListener("pointerdown", function (e) { if (G.state !== "ask" || !MOVE) return; e.preventDefault(); try { grab.setPointerCapture(e.pointerId); } catch (x) {} ball.start = [e.clientX, e.clientY]; ball.drag = [ball.p[0], ball.p[2], S.ballR]; ball.mode = "carry"; });
  grab.addEventListener("pointermove", function (e) {
    if (!ball.drag || !ball.start) return; var dx = e.clientX - ball.start[0], dy = e.clientY - ball.start[1];
    ball.drag = [SPOT[0] + clamp(dx / 160, -0.7, 0.7), SPOT[2] + clamp(dy / 260, -0.25, 0.3), S.ballR + clamp(-dy / 110, 0, 0.9)];
    zst[1].hover = dy < -20 ? 1 : 0; zst[0].hover = dy > 20 ? 1 : 0;
  });
  function drop(e) {
    if (!ball.start) return; var dy = e.clientY - ball.start[1]; ball.start = null; ball.drag = null; zst[0].hover = zst[1].hover = 0;
    if (e.type === "pointerup" && Math.abs(dy) > 26) answer(dy < 0 ? 1 : -1); else { ball.amp = 0.75; ball.u = 0; }
  }
  grab.addEventListener("pointerup", drop); grab.addEventListener("pointercancel", drop);
  // "Take the shot": during the film or further up the floor it brings you to the shot. Standing there already, it is the link it looks like: the full game
  if (take) take.addEventListener("click", function (e) {
    if (!plain(e) || run.classList.contains("no-data") || (!film && raw() < 0.12 && !justSkipped(e))) return; e.preventDefault(); toShot();
  });
  function toShot() {
    if (film) cutTo(); if (G.state === "done") { clearTimeout(nextT); next(); }
    window.scrollTo({ top: top, behavior: MOVE ? "smooth" : "auto" }); hi.focus({ preventScroll: true }); snd("whistle"); ball.amp = 1.1; ball.u = 0;
    row.classList.remove("call"); void row.offsetWidth; row.classList.add("call");
  }
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (MOVE && fine) window.addEventListener("pointermove", function (e) { mTo = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5]; }, { passive: true });
  // back over PROVE IT., a tap on the floor pounds the ball harder
  pin.addEventListener("pointerdown", function (e) { if (MOVE && !film && lastC === "at-tip" && !e.target.closest("a,button") && ball.mode === "carry") { ball.amp = 2.3; ball.u = 0; shake = 1; hit(ball.p[0], ball.p[2], 9, 24); } });

  /* ================= frame ================= */
  var sNow = 1 - raw(), t0 = 0, sLast = sNow, FOLLOW = [DOT[0], DOT[1]];
  var perf = { n: 0, sum: 0, warm: 0, ups: 0, ms: 16.7, frames: [] };
  function world(s) {
    S.playA = ss(0.30, 0.80, s); S.lift = 0; S.cold = 0; S.hoist = (1 - ss(0.22, 0.86, s)) * 7; S.expo = 1.06;      // the goal is winched up as you leave it
  }
  function frame(dt, now, force) {
    if (api.manual && !force) return;
    var d = Math.min(dt, film ? 0.2 : 0.05), i;
    // measured over real frames: drop the canvas resolution before dropping frames
    if (dt < 0.1 && t0 && now - t0 > (film ? 0.6 : 2.5)) {
      perf.ms += (dt * 1000 - perf.ms) * (film ? 0.08 : 0.04); if (perf.log) perf.frames.push(dt * 1000);
      if (++perf.warm > (film ? 24 : 100)) {
        var old = S.scale; if (perf.ms > 22) S.scale = Math.max(0.7, S.scale - 0.1); else if (!film && perf.ms < 17.6 && perf.warm > 420 && S.scale < 1 && perf.ups < 2) { S.scale = Math.min(1, S.scale + 0.1); perf.ups++; }
        if (S.scale !== old) { perf.warm = 0; F.resize(); }
      }
    }
    if (!t0) t0 = now;
    var T = now - t0; S.t = T;
    var want = 1 - raw(); sNow += (want - sNow) * (1 - Math.exp(-d * 11)); if (Math.abs(want - sNow) < 0.0004) sNow = want;
    var s = sNow, ds = s - sLast; sLast = s;
    mouse[0] += (mTo[0] - mouse[0]) * (1 - Math.exp(-d * 3.5)); mouse[1] += (mTo[1] - mouse[1]) * (1 - Math.exp(-d * 3.5));
    L.exc *= Math.exp(-d * 1.6); shake *= Math.exp(-d * 7);
    var filming = !!film, over = false, ft = null, dark = 0;
    if (film) {
      film.t += d * (film.rate || 1);
      // a late start: two of the bounces on the spot are left out, so the shot still comes about twelve seconds after the first paint
      if (film.cut && film.t >= 2.42 && film.t - d * film.rate < 2.42) { film.t += 0.92; film.i += 2; film.cut = false; }
      // the ice is still compiling: he takes one more dribble on the spot, as often as it takes
      if (!film.brief && film.t >= 3.34 && film.t - 1.3 * d < 3.34 && (film.more || 0) < 12 && F.deep && !F.deep()) { film.more = (film.more || 0) + 1; film.t = 2.90; step1(); }
      dark = film.brief ? (film.t < 0.12 ? 1 : 0) : film.t < 0.80 ? 1 : 0; over = filmStep(film.t, d); if (over) { cutTo(); s = sNow; } }
    else {
      world(s); for (i = 0; i < 4; i++) S.bank[i] = 1 + 0.012 * Math.sin(T * 1.7 + i);
      ballStep(d, s, ds); aim(poseAt(s), 1 - ss(0.75, 1, s) * 0.75);
    }
    L.dim += (L.dimT - L.dim) * (1 - Math.exp(-d * (L.dimT < L.dim ? 26 : 4)));
    L.crowd += (L.crowdT - L.crowd) * (1 - Math.exp(-d * (L.crowdT > L.crowd ? 30 : 2.2))); if (L.crowd > 0.95 && L.crowdT) L.crowdT = 0; S.crowd = L.crowd;
    // heat eases towards the engine's table
    if (H) { var hf = 1 - Math.exp(-d * 3.2); for (var k in hv) hv[k] += (H[k] - hv[k]) * hf; }
    var sh = ss(0.55, 0.9, s) * (filming ? 0 : 1), vis = lerp(1, hv.house, sh); S.dim = L.dim * vis * lerp(1, 0.03, dark);
    S.ball = ball.p; S.squash = ball.sq;
    // follow spots: two swing on their own, the third is held by the visitor's pointer
    var hero = filming ? (film && film.t < 3.6 && !film.brief ? 1 : 0) : 1 - ss(0.35, 0.9, s), k3 = 1 - Math.exp(-d * (filming ? 9 : 4.5)), sw = 1 - S.cold * 0.5;
    var cz = lerp(-10.2, -0.8, hero), pick = fine && !filming && s < 0.8 ? F.pick((mouse[0] + 0.5) * F.size()[0], (mouse[1] + 0.5) * F.size()[1]) : null;
    S.spot[0] = [Math.sin(T * 0.43) * 4.2, cz + Math.cos(T * 0.31) * 1.9, 2.6, 0.95 * sw * Math.min(1, S.bank[1])];
    S.spot[1] = [-Math.sin(T * 0.37 + 1.1) * 4.6, cz + Math.sin(T * 0.52) * 2.1, 2.2, 0.85 * sw * Math.min(1, S.bank[2])];
    ft = pick && Math.abs(pick[0]) < 9 && pick[1] > -14 ? pick : [ball.p[0], ball.p[2]]; if (!filming && G.state === "done" && s > 0.8) ft = G.last.right ? [0, -12.2] : [ball.p[0], ball.p[2]];
    if (dark) FOLLOW = [DOT[0], DOT[1]];
    FOLLOW[0] += (ft[0] - FOLLOW[0]) * k3; FOLLOW[1] += (ft[1] - FOLLOW[1]) * k3;
    var warm = hv.warm * sh / Math.max(0.4, S.dim);
    S.spot[2] = [FOLLOW[0], FOLLOW[1], dark ? lerp(1.55, 1.25, dark) : 1.55 + L.exc * 1.1, dark ? 1.5 / 0.03 : (0.95 + L.exc * 1.6) * Math.max(0.35, Math.min(1, S.bank[0])) / Math.max(0.35, L.dim) + warm * 1.2];
    S.spotC[2] = [1, lerp(0.95, 0.62, hv.warm * sh), lerp(0.86, 0.30, hv.warm * sh)];
    S.lamp[2] = [mouse[0] * 5, 12, FOLLOW[1] + 9];
    // marks
    for (i = 0; i < 2; i++) { var z = zst[i], g = zgo[i]; if (g.late > 0) g.late -= d; else if (g.right) z.right = Math.min(1, z.right + d * 5.2); if (g.wrong) z.wrong = Math.min(1, z.wrong + d * 4.6); S.zs[i] = [z.press, z.right * z.right * (3 - 2 * z.right) * 1.12, z.wrong, z.hover]; }
    var fl = tall ? [1.98, -13.8, 3.6] : [3.4, -13.6, 4.2];
    S.heat = [0, -9.6, hv.edge + Math.sin(T * 2.1) * 0.10, hv.glow * sh]; S.heatK = tall ? [2.3, 0.62] : [0.86, 0.9]; S.flame = [fl[0], fl[1], fl[2], hv.flame * sh * (0.90 + 0.10 * Math.sin(T * 9) * Math.sin(T * 5.3))]; S.hot = hv.ball * sh;
    if (H && H.ember && sh > 0.5 && Math.random() < d * H.ember) F.burst("ember", (Math.random() < 0.5 ? -1 : 1) * ((tall ? 1.8 : 4.4) + Math.random() * (tall ? 0.8 : 4)), 0.03, -11.9 + Math.random() * 6, 1, 1.1);
    if (hv.ball > 0.6 && ball.mode === "shot") F.burst("ember", ball.p[0], ball.p[1], ball.p[2], 2, 0.5);
    if (Math.random() < d * 9 && S.cold < 0.5 && !dark) F.burst("mote", S.eye[0] + (Math.random() - 0.5) * 5, S.eye[1] - 1.6 + Math.random() * 2, S.eye[2] - 2.5 - Math.random() * 5, 1, 1);
    if (ck.t < 1) { ck.t = Math.min(1, ck.t + d / 0.42); ck.f = (ck.f || 0) + d; if (ck.f > 0.045 || ck.t === 1) { ck.f = 0; clockDraw(); } }
    if (L.lay && L.lay++ > 1) { L.lay = 0; layPlay(); }
    F.step(d); F.camera(); dom(s); F.draw();
    if (!frame.shown) { frame.shown = 1; pin.classList.remove("floor-wait"); pin.classList.add("live"); }
  }
  // motion off: two composed stills, lights up, ball at rest on its mark
  function still() {
    pin.classList.remove("floor-wait"); pin.classList.add("live");
    var s = raw() < 0.5 ? 1 : 0, p = place(s); S.t = 8;
    world(s); S.bank = [1, 1, 1, 1]; S.spot = [[-3.4, s ? -10.4 : -1.4, 2.6, 0.55], [3.2, s ? -9.6 : 0.4, 2.3, 0.5], [s ? 0 : DOT[0], s ? -8.6 : DOT[1], 1.7, 0.9]];
    S.crowd = 0; S.morph = 0; S.carve = 0; ball.p = [p[0], S.ballR, p[1]]; S.rot = new Float32Array([0.80, 0.14, -0.58, -0.32, 0.92, -0.22, 0.51, 0.36, 0.78]); ortho(S.rot);
    S.dim = (G.last && G.shown && !G.last.right ? 0.55 : 1) * (s ? hv.house : 1);
    S.ball = ball.p; S.zs = zst.map(function (z) { return [z.press, z.right * 1.12, z.wrong, z.hover]; });
    S.heat = [0, -9.6, hv.edge, s ? hv.glow : 0]; S.heatK = tall ? [2.3, 0.62] : [0.86, 0.9]; S.flame = tall ? [1.98, -13.8, 3.6, s * hv.flame] : [3.4, -13.6, 4.2, s * hv.flame]; S.hot = s * hv.ball;
    ck.t = 1; aim(poseAt(s), 0); F.camera(); dom(s); F.draw();
  }

  function layAll() { layHero(); layPlay(); layIce(); layLed(); clockDraw(); }
  function resized() { measure(); F.resize(); var was = tall; tall = pin.clientWidth / pin.clientHeight < 0.85; if (was !== tall) layAll(); if (!MOVE) still(); }
  var rz = 0; window.addEventListener("resize", function () { F.resize(); clearTimeout(rz); rz = setTimeout(resized, 140); }, { passive: true });
  window.addEventListener("load", measure);
  F.onload = function () { if (!MOVE) still(); };

  F.resize(); layAll();
  // the lettering is laid again once the real face is in
  if (LK) LK.ready.then(function () { layAll(); if (!MOVE) still(); });
  else if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("900 100px " + DISP, "PROVE"), document.fonts.load("400 100px " + JERSEY, "0123")]).then(function () { layAll(); if (!MOVE) still(); }, function () {});
  var seen = false; try { seen = sessionStorage.getItem("ebk_film") === "1"; } catch (e) {}
  var p0 = place(sNow); ball.p = [p0[0], S.ballR, p0[1]];
  if (MOVE && !early && raw() < 0.05 && !/[?&]film=off/.test(location.search)) roll(seen && !/[?&]film=full/.test(location.search)); else { S.bank = [1, 1, 1, 1]; if (skipB) skipB.textContent = "Replay the film"; }
  if (asked) toShot();
  // the shared loop; if an older cached ebk-motion.js has none, run our own after two seconds
  function start() {
    if (MOVE) (function wait(n) {
      if (window.EBKMotion.loop) EBKMotion.loop(frame, pin);
      else if (n < 160) setTimeout(function () { wait(n + 1); }, 12);
      else { var was = 0; requestAnimationFrame(function own(t) { frame(was ? (t - was) / 1000 : 0.016, t / 1000); was = t; requestAnimationFrame(own); }); }
    })(0);
    else { still(); window.addEventListener("scroll", function () { requestAnimationFrame(still); }, { passive: true }); }
  }
  // From the first paint a ball already bounces on the printed first frame (.cover in the stylesheet). The film takes over
  // while that ball is above the picture, which is also where the film's own ball starts, so nothing jumps.
  var going = 0, hold = 0, tries = 0, LOOP = 1300, cover = $(".cover-ball"), an = cover && cover.getAnimations && cover.getAnimations()[0];
  function go() { if (going) return; going = 1; clearTimeout(hold); if (film && !film.brief) pace(); start(); }
  function pace() {
    var P = window.performance && performance.getEntriesByType ? performance.getEntriesByType("paint")[0] : 0, left = 11.3 - (performance.now() - (P ? P.startTime : 0)) / 1000;
    film.cut = left < 10.3; film.rate = clamp((film.cut ? 9.58 : 10.5) / Math.max(1, left), 1, 1.45);
  }
  function takeOver() { var at = (+an.currentTime || 0) % LOOP; if (at < 130 || tries++ > 3) go(); else hold = setTimeout(takeOver, LOOP - at + 12); }
  pin.classList.add("floor-wait"); if (film && !film.brief && an) { F.camera(); F.draw(); takeOver(); } else go();
  var boot = function () { load().then(function () { if (!MOVE) still(); }).catch(function (e) { if (window.console) console.warn("home-run: no question, showing the way to the full game", e);
    run.classList.add("no-data"); S.zone = [[99, 99, 1, 1], [99, 99, 1, 1]]; S.playR = [-1.7, -13.4, 3.4, 4.4];
    F.paint("play", function (c, w, h) { fit(c, UP("Higher"), w * 0.06, h * 0.05, w * 0.94, h * 0.46, { color: CREAM, align: "center", wide: 0.9 }); fit(c, UP("or lower?"), w * 0.06, h * 0.54, w * 0.94, h * 0.92, { color: CREAM, align: "center", wide: 0.9 }); }, 680, 880); clockSpin(null); if (!MOVE) still();
  }); };
  setTimeout(boot, 60);

  var clock = 0;
  api = window.EBKRun = { F: F, G: G, S: S, L: L, POSE: POSE, FT: FT, answer: answer, perf: perf, ball: ball, at: function () { return sNow; }, film: function () { return film; }, roll: roll, cut: cutTo, still: still, relay: layAll, next: next,
    // tests only: set manual = true, then advance by hand in fixed steps
    tick: function (sec, dt) { dt = dt || 1 / 60; if (!clock) clock = performance.now() / 1000; for (var n = Math.round(sec / dt); n > 0; n--) { clock += dt; frame(dt, clock, true); } },
    // tests only: put a known pair on the floor
    ask: function (a, b, st) { G.a = a; G.b = b; G.st = STAT[st || 0]; G.state = "ask"; G.shown = false; clearTimeout(nextT); text(); clearMarks(); layPlay(); clockSpin(null); } };
  }
  }
})();
