/* EBK · Top Ten (/top-ten): one stat list a day, name everybody on it before the third miss. A right name rolls down its lane to
   its number, a wrong one rolls under the list and stops short. Conf: #tt-conf (tools/build_ten.cjs). Data: /data/top-ten/<sport>.json
   (tools/build_ten_boards.cjs): names [name, first season, last season], lists [stat, years, how many, 25 rows [name, number, club], 1 = more seasons].
   ?b=12 is an older day, ?b=nfl-7 an extra list, &vs=<code> how a friend did on it. Saved: ebk_topten. */
(function () {
  "use strict";
  var root = document.getElementById("tt"), conf = document.getElementById("tt-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEYS = Object.keys(C.sports), KEY = "ebk_topten", HERE = location.origin + "/top-ten", MISS = 3, motion = document.documentElement.classList.contains("motion-on");
  var ground = root.querySelector(".cc-ground"), lanes = root.querySelector(".tt-lanes"), off = root.querySelector(".tt-off"), ball = root.querySelector(".cc-ball"), play = root.querySelector(".cc-play");
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function num(v) { return v.toLocaleString("en-US"); }
  function th(n) { return n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"); }
  function flat(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/ø/g, "o").replace(/[^a-z0-9]+/g, " ").trim(); }

  /* ---------- which list ---------- */
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(1, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5) + 1); }
  function day(n) { return new Date(Date.parse(C.base) + (n - 1) * 864e5).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }); }
  var NOW = today(), ask = new URLSearchParams(location.search), id = ask.get("b") || "", ex = /^([a-z]+)-(\d+)$/.exec(id), extra = !!(ex && C.sports[ex[1]] && +ex[2] >= 1 && +ex[2] <= C.sports[ex[1]].extra);
  if (!extra) id = /^\d+$/.test(id) && +id >= 1 && +id <= NOW ? String(+id) : String(NOW);
  var isToday = !extra && +id === NOW, turn = extra ? 0 : (+id - 1) % C.days.length, sport = extra ? ex[1] : KEYS[+C.days[turn]], S = C.sports[sport];
  var title = extra ? S.name + " extra list " + ex[2] : isToday ? "Today’s list" : "List No. " + id + ", " + day(+id);
  // a result as a short code, tied to the list: how many names
  function pack(b, r) { var s = "tt" + b + ":" + r, h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return (h * 16 + r).toString(36); }
  function unpack(b, s) { for (var r = 0; r < 13; r++) if (pack(b, r) === s) return r; return -1; }
  var vs = ask.get("b") === id && ask.get("vs") ? unpack(id, ask.get("vs")) : -1;
  KEYS.forEach(function (s) { root.classList.toggle("is-" + s, s === sport); }); ball.innerHTML = document.querySelector('#tt-art [data-s="' + sport + '"]').innerHTML;

  var D = null, wait = null, L = null, N = 10, got = [], miss = [], clue = false, done = false, live = false;   // got: places from 0; miss: name indexes
  function get() {
    return wait = wait || fetch("/data/top-ten/" + sport + ".json?v=" + S.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) {
      var i = extra ? x.days + +ex[2] - 1 : C.days.slice(0, turn).split(C.days[turn]).length - 1; D = x; L = x.lists[i]; N = L[2]; x.low = x.names.map(function (n) { return " " + flat(n[0]); });
    }).catch(function (e) { wait = null; throw e; });
  }
  function name(i) { return D.names[i][0]; }
  function years(i) { var n = D.names[i], y = function (v) { return D.split ? v - 1 + "-" + String(v).slice(2) : v; }; return y(n[1]) + (n[2] > n[1] ? " to " + y(n[2]) : ""); }
  function initials(n) { return n.replace(/\b(Jr|Sr|II|III|IV)\.?$/, "").trim().split(/[\s-]+/).filter(function (w) { return w !== w.toLowerCase(); }).map(function (w) { return /^[A-Z]\.[A-Z]/.test(w) ? w : w[0].toUpperCase() + "."; }).join(" "); }
  // places are shared when the numbers are level
  function rank(k) { var r = L[3], i = k; while (i && r[i - 1][1] === r[k][1]) i--; return i + 1; }
  function head() { return S.name + " " + L[0] + ", " + L[1]; }
  function left() { return MISS - miss.length - (clue ? 1 : 0); }

  /* ---------- the lanes ---------- */
  function wide(v) { return "calc((100% - 78px) * " + (v / L[3][0][1]).toFixed(4) + ")"; }
  function lane(k) {
    var r = L[3][k], has = got.indexOf(k) >= 0, open = has || done;
    return '<li data-k="' + k + '" class="' + (has ? "is-got" : done ? "is-left" : "") + '"><i class="tt-bar" style="width:' + wide(r[1]) + '"></i><b>' + rank(k) + '</b><span class="tt-who"><strong>' + (open ? esc(name(r[0])) : clue ? esc(initials(name(r[0]))) : "<em></em>") + "</strong><small>" + esc(D.clubs[r[2]]) + '</small></span><span class="tt-num">' + num(r[1]) + "</span></li>";
  }
  function draw() { lanes.innerHTML = L[3].slice(0, N).map(function (_, k) { return lane(k); }).join(""); }
  function place(i) { for (var k = 0; k < 25; k++) if (L[3][k][0] === i || D.low[L[3][k][0]] === D.low[i]) return k; return -1; }
  function outside() {
    off.hidden = !miss.length; off.innerHTML = miss.map(function (i) { var k = place(i); return '<p data-i="' + i + '">' + (k >= 0 ? '<i class="tt-bar" style="width:' + wide(L[3][k][1]) + '"></i><b>' + rank(k) + "</b>" : "<b>·</b>") + '<span class="tt-who"><strong>' + esc(name(i)) + "</strong><small>" + (k >= 0 ? "Just missed" : "Not in the first 25") + "</small></span>" + (k >= 0 ? '<span class="tt-num">' + num(L[3][k][1]) + "</span>" : "") + "</p>"; }).join("");
  }
  // the ball rolls down the lane; what it has passed is painted and the name comes out behind it
  function roll(el, then) {
    var bar = el && el.querySelector(".tt-bar"), over = false; function end() { if (over) return; over = true; if (el) { el.classList.remove("is-roll"); el.style.removeProperty("--at"); } ball.classList.remove("is-on"); if (then) then(); }
    if (!motion || document.hidden || !el) { end(); return; }
    var g = ground.getBoundingClientRect(), r = el.getBoundingClientRect(), to = bar ? bar.offsetWidth : r.width * .2, w = ball.offsetWidth || 32, h = ball.offsetHeight || w, y = r.top - g.top + (r.height - h) / 2, t0 = 0, ms = 500 + to * .8; el.classList.add("is-roll"); el.style.setProperty("--at", "0px"); ball.classList.add("is-on");
    function tick(t) { if (over) return; t0 = t0 || t; var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 2.4), x = to * e; el.style.setProperty("--at", x.toFixed(1) + "px"); ball.style.transform = "translate(" + (r.left - g.left + x - w / 2).toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + Math.round(x * (sport === "nhl" ? .5 : 2.4)) + "deg)"; if (k < 1) requestAnimationFrame(tick); else end(); }
    requestAnimationFrame(tick); setTimeout(end, ms + 500);
  }
  function see(el) { if (!el) return; var r = el.getBoundingClientRect(), H = window.visualViewport ? visualViewport.height : innerHeight; if (innerWidth >= 1000 && (r.bottom > H || r.top < 70)) el.scrollIntoView({ block: "center", behavior: motion ? "smooth" : "auto" }); }

  /* ---------- the game ---------- */
  function panel() {
    play.innerHTML = '<p class="cc-sum">' + esc(title) + '</p><h2 id="tt-q">' + esc(S.name + " " + L[0]) + " <span>" + esc(L[1]) + '</span></h2><form class="cc-form" autocomplete="off"><label for="tt-in" class="tt-lab">Name one of the ' + N + '</label><div class="cc-box"><input id="tt-in" type="text" role="combobox" aria-expanded="false" aria-controls="tt-list" aria-autocomplete="list" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="Type a name"><ul id="tt-list" role="listbox" aria-label="Players" hidden></ul></div></form>'
      + '<div class="cc-left"><span class="cc-pips" aria-hidden="true">' + Array(MISS + 1).join("<i></i>") + '</span><span class="cc-count"></span></div><p class="cc-say" role="status"></p><p class="tt-two"><button type="button" class="cc-dark tt-clue">Use a miss to see initials</button><button type="button" class="cc-dark tt-stop">Give up</button></p>';
    var box = play.querySelector("#tt-in"), list = play.querySelector("#tt-list"), found = [], at = -1, sure = false;
    function close() { list.hidden = true; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); at = -1; }
    function mark() { [].forEach.call(list.children, function (o, i) { o.setAttribute("aria-selected", String(i === at)); }); if (at >= 0) { box.setAttribute("aria-activedescendant", "tt-o" + at); list.children[at].scrollIntoView({ block: "nearest" }); } }
    box.oninput = function () {
      var q = flat(box.value).split(" ").filter(Boolean); if (q.join("").length < 2) { close(); return; }
      found = []; for (var i = 0; i < D.names.length && found.length < 6; i++) if (q.every(function (s) { return D.low[i].indexOf(" " + s) >= 0; })) found.push(i);
      list.innerHTML = found.map(function (o, i) { return '<li role="option" id="tt-o' + i + '" data-i="' + o + '" aria-selected="false"><b>' + esc(name(o)) + "</b><span>" + years(o) + "</span></li>"; }).join("") || '<li class="is-none">Nobody by that name here. It costs nothing.</li>';
      list.hidden = false; box.setAttribute("aria-expanded", "true"); at = found.length ? 0 : -1; mark();
    };
    box.onkeydown = function (e) { if (list.hidden) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (found.length) { at = (at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length; mark(); } } else if (e.key === "Escape") close(); };
    box.onfocus = function () { if (innerWidth < 900) setTimeout(top, 60); };
    play.querySelector("form").onsubmit = function (e) { e.preventDefault(); if (!list.hidden && found[at] !== undefined) guess(found[at]); else if (box.value) say("Pick a name from the list."); };
    list.onmousedown = function (e) { e.preventDefault(); }; list.onclick = function (e) { var o = e.target.closest("[data-i]"); if (o) guess(+o.dataset.i); };
    box.onblur = close; panel.close = close;
    play.querySelector(".tt-clue").onclick = function () { if (clue || left() < 2) return; clue = true; lanes.classList.remove("is-in"); keep(); draw(); tell(); sound("click"); say("The initials are on the list."); box.focus({ preventScroll: true }); };
    play.querySelector(".tt-stop").onclick = function () { if (sure) { finish(); return; } sure = true; this.textContent = "Sure? Show the list"; }; tell();
  }
  function tell() {
    var l = left(), out = MISS - l; play.querySelectorAll(".cc-pips i").forEach(function (p, i) { p.className = i < out ? "is-out" : ""; });
    play.querySelector(".cc-count").textContent = got.length + " of " + N + (l === 1 ? ", one miss ends it" : ", " + l + " misses left"); var c = play.querySelector(".tt-clue"); c.hidden = clue || l < 2;
  }
  function top() { var r = play.getBoundingClientRect(); if (r.top < 62 || r.top > innerHeight * .16) scrollTo({ top: Math.max(0, r.top + scrollY - 70), behavior: motion ? "smooth" : "auto" }); }
  function say(t) { var p = play.querySelector(".cc-say"); if (p) p.textContent = t; }
  function tag(i) { return D.names[i][0] + "|" + D.names[i][1]; }
  function state() { return [got.map(function (k) { return tag(L[3][k][0]); }), miss.map(tag), clue ? 1 : 0]; }
  function back(v) { var at = {}; D.names.forEach(function (_, i) { at[tag(i)] = i; }); got = v[0].map(function (t) { return at[t] === undefined ? -1 : place(at[t]); }).filter(function (k) { return k >= 0 && k < N; }); miss = v[1].map(function (t) { return at[t]; }).filter(function (i) { return i !== undefined; }); clue = !!v[2]; }
  function keep() { var st = load(); st.p = st.p || {}; if (done) delete st.p[id]; else { st.p[id] = state(); Object.keys(st.p).slice(0, -6).forEach(function (k) { if (k !== id) delete st.p[k]; }); } save(st); }
  var busy = false;
  function guess(i) {
    if (done || !live || busy) return; var box = play.querySelector("#tt-in"), k = place(i); panel.close(); box.value = "";
    if (k >= 0 && k < N && got.indexOf(k) >= 0 || miss.some(function (m) { return D.low[m] === D.low[i]; })) { say("You already said " + name(i) + "."); return; }
    busy = true; lanes.classList.remove("is-in"); var el, last;
    if (k >= 0 && k < N) { got.push(k); last = got.length === N; draw(); el = lanes.children[k]; say(name(L[3][k][0]) + ", " + (L[3].filter(function (r) { return r[1] === L[3][k][1]; }).length > 1 ? "level at " : "") + th(rank(k)) + " with " + num(L[3][k][1]) + "."); sound("correct"); }
    else { miss.push(i); last = left() < 1; outside(); el = off.lastChild; say(name(i) + (k >= 0 ? " was " + th(rank(k)) + " with " + num(L[3][k][1]) + "." : " was not in the first 25.")); sound("rim"); }
    keep(); tell(); see(el); roll(el, function () { busy = false; if (last) finish(); });
  }
  function start() {
    var b = document.getElementById("start-btn"); if (b) b.disabled = true;
    get().then(function () {
      var half = (load().p || {})[id]; if (half) back(half); send("start"); live = true; root.classList.add("is-live"); draw(); outside(); panel(); top(); sound("whistle");
      if (motion) lanes.classList.add("is-in"); if (innerWidth >= 900 && matchMedia("(hover: hover)").matches) play.querySelector("#tt-in").focus({ preventScroll: true });
    }, function () { if (b) b.disabled = false; var p = play.querySelector(".cc-err") || play.appendChild(document.createElement("p")); p.className = "cc-err"; p.setAttribute("role", "status"); p.textContent = "The list did not load. Check your connection and try again."; });
  }
  function finish() {
    if (done) return; done = true; keep(); send("finish"); var st = load(); st.d = st.d || {}; st.d[id] = [got.length, N].concat(state());
    if (isToday && st.last !== NOW) { st.run = st.last === NOW - 1 ? (st.run || 0) + 1 : 1; st.last = NOW; st.n = (st.n || 0) + 1; st.sum = (st.sum || 0) + got.length; st.of = (st.of || 0) + N; if (got.length === N) st.full = (st.full || 0) + 1; } save(st); sound(got.length === N ? "correct" : "wrong"); end(true);
  }
  function verdict(n) { return n === N ? "The whole list." : n >= N * .8 ? "Nearly the whole list." : n >= N * .5 ? "More than most would get." : n ? "There is always tomorrow’s list." : "A tough one."; }
  function end(focus) {
    live = true; root.classList.add("is-live", "is-done"); draw(); outside(); lanes.classList.remove("is-in"); if (focus && motion) lanes.classList.add("is-out");
    if (isToday && window.EBKDay) EBKDay.mark("tt", "", got.length === N ? 5 : Math.min(4, Math.ceil(got.length / N * 5)));
    var n = got.length, st = load(), h = '<div class="cc-end"><p class="cc-sum">' + esc(title) + '</p><h2 tabindex="-1">' + n + " of " + N + '</h2><p class="cc-lead"><b>' + verdict(n) + "</b> " + esc(head()) + ".</p>";
    if (vs >= 0) h += '<p class="cc-lead"><b>' + (n === vs ? "Level with your friend." : n > vs ? "You beat your friend." : "Your friend wins this one.") + "</b> They got " + vs + ".</p>";
    h += '<p class="tt-sq" aria-hidden="true">' + squares("<i class=\"is-on\"></i>", "<i></i>") + '</p><p class="cc-acts"><button type="button" class="ga-go cc-share">' + (vs >= 0 ? "Send yours back" : "Challenge a friend") + '</button><button type="button" class="cc-dark cc-more">Another list</button></p><p class="cc-note" role="status"></p>' + (isToday && window.EBKDay ? EBKDay.after("tt", "", focus) : "");
    if (isToday && st.n > 1) h += '<p class="cc-lead">' + (st.run > 1 ? "<b>" + st.run + " days in a row.</b> " : "") + "You have named " + num(st.sum) + " of " + num(st.of) + " over " + st.n + " days" + (st.full ? ", with " + st.full + " full list" + (st.full > 1 ? "s" : "") : "") + ".</p>";
    h += '<p class="cc-links">' + (!isToday ? '<a href="/top-ten">Today’s list</a>' : "") + (!extra && +id > 1 ? '<a href="?b=' + (+id - 1) + '#tt">' + (isToday ? "Yesterday’s list" : "The day before") + "</a>" : "") + KEYS.map(function (s) { return '<a href="?b=' + next(s) + '#tt">' + C.sports[s].name + " list</a>"; }).join("") + "</p></div>";
    play.innerHTML = h; play.querySelector(".cc-share").onclick = share; play.querySelector(".cc-more").onclick = function () { location.href = "?b=" + next(sport) + "#tt"; }; if (focus) { top(); play.querySelector("h2").focus({ preventScroll: true }); }
  }
  function next(s) { var d = load().d || {}, n = 1; while (n < C.sports[s].extra && (d[s + "-" + n] || s + "-" + n === id)) n++; return s + "-" + n; }
  function squares(a, b) { return L[3].slice(0, N).map(function (_, k) { return got.indexOf(k) >= 0 ? a : b; }).join(""); }
  function share() {
    send("share"); var note = play.querySelector(".cc-note"), text = "EBK Top Ten" + (extra ? "" : " No. " + id) + ": " + got.length + " of " + N + "\n" + head() + "\n" + squares("🟩", "⬜") + (clue ? "\nWith the initials" : "") + "\n" + HERE + "?b=" + id + "&vs=" + pack(id, got.length) + "&utm_source=challenge";
    function no() { note.textContent = "Copying is blocked here. The address of this page works too."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { note.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  root.addEventListener("click", function (e) { if (e.target.closest("#start-btn")) start(); });
  // the league cards go to the next list you have not played
  document.querySelectorAll(".tt-card").forEach(function (a) { var m = /b=([a-z]+)-/.exec(a.getAttribute("href")); if (m) a.href = "?b=" + next(m[1]) + "#tt"; });

  /* ---------- the way in ---------- */
  var st0 = load(), mine = (st0.d || {})[id], half0 = (st0.p || {})[id];
  if (mine) get().then(function () { done = true; back(mine.slice(2)); end(false); }, function () {});
  else {
    var h = play.querySelector("h2"), p = play.querySelector("p"), b = document.getElementById("start-btn");
    if (vs >= 0) { h.textContent = "Your friend sent you a list"; p.textContent = "They named " + vs + ". Same list, same three misses."; b.textContent = "Show the list"; }
    else if (half0) { h.textContent = "You are halfway"; p.textContent = half0[0].length + " named so far. Your misses still count."; b.textContent = "Carry on"; }
    else if (!isToday) { h.textContent = title; p.textContent = extra ? "Not a daily one, so nothing rides on it. Same three misses." : "An older day. It does not touch your days in a row."; b.textContent = "Show the list"; }
  }
  if (location.hash === "#tt" && root.scrollIntoView) root.scrollIntoView();
})();
