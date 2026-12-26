/* EBK · /group: one link, everyone's Daily Slate score. Opened plain it starts a table (or shows yours), with ?g=<id> it
   shows that table, joined or not. What is kept where, and the sending of scores: ebk-group.js. */
(function () {
  "use strict";
  var T = window.EBKGroup, Q = window.EBKQuiz, root = document.getElementById("gt"), head = document.getElementById("gt-h"), now = document.getElementById("gt-now"), tabs = document.getElementById("gt-tabs");
  var STOPS = [["hl", 40, "Five calls"], ["dc", 30, "Deep Cut"], ["gr", 30, "Grid"], ["ot", 25, "OT"]], FULL = 125, DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var SPORT = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "Premier League", cfb: "college football" };
  var g = (/[?&]g=([a-z0-9]{10})(?:&|$)/.exec(location.search) || [])[1] || "", bad = /[?&]g=/.test(location.search) && !g, name = "", all = [], view = "today", today = Q.etDate(), touched = Date.now(), clock = 0;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function $(q) { return root.querySelector(q); }
  function moves() { return document.documentElement.classList.contains("motion-on"); }
  function clean(n) { return window.EBKF && EBKF.nameIssue && EBKF.nameIssue(n) ? "Player" : n; }
  function weekday(d) { return (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7; }                         // Monday is 0
  function left() { var m = Math.max(1, Math.ceil(Q.msToReset() / 6e4)); return (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + "m"; }
  function short(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
  function and(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function total(r) { return r ? Math.max(0, r.hl) + Math.max(0, r.dc) + Math.max(0, r.gr) + Math.max(0, r.ot) : 0; }
  function count(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }

  /* ---- the standings ---- */
  function people() {
    var by = {}, mine = T.seat(g);
    all.forEach(function (r) {
      if (!STOPS.every(function (s) { return r[s[0]] >= -1 && r[s[0]] <= s[1]; })) return;
      var p = by[r.m] = by[r.m] || { m: r.m, n: r.n, at: "", days: {}, me: !!mine && mine.m === r.m }; p.days[r.d] = r; if (r.d >= p.at) { p.at = r.d; p.n = clean(r.n); }
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  function ranked(list, pts) {
    list.forEach(function (p) { p.pts = pts(p); });
    list.sort(function (a, b) { return b.pts - a.pts || (b.on ? 1 : 0) - (a.on ? 1 : 0) || a.n.localeCompare(b.n); });
    list.forEach(function (p, i) { p.rank = i && list[i - 1].pts === p.pts ? list[i - 1].rank : i + 1; });
    return list;
  }
  function forToday() { return ranked(people().map(function (p) { p.r = p.days[today]; p.on = !!p.r && STOPS.some(function (s) { return p.r[s[0]] >= 0; }); return p; }), function (p) { return total(p.r); }); }
  function forWeek() {
    var mon = Q.addDays(today, -weekday(today));
    return ranked(people().map(function (p) { p.week = DAYS.map(function (_, i) { return p.days[Q.addDays(mon, i)]; }); p.on = p.week.some(function (r) { return total(r); }); return p; }), function (p) { return p.week.reduce(function (n, r) { return n + total(r); }, 0); });
  }
  function toPlay(r) { return STOPS.slice(0, 3).filter(function (s) { return !r || r[s[0]] < 0; }).map(function (s) { return s[2]; }); }

  function row(p) {
    var what, body;
    if (view === "today") {
      var rest = toPlay(p.r); what = !p.on ? "Not played yet today" : rest.length ? "Still to play: " + rest.join(", ") : p.r.ot < 0 ? "Slate done, no overtime yet" : "Slate done, +" + p.r.ot + " in overtime";
      body = '<div class="gt-lanes" aria-hidden="true">' + STOPS.map(function (s) { var v = p.r ? p.r[s[0]] : -1; return '<span class="' + (v < 0 ? "wait" : "") + '"><u style="width:' + (v > 0 ? v / s[1] * 100 : 0) + '%"></u></span>'; }).join("") + "</div>";
    } else {
      var n = p.week.filter(function (r) { return total(r); }).length; what = n ? n + (n === 1 ? " day" : " days") + " played" : "Nothing yet this week";
      body = '<div class="gt-days" aria-hidden="true">' + p.week.map(function (r, i) { var v = total(r); return '<span class="' + (i > weekday(today) ? "wait" : "") + '"><u style="height:' + v / FULL * 100 + '%"></u></span>'; }).join("") + "</div>";
    }
    return '<li data-m="' + esc(p.m) + '" class="' + (p.me ? "is-me" : "") + (p.on ? "" : " is-out") + '"><i>' + (p.on ? p.rank : "") + "</i><p><b>" + esc(p.n) + (p.me ? " <small>you</small>" : "") + "</b><span>" + what + "</span></p><em>" + p.pts + "</em>" + body + "</li>";
  }
  // rows slide to their new place and the lanes grow by what came in
  function put(ol, html) {
    var was = {}; [].forEach.call(ol.children, function (li) { was[li.dataset.m] = { y: li.offsetTop, u: [].map.call(li.querySelectorAll("u"), function (u) { return [u.style.width, u.style.height]; }) }; });
    ol.innerHTML = html; if (!moves() || !Object.keys(was).length) return;
    [].forEach.call(ol.children, function (li) {
      var o = was[li.dataset.m]; if (!o) { li.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "ease-out" }); return; }
      if (o.y !== li.offsetTop) li.animate([{ transform: "translateY(" + (o.y - li.offsetTop) + "px)" }, { transform: "none" }], { duration: 620, delay: 260, fill: "backwards", easing: "cubic-bezier(.3, 1.2, .45, 1)" });
      [].forEach.call(li.querySelectorAll("u"), function (u, i) { var k = u.style.width ? "width" : "height", from = o.u[i] && o.u[i][k === "width" ? 0 : 1]; if (from && from !== u.style[k]) { var a = {}, b = {}; a[k] = from; b[k] = u.style[k]; u.animate([a, b], { duration: 520, easing: "ease-out" }); } });
    });
  }
  var KEYS = '<div class="gt-key gt-lanes" aria-hidden="true">' + STOPS.map(function (s) { return "<span>" + s[2] + " <b>" + s[1] + "</b></span>"; }).join("") + "</div>",
    WEEK = '<div class="gt-key gt-days" aria-hidden="true">' + DAYS.map(function (d) { return "<span>" + d.slice(0, 1) + "</span>"; }).join("") + "</div>";

  function yesterday() {
    var y = Q.addDays(today, -1), top = 0, who = [];
    people().forEach(function (p) { var t = total(p.days[y]); if (t > top) { top = t; who = []; } if (t && t === top) who.push(p.me ? "You" : p.n); });
    return !top ? "" : who.length === 1 ? who[0] + " won yesterday with " + top + "." : and(who.slice(0, 4)) + " shared yesterday on " + top + ".";
  }
  function stand() {
    var list = view === "today" ? forToday() : forWeek(), y = yesterday();
    $("#gt-key").innerHTML = view === "today" ? KEYS : WEEK; $("#gt-list").className = "gt-list gt-" + view; put($("#gt-list"), list.slice(0, 40).map(row).join(""));
    $("#gt-none").textContent = list.length ? list.length > 40 ? "The first 40 of " + list.length + "." : "" : "Nobody here yet this week. Join and be the first.";
    $("#gt-yes").textContent = y; $("#gt-yes").hidden = !y;
    [].forEach.call(root.querySelectorAll("[data-view]"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === view)); });
  }

  /* ---- sending things out ---- */
  function url() { return "https://eliteballknowledge.web.app/group?g=" + g + "&utm_source=share"; }
  function pass(text, done) {
    var said = $("#gt-said"), copy = function () { try { navigator.clipboard.writeText(text).then(function () { said.textContent = done; }, no); } catch (e) { no(); } }, no = function () { said.innerHTML = 'Copy this link: <span class="gt-link">' + esc(url()) + "</span>"; };
    count("share"); if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  function invite() { pass("You have a seat at " + name + ", our sports trivia table. One score a day, no account.\n\n" + url(), "Link copied. Paste it in your group chat."); }
  function tell() {
    var list = forToday().filter(function (p) { return p.on; });
    pass("EBK table: " + name + " · " + short(today) + "\n" + (list.slice(0, 8).map(function (p) { var rest = toPlay(p.r).length; return p.rank + ". " + p.n + " " + p.pts + (rest ? ", still playing" : ""); }).join("\n") || "Nobody has played yet. Go first.") + "\n\n" + url(), "Today’s table copied.");
  }

  /* ---- the sheet beside it ---- */
  function field(id, label, max, val, hint) { return '<label for="' + id + '">' + label + '</label><input id="' + id + '" maxlength="' + max + '" autocomplete="' + (id === "gt-me" ? "nickname" : "off") + '" value="' + esc(val || "") + '" placeholder="' + hint + '" required>'; }
  function startForm() { return '<form class="gt-form" id="gt-start">' + field("gt-name", "Name the table", 20, "", "Sunday Crew") + field("gt-me", "Your name on it", 20, T.load().me, "What your friends call you") + '<p class="gt-err" role="alert"></p><button type="submit" class="ga-go">Start the table</button></form>'; }
  function wrong(v, what) {
    var c = window.EBKF && EBKF.nameIssue ? EBKF.nameIssue(v) : v.length < 2 ? "ebk/name-short" : null;
    return !c ? "" : c === "ebk/name-short" ? what + " needs at least two letters." : c === "ebk/name-profane" ? "Pick another name for " + (what === "Your name" ? "yourself." : "the table.") : what + " can have letters, numbers, spaces and emoji.";
  }
  function wire(form, run) {
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var err = form.querySelector(".gt-err"), b = form.querySelector("button"), inputs = [].slice.call(form.querySelectorAll("input")), vals = inputs.map(function (i) { return i.value.replace(/\s+/g, " ").trim(); }), at = -1, word = "";
      vals.some(function (v, i) { word = wrong(v, inputs[i].id === "gt-me" ? "Your name" : "The table’s name"); at = i; return word; });
      if (word) { err.textContent = word; inputs[at].focus(); return; }
      err.textContent = ""; b.disabled = true; var was = b.textContent; b.textContent = "One moment";
      run.apply(null, vals).then(function (t) {
        if (!t.kept) { b.disabled = false; b.textContent = was; err.textContent = "This browser keeps nothing between visits (a private window?), so it can’t hold your seat."; return; }
        g = t.g; name = t.n; view = "today"; history.replaceState(null, "", "/group?g=" + g); go(true);
      }).catch(function () { b.disabled = false; b.textContent = was; err.textContent = "That didn’t go through. Check your connection and try again."; });
    });
  }
  function side() {
    var box = $("#gt-side"), seat = T.seat(g); clearInterval(clock);
    if (!seat) {
      box.innerHTML = "<h2>Take a seat</h2><p class=\"ga-n\">Play the Daily Slate and your score lands here by itself. No account, no email.</p><form class=\"gt-form\" id=\"gt-join\">" + field("gt-me", "Your name", 20, T.load().me, "What your friends call you") + '<p class="gt-err" role="alert"></p><button type="submit" class="ga-go">Join the table</button></form>';
      wire($("#gt-join"), function (me) { return T.join(g, name, me); }); return;
    }
    var p = T.points(), next = p.hl < 0 ? ["Five calls", "Higher or lower, five times. Worth 40.", "/slate", "Make five calls"] : p.dc < 0 ? ["Deep Cut", "One hard question, three guesses. Worth 30.", "/deep-cut", "Play Deep Cut"] : p.gr < 0 ? ["Today’s " + (SPORT[p.sport] || "") + " grid", "Nine squares, one try. Worth 30.", "/" + p.sport + "/player-grid", "Play the grid"] : null, ot = next ? null : EBKDay.list().filter(function (x) { return !x.done; })[0], open = p.hl < 0 && p.dc < 0 && p.gr < 0;
    if (ot) next = [ot.name, "The slate is done. Overtime is worth up to 5 more a game.", ot.href, "Play " + ot.name];
    box.innerHTML = (next ? "<h2>" + (open ? "You start with: " : ot ? "Overtime: " : "Next for you: ") + next[0] + '</h2><p class="ga-n">' + next[1] + '</p><a class="ga-go" href="' + next[2] + '">' + next[3] + "</a>" : "<h2>You are done for today: " + total(p) + ' of 125</h2><p class="ga-n">A new slate opens in ' + left() + ".</p>") +
      '<h2>Fill the table</h2><p class="ga-n">Whoever opens the link can pick a name and sit down.</p><div class="gt-acts"><button type="button" class="' + (next ? "ga-all" : "ga-go") + '" id="gt-invite">Send the link</button><button type="button" class="ga-all" id="gt-tell">Share today’s table</button></div><p class="gt-said" id="gt-said" role="status"></p>' +
      '<details class="gt-more"><summary>More about this table</summary><p class="ga-n">Anyone with the link sees the names and scores on it. Scores come from each player’s own browser, so this one runs on trust. Days are cleared after about a month.</p><p class="gt-acts"><button type="button" class="ga-all" id="gt-new">Start another table</button><button type="button" class="ga-all" id="gt-leave">Leave this table</button></p></details>';
    $("#gt-invite").onclick = invite; $("#gt-tell").onclick = tell; $("#gt-new").onclick = function () { g = ""; history.replaceState(null, "", "/group?new"); first(); head.focus(); };
    $("#gt-leave").onclick = function () { if (!this.dataset.sure) { this.dataset.sure = 1; this.textContent = "Leave for good? Your scores stay up this week"; return; } T.leave(g); location.href = "/group"; };
  }
  function chips() {
    var t = T.load().t; tabs.hidden = t.length < 2; tabs.innerHTML = t.length < 2 ? "" : t.map(function (x) { return '<a href="/group?g=' + x.g + '"' + (x.g === g ? ' aria-current="page"' : "") + ">" + esc(x.n) + "</a>"; }).join("");
  }

  /* ---- the states of the page ---- */
  function title(t, line) { head.textContent = t; now.textContent = line; }
  function first(msg) {                                                              // no table yet: what it is, and how one starts
    chips(); title("Your group, one table", msg || "One link for the group chat. Everyone plays the Daily Slate, and every score lands on the table by itself.");
    root.innerHTML = '<section class="ga-sheet"><h2>Start a table</h2><p class="ga-n">Free, no account, takes ten seconds.</p>' + startForm() + '</section><section class="ga-sheet gt-ex"><h2>What it looks like</h2><p class="ga-n">An example. Each day is one score: five calls, a Deep Cut and a grid make 100, and overtime (OT) adds up to 25.</p><div id="gt-key">' + KEYS + '</div><ol class="gt-list gt-today" id="gt-list"></ol></section>';
    wire($("#gt-start"), T.make);
    var ex = [["a", "Your brother", 32, 20, -1, 4], ["b", "You", 24, 10, -1, 9], ["c", "That one friend", 16, -1, -1, -1]];
    function show() { view = "today"; put($("#gt-list"), ranked(ex.map(function (e) { return { m: e[0], n: e[1], on: true, r: { hl: e[2], dc: e[3], gr: e[4], ot: e[5] } }; }), function (p) { return total(p.r); }).map(row).join("")); }
    show(); setTimeout(function () { if (g || !$(".gt-ex")) return; ex[1][4] = 27; show(); }, moves() ? 1800 : 0);
  }
  function frame() {
    chips(); title(name, "");
    root.innerHTML = '<section class="ga-sheet gt-main" aria-label="Standings"><div class="gt-bar"><div class="gt-pick" role="group" aria-label="Show"><button type="button" data-view="today">Today</button><button type="button" data-view="week">This week</button></div><p id="gt-yes" hidden></p></div><div id="gt-key"></div><ol class="gt-list" id="gt-list"></ol><p class="ga-n" id="gt-none"></p></section><section class="ga-sheet" id="gt-side" aria-label="Your seat"></section>';
    [].forEach.call(root.querySelectorAll("[data-view]"), function (b) { b.onclick = function () { view = b.dataset.view; $("#gt-list").innerHTML = ""; stand(); }; });
  }
  function line() { now.textContent = DAYS[weekday(today)] + ", " + short(today) + ". " + (T.seat(g) ? "" : "You are invited. ") + "The slate is worth 100, overtime up to 25 more. New games in " + left() + "."; }
  function fetchAll() { return T.rows(g, Q.addDays(today, -7)).then(function (r) { all = r; }); }
  function go(focus) {
    if (!root.querySelector("#gt-side")) root.innerHTML = '<p class="gt-wait" role="status">Setting the table</p>';
    Promise.all([T.open(g), T.sync().then(fetchAll)]).then(function (r) {
      if (!r[0]) { var lost = g; g = ""; T.leave(lost); return first("That table isn’t here. Check the link with whoever sent it, or start your own."); }
      name = clean(r[0].n) === r[0].n ? r[0].n : "The table"; document.title = name + " | EBK"; frame(); line(); stand(); side(); if (focus) { head.focus({ preventScroll: true }); scrollTo(0, 0); }
    }).catch(function () {
      title("The table didn’t load", "Check your connection, then try again."); root.innerHTML = '<p class="gt-wait"><button type="button" class="ga-go">Try again</button></p>'; $("button").onclick = function () { go(); };
    });
  }
  function sorted(a) { return a.slice().sort(function (x, y) { return x.m + x.d < y.m + y.d ? -1 : 1; }); }
  function fresh() {                                                                 // only today's rows: a small read
    if (!g || !$("#gt-list") || !$("#gt-side")) return; if (Q.etDate() !== today) { today = Q.etDate(); return go(); }
    T.rows(g, today).then(function (r) { var was = JSON.stringify(sorted(all)), at = r.map(function (x) { return x.m + x.d; }); all = all.filter(function (x) { return at.indexOf(x.m + x.d) < 0; }).concat(r); line(); if (was !== JSON.stringify(sorted(all))) stand(); }, function () {});
  }
  ["pointerdown", "keydown", "scroll"].forEach(function (e) { addEventListener(e, function () { touched = Date.now(); }, { passive: true }); });
  setInterval(function () { if (!document.hidden && Date.now() - touched < 6e5) fresh(); }, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { touched = Date.now(); fresh(); } });
  addEventListener("pageshow", function (e) { if (e.persisted && g) go(); });
  T.onSent(function () { if ($("#gt-side")) { fresh(); side(); } });

  if (!g && !bad && !/[?&]new/.test(location.search) && T.load().t.length) { g = T.load().t[0].g; history.replaceState(null, "", "/group?g=" + g); }
  T.ready().then(function () { if (g) go(); else first(bad ? "That link is missing a piece. Ask for it again, or start your own table." : ""); });
})();
