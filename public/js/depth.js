/* ============================================================
   EBK · what /rate/, /slate/ and /mystery/ share. window.EBKDepth:
     load(url)                 -> Promise(json), gives up after 12 s
     fail(stage, words, again) the load error, on the floor, with one button
     ground(box)               the floor under a page that changes sport: set(), preload(), floor()
     lamps(box, n)             a truss of n lamps: left(k) lights k of them
     ask(opts)                 one question: prompt, answers, clock, right and wrong, next
     watchDay(fn)              fn(newDate) once midnight in New York has passed
     over(stage, opts)         hands the stage to EBKResult
   Needs ebk-motion.js (through ebk-loader.js), looks.js, ebk-surfaces.js, fx.js, ebk-sound.js, quiz-core.js.
   CSS: /css/depth.css.
   ============================================================ */
(function () {
  "use strict";
  var Q = window.EBKQuiz;
  function moves() { return !!(window.EBKMotion && EBKMotion.on); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function dress(n) { if (window.EBKLooks) EBKLooks.dress(n); }
  function sound(n) { if (window.EBKS) EBKS.play(n); }

  function load(url) {
    return new Promise(function (ok, no) {
      var t = setTimeout(function () { no(new Error("slow")); }, 12000);
      fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { clearTimeout(t); ok(j); }, function (e) { clearTimeout(t); no(e); });
    });
  }
  function fail(band, words, again) {
    band.innerHTML = '<div class="dp-say"><h1 tabindex="-1">' + esc(words) + '</h1><p>Check your connection, then try again. Nothing you have played is lost.</p></div><div class="dp-do"><button type="button" class="btn-main" data-stub="Retry">Try again</button></div>';
    dress(band); band.querySelector("button").onclick = again; band.querySelector("h1").focus({ preventScroll: true });
  }

  /* ---------- the ground ---------- */
  var NONE = {}; ["play", "heat", "text", "board", "camera", "light", "lay", "on", "destroy"].forEach(function (k) { NONE[k] = function () { return NONE; }; });
  NONE.ball = { show: function () {}, hide: function () {}, to: function () {}, hop: function () {} };
  function ground(box) {
    var cur = null, next = null, key = 0, late = 0, waiting = null;
    function make(sport, o) {
      if (o && o.under) o = Object.assign({ shift: [0, innerWidth / innerHeight < 0.85 ? 0.42 : 0.34] }, o);   // a question covers the near third
      var e = el("div", "dp-layer"); box.appendChild(e);
      var f = NONE; try { if (window.EBKFloor && EBKFloor.mount) f = EBKFloor.mount(e, Object.assign({ surface: sport }, o || {})); else e.classList.add("floor", "floor--" + sport); } catch (x) { e.classList.add("floor", "floor--" + sport); }
      if ((cur || (o && (o.camera || o.shift))) && moves() && f.on !== NONE.on) { e.classList.add("dp-gl"); f.on("ready", function () { if (!f.live) e.classList.remove("dp-gl"); }); }   // the still is framed differently: no ghost of it
      return { el: e, f: f, sport: sport, k: ++key };
    }
    function drop(l) { if (!l) return; l.f.destroy(); l.el.remove(); }
    return {
      floor: function () { return cur ? cur.f : NONE; }, sport: function () { return cur && cur.sport; },
      // built off screen while this question is being read, so the change itself costs nothing
      preload: function (sport, o) { if (!moves()) return; if (next) drop(next); next = make(sport, o); next.el.classList.add("dp-off"); },
      // the new ground unrolls towards you over the old one
      set: function (sport, o) {
        if (window.EBKLooks && EBKLooks.ball) EBKLooks.ball(sport);          // the ball in the main button
        var n = next && next.sport === sport ? next : make(sport, o), old = cur; if (next && next !== n) drop(next); next = null; cur = n;
        n.el.style.zIndex = n.k; clearTimeout(late);
        if (!old) return n.f;
        if (!moves() || !n.el.animate) { n.el.classList.remove("dp-off"); drop(old); return n.f; }
        // the old ground stays until the new one is drawn (it nearly always is: see preload)
        if (waiting) { drop(old); old = waiting; waiting = null; }
        if (n.f.ready || n.f === NONE) unroll(n, old); else { n.el.classList.add("dp-off"); waiting = old; var go = function () { if (cur !== n || waiting !== old) return; clearTimeout(late); waiting = null; unroll(n, old); }; n.f.on("ready", function () { requestAnimationFrame(go); }); late = setTimeout(go, 2500); }
        return n.f;
      },
    };
    function unroll(n, old) {
        n.el.classList.remove("dp-off"); var roll = el("i", "dp-roll"); roll.style.zIndex = n.k + 1; box.appendChild(roll);
        var t = { duration: 520, easing: "cubic-bezier(.45,0,.25,1)" };
        n.el.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], t);
        roll.animate([{ transform: "translateY(0) scaleY(.35)" }, { transform: "translateY(" + box.clientHeight + "px) scaleY(1.5)" }], t);
        setTimeout(function () { drop(old); roll.remove(); }, 530);
    }
  }

  /* ---------- the lamps ---------- */
  function lamps(box, n, word) {
    var e = el("div", "dp-lamps"), s = ""; e.setAttribute("aria-hidden", "true"); e.style.setProperty("--n", n);
    for (var i = 0; i < n; i++) s += "<i></i>";
    e.innerHTML = '<span class="dp-truss">' + s + '</span><b class="lk-num"></b>' + (word ? "<em>" + esc(word) + "</em>" : ""); box.appendChild(e);
    var L = e.querySelectorAll("i"), num = e.querySelector("b"), was = null;
    function left(k) { if (k === was) return; was = k; for (var i = 0; i < n; i++) L[i].className = i < k ? "" : "out"; num.textContent = k; e.classList.toggle("low", k > 0 && k <= Math.ceil(n / 4)); }
    left(n); return { el: e, left: left, get now() { return was; } };
  }

  /* ---------- one question ---------- */
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13l6 6L21 5"/></svg>', CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  function marks(list, total) {
    var s = ""; for (var i = 0; i < total; i++) s += '<i class="' + (list[i] === true ? "ok" : list[i] === false ? "no" : i === list.length ? "now" : "") + '">' + (list[i] === true ? TICK : list[i] === false ? CROSS : "") + "</i>";
    return '<span class="dp-marks" aria-hidden="true">' + s + "</span>";
  }
  function when(p) { return [p.season, p.team].filter(Boolean).join(" "); }
  function lower(s) { return s.replace(/\b[A-Z](?=[a-z])/g, function (c) { return c.toLowerCase(); }); }     // "Pass TD" -> "pass TD"

  /* o: band, floor(), q, call (true = higher or lower than the season shown), list (results so far), total, mood,
     seconds (0 = no clock), lamps, last, done(pick, ms) called in the same tick as the answer, next() */
  function ask(o) {
    var q = o.q, v = Q.view(q), n = v.options.length, body, ended = false, moved = false, t0 = performance.now(), tick = 0, auto = 0, band = o.band, small = innerWidth < 620;
    var a = v.options[0], b = v.options[1], stat = v.stat ? lower(v.stat.label) : "";
    var head = '<p class="dp-where"><b>' + esc(v.sportName) + "</b> " + esc(o.mood || "") + marks(o.list, o.total) + '<span class="sr">Question ' + (o.list.length + 1) + " of " + o.total + ". " + (o.seconds ? o.seconds + " seconds." : "") + "</span></p>";
    var prompt = o.call ? '<h2 tabindex="-1"><span class="dp-given">' + esc(a.name) + ", " + esc(when(a)) + ': <b class="dp-n">' + esc(a.value) + "</b> " + esc(stat) + (v.counts ? ", " + esc(v.counts) : "") + ".</span> Was " + esc(b.name) + ", " + esc(when(b)) + ", higher or lower?</h2>"
      : '<h2 tabindex="-1">' + esc(v.prompt).replace(/\d{4}-\d\d/g, '<span class="nb">$&</span>') + (v.counts ? ' <span class="dp-given">' + esc(v.counts.charAt(0).toUpperCase() + v.counts.slice(1)) + ".</span>" : "") + "</h2>";
    var line = v.line ? '<dl class="dp-line">' + v.line.map(function (x) { return "<div><dd>" + esc(x.value) + "</dd><dt>" + esc(x.label) + "</dt></div>"; }).join("") + "</dl>" : "";
    if (o.call) body = '<button type="button" class="answer answer--lo" data-i="0"><span class="lb">Lower</span></button><button type="button" class="answer answer--hi" data-i="1"><span class="lb">Higher</span></button>';
    else body = v.options.map(function (p, i) {
      return '<button type="button" class="answer pick" data-i="' + i + '"><span class="lb"><b>' + esc(p.label) + "</b>" + (q.type === "hl" ? "<small>" + esc(when(p)) + "</small>" : "") + '</span><span class="pk-v"></span><span class="pk-m"></span></button>';
    }).join("");
    band.className = "dp-band dp-q" + (o.call ? " dp-call" : "") + (n === 2 ? " dp-two" : " dp-four");
    band.innerHTML = '<div class="dp-say">' + head + prompt + line + '<div class="dp-foot"><p class="dp-hint">' + (o.call ? '<span class="fine">Left arrow for lower, right arrow for higher.</span><span class="touch">Tap one.</span>' : '<span class="fine">Click an answer, or press 1 to ' + n + ".</span><span class=\"touch\">Tap an answer.</span>") + '</p><p class="dp-told" role="status"></p><button type="button" class="btn-second dp-next" hidden>' + (o.last ? (small ? "Finish" : "See how you did") : small ? "Next" : "Next question") + '</button></div></div><div class="dp-picks" role="group" aria-label="Answers">' + body + "</div>";
    dress(band);
    var picks = [].slice.call(band.querySelectorAll(".dp-picks button")), told = band.querySelector(".dp-told"), next = band.querySelector(".dp-next"), hint = band.querySelector(".dp-hint"), h = band.querySelector("h2");
    h.focus({ preventScroll: true });

    function answer(i) {                                   // everything below happens in the same tick as the tap
      if (ended) return; ended = true; clearInterval(tick);
      var ms = Math.round(performance.now() - t0), late = i == null, pick = o.call && !late ? i : i, right = !late && pick === q.ans, win = v.options[q.ans];
      o.floor().play(right ? "right" : "wrong");
      if (window.EBKFX) EBKFX[right ? "right" : "wrong"](null);
      picks.forEach(function (p, k) {
        var ok = k === q.ans, mine = k === i; p.setAttribute("aria-disabled", "true"); p.tabIndex = -1;
        p.classList.toggle("is-right", ok); p.classList.toggle("is-wrong", mine && !ok);
        var val = p.querySelector(".pk-v"), m = p.querySelector(".pk-m");
        if (val && v.options[k].value && q.type !== "team") val.textContent = v.options[k].value;
        if (m && (ok || mine)) m.innerHTML = (ok ? TICK : CROSS) + "<span>" + (ok ? (mine ? "Right" : "Answer") : "Your pick") + "</span>";
      });
      var fact = o.call ? b.name + ", " + b.value + " " + stat + "." : q.type === "hl" ? win.name + ", " + win.value + " to " + v.options[1 - q.ans].value + "." : q.type === "leader" ? win.name + ", " + win.value + " " + stat + "." : win.label + (/\.$/.test(win.label) ? "" : ".");
      told.innerHTML = '<b class="' + (right ? "ok" : "no") + '">' + (right ? TICK + "Right." : CROSS + (late ? "Out of time." : "No.")) + "</b> " + esc(fact);
      hint.hidden = true; next.hidden = false; next.focus({ preventScroll: true });
      o.done(late ? null : pick, ms);
      var t1 = performance.now();
      next.onclick = function () { if (performance.now() - t1 < 260) return; go(); };   // a held Enter must not skip the answer
      setTimeout(function () { if (!moved) document.addEventListener("click", any); }, 320);
      if (right && moves() && !o.last) auto = setTimeout(go, 1700);
    }
    function any(e) { if (e.target.closest("a, .site-header, .menu, .dp-next, .ebk-modal-back")) return; go(); }
    function go() { if (moved) return; moved = true; stop(); o.next(); }
    function keys(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.documentElement.classList.contains("menu-open") || (e.target.closest && e.target.closest("input, textarea, select, .ebk-modal-back"))) return;
      if (ended) { if (e.key === "ArrowRight" && performance.now() - t0 > 260) { e.preventDefault(); } return; }
      var k = o.call ? { ArrowLeft: 0, ArrowDown: 0, ArrowRight: 1, ArrowUp: 1 }[e.key] : "1234".indexOf(e.key);
      if (e.key.length > 1 && !o.call) return; if (k == null || k < 0 || k >= n) return;
      e.preventDefault(); answer(k);
    }
    function stop() { clearInterval(tick); clearTimeout(auto); document.removeEventListener("keydown", keys); document.removeEventListener("click", any); }
    var born = performance.now();                            // the second tap of a double tap is not an answer
    picks.forEach(function (p, i) { p.onclick = function (e) { e.stopPropagation(); if (performance.now() - born > 280) answer(i); }; });
    document.addEventListener("keydown", keys);
    if (o.seconds) {                                       // one lamp a second; the first second is the ground arriving
      var hold = moves() ? 500 : 0; o.lamps.left(o.seconds); t0 += hold;
      tick = setInterval(function () {
        var s = o.seconds - Math.max(0, performance.now() - t0) / 1000, k = Math.max(0, Math.ceil(s));
        if (k !== o.lamps.now) { o.lamps.left(k); if (k <= 3 && k > 0) sound("click"); o.floor().light(0.62 + 0.38 * k / o.seconds); }
        if (s <= 0) answer(null);
      }, 80);
    }
    return { stop: stop, answer: answer };
  }

  var watch = null;
  function watchDay(fn) {
    if (watch) watch(); var d = Q.etDate(), done = false;
    function look() { if (!done && Q.etDate() !== d) { stop(); fn(Q.etDate()); } }
    function stop() { done = true; clearInterval(t); document.removeEventListener("visibilitychange", look); }
    watch = stop;
    var t = setInterval(look, 15000); document.addEventListener("visibilitychange", look); return look;
  }
  function over(stage, o) { stage.classList.add("dp-over"); o.host = stage; return EBKResult.show(o); }
  function dayName(date) { return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }); }
  function shortDay(date) { return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }

  window.EBKDepth = { moves: moves, esc: esc, el: el, dress: dress, sound: sound, load: load, fail: fail, ground: ground, lamps: lamps, marks: marks, ask: ask, watchDay: watchDay, over: over, dayName: dayName, shortDay: shortDay, TICK: TICK, CROSS: CROSS };
})();
