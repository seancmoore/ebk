/* ============================================================
   EBK · home: ONE POSSESSION. Drives /js/ebk-floor.js from the scroll position:
   the ball is brought up the court (hero), shot at the hoop (a real Higher /
   Lower from /data/stat-lab/nba.json), then the hardwood is lifted off sheet by
   sheet and the ball lands on the ice as a puck that writes the next headline.

   Scroll map, in viewport heights inside #run (S below is this number):
     0         tip-off      0 .. 1     the camera follows the dribble
     1 .. 1.3  the shot     1.3 .. 2.1 the changeover
     2.1 .. 3  the puck writes; the pin lets go at 3
   With motion off there are three composed stills instead (0, 1, 2) and the
   run is shorter; without WebGL2 the .no-floor layout in home-floor.css shows
   the same copy and the same playable question on painted panels.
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

  // a slow first compile: show the printed court meanwhile, and skip the blackout when the floor arrives
  var late = setTimeout(function () { pin.classList.add("floor-wait"); }, 700);
  if (window.EBKFloor && cv) EBKFloor.create(cv, begin); else begin(null);

  function begin(floor) {
  F = floor; clearTimeout(late); var waited = pin.classList.contains("floor-wait");

  /* ================= the game (runs with or without the floor) ================= */
  var STAT = [{ k: 3, label: "Points", min: 1550, f: "points" }, { k: 4, label: "Rebounds", min: 700, f: "rebounds" }, { k: 5, label: "Assists", min: 500, f: "assists" }];
  var pool = null, G = { a: null, b: null, st: STAT[0], streak: 0, best: 0, rounds: 0, state: "wait", shown: false };
  try { G.best = +localStorage.getItem("ebk_home_best") || 0; } catch (e) {}
  function num(n) { return Number(n).toLocaleString("en-US"); }
  function brief(n) { return n.length > 15 ? n.replace(/^(\S)\S*\s/, "$1. ") : n; }
  function season(y) { return (y - 1) + "-" + String(y).slice(2); }
  function load() {
    return fetch("/data/stat-lab/nba.json?v=18").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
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
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); if (!e.repeat) answer(e.key === "ArrowUp" ? 1 : -1); }
  });

  /* ================= scroll ================= */
  var vh = 1, top = 0;
  function measure() { vh = pin.clientHeight || window.innerHeight; top = run.getBoundingClientRect().top + window.pageYOffset; }
  function raw() { return clamp((window.pageYOffset - top) / vh, 0, 3.4); }
  function go(s) { window.scrollTo({ top: top + s * vh, behavior: MOVE ? "smooth" : "auto" }); }
  [].forEach.call(document.querySelectorAll('a[href="#shot"]'), function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); measure(); go(1.04); setTimeout(function () { $("#shot-hi").focus({ preventScroll: true }); }, MOVE ? 900 : 60); });
  });

  if (!F) { pin.classList.remove("floor-wait"); root.classList.add("no-floor"); load().catch(function () { run.classList.add("no-data"); }); return; }
  S = F.S; root.classList.add("has-floor");
  measure();
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); root.classList.add("no-floor"); root.classList.remove("has-floor"); });

  /* ================= paint ================= */
  var DISP = '"Alumni Sans",Impact,"Arial Narrow",sans-serif', JERSEY = '"Alumni Sans Collegiate One","Alumni Sans",Impact,sans-serif';
  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97", RED = "#ff929b";   // the tape red, lifted so it holds 4.5:1 painted on the dark lane

  var tall = false;
  // one word stretched to an exact box, the way floor lettering is laid out with tape
  function fit(c, str, x0, y0, x1, y1, o) {
    o = o || {}; var size = 200; c.save(); c.font = (o.w || 900) + " " + size + "px " + (o.font || DISP); c.textAlign = "left"; c.textBaseline = "alphabetic"; if ("letterSpacing" in c) c.letterSpacing = o.font ? "0px" : "7px";
    var m = c.measureText(str), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent, H = y1 - y0, W = x1 - x0;
    if (o.caps) h = c.measureText("H").actualBoundingBoxAscent;
    var sy = H / h, sx = W / w; if (!o.fill) sx = Math.min(sx, sy * (o.wide || 0.62));     // floor text reads from a low angle: tall, not wide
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
        fitTrack(c, "PROVE IT", X(-4.05), Z(-3.35), X(3.02), Z(2.02), { track: 0.055, color: INK, lines: [[62, INK], [40, CREAM], [17, INK]] });
        dot(c, X(DOT[0]), Z(DOT[1]), 0.40 * ppm);
      }, 2044, 1410);
      S.apron = 2.62;
    } else {
      S.heroR = [-2.05, -6.2, 4.1, 8.2]; var pp = 240; DOT = [1.16, 0.98];
      F.paint("hero", function (c) {
        var X = function (x) { return (x + 2.05) * pp; }, Z = function (z) { return (z + 6.2) * pp; };
        fitTrack(c, "PROVE", X(-1.66), Z(-5.75), X(1.66), Z(-2.3), { track: 0.055, color: INK, lines: [[50, INK], [32, CREAM], [13, INK]] });
        fitTrack(c, "IT", X(-1.52), Z(-1.8), X(0.52), Z(1.32), { track: 0.055, color: INK, lines: [[50, INK], [32, CREAM], [13, INK]] });
        dot(c, X(DOT[0]), Z(DOT[1]), 0.36 * pp);
      }, 984, 1968);
      S.apron = 1.75;
    }
  }
  function dot(c, x, y, r) { [[r, INK], [r * 0.90, CREAM], [r * 0.80, INK], [r * 0.72, GREEN]].forEach(function (d) { c.fillStyle = d[1]; c.beginPath(); c.arc(x, y, d[0], 0, 7); c.fill(); }); }

  function layPlay() {
    if (!G.a) return;
    var a = G.a, b = G.b, done = G.shown, R, ppm;
    if (!tall) {
      R = S.playR = [-6.4, -13.1, 12.8, 6.2]; ppm = 160;
      S.zone = [[-3.42, -7.62, 1.55, 0.50], [3.42, -7.62, 1.55, 0.50]];
      F.paint("play", function (c) {
        var X = function (x) { return (x + 6.4) * ppm; }, Z = function (z) { return (z + 13.1) * ppm; };
        side(c, X, Z, -5.62, -2.2, "right", a, String(a.v), INK);
        side(c, X, Z, 2.2, 5.62, "left", b, done ? String(b.v) : "?", INK);
        // the lane: what is being asked
        fit(c, G.st.label.toUpperCase(), X(-1.5), Z(-12.2), X(1.5), Z(-11.25), { color: CREAM, align: "center", wide: 0.75 });
        streakPaint(c, X, Z, 0, -11.0, -9.6);
        zones(c, X, Z);
      }, 2048, 992);
    } else {
      R = S.playR = [-2.3, -13.9, 4.6, 7.6]; ppm = 220;
      S.zone = [[-0.93, -7.0, 0.87, 0.56], [0.93, -7.0, 0.87, 0.56]];
      F.paint("play", function (c) {
        var X = function (x) { return (x + 2.3) * ppm; }, Z = function (z) { return (z + 13.9) * ppm; };
        row(c, X, Z, -13.45, a, String(a.v)); row(c, X, Z, -11.3, b, done ? String(b.v) : "?");
        if (G.shown && G.last && !G.last.right) fit(c, "NO GOOD", X(-1.62), Z(-9.2), X(-0.45), Z(-8.6), { color: RED, wide: 0.9 }); else if (G.streak) streakPaint(c, X, Z, -1.05, -9.3, -8.5);
        zones(c, X, Z);
      }, 1012, 1672);
    }
    function side(c, X, Z, x0, x1, al, p, v, col) {
      fit(c, brief(p.n).toUpperCase(), X(x0), Z(-12.25), X(x1), Z(-11.35), { color: col, align: al, wide: 0.70 });
      fit(c, (season(p.y) + "  " + p.t).toUpperCase(), X(x0), Z(-11.08), X(x1), Z(-10.62), { color: col, align: al, wide: 0.80, w: 700 });
      fit(c, v, X(x0), Z(-10.3), X(x1), Z(-8.62), { color: col, align: al, wide: 0.80, font: JERSEY, w: 400, caps: true });
    }
    function row(c, X, Z, z, p, v) {
      fit(c, brief(p.n).toUpperCase(), X(-1.62), Z(z), X(1.62), Z(z + 0.62), { color: CREAM, align: "left", wide: 0.72 });
      fit(c, (season(p.y) + " " + p.t).toUpperCase(), X(-1.62), Z(z + 0.86), X(-0.1), Z(z + 1.22), { color: CREAM, align: "left", wide: 0.9, w: 700 });
      fit(c, G.st.label.toUpperCase(), X(-1.62), Z(z + 1.42), X(-0.1), Z(z + 1.78), { color: CREAM, align: "left", wide: 0.9, w: 700 });
      fit(c, v, X(0), Z(z + 0.80), X(1.62), Z(z + 1.82), { color: CREAM, align: "right", wide: 0.95, font: JERSEY, w: 400, caps: true });
    }
    function streakPaint(c, X, Z, x, z0, z1) {
      if (G.shown && G.last && !G.last.right) { fit(c, "NO GOOD", X(x - 1.45), Z(z0 - 0.02), X(x + 1.45), Z(z0 + 0.92), { color: RED, align: "center", wide: 0.8 }); return; }
      if (!G.streak) { fit(c, "HIGHER OR LOWER?", X(x - 1.45), Z(z0 + 0.1), X(x + 1.45), Z(z0 + 0.72), { color: CREAM, align: "center", wide: 0.8 }); return; }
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
      [["LOWER", 0], ["HIGHER", 1]].forEach(function (d) {
        var z = S.zone[d[1]], up = d[1] === 1, h = z[3] * 0.56, sz = z[3] * 0.62, L = z[0] - z[2] * 0.80, Rr = z[0] + z[2] * 0.80, tw = tall ? 0.34 : 0.62;
        var said = G.shown && G.last && (G.last.dir > 0) === up;
        if (said) { fit(c, G.word.toUpperCase(), X(L), Z(z[1] - h), X(Rr), Z(z[1] + h), { color: G.last.right ? INK : "none", align: "center", wide: 0.8 }); return; }
        fit(c, d[0], X(up ? L + tw : L), Z(z[1] - h), X(up ? Rr : Rr - tw), Z(z[1] + h), { color: CREAM, align: up ? "left" : "right", wide: 0.8 });
        var ax = X(up ? L + tw * 0.36 : Rr - tw * 0.36), aw = tw * 0.30 * ppm, s = up ? 1 : -1, y0 = Z(z[1] + s * sz * 0.72), y1 = Z(z[1] - s * sz * 0.72);
        c.fillStyle = CREAM; c.beginPath(); c.moveTo(ax, y1); c.lineTo(ax + aw, lerp(y1, y0, 0.55)); c.lineTo(ax + aw * 0.42, lerp(y1, y0, 0.55)); c.lineTo(ax + aw * 0.42, y0); c.lineTo(ax - aw * 0.42, y0); c.lineTo(ax - aw * 0.42, lerp(y1, y0, 0.55)); c.lineTo(ax - aw, lerp(y1, y0, 0.55)); c.fill();
      });
    }
  }

  var PUCK = { x0: 0, x1: 1, rows: [0, 0], end: 0 };
  function layIce() {
    if (!tall) {
      var R = S.iceR = [-6.2, -11.9, 12.4, 6.4], q = 165;
      F.paint("ice", function (c) {
        var X = function (x) { return (x + 6.2) * q; }, Z = function (z) { return (z + 11.9) * q; };
        fit(c, "EVERYBODY SAYS", X(-5.9), Z(-11.55), X(5.9), Z(-8.95), { fill: true, color: "#0c2238" });
        PUCK.end = (fit(c, "THEY KNOW BALL", X(-5.9), Z(-8.35), X(5.15), Z(-5.75), { fill: true, color: "#0c2238" })[1]) / q - 6.2 + 0.48;
      }, 2046, 1056);
      PUCK.x0 = R[0]; PUCK.x1 = R[0] + R[2]; PUCK.rows = [-10.1, -6.15];
    } else {
      var Q = S.iceR = [-2.1, -13.2, 4.2, 7.2], k = 230;
      F.paint("ice", function (c) {
        var X = function (x) { return (x + 2.1) * k; }, Z = function (z) { return (z + 13.2) * k; };
        fit(c, "EVERYBODY", X(-1.95), Z(-12.9), X(1.95), Z(-11.45), { fill: true, color: "#0c2238" });
        fit(c, "SAYS", X(-1.95), Z(-11.1), X(0.6), Z(-9.65), { fill: true, color: "#0c2238" });
        fit(c, "THEY KNOW", X(-1.95), Z(-9.3), X(1.95), Z(-7.85), { fill: true, color: "#0c2238" });
        PUCK.end = (fit(c, "BALL", X(-1.95), Z(-7.5), X(0.75), Z(-6.05), { fill: true, color: "#0c2238" })[1]) / k - 2.1 + 0.5;
      }, 966, 1656);
      PUCK.x0 = Q[0]; PUCK.x1 = Q[0] + Q[2]; PUCK.rows = [-11.3, -6.45];
    }
  }
  function layLed() {
    F.paint("led", function (c, w, h) {
      c.fillStyle = "#020604"; c.fillRect(0, 0, w, h); c.textBaseline = "middle"; c.font = "900 104px " + DISP;
      var T = ["ELITE BALL KNOWLEDGE", "NFL", "NBA", "MLB", "NHL", "CFB", "PREMIER LEAGUE"], gap = 84, tot = T.reduce(function (n, t) { return n + c.measureText(t).width + gap; }, 0), x = gap / 2;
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
  var L = { bank: [0, 0, 0, 0], dim: 1, dimT: 1, crowd: 0, crowdT: 0, spots: [0, 0, 0], heat: 0, heatR: 0, exc: 0 };
  var zst = [{ press: 0, right: 0, wrong: 0, hover: 0 }, { press: 0, right: 0, wrong: 0, hover: 0 }], zgo = [{}, {}];
  function clearMarks() { zst.forEach(function (z) { z.press = z.right = z.wrong = 0; }); zgo = [{}, {}]; L.dimT = L.house || 1; }
  function marks(i, right) {
    zst[i].press = 1; zgo[i] = right ? { right: 1 } : { wrong: 1 }; if (!right) zgo[1 - i] = { right: 1, late: 0.42 };   // the side that was right lights up a beat later
    if (!MOVE) { zst[i].right = right ? 1 : 0; zst[i].wrong = right ? 0 : 1; if (!right) zst[1 - i].right = 1; layPlay(); heatNow(); still(); return; }
    L.lay = 1;                              // the fill / tape start now, the words are re-laid on the next frame
    if (right) { L.crowdT = 1; S.crowdC = [0.10, 0.95, 0.46]; L.dimT = 1.12; }
    else { L.crowdT = 0; L.crowd = 0; L.dimT = 0.20; snd("whistle"); setTimeout(function () { L.dimT = 1; }, 1150); }
    L.house = [1, 1, 1, 0.92, 0.84, 0.66][Math.min(G.streak, 5)];     // the hotter the floor, the lower the house lights
  }
  function heatFor(n) { return [[0, 0], [2.9, 0.62], [4.4, 0.75], [7.2, 0.9], [9.5, 0.95], [16, 1]][Math.min(n, 5)]; }
  function heatNow() { var h = heatFor(G.streak); L.heatR = h[0]; L.heat = h[1]; S.hot = G.streak >= 5 ? 1 : 0; }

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
      // carry: scroll says where on the floor, the dribble says how high
      var kx = 1 - ss(0, 0.94, s), home = [DOT[0], DOT[1]], tgt = place(s), rest = ss(0.72, 1.0, s) * (1 - ss(1.28, 1.42, s));
      var move = Math.abs(ds) * 2.6; ball.amp += ((s < 1.3 ? lerp(lerp(1.05, 0.80, 1 - kx), 0.13, rest) : 0) - ball.amp) * (1 - Math.exp(-dt * 5));
      if (ball.drag) { tgt = [ball.drag[0], ball.drag[1]]; ball.amp = 0; }
      var follow = ball.mode === "back" ? 1 - Math.exp(-dt * 9) : ball.drag ? 1 - Math.exp(-dt * 26) : 1;
      p[0] += (tgt[0] - p[0]) * follow; p[2] += (tgt[1] - p[2]) * follow;
      if (ball.mode === "back") { p[1] += ((ball.drag ? ball.drag[2] : r) - p[1]) * follow; if (Math.hypot(p[0] - tgt[0], p[2] - tgt[1]) < 0.05) { ball.mode = "carry"; ball.u = 0; } }
      else if (ball.fall) {                      // tip-off: dropped from the rafters
        ball.v[1] -= 17 * dt; p[1] += ball.v[1] * dt;
        if (p[1] < r) { var w = -ball.v[1]; p[1] = r; ball.v[1] = w * 0.62; floorHit(p[0], p[2], w * 1.15); if (!ball.landed) { ball.landed = true; L.exc = 1; F.burst("chalk", p[0], 0.1, p[2], 34, 1.05); } if (w < 6.4) { ball.fall = false; ball.u = 0; ball.amp = 1.05; } }
      } else {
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
    var k = ss(0.02, 0.96, s), x = lerp(DOT[0], SPOT[0], k) + Math.sin(k * Math.PI * 2) * (tall ? 0.55 : 1.25) * (1 - k * 0.4);
    return [x, lerp(DOT[1], SPOT[2], k)];
  }
  function made() {
    snd("swish"); ball.v = [0, -7.5, 0]; F.netHit(0, -11, 0);
    var R = F.RIM; F.burst("chalk", R.x, R.y - 0.3, R.z, 46, 1.25); F.burst("spark", R.x, R.y, R.z, G.streak >= 3 ? 40 : 14, 1);
    var h = heatFor(G.streak); L.heatT = h; if (G.streak >= 3) F.burst("ember", 0, 0.05, -11.2, 60, 1.6);
    if (G.streak === 3 || G.streak === 5) { snd("heat"); L.exc = 1; }
    L.exc = Math.max(L.exc, 0.7);
  }
  function missed() {
    snd("rim"); var sd = ball.to[0] > 0 ? 1 : -1; ball.v = [sd * 3.1, 3.3, 3.4]; F.netHit(sd * 2.4, 2.2, 1.2);
    F.burst("dust", ball.p[0], ball.p[1], ball.p[2], 8, 0.8); L.heatT = [0, 0];
  }
  // the puck: scroll driven end to end, so it can be scrubbed both ways
  function puck(s, dt) {
    var m = ss(1.58, 1.76, s), k = clamp((s - 2.02) / 0.80, 0, 1), W = PUCK.x1 - PUCK.x0, x, z, c, turn;
    if (k < 0.40) { c = k / 0.40; S.carve = c * 0.5; x = PUCK.x0 + c * W; z = PUCK.rows[0] + Math.sin(c * 9) * 0.28; }
    else if (k < 0.60) { turn = (k - 0.40) / 0.20; S.carve = 0.5; x = lerp(PUCK.x1, PUCK.x0, ss(0, 1, turn)); z = lerp(PUCK.rows[0], PUCK.rows[1], ss(0, 1, turn)) + Math.sin(turn * Math.PI) * 0.35; }
    else { c = (k - 0.60) / 0.40; S.carve = 0.5 + c * 0.5; x = Math.min(PUCK.x0 + c * W, lerp(PUCK.x0 + c * W, PUCK.end, ss(0.85, 1, c))); z = PUCK.rows[1] + Math.sin(c * 9) * 0.28 * (1 - c); }
    var j = ss(1.76, 2.04, s), sp = place(1), hop = Math.sin(ss(1.42, 1.76, s) * Math.PI) * 1.75;
    x = lerp(sp[0], x, j); z = lerp(sp[1], z, j);
    var r = S.ballR, half = lerp(r, r * 0.40, m), dx = x - ball.p[0], dz = z - ball.p[2];
    ball.p = [x, half + hop, z]; S.morph = m;
    if (!ball.r0) ball.r0 = axis(S.rot);
    turnTo(ball.r0, 1 - ss(1.42, 1.80, s), s);
    var land = s >= 1.755; if (land !== ball.landedIce) { ball.landedIce = land; if (land && MOVE) { F.burst("snow", x, 0.06, z, 70, 1.15); ball.sq = 0.2; snd("scrape"); } }
    var v = Math.hypot(dx, dz) / Math.max(dt, 0.008);
    if (MOVE && s > 1.8 && v > 1.2 && Math.random() < 0.9) F.burst("snow", x - dx * 0.4, 0.04, z, Math.min(7, 1 + v * 0.35 | 0), Math.min(1, 0.25 + v * 0.03), [dx / Math.max(dt, 0.008) * 0.12, 0, 0.6]);
  }
  // the turn that takes the face-up puck to the ball's last pose, unwound by k = 1..0 with one extra flip
  function axis(R) { var c = clamp((R[0] + R[4] + R[8] - 1) / 2, -1, 1), a = Math.acos(c), x = R[5] - R[7], y = R[6] - R[2], z = R[1] - R[3], l = Math.hypot(x, y, z); return l < 1e-3 ? [1, 0, 0, 0] : [x / l, y / l, z / l, a]; }
  function turnTo(q, k, s) { S.rot = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); F.spin(q[0], q[1], q[2], q[3] * k); F.spin(1, 0, 0.35, 6.283 * k); F.spin(0, 1, 0, (s - 1.8) * 5 * (1 - k)); }
  function ortho(R) { for (var c = 0; c < 2; c++) { var o = c * 3, l = Math.hypot(R[o], R[o + 1], R[o + 2]) || 1; R[o] /= l; R[o + 1] /= l; R[o + 2] /= l; if (!c) { var d = R[0] * R[3] + R[1] * R[4] + R[2] * R[5]; R[3] -= d * R[0]; R[4] -= d * R[1]; R[5] -= d * R[2]; } } R[6] = R[1] * R[5] - R[2] * R[4]; R[7] = R[2] * R[3] - R[0] * R[5]; R[8] = R[0] * R[4] - R[1] * R[3]; }

  /* ================= camera ================= */
  var POSE = {
    wide: [
      { s: 0, e: [0.0, 3.75, 10.2], a: [0.08, 0.50, 0.05], f: 0.60 },
      { s: 0.52, e: [-0.9, 2.1, 1.6], a: [0.15, 0.55, -8.0], f: 0.72, r: -0.035 },
      { s: 1, e: [0, 4.75, -1.55], a: [0, 1.52, -11.2], f: 0.80 },
      { s: 1.32, e: [0, 4.75, -1.55], a: [0, 1.52, -11.2], f: 0.80 },
      { s: 1.75, e: [1.3, 5.6, -1.2], a: [0, 0.2, -9.4], f: 0.80, r: 0.05 },
      { s: 2.12, e: [0, 10.4, -6.6], a: [0, 0, -8.1], f: 0.80 },
      { s: 3.4, e: [0, 10.4, -6.6], a: [0, 0, -8.1], f: 0.80 }],
    tall: [
      { s: 0, e: [0, 5.6, 8.8], a: [0, 0.42, -1.15], f: 0.83 },
      { s: 0.52, e: [-0.4, 2.6, 0.6], a: [0.1, 0.8, -8.6], f: 0.92, r: -0.03 },
      { s: 1, e: [0, 7.0, -1.9], a: [0, 0.65, -10.35], f: 0.86 },
      { s: 1.32, e: [0, 7.0, -1.9], a: [0, 0.65, -10.35], f: 0.86 },
      { s: 1.75, e: [0.7, 7.2, -2.2], a: [0, 0.2, -9.4], f: 0.90, r: 0.05 },
      { s: 2.12, e: [0, 11.6, -7.6], a: [0, 0, -8.7], f: 0.86 },
      { s: 3.4, e: [0, 11.6, -7.6], a: [0, 0, -8.7], f: 0.86 }],
  };
  var mouse = [0, 0], mTo = [0, 0], shake = 0;
  function pose(s) {
    var P = tall ? POSE.tall : POSE.wide, i = 0; while (i < P.length - 2 && s > P[i + 1].s) i++;
    var A = P[i], B = P[i + 1], k = ss(A.s, B.s, s), e = mix3(A.e, B.e, k), a = mix3(A.a, B.a, k), f = lerp(A.f, B.f, k);
    var asp = pin.clientWidth / pin.clientHeight, want = tall ? 0.462 : 1.6;
    if (asp < want) f = 2 * Math.atan(Math.tan(f / 2) * Math.min(1.5, want / asp));      // narrower window: keep the width
    var t = S.t, calm = 1 - ss(0.75, 1, s) * 0.75;
    e[0] += (mouse[0] * 0.55 + Math.sin(t * 0.23) * 0.07) * calm; e[1] += (-mouse[1] * 0.28 + Math.sin(t * 0.31 + 1) * 0.035) * calm;
    var pan = ss(1.5, 2.1, s); a[0] += Math.sin(t * 0.23) * 0.07 * calm * pan + mouse[0] * 0.55 * calm * pan;      // looking straight down: slide, never twist
    if (shake > 0.002) { e[0] += Math.sin(t * 71) * shake * 0.05; e[1] += Math.sin(t * 83) * shake * 0.05; }
    S.eye = e; S.at = a; S.fov = f; S.roll = lerp(A.r || 0, B.r || 0, k);
  }

  /* ================= DOM laid on the floor ================= */
  var hi = $("#shot-hi"), lo = $("#shot-lo"), grab = $("#shot-ball"), tip = $(".tip"), talk = $(".talk"), lastC = "";
  function dom(s) {
    var c = s < 0.42 ? "at-tip" : s < 0.86 ? "at-drive" : s < 1.40 ? "at-shot" : s < 2.45 ? "at-change" : "at-ice";
    if (c !== lastC) { if (lastC) pin.classList.remove(lastC); pin.classList.add(c); lastC = c; if (c !== "at-shot") { zst[0].hover = zst[1].hover = 0; } }
    if (c === "at-shot") {
      [lo, hi].forEach(function (el, i) { var z = S.zone[i]; F.onFloor(el, z[0] - z[2], z[1] - z[3], z[0] + z[2], z[1] + z[3]); });
      var b = F.project(ball.mode === "carry" || ball.mode === "back" ? ball.p : [SPOT[0], S.ballR, SPOT[2]]); grab.style.transform = "translate(" + b.x.toFixed(1) + "px," + b.y.toFixed(1) + "px)";
    }
    if (MOVE) { tip.style.transform = "translate3d(0," + (s * vh * 0.9).toFixed(1) + "px,0)"; }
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
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (MOVE && fine) window.addEventListener("pointermove", function (e) { mTo = [e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5]; }, { passive: true });
  // a tap on the floor in the hero pounds the ball harder
  $(".tip").addEventListener("pointerdown", function (e) { if (MOVE && !e.target.closest("a,button") && !ball.fall && ball.mode === "carry") { ball.amp = 2.3; ball.u = 0; shake = 1; floorHit(ball.p[0], ball.p[2], 9); F.burst("chalk", ball.p[0], 0.1, ball.p[2], 26, 1); } });

  /* ================= frame ================= */
  var sNow = raw(), t0 = 0, sLast = sNow, FOLLOW = [1.2, 0.2];
  var perf = { n: 0, sum: 0, warm: 0, ups: 0, ms: 16.7, frames: [] };
  function world(s) {
    S.playA = ss(0.30, 0.80, s);
    S.lift = clamp((s - 1.36) / 0.74, 0, 1); S.cold = ss(1.45, 2.0, s); S.hoist = Math.pow(clamp((s - 1.32) / 0.55, 0, 1), 2) * 10 + (1 - ss(0.22, 0.86, s)) * 7;   // the goal is winched down for the shot, up for the ice
    S.expo = lerp(1.06, 0.90, S.cold);
  }
  function frame(dt, now, force) {
    if (api.manual && !force) return;
    var d = Math.min(dt, 0.05);
    // measured over real frames: drop the canvas resolution before dropping frames
    if (dt < 0.1 && t0 && now - t0 > 2.5) {
      perf.ms += (dt * 1000 - perf.ms) * 0.04; if (perf.log) perf.frames.push(dt * 1000);
      if (++perf.warm > 100) {
        var old = S.scale; if (perf.ms > 22) S.scale = Math.max(0.7, S.scale - 0.1); else if (perf.ms < 17.6 && perf.warm > 420 && S.scale < 1 && perf.ups < 2) { S.scale = Math.min(1, S.scale + 0.1); perf.ups++; }
        if (S.scale !== old) { perf.warm = 0; F.resize(); }
      }
    }
    if (!t0) { t0 = waited ? now - 1.2 : now; pin.classList.remove("floor-wait"); }
    var T = now - t0; S.t = T;
    var want = raw(); sNow += (want - sNow) * (1 - Math.exp(-d * 11)); if (Math.abs(want - sNow) < 0.0004) sNow = want;
    var s = sNow, ds = s - sLast; sLast = s;
    mouse[0] += (mTo[0] - mouse[0]) * (1 - Math.exp(-d * 3.5)); mouse[1] += (mTo[1] - mouse[1]) * (1 - Math.exp(-d * 3.5));
    world(s);
    // the banks slam on one after another, with a flicker on the strike
    for (var i = 0; i < 4; i++) { var on = T - (0.10 + i * 0.17), b = on < 0 ? 0 : on < 0.05 ? 0.9 : on < 0.10 ? 0.25 : 1; if (b === 1 && !L["k" + i]) { L["k" + i] = 1; } L.bank[i] += (b * (1 + 0.012 * Math.sin(T * 1.7 + i)) - L.bank[i]) * (1 - Math.exp(-d * 34)); S.bank[i] = L.bank[i]; }
    L.dim += (L.dimT - L.dim) * (1 - Math.exp(-d * (L.dimT < L.dim ? 26 : 4))); S.dim = L.dim;
    L.crowd += (L.crowdT - L.crowd) * (1 - Math.exp(-d * (L.crowdT > L.crowd ? 30 : 2.2))); if (L.crowd > 0.95 && L.crowdT) L.crowdT = 0; S.crowd = L.crowd;
    L.exc *= Math.exp(-d * 1.6); shake *= Math.exp(-d * 7);
    // ball
    if (s > 1.40) { if (ball.mode !== "puck") { ball.mode = "puck"; ball.drag = null; } puck(s, d); }
    else { if (ball.mode === "puck") { ball.mode = "back"; ball.r0 = null; } S.morph = 0; S.carve = 0; ballStep(d, s, ds); }
    S.ball = ball.p; S.squash = ball.sq;
    // follow spots: two swing on their own, the third is held by the visitor's pointer
    var hero = 1 - ss(0.35, 0.9, s), k3 = 1 - Math.exp(-d * 4.5), sw = 1 - S.cold * 0.5;
    var cx = lerp(0, 0, hero), cz = lerp(-10.2, -0.8, hero), pick = fine && s < 0.8 ? F.pick((mouse[0] + 0.5) * F.size()[0], (mouse[1] + 0.5) * F.size()[1]) : null;
    S.spot[0] = [cx + Math.sin(T * 0.43) * 4.2, cz + Math.cos(T * 0.31) * 1.9, 2.6, 0.95 * sw * L.bank[1]];
    S.spot[1] = [cx - Math.sin(T * 0.37 + 1.1) * 4.6, cz + Math.sin(T * 0.52) * 2.1, 2.2, 0.85 * sw * L.bank[2]];
    var ft = pick && Math.abs(pick[0]) < 9 && pick[1] > -14 ? pick : [ball.p[0], ball.p[2]]; if (G.state === "done" && s > 0.8 && s < 1.5) ft = G.last.right ? [0, -12.2] : [ball.p[0], ball.p[2]];
    FOLLOW[0] += (ft[0] - FOLLOW[0]) * k3; FOLLOW[1] += (ft[1] - FOLLOW[1]) * k3;
    S.spot[2] = [FOLLOW[0], FOLLOW[1], 1.55 + L.exc * 1.1, (0.95 + L.exc * 1.6) * L.bank[0] / Math.max(0.35, L.dim)];
    S.lamp[2] = [mouse[0] * 5, 12, FOLLOW[1] + 9];
    // marks
    for (i = 0; i < 2; i++) { var z = zst[i], g = zgo[i]; if (g.late > 0) g.late -= d; else if (g.right) z.right = Math.min(1, z.right + d * 5.2); if (g.wrong) z.wrong = Math.min(1, z.wrong + d * 4.6); S.zs[i] = [z.press, z.right * z.right * (3 - 2 * z.right) * 1.12, z.wrong, z.hover]; }
    // heat
    if (L.heatT) { var hk = 1 - Math.exp(-d * (L.heatT[1] < L.heat ? 7 : 2.6)); L.heatR += (L.heatT[0] - L.heatR) * hk; L.heat += (L.heatT[1] - L.heat) * hk; }
    S.heat = [0, -11.4, L.heatR + Math.sin(T * 2.3) * 0.12, L.heat * (tall ? 0.74 : 1) * (1 - ss(1.3, 1.5, s))]; S.hot += ((G.streak >= 5 ? 1 : 0) - S.hot) * (1 - Math.exp(-d * 4));
    if (L.heat > 0.8 && s < 1.4 && Math.random() < d * (G.streak >= 5 ? 46 : 16)) F.burst("ember", (Math.random() - 0.5) * (tall ? 4 : 11), 0.03, -8 - Math.random() * 5.5, 1, 1);
    if (G.streak >= 5 && ball.mode === "shot") F.burst("ember", ball.p[0], ball.p[1], ball.p[2], 3, 0.5);
    if (Math.random() < d * 9 && S.cold < 0.5) F.burst("mote", S.eye[0] + (Math.random() - 0.5) * 5, S.eye[1] - 1.6 + Math.random() * 2, S.eye[2] - 2.5 - Math.random() * 5, 1, 1);
    if (ck.t < 1) { ck.t = Math.min(1, ck.t + d / 0.42); ck.f = (ck.f || 0) + d; if (ck.f > 0.045 || ck.t === 1) { ck.f = 0; clockDraw(); } }
    if (L.lay && L.lay++ > 1) { L.lay = 0; layPlay(); }
    F.step(d); pose(s); F.camera(); dom(s); F.draw();
  }
  // motion off: three composed stills, lights up, ball at rest on its mark
  function still() {
    pin.classList.remove("floor-wait");
    var q = raw(), s = q < 0.5 ? 0 : q < 1.5 ? 1 : 3; S.t = 8;
    world(s); S.bank = [1, 1, 1, 1]; S.spot = [[-3.4, s ? -10.4 : -1.4, 2.6, 0.55], [3.2, s ? -9.6 : 0.4, 2.3, 0.5], [s ? 0 : DOT[0], s ? -8.6 : DOT[1], 1.7, s === 3 ? 0.3 : 0.9]];
    S.crowd = 0;
    if (s === 3) puck(3, 0.016); else { S.morph = 0; S.carve = 0; var p = place(s); ball.p = [p[0], S.ballR, p[1]]; S.rot = new Float32Array([0.80, 0.14, -0.58, -0.32, 0.92, -0.22, 0.51, 0.36, 0.78]); ortho(S.rot); }
    if (G.last && G.shown && !G.last.right) S.dim = 0.55; else S.dim = 1;
    S.ball = ball.p; S.zs = zst.map(function (z) { return [z.press, z.right * 1.12, z.wrong, z.hover]; }); S.heat = [0, -11.4, L.heatR, s === 1 ? L.heat * (tall ? 0.74 : 1) : 0];
    ck.t = 1; pose(s); F.camera(); dom(s === 3 ? 2.6 : s); F.draw();
  }

  function layAll() { layHero(); layPlay(); layIce(); layLed(); clockDraw(); }
  function resized() { measure(); F.resize(); var was = tall; tall = pin.clientWidth / pin.clientHeight < 0.85; if (was !== tall) layAll(); if (!MOVE) still(); }
  var rz = 0; window.addEventListener("resize", function () { F.resize(); clearTimeout(rz); rz = setTimeout(resized, 140); }, { passive: true });
  window.addEventListener("load", measure);
  F.onload = function () { if (!MOVE) still(); };

  F.resize(); layAll();
  ball.p = [DOT[0], 7.4, DOT[1]]; ball.fall = MOVE && raw() < 0.3; if (!ball.fall) ball.p = [place(sNow)[0], S.ballR, place(sNow)[1]];
  // the lettering is laid again once the real face is in (Impact holds the spot until then)
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('900 100px "Alumni Sans"', "PROVE"), document.fonts.load('400 100px "Alumni Sans Collegiate One"', "0123")]).then(function () { layAll(); if (!MOVE) still(); });
  // the shared loop; if an older cached ebk-motion.js has none, run our own after two seconds
  if (MOVE) (function wait(n) {
    if (window.EBKMotion.loop) EBKMotion.loop(frame, pin);
    else if (n < 160) setTimeout(function () { wait(n + 1); }, 12);
    else { var was = 0; requestAnimationFrame(function own(t) { frame(was ? (t - was) / 1000 : 0.016, t / 1000); was = t; requestAnimationFrame(own); }); }
  })(0);
  else { still(); window.addEventListener("scroll", function () { requestAnimationFrame(still); }, { passive: true }); }
  var boot = function () { load().then(function () { if (!MOVE) still(); }).catch(function (e) { if (window.console) console.warn("home-run: no question, showing the way to the full game", e);
    run.classList.add("no-data"); S.zone = [[99, 99, 1, 1], [99, 99, 1, 1]]; S.playR = [-1.7, -13.4, 3.4, 4.4];
    F.paint("play", function (c, w, h) { fit(c, "HIGHER", w * 0.06, h * 0.05, w * 0.94, h * 0.46, { color: CREAM, align: "center", wide: 0.9 }); fit(c, "OR LOWER?", w * 0.06, h * 0.54, w * 0.94, h * 0.92, { color: CREAM, align: "center", wide: 0.9 }); }, 680, 880); clockSpin(null); if (!MOVE) still();
  }); };
  if (window.requestIdleCallback) requestIdleCallback(boot, { timeout: 900 }); else setTimeout(boot, 300);

  var clock = 0;
  api = window.EBKRun = { F: F, G: G, S: S, L: L, POSE: POSE, answer: answer, perf: perf, ball: ball, at: function () { return sNow; }, still: still, relay: layAll, next: next,
    // tests only: set manual = true, then advance by hand in fixed steps
    tick: function (sec, dt) { dt = dt || 1 / 60; if (!clock) clock = performance.now() / 1000; for (var n = Math.round(sec / dt); n > 0; n--) { clock += dt; frame(dt, clock, true); } },
    // tests only: put a known pair on the floor
    ask: function (a, b, st) { G.a = a; G.b = b; G.st = STAT[st || 0]; G.state = "ask"; G.shown = false; clearTimeout(nextT); text(); clearMarks(); layPlay(); clockSpin(null); } };
  }
  }
})();
