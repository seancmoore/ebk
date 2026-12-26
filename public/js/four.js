/* EBK · Four in Common (/four-in-common): sixteen players, four groups of four. A right group walks over and lines up as a team
   photo. Conf: #fc-conf (tools/build_four.cjs). Data: /data/four/<sport>.json (tools/build_four_boards.cjs): cats, names [name, photo],
   boards [[[group, four names] x 4 from easy to hard], [[name, group it also fits], ...]]. ?b=12 is an older day, ?b=nfl-7 an extra
   board, &vs=<code> how a friend did on it. Saved: ebk_four, guesses as places 0 to 15 (group * 4 + who). */
(function () {
  "use strict";
  var root = document.getElementById("fc"), conf = document.getElementById("fc-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEYS = Object.keys(C.sports), KEY = "ebk_four", HERE = location.origin + "/four-in-common", MISS = 4, LEVEL = ["Easiest", "Easy", "Hard", "Hardest"], SQ = ["🟨", "🟩", "🟦", "🟧"], motion = document.documentElement.classList.contains("motion-on");
  var board = root.querySelector(".fc-board"), play = root.querySelector(".cc-play");
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  /* ---------- which board ---------- */
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(1, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5) + 1); }
  function day(n) { return new Date(Date.parse(C.base) + (n - 1) * 864e5).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }
  var NOW = today(), ask = new URLSearchParams(location.search), id = ask.get("b") || "", ex = /^([a-z]+)-(\d+)$/.exec(id), extra = !!(ex && C.sports[ex[1]] && +ex[2] >= 1 && +ex[2] <= C.sports[ex[1]].extra);
  if (!extra) id = /^\d+$/.test(id) && +id >= 1 && +id <= NOW ? String(+id) : String(NOW);
  var isToday = !extra && +id === NOW, turn = extra ? 0 : (+id - 1) % C.days.length, sport = extra ? ex[1] : KEYS[+C.days[turn]], S = C.sports[sport];
  var title = extra ? S.name + " extra board " + ex[2] : (isToday ? "Today’s board" : "Board No. " + id + ", " + day(+id)) + ": " + S.name;
  // a result as a short code, tied to the board: 0 to 3 = solved with that many misses, 4 to 6 = that many groups + 4
  function pack(b, r) { var s = "fc" + b + ":" + r, h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return (h * 16 + r).toString(36); }
  function unpack(b, s) { for (var r = 0; r < 7; r++) if (pack(b, r) === s) return r; return -1; }
  function tell(r) { return r > 3 ? r - 4 + " of 4 groups" : r ? "all four groups with " + r + " miss" + (r > 1 ? "es" : "") : "all four groups without a miss"; }
  function worth(r) { return r > 3 ? r - 10 : 3 - r; }                                 // to compare two results: more is better
  var vs = ask.get("b") === id && ask.get("vs") ? unpack(id, ask.get("vs")) : -1;
  KEYS.forEach(function (s) { root.classList.toggle("is-" + s, s === sport); });

  var D = null, wait = null, B = null, order = [], picked = [], tries = [], found = [], done = false, busy = false;   // places 0 to 15; tries: sorted arrays of four
  function get() {
    return wait = wait || fetch("/data/four/" + sport + ".json?v=" + S.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) {
      D = x; B = x.boards[extra ? x.days + +ex[2] - 1 : C.days.slice(0, turn).split(C.days[turn]).length - 1]; order = mix(id);
    }).catch(function (e) { wait = null; throw e; });
  }
  // the same first look for everybody; no row starts with three of a group
  function mix(seed) {
    var h = 11, i, a, s = "fc" + seed; for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
    function next(n) { h = h * 48271 % 2147483647; return h % n; }
    do { a = []; for (i = 0; i < 16; i++) a.splice(next(i + 1), 0, i); } while ([0, 4, 8, 12].some(function (r) { return [0, 1, 2, 3].some(function (g) { return a.slice(r, r + 4).filter(function (p) { return p >> 2 === g; }).length > 2; }); }));
    return a;
  }
  function who(p) { return D.names[B[0][p >> 2][1 + p % 4]]; }
  function label(g) { return D.cats[B[0][g][0]]; }
  function parts(n) { var i = n.indexOf(" "), jr = /,? (Jr|Sr|II|III|IV)\.?$/.exec(n), l = n.slice(i + 1); return i < 0 ? ["", n, ""] : [n.slice(0, i), jr ? l.slice(0, -jr[0].length) : l, jr ? jr[0].trim() : ""]; }
  function misses() { return tries.filter(function (t) { return !same(t); }).length; }
  function same(t) { return t.every(function (p) { return p >> 2 === t[0] >> 2; }); }

  /* ---------- the board ---------- */
  function tile(p) { var n = parts(who(p)[0]); return '<button type="button" class="fc-tile" data-p="' + p + '" aria-pressed="' + (picked.indexOf(p) >= 0) + '"><small>' + esc(n[0]) + "</small><b>" + esc(n[1]).replace(/-/g, "-<wbr>") + (n[2] ? " <i>" + esc(n[2]) + "</i>" : "") + "</b></button>"; }
  function man(p) { var w = who(p), n = parts(w[0]), src = w[1] && (/^https/.test(w[1]) ? w[1] : D.photo + w[1]); return '<li class="fc-man" data-p="' + p + '"><span class="fc-face"><i>' + esc((n[0][0] || "") + n[1][0]) + "</i>" + (src ? '<img src="' + esc(src) + '" alt="" decoding="async" onerror="this.remove()">' : "") + '</span><span class="fc-name"><small>' + esc(n[0]) + "</small> <b>" + esc(n[1]).replace(/-/g, "-<wbr>") + (n[2] ? " " + esc(n[2]) : "") + "</b></span></li>"; }
  function strip(g) { var hit = found.indexOf(g) >= 0; return '<section class="fc-strip is-l' + g + (hit ? "" : " is-left") + '" data-g="' + g + '" aria-label="' + esc(label(g)) + '"><h3>' + esc(label(g)) + "<span>" + LEVEL[g] + (hit ? "" : ", missed") + "</span></h3><ul>" + [0, 1, 2, 3].map(function (i) { return man(g * 4 + i); }).join("") + "</ul></section>"; }
  function draw() {
    var show = found.concat(done ? [0, 1, 2, 3].filter(function (g) { return found.indexOf(g) < 0; }) : []);
    board.innerHTML = show.map(strip).join("") + '<div class="fc-tiles">' + order.filter(function (p) { return show.indexOf(p >> 2) < 0; }).map(tile).join("") + "</div>"; fit();
  }
  // long names shrink until they fit their card
  function fit() {
    [].forEach.call(board.querySelectorAll(".fc-tile b, .fc-name b"), function (b) { b.style.fontSize = ""; var s = parseFloat(getComputedStyle(b).fontSize), w = b.parentNode.clientWidth - (b.parentNode.className === "fc-tile" ? 4 : 0); if (b.scrollWidth > w) b.style.fontSize = Math.max(9.5, Math.floor(s * w / b.scrollWidth * 10) / 10) + "px"; });
  }
  function spots() { var m = {}; board.querySelectorAll("[data-p]").forEach(function (e) { m[e.dataset.p] = e.getBoundingClientRect(); }); return m; }
  // everybody walks from where he stood to where he stands now; a found four turns from cards into faces on the way
  function walk(from, slow) {
    if (!motion || document.hidden || !board.animate) return;
    board.querySelectorAll("[data-p]").forEach(function (e, i) {
      var a = from[e.dataset.p], b = e.getBoundingClientRect(); if (!a) return; var x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2, m = e.classList.contains("fc-man"); if (!x && !y && !m) return;
      e.style.zIndex = m ? 3 : 1; e.animate(m ? [{ transform: "translate(" + x + "px," + y + "px) rotateY(90deg) scale(.8)" }, { transform: "translate(" + x * .55 + "px," + (y * .55 - 14) + "px) rotateY(0) scale(1.12)", offset: .5 }, { transform: "none" }] : [{ transform: "translate(" + x + "px," + y + "px)" }, { transform: "none" }], { duration: m ? 720 : slow ? 520 : 380, delay: m ? i % 4 * 70 : 0, easing: "cubic-bezier(.3,.9,.3,1)", fill: "backwards" }).onfinish = function () { e.style.zIndex = ""; };
    });
  }

  /* ---------- the game ---------- */
  function panel() {
    play.innerHTML = '<p class="cc-sum">' + esc(title) + '</p><h2>Find four players with something in common</h2><p class="cc-say" role="status"></p><div class="cc-left"><span class="cc-pips" aria-hidden="true">' + Array(MISS + 1).join("<i></i>") + '</span><span class="cc-count"></span></div><p class="cc-acts"><button type="button" class="ga-go fc-ok" disabled>Check four</button><button type="button" class="cc-dark fc-mix">Shuffle</button><button type="button" class="cc-dark fc-no" disabled>Clear</button></p>';
    play.querySelector(".fc-ok").onclick = check; play.querySelector(".fc-no").onclick = function () { picked = []; mark(); };
    play.querySelector(".fc-mix").onclick = function () { if (busy) return; var from = spots(); for (var i = order.length - 1; i; i--) { var j = Math.floor(Math.random() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; } draw(); walk(from); sound("click"); }; mark(); count();
  }
  function mark() {
    board.querySelectorAll(".fc-tile").forEach(function (b) { b.setAttribute("aria-pressed", String(picked.indexOf(+b.dataset.p) >= 0)); }); var n = picked.length, ok = play.querySelector(".fc-ok"); if (!ok) return;
    ok.disabled = n < 4; ok.textContent = n && n < 4 ? 4 - n + " more" : "Check four"; play.querySelector(".fc-no").disabled = !n;
  }
  function count() { var m = misses(), l = MISS - m; play.querySelectorAll(".cc-pips i").forEach(function (p, i) { p.className = i < m ? "is-out" : ""; }); play.querySelector(".cc-count").textContent = l === 1 ? "One more miss ends it" : l + " misses left"; }
  function say(t) { var p = play.querySelector(".cc-say"); if (p) p.textContent = t; }
  function keep() { var st = load(); st.p = st.p || {}; if (done) delete st.p[id]; else { st.p[id] = tries; Object.keys(st.p).slice(0, -6).forEach(function (k) { if (k !== id) delete st.p[k]; }); } save(st); }
  function back(v) { tries = v; found = v.filter(same).map(function (t) { return t[0] >> 2; }); }
  function check() {
    if (busy || done || picked.length < 4) return; var t = picked.slice().sort(function (a, b) { return a - b; }), key = t.join();
    if (tries.some(function (x) { return x.join() === key; })) { say("You already tried those four."); shake(); return; }
    tries.push(t);
    if (same(t)) {
      var from = spots(), g = t[0] >> 2; found.push(g); picked = []; busy = true; draw(); walk(from, true); sound("correct"); say("Yes. " + label(g) + "."); if (found.length === 3) { order = order.filter(function (p) { return found.indexOf(p >> 2) < 0; }); }
      setTimeout(function () { busy = false; if (found.length > 3) finish(); }, motion ? 900 : 0); if (innerWidth < 1000) top();
    } else {
      var most = Math.max.apply(null, [0, 1, 2, 3].map(function (q) { return t.filter(function (p) { return p >> 2 === q; }).length; })); say(most > 2 ? "One away." : "Not a group."); sound("rim"); shake();
      if (misses() >= MISS) { busy = true; setTimeout(function () { busy = false; finish(); }, motion ? 700 : 0); }
    }
    keep(); mark(); count();
  }
  function shake() { if (!motion || !board.animate) return; board.querySelectorAll('[aria-pressed="true"]').forEach(function (b) { b.animate([{ translate: "0" }, { translate: "-7px" }, { translate: "6px" }, { translate: "-4px" }, { translate: "0" }], { duration: 380 }); }); }
  function top() { var r = root.getBoundingClientRect(); if (r.top < 0 || r.top > 90) scrollTo({ top: Math.max(0, r.top + scrollY - 70), behavior: motion ? "smooth" : "auto" }); }
  board.addEventListener("click", function (e) {
    var b = e.target.closest(".fc-tile"); if (!b || b.disabled || busy || done || !B) return; var p = +b.dataset.p, i = picked.indexOf(p); if (i >= 0) picked.splice(i, 1); else if (picked.length < 4) picked.push(p); else { say("Four at a time. Tap one again to put it back."); return; } say(""); mark(); sound("click");
  });
  // the arrow keys go over the cards like over a table
  board.addEventListener("keydown", function (e) { var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key], a = [].slice.call(board.querySelectorAll(".fc-tile")), i = a.indexOf(document.activeElement); if (!d || i < 0) return; e.preventDefault(); if (a[i + d]) a[i + d].focus(); });
  function start() {
    var b = document.getElementById("start-btn"); if (b) b.disabled = true;
    get().then(function () {
      var half = (load().p || {})[id]; if (half) back(half); send("start"); root.classList.add("is-live"); draw(); panel(); if (motion) { board.classList.add("is-in"); setTimeout(function () { board.classList.remove("is-in"); }, 1100); } top(); if (found.length > 3 || misses() >= MISS) return finish();   // left in the second after the last guess
      sound("whistle"); var f = board.querySelector(".fc-tile"); if (f) f.focus({ preventScroll: true });
    }, function () { if (b) b.disabled = false; var p = play.querySelector(".cc-err") || play.appendChild(document.createElement("p")); p.className = "cc-err"; p.setAttribute("role", "status"); p.textContent = "The board did not load. Check your connection and try again."; });
  }
  function result() { return found.length > 3 ? misses() : 4 + found.length; }
  function finish() {
    if (done) return; done = true; keep(); send("finish"); var st = load(), r = result(); st.d = st.d || {}; st.d[id] = [r, tries];
    if (isToday && st.last !== NOW) { st.run = st.last === NOW - 1 ? (st.run || 0) + 1 : 1; st.last = NOW; st.n = (st.n || 0) + 1; if (r < 4) st.won = (st.won || 0) + 1; if (!r) st.clean = (st.clean || 0) + 1; } save(st); sound(r < 4 ? "correct" : "wrong"); end(true);
  }
  function rows(f) { return tries.map(function (t) { return f(t.map(function (p) { return p >> 2; })); }); }
  function end(focus) {
    var from = focus ? spots() : {}; picked = []; root.classList.add("is-live", "is-done"); draw(); if (focus) walk(from, true);
    var r = result(), st = load(); if (isToday && window.EBKDay) EBKDay.mark("fc", "", r < 4 ? 5 - r : r > 4 ? 1 : 0);
    var h = '<div class="cc-end"><p class="cc-sum">' + esc(title) + '</p><h2 tabindex="-1">' + (r ? r < 4 ? "All four, " + r + " miss" + (r > 1 ? "es" : "") : found.length + " of 4 groups" : "All four, clean") + "</h2>";
    if (vs >= 0) h += '<p class="cc-lead"><b>' + (r === vs ? "Level with your friend." : worth(r) > worth(vs) ? "You beat your friend." : "Your friend wins this one.") + "</b> They got " + tell(vs) + ".</p>";
    h += '<div class="fc-sq" role="img" aria-label="' + tries.length + ' tries">' + rows(function (t) { return "<p>" + t.map(function (g) { return '<i class="is-l' + g + '"></i>'; }).join("") + "</p>"; }).join("") + '</div><p class="cc-acts"><button type="button" class="ga-go cc-share">' + (vs >= 0 ? "Send yours back" : "Challenge a friend") + '</button><button type="button" class="cc-dark cc-more">Another board</button></p><p class="cc-note" role="status"></p>' + (isToday && window.EBKDay ? EBKDay.after("fc", "", focus) : "");
    var also = {}; B[1].forEach(function (a) { (also[a[1]] = also[a[1]] || []).push(D.names[a[0]][0]); }); var traps = Object.keys(also);
    if (traps.length) h += '<div class="fc-traps"><h3>Who also fit</h3>' + traps.map(function (c) { return "<p><b>" + esc(D.cats[c]) + "</b> " + esc(also[c].join(", ")) + "</p>"; }).join("") + "</div>";
    if (isToday && st.n > 1) h += '<p class="cc-lead">' + (st.run > 1 ? "<b>" + st.run + " days in a row.</b> " : "") + "You have solved " + (st.won || 0) + " of " + st.n + (st.clean ? ", " + st.clean + " without a miss" : "") + ".</p>";
    h += '<p class="cc-links">' + (!isToday ? '<a href="/four-in-common">Today’s board</a>' : "") + (!extra && +id > 1 ? '<a href="?b=' + (+id - 1) + '#fc">' + (isToday ? "Yesterday’s board" : "The day before") + "</a>" : "") + KEYS.map(function (s) { return '<a href="?b=' + next(s) + '#fc">' + C.sports[s].name + " board</a>"; }).join("") + "</p></div>";
    play.innerHTML = h; play.querySelector(".cc-share").onclick = share; play.querySelector(".cc-more").onclick = function () { location.href = "?b=" + next(sport) + "#fc"; }; if (focus) { top(); play.querySelector("h2").focus({ preventScroll: true }); }
  }
  function next(s) { var d = load().d || {}, n = 1; while (n < C.sports[s].extra && (d[s + "-" + n] || s + "-" + n === id)) n++; return s + "-" + n; }
  function share() {
    send("share"); var note = play.querySelector(".cc-note"), text = "EBK Four in Common" + (extra ? ", " + S.name : " No. " + id + ", " + S.name) + "\n" + rows(function (t) { return t.map(function (g) { return SQ[g]; }).join(""); }).join("\n") + "\n" + HERE + "?b=" + id + "&vs=" + pack(id, result()) + "&utm_source=challenge";
    function no() { note.textContent = "Copying is blocked here. The address of this page works too."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { note.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  root.addEventListener("click", function (e) { if (e.target.closest("#start-btn")) start(); });
  document.querySelectorAll(".tt-card").forEach(function (a) { var m = /b=([a-z]+)-/.exec(a.getAttribute("href")); if (m) a.href = "?b=" + next(m[1]) + "#fc"; });
  var late = 0; addEventListener("resize", function () { clearTimeout(late); late = setTimeout(function () { if (B) fit(); }, 120); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (B && board.children.length) fit(); });

  /* ---------- the way in ---------- */
  var st0 = load(), mine = (st0.d || {})[id], half0 = (st0.p || {})[id];
  if (mine) get().then(function () { done = true; back(mine[1]); end(false); }, function () {});
  else {
    var h = play.querySelector("h2"), p = play.querySelector("p"), b = document.getElementById("start-btn");
    if (vs >= 0) { h.textContent = "Your friend sent you a board"; p.textContent = "They got " + tell(vs) + ". Same sixteen players, same four misses."; b.textContent = "Show the board"; }
    else if (half0) { h.textContent = "You are halfway"; p.textContent = "Your groups and your misses still count."; b.textContent = "Carry on"; }
    else if (!isToday) { h.textContent = title; p.textContent = extra ? "Not a daily one, so nothing rides on it. Same four misses." : "An older day. It does not touch your days in a row."; b.textContent = "Show the board"; }
  }
  if (location.hash === "#fc" && root.scrollIntoView) root.scrollIntoView();
})();
