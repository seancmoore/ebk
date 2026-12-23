/* EBK · /slate/ today's card, drawn as a play on today's ground: three stops, the ball waits at the one you are on.
   Five Higher or Lower calls are played here; Deep Cut and today's grid on their own pages (their state comes from
   EBKDaily, so a leg finished elsewhere shows as done). Logic: quiz-core.js. */
(function () {
  "use strict";
  var D = EBKDepth, Q = EBKQuiz, stage = document.getElementById("stage"), band = stage.querySelector(".dp-band"), box = stage.querySelector(".dp-ground");
  var G = D.ground(box), date, slate, saved, legs, clock = 0, asking = null;

  function get() { D.load("/data/quiz-bank.json").then(function (j) { Q.useBank(j); begin(); }, function () { G.set("nba", { heat: 0 }); D.fail(band, "Today’s slate didn’t load.", function () { band.querySelector("button").setAttribute("aria-busy", "true"); get(); }); }); }
  function begin() {
    date = Q.etDate(); slate = Q.buildSlate(date); saved = Q.loadSlate(date); legs = Q.readLegs(date); stage.classList.remove("dp-over"); var r = stage.querySelector(".rz"); if (r) r.remove();
    var s = Q.saveSlate(slate, saved.picks, legs); D.watchDay(function () { if (!stage.classList.contains("dp-play")) begin(); else stage.setAttribute("data-new", ""); });
    if (s.done) { if (saved.seen) return over(s, true); hub(); setTimeout(function () { over(s, false); }, D.moves() ? 900 : 0); return; }
    hub();
  }
  function refresh() { legs = Q.readLegs(date); saved = Q.loadSlate(date); return Q.saveSlate(slate, saved.picks, legs); }

  var STATE = { none: "Not played yet", partial: "Started, not finished", done: "" };
  function stops(s) {
    var L = legs || saved.legs || { deepCut: { state: "none" }, grid: { state: "none" } }, n = saved.picks.length, dc = L.deepCut, g = L.grid;
    return [
      { name: "Five calls", done: s.legs.hl, pts: s.hl, of: 40, text: s.legs.hl ? s.hlRight + " of 5 right" : n ? n + " of 5 called" : "Higher or lower, five sports", go: n ? "Carry on" : "Make your five calls" },
      { name: "Deep Cut", done: s.legs.deepCut, pts: s.deepCut, of: 30, text: s.legs.deepCut ? (dc.win ? "Solved in " + dc.guesses : "Not solved") : STATE[dc.state] || STATE.none, go: "Play Deep Cut", href: "/deep-cut" },
      { name: slate.grid.sportName + " Grid", done: s.legs.grid, pts: s.grid, of: 30, text: s.legs.grid ? g.squares + " of 9 squares" : STATE[g.state] || STATE.none, go: "Play today’s grid", href: slate.grid.href },
    ];
  }
  function left() { var m = Math.max(1, Math.ceil(Q.msToReset() / 6e4)); return (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + "m"; }
  function streakText() { var k = Q.readStreak(), n = k && k.days || 0; return "Your streak counts today’s grid only" + (n ? ". It stands at " + n + (n === 1 ? " day." : " days.") : "."); }

  function hub() {
    var s = refresh(), P = stops(s), at = P.findIndex(function (p) { return !p.done; });
    stage.classList.remove("dp-play"); band.className = "dp-band dp-hub";
    band.innerHTML = '<div class="dp-say"><h1 tabindex="-1">' + D.dayName(date) + "’s slate</h1><p>Three stops, one score. " + D.esc(streakText()) + '</p></div><p class="sl-total"><b class="lk-num">' + s.total + "</b> of 100<span>New slate in <span data-left>" + left() + "</span></span></p>" +
      '<ol class="sl-stops">' + P.map(function (p, i) {
        var now = i === at, act = now ? (p.href ? '<a class="btn-main" data-stub="Stop ' + (i + 1) + '" href="' + p.href + '">' + p.go + "</a>" : '<button type="button" class="btn-main" data-calls data-stub="Stop 1">' + p.go + "</button>") : p.done ? "" : p.href ? '<a class="link-quiet" href="' + p.href + '">Go here first</a>' : '<button type="button" class="link-quiet" data-calls>' + p.go + "</button>";
        return '<li class="' + (p.done ? "done" : now ? "now" : "") + '"><h2>' + (p.done ? D.TICK : "") + D.esc(p.name) + (p.done ? '<span class="sr">, done</span>' : "") + "</h2><p>" + D.esc(p.text) + " <b>" + (p.done ? p.pts + " of " + p.of : "worth " + p.of) + "</b></p>" + act + "</li>";
      }).join("") + "</ol>";
    D.dress(band); [].forEach.call(band.querySelectorAll("[data-calls]"), function (b) { b.onclick = calls; });
    clearInterval(clock); clock = setInterval(function () { var e = band.querySelector("[data-left]"); if (e) e.textContent = left(); else clearInterval(clock); }, 10000);
    board(P, at);
  }
  /* the play on the ground: rings joined by a route, points in the finished ones, the ball at yours */
  function board(P, at) {
    var tall = stage.clientWidth / stage.clientHeight < 0.85, sp = slate.grid.sport, f = G.set(sp, { heat: Math.max(0, P.filter(function (p) { return p.done; }).length), camera: "top", shift: [0, tall ? 0.52 : 0.42] });
    var ink = "#0c1613", line = sp === "nhl" ? ink : "#f3ead6", R = tall ? 0.62 : 0.98, S = tall ? [[-1.6, -9.3], [0, -7.6], [1.6, -9.3]] : [[-4.6, -8.2], [0, -6.9], [4.6, -8.2]], X0 = tall ? -2.5 : -6, W = tall ? 5 : 12;
    function draw() {
      var F = (window.EBKLooks && EBKLooks.floor) || { num: "Arial", numW: 800, name: "Arial" };
      f.text(function (c, X, Z, q) {
        c.lineCap = "round"; c.lineJoin = "round";
        function route(col, w, dash) { c.strokeStyle = col; c.lineWidth = w * q; c.setLineDash(dash ? [0.34 * q, 0.26 * q] : []); c.beginPath();
          for (var i = 0; i < 2; i++) { var a = S[i], b = S[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uz = (b[1] - a[1]) / d, g = R + 0.22; c.moveTo(X(a[0] + ux * g), Z(a[1] + uz * g)); c.quadraticCurveTo(X((a[0] + b[0]) / 2), Z((a[1] + b[1]) / 2 - (tall ? 0.35 : 0.7) * (i ? -1 : 1) * -1), X(b[0] - ux * g), Z(b[1] - uz * g)); }
          c.stroke(); c.setLineDash([]); }
        if (line !== ink) route(ink, 0.24, true); route(line, 0.13, true);
        S.forEach(function (p, i) {
          var st = P[i], x = X(p[0]), y = Z(p[1]), r = R * q, on = i === at;
          c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = st.done ? ink : "rgba(12,22,19,.30)"; if (sp !== "nhl" || st.done) c.fill();
          if (line !== ink) { c.strokeStyle = ink; c.lineWidth = 0.27 * q; c.stroke(); } c.strokeStyle = on ? "#3ddc97" : line; if (on && sp === "nhl") c.strokeStyle = "#0a6b45"; c.lineWidth = 0.15 * q; if (!st.done && !on) c.setLineDash([0.36 * q, 0.22 * q]); c.stroke(); c.setLineDash([]);
          if (on) return; var t = st.done ? String(st.pts) : String(i + 1), fs = R * (t.length > 1 ? 1.05 : 1.3) * q; c.font = (F.numW || 400) + " " + fs + "px " + F.num; c.textAlign = "center"; c.textBaseline = "alphabetic"; var m = c.measureText(t); c.fillStyle = st.done ? "#f3ead6" : line; c.fillText(t, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
        });
      }, { rect: [X0, -11.2, W, 6.4] });
    }
    draw(); if (window.EBKLooks) EBKLooks.ready.then(draw);
    if (at >= 0) f.ball.to(S[at][0], S[at][1]); else f.ball.to(0, -9.4);
  }

  function calls() {
    stage.classList.add("dp-play"); D.sound("whistle"); clearInterval(clock); put();
  }
  function put() {
    var i = saved.picks.length, q = slate.questions[i], next = slate.questions[i + 1];
    var list = saved.picks.map(function (p, k) { return p === slate.questions[k].ans; });
    G.set(q.sport, { heat: i, under: 1 }).heat(i);
    asking = D.ask({ band: band, floor: G.floor, q: q, call: true, list: list, total: 5, mood: "Call " + (i + 1) + " of 5", last: i === 4,
      done: function (pick) { saved.picks = saved.picks.concat([pick]); Q.saveSlate(slate, saved.picks, Q.readLegs(date)); list.push(pick === q.ans); band.querySelector(".dp-marks").outerHTML = D.marks(list, 5); var n = band.querySelector(".dp-next .lb") || band.querySelector(".dp-next"); if (i === 4) n.textContent = innerWidth < 620 ? "Finish" : "Back to the slate"; else n.textContent = innerWidth < 620 ? "Next" : "Next call"; },
      next: function () { if (saved.picks.length < 5) return put(); var s = refresh(); if (Q.etDate() !== date) return begin(); hub(); if (s.done) setTimeout(function () { over(s, false); }, D.moves() ? 1100 : 0); else band.querySelector("h1").focus({ preventScroll: true }); } });
    if (next) setTimeout(function () { if (saved.picks.length === i) G.preload(next.sport, { heat: i + 1, under: 1 }); }, 1100);
  }
  function over(s, was) {
    var P = stops(s), best = Q.bestSlate(date), L = legs || saved.legs; Q.seeSlate(date); if (!box.firstChild) G.set(slate.grid.sport, { heat: 0 });
    D.over(stage, { game: "slate", sport: slate.grid.sport, score: s.total, max: 100, best: Math.max(best, s.total), isBest: best > 0 && s.total > best, prev: best, restored: was, gameName: "Daily Slate",
      note: "Five calls " + s.hl + ", Deep Cut " + s.deepCut + ", " + P[2].name + " " + s.grid + ". A new slate goes up in " + left() + ".",
      shareText: "EBK Daily Slate · " + D.shortDay(date) + "\n" + s.total + " of 100\nFive calls " + s.hlRight + "/5 · Deep Cut " + (L.deepCut.win ? "in " + L.deepCut.guesses : "missed") + " · " + P[2].name + " " + L.grid.squares + "/9\n\nhttps://eliteballknowledge.web.app/slate?utm_source=share" });
    band.innerHTML = "";
  }
  // back from Deep Cut or the grid through the browser's own Back button
  addEventListener("pageshow", function (e) { if (e.persisted && slate && !stage.classList.contains("dp-play")) begin(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && slate && band.classList.contains("dp-hub") && Q.etDate() === date && JSON.stringify(Q.readLegs(date)) !== JSON.stringify(legs)) begin(); });
  get();
})();
