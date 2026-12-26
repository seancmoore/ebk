/* ============================================================
   EBK · the shared result screen. Needs /css/ebk-result.css; dresses itself with
   whatever is on the page: looks.js (type, buttons), ebk-motion.js, fx.js (dust),
   ebk-sound.js, catalog.js, ebk-daily.js and quiz-core.js (what to play next).
   All are optional.

     EBKResult.show({
       host: el,              where it goes (it fills the box; the box's other children stay)
       game: "player-grid",   slug: deep-cut player-grid higher-lower stat-line career-path rate slate mystery
       sport: "nba",          nba nhl nfl cfb mlb soccer (leave it out for a mixed game: the NBA floor)
       score: 7, max: 9,      max null = a streak with no ceiling
       best: 8, isBest: false,   best on this device, this game included
       shareText: "…",        spoiler-free, as player-grid.js and deep-cut.js already build it
       shareLabel: "…",       optional: the words on the share button
       restored: false,       true = the finished picture at once, no effects, focus stays where it is
       onReplay: fn,          leave it out for a once-a-day game
       prev: 6,               optional: the old best; it is on the floor until the new one lands
       line: "Ball Knower",   optional: replaces the headline (a tier name, for instance)
       answer: "It was …",   optional: what the player missed. It leads the page; the picture never prints it
       note: "…",             optional: replaces the sentence under it
       unit: "in a row",      optional: painted beside a score that has no max
       kind: "great",         optional: forces zero | miss | fair | great | perfect (a game where low is good)
       gameName: "…", next: { href, title, why }   optional overrides
     }) -> { el, kind, finish(), destroy(), picture() -> Promise(canvas) }

   Never put an answer in line or shareText: the picture prints line (it does not print note).
   EBKResult.NEW_PAGES (now true): /slate, /rate and /mystery may be the next game.
   ============================================================ */
(function () {
  "use strict";
  var IMG = "/img/result/", PW = 1600, PH = 800, SITE = "eliteballknowledge.web.app";
  var INK = "#0c1613", CREAM = "#f3ead6", GREEN = "#3ddc97";
  // the camera every plate was shot with: eye height, eye z, aimed-at z, field of view
  var CAM = { mlb: [6.8, 13.5, -7, 0.70] }, CAM0 = [6.6, 8.2, -5.6, 0.74];
  var SPORTS = { nba: "NBA", nhl: "NHL", nfl: "NFL", cfb: "College football", mlb: "MLB", soccer: "Premier League" };
  var GAMES = { "deep-cut": "Deep Cut", "player-grid": "Player Grid", "higher-lower": "Higher or Lower", "stat-line": "Guess the Stat Line", "career-path": "Career Path", rate: "Rate My Ball Knowledge", slate: "Daily Slate", mystery: "Mystery Player" };
  var MIXED = { "deep-cut": 1, rate: 1, slate: 1, mystery: 1 };
  var live = null;

  function motion() { return window.EBKMotion ? !!window.EBKMotion.on : !document.documentElement.classList.contains("motion-off"); }
  function sound(n) { if (window.EBKS) window.EBKS.play(n); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Number(n).toLocaleString("en-US"); }
  function look() { return document.documentElement.getAttribute("data-look") || "a"; }
  function faces() { return (window.EBKLooks && window.EBKLooks.floor) || { name: "Arial,sans-serif", num: "Arial,sans-serif", numW: 900 }; }
  function textFace() { return getComputedStyle(document.documentElement).getPropertyValue("--font-text").trim() || "Arial,sans-serif"; }
  function image(src) { return new Promise(function (ok) { var i = new Image(); i.decoding = "async"; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  /* ---------- the result, in words ---------- */
  function kindOf(o) {
    if (!o.kind && !(o.score > 0)) return "zero";
    if (!o.kind && o.max && o.score >= o.max) return "perfect";
    if (o.kind) return o.kind;
    var p = o.max ? o.score / o.max : o.isBest ? 0.85 : o.best ? 0.9 * o.score / o.best : 0.6;
    return p < 0.4 ? "miss" : p < 0.8 ? "fair" : "great";
  }
  function words(o, kind) {
    var max = o.max, best = Math.max(o.best || 0, 0), off = best - o.score, h, n;
    var left = max ? max - o.score : 0;
    if (o.isBest && o.score > 0 && kind !== "perfect") h = "Your best yet.";
    else h = { zero: max ? "Nothing on the board." : "Out on the first one.", miss: "A tough one.", fair: "A fair day’s work.", great: left === 1 ? "One away from perfect." : "That’s a strong score.", perfect: "Perfect. You missed nothing." }[kind];
    if (o.isBest && o.score > 0) n = (o.answer ? "Your best yet. " : "") + (o.prev > 0 ? "Your old best was " + num(o.prev) + "." : kind === "perfect" ? "Nobody can beat that, only match it." : "That’s the number to beat.");
    else if (best > 0) n = "Your best is\u00a0" + num(best) + (max ? " of " + num(max) : "") + (off > 0 && kind !== "zero" ? ", " + num(off) + " more than this one." : off === 0 ? ". You matched it." : ".");
    else n = "";
    return { say: o.answer || o.line || h, head: o.line || h, note: o.note || n.replace(/(\d) of (\d)/g, "$1\u00a0of\u00a0$2") };
  }

  /* ---------- exactly one next game ---------- */
  function nextGame(o) {
    if (o.next) return o.next;
    var Q = window.EBKQuiz, E = window.EBK, here = o.game, legs = null, date;
    try { date = Q.etDate(); legs = Q.readLegs(date); } catch (e) {}
    if (legs) {
      if (legs.deepCut.state !== "done" && here !== "deep-cut") return { href: "/deep-cut", title: "Deep Cut", why: legs.deepCut.state === "partial" ? "You started it today" : "Today’s puzzle is still open" };
      if (legs.grid.state !== "done" && !(here === "player-grid" && o.sport === legs.grid.sport)) return { href: "/" + legs.grid.sport + "/player-grid", title: (Q.SPORT_NAME && Q.SPORT_NAME[legs.grid.sport] || SPORTS[legs.grid.sport]) + " Grid", why: legs.grid.state === "partial" ? "You started it today" : "Today’s featured grid" };
      if (API.NEW_PAGES && here !== "slate") {
        var s = null; try { s = Q.loadSlate(date); } catch (e) {}
        if (!(s && s.picks && s.picks.length >= 5)) return { href: "/slate", title: "Daily Slate", why: "The last leg of today’s slate" };
      }
      if (API.NEW_PAGES && here !== "mystery") {
        var g0 = {}; try { g0 = Q.loadMystery(date).games || {}; } catch (e) {}
        if (!Object.keys(g0).some(function (k) { return g0[k].win || (g0[k].g || []).length >= Q.MYSTERY_GUESSES; })) return { href: "/mystery", title: "Mystery Player", why: "One player a day, eight guesses" };
      }
      var ot = API.NEW_PAGES && window.EBKDay ? EBKDay.list().filter(function (x) { return !x.done && x.key !== "my"; })[0] : null;
      if (ot) return { href: ot.href, title: ot.name, why: "Overtime: up to 5 more points today" };
      if (API.NEW_PAGES && here !== "rate") { var rt = 1; try { rt = Q.loadRate().n; } catch (e) {} if (!rt) return { href: "/rate", title: "Rate my ball knowledge", cta: "Get my rating", why: "Ten questions, one rating" }; }
    }
    var sp = o.sport && SPORTS[o.sport] ? o.sport : "nba", list = ["higher-lower", "stat-line", "career-path", "player-grid"].filter(function (g) { return !E || E.isLive(sp, g); });
    var i = list.indexOf(here), g = list[(i + 1) % list.length];
    return { href: "/" + sp + "/" + g, title: GAMES[g], why: "Another " + (sp === "cfb" ? "college football" : SPORTS[sp]) + " game" };
  }

  /* ---------- the ground: where a point of the floor is on the plate ---------- */
  function ground(sport) {
    var c = CAM[sport] || CAM0, ey = c[0], ez = c[1], d = ez - c[2], L = Math.sqrt(ey * ey + d * d), t = Math.tan(c[3] / 2);
    return {
      // plate row -> depth on the floor, and px per metre on that row
      row: function (y) { var u = (0.5 - y / PH) * 2 * t, s = (ey * d + u * ey * ey) / (ey - u * d), w = (ey * ey + s * d) / L; return { z: ez - s, k: PH / 2 / (w * t) }; },
      y: function (z) { var s = ez - z, w = (ey * ey + s * d) / L, yc = ey * (s - d) / L; return (0.5 - yc / (w * t) / 2) * PH; }
    };
  }
  // how the plate covers a box: the same maths for the page and for the picture
  function cover(w, h) { var k = Math.max(w / PW, h / PH); return { k: k, x: (w - PW * k) / 2, y: (h - PH * k) * 0.12 }; }

  // the number as a flat stencil: { cv, w, h, digits: centre and width of the figures }
  function stencil(o, sport, kind, H) {
    var F = faces(), lk = look(), s = num(o.score), side = o.max ? "of " + num(o.max) : (o.unit || ""), wt = F.numW || 400;
    var turf = sport === "nfl" || sport === "cfb" || sport === "soccer" || sport === "mlb", q = kind === "perfect";
    var c = canvas(8, 8), x = c.getContext("2d"), fs = 1000, f1, f2;
    x.font = wt + " " + fs + "px " + F.num; var m = x.measureText(s), a = m.actualBoundingBoxAscent || 700;
    var pad = H * 0.09, k = (H - pad * 2) / a; fs *= k; f1 = wt + " " + fs + "px " + F.num;
    var w1 = (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) * k, l1 = m.actualBoundingBoxLeft * k, w2 = 0, fs2 = H * 0.25;
    f2 = "400 " + fs2 + "px " + F.name; if (side) { x.font = f2; w2 = x.measureText(side).width + H * 0.13; }
    c = canvas(w1 + w2 + pad * 2, H); x = c.getContext("2d"); x.lineJoin = lk === "a" ? "miter" : "round"; x.miterLimit = 3;
    var bx = pad + l1, by = H - pad, plain = turf ? CREAM : INK;
    function word(t, f, px, py, coats, fill, u) {
      x.font = f; coats.forEach(function (l) { x.lineWidth = l[0] * u; x.strokeStyle = l[1]; x.strokeText(t, px, py); }); x.fillStyle = fill; x.fillText(t, px, py);
    }
    var u = H / 330, coats = lk === "a" ? [[30, INK], [18, CREAM], [6, INK]] : lk === "b" ? [[26, INK]] : q ? [[16, INK]] : [];
    word(s, f1, bx, by, coats, q ? GREEN : lk === "a" ? INK : lk === "b" ? CREAM : plain, u);
    if (lk === "b") {   // the stitch runs just inside the edge
      var m2 = canvas(c.width, c.height), y = m2.getContext("2d"); y.font = f1; y.fillText(s, bx, by); y.globalCompositeOperation = "source-in";
      y.lineJoin = "round"; y.setLineDash([13 * u, 9 * u]); y.lineWidth = 24 * u; y.strokeStyle = q ? "#14694a" : "#a3977d"; y.strokeText(s, bx, by);
      y.globalCompositeOperation = "source-atop"; y.setLineDash([]); y.lineWidth = 15 * u; y.strokeStyle = q ? GREEN : CREAM; y.strokeText(s, bx, by); x.drawImage(m2, 0, 0);
    }
    if (side) word(side, f2, bx - l1 + w1 + H * 0.12, by, lk !== "c" && sport !== "nhl" ? [[13, INK]] : [], lk !== "c" && sport !== "nhl" ? CREAM : plain, u);
    // worn like the rest of the floor: along the boards, flecks in the grass, skate cuts on ice
    var R = rnd(7919 + o.score * 31), i, n; x.globalCompositeOperation = "destination-out"; x.lineCap = "round";
    if (sport === "nhl") for (i = 0; i < 26; i++) { x.globalAlpha = 0.25 + R() * 0.4; x.lineWidth = 0.7 + R() * 1.5; var ax = R() * c.width, ay = R() * H; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(ax + (R() - 0.5) * H, ay + (R() - 0.5) * H * 0.6, ax + (R() - 0.5) * H * 1.6, ay + (R() - 0.5) * H); x.stroke(); }
    else if (turf) for (i = 0, n = c.width * H / 260; i < n; i++) { x.globalAlpha = 0.15 + R() * 0.45; x.fillRect(R() * c.width, R() * H, 1 + R() * 2.2, 2 + R() * 9); }
    else for (i = 0, n = c.width / 5; i < n; i++) { var g = Math.pow(R(), 3); x.globalAlpha = 0.12 + g * 0.6; x.fillRect(R() * c.width, R() * H, 0.8 + g * 2.6, H * (0.02 + R() * 0.16)); }
    return { cv: c, w: c.width, h: H, digits: { x: pad + w1 / 2, w: w1 } };
  }

  // lay the stencil on the floor of a w x h box; ctx is already scaled to that box
  var GRID = { nfl: 1, cfb: 1 };   // the yard numbers start 5.3 m from the middle: no word may reach them
  function dim(sport) { return look() === "c" && sport !== "nba" && sport !== "nhl"; }   // bare cream paint: the grass under it goes darker
  function lay(ctx, plate, sport, st, w, h, px) {
    var C = cover(w, h), G = ground(sport), top = h * (sport === "nba" ? 0.475 : w < 620 ? 0.44 : 0.41), bot = h * 0.945, room = w * (w < 620 ? 0.90 : 0.62), wide = 0.60;
    function pl(y) { return (y - C.y) / C.k; }
    var zb = G.row(pl(bot)).z, kb = G.row(pl(bot)).k * C.k, zt, W;
    for (var i = 0; i < 40; i++) { zt = G.row(pl(top)).z; W = (zb - zt) * st.w / st.h * wide; if (GRID[sport] && W > 9.2) W = 99; if (W * kb <= room) break; top += h * 0.012; }
    if (w < 620 && top > h * 0.6) { bot -= (top - h * 0.6) * 0.5; top -= (top - h * 0.6) * 0.5; zb = G.row(pl(bot)).z; zt = G.row(pl(top)).z; }
    var cx = w / 2, n = canvas(w * px, h * px), x = n.getContext("2d"), y0 = Math.floor(top * px), y1 = Math.ceil(bot * px), r, v, hh, sy, last = 0; x.imageSmoothingQuality = "high";
    for (var yy = y0; yy < y1; yy++) {
      r = G.row(pl((yy + 1) / px)); sy = Math.min(st.h, (r.z - zt) / (zb - zt) * st.h); r = G.row(pl((yy + 0.5) / px)); v = W * r.k * C.k * px; hh = Math.max(0.6, sy - last);
      if (sy > 0 && last < st.h) x.drawImage(st.cv, 0, Math.min(last, st.h - hh), st.w, hh, cx * px - v / 2, yy, v, 1); last = Math.max(0, sy);
    }
    // the light and the grain of the floor come through the paint
    if (plate) {
      var g = canvas(n.width, n.height), z = g.getContext("2d"); z.drawImage(n, 0, 0); z.globalCompositeOperation = "soft-light"; z.drawImage(plate, C.x * px, C.y * px, PW * C.k * px, PH * C.k * px); z.globalCompositeOperation = "destination-in"; z.drawImage(n, 0, 0);
      x.globalAlpha = 0.6; x.drawImage(g, 0, 0); x.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.95; ctx.drawImage(n, 0, 0, w, h); ctx.globalAlpha = 1;
    // where the figures ended up, for the ball and the dust
    var mid = G.y((zb + zt) / 2) * C.k + C.y, km = G.row(pl(mid)).k * C.k, mw = W * km, dx = (st.digits.x / st.w - 0.5) * mw;
    return { top: top, bot: bot, mid: mid, x: cx + dx, w: st.digits.w / st.w * mw, left: cx - W * kb / 2, right: cx + W * kb / 2 };
  }

  /* ---------- show ---------- */
  function show(o) {
    if (live) live.destroy();
    var sport = SPORTS[o.sport] ? o.sport : "nba", kind = kindOf(o), best = !!(o.isBest && o.score > 0), T = words(o, kind), nx = nextGame(o);
    var name = o.gameName || GAMES[o.game] || "Elite Ball Knowledge", full = (MIXED[o.game] || !SPORTS[o.sport] ? "" : SPORTS[sport] + " ") + name;
    var play = motion() && !o.restored, soft = kind === "zero" || kind === "miss", up = kind === "great" || kind === "perfect" || best;
    var el = document.createElement("section"); el.className = "rz rz--" + kind + (best ? " rz--best" : "") + " rz-s-" + sport + (o.onReplay ? " rz-again" : ""); el.setAttribute("aria-labelledby", "rzHead");
    el.style.setProperty("--rz-plate", 'url("' + IMG + sport + '.webp")');
    el.innerHTML =
      '<div class="rz-floor" aria-hidden="true"><div class="rz-shake"><i class="rz-plate"></i>' + (up ? '<i class="rz-up" style="background-image:url(' + IMG + sport + '-up.webp)"></i>' : "") +
      '<canvas class="rz-old"></canvas><i class="rz-night"></i><i class="rz-bank"></i><i class="rz-bank"></i><i class="rz-bank"></i><i class="rz-shadow"></i><canvas class="rz-num"></canvas>' + (soft ? '<span class="rz-ball"><img alt="" src="' + IMG + "ball-" + sport + '.webp"></span>' : "") + '</div>' +
      (up ? '<span class="rz-flash"></span>' : "") +
      (best ? '<span class="rz-banner"><span class="rz-cloth"><b>New best</b><strong style="--rz-n:' + Math.min(1, 2.3 / num(o.score).length).toFixed(2) + '">' + esc(num(o.score)) + "</strong></span></span>" : "") + "</div>" +
      '<div class="rz-band"><div class="rz-say"><h2 id="rzHead" tabindex="-1"><span class="rz-sr">' + esc(full) + ". You scored " + esc(num(o.score)) + (o.max ? " of " + esc(num(o.max)) : o.unit ? " " + esc(o.unit) : "") + ". " + (best ? "New best. " : "") + '</span><span class="rz-line">' + esc(T.say).replace(/([.]) (?=[A-Z])/g, "$1</span> <span class=\"rz-line\">") + "</span></h2>" +
      '<p class="rz-note"><span>' + esc(full) + ".</span> " + esc(T.note) + "</p></div>" +
      (o.onReplay ? '<div class="rz-act"><div class="rz-next"><button type="button" class="btn-main rz-replay" data-stub="Go">Play again</button></div>'
        : '<div class="rz-act"><div class="rz-next"><a class="btn-main' + (!nx.cta && nx.title.length > 15 ? " rz-long" : "") + '" data-stub="Next" href="' + esc(nx.href) + '">' + esc(nx.cta || "Play " + nx.title) + '</a><p class="rz-why">' + esc(nx.why || "") + "</p></div>") +
      '<div class="rz-more">' + (o.onReplay ? '<a class="btn-second" href="' + esc(nx.href) + '">' + esc(nx.title) + "</a>" : "") + (o.shareText ? '<button type="button" class="btn-second rz-share' + (o.shareLabel ? " rz-dare" : "") + '">' + esc(o.shareLabel || "Share") + "</button>" : "") + '<button type="button" class="link-quiet rz-save">Save the picture</button></div>' +
      '<p class="rz-said" role="status"></p></div></div>';
    [].forEach.call(o.host.children, function (c) { if (c.classList.contains("rz")) c.remove(); });
    o.host.appendChild(el); if (window.EBKLooks) window.EBKLooks.dress(el);

    var $ = function (s) { return el.querySelector(s); }, floor = $(".rz-floor"), cvN = $(".rz-num"), cvO = $(".rz-old"), ball = $(".rz-ball"), head = $("#rzHead"), said = $(".rz-said");
    var timers = [], anims = [], done = false, gone = false, plate = null, box = null, t0 = Date.now(), self;
    function after(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function anim(n, k, t) { if (!n || !n.animate) return; var a = n.animate(k, Object.assign({ fill: "backwards" }, t)); anims.push(a); return a; }
    function say(t) { said.textContent = ""; setTimeout(function () { said.textContent = t; }, 30); }

    function paint() {
      if (gone) return; var w = floor.clientWidth, h = floor.clientHeight, px = Math.min(2, window.devicePixelRatio || 1); if (!w || !h) return;
      var C = cover(w, h); el.style.setProperty("--rz-bg", PW * C.k + "px " + PH * C.k + "px"); el.style.setProperty("--rz-x", C.x + "px"); el.style.setProperty("--rz-y", C.y + "px"); el.style.setProperty("--rz-up", 280 * C.k + "px");
      [[cvN, o, kind], best && o.prev > 0 && !done ? [cvO, Object.assign({}, o, { score: o.prev }), "fair"] : null].forEach(function (j, i) {
        if (!j) return; j[0].width = w * px; j[0].height = h * px; var c = j[0].getContext("2d"); c.scale(px, px);
        var b = lay(c, plate, sport, stencil(j[1], sport, j[2], Math.min(560, h * px * 0.75)), w, h, px); if (!i) box = b;
      });
      cvN.style.transformOrigin = box.x + "px " + box.mid + "px"; var sh = $(".rz-shadow"); sh.style.cssText = "left:" + (box.x - box.w * 0.62) + "px;width:" + box.w * 1.24 + "px;top:" + (box.top + (box.bot - box.top) * 0.12) + "px;height:" + (box.bot - box.top) * 0.95 + "px";
      if (ball) {
        var s = Math.max(54, Math.min(128, h * 0.19)) * (sport === "mlb" ? 0.8 : 1); ball.style.width = ball.style.height = s + "px";
        ball.style.left = Math.max(s * 0.55, box.left - s * 0.35) - s / 2 + "px"; ball.style.top = (box.bot - s * 1.02) + "px";
      }
    }
    function flashes(n) {
      var f = $(".rz-flash"), R = rnd(97), s = ""; if (!f) return;
      for (var i = 0; i < n; i++) s += '<i style="left:' + (R() * 100).toFixed(1) + "%;top:" + (R() * 100).toFixed(0) + "%;animation-delay:" + (R() * (kind === "perfect" ? 2.6 : 1.3)).toFixed(2) + 's"></i>';
      f.innerHTML = s;
    }
    function dust(n, pow) {
      if (!window.EBKFX || !box) return; var r = floor.getBoundingClientRect();
      for (var i = 0; i < 6; i++) EBKFX.chalk(r.left + box.x + box.w * (i / 5 - 0.5) * 1.05, r.top + box.bot - (i % 2) * (box.bot - box.top) * 0.35, Math.round(n / 6), pow);
    }
    function finish() {
      if (done) return; done = true; timers.forEach(clearTimeout); anims.forEach(function (a) { try { a.finish(); } catch (e) {} });
      el.classList.remove("rz-run", "rz-dark", "rz-wait"); el.classList.add("rz-lit"); removeEventListener("pointerdown", skip, true); removeEventListener("keydown", skip, true);
    }
    function skip(e) { if (Date.now() - t0 < 350) return; if (e.type === "keydown" && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return; finish(); }

    /* The buzzer: the lights cut, one beat of nothing, the number comes down, the lights come back. */
    function run() {
      el.classList.add("rz-run"); addEventListener("pointerdown", skip, true); addEventListener("keydown", skip, true);
      if (soft) {   // nobody slams a bad night: it is set down, and the ball comes to rest by it
        after(260, function () { el.classList.add("rz-lit"); el.classList.remove("rz-wait"); sound("over"); });
        anim(cvN, [{ opacity: 0 }, { opacity: 1 }], { delay: 240, duration: 420, easing: "linear" });
        var far = floor.clientWidth * 0.55 + 80, puck = sport === "nhl";
        anim(ball, [{ transform: "translateX(" + far + "px)" }, { transform: "none" }], { delay: 420, duration: 1500, easing: "cubic-bezier(.12,.62,.28,1)" });
        if (ball && !puck) anim(ball.firstChild, [{ transform: "rotate(" + far * 0.9 + "deg)" }, { transform: "none" }], { delay: 420, duration: 1500, easing: "cubic-bezier(.12,.62,.28,1)" });
        after(1950, finish); return;
      }
      var hit = best || kind === "perfect" ? 820 : 640, big = best || kind !== "fair";
      el.classList.add("rz-dark"); sound("horn");
      anim($(".rz-shadow"), [{ opacity: 0, transform: "scale(1.7)" }, { opacity: 0.85, transform: "scale(1)" }], { delay: hit - 300, duration: 300, easing: "ease-in", fill: "none" });
      anim(cvN, [{ opacity: 0, transform: "translateY(-46%) scale(1.75)" }, { opacity: 1, offset: 0.12 }, { opacity: 1, transform: "none" }], { delay: hit - 230, duration: 230, easing: "cubic-bezier(.6,0,.95,.5)" });
      after(hit, function () {
        el.classList.add("rz-lit"); el.classList.remove("rz-dark", "rz-wait"); sound("thunk"); dust(big ? 84 : 48, big ? 1.5 : 1); cvO.style.opacity = 0;
        var d = big ? 13 : 8; anim($(".rz-shake"), [0, d, -d * 0.55, d * 0.3, -d * 0.12, 0].map(function (v) { return { transform: "translateY(" + v + "px)" }; }), { duration: 340, easing: "ease-out" });
        anim(cvN, [{ transform: "scale(1.035,.95)" }, { transform: "scale(.995,1.012)", offset: 0.5 }, { transform: "none" }], { duration: 230, easing: "ease-out" });
        [].forEach.call(el.querySelectorAll(".rz-bank"), function (b, i) { anim(b, [{ opacity: 0.8 }, { opacity: 0.2, offset: 0.3 }, { opacity: 0.7, offset: 0.45 }, { opacity: 0 }], { delay: 60 + i * 110, duration: 190, easing: "steps(5)" }); });
        if (up) { flashes(kind === "perfect" ? 46 : best ? 26 : 14); if (kind === "great" && !best) after(2600, function () { el.classList.add("rz-sit"); }); }
      });
      if (best || kind === "perfect") after(hit + 420, function () { sound("best"); });
      if (best) {
        anim($(".rz-banner"), [{ transform: "rotate(-3.5deg)" }, { transform: "rotate(2.4deg)", offset: 0.35 }, { transform: "rotate(-1.3deg)", offset: 0.65 }, { transform: "none" }], { delay: hit + 330, duration: 1900, easing: "ease-in-out" });
        anim($(".rz-cloth"), [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], { delay: hit + 330, duration: 460, easing: "cubic-bezier(.35,0,.6,1)" });
      }
      after(hit + (up ? 3400 : 900), finish);
    }

    // focus goes to the result once; a restored page keeps the reader's place
    if (!o.restored) { try { head.focus({ preventScroll: true }); } catch (e) { head.focus(); } var r = el.getBoundingClientRect(); if (r.top < -4 || r.top > innerHeight * 0.4) el.scrollIntoView({ block: "start" }); }
    if (play) el.classList.add("rz-wait"); else { done = true; el.classList.add("rz-lit"); if (kind === "great" && !best) el.classList.add("rz-sit"); }

    var fonts = window.EBKLooks ? window.EBKLooks.ready : Promise.resolve(), started = false;
    function go() { if (gone || started) return; started = true; paint(); t0 = Date.now(); if (play) run(); }
    Promise.all([image(IMG + sport + ".webp").then(function (i) { plate = i; }), fonts]).then(function () { if (started) { paint(); } else go(); });
    setTimeout(go, 900);   // a slow network never holds the score back
    var RO = window.ResizeObserver ? new ResizeObserver(function () { if (started) paint(); }) : null; if (RO) RO.observe(floor);

    /* ---------- share, save, again ---------- */
    var sb = $(".rz-share"), rb = $(".rz-replay"), vb = $(".rz-save");
    if (sb) sb.onclick = function () {
      try { window.EBKA && EBKA.send("share"); } catch (e) {}
      function copy() {
        function old() { var t = document.createElement("textarea"), ok = false; t.value = o.shareText; t.style.cssText = "position:fixed;top:0;opacity:0"; el.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch (e) {} t.remove(); sb.focus({ preventScroll: true }); say(ok ? "Result copied. Paste it anywhere." : "Copying is blocked in this browser."); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(o.shareText).then(function () { say("Result copied. Paste it anywhere."); }, old); else old();
      }
      if (navigator.share) navigator.share({ text: o.shareText }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
    };
    if (rb) rb.onclick = function () { destroy(); o.onReplay(); };
    vb.onclick = function () {
      vb.setAttribute("aria-busy", "true");
      picture().then(function (c) { c.toBlob(function (b) {
        vb.removeAttribute("aria-busy"); if (!b) return say("This browser can’t make the picture.");
        var a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = "ebk-" + (o.game || "result") + "-" + o.score + ".png"; el.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); say("Picture saved.");
      }, "image/png"); });
    };
    function picture() { return draw(o, { sport: sport, kind: kind, best: best, full: full, head: T.head, up: up }); }
    function destroy() { if (gone) return; finish(); gone = true; if (RO) RO.disconnect(); if (window.EBKFX) EBKFX.clear(); el.remove(); if (live === self) live = null; }
    self = live = { el: el, kind: kind, finish: finish, destroy: destroy, picture: picture };
    return self;
  }

  /* ---------- the picture: 1080 x 1350, same floor, same paint ---------- */
  function wrap(x, t, w) { var out = [], l = ""; t.split(" ").forEach(function (s) { var n = l ? l + " " + s : s; if (l && x.measureText(n).width > w) { out.push(l); l = s; } else l = n; }); out.push(l); return out; }
  function draw(o, r) {
    var W = 1080, H = 1350, fh = 940, F = faces(), tf = textFace();
    return Promise.all([image(IMG + r.sport + ".webp"), r.up ? image(IMG + r.sport + "-up.webp") : null, r.kind === "zero" || r.kind === "miss" ? image(IMG + "ball-" + r.sport + ".webp") : null, window.EBKLooks ? window.EBKLooks.ready : null,
      document.fonts && document.fonts.load ? Promise.all(["600 40px " + tf, '900 40px "Alumni Sans"'].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : null]).then(function (a) {
      var c = canvas(W, H), x = c.getContext("2d"), p = a[0], C = cover(W, fh), g, i; x.fillStyle = INK; x.fillRect(0, 0, W, H);
      if (p) {
        x.drawImage(p, C.x, C.y, PW * C.k, PH * C.k);
        x.save(); x.beginPath(); x.rect(0, fh, W, H - fh); x.clip(); x.translate(0, 2 * fh); x.scale(1, -1); x.drawImage(p, C.x, C.y, PW * C.k, PH * C.k); x.restore();
        if (a[1]) { var s = canvas(PW, 280), y = s.getContext("2d"); y.drawImage(a[1], 0, 0); y.globalCompositeOperation = "destination-in"; g = y.createLinearGradient(0, 0, 0, 280); g.addColorStop(0.5, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); y.fillStyle = g; y.fillRect(0, 0, PW, 280); x.drawImage(s, C.x, C.y, PW * C.k, 280 * C.k); }
      }
      g = x.createRadialGradient(W / 2, fh * 0.68, W * 0.2, W / 2, fh * 0.68, W * 0.85); g.addColorStop(0, "rgba(6,9,8,0)"); g.addColorStop(1, "rgba(6,9,8,.62)"); x.fillStyle = g; x.fillRect(0, 0, W, fh);
      if (dim(r.sport)) { x.fillStyle = "rgba(6,9,8,.30)"; x.fillRect(0, 0, W, fh); }
      var b = lay(x, p, r.sport, stencil(o, r.sport, r.kind, 620), W, fh, 1);
      if (a[2]) { var q = 150, bx = Math.max(q * 0.6, b.left - 20), by = b.bot - q * 0.42; x.save(); x.translate(bx + 10, by + q * 0.40); x.scale(1, 0.3); g = x.createRadialGradient(0, 0, 0, 0, 0, q * 0.55); g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); x.drawImage(a[2], bx - q / 2, by - q * 0.55, q, q); }
      x.fillStyle = "rgba(12,16,14,.88)"; x.fillRect(0, fh, W, H - fh); x.fillStyle = CREAM; x.globalAlpha = 0.92; x.fillRect(0, fh - 5, W, 10); x.globalAlpha = 1;
      if (r.best) cloth(x, W - 292, 0, 212, 262, num(o.score), F);
      // the words: what happened, which game, where to play
      x.textBaseline = "alphabetic"; x.textAlign = "left"; x.fillStyle = CREAM; var fs = 72, L; do { x.font = "400 " + fs + "px " + F.name; L = wrap(x, r.head, W - 128); if (L.length === 2 && /[.] ./.test(r.head)) L = r.head.replace(/([.]) /, "$1\n").split("\n"); fs -= 2; } while (L.length > 2 && fs > 40);
      for (i = 0; i < L.length; i++) x.fillText(L[i], 64, fh + 100 + i * fs * 1.12);
      x.font = "600 36px " + tf; x.fillStyle = "#d9d2c1"; x.fillText(r.full + (o.best > 0 && !r.best && r.kind !== "perfect" ? ". Best so far: " + num(o.best) : ""), 64, fh + 100 + (L.length - 1) * fs * 1.12 + 62);
      x.font = '900 92px "Alumni Sans",Impact,sans-serif'; var yb = H - 58, wx = 64; ["E", "B", "K"].forEach(function (t, j) { var m = x.measureText(t).width; if (j === 1) { x.fillStyle = GREEN; x.beginPath(); x.arc(wx + 40, yb - 31, 40, 0, 7); x.fill(); x.fillStyle = INK; x.fillText(t, wx + 40 - m / 2, yb); wx += 86; } else { x.fillStyle = CREAM; x.fillText(t, wx, yb); wx += m + 6; } });
      x.textAlign = "right"; x.font = "600 34px " + tf; x.fillStyle = CREAM; x.fillText(SITE, W - 64, yb - 8);
      return c;
    });
  }
  function cloth(x, l, t, w, h, n, F) {
    var lk = look(), g; x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 26; x.shadowOffsetY = 14; x.fillStyle = CREAM; x.beginPath(); x.moveTo(l, t); x.lineTo(l + w, t); x.lineTo(l + w, t + h); x.lineTo(l + w / 2, t + h + 44); x.lineTo(l, t + h); x.closePath(); x.fill(); x.shadowColor = "transparent"; x.clip();
    x.fillStyle = GREEN; x.beginPath(); x.moveTo(l, t + h - 22); x.lineTo(l + w / 2, t + h + 22); x.lineTo(l + w, t + h - 22); x.lineTo(l + w, t + h + 60); x.lineTo(l, t + h + 60); x.fill();
    g = x.createLinearGradient(l, 0, l + w, 0); [[0, .22], [.12, 0], [.3, .12], [.46, 0], [.66, .13], [.82, 0], [1, .24]].forEach(function (s) { g.addColorStop(s[0], "rgba(40,28,10," + s[1] + ")"); }); x.fillStyle = g; x.fillRect(l, t, w, h + 60);
    x.fillStyle = INK; x.textAlign = "center"; x.font = "400 34px " + F.name; x.fillText("New best", l + w / 2, t + 74); var fs = 150; do { x.font = (F.numW || 400) + " " + fs + "px " + F.num; fs -= 4; } while (x.measureText(n).width > w - 44); x.fillText(n, l + w / 2, t + 74 + 26 + fs * 0.74 + (150 - fs) * 0.3); x.restore();
  }

  var API = window.EBKResult = { NEW_PAGES: true, show: show, next: nextGame, kind: kindOf };
})();
