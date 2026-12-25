/* EBK · /dashboard: your locker. Reads your scores (EBKF.myScores) and hangs them up: one stall per sport,
   your name on the back, your best run as the number. A stall's lamp is on once you have played that sport. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var S = ["nfl", "nba", "mlb", "nhl", "cfb", "soccer"], NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College", soccer: "Premier League" };
  var GAME = { "higher-lower": "Higher or Lower", "stat-line": "Stat Line", "career-path": "Career Path", "player-grid": "Player Grid" }, BALLS = { nfl: 3, nba: 0, mlb: 2, nhl: 1, cfb: 6, soccer: 4 };
  (window.EBK ? EBK.games : []).forEach(function (g) { if (!GAME[g.slug]) GAME[g.slug] = g.title; });
  var moving = !!(window.EBKMotion && EBKMotion.on), room = $("#room"), state = "loading", me = "", bySport = {}, lampT = [];
  function snd(n) { try { if (window.EBKS) EBKS.play(n); } catch (e) {} }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function avg(s, n) { var a = s / n, d = a < 1000 ? 1 : 0; return a.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function esc(s) { return String(s).replace(/[<>&"']/g, function (c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------- the jerseys: the shirt is a picture, name and number are printed on it in the look's own faces ---------- */
  var CR = "#efe6cf", INK = "#0f1d19", SHIRT = { nfl: [CR, 0], nba: [CR, 14], mlb: ["#122a52", 0], nhl: [CR, 0], cfb: [INK, 0], soccer: [CR, 0] };
  var cloth = new Image(), pics = {}, stalls = {}, buf = document.createElement("canvas"); buf.width = 516; buf.height = 540;
  function face(k) { var F = window.EBKLooks && EBKLooks.floor; return F ? F[k] : "Arial,sans-serif"; }
  function fit(c, txt, font, max, size) { c.font = "400 " + size + "px " + font; var w = c.measureText(txt).width; if (w > max) { size = Math.floor(size * max / w); c.font = "400 " + size + "px " + font; } return size; }
  // paint ink onto the cloth: same folds, same shade as the shirt under it
  function press(cv, s, draw) {
    var i = S.indexOf(s), b = buf.getContext("2d"), c = cv.getContext("2d");
    b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, 516, 540); draw(b);
    if (cloth.naturalWidth) { b.globalCompositeOperation = "source-atop"; b.globalAlpha = 1; var m = document.createElement("canvas"); m.width = 516; m.height = 540; var g = m.getContext("2d"); g.drawImage(cloth, (i % 3) * 258, (i > 2 ? 1 : 0) * 270, 258, 270, 0, 0, 516, 540); g.globalCompositeOperation = "destination-in"; g.drawImage(buf, 0, 0); b.globalCompositeOperation = "multiply"; b.drawImage(m, 0, 0); }
    c.drawImage(buf, 0, 0);
  }
  function drawShirt(s) {
    var st = stalls[s], p = pics[s], c = st.jy.getContext("2d"); if (!p || !p.naturalWidth) return;
    c.clearRect(0, 0, 516, 540); c.drawImage(p, 0, 0, 516, 540);
    var n = me; if (!n) return;
    press(st.jy, s, function (b) {
      var col = SHIRT[s], rows = nameRows(n), two = rows.length > 1, z = two ? 46 : 60; b.fillStyle = col[0]; b.textBaseline = "alphabetic"; b.textAlign = "left";
      rows.forEach(function (r) { z = Math.min(z, fit(b, r, face("name"), s === "nba" ? 186 : 230, z)); });
      rows.forEach(function (r, k) { arch(b, r, z, (two ? 128 + k * z * .98 : 138) + col[1]); });
    });
  }
  // a long name goes on two rows: at a space, a capital or a digit near the middle, else in the middle
  function nameRows(n) {
    var a = Array.from(n), m = a.length / 2, cut = 0, i; if (a.length <= 12) return [n];
    for (i = 3; i <= a.length - 3; i++) if ((/[\s_.-]/.test(a[i - 1]) || /\s/.test(a[i]) || (/[A-Z]/.test(a[i]) && !/[A-Z]/.test(a[i - 1])) || (/\d/.test(a[i]) && !/\d/.test(a[i - 1]))) && Math.abs(i - m) < Math.abs(cut - m)) cut = i;
    if (!cut || Math.max(cut, a.length - cut) > 14) cut = Math.ceil(m);
    return [a.slice(0, cut).join("").trim(), a.slice(cut).join("").trim()];
  }
  // a gentle arch, letter by letter, like it is pressed on
  function arch(b, n, z, y) {
    b.font = "400 " + z + "px " + face("name"); var x = 258 - b.measureText(n).width / 2, R = 620;
    Array.from(n).forEach(function (ch, i, a) { var pre = b.measureText(a.slice(0, i).join("")).width, cw = b.measureText(ch).width, dx = x + pre + cw / 2 - 258; b.save(); b.translate(258 + dx, y + R - Math.sqrt(R * R - dx * dx)); b.rotate(dx / R); b.fillText(ch, -cw / 2, z * .34); b.restore(); });
  }
  function drawNumber(s) {
    var st = stalls[s], c = st.no.getContext("2d"), r = bySport[s]; c.clearRect(0, 0, 516, 540); st.no.classList.toggle("hit", !!r); if (!r) return;
    press(st.no, s, function (b) { var t = r.best > 99999 ? Math.floor(r.best / 1000) + "K" : String(r.best); b.fillStyle = SHIRT[s][0]; b.textAlign = "center"; b.textBaseline = "alphabetic"; fit(b, t, face("num"), 224, 212); var m = b.measureText(t); b.fillText(t, 258 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 304 + SHIRT[s][1] * .3 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); });
  }
  function redraw() { S.forEach(function (s) { drawShirt(s); drawNumber(s); }); }
  all(".st").forEach(function (li) { var s = li.dataset.s; stalls[s] = { li: li, jy: li.querySelector(".jy"), no: li.querySelector(".no"), hang: li.querySelector(".hang"), lit: $('.lit[data-s="' + s + '"]'), g: li.querySelector(".g"), n: li.querySelector(".n"), a: 0, v: 0 }; var p = pics[s] = new Image(); p.onload = function () { drawShirt(s); }; p.src = "/img/locker/j-" + s + ".webp"; });
  cloth.onload = redraw; cloth.src = "/img/locker/cloth.webp";
  if (window.EBKLooks) EBKLooks.ready.then(function () { redraw(); title($("#hello").textContent); });

  /* ---------- hangers: brush past a jersey and it swings ---------- */
  var raf = 0, last = 0;
  function swing(t) {
    var dt = Math.min(.034, (t - last) / 1000 || .016), busy = false; last = t;
    S.forEach(function (s) { var o = stalls[s]; if (!o.a && !o.v) return; o.v += (-38 * o.a - 1.5 * o.v) * dt; o.a += o.v * dt;
      if (Math.abs(o.a) < .12 && Math.abs(o.v) < .5) { o.a = o.v = 0; o.hang.style.transform = ""; o.hang.classList.remove("mv"); }
      else { busy = true; o.hang.style.transform = "rotate(" + o.a.toFixed(2) + "deg) skewX(" + (-o.v * .09).toFixed(2) + "deg)"; } });
    raf = busy ? requestAnimationFrame(swing) : 0;
  }
  function push(s, v) { if (!moving) return; var o = stalls[s]; o.v = Math.max(-62, Math.min(62, o.v + v)); o.hang.classList.add("mv"); if (!raf) { last = performance.now(); raf = requestAnimationFrame(swing); } }
  var px = 0, pt = 0, bay = $(".bay");
  bay.addEventListener("pointermove", function (e) { var t = e.timeStamp, dx = e.clientX - px, d = t - pt; px = e.clientX; pt = t; if (d > 120 || d <= 0) return; var li = e.target.closest(".st"); if (li && Math.abs(dx) > 1) push(li.dataset.s, -dx / d * 9); });
  var sy = window.scrollY, sc = 0;
  window.addEventListener("scroll", function () { var d = window.scrollY - sy; sy = window.scrollY; if (window.scrollY > room.offsetHeight || performance.now() - sc < 90 || Math.abs(d) < 14) return; sc = performance.now(); S.forEach(function (s, i) { push(s, (i % 2 ? 1 : -1) * Math.min(9, Math.abs(d) * .12) * (.6 + (i * 37 % 10) / 14)); }); }, { passive: true });
  // a stall with its lamp off lights up while you stand at it
  S.forEach(function (s) { var o = stalls[s], a = o.li.querySelector("a"), pk = function (on) { return function (e) { if (e.pointerType === "touch") return; o.lit.classList.toggle("peek", on && !o.li.classList.contains("on")); if (on && e.type === "focus" && a.matches(":focus-visible")) push(s, 26); }; }; a.addEventListener("pointerenter", pk(true)); a.addEventListener("focus", pk(true)); a.addEventListener("pointerleave", pk(false)); a.addEventListener("blur", pk(false)); });

  /* ---------- lamps ---------- */
  function lamps(list) {
    lampT.forEach(clearTimeout); lampT = []; var k = 0;
    S.forEach(function (s) { var o = stalls[s], want = list.indexOf(s) > -1, was = o.li.classList.contains("on"); if (want === was) return;
      var go = function () { o.li.classList.toggle("on", want); o.lit.classList.toggle("on", want); o.lit.classList.remove("peek"); if (want && moving) { push(s, (S.indexOf(s) % 2 ? 1 : -1) * 13); snd("thunk"); } };
      if (want && moving) lampT.push(setTimeout(go, 160 + 150 * k++)); else go(); });
  }

  /* ---------- what the page says ---------- */
  function say(st, h, p) {
    state = st; room.dataset.state = st; title(h);
    $("#subline").textContent = p || ""; $("#subline").hidden = !p; $("#loading").hidden = st !== "loading"; $("#empty").hidden = st !== "empty"; $("#failed").hidden = st !== "error" && st !== "offline"; $("#cards").hidden = st !== "stats"; $("#signedout").hidden = st !== "out";
    $("#t-in").hidden = st === "out" || st === "offline" || (st === "loading" && !me); $("#t-out").hidden = st !== "out" && st !== "offline"; $("#acct").setAttribute("aria-busy", st === "loading");
  }
  // the headline is a name: one long word must still fit the wall
  function title(h) {
    var el = $("#hello"), c = document.createElement("canvas").getContext("2d"), cs; el.textContent = h; el.classList.toggle("long", h.length > 15); el.style.fontSize = ""; cs = getComputedStyle(el);
    var z = parseFloat(cs.fontSize), w = 0; c.font = cs.fontWeight + " " + z + "px " + cs.fontFamily; h.split(" ").forEach(function (x) { w = Math.max(w, c.measureText(x).width); });
    if (w > el.clientWidth) el.style.fontSize = Math.max(20, Math.floor(z * el.clientWidth / w)) + "px";
  }
  function theName(u) { return (window.EBKF && EBKF.profileName) || (u && u.displayName) || "Player"; }
  function locker(n) { return n + "’s locker"; }

  function hang(rows) {
    bySport = {}; var best = null, plays = 0, sum = 0;
    rows.forEach(function (r) { if (!stalls[r.sport]) return; plays += r.plays || 0; sum += r.sumScore || 0; if (!best || r.best > best.best) best = r; var s = bySport[r.sport] || (bySport[r.sport] = { plays: 0, best: -1, game: "" }); s.plays += r.plays || 0; if ((r.best || 0) > s.best) { s.best = r.best || 0; s.game = r.game; } });
    var on = S.filter(function (s) { return bySport[s]; });
    S.forEach(function (s) { var o = stalls[s], r = bySport[s]; drawNumber(s);
      o.g.innerHTML = r ? '<span class="of"><span class="sr">Best run </span>' + num(r.best) + " in </span>" + esc(GAME[r.game] || r.game) : state === "stats" || state === "empty" ? "Not played yet" : "";
      o.n.innerHTML = r ? num(r.plays) + (r.plays === 1 ? " game" : " games") : state === "stats" || state === "empty" ? '<span class="go">Start here</span>' : state === "out" ? '<span class="go">Play ' + (s === "soccer" ? "soccer" : NAME[s].replace("College", "college")) + "</span>" : ""; });
    // the figures painted on the wall
    var top = on.slice().sort(function (a, b) { return bySport[b].plays - bySport[a].plays; })[0], f = [];
    if (rows.length) {
      f.push([num(plays), plays === 1 ? "game played" : "games played", on.length === 6 ? "in all six sports" : on.length === 1 ? "in one sport" : "in " + on.length + " sports"]);
      f.push([num(best.best), "best run", (GAME[best.game] || best.game) + ", " + NAME[best.sport]]);
      f.push([plays ? avg(sum, plays) : "0", "average", "a run"]);
      f.push([NAME[top], "played most", num(bySport[top].plays) + (bySport[top].plays === 1 ? " game" : " games"), 1]);
    }
    $("#cards").classList.toggle("big", f.some(function (x) { return !x[3] && x[0].length > 5; }));
    $("#cards").innerHTML = f.map(function (x, i) { return '<div style="--i:' + i + '"><dt>' + x[1] + "<span>" + esc(x[2]) + "</span></dt><dd" + (x[3] ? ' class="w"' : "") + ">" + esc(x[0]) + "</dd></div>"; }).join("");
    title($("#hello").textContent); board(rows, best); lamps(on);
  }

  var rz = 0; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { title($("#hello").textContent); }, 120); });

  var ringSeen = null, TOLD = { "higher-lower": "Did the next player have more or fewer?", "stat-line": "One season’s numbers. Name the player.", "career-path": "A career, team by team. Who is it?", "player-grid": "Nine squares, one player for each." };
  $("#db-pick").innerHTML = Object.keys(TOLD).map(function (g) { return "<li><div><h3>" + GAME[g] + "</h3><p>" + TOLD[g] + '</p></div><div class="balls">' + S.map(function (s) { return s === "cfb" && g === "player-grid" ? "<i></i>" : '<a href="/' + s + "/" + g + '" aria-label="' + GAME[g] + ", " + NAME[s] + '"><img src="/img/home/rack-ball-' + BALLS[s] + '.webp" alt="" width="52" height="52" loading="lazy"><span>' + (s === "soccer" ? "Soccer" : NAME[s]) + "</span></a>"; }).join("") + "</div></li>"; }).join("");
  function board(rows, best) {
    var map = {}; rows.forEach(function (r) { map[r.sport + "/" + r.game] = r; });
    all("#gametable td[data-g]").forEach(function (td) { var s = td.parentNode.dataset.s, g = td.dataset.g, r = map[s + "/" + g];
      td.innerHTML = (r ? "<b" + (r.best > 9999 ? ' class="xl"' : "") + ">" + num(r.best) + "</b><small>" + num(r.plays) + (r.plays === 1 ? " game" : " games") + (r.plays ? '<i>, </i><span>avg ' + avg(r.sumScore, r.plays) + "</span>" : "") + "</small>" : '<a href="/' + s + "/" + g + '" aria-label="Play ' + GAME[g] + ", " + NAME[s] + '">Play</a>'); });
    if (ringSeen) { ringSeen.disconnect(); ringSeen = null; }
    var td = best && $('#gametable tr[data-s="' + best.sport + '"] td[data-g="' + best.game + '"]');
    if (td) { td.querySelector("b").insertAdjacentHTML("beforeend", '<span class="sr">, your best run anywhere</span><svg class="ring" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" pathLength="100" d="M58 14C96 0 168 4 188 36c16 28-28 56-92 58C40 95 5 76 8 48 11 22 66 4 132 10c22 2 36 7 48 13"/></svg>');
      var r = td.querySelector(".ring"); if (moving && window.IntersectionObserver) { ringSeen = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { r.classList.add("go"); ringSeen.disconnect(); } }, { threshold: .9 }); ringSeen.observe(td); } else r.classList.add("go"); }
    var n = Object.keys(map).filter(function (k) { return GAME[k.split("/")[1]]; }).length;
    $("#bd-h").textContent = rows.length ? "Your best in every game" : state === "out" ? "Nothing on the board yet" : "Every game";
    // nothing to show yet: not 23 empty cells but the four games, told in a line each, with a ball to pick up for every sport
    var pick = !rows.length && (state === "out" || state === "empty"); $("#db-pick").hidden = !pick; $("#db-has").hidden = pick;
    $("#db-nsports").textContent = pick ? "Pick a game and a ball" : rows.length ? n + " of 23 games played" : "";
  }

  /* ---------- the daily grid week (this device) ---------- */
  (function () {
    try {
      var r = EBKDaily.rack(), L = ["M", "T", "W", "T", "F", "S", "S"], D = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], b = r.best ? r.best.d : 0;
      $("#rk-week").innerHTML = r.week.map(function (d, i) { var did = d.squares > 0, now = d.off === 0, miss = d.off < 0 && !did && !r.fresh; return '<li class="' + (did ? "did " : "") + (now ? "now " : "") + (miss ? "miss" : "") + '"><i><img src="/img/home/rack-ball-' + BALLS[d.sport] + '.webp" alt="" width="40" height="40" loading="lazy"></i><span aria-hidden="true">' + L[i] + '</span><span class="sr">' + D[i] + ", " + NAME[d.sport] + ": " + (did ? d.squares + " of 9 squares" : now ? "not played yet" : d.off < 0 ? "not played" : "to come") + "</span></li>"; }).join("");
      $("#rk-now").innerHTML = r.days ? '<b id="rk-days">' + r.days + "</b> " + (r.days === 1 ? "day" : "days") + ' in a row, <b id="rk-pts">' + r.pts + "</b> " + (r.pts === 1 ? "square" : "squares") + " filled." : "No streak going. Fill one square of today’s grid to start one.";
      $("#rk-long").hidden = !b; $("#rk-best").textContent = b + (b === 1 ? " day" : " days"); $("#rk-go").hidden = r.playedToday;
    } catch (e) { $("#db-rack").hidden = true; }
  })();

  /* ---------- your account ---------- */
  function msg(t) { $("#acct-msg").textContent = t || ""; }
  function account(u) { $("#acct-name").textContent = theName(u); $("#acct-email").innerHTML = esc(u.email || "") + "<span>" + (u.emailVerified ? "Confirmed" : "Not confirmed yet") + "</span>"; $("#acct-verify").hidden = !!u.emailVerified; }
  function ask(d, f, e) { f.value = ""; e.textContent = ""; d.returnValue = ""; if (d.showModal) d.showModal(); else d.setAttribute("open", ""); f.focus(); snd("click"); }
  function busy(d, on) { all("button", d).forEach(function (b) { b.disabled = on; }); var ok = d.querySelector('[value="ok"]'); if (on) ok.setAttribute("aria-busy", "true"); else ok.removeAttribute("aria-busy"); }
  all("dialog.ask").forEach(function (d) { d.addEventListener("click", function (e) { if (e.target === d || e.target.closest("[data-shut]")) d.close(); }); });
  $("#acct-rename").addEventListener("click", function () { ask($("#ask-name"), $("#an-v"), $("#an-e")); $("#an-v").value = theName(EBKF.user); $("#an-v").select(); });
  $("#ask-name form").addEventListener("submit", function (ev) { ev.preventDefault(); var d = $("#ask-name"), e = $("#an-e"), v = $("#an-v").value; busy(d, true); e.textContent = "";
    EBKF.renameSelf(v).then(function (n) { busy(d, false); d.close(); n = n || theName(EBKF.user); setName(n); account(EBKF.user); msg("Done. You are " + n + " now."); })
      .catch(function (x) { var c = (x && x.code) || ""; busy(d, false); e.textContent = c === "ebk/name-taken" ? "That name is taken." : c.indexOf("name") > -1 ? "That name isn’t allowed. Use 2 to 20 simple characters." : "That didn’t work: " + (x && x.message || x); $("#an-v").focus(); }); });
  $("#acct-delete").addEventListener("click", function () { ask($("#ask-del"), $("#ad-v"), $("#ad-e")); });
  $("#ask-del form").addEventListener("submit", function (ev) { ev.preventDefault(); var d = $("#ask-del"), e = $("#ad-e"); busy(d, true); e.textContent = "Deleting.";
    EBKF.deleteAccount($("#ad-v").value).then(function () { e.textContent = "Your account and scores are gone."; setTimeout(function () { location.href = "/"; }, 1600); })
      .catch(function (x) { var c = (x && x.code) || ""; busy(d, false); e.textContent = c.indexOf("wrong-password") > -1 || c.indexOf("invalid-credential") > -1 ? "Wrong password. Nothing was deleted." : "That didn’t work: " + (x && x.message || x); $("#ad-v").focus(); }); });
  $("#acct-signout").addEventListener("click", function () { var go = function () { location.href = "/"; }; EBKF.signOut().then(go, go); });
  $("#acct-verify").addEventListener("click", function () { msg("Sending."); EBKF.resendVerification().then(function () { msg("Sent. Check your inbox."); }).catch(function (e) { msg("That didn’t send: " + (e && e.message || e)); }); });

  /* ---------- signed out: try your name on ---------- */
  var tn = $("#try-name");
  function setName(n) { me = n; S.forEach(drawShirt); if (state !== "out") { title(locker(n)); } }
  tn.addEventListener("input", function () { var grew = tn.value.length > me.length; me = tn.value.trim(); S.forEach(function (s, i) { drawShirt(s); if (grew) push(s, (i % 2 ? 1 : -1) * 4); }); });
  function auth(up) { if (!window.EBKopenAuth) return; EBKopenAuth(); var f = $("#ebk-name"), t = up && $('.ebk-tab[data-tab="up"]'); if (f && tn.value.trim() && !f.value) f.value = tn.value.trim(); if (t) { t.click(); if (f) f.focus(); } }
  $("#signedout").addEventListener("submit", function (e) { e.preventDefault(); auth(false); });
  $("#signup-cta").addEventListener("click", function () { auth(true); });

  /* ---------- who is it ---------- */
  function load(u) {
    say("loading", locker(me)); account(u);
    EBKF.myScores().then(function (rows) {
      if (EBKF.user !== u) return; setName(theName(u)); account(u);
      if (rows.length) say("stats", locker(me)); else say("empty", locker(me), "No games yet. Finish one and its light comes on.");
      hang(rows);
    }).catch(function () { say("error", locker(me), "Your scores did not load."); hang([]); });
  }
  function offline() { say("offline", "Your locker", "We can’t reach EBK right now. Check your connection."); hang([]); }
  $("#retry").addEventListener("click", function () { if (state === "offline") location.reload(); else load(EBKF.user); });

  var tries = 0, shown = null;
  (function start() {
    if (!(window.EBKF && EBKF.onChange)) { if (++tries > 130) return offline(); return setTimeout(start, 60); }
    // the files that sign you in never arrived: that is not the same as being signed out
    var dead = false; EBKF.ready && EBKF.ready.catch && EBKF.ready.catch(function (e) { dead = !/config unavailable/i.test(e && e.message || ""); if (dead) offline(); });
    EBKF.onChange(function (u) {
      if (dead) return;
      if (!u) { shown = null; me = tn.value.trim(); say("out", "Put your name up", "Sign in and every run you finish hangs in here: your best in each sport, how many you played and your average."); hang([]); lamps(S); S.forEach(drawShirt); return; }
      if (shown === u.uid && state !== "error") { setName(theName(u)); account(u); return; }      // a new name, not a new player
      shown = u.uid; me = theName(u); S.forEach(drawShirt); load(u);
    });
  })();
})();
