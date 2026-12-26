/* EBK · /rate/ the tryout: ten questions over six grounds, twelve lamps a question. Logic: quiz-core.js.
   ?seed=x repeats a test (for checks); such a run is not saved.
   ?vs=code is a friend's finished test (EBKQuiz.readChallenge): same ten questions, their marks beside yours. No account.
   The link goes out as /rate/beat/<rating>?vs=code, a small page that carries the score into the chat's preview
   (tools/share_cards.cjs) and hands over to this one. */
(function () {
  "use strict";
  var D = EBKDepth, Q = EBKQuiz, stage = document.getElementById("stage"), band = stage.querySelector(".dp-band"), box = stage.querySelector(".dp-ground"), fan = stage.querySelector(".dp-fan");
  var MOOD = ["", "Open gym", "Preseason", "Game night", "Playoffs", "The final"], HEAT = [0, 0, 1, 2, 3, 4];
  var G = D.ground(box), lamps = null, run = null, asking = null, seedAsked = new URLSearchParams(location.search).get("seed"), ready = false, vs = null, stale = false, vsAsked = new URLSearchParams(location.search).get("vs");

  function get() {
    D.load("/data/quiz-bank.json").then(function (j) { Q.useBank(j); ready = true; if (vsAsked) { vs = Q.readChallenge(vsAsked); stale = !vs || !!vs.stale; if (stale) vs = null; } start(); }, function () { fan.hidden = false; band.style.visibility = ""; D.fail(band, "The questions didn’t load.", function () { band.querySelector("button").setAttribute("aria-busy", "true"); get(); }); });
  }
  function start() {
    var old = Q.loadRate(), last = old.runs[old.runs.length - 1];
    var had = old.n ? "Your best is " + old.best + ", " + Q.tierOf(old.best).name + "." + (last && last.r !== old.best ? " Last time, " + last.r + "." : "") : "It ends in a rating out of 100.";
    var title = "Rate my ball knowledge", how = "Ten questions on six grounds. They start easy and end hard, and harder ones count for more. Each gives you twelve seconds, one lamp at a time.", go = old.n ? "Go again" : "Start the tryout";
    if (stale) had = "The questions behind that link have changed since it was sent, so these ten are new.";
    if (vs) {
      var f = vs.result, mine = seen(vs.seed);
      if (mine && mine.r === f.rating) { title = "This one is yours"; how = "You got " + f.rating + " on these ten. Send the link to a friend and they get the same questions, or play ten new ones."; go = "Play ten new ones"; vs = null; }
      else {
        title = "Your friend got " + f.rating + ". Beat it."; go = "Take them on";
        how = "You get the same ten questions they had, on six grounds. They start easy and end hard, and harder ones count for more. " + (vs.clock ? "Twelve seconds each, one lamp at a time." : "They played without the clock.");
        had = f.right + " of 10 right, " + f.tier.name + "." + (mine ? " You have seen these ten before, so this run isn’t saved." : "");
      }
    }
    stage.classList.remove("dp-over", "dp-play"); band.className = "dp-band dp-start"; band.style.visibility = "";
    band.innerHTML = '<div class="dp-say"><h1>' + D.esc(title) + '</h1><p>' + D.esc(how) + '</p><p class="dp-had">' + D.esc(had) + '</p></div><div class="dp-do"><button type="button" class="btn-main" data-go data-stub="Tryout">' + go + '</button><button type="button" class="link-quiet" data-slow>Play without the clock</button></div>';
    D.dress(band); band.querySelector("[data-go]").onclick = function () { begin(true); }; band.querySelector("[data-slow]").onclick = function () { begin(false); };
  }
  function seen(seed) { return Q.loadRate().runs.filter(function (x) { return x.seed === seed; })[0]; }
  function count(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function begin(clock) {
    var seed = seedAsked || (vs ? vs.seed : Q.newSeed()); count("start"); run = { vs: vs, again: !!seen(seed), seed: seed, test: Q.buildRating(seed), i: 0, got: [], list: [], clock: clock };
    fan.hidden = true; stage.classList.add("dp-play"); if (lamps) lamps.el.remove(); lamps = clock ? D.lamps(stage, Q.SECONDS) : null; D.sound("whistle"); put();
  }
  function heatOf(i) { return i === 9 ? 5 : HEAT[run.test.questions[i].d]; }
  function put() {
    var i = run.i, q = run.test.questions[i], next = run.test.questions[i + 1];
    G.set(q.sport, { tee: false, heat: heatOf(i), under: 1 }).heat(heatOf(i));
    stage.setAttribute("data-d", q.d);
    asking = D.ask({
      band: band, floor: G.floor, q: q, list: run.list, total: 10, mood: MOOD[q.d], seconds: run.clock ? Q.SECONDS : 0, lamps: lamps, last: i === 9,
      done: function (pick, ms) { var g = Q.grade(q, pick, run.clock ? ms : null); run.got.push(g); run.list.push(g.ok); band.querySelector(".dp-marks").outerHTML = D.marks(run.list, 10); if (run.vs) band.querySelector(".dp-told").insertAdjacentHTML("beforeend", ' <span class="nb">' + (run.vs.list[i] ? "They got it." : "They missed it.") + "</span>"); },
      next: function () { run.i++; if (run.i < 10) put(); else reveal(); },
    });
    setTimeout(function () { if (!run || run.i !== i) return; if (!next) G.preload("nfl", { tee: false, camera: "top", heat: 0 }); else if (next.sport !== q.sport) G.preload(next.sport, { tee: false, heat: heatOf(i + 1), under: 1 }); }, 1100);
  }

  /* The verdict. The field is the scale: the ball runs up it from 0 and the line of every tier it crosses
     lights. It stops where you stopped. Then the lights go and the number lands (EBKResult). */
  function reveal() {
    var r = Q.scoreRating(run.got), f, done = false, t = 0, loop = null, lit = -1; stage.classList.remove("dp-play"); if (lamps) { lamps.el.remove(); lamps = null; }
    band.className = "dp-band dp-climb"; band.innerHTML = '<p class="dp-tier" aria-hidden="true"></p>'; stage.removeAttribute("data-d");
    f = G.set("nfl", { tee: false, camera: "top", heat: 0 }); f.camera("top", 0).heat(0);
    var tall = stage.clientWidth / stage.clientHeight < 0.85, X = tall ? 2.6 : 5.0, Z0 = tall ? -3.6 : -4.6, Z1 = tall ? -13.4 : -12.6;
    function z(n) { return Z0 + (Z1 - Z0) * n / 100; }
    function paint(k) {
      var fd = getComputedStyle(document.documentElement).getPropertyValue("--font-display");
      f.text(function (c, px, pz, q) {
        Q.TIERS.forEach(function (T, i) {
          var on = i <= k, y = pz(z(T.min)), s = (tall ? 0.46 : 0.52) * q; c.fillStyle = on ? "#3ddc97" : "#f3ead6"; c.globalAlpha = on ? 1 : 0.8; if (i) c.fillRect(px(-X), y - 0.05 * q, 2 * X * q, 0.10 * q);
          c.font = "400 " + s + "px " + fd; c.lineJoin = "round"; c.lineWidth = s * 0.2; c.strokeStyle = "#0c1613"; c.textBaseline = "alphabetic"; c.globalAlpha = 1;
          c.textAlign = "left"; var w = T.name; c.strokeText(w, px(-X + 0.1), y - 0.14 * q); c.fillText(w, px(-X + 0.1), y - 0.14 * q);
          c.textAlign = "right"; c.strokeText(T.min, px(X - 0.1), y - 0.14 * q); c.fillText(T.min, px(X - 0.1), y - 0.14 * q);
        });
      }, { rect: [-X, Z1 - 1.2, 2 * X, Z0 - Z1 + 1.6] });
    }
    function end() { if (done) return; done = true; if (loop) loop.stop(); document.removeEventListener("pointerdown", end); document.removeEventListener("keydown", end); result(r); }
    if (!D.moves() || !window.EBKMotion.loop) return result(r);
    paint(-1); setTimeout(function () { document.addEventListener("pointerdown", end); document.addEventListener("keydown", end); }, 400);
    var dur = 1.1 + r.rating * 0.022, say = band.querySelector(".dp-tier"); D.sound("horn");
    loop = EBKMotion.loop(function (dt) {
      t += dt; var k = Math.max(0, Math.min(1, (t - 0.6) / dur)), n = r.rating * (1 - Math.pow(1 - k, 2.2)), at = Q.tierOf(n).index;
      f.ball.to(0, z(n)); if (at !== lit && t > 0.6) { lit = at; paint(at); say.textContent = Q.TIERS[at].name; if (at) { D.sound(at > 2 ? "correct" : "thunk"); f.heat(at); } }
      if (t > 0.6 + dur + 0.9) end();
    }, stage);
    if (!loop) end();
  }
  function result(r) {
    var kept = run.clock && !seedAsked && !run.again, seed = run.seed, code = Q.challengeCode(seed, run.list, run.clock), F = run.vs && run.vs.result, line = r.tier.name + ".", old = Q.loadRate(), s = kept ? Q.saveRate(r, run.seed) : { best: Math.max(old.best || 0, r.rating), isBest: false }, w = r.weakest;
    var note = r.right + "\u00a0of\u00a0" + r.of + " right." + (w ? " Your weakest ground was " + (w.sport === "cfb" ? "college football" : w.sport === "soccer" ? "the Premier League" : "the " + w.name) + ", " + w.right + "\u00a0of\u00a0" + w.of + "." : "") + (r.tier.next ? " " + r.tier.toNext + " more and you’re " + (r.tier.next === "Elite" ? "" : r.tier.next === "All-Star" ? "an " : "a ") + r.tier.next + "." : "") + (run.clock ? "" : " No clock, so this one isn’t saved.");
    if (F) { line = r.rating > F.rating ? "You win, " + r.rating + " to " + F.rating + "." : r.rating < F.rating ? "They hold on, " + F.rating + " to " + r.rating + "." : "Dead level at " + r.rating + "."; note = duel(run.vs.list, run.list) + " Your " + r.rating + " makes you " + (/^(E|A)/.test(r.tier.name) ? "an " : "a ") + r.tier.name + "."; }
    count("finish"); vs = null; if (vsAsked) { vsAsked = null; try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    D.over(stage, { game: "rate", score: r.rating, max: 100, best: s.best, isBest: kept && s.isBest, prev: old.best || 0, line: line, note: note, gameName: "Ball Knowledge Rating",
      shareLabel: F ? "Send yours back" : "Challenge a friend",
      shareText: "EBK Ball Knowledge Rating: " + r.rating + " of 100, " + r.tier.name + "\n" + run.list.map(function (ok) { return ok ? "🟩" : "⬛"; }).join("") + "\nSame ten questions for you. Beat it:\nhttps://eliteballknowledge.web.app/rate/beat/" + r.rating + "?vs=" + code + "&utm_source=challenge", onReplay: function () { var c = run.clock; stage.classList.remove("dp-over"); begin(c); } });
    var hold = stage.querySelector(".dp-climb"); if (hold) hold.innerHTML = "";
  }
  /* Where the two of you parted, by question number. */
  function nums(a) { return (a.length > 1 ? "numbers " : "number ") + (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0]); }
  function duel(them, me) {
    var up = [], down = []; me.forEach(function (ok, i) { if (ok && !them[i]) up.push(i + 1); if (!ok && them[i]) down.push(i + 1); });
    if (!up.length && !down.length) return "You got the same ones right and the same ones wrong.";
    return (up.length ? "You got " + nums(up) + ", which they missed." : "") + (up.length && down.length ? " " : "") + (down.length ? "They got " + nums(down) + ", which you missed." : "");
  }
  get();
})();
