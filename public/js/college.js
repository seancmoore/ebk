/* EBK · Guess the College (/<sport>/guess-the-college): one player, four felt pennants. The right one flies up to the string and
   stays there, a wrong one drops off the wall. Three misses end the run. Data: /data/college/<sport>.json (tools/build_colleges.cjs, build_colleges_nba.cjs):
   schools [name, colour, second colour, conference, players in the game, address of its page or 0],
   who [name, photo, position, from, to, clubs, [last school, schools before]] from best known to least.
   ?vs=<run>.<score> brings a friend the same players in the same order. Saved: ebk_college_best (NFL), ebk_college_best_nba. */
(function () {
  "use strict";
  var root = document.getElementById("cg"); if (!root) return;
  var SPORT = document.body.dataset.sport, LIVES = 3, BEST = "ebk_college_best" + (SPORT === "nfl" ? "" : "_" + SPORT), $ = function (s) { return root.querySelector(s); };
  var card = $(".cg-card"), wall = $(".cg-wall"), line = $(".cg-line"), say = $(".cg-say"), pins = $(".cg-pins"), tally = $(".cg-n"), motion = document.documentElement.classList.contains("motion-on");
  var D = null, run = null, busy = false, timer = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function best(v) { try { if (v != null) localStorage.setItem(BEST, v); return +localStorage.getItem(BEST) || 0; } catch (e) { return 0; } }
  var vs = /[?&]vs=([a-z0-9]{1,8})\.(\d{1,3})\b/.exec(location.search), friend = vs ? { seed: vs[1], n: +vs[2] } : null;
  var POS = { QB: "Quarterback", RB: "Running back", FB: "Fullback", WR: "Wide receiver", TE: "Tight end", DE: "Defensive end", DT: "Defensive tackle", NT: "Nose tackle", DL: "Defensive lineman", LB: "Linebacker", OLB: "Outside linebacker", ILB: "Inside linebacker", MLB: "Middle linebacker", CB: "Cornerback", DB: "Defensive back", S: "Safety", FS: "Safety", SS: "Safety", SAF: "Safety" };
  if (SPORT === "nba") POS = { G: "Guard", F: "Forward", C: "Center" };

  /* ---------- colours: felt in the school's own colour, letters that can be read on it ---------- */
  function light(h) { var c = [0, 2, 4].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function gap(a, b) { var x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function felt(s) { var f = s[1] || "3b2a1a", t = s[2] || "f3ead6"; if (gap(f, t) < 4.5) t = gap(f, "fffaf0") >= gap(f, "17100a") ? "fffaf0" : "17100a"; return "--f:#" + f + ";--t:#" + t; }

  /* ---------- the run: always the same for the same seed ---------- */
  function begin(seed) {
    var rnd = EBKQuiz.rng("college-" + SPORT + seed), met = {}, main = []; D.schools.forEach(function (s, i) { if (s[4]) main.push(i); });
    var known = main.slice().sort(function (a, b) { return D.schools[b][4] - D.schools[a][4]; });
    run = { seed: seed, n: 0, lost: 0, log: [], next: function () {
      var i = run.log.length, to = Math.min(D.who.length, 45 + i * 16), from = Math.min(Math.max(0, i * 7 - 40), D.who.length - 120), at, tries = 0;
      do { at = from + Math.floor(rnd() * (to - from)); tries++; } while (met[at] && tries < 400);
      if (met[at]) return null; met[at] = 1;
      var p = D.who[at], own = p[6], right = own[0], near = main.filter(function (s) { return own.indexOf(s) < 0 && D.schools[s][3] === D.schools[right][3]; }), pool = known.slice(0, i < 8 ? 40 : 90).filter(function (s) { return own.indexOf(s) < 0; }), pick = [];
      near = EBKQuiz.shuffle(near, rnd); pool = EBKQuiz.shuffle(pool, rnd);
      // the wrong ones: any big school at first, later more and more from the same conference
      for (var k = i < 5 ? 0 : i < 14 ? 1 : 2; k > 0 && near.length; k--) pick.push(near.pop());
      while (pick.length < 3) { var s = pool.pop(); if (pick.indexOf(s) < 0) pick.push(s); }
      return { p: p, right: right, four: EBKQuiz.shuffle([right].concat(pick), rnd) };
    } };
  }
  function start(seed) {
    clearTimeout(timer); begin(seed); root.className = "cg is-on"; line.innerHTML = ""; say.textContent = ""; $(".cg-end").hidden = true; pinsUp(); count(); send("start"); deal();
    if (window.scrollY > 40) window.scrollTo(0, 0);
  }
  function pinsUp() { pins.innerHTML = [0, 1, 2].map(function (i) { return "<i" + (i < run.lost ? ' class="is-out"' : "") + "></i>"; }).join("") + '<span class="sr">' + (LIVES - run.lost) + " misses left</span>"; }
  function count() { tally.innerHTML = "<b>" + run.n + "</b> right" + (friend && friend.seed === run.seed ? ", your friend had " + friend.n : best() ? ", best " + best() : ""); }

  function deal() {
    var q = run.q = run.next(); if (!q) return end(); var p = q.p, img = new Image();
    card.innerHTML = '<div class="cg-photo"></div><h2>' + esc(p[0]) + "</h2><p>" + esc(POS[p[2]] || p[2]) + ", <span>" + (p[3] === p[4] ? p[3] : p[3] + " to " + p[4]) + "</span></p><p>" + esc(p[5]) + "</p>";
    img.alt = ""; img.width = 260; img.height = 190; img.onload = function () { card.querySelector(".cg-photo").classList.add("is-in"); }; img.onerror = function () { this.remove(); }; img.src = "https://" + p[1]; card.querySelector(".cg-photo").appendChild(img);
    wall.innerHTML = q.four.map(function (s, i) { return '<button type="button" class="pn' + (/\S{10}|.{16}/.test(D.schools[s][0]) ? " is-long" : "") + '" data-s="' + s + '" style="' + felt(D.schools[s]) + ";--i:" + i + '"><span class="pn-f"><b>' + esc(D.schools[s][0]) + "</b></span></button>"; }).join("");
    card.classList.remove("is-new"); void card.offsetWidth; card.classList.add("is-new"); busy = false; $(".cg-next").hidden = true;
  }
  function answer(btn) {
    if (busy || !run || !btn) return; busy = true;
    var q = run.q, s = +btn.dataset.s, ok = s === q.right, right = wall.querySelector('[data-s="' + q.right + '"]'), before = q.p[6].slice(1).map(function (i) { return D.schools[i][0]; });
    run.log.push({ q: q, ok: ok, said: s }); wall.querySelectorAll("button").forEach(function (b) { b.disabled = true; b.classList.add(b === right ? "is-right" : b === btn ? "is-wrong" : "is-still"); });
    say.innerHTML = (ok ? "Yes. " : "No. ") + esc(q.p[0]) + " came from <b>" + esc(D.schools[q.right][0]) + "</b>" + (before.length ? ", after " + esc(before.reverse().join(" and ")) : "") + ".";
    if (ok) { run.n++; sound("correct"); fly(right, q.right); } else { run.lost++; sound("wrong"); pinsUp(); }
    count(); var over = run.lost >= LIVES;
    if (ok) timer = setTimeout(deal, motion ? 1150 : 900);
    else { var b = $(".cg-next"); b.hidden = false; b.textContent = over ? "See how you did" : "Next player"; b.onclick = over ? end : deal; b.focus({ preventScroll: true }); }
  }
  // the pennant leaves the wall and lands on the string, beside the others
  function fly(from, s) {
    var el = document.createElement("span"); el.className = "pn-s"; el.style.cssText = felt(D.schools[s]) + ";--r:" + ((run.n * 37) % 9 - 4) + "deg"; el.title = D.schools[s][0]; line.appendChild(el); line.scrollLeft = line.scrollWidth;
    if (!motion || !el.animate) return;
    var a = from.getBoundingClientRect(), b = el.getBoundingClientRect(), x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
    from.classList.add("is-gone");
    el.animate([{ transform: "translate(" + x + "px," + y + "px) rotate(-90deg) scale(" + a.width / b.height + ")" }, { transform: "translate(" + x * .55 + "px," + (y * .35 - 30) + "px) rotate(-38deg) scale(2)", offset: .55 }, { transform: "rotate(9deg)", offset: .84 }, { transform: "rotate(var(--r))" }], { duration: 760, easing: "cubic-bezier(.4,0,.3,1)" });
  }

  function end() {
    clearTimeout(timer); busy = true; var n = run.n, top = best(), rec = n > top, won = friend && friend.seed === run.seed, missed = run.log.filter(function (x) { return !x.ok; }); if (rec) best(n);
    send("finish"); sound(rec ? "best" : "over"); root.className = "cg is-end"; var box = $(".cg-end"); box.hidden = false;
    var head = won ? n > friend.n ? "You beat your friend, " + n + " to " + friend.n : n === friend.n ? "All square at " + n : "Your friend keeps it, " + friend.n + " to " + n : n + " right";
    var note = rec && top ? "Your best yet. It was " + top + "." : rec ? "That is the number to beat." : n === top && n ? "Level with your best." : top ? "Your best is " + top + "." : "The first few are the famous ones. Go again.";
    box.innerHTML = "<h2>" + head + "</h2><p>" + note + '</p><div class="cg-acts"><button type="button" class="ga-go cg-send">Send it to a friend</button><button type="button" class="cg-again">Go again</button></div><p class="cg-said" role="status"></p>' +
      (missed.length ? '<h3>The ones that got away</h3><ul class="cg-miss">' + missed.map(function (x) { var s = D.schools[x.q.right], w = D.schools[x.said][0]; return "<li><b>" + esc(x.q.p[0]) + "</b><span>" + (s[5] ? '<a href="/' + SPORT + "/colleges/" + s[5] + '">' + esc(s[0]) + "</a>" : esc(s[0])) + ", not " + esc(w) + "</span></li>"; }).join("") + "</ul>" : "") +
      '<p class="cg-more"><a href="/' + SPORT + '/colleges">Which college has the most ' + SPORT.toUpperCase() + ' players?</a></p>';
    box.querySelector(".cg-again").onclick = function () { friend = null; start(seed()); };
    box.querySelector(".cg-send").onclick = share; box.querySelector("h2").tabIndex = -1; box.querySelector("h2").focus({ preventScroll: true }); window.scrollTo(0, 0);
  }
  function share() {
    var sq = run.log.map(function (x) { return x.ok ? "🟩" : "🟥"; }), text = "Guess the College, " + SPORT.toUpperCase() + ": " + run.n + " right before my third miss.\n" + (sq.length > 30 ? sq.slice(0, 30).join("") + " +" + (sq.length - 30) : sq.join("")) + "\nSame players, your turn: " + location.origin + location.pathname + "?vs=" + run.seed + "." + run.n + "&utm_source=challenge";
    var out = root.querySelector(".cg-said"), no = function () { out.textContent = "Copying is blocked here. The address of this page works too."; }, copy = function () { try { navigator.clipboard.writeText(text).then(function () { out.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } };
    send("share"); if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  function seed() { return Math.floor(Math.random() * 2176782336).toString(36); }

  wall.addEventListener("click", function (e) { answer(e.target.closest("button")); });
  document.addEventListener("keydown", function (e) { if (e.ctrlKey || e.metaKey || e.altKey || !run || busy || !/^[1-4]$/.test(e.key)) return; var b = wall.querySelectorAll("button")[+e.key - 1]; if (b) answer(b); });
  if (friend) $(".cg-hello").textContent = "A friend got " + friend.n + " right. You get the same players in the same order.";
  else if (best()) $(".cg-hello").textContent = "Your best is " + best() + ". A new set of players every time.";
  var go = document.getElementById("start-btn"), wait = false;
  go.onclick = function () { if (D) return start(friend ? friend.seed : seed()); wait = true; go.textContent = "Getting the pennants"; };
  function load() {
    fetch(root.dataset.src).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { D = j; if (wait) start(friend ? friend.seed : seed()); })
      .catch(function () { go.textContent = "Try again"; $(".cg-hello").textContent = "The pennants did not load. Check the connection."; wait = true; go.onclick = function () { location.reload(); }; });
  }
  load();
})();
