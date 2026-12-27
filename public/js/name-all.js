/* EBK · Name them all (/name-them-all and /<sport>/name-them-all/<slug>): a hand-worked scoreboard in an outfield wall, one slot for every player who reached a
   milestone for a club. Type a last name and his board is pushed up into its slot. Conf (#nt-conf), markup and lists (/data/name-them-all/<sport>.json: q = lists of
   [name, years, best, clubs], s = seasons split between clubs) come from tools/build_names.cjs. ?q=nfl-CHI-1000-yard-rusher opens a list, &vs=<code> a friend's
   result on it. Without ?q the front page opens the list of the day. Saved: ebk_nameall { b: { list: [names, seconds] } }, your best on each. */
(function () {
  "use strict";
  var root = document.getElementById("nt"), conf = document.getElementById("nt-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_nameall", motion = document.documentElement.classList.contains("motion-on"), $ = function (s) { return root.querySelector(s); };
  var M = $("#nt-m"), T = $("#nt-t"), pills = [].slice.call(root.querySelectorAll("[data-l]")), slots = $(".nt-slots"), clock = $(".nt-clock"), count = $(".nt-count"), type = $(".nt-type"), sayBox = $(".nt-say"), endBox = $(".nt-end"), pick = $(".lt-pick");
  var ALSO = { "Chad Johnson": ["ochocinco"], "Enes Freedom": ["kanter", "eneskanter"], "Josh Hines-Allen": ["allen", "joshallen"], "Kareem Abdul-Jabbar": ["alcindor", "lewalcindor"] };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function flat(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/[^a-z]/g, ""); }
  function mmss(s) { return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function ink(h) { var n = parseInt(h.slice(1), 16); return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114; }

  /* ---------- which list ---------- */
  function read(id) { var m = /^(nfl|nba|mlb|nhl|cfb)-([A-Z]+)-(.+)$/.exec(id || ""), L = m && C.l[m[1]], x = L && L.m.filter(function (r) { return r[0] === m[3]; })[0]; return x && x[2][m[2]] ? { id: id, l: m[1], k: m[2], s: m[3], L: L, m: x, since: x[4] || L.since, n: x[2][m[2]], who: m[2] === "ALL" ? L.name : L.t[m[2]][0] } : null; }
  function day() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10), i = Math.max(0, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5)); return C.days.length ? C.days[i % C.days.length].replace(/-(\d+)$/, function (a, n) { return "-" + C.l[/^[a-z]+/.exec(C.days[i % C.days.length])[0]].m[n][0]; }) : ""; }
  var ask = new URLSearchParams(location.search), TODAY = day(), Q = read(ask.get("q")) || read(TODAY) || read(C.first), vs = ask.get("q") === Q.id && ask.get("vs") ? unpack(Q, ask.get("vs")) : null;
  function secs(n) { return Math.min(720, Math.max(90, Math.ceil(n * 15 / 30) * 30)); }
  // a result as a short code tied to its list: names and seconds used
  function sum(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return ("0" + h.toString(36)).slice(-2); }
  function pack(q, n, s) { var v = (n * 1000 + s).toString(36); return v + sum(q.id + v); }
  function unpack(q, c) { var v = c.slice(0, -2), x = parseInt(v, 36); return /^[a-z0-9]{3,8}$/.test(c) && sum(q.id + v) === c.slice(-2) && Math.floor(x / 1000) <= q.n && x % 1000 <= secs(q.n) ? [Math.floor(x / 1000), x % 1000] : null; }

  var data = {}, list = null, split = [], keys = {}, got = [], live = false, over = false, until = 0, total = 0, tick = 0, wait = 0, used = 0;
  function get(l) { return data[l] = data[l] || fetch("/data/name-them-all/" + l + ".json?v=" + C.l[l].v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { delete data[l]; throw e; }); }
  function say(t) { sayBox.textContent = t; }
  function best(id) { return (load().b || {})[id]; }

  /* ---------- the board ---------- */
  function tiles(s) {
    var t = mmss(s), old = clock.querySelectorAll("b"), n = 0;
    if (old.length !== t.length - 1) { clock.innerHTML = t.split("").map(function (c) { return c === ":" ? "<i>:</i>" : "<b>" + c + "</b>"; }).join(""); }
    else t.split("").forEach(function (c) { if (c === ":") return; var b = old[n++]; if (b.textContent !== c) { b.textContent = c; if (motion && live) { b.classList.remove("is-new"); void b.offsetWidth; b.classList.add("is-new"); } } });
    clock.classList.toggle("is-low", live && s <= 10);
  }
  function board(x) { return '<b class="nt-board' + (x[0].length > 17 ? " is-long" : "") + '">' + esc(x[0]) + "</b>"; }
  function draw() {
    var c = Q.k === "ALL" ? null : Q.L.t[Q.k], f = c ? c[1] : "#2b5a46", t = c ? c[2] : "#ffd257"; if (ink(f) > 205 && t) { var z = f; f = t; t = z; }
    root.style.setProperty("--club", f); root.style.setProperty("--trim", t || "#fff"); root.classList.toggle("is-many", Q.n > 24); total = secs(Q.n);
    slots.innerHTML = list ? list.map(function (x) { return "<li><span>" + esc(x[1]) + (x[3] ? ", " + esc(x[3]) : "") + "</span><i></i></li>"; }).join("") : Array(Q.n + 1).join("<li><span></span><i></i></li>");
    $(".nt-head").innerHTML = "<small>" + (Q.id === TODAY ? "Today’s list, since " : "Since ") + esc(Q.since) + "</small><b>" + esc(Q.who) + "</b><span>" + esc(Q.m[1]) + "</span>"; count.innerHTML = "<b>" + got.length + "</b> of " + Q.n; tiles(total);
  }
  function put(i, late, missed) {
    var li = slots.children[i], x = list[i]; li.style.setProperty("--late", (late || 0) + "ms"); li.className = missed ? "is-missed" : "is-got"; li.querySelector("i").innerHTML = board(x); li.setAttribute("aria-label", x[0] + ", " + x[1] + (missed ? ", missed" : ""));
  }

  /* ---------- picking ---------- */
  function clubs() {
    var x = Q.L.m.filter(function (r) { return r[0] === M.value; })[0], ks = Object.keys(x[2]).sort(function (a, b) { return (a !== "ALL") - (b !== "ALL") || (a === "ALL" ? 0 : Q.L.t[a][0].localeCompare(Q.L.t[b][0])); });
    T.innerHTML = ks.map(function (k) { var b = best(Q.l + "-" + k + "-" + x[0]); return '<option value="' + k + '">' + esc(k === "ALL" ? "All " + Q.L.name : Q.L.t[k][0]) + (b ? " (" + b[0] + " of " + x[2][k] + ")" : "") + "</option>"; }).join(""); return ks;
  }
  function show() {   // the list in Q, before the start
    pills.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.l === Q.l)); });
    M.innerHTML = Q.L.m.map(function (r) { return '<option value="' + r[0] + '">' + esc(r[1].charAt(0).toUpperCase() + r[1].slice(1)) + "</option>"; }).join(""); M.value = Q.s; clubs(); T.value = Q.k;
    list = null; got = []; over = live = false; root.classList.remove("is-live", "is-over"); endBox.hidden = true; endBox.innerHTML = ""; pick.hidden = false; draw();
    type.innerHTML = '<button type="button" class="ga-go" id="start-btn">Start the clock</button>'; var b = best(Q.id);
    say(vs ? "Your friend named " + vs[0] + " of " + Q.n + (vs[0] === Q.n ? " in " + mmss(vs[1]) : "") + ". Same list, same clock." : b ? "Your best: " + b[0] + " of " + Q.n + (b[0] === Q.n ? " in " + mmss(b[1]) : "") + "." : Q.n + " names, " + mmss(total) + " on the clock. A last name is enough.");
  }
  function go(l, s, k) {
    var L = C.l[l], x = L.m.filter(function (r) { return r[0] === s; })[0] || L.m[0], ks = Object.keys(x[2]); vs = null;
    Q = read(l + "-" + (x[2][k] ? k : ks.indexOf("ALL") >= 0 ? "ALL" : ks[0]) + "-" + x[0]); show();
  }
  pills.forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.l); }); });
  M.addEventListener("change", function () { go(Q.l, M.value, Q.k); }); T.addEventListener("change", function () { go(Q.l, Q.s, T.value); });

  /* ---------- the game ---------- */
  function add(k, i) { if (k.length < 2) return; var a = keys[k] = keys[k] || []; if (a.indexOf(i) < 0) a.push(i); }
  function learn() {
    keys = {}; list.forEach(function (x, i) {
      var w = x[0].replace(/ (Jr\.?|Sr\.?|II|III|IV|V)$/, "").split(" "), last = w.slice(1).join(" ") || w[0]; add(flat(x[0]), i); add(flat(w.join(" ")), i); add(flat(last), i); add(flat(w[w.length - 1]), i); (ALSO[x[0]] || []).forEach(function (a) { add(a, i); });
      last.split("-").length > 1 && add(flat(last.split("-").pop()), i);
    });
  }
  function near(a, b) { var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } } return p[b.length]; }
  function has(i) { return got.indexOf(i) >= 0; }
  function take(i, close) {
    got.push(i); put(i); var box = $("#nt-in"); box.value = ""; count.innerHTML = "<b>" + got.length + "</b> of " + Q.n; sound("correct"); say((close ? "Close enough: " : "") + list[i][0] + ", " + list[i][1] + ".");
    if (got.length === Q.n) finish();
  }
  // how: 0 while typing, 1 after a pause, 2 on Enter
  function look(how) {
    clearTimeout(wait); if (!live) return; var box = $("#nt-in"), raw = box.value.trim(), q = flat(raw); if (q.length < 2) return; var hit = keys[q];
    if (hit) {
      if (how < 1 && Object.keys(keys).some(function (k) { return k !== q && k.indexOf(q) === 0 && keys[k].some(function (i) { return !has(i) && hit.indexOf(i) < 0; }); })) { wait = setTimeout(look, 650, 1); return; }
      if (hit.length > 1) { say(hit.every(has) ? "They are all up already." : "More than one " + raw.charAt(0).toUpperCase() + raw.slice(1) + " here. Put the first name before it."); if (how > 1 && hit.every(has)) box.value = ""; return; }
      if (!has(hit[0])) { take(hit[0]); return; } if (how < 1) { wait = setTimeout(look, 650, 1); return; } say(list[hit[0]][0] + " is up already."); box.select(); return;
    }
    var cut = split.filter(function (x) { var w = x[0].replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").split(" "); return flat(x[0]) === q || flat(w.slice(1).join(" ")) === q; });
    if (cut.length) { if (how < 1) wait = setTimeout(look, 650, 1); else { say(cut[0][0] + " did it in " + cut[0][1] + ", but split that season between two clubs, so he has no slot."); box.select(); } return; }
    if (how < 2) return;
    var far = q.length > 8 ? 2 : q.length > 4 ? 1 : 0, c = []; if (far) Object.keys(keys).forEach(function (k) { if (k.length > 4 && near(q, k) <= far) keys[k].forEach(function (i) { if (c.indexOf(i) < 0) c.push(i); }); });
    if (c.length === 1 && !has(c[0])) { take(c[0], true); return; }
    say(c.length === 1 ? list[c[0]][0] + " is up already." : "No slot for " + raw + "."); sound("rim"); box.value = ""; if (motion) { type.classList.remove("is-no"); void type.offsetWidth; type.classList.add("is-no"); }
  }
  function run() { var s = Math.max(0, Math.ceil((until - Date.now()) / 1000)); tiles(s); if (s === 60 && total > 90 && !run.told) { run.told = true; say("One minute left."); } if (!s) finish(); }
  function top() { var r = $(".nt-wall").getBoundingClientRect(), h = 12; if (r.top < h || innerWidth < 761 || r.top > innerHeight * .4) scrollTo({ top: Math.max(0, r.top + scrollY - h), behavior: motion ? "smooth" : "auto" }); }
  function start() {
    var b = $("#start-btn"), my = Q; b.disabled = true;
    get(Q.l).then(function (j) {
      if (my !== Q || live) return; list = j.q[Q.s][Q.k]; split = (j.s[Q.s] || {})[Q.k] || []; if (Q.k === "ALL") split = []; got = []; learn(); live = true; over = false; run.told = false; root.classList.add("is-live"); pick.hidden = true; send("start");
      type.innerHTML = '<form autocomplete="off"><label for="nt-in">Name one</label><input id="nt-in" type="text" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="Last name"><button type="button" class="ga-go jn-second" id="nt-stop">Give up</button></form>';
      draw(); say("Go."); var box = $("#nt-in"); box.oninput = function () { look(0); }; type.querySelector("form").onsubmit = function (e) { e.preventDefault(); look(2); }; box.focus({ preventScroll: true }); top();
      $("#nt-stop").onclick = function () { if (this.dataset.sure) { finish(); return; } this.dataset.sure = 1; this.textContent = "Sure?"; box.focus({ preventScroll: true }); };
      sound("whistle"); until = Date.now() + total * 1000; tick = setInterval(run, 200);
    }, function () { b.disabled = false; say("The list did not load. Check your connection and try again."); });
  }
  function finish() {
    if (!live) return; live = false; over = true; clearInterval(tick); clearTimeout(wait); used = Math.min(total, Math.max(1, Math.round((Date.now() - (until - total * 1000)) / 1000))); send("finish");
    var n = got.length, all = n === Q.n, st = load(), b = (st.b = st.b || {})[Q.id], first = !b, better = first || n > b[0] || n === b[0] && all && used < b[1], m = 0; if (better) { st.b[Q.id] = [n, used]; save(st); }
    list.forEach(function (x, i) { if (!has(i)) put(i, Math.min(1400, m++ * 60), true); }); root.classList.remove("is-live"); root.classList.add("is-over"); clock.classList.remove("is-low"); type.innerHTML = ""; pick.hidden = false; clubs(); T.value = Q.k; sound(all ? "correct" : "wrong");
    say(all ? "Every slot is full." : "Time. The pale boards are the ones you missed."); if (!all && used < total) say("The pale boards are the ones you missed.");
    var h = '<h2 tabindex="-1">' + (all ? "All " + Q.n + " in " + mmss(used) : n + " of " + Q.n) + "</h2><p>";
    if (vs) h += "<b>" + (n > vs[0] || all && vs[0] === n && used < vs[1] ? "You beat your friend." : n < vs[0] || all && used > vs[1] ? "Your friend wins this one." : "Level with your friend.") + "</b> They had " + vs[0] + (vs[0] === Q.n ? " in " + mmss(vs[1]) : "") + ". ";
    else if (!first) h += better ? "<b>Your best yet on this list.</b> " : "Your best here is " + b[0] + (b[0] === Q.n ? " in " + mmss(b[1]) : "") + ". ";
    h += esc(Q.who) + " " + esc(Q.m[1]) + " since " + esc(Q.since) + '.</p><div class="jn-acts"><button type="button" class="ga-go nt-send">' + (vs ? "Send yours back" : "Challenge a friend") + '</button><button type="button" class="ga-go jn-second nt-again">Same list again</button><button type="button" class="ga-go jn-second nt-next">Another list</button><p class="cg-said" role="status"></p></div>';
    var more = Q.L.m.filter(function (r) { return r[2][Q.k] && r[0] !== Q.s; }); if (Q.k !== "ALL" && more.length) h += '<p class="nt-more">More ' + esc(Q.who) + ": " + more.map(function (r) { return '<button type="button" data-s="' + r[0] + '">' + esc(r[1]) + "</button>"; }).join("") + "</p>";
    endBox.innerHTML = h; endBox.hidden = false; endBox.querySelector("h2").focus({ preventScroll: true }); top();
  }
  function another() {   // same milestone, a club you have not done; then any other list of the league
    var b = load().b || {}, pool = [], rest = []; Q.L.m.forEach(function (r) { Object.keys(r[2]).forEach(function (k) { var id = Q.l + "-" + k + "-" + r[0]; if (id === Q.id) return; (r[0] === Q.s && !b[id] ? pool : rest).push([r[0], k, b[id]]); }); });
    if (!pool.length) pool = rest.filter(function (x) { return !x[2]; }); if (!pool.length) pool = rest; var x = pool[Math.floor(Math.random() * pool.length)]; go(Q.l, x[0], x[1]); up();
  }
  function up() { scrollTo({ top: Math.max(0, root.getBoundingClientRect().top + scrollY), behavior: motion ? "smooth" : "auto" }); $("#start-btn").focus({ preventScroll: true }); }
  function share() {
    send("share"); var said = endBox.querySelector(".cg-said"), n = got.length, text = Q.who + " " + Q.m[1] + " since " + Q.since + ": " + (n === Q.n ? "all " + n + " in " + mmss(used) : n + " of " + Q.n) + (Q.n <= 24 ? "\n" + list.map(function (x, i) { return has(i) ? "🟩" : "⬜"; }).join("") : "") + "\nSame list, same clock: " + location.origin + "/name-them-all?q=" + Q.id + "&vs=" + pack(Q, n, used) + "&utm_source=challenge";
    function no() { said.textContent = "Copying did not work here."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  root.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) return;
    if (t.id === "start-btn") start(); else if (t.classList.contains("nt-send")) share(); else if (t.classList.contains("nt-again")) { show(); up(); } else if (t.classList.contains("nt-next")) another(); else if (t.dataset.s) { go(Q.l, t.dataset.s, Q.k); up(); }
  });
  root.addEventListener("pointerover", function f(e) { if (e.target.id === "start-btn") get(Q.l).catch(function () {}); });
  show();
})();
