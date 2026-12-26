/* EBK · the daily $15 team (/<sport>/15-dollar-team): five spots, five players each at $5 to $1, 15 dollars. The price is the
   name, the score is the one season on the card, hidden until the five are locked in. Then they play a season against the 381
   teams that spend exactly $15 on the same board. Conf: #ft-conf (tools/build_15.cjs). Boards: /data/15/<sport>-<n>.json
   (tools/build_15_boards.cjs): rows [name, season, club, photo, price, games, score, ...numbers], boards of 25 places, $5 first.
   ?b=12 is an older day, ?b=p7 an extra board, &vs=<code> a friend's five on it. Saved: ebk_15_<sport>. */
(function () {
  "use strict";
  var root = document.getElementById("ft"), conf = document.getElementById("ft-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_15_" + C.sport, HERE = location.origin + "/" + C.sport + "/15-dollar-team", motion = document.documentElement.classList.contains("motion-on");
  var play = root.querySelector(".ft-play"), spots = [].slice.call(root.querySelectorAll(".ft-spot")), ball = root.querySelector(".ft-ball"), coins = root.querySelector(".ft-coins"), leftSay = root.querySelector(".ft-left"), go = root.querySelector(".ft-go"), lockBtn = go.querySelector(".ft-lock"), EMPTY = spots.map(function (b) { return b.innerHTML; });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function sum(a) { return a.reduce(function (n, x) { return n + x; }, 0); }
  function last(name) { var p = name.split(" "); return p.length > 2 && /^(jr\.?|sr\.?|i+|iv|v)$/i.test(p[p.length - 1]) ? p.slice(-2).join(" ") : p.length > 1 ? p.slice(1).join(" ") : name; }
  function pts(n) { return (n / 10).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }

  /* ---------- which board ---------- */
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(1, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5) + 1); }
  function day(n) { return new Date(Date.parse(C.base) + (n - 1) * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
  // a five as a short code: the five prices, tied to the board so a code from another board does not open
  function check(b, n) { var s = C.sport + b + ":" + n, h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return h; }
  function pack(b, p) { var n = p.reduce(function (n, x) { return n * 5 + x - 1; }, 0); return (n * 1296 + check(b, n)).toString(36); }
  function unpack(b, s) { var v = /^[0-9a-z]{1,6}$/.test(s || "") ? parseInt(s, 36) : -1, n = Math.floor(v / 1296), p = []; if (v < 0 || n > 3124 || v % 1296 !== check(b, n)) return null; for (var i = 0; i < 5; i++) { p.unshift(n % 5 + 1); n = Math.floor(n / 5); } return sum(p) > 15 ? null : p; }
  var NOW = today(), ask = new URLSearchParams(location.search), id = ask.get("b") || "", extra = /^p\d+$/.test(id) && +id.slice(1) >= 1 && +id.slice(1) <= C.spare;
  if (!extra) id = /^\d+$/.test(id) && +id >= 1 && +id <= NOW ? String(+id) : String(NOW);
  var isToday = !extra && +id === NOW, vs = ask.get("b") === id ? unpack(id, ask.get("vs")) : null, title = extra ? "Extra board " + id.slice(1) : isToday ? "Today’s board" : "Board No. " + id + ", " + day(+id);

  /* ---------- the board: S[slot][price] is a player ---------- */
  var S = null, photo = "", pick = [0, 0, 0, 0, 0], on = 0, done = false, busy = false, wait = null;
  function get() {
    var at = extra ? C.days + +id.slice(1) - 1 : (+id - 1) % C.days, file = Math.floor(at / C.per);
    return wait = wait || fetch("/data/15/" + C.sport + "-" + file + ".json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) {
      photo = x.photo; var b = x.boards[at % C.per];
      S = C.slots.map(function (g, s) { var row = {}; for (var k = 0; k < 5; k++) { var r = x.rows[b[s * 5 + k]]; row[r[4]] = { name: r[0], year: r[1], club: r[2], photo: /^https/.test(r[3]) ? r[3] : x.photo.indexOf("#") < 0 ? x.photo + r[3] : x.photo.replace("#", r[3]), price: r[4], games: r[5], score: Math.round(r[6] * 10), n: r.slice(7) }; } return row; });
    }).catch(function (e) { wait = null; throw e; });
  }
  function total(p) { return sum(p.map(function (x, s) { return x ? S[s][x].score : 0; })); }
  var FIELD = null;                                 // every five that costs exactly $15, weakest first
  function field() {
    if (FIELD) return FIELD; FIELD = [];
    for (var n = 0; n < 3125; n++) { for (var p = [], v = n, i = 0; i < 5; i++) { p.push(v % 5 + 1); v = Math.floor(v / 5); } if (sum(p) === 15) FIELD.push({ p: p, t: total(p) }); }
    return FIELD.sort(function (a, b) { return a.t - b.t; });
  }
  // the season: opponents spread evenly from the weakest to the best, in an order that is the same for everyone
  function season(p) {
    var f = field(), t = total(p), N = C.games, g = [], h = check(id, 1) + 1; for (var k = 0; k < N; k++) g.push(t >= f[Math.floor((k + .5) / N * f.length)].t);
    for (var i = N - 1; i; i--) { h = (h * 48271) % 2147483647; var j = h % (i + 1), x = g[i]; g[i] = g[j]; g[j] = x; }
    var w = sum(g.map(Number)); return { games: g, w: w, l: N - w, say: w + "-" + (N - w), beats: f.filter(function (x) { return x.t < t; }).length };
  }
  function line(x) {
    var n = x.n; if (C.sport === "nba") return n[0] + " points, " + n[1] + " rebounds, " + n[2] + " assists";
    var out = [], c = function (v) { return v.toLocaleString("en-US"); }, few = function (v, one) { return v + " " + one + (v === 1 ? "" : "s"); };
    if (C.sport === "mlb") return n.length === 4 ? (n[0] ? few(n[0], "win") + ", " : "") + (n[2] ? few(n[2], "save") + ", " : "") + n[1] + " strikeouts, " + n[3].toFixed(2) + " ERA" : n[0] + " hits, " + few(n[1], "homer") + ", " + n[2] + " runs, " + n[3] + " RBI" + (n[4] ? ", " + few(n[4], "steal") : "");
    if (C.sport === "nhl") return n.length === 3 ? few(n[0], "win") + ", " + (n[1] ? few(n[1], "shutout") + ", " : "") + c(n[2]) + " saves" : few(n[0], "goal") + ", " + few(n[1], "assist") + ", " + (n[2] > 0 ? "+" : n[2] < 0 ? "−" : "") + (n[2] ? Math.abs(n[2]) : "even") + ", " + n[3] + " shots";
    if (n[0] > 99) out.push(c(n[0]) + " passing yards, " + n[1] + " TD"); if (n[2] > 99 || !out.length && n[2] > n[4]) out.push(c(n[2]) + " rushing" + (n[3] ? ", " + n[3] + " TD" : "")); if (n[4] > 99 || !out.length) out.push(c(n[4]) + " receiving" + (n[5] ? ", " + n[5] + " TD" : "")); return out.join("; ");
  }
  function img(x, w) { return '<img src="' + esc(window.EBKD && EBKD.img ? EBKD.img(x.photo, w) : x.photo) + '" alt="" width="64" height="47" decoding="async" onerror="this.remove()">'; }

  /* ---------- picking ---------- */
  function money() { return 15 - sum(pick); }
  function open() { return pick.filter(function (x) { return !x; }).length; }
  // what a spot may cost now: a dollar stays back for every other empty spot
  function most(s) { return money() + pick[s] - (open() - (pick[s] ? 0 : 1)); }
  function spot(s) {
    var b = spots[s], x = S && pick[s] ? S[s][pick[s]] : null; b.disabled = !S || busy; b.classList.toggle("is-full", !!x); b.classList.toggle("is-on", s === on && !done);
    var html = x ? '<span class="ft-face">' + img(x, 160) + '</span><b class="ft-tag">$' + x.price + '</b><span class="ft-who">' + esc(last(x.name)) + "</span>" : EMPTY[s]; if (b._h !== html) { b._h = html; b.innerHTML = html; }
    b.setAttribute("aria-label", C.words[s] + (x ? ", " + x.name + ", $" + x.price : ", empty"));
  }
  function purse() { var m = money(); [].forEach.call(coins.children, function (c, i) { c.classList.toggle("is-spent", i >= m); }); leftSay.textContent = "$" + m + " left"; }
  function card(s, k) {
    var x = S[s][k]; return '<button type="button" class="ft-card" data-s="' + s + '" data-p="' + k + '"><span class="ft-pic">' + img(x, 160) + '</span><span class="ft-text"><b>' + esc(x.name) + "</b><span>" + esc(x.year + " " + x.club) + '</span></span><i class="ft-price">$' + k + "</i></button>";
  }
  function board() {
    return '<div class="ft-board">' + S.map(function (row, s) { return '<div class="ft-row" data-s="' + s + '" role="group" aria-label="' + C.words[s] + '"><h3><span>' + C.words[s] + "</span></h3>" + [5, 4, 3, 2, 1].map(function (k) { return card(s, k); }).join("") + "</div>"; }).join("") + "</div>";
  }
  function paint() {
    spots.forEach(function (b, s) { spot(s); }); purse();
    play.querySelectorAll(".ft-row").forEach(function (r) { r.classList.toggle("is-on", +r.dataset.s === on); });
    play.querySelectorAll(".ft-card").forEach(function (b) { var s = +b.dataset.s, k = +b.dataset.p, dear = !done && k > most(s) && pick[s] !== k; b.classList.toggle("is-mine", pick[s] === k); b.classList.toggle("is-dear", dear); if (!done) { b.setAttribute("aria-pressed", String(pick[s] === k)); dear ? b.setAttribute("aria-disabled", "true") : b.removeAttribute("aria-disabled"); } });
    var o = open(); lockBtn.disabled = !!o; lockBtn.textContent = o ? (o === 5 ? "Pick five players" : o + " more to pick") : "Play the season";
  }
  function say(t) { go.querySelector(".ft-say").textContent = t; }
  function fly(s, n, from) {
    if (!motion || !coins.animate) return; var to = spots[s].getBoundingClientRect(), all = coins.children;
    for (var i = 0; i < n; i++) (function (i) {
      var c = all[from - 1 - i]; if (!c) return; var r = c.getBoundingClientRect(), x = document.createElement("i"); x.className = "ft-fly"; x.style.cssText = "left:" + r.left + "px;top:" + r.top + "px;width:" + r.width + "px;height:" + r.height + "px"; document.body.appendChild(x);
      var dx = to.left + to.width / 2 - r.left - r.width / 2, dy = to.top + 28 - r.top - r.height / 2, a = x.animate([{ transform: "none" }, { transform: "translate(" + dx * .55 + "px," + (dy * .6 - 46) + "px) scale(1.5) rotateY(360deg)", offset: .55 }, { transform: "translate(" + dx + "px," + dy + "px) scale(.7) rotateY(720deg)", opacity: 1 }], { duration: 460, delay: i * 55, easing: "cubic-bezier(.4,0,.5,1)", fill: "both" });
      a.onfinish = a.oncancel = function () { x.remove(); };
    })(i);
  }
  function choose(s, k) {
    if (done || busy) return; var x = S[s][k];
    if (pick[s] === k) { pick[s] = 0; on = s; paint(); say(x.name + " is off. $" + money() + " left."); return; }
    if (k > most(s)) { var m = most(s); say("$" + k + " is too much here: every other empty spot needs a dollar. You can spend $" + m + " on this one."); sound("rim"); return; }
    var had = money() + pick[s]; pick[s] = k; fly(s, k, had); sound("thunk");
    for (var i = 1, next = s; i < 5 && pick[next]; i++) next = (s + i) % 5; on = open() ? next : s; paint();
    say(open() ? x.name + " for $" + k + ". $" + money() + " left for " + (open() === 1 ? "one spot." : open() + " spots.") : money() ? "Five picked, and $" + money() + " still in your pocket. Trade up, or play." : "Five picked, all 15 dollars spent.");
  }
  function start() {
    var b = document.getElementById("start-btn"); if (b) b.disabled = true;
    get().then(function () {
      send("start"); sound("whistle"); on = 0;
      play.innerHTML = board(); go.hidden = false; say("Start anywhere. " + (vs ? "Your friend’s record is waiting at the end." : "You see the scores when all five are in."));
      root.classList.add("is-live"); paint(); top(); var f = play.querySelector(".ft-row.is-on .ft-card"); if (f) f.focus({ preventScroll: true });
    }, function () { if (b) b.disabled = false; var p = play.querySelector(".ft-err") || play.appendChild(document.createElement("p")); p.className = "ft-err"; p.setAttribute("role", "status"); p.textContent = "The board did not load. Check your connection and try again."; });
  }
  function top() { var y = root.getBoundingClientRect().top - 76; if (Math.abs(y) > 8) window.scrollBy({ top: y, behavior: motion ? "smooth" : "auto" }); }

  /* ---------- the season ---------- */
  function move(p, hop) { ball.style.left = p[0] + "%"; ball.style.top = p[1] + "%"; if (hop) { ball.classList.remove("is-hop"); void ball.offsetWidth; ball.classList.add("is-hop"); } }
  function badge(s) { var x = S[s][pick[s]], b = spots[s]; if (!b.querySelector(".ft-pts")) { var e = document.createElement("i"); e.className = "ft-pts"; e.textContent = pts(x.score); b.appendChild(e); b._h = ""; b.setAttribute("aria-label", C.words[s] + ", " + x.name + ", $" + x.price + ", " + pts(x.score)); } }
  function lock() {
    if (open() || busy || done) return; busy = true; go.hidden = true; send("finish");
    var R = season(pick), st = load(), code = pack(id, pick), timers = [], over = false; st.d = st.d || {}; st.d[id] = code; st.n = (st.n || 0) + 1; st.w = Math.max(st.w || 0, R.w);
    if (isToday) { st.run = st.last === NOW - 1 ? (st.run || 0) + 1 : 1; st.last = NOW; } save(st);
    root.classList.remove("is-live"); root.classList.add("is-reveal"); spots.forEach(function (b, s) { b.classList.remove("is-on"); b.disabled = true; });
    play.innerHTML = '<div class="ft-season"><p class="ft-sum">Your five</p><p class="ft-big" aria-live="off">0.0</p><p class="ft-strip" aria-hidden="true">' + R.games.map(function (w) { return '<i class="' + (w ? "w" : "l") + '"></i>'; }).join("") + '</p><p class="ft-acts"><button type="button" class="ft-dark ft-skip">Skip</button></p></div>'; top();
    var big = play.querySelector(".ft-big"), cap = play.querySelector(".ft-sum"), ticks = play.querySelectorAll(".ft-strip i"); play.querySelector(".ft-skip").focus({ preventScroll: true });
    function end() { if (over) return; over = true; timers.forEach(clearTimeout); busy = false; finish(R); var h = play.querySelector(".ft-end h2"); if (h) h.focus({ preventScroll: true }); }
    function at(ms, f) { timers.push(setTimeout(f, ms)); }
    play.querySelector(".ft-skip").onclick = end; if (!motion) { end(); return; }
    move(C.start); ball.classList.add("is-out"); var t = 350, run = 0;
    (C.path || [0, 1, 2, 3, 4]).forEach(function (s) { var k = pick[s]; at(t, function () { move([C.spots[s][0], C.spots[s][1] - 4], true); }); at(t + 420, function () { badge(s); run += S[s][k].score; big.textContent = pts(run); sound("bounce"); }); t += 640; });
    at(t, function () { move(C.goal, true); }); at(t + 430, function () { root.classList.add("is-goal"); sound({ nba: "swish", nhl: "horn" }[C.sport] || "correct"); }); at(t + 900, function () { ball.classList.remove("is-out"); cap.textContent = C.games + " games against teams from this board"; big.textContent = "0-0"; });
    var w = 0, l = 0, step = C.games === 17 ? 130 : C.games === 82 ? 30 : 16; t += 1000; R.games.forEach(function (win, i) { at(t + i * step, function () { win ? w++ : l++; ticks[i].classList.add("is-in"); big.textContent = w + "-" + l; }); }); at(t + C.games * step + 500, end);
  }
  function word(R) { var p = R.w / C.games; return p === 1 ? "Nobody could have spent it better." : p >= .85 ? "That is a title team." : p >= .7 ? "That is a contender." : p >= .5 ? "A winning season." : p >= .3 ? "You paid for names." : "The board got you."; }
  function finish(R) {
    done = true; root.classList.remove("is-live", "is-reveal", "is-goal"); root.classList.add("is-done"); ball.classList.remove("is-out");
    var f = field(), best = f[f.length - 1], me = total(pick), F = vs && season(vs), them = vs && total(vs), st = load(), other = vs || best.p, perfect = me >= best.t;
    // the cheapest pick that came out on top of its spot, and the dearest one that came last
    var find = null, trap = null; S.forEach(function (row, s) { var o = [1, 2, 3, 4, 5].sort(function (a, b) { return row[b].score - row[a].score; }); if (o[0] <= 3 && (!find || o[0] < find.price)) find = row[o[0]]; if (o[4] >= 4 && (!trap || o[4] > trap.price)) trap = row[o[4]]; });
    var h = '<div class="ft-end"><p class="ft-sum">' + esc(title) + '</p><h2 class="ft-big" tabindex="-1">' + R.say + "</h2><p class=\"ft-lead\">" + word(R) + " Your five score " + pts(me) + " and beat " + R.beats + " of the 381 teams that spend exactly $15.</p>";
    if (vs) h += '<p class="ft-lead"><b>' + (me === them ? "Dead even with your friend" : me > them ? "You beat your friend" : "Your friend wins this one") + ", " + pts(me) + " to " + pts(them) + ".</b> They went " + F.say + ".</p>";
    h += '<p class="ft-acts"><button type="button" class="ga-go ft-share">' + (vs ? "Send yours back" : "Challenge a friend") + '</button><button type="button" class="ft-dark ft-more">Deal another board</button></p><p class="ft-note" role="status"></p>';
    if (isToday && window.EBKDay) { EBKDay.mark("ft", C.sport, Math.ceil(R.beats / 381 * 5)); h += EBKDay.after("ft", C.sport, !mine); }
    if (vs || !perfect) h += '<table class="ft-two"><thead><tr><th scope="col">Yours</th><th scope="col">' + (vs ? "Your friend’s" : "The best $15 team") + "</th></tr></thead><tbody>" + pick.map(function (k, s) { return "<tr>" + [S[s][k], S[s][other[s]]].map(function (x, i) { return "<td" + (S[s][k].score === S[s][other[s]].score ? "" : (S[s][k].score > S[s][other[s]].score) === !i ? ' class="up"' : "") + "><b>" + esc(x.name) + "</b> <i>$" + x.price + "</i><span>" + pts(x.score) + "</span></td>"; }).join("") + "</tr>"; }).join("") + "<tr class=\"all\"><td>All five<span>" + pts(me) + "</span></td><td>All five<span>" + pts(total(other)) + "</span></td></tr></tbody></table>";
    if (vs && !perfect) h += "<p>The best $15 team here: " + best.p.map(function (k, s) { return esc(last(S[s][k].name)) + " $" + k; }).join(", ") + ". It scores " + pts(best.t) + ".</p>";
    if (find) h += "<p><b>The find:</b> " + esc(find.name) + " in " + find.year + " for $" + find.price + ". " + cap(line(find)) + ".</p>"; if (trap) h += "<p><b>The trap:</b> " + esc(trap.name) + " in " + trap.year + " for $" + trap.price + ". " + cap(line(trap)) + ".</p>";
    var run = isToday && st.run > 1 ? st.run + " days in a row. " : "";
    h += '<p class="ft-links">' + run + (extra ? '<a href="/' + C.sport + '/15-dollar-team">Today’s board</a>' : +id > 1 ? '<a href="?b=' + (+id - 1) + '">' + (isToday ? "Yesterday’s board" : "The day before") + "</a>" : "") + (isToday || extra ? "" : '<a href="/' + C.sport + '/15-dollar-team">Today’s board</a>') + C.others.map(function (o) { return '<a href="/' + o[0] + '/15-dollar-team">$15 ' + o[1] + " team</a>"; }).join("") + "</p></div>";
    h += '<div class="ft-tabs" role="group" aria-label="Spot">' + C.slots.map(function (g, s) { return '<button type="button" data-t="' + s + '">' + g + "</button>"; }).join("") + '</div><h3 class="ft-all">All 25 scores</h3>' + board();
    play.innerHTML = h; on = 0; paint(); spots.forEach(function (b, s) { b.disabled = false; badge(s); });
    play.querySelectorAll(".ft-card").forEach(function (b) { var s = +b.dataset.s, x = S[s][b.dataset.p], e = document.createElement("div"); e.className = b.className + (best.p[s] === x.price ? " is-best" : ""); e.dataset.s = s; e.innerHTML = b.innerHTML + '<i class="ft-pts">' + pts(x.score) + "</i>"; var p = e.querySelector(".ft-text"); p.insertAdjacentHTML("beforeend", '<span class="ft-line">' + esc(line(x)) + "</span>"); b.replaceWith(e); });
    tab(0); play.querySelector(".ft-share").onclick = function () { share(R); }; play.querySelector(".ft-more").onclick = more;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function tab(s) { on = s; play.querySelectorAll(".ft-row").forEach(function (r) { r.classList.toggle("is-on", +r.dataset.s === s); }); play.querySelectorAll(".ft-tabs button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.t === s)); }); }
  function more() { var d = load().d || {}, n = 1; while (n < C.spare && d["p" + n]) n++; location.href = "?b=p" + n + "#ft"; }
  function share(R) {
    send("share"); var note = play.querySelector(".ft-note"), sq = pick.map(function (k, s) { var r = [1, 2, 3, 4, 5].filter(function (q) { return S[s][q].score > S[s][k].score; }).length; return r === 0 ? "🟩" : r < 3 ? "🟨" : "⬛"; }).join("");
    var text = "$15 " + C.name + " team" + (extra ? "" : " No. " + id) + ": " + R.say + "\n" + pick.map(function (k) { return "$" + k; }).join(" ") + "\n" + sq + "\nSame 25 players, your turn.\n" + HERE + "?b=" + id + "&vs=" + pack(id, pick) + "&utm_source=challenge";
    function no() { note.textContent = "Copying is blocked here. The address of this page works too."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { note.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }

  root.addEventListener("click", function (e) {
    var c = e.target.closest("button.ft-card"), b = e.target.closest(".ft-spot"), t = e.target.closest(".ft-tabs button");
    if (c) choose(+c.dataset.s, +c.dataset.p); else if (b && S && !busy) { if (done) tab(+b.dataset.s); else { on = +b.dataset.s; paint(); say(C.words[on] + ": up to $" + most(on) + "."); } } else if (t) tab(+t.dataset.t); else if (e.target.closest(".ft-lock")) lock(); else if (e.target.closest("#start-btn")) start();
  });

  /* ---------- the way in ---------- */
  var mine = unpack(id, (load().d || {})[id]);
  if (mine) get().then(function () { pick = mine; finish(season(pick)); }, function () {});
  else {
    var h = play.querySelector("h2"), p = play.querySelector("p"), b = document.getElementById("start-btn");
    if (vs) { h.textContent = "Your friend sent you a board"; p.textContent = "Same 25 players, same 15 dollars. Beat their record."; b.textContent = "Take the board"; get().then(function () { if (!root.classList.contains("is-live") && !done) p.textContent = "They went " + season(vs).say + " with it. Same 25 players, same 15 dollars."; }, function () {}); }
    else if (!isToday) { h.textContent = title; p.textContent = extra ? "Not a daily one, so nothing rides on it. Same rules, 25 new cards." : "An older day. It does not touch your days in a row."; b.textContent = "Deal the board"; }
  }
  if (location.hash === "#ft" && root.scrollIntoView) root.scrollIntoView();
})();
