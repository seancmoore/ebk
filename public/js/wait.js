/* EBK · The Longer Wait (/nfl, /mlb, /nhl, /nba and /cfb/longer-wait): two clubs, two trophy cases. Pick the one that has gone longer without a playoff win, a
   playoff game or a Super Bowl win; then a cobweb grows in each case, one ring for every season that went by. Three misses end the run.
   Data: #wt-data in the page (tools/build_playoffs.cjs): now = the newest season, v = the day it was counted to,
   t = [club, name, wait for a win, its line, wait for a playoff game, its line, wait for a Super Bowl (-1 = never won one), its line, page].
   MLB, the NHL and the NBA (tools/build_titles.cjs) add s: the club table, the unit, the questions and the pages; without it, it is the NFL.
   College football (tools/build_cfb_champions.cjs) asks for ranked, top ten and No. 1 finishes; school: its names take no "the".
   ?vs=<run>.<score>.<v> brings a friend the same questions in the same order. Saved: ebk_wait_best. */
(function () {
  "use strict";
  var root = document.getElementById("wt"); if (!root) return;
  var D = JSON.parse(document.getElementById("wt-data").textContent), S = D.s || {}, UNIT = S.unit || "season", CLUBS = window[S.key || "NFL"], PAGE = S.page || "/nfl/playoffs", LIVES = 3, BEST = "ebk_wait_best" + (S.key ? "_" + S.key.toLowerCase() : ""), $ = function (s) { return root.querySelector(s); };
  var pair = $(".wt-pair"), ask = $(".wt-ask"), say = $(".cg-say"), pins = $(".cg-pins"), tally = $(".cg-n"), next = $(".cg-next"), motion = document.documentElement.classList.contains("motion-on"), run = null, busy = true;
  var ASK = S.ask || ["Who has gone longer without a playoff win?", "Who has gone longer without a playoff game?", "Who has gone longer without winning the Super Bowl?"], SHORT = S.short || ["a playoff win", "a playoff game", "a Super Bowl win"];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function best(v) { try { if (v != null) localStorage.setItem(BEST, v); return +localStorage.getItem(BEST) || 0; } catch (e) { return 0; } }
  var vs = /[?&]vs=([a-z0-9]{1,8})\.(\d{1,3})(?:\.(\d{6}))?\b/.exec(location.search), friend = vs ? { seed: vs[1], n: +vs[2], same: vs[3] === D.v } : null;

  /* ---------- the web: spokes from the top corner, threads that sag between them ---------- */
  var MOST = Math.max.apply(null, D.t.map(function (t) { return Math.max(t[2], t[4], t[6]); })), FULL = Math.max(60, MOST + 2), STEP = Math.min(4.6, 276 / FULL);
  function web(n, side) {
    var rings = n < 0 ? FULL : n, far = 16 + rings * STEP, out = "", spokes = [0, 19, 37, 54, 72, 90], pt = function (a, r) { a = a * Math.PI / 180; return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1); };
    if (!rings) return "";
    for (var i = 0; i < spokes.length; i++) out += '<path class="sp" d="M0 0L' + pt(spokes[i], far + 9) + '"/>';
    for (var k = 1; k <= rings; k++) { var r = 16 + k * STEP, d = "M" + pt(0, r); for (var j = 1; j < spokes.length; j++) d += "Q" + pt((spokes[j - 1] + spokes[j]) / 2, r * .9) + " " + pt(spokes[j], r); out += '<path pathLength="1" style="--k:' + (k / rings).toFixed(3) + '" d="' + d + '"/>'; }
    return '<svg class="wt-web" viewBox="0 0 300 300" preserveAspectRatio="' + (side ? "xMax" : "xMin") + 'YMin meet" aria-hidden="true"><g' + (side ? ' transform="matrix(-1 0 0 1 300 0)"' : "") + ">" + out + "</g></svg>";
  }
  var SPIDER = '<svg class="wt-spider" viewBox="0 0 40 140" aria-hidden="true"><path d="M20 0V104" stroke="#f3ead6" stroke-opacity=".6" stroke-width="1"/><g fill="none" stroke="#120d08" stroke-width="2" stroke-linecap="round"><path d="M16 112Q8 104 4 110M15 116Q6 113 2 120M15 120Q7 122 5 130M24 112Q32 104 36 110M25 116Q34 113 38 120M25 120Q33 122 35 130"/></g><ellipse cx="20" cy="119" rx="7.500" ry="9" fill="#120d08"/><circle cx="20" cy="108" r="4.500" fill="#120d08"/><path d="M17 118l3-3 3 3-3 5z" fill="#e9b949"/></svg>';
  function box(t, i, tag) { return "<" + tag + (tag === "button" ? ' type="button" data-i="' + i + '"' : "") + ' class="wt-case" style="--i:' + i + '"><span class="wt-glass"><span class="wt-disc"><img src="' + esc(CLUBS.logo(t[0])) + '" alt="" width="150" height="150"></span><span class="wt-shelf"></span><span class="wt-hold"></span><span class="wt-shine"></span></span><span class="wt-plate"><b>' + esc(t[1]) + '</b><span class="wt-got"></span></span></' + tag + ">"; }

  /* ---------- the run: always the same for the same seed ---------- */
  function begin(seed) {
    var rnd = EBKQuiz.rng("wait-" + seed), met = {}, kinds = [], before = [];
    run = { seed: seed, n: 0, lost: 0, log: [], next: function () {
      var i = run.log.length, low = i < 3 ? 10 : i < 7 ? 6 : i < 12 ? 3 : i < 18 ? 2 : 1, high = i < 7 ? 99 : i < 12 ? 20 : i < 18 ? 9 : 4;
      if (!kinds.length) kinds = EBKQuiz.shuffle([0, 1, 2], rnd);
      var k = kinds.pop(), all = [], wait = function (t) { var w = t[2 + k * 2]; return w < 0 ? 99 : w; };
      for (var widen = 0; !all.length && widen < 4; widen++) D.t.forEach(function (a, x) { D.t.forEach(function (b, y) {
        var g = wait(a) - wait(b); if (g < Math.max(1, low - widen * 3) || g > high + widen * 30 || met[k + "." + x + "." + y] || (widen < 2 && (before.indexOf(x) >= 0 || before.indexOf(y) >= 0))) return; all.push([x, y]);
      }); });
      if (!all.length) return null;
      var p = all[Math.floor(rnd() * all.length)], flip = rnd() < .5; met[k + "." + p[0] + "." + p[1]] = 1; before = p;
      return { k: k, two: flip ? [p[1], p[0]] : p, right: flip ? 1 : 0 };
    } };
  }
  function start(seed) { begin(seed); root.className = "cg wt is-on"; $(".cg-end").hidden = true; keys(); count(); send("start"); deal(); if (window.scrollY > 40) window.scrollTo(0, 0); }
  function keys() { pins.innerHTML = [0, 1, 2].map(function (i) { return "<i" + (i < run.lost ? ' class="is-out"' : "") + "></i>"; }).join("") + '<span class="sr">' + (LIVES - run.lost) + " misses left</span>"; }
  function count() { tally.innerHTML = "<b>" + run.n + "</b> right" + (friend && friend.seed === run.seed ? ", your friend had " + friend.n : best() ? ", best " + best() : ""); }
  function deal() {
    var q = run.q = run.next(); if (!q) return end();
    ask.textContent = ASK[q.k]; say.textContent = ""; next.hidden = true; pair.innerHTML = q.two.map(function (x, i) { return box(D.t[x], i, "button"); }).join(""); busy = false;
    pair.querySelectorAll("img").forEach(function (m) { m.onerror = function () { m.remove(); }; });
  }
  function fill(el, t, k, side) {
    var n = t[2 + k * 2], got = el.querySelector(".wt-got"); el.querySelector(".wt-hold").innerHTML = web(n, side);
    got.innerHTML = "<em>" + (n < 0 ? "Never" : n === 0 ? "No wait" : '<span class="wt-num">' + n + "</span> " + UNIT + (n === 1 ? "" : "s")) + "</em><i>" + esc(t[3 + k * 2]) + "</i>";
    var num = got.querySelector(".wt-num"), t0 = 0; if (!motion || !num || n < 2) return;
    num.textContent = 1; requestAnimationFrame(function tick(at) { t0 = t0 || at; var p = Math.min(1, (at - t0) / 1100); num.textContent = Math.max(1, Math.round(p * n)); if (p < 1) requestAnimationFrame(tick); });
  }
  function answer(btn) {
    if (busy || !run || !btn) return; busy = true;
    var q = run.q, said = +btn.dataset.i, ok = said === q.right, long = D.t[q.two[q.right]], cases = pair.querySelectorAll("button"); run.log.push({ q: q, ok: ok });
    cases.forEach(function (b, i) { b.disabled = true; b.classList.add(i === q.right ? "is-long" : "is-short"); if (i === said) b.classList.add(ok ? "is-yes" : "is-no"); fill(b, D.t[q.two[i]], q.k, i); });
    cases[q.right].querySelector(".wt-glass").insertAdjacentHTML("beforeend", SPIDER);
    say.innerHTML = (ok ? "Yes" : "No") + (S.school ? ", <b>" : ", the <b>") + esc(long[1]) + (S.school ? "</b> has" : "</b> have") + " waited longer."; if (ok) run.n++; else { run.lost++; keys(); } sound(ok ? "correct" : "wrong"); count();
    var over = run.lost >= LIVES; next.hidden = false; next.textContent = over ? "See how you did" : "Next two"; next.onclick = over ? end : deal; next.focus({ preventScroll: true });
    var low = next.getBoundingClientRect().bottom - window.innerHeight; if (low > 0) window.scrollBy({ top: low + 14, behavior: motion ? "smooth" : "auto" });
  }

  function end() {
    busy = true; var n = run.n, top = best(), rec = n > top, won = friend && friend.seed === run.seed, missed = run.log.filter(function (x) { return !x.ok; }); if (rec) best(n);
    send("finish"); sound(rec ? "best" : "over"); root.className = "cg wt is-end"; var out = $(".cg-end"); out.hidden = false;
    var head = won ? n > friend.n ? "You beat your friend, " + n + " to " + friend.n : n === friend.n ? "All square at " + n : "Your friend keeps it, " + friend.n + " to " + n : n + " right";
    var note = rec && top ? "Your best yet. It was " + top + "." : rec ? "That is the number to beat." : n === top && n ? "Level with your best." : top ? "Your best is " + top + "." : "The first few have the widest gaps. Go again.";
    var gap = function (a, b, k) { var x = a[2 + k * 2], y = b[2 + k * 2]; return (x < 0 ? S.never ? S.never[k] : "Never won the Super Bowl" : x + " " + UNIT + (x === 1 ? "" : "s") + " without " + SHORT[k]) + ", against " + y; };
    out.innerHTML = "<h2>" + head + "</h2><p>" + note + '</p><div class="cg-acts"><button type="button" class="ga-go cg-send">Send it to a friend</button><button type="button" class="cg-again">Go again</button></div><p class="cg-said" role="status"></p>' +
      (missed.length ? '<h3>The ones that got away</h3><ul class="cg-miss">' + missed.map(function (x) { var a = D.t[x.q.two[x.q.right]], b = D.t[x.q.two[1 - x.q.right]], k = x.q.k; return '<li><b><a href="' + PAGE + "/" + a[8] + '">' + esc(a[1]) + "</a>, not " + (S.school ? "" : "the ") + esc(b[1]) + "</b><span>" + gap(a, b, k) + "</span></li>"; }).join("") + "</ul>" : "") +
      '<p class="cg-more"><a href="' + PAGE + '">' + (S.all || "When did every team last win a playoff game?") + '</a></p>';
    out.querySelector(".cg-again").onclick = function () { friend = null; start(seed()); }; out.querySelector(".cg-send").onclick = share; out.querySelector("h2").tabIndex = -1; out.querySelector("h2").focus({ preventScroll: true }); window.scrollTo(0, 0);
  }
  function share() {
    var sq = run.log.map(function (x) { return x.ok ? "🟩" : "🟥"; }), text = "The Longer Wait, " + (S.label || S.key || "NFL") + ": " + run.n + " right before my third miss.\n" + (sq.length > 30 ? sq.slice(0, 30).join("") + " +" + (sq.length - 30) : sq.join("")) + "\nSame teams, your turn: " + location.origin + location.pathname + "?vs=" + run.seed + "." + run.n + "." + D.v + "&utm_source=challenge";
    var out = root.querySelector(".cg-said"), no = function () { out.textContent = "Copying is blocked here. The address of this page works too."; }, copy = function () { try { navigator.clipboard.writeText(text).then(function () { out.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } };
    send("share"); if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  function seed() { return Math.floor(Math.random() * 2176782336).toString(36); }

  pair.addEventListener("click", function (e) { answer(e.target.closest("button")); });
  document.addEventListener("keydown", function (e) { var i = { 1: 0, 2: 1, ArrowLeft: 0, ArrowRight: 1 }[e.key]; if (i == null || busy || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); answer(pair.querySelectorAll("button")[i]); });
  // before the run: the longest and the shortest wait for a win, webs and all
  var by = D.t.slice().sort(function (a, b) { return b[2] - a[2]; }), show = $(".wt-show"), two = [by[0], by[by.length - 1]];
  show.innerHTML = two.map(function (t, i) { return box(t, i, "div"); }).join(""); show.querySelectorAll(".wt-case").forEach(function (el, i) { el.classList.add(i ? "is-short" : "is-long"); fill(el, two[i], 0, i); });
  if (friend) $(".cg-hello").textContent = "A friend got " + friend.n + " right. " + (friend.same ? "You get the same teams in the same order." : S.again || "Playoff games were played since, so your questions differ a little.");
  else if (best()) $(".cg-hello").textContent = "Your best is " + best() + ". New pairs every time.";
  document.getElementById("start-btn").onclick = function () { start(friend ? friend.seed : seed()); };
})();
