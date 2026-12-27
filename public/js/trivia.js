/* EBK · forty questions (/trivia, /<sport>/trivia, /nfl/super-bowl-trivia): play them yourself, put them on the TV for teams,
   or print them. The questions sit in the page as #sb-data, the page's own words as #sb-conf: { key, path, name, scene, zones }
   (tools/build_super_bowl.cjs, tools/build_trivia.cjs). The ground is the score: every right answer moves the ball, all right
   scores. ?beat=28&q=4 is a friend's score and the quarters it took. Saved: ebk_<key>_solo, ebk_<key>_tv. The room's scores
   are the host's: nobody signs in, nothing is sent. */
(function () {
  "use strict";
  var stage = document.getElementById("sb"), src = document.getElementById("sb-data"), conf = document.getElementById("sb-conf"); if (!stage || !src || !conf) return;
  var C = JSON.parse(conf.textContent), SOLO = "ebk_" + C.key + "_solo", ROOM = "ebk_" + C.key + "_tv", HERE = location.origin + C.path;
  var Q = JSON.parse(src.textContent), N = Q.length, PER = N / 4, NTH = ["1st", "2nd", "3rd", "4th"], ORD = ["first", "second", "third", "fourth"], root = document.documentElement;
  var turf = stage.querySelector(".sb-field").innerHTML.split('<div class="sb-lanes">')[0], BALL = stage.querySelector(".sb-ball").innerHTML, card = stage.querySelector(".sb-card"), home = card.innerHTML;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function save(k, v) { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch (e) {} }
  function sum(a) { return a.reduce(function (n, x) { return n + (x ? 1 : 0); }, 0); }

  /* ---------- the ground: y is how far the ball is, 0 to 100 ---------- */
  var SCENES = {
    // a football field, two and a half yards each
    field: {
      at: function (y) { return (y >= 100 ? 114 : 10 + y) / 1.2; },
      friend: "A right answer moves yours two and a half yards.", go: "Kick off",
      where: function (y) {
        if (y >= 100) return "is in the end zone"; if (y <= 0) return "is still on the goal line";
        var own = y <= 50, d = own ? y : 100 - y, n = own ? Math.floor(d) : Math.ceil(d);
        if (d === 50) return "is at midfield";
        return (d % 1 ? "is just past " : "is on ") + (own ? "your own " : "the ") + n;
      },
      all: "Touchdown", end: [[30, "That is deep in scoring range."], [20, "Past halfway, and the last quarter is brutal."], [10, "A few first downs."], [0, "The field is long."]]
    },
    // a basketball court, 94 feet, from under one basket to the other
    court: {
      at: function (y) { return (5.25 + y * .835) / .94; },
      friend: "A right answer takes yours two feet up the court.", go: "Tip off",
      where: function (y) {
        var ft = 5.25 + y * .835;
        return y >= 100 ? "is in the basket" : y <= 0 ? "is still under your own basket" : y < 50 ? "is in the backcourt" : y === 50 ? "is at half court" : ft < 65 ? "is over half court" : ft < 75 ? "is inside the three-point line" : "is in the paint";
      },
      all: "Nothing but net", end: [[34, "One more dribble and it goes in."], [29, "That is a good look at the basket."], [20, "Over half court, and the 4th quarter is brutal."], [10, "You got it out from under your own basket."], [0, "The court is long."]]
    },
    // an ice rink, 200 feet, from your own crease to the far net; three periods and overtime
    rink: {
      at: function (y) { return (y >= 100 ? 193.5 : 14 + y * 1.72) / 2; },
      parts: ["1st period", "2nd period", "3rd period", "Overtime"], ins: ["the first period", "the second period", "the third period", "overtime"], ends: ["First intermission", "Second intermission", "End of the third period"],
      friend: "The blue puck is theirs. Same questions, same order. A right answer slides yours four feet up the ice.", go: "Drop the puck",
      where: function (y) {
        var ft = 14 + y * 1.72;
        return y >= 100 ? "is in the net" : y <= 0 ? "is still in your own crease" : y === 50 ? "is on the red line" : ft < 75 ? "is in your own end" : ft < 125 ? "is in the neutral zone" : ft < 155 ? "is over their blue line" : ft < 178 ? "is in the slot" : "is at the edge of their crease";
      },
      it: "The puck", all: "The red light is on", end: [[33, "One rebound and it goes in."], [26, "That is a good shift in their end."], [20, "You got to the red line, and overtime is brutal."], [15, "You got it out of your own end."], [0, "The ice is long."]]
    },
    // a soccer field, 105 meters, from your own six-yard line into the far net; two halves, extra time and penalties
    pitch: {
      at: function (y) { return (115 + y * 9.4 + (y >= 100 ? 77 : 0)) / 11.7; },
      parts: ["First half", "Second half", "Extra time", "Penalties"], ins: ["the first half", "the second half", "extra time", "the penalties"], ends: ["Halftime", "End of the second half", "End of extra time"],
      friend: "The yellow ball is theirs. Same questions, same order. A right answer passes yours two and a half yards up the field.", go: "Kick off",
      where: function (y) {
        var m = 5.5 + y * .94;
        return y >= 100 ? "is in the net" : y <= 0 ? "is still on your own six-yard line" : y === 50 ? "is on the halfway line" : m < 16.5 ? "is still in your own box" : m < 52.5 ? "is in your own half" : m < 70 ? "is over halfway" : m < 88.5 ? "is in the final third" : "is in their box";
      },
      all: "Top corner", end: [[36, "One more touch and it goes in."], [28, "That is a dangerous place to have the ball."], [20, "You got over halfway, and penalties are brutal."], [5, "You played it out from the back."], [0, "The field is long."]]
    },
    // the base path in one line, home to home, 360 feet: nine for each right answer, so ten right is first base
    diamond: {
      at: function (y) { return 6 + y * .88; },
      parts: ["Early innings", "Middle innings", "Late innings", "Extra innings"], ins: ["the early innings", "the middle innings", "the late innings", "extra innings"], ends: ["End of the 3rd", "End of the 6th", "End of the 9th"],
      friend: "The runner in blue is theirs. Same questions, same order. A right answer gets yours nine feet closer to home.", go: "Play ball",
      where: function (y) {
        var b = Math.floor(y / 25), left = Math.round((25 - y % 25) * 3.6), to = ["first", "second", "third", "home"];
        return y >= 100 ? "is home safe" : y <= 0 ? "is still at the plate" : y % 25 === 0 ? "is standing on " + to[b - 1] : "is " + left + " feet from " + to[b];
      },
      it: "The runner", all: "Safe at home", end: [[30, "Past third, with home plate in sight."], [20, "That is scoring position, and extra innings are brutal."], [10, "You got on base, and that is where runs start."], [0, "First base is further than it looks."]]
    },
    // every ground in a row, one ball each, a cup at the end: C.zones says which
    mix: {
      at: function (y) { return y >= 100 ? 96 : 4 + y * .88; }, zone: function (y) { return Math.min(C.zones.length - 1, Math.floor(y * C.zones.length / 100 + 1e-6)); },
      friend: "A right answer moves yours along, and the ball changes with the ground.", go: "Start",
      where: function (y) { return y >= 100 ? "is in the cup" : y <= 0 ? "has not left yet" : "is on " + { field: "the football field", court: "the hardwood", rink: "the ice", campus: "the college field", pitch: "the soccer field", diamond: "the infield" }[C.zones[this.zone(y)]]; },
      all: "The cup is yours", end: [[33, "The cup is close enough to read the names on it."], [25, "You got through most of the grounds."], [15, "More than one sport in there."], [0, "It is a long way across every sport."]]
    },
    // the days of 2026, a column a week, and midnight at the end (trivia_kit.cjs, YEAR has the same sums)
    year: {
      at: function (y) { return y >= 100 ? 95.5 : 4 + (Math.round(y * 3.64) + 4.5) / 371 * 87; },
      ends: ["End of the first quarter", "Halfway through", "End of the third quarter"], ins: ["the first quarter", "the second quarter", "the third quarter", "the fourth quarter"],
      friend: "The pale ball is theirs. Same questions, same order. A right answer moves yours nine days.", go: "Start the year",
      where: function (y) {
        if (y >= 100) return "is down, and it is 2027"; var d = new Date(Date.UTC(2026, 0, 1 + Math.round(y * 3.64)));
        return (y <= 0 ? "is still on " : "is on ") + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getUTCMonth()] + " " + d.getUTCDate();
      },
      all: "Happy New Year", end: [[36, "You can hear the countdown from there."], [27, "Summer is behind you, and midnight is close."], [20, "Half the year is in there, and the last quarter is brutal."], [10, "You remember the winter, at least."], [0, "It was a long year."]]
    }
  };
  // the college field is as long as the other one, only the words differ
  SCENES.campus = { at: SCENES.field.at, friend: SCENES.field.friend, go: SCENES.field.go, where: SCENES.field.where, all: "Touchdown, and the band is playing", end: [[30, "That is deep in scoring range."], [20, "Past halfway, and the last quarter is brutal."], [10, "A few first downs."], [0, "The field is long."]] };
  var G = SCENES[C.scene], IT = G.it || "The ball";
  function where(y) { return G.where(y); }
  // the words for a quarter, or for what the sport has instead (parts, ins, ends)
  function part(k) { return G.parts ? G.parts[k] : NTH[k] + " quarter"; }
  function inPart(k) { return G.ins ? G.ins[k] : "the " + ORD[k] + " quarter"; }
  function ended(k) { return G.ends ? G.ends[k - 1] : k === 2 ? "Halftime" : "End of " + inPart(k - 1); }
  function begin(k) { return "Start " + (G.ins ? G.ins[k] : "the " + part(k)); }
  function left(y) { return G.at(y).toFixed(3) + "%"; }

  /* ---------- the field ---------- */
  // lanes: { name, yards, ghost }. Moves the balls that are there and draws the ones that are not
  function field(el, lanes, alone) {
    var box = el.querySelector(".sb-lanes"); el.parentNode.style.setProperty("--n", lanes.length);
    if (box.children.length !== lanes.length) box.innerHTML = lanes.map(function () { return '<div class="sb-lane"><span class="sb-ball">' + BALL + "</span><b></b></div>"; }).join("");
    el.style.setProperty("--at", left(Math.max.apply(null, lanes.map(function (l) { return l.yards; }))));
    [].forEach.call(box.children, function (row, i) {
      var l = lanes[i], b = row.children[0], t = row.children[1] || row.appendChild(document.createElement("b")), x = left(l.yards), was = b.style.left;
      row.className = "sb-lane" + (l.ghost ? " is-friend" : "") + (l.yards >= 100 ? " is-in" : ""); t.innerHTML = esc(l.name || "") + (l.pts == null ? "" : "<em>" + l.pts + "</em>"); t.className = l.yards > 50 ? "to-left" : "";
      if (G.zone) ground(b, G.zone(l.yards), !was || was === x);
      if (was !== x) { b.style.left = x; t.style.left = x; if (was) { b.classList.remove("is-moving"); void b.offsetWidth; b.classList.add("is-moving"); } } else t.style.left = x;
    });
    el.setAttribute("role", "img"); el.setAttribute("aria-label", lanes.map(function (l) { return (l.name || (alone ? IT : "")) + (l.pts == null ? " " : ", " + l.pts + " right, ") + where(l.yards); }).join(". "));
  }
  function ground(b, z, now) { if (now || !root.classList.contains("motion-on")) b.dataset.z = z; else if (+b.dataset.z !== z) setTimeout(function () { b.dataset.z = z; }, 360); }      // it changes on the way over
  function stuffed(el, i) { var b = el.querySelectorAll(".sb-ball")[i || 0]; if (!b) return; b.classList.remove("is-stopped"); void b.offsetWidth; b.classList.add("is-stopped"); }

  /* ---------- on your own ---------- */
  var S = null, STEP = 100 / N, m = /[?&]beat=(\d{1,2})\b/.exec(location.search), mq = /[?&]q=([1-3])\b/.exec(location.search), foe = m ? { q: mq ? +mq[1] : 4 } : null;
  if (foe) foe.n = Math.min(+m[1], foe.q * PER);
  var fld = stage.querySelector(".sb-field");
  function drawSolo(n) { field(fld, [{ yards: n * STEP, name: foe ? "You" : "" }].concat(foe ? [{ yards: foe.n * STEP, name: "Your friend", ghost: true }] : []), true); }
  function valid(s) { return s && Array.isArray(s.a) && s.a.length <= N ? s : null; }
  function focus(el) { if (el) el.focus({ preventScroll: true }); }
  function show(start) { var r = stage.getBoundingClientRect(), top = innerHeight < 560 ? 0 : 70; if (r.top < 0 || r.bottom > innerHeight || (start === true && innerHeight < 900)) window.scrollTo({ top: scrollY + r.top - top, behavior: root.classList.contains("motion-on") ? "smooth" : "auto" }); }
  function lobby() {
    S = valid(load(SOLO)); var going = S && S.a.length && S.a.length < N; card.innerHTML = home; drawSolo(going ? sum(S.a) : 0);
    var go = card.querySelector("#start-btn"), h = card.querySelector("h2"), p = card.querySelector("p"), tv = tvGood(load(ROOM));
    if (foe) { h.textContent = "Your friend got " + foe.n + " of " + (foe.q === 4 ? N : "the first " + foe.q * PER) + "."; p.textContent = G.ins ? G.friend : "The pale ball is theirs. Same questions, same order. " + G.friend; go.textContent = "Beat it"; }
    if (going) { go.textContent = "Carry on at question " + (S.a.length + 1); card.querySelector(".sb-note").innerHTML = '<button type="button" class="sb-plain">Start over from the first question</button>'; card.querySelector(".sb-plain").onclick = function () { save(SOLO, null); lobby(); focus(card.querySelector("#start-btn")); }; }
    go.onclick = function () { if (!going) { S = { a: [] }; send("start"); } ask(); show(true); };
    var room = card.querySelector("#sb-room"); if (tv && !tv.over) room.textContent = "Back to the TV game"; room.onclick = function () { openTV(); }; card.querySelector("#sb-paper").onclick = paper;
  }
  function ask() {
    var i = S.a.length, q = Q[i], quarter = Math.floor(i / PER); drawSolo(sum(S.a));
    card.innerHTML = '<p class="sb-where"><b>' + part(quarter) + "</b> Question " + (i + 1) + " of " + N + (q.s ? " <span>" + esc(q.s) + "</span>" : "") + '</p><h2 tabindex="-1">' + esc(q.q) + '</h2><div class="sb-a">' + q.a.map(function (a, k) { return '<button type="button" data-k="' + k + '"><i>' + "ABCD"[k] + "</i><span>" + esc(a) + "</span></button>"; }).join("") + '</div><div class="sb-after" role="status"></div>';
    card.querySelector(".sb-a").onclick = function (e) { var b = e.target.closest("button"); if (b) answer(+b.dataset.k); }; focus(card.querySelector("h2"));
  }
  function answer(k) {
    var i = S.a.length, q = Q[i], bs = card.querySelectorAll(".sb-a button"), ok = k === q.r; if (!bs.length || bs[0].disabled || !bs[k]) return;
    S.a.push(ok ? 1 : 0); save(SOLO, S);
    [].forEach.call(bs, function (b, j) { b.disabled = true; if (j === q.r) b.classList.add("is-right"); else if (j === k) b.classList.add("is-wrong"); });
    sound(ok ? "correct" : "wrong"); drawSolo(sum(S.a)); if (!ok) stuffed(fld, 0);
    var end = S.a.length % PER === 0;
    card.querySelector(".sb-after").innerHTML = "<p><b>" + (ok ? "Right." : "No, " + esc(q.a[q.r]) + ".") + "</b> " + esc(q.n) + '</p><button type="button" class="ga-go">' + (S.a.length === N ? "See where " + IT.toLowerCase() + " is" : end ? ended(S.a.length / PER) : "Next question") + "</button>";
    var nx = card.querySelector(".sb-after button"); nx.onclick = function () { if (end) rest(); else ask(); show(); }; focus(nx);
    var r = nx.getBoundingClientRect(); if (r.bottom > innerHeight) nx.scrollIntoView({ block: "end" });
  }
  function versus(n, quarters) {
    if (!foe || foe.q !== quarters) return "";
    return n > foe.n ? " You beat your friend’s " + foe.n + "." : n < foe.n ? " Your friend is still ahead with " + foe.n + "." : " Level with your friend.";
  }
  function rest() {
    var n = sum(S.a), done = S.a.length, k = done / PER, over = done === N, here = sum(S.a.slice(-PER)), y = n * STEP; drawSolo(n);
    if (over) { send("finish"); sound(n === N ? "best" : "whistle"); }
    var line = over ? (n === N ? G.all + ". Nobody has any business knowing all of that." : IT + " " + where(y) + ". " + G.end.filter(function (e) { return n >= e[0]; })[0][1]) : here + " of " + PER + " in " + inPart(k - 1) + ". " + IT + " " + where(y) + ".";
    card.innerHTML = '<p class="sb-where"><b>' + (over ? "Final" : ended(k)) + '</b></p><p class="sb-big" tabindex="-1">' + n + " of " + done + '</p><p class="sb-line">' + line + versus(n, k) + '</p><p class="sb-acts">' + (over ? "" : '<button type="button" class="ga-go sb-on">' + begin(k) + "</button>") + '<button type="button" class="' + (over ? "ga-go" : "sb-dark") + ' sb-send">Send it to a friend</button>' + (over ? '<button type="button" class="sb-dark sb-tv2">Put it on the TV</button><button type="button" class="sb-plain sb-again">Play again</button>' : "") + '</p><p class="sb-note" role="status"></p>' + (over ? '<p class="sb-next">There is a new one every day: <a href="/slate">today’s Daily Slate</a> takes a few minutes, and <a href="/group">a group table</a> keeps everyone’s score.</p>' : "");
    focus(card.querySelector(".sb-big")); if (!over) card.querySelector(".sb-on").onclick = function () { ask(); show(); };
    card.querySelector(".sb-send").onclick = function () { share(n, done, k, card.querySelector(".sb-note")); };
    if (over) { card.querySelector(".sb-tv2").onclick = function () { openTV(); }; card.querySelector(".sb-again").onclick = function () { save(SOLO, null); lobby(); focus(card.querySelector("#start-btn")); }; }
  }
  function share(n, done, k, say) {
    send("share");
    var url = HERE + "?beat=" + n + (k < 4 ? "&q=" + k : "") + "&utm_source=challenge", text = C.name + ": I got " + n + " of " + (k < 4 ? "the first " : "") + done + (n === N ? ". " + G.all + "." : ".") + " Same questions, your turn.\n" + url;
    function no() { say.textContent = "Copying is blocked here. The address of this page works too."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { say.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  stage.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !card.querySelector(".sb-a")) return;
    var k = /^[1-4]$/.test(e.key) ? +e.key - 1 : /^[a-d]$/i.test(e.key) ? "abcd".indexOf(e.key.toLowerCase()) : -1; if (k >= 0) { e.preventDefault(); answer(k); }
  });

  /* ---------- on the TV: one person runs it, teams answer on paper or out loud ---------- */
  var T = null, tv = null, tick = 0, wake = null, back = null, SIZES = [40, 20, 12], CLOCKS = [0, 20, 30, 45];
  function tvGood(t) { return t && Array.isArray(t.teams) && t.teams.length > 1 && SIZES.indexOf(t.size) >= 0 && Array.isArray(t.got) ? t : null; }
  function picks(size) { return Q.filter(function (q, i) { return i % PER < size / 4; }); }      // the first few of every quarter
  function score(j) { return T.got.reduce(function (n, g) { return n + (g && g[j] ? 1 : 0); }, 0); }
  function lanes() { return T.teams.map(function (t, j) { return { name: t, pts: score(j), yards: score(j) * 100 / T.size }; }); }
  function openTV() {
    T = tvGood(load(ROOM)); back = document.activeElement;
    tv = document.createElement("div"); tv.className = "sb-tv is-" + C.scene; tv.setAttribute("role", "dialog"); tv.setAttribute("aria-modal", "true"); tv.setAttribute("aria-label", C.name + " on the TV");
    tv.innerHTML = '<div class="sb-tvbar"><b class="sb-tvat"></b><span class="sb-clock" role="timer" hidden></span><button type="button" class="sb-full">Full screen</button><button type="button" class="sb-out">Close</button></div><div class="sb-field">' + turf + '<div class="sb-lanes"></div></div><div class="sb-show"></div>';
    [].forEach.call(document.body.children, function (c) { if (!/SCRIPT|STYLE/.test(c.tagName) && !c.inert) { c.inert = true; c.dataset.sbInert = ""; } });
    document.body.appendChild(tv); root.classList.add("sb-tving");
    tv.querySelector(".sb-out").onclick = closeTV; var f = tv.querySelector(".sb-full"); if (!root.requestFullscreen) f.hidden = true; f.onclick = function () { if (document.fullscreenElement) document.exitFullscreen(); else full(); };
    document.addEventListener("keydown", keys); document.addEventListener("fullscreenchange", fullWord); awake();
    if (T) paint(); else setup();
  }
  function full() { if (root.requestFullscreen) root.requestFullscreen().catch(function () {}); }
  function fullWord() { if (tv) tv.querySelector(".sb-full").textContent = document.fullscreenElement ? "Leave full screen" : "Full screen"; }
  function awake() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").then(function (w) { if (tv) wake = w; else w.release(); }, function () {}); } catch (e) {} }
  document.addEventListener("visibilitychange", function () { if (tv && !document.hidden) awake(); });      // the browser drops the lock when the tab is left
  function closeTV() {
    clearInterval(tick); if (wake) { try { wake.release(); } catch (e) {} wake = null; } if (document.fullscreenElement) document.exitFullscreen();
    document.removeEventListener("keydown", keys); document.removeEventListener("fullscreenchange", fullWord);
    [].forEach.call(document.querySelectorAll("[data-sb-inert]"), function (c) { c.inert = false; delete c.dataset.sbInert; });
    tv.remove(); tv = null; root.classList.remove("sb-tving"); if (!card.querySelector(".sb-a")) { var at = back && back.id; if (at || !card.querySelector(".sb-big")) lobby(); }
    focus(card.querySelector("#sb-room") || card.querySelector("button"));
  }
  function setup(names) {
    names = names || ["Team 1", "Team 2"]; T = null; tv.classList.add("is-setup"); tv.classList.remove("is-told"); tv.querySelector(".sb-tvat").textContent = "Set up the game"; tv.querySelector(".sb-clock").hidden = true;
    var box = tv.querySelector(".sb-show"), pick = function (name, words, list, on) { return "<fieldset><legend>" + words + "</legend>" + list.map(function (v) { return '<label><input type="radio" name="' + name + '" value="' + v[0] + '"' + (v[0] === on ? " checked" : "") + "><span>" + v[1] + "</span></label>"; }).join("") + "</fieldset>"; };
    box.innerHTML = '<form class="sb-set"><h2 tabindex="-1">Who is playing?</h2><p>Teams write their answers down or shout them. You tap the teams that had it right, and their ' + IT.slice(4) + ' moves.</p><div class="sb-names"></div><button type="button" class="sb-plain sb-add">Add a team</button>' +
      pick("size", "How many questions", SIZES.map(function (n) { return [n, n === 40 ? "All 40" : n]; }), 40) + pick("secs", "Time for each question", CLOCKS.map(function (n) { return [n, n ? n + " seconds" : "No clock"]; }), 0) + '<button type="submit" class="ga-go">' + G.go + '</button><p class="sb-keys">Space, Enter or a clicker goes on. The left arrow goes back. Keys 1 to 8 mark a team.</p></form>';
    var rows = box.querySelector(".sb-names"), form = box.querySelector("form");
    function draw() {
      rows.innerHTML = names.map(function (n, i) { return '<div><input type="text" maxlength="16" aria-label="Name of team ' + (i + 1) + '" value="' + esc(n) + '" autocomplete="off">' + (names.length > 2 ? '<button type="button" data-x="' + i + '" aria-label="Take team ' + (i + 1) + ' out">Remove</button>' : "") + "</div>"; }).join("");
      box.querySelector(".sb-add").hidden = names.length >= 8; field(tv.querySelector(".sb-field"), names.map(function (n) { return { name: n, yards: 0 }; }));
    }
    rows.oninput = function () { names = [].map.call(rows.querySelectorAll("input"), function (x) { return x.value; }); field(tv.querySelector(".sb-field"), names.map(function (n) { return { name: n, yards: 0 }; })); };
    rows.onclick = function (e) { var x = e.target.closest("[data-x]"); if (!x) return; names.splice(+x.dataset.x, 1); draw(); focus(box.querySelector(".sb-add")); };
    box.querySelector(".sb-add").onclick = function () { names.push("Team " + (names.length + 1)); draw(); var a = rows.querySelectorAll("input"), l = a[a.length - 1]; l.focus(); l.select(); };
    form.onsubmit = function (e) { e.preventDefault(); T = { teams: names.map(function (n, i) { return n.trim() || "Team " + (i + 1); }), size: +form.elements.size.value, secs: +form.elements.secs.value, i: 0, open: false, rest: false, over: false, got: [] }; send("start"); full(); paint(); };
    draw(); focus(box.querySelector("h2"));
  }
  function clock(run) {
    var el = tv.querySelector(".sb-clock"), s = T.secs; clearInterval(tick); el.hidden = !run; if (!run) return;
    function put() { el.textContent = s > 0 ? s : "Time"; el.classList.toggle("is-low", s <= 5); } put();
    tick = setInterval(function () { s--; put(); if (s <= 0) { clearInterval(tick); sound("whistle"); } }, 1000);
  }
  function paint() {
    var set = picks(T.size), per = T.size / 4, box = tv.querySelector(".sb-show"), at = tv.querySelector(".sb-tvat"), quarter = Math.floor(T.i / per), q = set[T.i]; save(ROOM, T); tv.classList.remove("is-setup"); tv.classList.toggle("is-told", !!T.open); field(tv.querySelector(".sb-field"), lanes());
    clock(T.secs && !T.open && !T.rest && !T.over);
    if (T.rest || T.over) {
      var order = T.teams.map(function (t, j) { return [t, score(j)]; }).sort(function (a, b) { return b[1] - a[1]; }), hi = order[0][1], first = order.filter(function (o) { return o[1] === hi; }), names = first.map(function (o) { return o[0]; }), k = T.i / per;
      at.textContent = T.over ? "Final" : ended(k);
      box.innerHTML = '<div class="sb-stand"><div><h2 tabindex="-1">' + esc(first.length > 1 ? (first.length === T.teams.length ? "All level" : names.slice(0, -1).join(", ") + " and " + names[names.length - 1] + (T.over ? " share it" : " lead")) : names[0] + (T.over ? " wins" : " leads")) + "</h2><ol>" + order.map(function (o) { return "<li><b>" + esc(o[0]) + "</b><i>" + o[1] + "</i></li>"; }).join("") + "</ol></div>" + (T.over ? '<div class="sb-qr"><img src="/img/qr-slate-party.svg" alt="Code for eliteballknowledge.web.app/slate" width="220" height="220"><p><b>Not done yet?</b> Scan it. Everyone gets the same Daily Slate, one score each.</p></div>' : "") + "</div>";
      foot(T.over ? "New game" : begin(k)); return;
    }
    at.textContent = part(quarter) + ", question " + (T.i + 1) + " of " + T.size + (q.s ? ", " + q.s : ""); var got = T.got[T.i] || [];
    box.innerHTML = '<h2 tabindex="-1">' + esc(q.q) + '</h2><ol class="sb-a' + (T.open ? " is-open" : "") + '">' + q.a.map(function (a, k) { return "<li" + (T.open && k === q.r ? ' class="is-right"' : "") + "><i>" + "ABCD"[k] + "</i><span>" + esc(a) + "</span></li>"; }).join("") + "</ol>" + (T.open ? '<p class="sb-fact">' + esc(q.n) + '</p><div class="sb-who"><span>Who had it?</span>' + T.teams.map(function (t, j) { return '<button type="button" data-j="' + j + '" aria-pressed="' + !!got[j] + '">' + esc(t) + "</button>"; }).join("") + "</div>" : "");
    if (T.open) box.querySelector(".sb-who").onclick = function (e) { var b = e.target.closest("[data-j]"); if (b) mark(+b.dataset.j); };
    foot(T.open ? "Next" : "Show the answer");
  }
  function foot(word) {
    var box = tv.querySelector(".sb-show"), d = document.createElement("div"); d.className = "sb-foot"; d.innerHTML = '<button type="button" class="ga-go">' + word + "</button>" + (T.i || T.open ? '<button type="button" class="sb-dark">Back</button>' : "");
    box.appendChild(d); d.firstChild.onclick = step; if (d.children[1]) d.children[1].onclick = undo; focus(d.firstChild); box.scrollTop = 0;
  }
  function mark(j) {
    var g = T.got[T.i] || (T.got[T.i] = T.teams.map(function () { return 0; })), b = tv.querySelector('[data-j="' + j + '"]'); g[j] = g[j] ? 0 : 1; b.setAttribute("aria-pressed", !!g[j]);
    if (g[j]) sound("correct"); save(ROOM, T); field(tv.querySelector(".sb-field"), lanes());
  }
  function step() {
    if (T.over) { var names = T.teams; save(ROOM, null); setup(names); return; }
    if (T.rest) T.rest = false;
    else if (!T.open) { T.open = true; sound("fill"); }
    else { T.open = false; T.i++; if (T.i === T.size) { T.over = true; send("finish"); sound("best"); } else if (T.i % (T.size / 4) === 0) { T.rest = true; sound("whistle"); } }
    paint();
  }
  function undo() {
    if (T.open) T.open = false;
    else if (!T.rest && !T.over && T.i && T.i % (T.size / 4) === 0) T.rest = true;
    else if (T.i) { T.rest = T.over = false; T.i--; T.open = true; }
    paint();
  }
  function keys(e) {
    if (!tv || !T || e.ctrlKey || e.metaKey || e.altKey) { if (tv && e.key === "Escape" && !document.fullscreenElement) closeTV(); return; }
    var on = e.target.closest && e.target.closest("button"), k = e.key;
    if (k === "Escape") { if (!document.fullscreenElement) closeTV(); }
    else if (k === "ArrowRight" || k === "PageDown" || ((k === " " || k === "Enter") && !on)) { e.preventDefault(); if (!e.repeat) step(); }
    else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); if (!e.repeat) undo(); }
    else if (/^[1-8]$/.test(k) && T.open && T.teams[k - 1] !== undefined) { e.preventDefault(); mark(k - 1); }
  }

  /* ---------- on paper ---------- */
  function sheet() {
    if (document.getElementById("sb-print")) return; var d = document.createElement("div"); d.id = "sb-print";
    var list = function (f) { return [0, 1, 2, 3].map(function (k) { return "<h2>" + part(k) + "</h2>" + '<ol start="' + (k * PER + 1) + '">' + Q.slice(k * PER, (k + 1) * PER).map(f).join("") + "</ol>"; }).join(""); };
    d.innerHTML = "<section><header><h1>" + esc(C.name) + "</h1><p>Team ______________________ Score ______ of 40</p></header><div>" + list(function (q) { return "<li><b>" + (q.s ? esc(q.s) + ": " : "") + esc(q.q) + "</b><p>" + q.a.map(function (a, i) { return "<span>" + "ABCD"[i] + ". " + esc(a) + "</span>"; }).join(" ") + "</p></li>"; }) + '</div></section><section class="sb-key"><header><h1>Answers</h1><p>For the host. eliteballknowledge.web.app' + C.path + '</p></header><div>' + list(function (q) { return "<li><b>" + "ABCD"[q.r] + ". " + esc(q.a[q.r]) + "</b> " + esc(q.n) + "</li>"; }) + "</div></section>";
    document.body.appendChild(d);
  }
  function paper() { sheet(); window.print(); }
  window.addEventListener("beforeprint", sheet);

  lobby();
})();
