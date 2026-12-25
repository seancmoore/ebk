/* EBK · Deep Cut — one deep ball-knowledge question per ET day.
 *
 * The schedule is /data/deep-cuts.json, built by tools/build_deep_cuts.py from
 * the verified bank in data/deep-cuts/. Everyone gets the same question on the
 * same ET date. Three guesses; a hint after each miss; number answers also say
 * higher or lower.
 *
 * State (localStorage):
 *   ebk_dcut_<YYYY-MM-DD>  { g: [guess...], done, win, n }   today's play
 *   ebk_dcut_log           { "<date>": 0|1|2|3 }  compact history (0 = missed,
 *                          k = solved on guess k) used for the streak/solved chips
 * Finishing also calls EBKDaily.markPlayed() so it keeps the site-wide daily
 * streak alive, same as a grid.
 *
 * Community numbers (signed-in players only, one per account per day, enforced
 * in firestore.rules): deepCutStats/{date} = { p, s1, s2, s3, x }.
 */
(function () {
  "use strict";

  var DATA_URL = "/data/deep-cuts.json";
  var MAX_GUESSES = 3;
  var LOG = "ebk_dcut_log";
  var KEEP_RAW_DAYS = 14;

  var $ = function (s) { return document.querySelector(s); };
  function ls() { try { return window.localStorage; } catch (e) { return null; } }
  function get(k) { var s = ls(); try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function set(k, v) { var s = ls(); try { s && s.setItem(k, v); } catch (e) {} }
  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function esc(s) {
    return String(s).replace(/[<>&"']/g, function (c) {
      return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Firebase loads lazily, like the grid: the question never waits on it.
  (function () {
    if (!window.EBKF) {
      var s = document.createElement("script");
      s.src = "/js/ebk-firebase.js?v=82fb812a";
      document.head.appendChild(s);
    }
  })();

  function etDate(offsetDays) {
    if (window.EBKDaily) return EBKDaily.etDate(offsetDays);
    var s = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    if (!offsetDays) return s;
    var p = s.split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }
  function dayIndex(start, date) {
    var a = start.split("-"), b = date.split("-");
    return Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 864e5);
  }

  /* ---- answer matching ------------------------------------------------ */

  // Must match norm() in tools/build_deep_cuts.py.
  function norm(s) {
    s = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    s = s.replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
    return s.replace(/^the /, "");
  }
  function squash(s) { return norm(s).replace(/ /g, ""); }
  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, prev = [], cur, i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  // Typos are forgiven in proportion to length: none under 5 letters (Jets vs
  // Nets), one up to 9, two beyond. Compared with spaces removed so "TJ Watt",
  // "T.J. Watt" and "T. J. Watt" all land the same.
  function textMatch(guess, accepted) {
    var g = squash(guess);
    if (!g) return false;
    for (var i = 0; i < accepted.length; i++) {
      var a = accepted[i].replace(/ /g, "");
      if (g === a) return true;
      var tol = a.length >= 10 ? 2 : a.length >= 5 ? 1 : 0;
      if (tol && Math.abs(g.length - a.length) <= tol && lev(g, a) <= tol) return true;
    }
    return false;
  }
  function parseNum(s) {
    var t = String(s || "").replace(/[,$%\s]/g, "");
    if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
    return parseFloat(t);
  }

  function unpack(x) {
    var b = x.split("").reverse().join("");
    var bin = atob(b);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder("utf-8").decode(bytes));
  }

  /* ---- labels --------------------------------------------------------- */

  var SPORT_NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Soccer", cbb: "College hoops" };
  function sportName(key) { return SPORT_NAME[key] || String(key).toUpperCase(); }
  var TYPE_LABEL = {
    "player": "Name the player", "player-season": "Name the player",
    "number": "Name the number", "year": "Name the year", "team": "Name the team",
    "coach": "Name the coach", "venue": "Name the place", "nickname": "Name them", "other": "Name it",
  };
  var LEVELS = { 2: "Deep", 3: "Deeper", 4: "Elite" };
  var PLACEHOLDER = {
    number: "Type a number", year: "Type a year", team: "Type a team",
    coach: "Type a name", venue: "Type a place", player: "Type a name", "player-season": "Type a name",
  };
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13l6 6L21 5"/></svg>';
  function arrow(up) { return '<svg viewBox="0 0 24 28" aria-hidden="true"><path d="' + (up ? "M12 0 24 14h-8v14H8V14H0z" : "M12 28 0 14h8V0h8v14h8z") + '"/></svg>'; }
  // how far down it is frozen: three sheets of ice, filled from the top
  function layers(lv) {
    return '<svg viewBox="0 0 30 24" aria-hidden="true">' + [2, 3, 4].map(function (l, i) { var y = 1 + i * 6.4; return '<path class="' + (l <= lv ? "on" : "") + '" d="M15 ' + y + "L29 " + (y + 4.4) + "L15 " + (y + 8.8) + "L1 " + (y + 4.4) + 'z"/>'; }).reverse().join("") + "</svg>";
  }

  /* ---- state ---------------------------------------------------------- */

  var S = { date: etDate(), day: null, a: null, g: [], done: false, win: false, no: 0 };
  var stage = $("#stage"), ice = null, shown = false, busy = false;
  function moves() { return !!(window.EBKMotion && EBKMotion.on); }

  function saveToday() {
    set("ebk_dcut_" + S.date, JSON.stringify({ g: S.g, done: S.done, win: S.win, n: S.no, id: S.day.id }));
  }
  function logResult() {
    var log = parse(get(LOG)) || {};
    log[S.date] = S.win ? S.g.length : 0;
    // keep a year and change of history
    var keys = Object.keys(log).sort();
    while (keys.length > 400) delete log[keys.shift()];
    set(LOG, JSON.stringify(log));
    // prune old per-day snapshots; the log keeps what the chips need
    var store = ls();
    if (!store) return;
    var cutoff = etDate(-KEEP_RAW_DAYS), stale = [];
    for (var i = 0; i < store.length; i++) {
      var k = store.key(i);
      if (k && k.indexOf("ebk_dcut_2") === 0 && k.slice(9) < cutoff) stale.push(k);
    }
    stale.forEach(function (k) { try { store.removeItem(k); } catch (e) {} });
  }
  function chips() {
    var log = parse(get(LOG)) || {};
    var solved = 0;
    Object.keys(log).forEach(function (d) { if (log[d] > 0) solved++; });
    // solve streak: consecutive days solved, counting back from today if it is
    // done, else from yesterday (an unplayed today does not break it yet)
    var n = 0, i = log[S.date] != null ? 0 : -1;
    for (; i > -400; i--) { var r = log[etDate(i)]; if (!(r > 0)) break; n++; }
    $("#dc-streak").textContent = n + " day solve streak"; $("#dc-streak").hidden = !n; $("#dc-solved").hidden = !solved;
    $("#dc-solved").textContent = solved + " solved";
    $("#dc-runs").hidden = !Object.keys(log).length;           // nothing to say to somebody on their first day
    S.run = n;
  }

  /* ---- render --------------------------------------------------------- */

  function render(live) {
    var d = S.day, a = S.a, isNum = a.k === "number";
    $("#dc-no").textContent = S.no; $("#dq-num").hidden = false;
    $("#dc-sport").textContent = sportName(d.s) + ".";
    $("#dc-type").textContent = (TYPE_LABEL[d.t] || "Name it") + ".";
    $("#dc-level").innerHTML = layers(d.lv) + '<span><span class="sr">Difficulty: </span>' + LEVELS[d.lv] + "</span>";
    var q = $("#dc-q"); q.textContent = d.q; q.className = "dc-q" + (d.q.length > 150 ? " long" : d.q.length > 105 ? " mid" : "");
    var inp = $("#dc-input");
    inp.placeholder = PLACEHOLDER[d.t] || (isNum ? PLACEHOLDER.number : "Type your answer");
    inp.setAttribute("inputmode", isNum ? "decimal" : "text");

    var list = $("#dc-guesses");
    S.g.forEach(function (g, i) { if (!list.children[i]) list.appendChild(row(g, i)); });
    // whatever was not needed is shown once the round is over
    if (S.done) for (var i = 0; i < a.h.length; i++) if (!$("#dc-hint-" + i)) list.appendChild(spare(a.h[i], i));

    var left = MAX_GUESSES - S.g.length;
    $("#game").classList.toggle("over", S.done);
    $("#dc-form").hidden = S.done; $("#dc-under").hidden = S.done && !live;
    $("#dc-giveup").hidden = S.done;
    $("#dc-left").textContent = S.done ? "" : left + (left === 1 ? " guess left" : " guesses left");
    $("#dc-left").className = "dc-left" + (left === 1 ? " last" : "");
    var pucks = document.querySelectorAll("#dc-tries i");
    for (var k = 0; k < pucks.length; k++) pucks[k].className = k >= left ? "used" : "";
    $("#dc-tries").hidden = S.done;
    chips();
  }
  // one cut in the ice: the guess, and what the miss turned up
  function row(g, i) {
    var a = S.a, right = S.win && i === S.g.length - 1, li = document.createElement("li"), v = a.k === "number" ? parseNum(g) : null, h = a.h[i];
    li.className = right ? "ok" : "no";
    li.innerHTML = (right ? TICK : "") + '<span class="dc-gtext"><span class="sr">' + (right ? "Right: " : "Not ") + "</span>" + esc(g) + "</span>" +
      (right ? "" : '<div class="dc-clue">' + (v != null ? '<span class="dc-dir">' + (v < a.n ? "Higher" + arrow(true) : "Lower" + arrow(false)) + "</span>" : "") +
        (h ? '<p class="dc-hint" id="dc-hint-' + i + '"><span class="sr">Hint: </span>' + esc(h) + "</p>" : "") + "</div>");
    return li;
  }
  function spare(h, i) { var li = document.createElement("li"); li.className = "spare"; li.innerHTML = '<span class="dc-gtext">Hint you didn&rsquo;t need</span><p class="dc-hint" id="dc-hint-' + i + '">' + esc(h) + "</p>"; if (!S.win) li.firstChild.textContent = S.g.length ? "The other hint" : i ? "Second hint" : "First hint"; return li; }

  // the answer as big as the pool allows
  function fitAnswer() {
    var p = $("#dc-pool"), b = $("#dc-answer-box"), size = Math.min(76, p.clientWidth * 0.17); b.style.fontSize = size + "px";
    var cs = getComputedStyle(p), w = p.clientWidth - parseFloat(cs.paddingLeft) * 2, h = p.clientHeight - parseFloat(cs.paddingTop) * 2;
    while (size > 22 && (b.scrollWidth > w + 1 || b.offsetHeight > h || widest(b) > w)) { size -= 2; b.style.fontSize = size + "px"; }
  }
  var ruler = null;
  function widest(b) { ruler = ruler || document.createElement("canvas").getContext("2d"); var cs = getComputedStyle(b); ruler.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; return Math.max.apply(null, b.querySelector("b").textContent.split(/\s+/).map(function (w) { return ruler.measureText(w).width; })); }

  // everything the player is told once it is over; the ice around it is moved by finale() or freshly laid
  function showResult() {
    var a = S.a;
    $("#dc-under").hidden = true; $("#dc-result").hidden = false; $("#dc-file").hidden = false; $("#dc-down").hidden = true; $("#dc-answer-box").hidden = false;
    $("#dc-banner").textContent = S.win ? (S.g.length === 1 ? "First try. Elite ball knowledge." : S.g.length === 2 ? "Got it in two." : "Got it on the last guess.")
      : S.g.length ? "Not today." : "You gave up. Respect the honesty.";
    $("#dc-answer").textContent = a.a; $("#dc-answer-box").dataset.a = a.a; fitAnswer();
    $("#dc-fact").textContent = a.f;
    var src = $("#dc-src");
    if (a.src && /^https?:\/\//.test(a.src)) {
      src.href = a.src;
      try { src.textContent = "Source: " + new URL(a.src).hostname.replace(/^www\./, ""); } catch (e) {}
      src.parentNode.hidden = false;
    } else src.parentNode.hidden = true;

    var box = $("#dc-btns");
    if (!box.children.length) {
      box.innerHTML = '<button type="button" class="btn-main" data-stub="Final">See the result</button><button type="button" class="btn-second">Share</button><a class="link-quiet" href="/deep-bag">Read the Deep Bag</a>';
      box.children[0].addEventListener("click", toFloor); box.children[1].addEventListener("click", doShare);
      if (window.EBKLooks) EBKLooks.dress(box);
    }
    $("#dc-next").textContent = "Next Deep Cut in " + (window.EBKDaily ? EBKDaily.hoursToReset() : "a few hours") + ".";
    loadStats();
  }

  /* ---- the result floor, one screen further down ---------------------- */

  var floor = null;
  function openFloor(restored) {
    if (floor || !window.EBKResult) return; var host = $("#dc-floor"), n = S.g.length, next = null; host.hidden = false;
    try { next = EBKResult.next({ game: "deep-cut", sport: SPORT_NAME[S.day.s] && S.day.s !== "cbb" ? S.day.s : "nba" }); } catch (e) {}
    floor = EBKResult.show({
      host: host, game: "deep-cut", sport: "nhl", score: n, max: null, unit: n === 1 ? "guess" : "guesses", restored: restored, next: next, shareText: shareText(),
      kind: !S.win ? "miss" : n === 1 ? "perfect" : n === 2 ? "great" : "fair",
      line: !S.win ? (n ? "This one stayed frozen." : "You left it in the ice.") : n === 1 ? "First try. Elite ball knowledge." : n === 2 ? "Got it in two." : "Got it on the last guess.",
      note: "It was " + S.a.a.replace(/\.$/, "") + "." + (S.win && S.run > 1 ? " That’s " + S.run + " days solved in a row." : "") + " The next one freezes over in " + (window.EBKDaily ? EBKDaily.hoursToReset() : "a few hours") + ".",
    });
  }
  function toFloor() {
    var had = !!floor; openFloor(false);
    if (had) $("#dc-floor").scrollIntoView({ behavior: moves() ? "smooth" : "auto", block: "start" });
  }

  /* ---- guessing ------------------------------------------------------- */

  function isRight(guess) {
    var a = S.a;
    if (a.k === "number") {
      var v = parseNum(guess);
      return v != null && Math.abs(v - a.n) < 1e-9;
    }
    return textMatch(guess, a.acc);
  }

  function msg(t, bad) {
    var m = $("#dc-msg");
    m.textContent = t || "";
    m.className = "dc-msg" + (bad ? " bad" : "");
  }
  function nudge() { var f = $("#dc-form"); if (moves() && f.animate) f.animate([{ transform: "none" }, { transform: "translateX(-9px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-3px)" }, { transform: "none" }], { duration: 240 }); }

  function submit(e) {
    if (e) e.preventDefault();
    if (S.done || !shown) return;
    var inp = $("#dc-input");
    var guess = inp.value.trim();
    if (!guess) { inp.focus(); return; }
    if (S.a.k === "number" && parseNum(guess) == null) { msg("Numbers only for this one.", true); nudge(); return; }
    var seen = S.g.some(function (g) {
      return S.a.k === "number" ? parseNum(g) === parseNum(guess) : squash(g) === squash(guess);
    });
    if (seen) { msg("Already tried that one.", true); nudge(); return; }
    var used = document.querySelectorAll("#dc-tries i:not(.used)"), from = used[used.length - 1] || inp;
    var at = { left: from.getBoundingClientRect() }; from = { getBoundingClientRect: function () { return at.left; } };
    S.g.push(guess.slice(0, 60));
    inp.value = "";
    if (isRight(guess)) { S.win = true; S.done = true; }
    else if (S.g.length >= MAX_GUESSES) S.done = true;
    finishIfDone();
    // the same tick as the key press: the guess is cut into the ice, the puck is on its way
    render(true);
    var li = $("#dc-guesses").children[S.g.length - 1], left = MAX_GUESSES - S.g.length;
    if (S.win) { msg("That’s it."); ice.clear(li); finale(from); return; }
    if (S.done) { msg("Not " + guess + ". That was the last one.", true); ice.gouge(li.querySelector(".dc-gtext")); finale(from); return; }
    var hint = li.querySelector(".dc-clue"), dir = li.querySelector(".dc-dir");
    sfx("wrong"); msg("Not " + guess + "." + (dir ? " It’s " + dir.textContent.toLowerCase() + "." : ""), true);
    ice.gouge(li.querySelector(".dc-gtext")); ice.grow(); ice.recrack();
    ice.park(); ice.clear($("#dc-form")); ice.clear($("#dc-under")).then(function () { if (!S.done) dropScraper(); });
    if (hint) { ice.bury(hint); ice.clear(hint); }
    ice.puck(from, { seed: S.g.length }).then(function () { if (moves()) shake(5); });
    inp.focus({ preventScroll: true }); keepInView();
  }
  function shake(d) { var g = $(".dc-in"); if (g.animate) g.animate([0, d, -d * 0.6, d * 0.3, 0].map(function (v) { return { transform: "translate(" + v * 0.4 + "px," + v + "px)" }; }), { duration: 260, easing: "ease-out" }); }
  // the line you type on, the button and (when it fits) the pool where the puck lands: all above the keyboard
  function keepInView() {
    var v = window.visualViewport, top = v ? v.offsetTop : 0, vh = v ? v.height : innerHeight, r = $("#dc-form").getBoundingClientRect(), p = $("#dc-pool").getBoundingClientRect(), under = $("#dc-under").getBoundingClientRect();
    var end = under.bottom - Math.min(p.top, r.top) < vh - 16 ? under.bottom : r.bottom, d = 0; if (end > top + vh - 8) d = end - top - vh + 12; else if (Math.min(p.top, r.top) < top + 6 && end - Math.min(p.top, r.top) < vh) d = Math.min(p.top, r.top) - top - 12;
    if (Math.abs(d) > 4) window.scrollBy({ top: d, behavior: moves() ? "smooth" : "auto" });
  }
  if (window.visualViewport) visualViewport.addEventListener("resize", function () { if (document.activeElement === $("#dc-input") && visualViewport.height < innerHeight * 0.8) setTimeout(keepInView, 60); });

  // the last puck goes through the ice (or the player let it go), and the answer comes up
  function finale(from) {
    var box = $("#dc-answer-box"), slow = !S.win, pool = $("#dc-pool"); busy = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    // everything that comes after is laid out now, unseen, while the puck is on its way: when the ice goes nothing has to be measured
    if (moves()) { $("#game").classList.add("hold"); showResult(); ice.grow(); if (from) { var r = pool.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) window.scrollBy({ top: r.top + r.height / 2 - innerHeight / 2, behavior: "smooth" }); } }
    (from ? ice.puck(from, { through: true, seed: S.g.length }) : Promise.resolve()).then(function () {
      ice.wipeCracks(); ice.open({ soft: slow }); sfx(S.win ? "best" : "over"); if (from && moves()) shake(S.win ? 11 : 7);
      box.className = "dc-answer dc-up" + (slow ? " dc-slow" : ""); ice.blow(); if (S.win && window.EBKFX && moves()) { var b = pool.getBoundingClientRect(); EBKFX.chalk(b.left + b.width / 2, b.top + b.height / 2, 46, 1.6); }
      if (!$("#game").classList.contains("hold")) showResult(); $("#game").classList.remove("hold"); busy = false; ice.grow(); $("#dc-banner").focus({ preventScroll: true });
    });
  }

  var askedAt = 0;
  function giveUp() {
    if (S.done || !shown) return;
    var btn = $("#dc-giveup"), lb = btn.querySelector(".lb") || btn;
    if (!btn.classList.contains("confirm")) {
      btn.classList.add("confirm"); askedAt = performance.now();
      lb.textContent = innerWidth < 620 ? "Sure?" : "Sure? Tap again";
      setTimeout(function () { btn.classList.remove("confirm"); lb.textContent = "Give up"; }, 3000);
      return;
    }
    if (performance.now() - askedAt < 500) return;          // a double click is not a yes
    S.done = true; S.win = false;
    finishIfDone();
    render(true); msg("Here it comes.");
    finale(null);
  }

  function finishIfDone() {
    saveToday();
    if (!S.done) return;
    logResult();
    try { window.EBKDaily && EBKDaily.markPlayed(S.date); } catch (e) {}
    try { window.EBKA && EBKA.send("finish"); } catch (e) {}
    recordCommunity();
  }

  function sfx(n) { try { window.EBKS && EBKS.play(n); } catch (e) {} }

  /* ---- community numbers ---------------------------------------------- */

  function whenFirebase(cb, tries) {
    tries = tries || 0;
    if (window.EBKF && EBKF.ready) return EBKF.ready.then(function () { cb(); }).catch(function () {});
    if (tries < 100) setTimeout(function () { whenFirebase(cb, tries + 1); }, 100);
  }

  function recordCommunity() {
    var result = S.win ? S.g.length : 0;
    whenFirebase(function () {
      if (!EBKF.recordDeepCut) return;
      var fire = function () {
        EBKF.recordDeepCut(S.date, result, S.g).then(loadStats).catch(function () {});
      };
      // auth state lands a beat after ready on a fresh load
      if (EBKF.user) fire();
      else EBKF.onChange(function (u) { if (u && !S._sent) { S._sent = true; fire(); } });
    });
  }

  function loadStats() {
    whenFirebase(function () {
      if (!EBKF.deepCutStats) return;
      $("#dc-signin").hidden = !!EBKF.user;
      EBKF.deepCutStats(S.date).then(function (st) {
        if (!st || !st.p) return;
        var rows = [
          { k: "First guess", v: st.s1 || 0 }, { k: "Second", v: st.s2 || 0 },
          { k: "Third", v: st.s3 || 0 }, { k: "Missed", v: st.x || 0, miss: true },
        ];
        var solved = (st.s1 || 0) + (st.s2 || 0) + (st.s3 || 0);
        var mine = S.win ? S.g.length - 1 : 3;
        $("#dc-stats-k").textContent = Math.round(100 * solved / st.p) + "% of " + st.p +
          (st.p === 1 ? " player" : " players") + " got it today";
        $("#dc-dist").innerHTML = rows.map(function (r, i) {
          var pct = Math.round(100 * r.v / st.p);
          return '<div class="dc-bar' + (r.miss ? " miss" : "") + (i === mine ? " me" : "") + '" style="--i:' + i + '">' +
            '<span class="dc-bar-k">' + r.k + (i === mine ? '<span class="sr">, you</span>' : "") + "</span>" +
            '<span class="dc-bar-t"><span style="width:' + Math.max(pct, 2) + '%"></span></span>' +
            '<span class="dc-bar-v">' + pct + "%</span></div>";
        }).join("");
        $("#dc-stats").hidden = false; if (ice) ice.grow();
      }).catch(function () {});
    });
  }

  /* ---- share ---------------------------------------------------------- */

  function shareText() {
    var sq = "";
    for (var i = 0; i < MAX_GUESSES; i++) {
      if (i < S.g.length) sq += (S.win && i === S.g.length - 1) ? "\u{1F7E9}" : "\u{1F7E5}";
      else sq += "⬜";
    }
    var name = { cfb: "College Football", cbb: "College Hoops" }[S.day.s] || sportName(S.day.s);
    var line = S.win ? "Solved " + S.g.length + "/3" : "X/3";
    return "EBK Deep Cut #" + S.no + " · " + name + " · " + LEVELS[S.day.lv] + "\n" +
      line + "  " + sq + "\n\nhttps://eliteballknowledge.web.app/deep-cut?utm_source=share";
  }
  function told(t) { var p = $("#dc-next"), was = p.textContent; p.setAttribute("role", "status"); p.textContent = t; clearTimeout(told.t); told.t = setTimeout(function () { p.textContent = "Next Deep Cut in " + (window.EBKDaily ? EBKDaily.hoursToReset() : "a few hours") + "."; }, 4000); }
  async function doShare() {
    var text = shareText();
    try { if (navigator.share) { await navigator.share({ text: text }); return; } }
    catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text); told("Result copied. Paste it anywhere."); return; }
    catch (e) {}
    told("Couldn’t copy. Screenshot it instead.");
  }

  /* ---- boot ----------------------------------------------------------- */

  function showYesterday(data) {
    var i = dayIndex(data.start, etDate(-1));
    var y = data.days[i];
    $("#dc-yday").hidden = !y; if (!y) return;
    try {
      var ya = unpack(y.x);
      $("#dc-yday-q").textContent = y.q;
      $("#dc-yday-a").textContent = ya.a;
    } catch (e) { $("#dc-yday").hidden = true; }
  }

  function restoreFromCloud() {
    // a play finished on another device shows up here once signed in
    whenFirebase(function () {
      if (!EBKF.getDeepCutPlay) return;
      EBKF.onChange(function (u) {
        if (!u || S.done) return;
        EBKF.getDeepCutPlay(S.date).then(function (p) {
          if (!p || S.done) return;
          S.g = (p.g || []).slice(0, MAX_GUESSES);
          S.win = p.r > 0; S.done = true;
          saveToday(); logResult();
          if (ice) ice.settle(); laid(); openFloor(true);
        }).catch(function () {});
      });
    });
  }

  // a finished day (or a refresh in the middle of one): the sheet as it was left
  function laid() {
    $("#dc-guesses").innerHTML = ""; render();
    [].forEach.call(document.querySelectorAll("#dc-guesses .no .dc-gtext"), function (e) { ice.gouge(e, { now: true }); });
    if (S.done) { showResult(); ice.wipeCracks(); ice.open({ now: true, soft: !S.win }); ice.blow({ now: true }); ice.grow(); }
    else S.g.forEach(function (g, i) { ice.chipNow(i + 1); });
    if (S.g.length && !S.done && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setTimeout(function () { if (!busy && !S.done) ice.refit(); }, 120); });
  }

  // everything the last act needs is drawn once, too faint to see: the first break must not stall
  function warm() {
    if (!moves() || S.done || busy) return; ice.warm(); var p = document.createElement("p"); p.className = "dc-answer dc-warm"; p.setAttribute("aria-hidden", "true"); p.textContent = "EBK"; p.dataset.a = "EBK"; $("#dc-pool").appendChild(p);
    if (window.EBKFX) EBKFX.chalk(-300, -300, 6, 1); setTimeout(function () { p.remove(); }, 400);
  }
  // the job is done: the crew leaves the scraper lying where there is still snow
  function dropScraper() { var s = stage.getBoundingClientRect(), u = $("#dc-under").getBoundingClientRect(), room = s.bottom - u.bottom; if (innerWidth > 820 && room > 130) ice.park(0.30, 1 - Math.max(84, room * 0.46) / s.height, -0.13); }
  // the part of the sheet nobody needs yet: the crew works on it while the question is on its way
  var rest = { getBoundingClientRect: function () { var s = stage.getBoundingClientRect(); return { left: s.left, top: s.top + 190, width: s.width, height: Math.max(80, s.height - 230) }; } };
  function boot() {
    var slow = setTimeout(function () { $("#loading").hidden = false; ice.clear([$("#dq-head"), $("#loading")]); ice.clear(rest, { pace: 0.16 }); }, 700);
    $("#load-err").hidden = true; ice.park();
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      var n = data.days.length;
      var i = dayIndex(data.start, S.date);
      if (!n) throw new Error("empty");
      // past the end of the bank: loop around rather than go dark
      var idx = ((i % n) + n) % n;
      S.day = data.days[idx];
      S.no = i + 1;
      S.a = unpack(S.day.x);
      var saved = parse(get("ebk_dcut_" + S.date));
      if (saved && saved.id === S.day.id) {
        S.g = saved.g || []; S.done = !!saved.done; S.win = !!saved.win;
      }
      clearTimeout(slow);
      $("#loading").hidden = true;
      $("#game").hidden = false; ice.forget(rest);
      ice.pool($("#dc-pool")); render(); showYesterday(data); ice.grow();
      return Promise.all([ice.ready(), window.EBKLooks ? Promise.race([EBKLooks.ready, new Promise(function (ok) { setTimeout(ok, 900); })]) : null]).then(function () {
        var fresh = !S.g.length && !S.done, now = { now: !fresh };
        if (S.g.length || S.done) laid(); else S.g = [];
        if (!S.done) { ice.clear([$("#dq-head"), $("#dc-ask")], now); ice.clear($("#dc-guesses"), now); var form = [$("#dc-form"), $("#dc-under")], order = innerWidth <= 820 ? [$("#dc-pool"), form] : [form, $("#dc-pool")]; ice.clear(order[0], now); ice.clear(order[1], now).then(function () { if (!S.done) { dropScraper(); (window.requestIdleCallback || setTimeout)(warm); } }); }
        shown = true;
        if (S.done) openFloor(true);
        else {
          restoreFromCloud();
          // don't pop the keyboard over the question on phones
          if (window.matchMedia && matchMedia("(pointer: fine)").matches) $("#dc-input").focus({ preventScroll: true });
        }
        try { window.EBKA && EBKA.send("start"); } catch (e) {}
      });
    }).catch(function () {
      clearTimeout(slow);
      $("#loading").hidden = true;
      $("#load-err").hidden = false; ice.forget(rest); ice.park(innerWidth < 620 ? 0.72 : 0.66, 0.8); ice.clear([$("#dq-head"), $("#load-err")]);
      $("#dc-again").removeAttribute("aria-busy");
    });
  }

  // a new day while the page is open: the unplayed or finished sheet is simply yesterday's now
  function newDay() { if (S.day && etDate() !== S.date && !busy && (S.done || !S.g.length) && !$("#dc-input").value) location.reload(); }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) newDay(); }); setInterval(newDay, 30000);

  $("#dc-form").addEventListener("submit", submit);
  $("#dc-giveup").addEventListener("click", giveUp);
  $("#dc-again").addEventListener("click", function () { this.setAttribute("aria-busy", "true"); boot(); });
  window.addEventListener("resize", function () { if (S.done && !$("#dc-answer-box").hidden) fitAnswer(); });
  ice = EBKIce.mount(stage);
  boot();

  // exposed for tests
  window.EBKDeepCut = { norm: norm, textMatch: textMatch, parseNum: parseNum, unpack: unpack };
})();
