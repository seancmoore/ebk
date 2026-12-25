/* EBK · Leaderboard: rankings from Firestore, hung in the rafters.
   Boards: best run per sport + game, per-sport totals, per-game totals (across sports), overall total, most games
   played. Totals = sum of a player's best runs in each mode they have played. The hidden selects #cat #sport #game
   are the state; the balls and the game names set them. /leaderboard?sport=nba&game=stat-line opens on that board. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var catSel = $("#cat"), sportSel = $("#sport"), gameSel = $("#game"), board = $("#board"), status = $("#status"), pod = $("#podium"), tw = $("#lb-tw"), mine = $("#lb-me"), res = $("#lb-res");
  var MOVE = !!(window.EBKMotion && EBKMotion.on), WIDE = matchMedia("(min-width: 901px)");
  var METRIC = { "higher-lower": "Best streak", "stat-line": "Best score", "career-path": "Best score", "player-grid": "Best grid, out of 9" };
  var NAME = { nfl: "NFL", cfb: "College football", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "Premier League" }, GAME = { "higher-lower": "Higher or Lower", "stat-line": "Stat Line", "career-path": "Career Path", "player-grid": "Player Grid" };
  var PLACE = ["1st", "2nd", "3rd"], FLAG = '<svg viewBox="0 0 19 21" aria-hidden="true"><path fill="currentColor" d="M1 0h2.6v21H1zM4.6 1.2C8 -.4 10.500 3.400 18 1.600L15.400 6.600 18 11.800C10.500 13.600 8 9.800 4.600 11.400z"/></svg>';
  function esc(s) { return String(s).replace(/[<>&"']/g, function (c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function snd(n) { try { EBKS.play(n); } catch (e) {} }
  function num(v) { return v == null ? "-" : (Math.round(Number(v) * 10) / 10).toLocaleString("en-US"); }
  function nth(n) { var t = n % 100, o = n % 10; return n + (t > 10 && t < 14 ? "th" : o === 1 ? "st" : o === 2 ? "nd" : o === 3 ? "rd" : "th"); }
  function plays(r) { var n = r.plays || 0; return n.toLocaleString("en-US") + (n === 1 ? " game" : " games"); }

  /* ---------- which board ---------- */
  var ask = new URLSearchParams(location.search), sport = NAME[ask.get("sport")] ? ask.get("sport") : "nfl", game = GAME[ask.get("game")] ? ask.get("game") : "higher-lower";
  EBK.sports.filter(function (s) { return EBK.sportLive(s.key); }).forEach(function (s) { sportSel.add(new Option(NAME[s.key] || s.name, s.key)); });
  Object.keys(GAME).forEach(function (g) { gameSel.add(new Option(GAME[g], g)); });
  // three words cover the five old rankings: a sport and a game, a sport and all games, all sports and a game, all and all, and most played
  var want = { sport: sport, game: game }, by = ask.get("by");
  if (by === "sport") want.game = ""; else if (by === "game-all") want.sport = ""; else if (by === "overall") want = { sport: "", game: "" }; else if (by === "plays") want = { sport: "", game: "plays" };
  function settle() {
    if (want.game === "plays") want.sport = "";
    if (want.sport && want.game && !EBK.isLive(want.sport, want.game)) want.game = "higher-lower";
    catSel.value = want.game === "plays" ? "plays" : want.sport && want.game ? "game" : want.sport ? "sport" : want.game ? "game-all" : "overall";
    if (want.sport) sportSel.value = want.sport; if (want.game && want.game !== "plays") gameSel.value = want.game;
    all("#sport-chips button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === want.sport)); });
    all("#game-chips button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.v === want.game)); var off = !!(want.sport && GAME[b.dataset.v] && !EBK.isLive(want.sport, b.dataset.v)); if (off) { b.setAttribute("aria-disabled", "true"); b.title = NAME[want.sport] + " has no " + GAME[b.dataset.v]; } else { b.removeAttribute("aria-disabled"); b.removeAttribute("title"); } });
    if (window.EBKLooks && EBKLooks.ball) EBKLooks.ball(want.sport || "nba");
    var a = want.game === "plays" ? ["Most games", "played"] : [want.sport ? NAME[want.sport] : "All sports", want.game ? GAME[want.game] : "All games"];
    $("#lb-what").innerHTML = "<span>" + esc(a[0]) + "</span><span>" + esc(a[1]) + "</span>"; document.title = (want.game === "plays" ? "Most games played" : a.join(", ")) + " | Leaderboard | EBK";
    var c = catSel.value; $("#metric").textContent = c === "game" ? METRIC[want.game] : c === "plays" ? "Games played" : "Best runs added up";
  }
  function url() { var q = new URLSearchParams(location.search), c = catSel.value; ["sport", "game", "by"].forEach(function (k) { q.delete(k); }); if (c !== "game") q.set("by", c); if (want.sport) q.set("sport", want.sport); if (want.game && want.game !== "plays") q.set("game", want.game); try { history.replaceState(null, "", location.pathname + "?" + q); } catch (e) {} }
  $("#sport-chips").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b || b.dataset.v === want.sport) return; want.sport = b.dataset.v; if (want.game === "plays") want.game = want.sport ? "higher-lower" : ""; if (MOVE) { b.classList.remove("hop"); void b.offsetWidth; b.classList.add("hop"); } snd("bounce"); settle(); url(); load(); });
  $("#game-chips").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b || b.dataset.v === want.game || b.getAttribute("aria-disabled")) return; want.game = b.dataset.v; snd("click"); settle(); url(); load(); });
  // anything that sets the selects directly still works
  catSel.addEventListener("change", function () { var c = catSel.value; want.sport = c === "game" || c === "sport" ? sportSel.value : ""; want.game = c === "plays" ? "plays" : c === "game" || c === "game-all" ? gameSel.value : ""; settle(); load(); });
  sportSel.addEventListener("change", function () { want.sport = sportSel.value; settle(); load(); }); gameSel.addEventListener("change", function () { want.game = gameSel.value; settle(); load(); });

  /* ---------- reading ---------- */
  var run = 0, tries = 0, held = {}, KEEP = 60000;
  function read() {
    var c = catSel.value, k = c + "|" + want.sport + "|" + want.game, h = held[k]; if (h && Date.now() - h.at < KEEP) return Promise.resolve(h);
    var f = c === "sport" ? "s_" + want.sport : c === "game-all" ? EBKF.gameField(want.game) : c === "plays" ? "plays" : "overall";
    var p = c === "game" ? EBKF.leaderboard(want.sport, want.game, 100) : EBKF.topTotals(f, 100).then(function (rows) { return rows.filter(function (r) { return (r[f] || 0) > 0; }); });
    return p.then(function (rows) { return (held[k] = { at: Date.now(), rows: rows, of: c === "game" ? function (r) { return r.best; } : function (r) { return r[f]; } }); });
  }
  function load(quiet) {
    var me = ++run, up = MOVE && pod.classList.contains("down") && !quiet ? 330 : 0; tries = quiet ? tries : 0;
    if (!quiet) { pod.classList.remove("down"); if (!MOVE) pod.classList.add("rolled"); pod.setAttribute("aria-busy", "true"); status.textContent = "Reading the board"; mine.setAttribute("aria-busy", "true"); }
    (function go() {
      if (me !== run) return;
      if (!window.EBKF || !EBKF.leaderboard) { if (++tries > 40) return fail(); return setTimeout(go, 200); }
      var t0 = Date.now(); read().then(function (d) { setTimeout(function () { if (me === run) show(d, quiet); }, Math.max(0, up - (Date.now() - t0))); }, function (e) { if (me === run) { if (window.console) console.info("leaderboard", e && e.message); fail(); } });
    })();
  }

  /* ---------- hanging ---------- */
  function flag(r, isMe) { return isMe ? "" : '<button type="button" class="flag" title="Report this name" aria-label="Report the name ' + esc(r.name || "Player") + '" data-uid="' + esc(r.uid || "") + '" data-name="' + esc(r.name || "") + '">' + FLAG + "</button>"; }
  // a long one-word name may break where a person would break it: TheLongName, name_99
  function parts(n) { return String(n).replace(/([a-z])([A-Z0-9])/g, "$1\u200b$2").replace(/([_.\-])/g, "$1\u200b"); }
  function soft(n) { return esc(parts(n)); }
  function banner(r, i, d, uid) {
    if (!r) return '<div class="cl"><span class="pl">' + PLACE[i] + '</span><p class="ml">is open</p></div>'; var isMe = uid && r.uid === uid, v = num(d.of(r));
    return '<div class="cl"><span class="pl">' + PLACE[i] + '</span><div class="nm" data-fit><span>' + soft(r.name || "Player") + (isMe ? '<em class="you" style="font-style:normal">You</em>' : "") + '</span></div><b class="nu" data-len="' + v.length + '">' + v + '</b><p class="ml">' + (catSel.value === "plays" ? esc($("#metric").textContent) : plays(r)) + "</p>" + flag(r, isMe) + "</div>";
  }
  function fit() {
    var c = fit.c || (fit.c = document.createElement("canvas").getContext("2d"));
    all("[data-fit]", pod).forEach(function (e) { e.style.fontSize = ""; var s = getComputedStyle(e), px = parseFloat(s.fontSize), w = e.clientWidth - 6, t = e.firstChild.firstChild.data; if (w < 20) return; c.font = s.fontWeight + " " + px + "px " + s.fontFamily; var longest = Math.max.apply(null, t.split(/[\s\u200b]+/).map(function (x) { return c.measureText(x).width; })), tot = c.measureText(t).width, k = Math.min(1, w / longest, w * 1.9 / tot), one = !/\s/.test(t) && w / tot > 0.6;          // a one-word name is set smaller before it is ever broken
      e.style.whiteSpace = one ? "nowrap" : ""; if (one) k = Math.min(1, w / tot); if (k < 1) e.style.fontSize = Math.max(14, Math.floor(px * k * 10) / 10) + "px"; });
    all(".nu", pod).forEach(function (e) { e.style.fontSize = ""; var s = getComputedStyle(e), px = parseFloat(s.fontSize), w = e.parentNode.clientWidth - 24; c.font = s.fontWeight + " " + px + "px " + s.fontFamily; var m = c.measureText(e.textContent).width; if (m > w) e.style.fontSize = Math.floor(px * w / m) + "px"; });
    all("li", pod).forEach(function (l) { l.style.setProperty("--roll", l.firstElementChild.offsetHeight + "px"); });
  }
  function tiles(v) { return '<span class="dg" aria-hidden="true">' + num(v).split("").map(function (c) { return '<i' + (/\d/.test(c) ? "" : ' class="c"') + ">" + c + "</i>"; }).join("") + '</span><span class="sr">' + num(v) + "</span>"; }
  function row(r, i, d, uid) { var isMe = uid && r.uid === uid; return '<li style="--n:' + Math.min(i - 3, 24) + '"' + (isMe ? ' class="me" id="me" tabindex="-1"' : "") + '><span class="rk">' + (i + 1) + '</span><span class="who"><b>' + esc(r.name || "Player") + "</b>" + (isMe ? '<span class="you">You</span>' : catSel.value === "plays" ? "" : "<span>" + plays(r) + "</span>") + "</span>" + (isMe ? "<span></span>" : flag(r, isMe)) + "<span>" + tiles(d.of(r)) + "</span></li>"; }

  function show(d, quiet) {
    var rows = d.rows, uid = window.EBKF && EBKF.user && EBKF.user.uid, n = rows.length; pod.removeAttribute("aria-busy"); mine.removeAttribute("aria-busy"); pod.classList.remove("rolled");
    status.textContent = n ? (n >= 100 ? "Top 100 players" : n + (n === 1 ? " player" : " players")) : "Nobody yet";
    var html = [1, 0, 2].map(function (i) { return '<li class="b' + (i + 1) + (rows[i] ? "" : " open") + '" value="' + (i + 1) + '">' + banner(rows[i], i, d, uid) + "</li>"; }).join(""); pod.innerHTML = html; fit();
    var rest = rows.slice(3), two = rest.length >= 10; tw.hidden = !rest.length; board.classList.toggle("two", two); board.style.setProperty("--rows", Math.ceil(rest.length / 2)); board.innerHTML = rest.map(function (r, i) { return row(r, i + 3, d, uid); }).join(""); res.classList.toggle("alone", !rest.length);
    board.classList.remove("is-new"); if (MOVE && !quiet) { void board.offsetWidth; board.classList.add("is-new"); }
    stand(rows, d, uid);
    if (MOVE) { void pod.offsetWidth; requestAnimationFrame(function () { pod.classList.add("down"); }); if (!quiet && n) snd("thunk"); }
  }
  function playLink() {
    if (want.game && want.game !== "plays") { var s = want.sport || sportSel.value; return ["/" + s + "/" + want.game, "Play " + GAME[want.game]]; }
    if (want.sport) return ["/" + want.sport, ({ cfb: "College" }[want.sport] || NAME[want.sport]) + " games"];
    var t = null; try { t = EBKDaily.sportOn(EBKDaily.etDate()); } catch (e) {} return ["/" + (t || "nba") + "/player-grid", "Play today’s grid"];
  }
  function say(h, p, acts, link) { mine.innerHTML = "<h2>" + h + "</h2>" + (p ? '<div class="ln"><p>' + p + "</p>" + (link || "") + "</div>" : "") + (acts ? '<div class="acts">' + acts + "</div>" : ""); if (window.EBKLooks && EBKLooks.dress) EBKLooks.dress(mine); }
  function stand(rows, d, uid) {
    var L = playLink(), play = '<a class="btn-main" href="' + L[0] + '">' + L[1] + "</a>", i = uid ? rows.findIndex(function (r) { return r.uid === uid; }) : -1, n = rows.length;
    if (!n) return say("No scores here yet", "The first run on this board hangs in the middle.", play);
    if (!uid) return say("Your runs can hang here too", "Sign in and every best you set goes on the board under your name.", '<button type="button" class="btn-second" data-sign>Sign in</button>' + play);
    if (i < 0) { var last = rows[n - 1]; return say("You are not on this board yet", n >= 100 ? "100th place holds " + num(d.of(last)) + "." : "One finished game puts your name on it.", play); }
    var v = d.of(rows[i]), up = rows[i - 1], dn = rows[i + 1], t;
    if (i) { var g = Number(d.of(up)) - Number(v); t = g > 0 ? num(g) + " behind " + esc(up.name || "Player") + " in " + nth(i) + "." : "Level with " + esc(up.name || "Player") + " in " + nth(i) + "."; }
    else t = dn ? (Number(v) - Number(d.of(dn)) > 0 ? esc(dn.name || "Player") + " is " + num(v - d.of(dn)) + " back." : esc(dn.name || "Player") + " is level with you.") : "Nobody else is on it yet.";
    say("You are " + nth(i + 1) + " with " + num(v), t, play, i > 2 ? '<button type="button" class="link-quiet" data-me>Find my row</button>' : "");
  }
  function fail() {
    pod.removeAttribute("aria-busy"); mine.removeAttribute("aria-busy"); status.textContent = ""; tw.hidden = true; res.classList.add("alone"); pod.innerHTML = [1, 0, 2].map(function (i) { return '<li class="b' + (i + 1) + ' open"><div class="cl"></div></li>'; }).join("");
    say("The board can’t be reached right now", "Your runs are safe. Check your connection and try again.", '<button type="button" class="btn-main" data-again>Try again</button>');
  }

  mine.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-sign")) { if (window.EBKopenAuth) EBKopenAuth(); } else if (b.hasAttribute("data-again")) { snd("click"); held = {}; load(); }
    else if (b.hasAttribute("data-me")) { var m = $("#me"); if (!m) return; m.scrollIntoView({ block: "center", behavior: MOVE ? "smooth" : "auto" }); m.focus({ preventScroll: true }); m.classList.remove("found"); void m.offsetWidth; m.classList.add("found"); snd("scrape"); }
  });

  /* ---------- report a name ---------- */
  var rep = $("#rep"), who = null;
  document.querySelector("main").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".flag"); if (!b) return;
    if (!(window.EBKF && EBKF.user)) { if (window.EBKopenAuth) EBKopenAuth(); return; }
    who = b; $("#rep-n").textContent = b.dataset.name || "Player"; $("#rep-t").value = ""; $("#rep-e").textContent = ""; rep.showModal(); if (window.EBKLooks && EBKLooks.dress) EBKLooks.dress(rep);
  });
  rep.addEventListener("click", function (e) { if (e.target === rep) rep.close("no"); });
  rep.querySelector("form").addEventListener("submit", function (e) {
    var b = e.submitter; if (b && b.value === "no") return; e.preventDefault();
    EBKF.reportName(who.dataset.uid, who.dataset.name, $("#rep-t").value).then(function () { rep.close("sent"); who.disabled = true; who.title = "Reported"; who.setAttribute("aria-label", "Reported"); who.innerHTML = '<svg viewBox="0 0 19 21" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" d="M2 11l5 6L17 4"/></svg>'; status.textContent = "Reported. Thank you."; }, function () { $("#rep-e").textContent = "The report did not go through. Try again."; });
  });

  var to = 0; addEventListener("resize", function () { clearTimeout(to); to = setTimeout(fit, 120); }); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  settle(); load();
  // once we know who is reading: mark their row. Gives up quietly after about 10 s, the board shows its own error
  var ticks = 0, last, t = setInterval(function () {
    if (window.EBKF && EBKF.onChange) { clearInterval(t); EBKF.onChange(function (u) { var id = u && u.uid || ""; if (id === last) return; last = id; if (!pod.hasAttribute("aria-busy")) load(true); }); } else if (++ticks > 100) clearInterval(t);
  }, 100);
})();
