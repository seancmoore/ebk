/* EBK · /mystery/ one player a day, eight guesses. The scoreboard keeps everything the guesses have proved: years and
   totals close in from both sides like shutters, facts fill in. Logic: quiz-core.js (mysteryBoard). */
(function () {
  "use strict";
  var D = EBKDepth, Q = EBKQuiz, stage = document.getElementById("stage"), band = stage.querySelector(".dp-band"), box = stage.querySelector(".dp-ground"), board = stage.querySelector(".my-board");
  var G = D.ground(box), lamps, date, target, sport, ids, was, over = false, N = Q.MYSTERY_GUESSES, QUIET = null;

  function get() { D.load("/data/mystery.json").then(function (j) { Q.useMystery(j); begin(); }, function () { board.hidden = true; G.set("nba", { tee: false }); D.fail(band, "Today’s player didn’t load.", function () { band.querySelector("button").setAttribute("aria-busy", "true"); get(); }); }); }
  function begin() {
    date = Q.etDate(); target = Q.pickMystery(date); sport = target.sport; stage.classList.remove("dp-over"); var r = stage.querySelector(".rz"); if (r) r.remove(); board.classList.remove("my-found", "has-face"); stage.classList.remove("has-photo");
    var g = (Q.loadMystery(date).games || {})[sport]; ids = g && g.id === target.id ? g.g.filter(function (i) { return Q.mysteryPlayer(sport, i); }) : []; over = false;
    var tall = stage.clientWidth / stage.clientHeight < 0.85, st = Q.mysteryState(target, ids);
    G.set(sport, { tee: false, shift: tall ? [0, -0.36] : [0.54, 0.12] }); D.watchDay(function () { if (!ids.length || over) begin(); });
    if (st.done) { board.hidden = true; over = true; return result(st, true); }
    board.hidden = false; if (lamps) lamps.el.remove(); was = null; draw(); lamps = D.lamps(board.querySelector(".my-top"), N, "guesses left"); lamps.left(st.left); play();
  }

  /* ---------- the board ---------- */
  function draw() {
    var rows = Q.mysteryBoard(target, ids), html = "";
    if (!was) {
      rows.forEach(function (r) { var y = r.min != null || r.key === "val"; html += '<div class="my-row' + (y ? " my-run" : "") + '" data-k="' + r.key + '"><dt>' + D.esc(r.label) + "</dt><dd></dd>" + (y ? '<i class="my-gate" aria-hidden="true"><b></b><b></b></i>' : "") + "</div>"; });
      board.innerHTML = '<div class="my-top"><h1><span>' + D.esc(Q.SPORT_NAME[sport]) + '</span> mystery player</h1></div><dl>' + html + "</dl>";
    }
    var fresh = [];
    rows.forEach(function (r, i) {
      var e = board.querySelector('[data-k="' + r.key + '"]'), dd = e.querySelector("dd"), old = was && was[i]; e.setAttribute("data-s", r.state); dd.textContent = r.text;
      var gate = e.querySelector(".my-gate"); if (gate) {
        var w = r.max - r.min || 1, a = r.lo == null ? 0 : (r.lo - r.min) / w, b = r.hi == null ? 0 : (r.max - r.hi) / w; if (r.state === "hit" && r.lo != null) { a = Math.min(a, 0.955); b = Math.min(b, 1 - a - 0.045); }
        gate.children[0].style.width = (a * 100).toFixed(1) + "%"; gate.children[1].style.width = (b * 100).toFixed(1) + "%"; gate.classList.toggle("shut", r.state === "open" || (r.key === "val" && r.lo == null && r.state !== "hit"));
      }
      if (old && old.text !== r.text) { fresh.push(r); if (D.moves() && dd.animate) dd.animate([{ clipPath: "inset(0 0 100% 0)", transform: "translateY(-40%)" }, { clipPath: "inset(0 0 0 0)", transform: "none" }], { duration: 260, delay: 60 * fresh.length, easing: "steps(5)", fill: "backwards" }); }
    });
    was = rows; return fresh;
  }

  /* ---------- the search ---------- */
  function play() {
    band.className = "dp-band my-play";
    band.innerHTML = '<div class="my-ask"><label class="field"><span>Who is it?</span><input type="text" id="who" role="combobox" aria-expanded="false" aria-controls="names" aria-autocomplete="list" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="Start typing a name"></label><ul id="names" role="listbox" aria-label="Players" hidden></ul></div>' +
      '<div class="my-say"><p class="my-told" role="status"></p><p class="my-had"></p></div>';
    D.dress(band); had();
    var told = band.querySelector(".my-told"); told.innerHTML = ids.length ? "Where you left off. " + Q.mysteryState(target, ids).left + " guesses left." : "Name any " + (sport === "soccer" ? "Premier League" : sport === "cfb" ? "college football" : Q.SPORT_NAME[sport]) + " player. The board shows what each guess proves about the one we’re hiding.";
    wire(band.querySelector("input"), band.querySelector("ul"), told);
  }
  function had(told) { var p = band.querySelector(".my-had"), l = told ? ids.slice(0, -1) : ids; if (p) p.textContent = l.length ? (told ? "Also not " : "Not ") + l.map(function (i) { return Q.mysteryPlayer(sport, i).n; }).join(", ") + "." : ""; }
  function wire(inp, ul, told) {
    var hits = [], at = 0;
    function list() {
      hits = Q.searchMystery(sport, inp.value, 6); at = 0; ul.hidden = !inp.value.trim(); inp.setAttribute("aria-expanded", String(!ul.hidden));
      ul.innerHTML = hits.length ? hits.map(function (p, i) { var used = ids.indexOf(p.id) >= 0; return '<li role="option" id="nm' + i + '" data-i="' + i + '"' + (used ? ' aria-disabled="true"' : "") + "><b>" + D.esc(p.n) + "</b><span>" + (used ? "Already guessed" : D.esc([Q.clueText(p, "pos"), p.team ? Q.clueText(p, "team") : "several teams that year"].join(", "))) + "</span></li>"; }).join("") : '<li class="none">Nobody by that name on the list. Try the last name.</li>'; mark();
    }
    function mark() { [].forEach.call(ul.children, function (l, i) { l.setAttribute("aria-selected", String(i === at && hits.length > 0)); }); if (hits.length) inp.setAttribute("aria-activedescendant", "nm" + at); else inp.removeAttribute("aria-activedescendant"); }
    function shut() { ul.hidden = true; inp.setAttribute("aria-expanded", "false"); }
    function take(i) { var p = hits[i]; if (!p || over) return; if (ids.indexOf(p.id) >= 0) { told.textContent = "You already guessed " + p.n + "."; return; } inp.value = ""; shut(); if (matchMedia("(pointer: coarse)").matches) { inp.blur(); typing(false); } guess(p, told, inp); }          // phones: the keyboard goes, the clues are what comes next
    inp.oninput = list; inp.onfocus = function () { typing(true); if (inp.value) list(); };
    inp.onblur = function () { setTimeout(function () { if (document.activeElement !== inp) { typing(false); shut(); } }, 120); };
    inp.onkeydown = function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (ul.hidden) list(); var n = hits.length; if (n) { at = (at + (e.key === "ArrowDown" ? 1 : n - 1)) % n; mark(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (!ul.hidden && !e.repeat) take(at); }
      else if (e.key === "Escape") { if (!ul.hidden) { e.stopPropagation(); shut(); } else inp.value = ""; }
    };
    ul.onpointerdown = function (e) { e.preventDefault(); };                                    // the keyboard stays up between guesses
    ul.onclick = function (e) { var l = e.target.closest("[data-i]"); if (l) take(+l.dataset.i); };
    ul.onpointermove = function (e) { var l = e.target.closest("[data-i]"); if (l && at !== +l.dataset.i && e.pointerType === "mouse") { at = +l.dataset.i; mark(); } };
    if (matchMedia("(pointer: fine)").matches) inp.focus({ preventScroll: true });
  }
  // phones: while the keyboard is up the search sits at the top of what is left of the screen
  function typing(on) { on = on && matchMedia("(pointer: coarse)").matches && innerWidth < 900; stage.classList.toggle("my-typing", on); document.documentElement.classList.toggle("my-kb", on); place(); }
  function place() { var v = window.visualViewport; if (v) { stage.style.setProperty("--vt", v.offsetTop + "px"); stage.style.setProperty("--vh", v.height + "px"); } }
  if (window.visualViewport) { visualViewport.addEventListener("resize", place); visualViewport.addEventListener("scroll", place); }

  function count(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function guess(p, told, inp) {                              // same tick as the tap: ball, lamp, board, words, save
    if (!ids.length) count("start");
    ids.push(p.id); var st = Q.saveMystery(date, target, ids), f = G.floor();
    f.play(st.win ? "right" : "wrong"); if (window.EBKFX) EBKFX[st.win ? "right" : "wrong"](null);
    if (!st.win) lamps.left(st.left); f.heat(st.win ? 5 : Math.min(4, Math.floor(ids.length / 2)));
    var fresh = draw(); had(true);
    if (st.done) return finish(st);
    told.innerHTML = '<b class="no">' + D.CROSS + "Not " + D.esc(p.n) + ".</b> " + (fresh.length ? D.esc(news(fresh)) : "Nothing new from that one.") + ' <span class="sr">' + st.left + " guesses left.</span>";
  }
  function news(a) { return a.slice(0, 2).map(function (r) { return r.label + ": " + r.text.replace(/^(Not|Was|Shared|None|Undrafted)\b/, function (w) { return w.toLowerCase(); }); }).join(". ").replace(/: not known yet/g, "") + "." + (a.length > 2 ? " " + (a.length - 2) + " more on the board." : ""); }

  /* ---------- who it was ---------- */
  function finish(st) {
    over = true; count("finish"); typing(false); var all = Q.mysteryBoard(target, [target.id]); was = all.map(function () { return { text: "" }; });
    all.forEach(function (r) { var e = board.querySelector('[data-k="' + r.key + '"]'); if (e) { e.setAttribute("data-s", "hit"); e.querySelector("dd").textContent = r.text; } });
    board.classList.add("my-found"); board.querySelector("h1").textContent = target.n;
    if (target.headshot) { var i = new Image(); i.alt = ""; i.className = "my-face"; i.referrerPolicy = "no-referrer"; EBKG.face(i, EBKG.photo(target.headshot, 540), function (real) { if (real) { board.appendChild(i); board.classList.add("has-face"); stage.classList.add("has-photo"); } }); }
    if (!st.win) G.floor().light(0.45);
    band.className = "dp-band my-end";
    band.innerHTML = '<div class="dp-say"><h2 tabindex="-1">' + (st.win ? "You found " + D.esc(target.n) + "." : "It was " + D.esc(target.n) + ".") + "</h2><p>" + (st.win ? "Guess " + ids.length + " of " + N + "." : "Eight guesses gone. The whole file is on the board.") + '</p></div><div class="dp-do"><button type="button" class="btn-main" data-stub="Final">See the result</button></div>';
    D.dress(band); band.querySelector("h2").focus({ preventScroll: true }); var t = performance.now();
    band.querySelector("button").onclick = function () { if (performance.now() - t < 260) return; board.hidden = true; lamps.el.remove(); result(st, false); };
  }
  function past() { var best = 0; try { for (var i = 0; i < localStorage.length; i++) { var m = /^ebk_mystery_(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i)); if (!m || m[1] === date) continue; var g = Q.loadMystery(m[1]).games || {}; for (var k in g) if (g[k].win && (!best || g[k].g.length < best)) best = g[k].g.length; } } catch (e) {} return best; }
  function left() { var m = Math.max(1, Math.ceil(Q.msToReset() / 6e4)); return (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + "m"; }
  function result(st, restored) {
    var n = ids.length, best = past(), up = st.win && best > 0 && n < best; band.innerHTML = ""; band.className = "dp-band";
    D.over(stage, { game: "mystery", sport: sport, score: n, max: null, unit: n === 1 ? "guess" : "guesses", kind: !st.win ? "miss" : n === 1 ? "perfect" : n <= 3 ? "great" : "fair", isBest: up, best: st.win ? (best ? Math.min(best, n) : n) : best, prev: best, restored: restored, gameName: "Mystery Player",
      line: !st.win ? "This one got away." : n === 1 ? "First guess. Unreal." : n <= 3 ? "Found, with plenty to spare." : n < 8 ? "Found." : "Found on the last guess.",
      note: "It was " + target.n + "." + (up ? " Your fewest guesses yet." : best && st.win ? " Your fewest is " + best + "." : "") + (Q.etDate() === date ? " A new player goes up in " + left() + "." : " Today’s player is already up."),
      shareText: "EBK Mystery Player · " + Q.SPORT_NAME[sport] + " · " + D.shortDay(date) + "\n" + (st.win ? "Found in " + n + " of " + N : "Not found in " + N) + "\n\nhttps://eliteballknowledge.web.app/mystery?utm_source=share" });
  }
  get();
})();
