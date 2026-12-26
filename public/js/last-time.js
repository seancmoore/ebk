/* EBK · /last-time: pick a club, and its game balls stand on the shelf: one for the last 1,000-yard rusher, one for the last 40-homer hitter and so on. The
   longer ago, the more dust. Tap a ball to blow the dust off and see who it was. Data and the pages under /<sport>/last/ come from tools/build_last.cjs, which
   draws its shelf with ball() too. ?t=nfl-CHI opens a club. Nothing is stored. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else make().start(); })(this, function () {
  "use strict";
  var BALL = { nfl: "football", nba: "basketball", mlb: "baseball", nhl: "hockey" };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function years(n) { return n + (n === 1 ? " year" : " years"); }
  function dust(n) { return n ? Math.min(1, .3 + .7 * Math.sqrt(n / 30)).toFixed(2) : "0"; }
  var WEB = '<svg class="lt-web" viewBox="0 0 90 90" aria-hidden="true"><path d="M90 0L4 10M90 0L22 46M90 0L52 76M90 0L84 88M58 4Q56 16 64 20Q68 30 76 32Q80 38 88 38M34 7Q32 24 46 31Q52 48 66 51Q74 60 87 60M12 9Q8 34 29 41Q36 66 56 69Q68 82 85 82"/></svg>';
  /* c: [kind, who, season, years without one, how many, old club name]. kind 1 = a ball, 0 = never, 2 = nobody since the first season we have.
     top = the small line over it, open = already dusted off (the pages) */
  function ball(c, i, sport, top, open) {
    var none = c[0] !== 1, line = none ? (c[0] ? "Nobody since " + c[2] : "Never") : c[3] ? years(c[3]) + (open ? " without one" : " of dust") : "No dust: last season";
    return '<button type="button" class="lt-one' + (none ? " is-none" : "") + (open || none ? " is-open" : "") + '"' + (open || none ? " disabled" : "") + ' style="--i:' + i + ";--d:" + dust(c[3]) + '"><span class="lt-spot">' + (none || c[3] > 9 ? WEB : "") +
      '<i class="lt-stand"></i>' + (none ? "" : '<i class="lt-ball is-' + BALL[sport] + '"><i class="lt-dust"></i></i>') + '</span><span class="lt-tag"><i>' + esc(top) + '</i><b class="lt-q">' + line + "</b>" +
      (none ? "" : '<b class="lt-who">' + esc(c[1]) + "</b><span>" + esc(c[2] + (c[5] ? " with the " + c[5] : "") + ", " + c[4]) + "</span>") + "</span></button>";
  }
  function start() {
    var box = document.getElementById("lt"), S = document.getElementById("lt-t"); if (!box || !S) return;
    var shelf = document.getElementById("lt-shelf"), say = document.getElementById("lt-say"), said = box.querySelector(".cg-said"), all = document.getElementById("lt-all"), D = null, turn = 0, key = "", leagues = [].slice.call(box.querySelectorAll("[data-l]"));
    var asked = (/[?&]t=((?:nfl|nba|mlb|nhl)-[A-Z]{2,3})\b/.exec(location.search) || [])[1];
    function load() { return D || (D = fetch("/data/last-time.json?v=" + box.dataset.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { D = null; throw e; })); }
    function left() { return shelf.querySelectorAll(".lt-one:not(.is-open)").length; }
    function done() { all.hidden = !left(); if (!left()) say.innerHTML = shelf.dataset.end; }
    function open(b, late) {
      if (b.classList.contains("is-open")) return;
      if (document.documentElement.classList.contains("motion-on") && b.style.getPropertyValue("--d") !== "0") {
        var p = document.createElement("span"), h = ""; p.className = "lt-puff";
        for (var i = 0; i < 16; i++) h += '<i style="--x:' + (Math.round(40 + Math.random() * 110)) + "px;--y:" + Math.round(-90 + Math.random() * 110) + "px;--s:" + (0.6 + Math.random() * 1.5).toFixed(2) + ";--w:" + (late + Math.round(Math.random() * 140)) + 'ms"></i>';
        p.innerHTML = h; b.querySelector(".lt-spot").appendChild(p); setTimeout(function () { p.remove(); }, 1500 + late);
      }
      b.style.setProperty("--late", late + "ms"); b.classList.add("is-open");
    }
    shelf.addEventListener("click", function (e) { var b = e.target.closest(".lt-one"); if (!b || b.classList.contains("is-open")) return; open(b, 0); done(); });
    all.addEventListener("click", function () { [].forEach.call(shelf.querySelectorAll(".lt-one:not(.is-open)"), function (b, i) { open(b, i * 130); }); done(); document.getElementById("lt-send").focus({ preventScroll: true }); });
    function draw() {
      var k = S.value, my = ++turn, l = k.split("-")[0]; said.textContent = "";
      load().then(function (j) {
        if (my !== turn) return; key = k; var L = j[l], t = L.t[k.slice(4)];
        shelf.innerHTML = t[1].map(function (c, i) { return ball(c, i, l, L.m[i][0]); }).join(""); shelf.dataset.n = t[1].length; shelf.dataset.end = t[2];
        say.innerHTML = asked === k ? "Your friend sent you the <b>" + esc(t[0]) + "</b>. Say each name, then tap the ball." : "Say the name out loud, then tap the ball."; done();
      }, function () { if (my === turn) say.textContent = "The shelf did not load. Pick the club again."; });
    }
    function league(l, t) {
      leagues.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.l === l ? "true" : "false"); });
      return load().then(function (j) { S.innerHTML = Object.keys(j[l].t).map(function (k) { return '<option value="' + l + "-" + k + '">' + esc(j[l].t[k][0]) + "</option>"; }).join(""); if (t) S.value = l + "-" + t; if (S.selectedIndex < 0) S.selectedIndex = 0; draw(); }, function () { say.textContent = "The clubs did not load. Tap the league again."; });
    }
    leagues.forEach(function (b) { b.addEventListener("click", function () { league(b.dataset.l); }); });
    S.addEventListener("change", draw);
    document.getElementById("lt-send").addEventListener("click", function () {
      load().then(function (j) {
        var k = key || S.value, l = k.split("-")[0], t = j[l].t[k.slice(4)];
        var text = "When did the " + t[0] + " last have one?\n" + t[1].map(function (c, i) { return j[l].m[i][0] + ": " + (c[0] === 1 ? c[2] : c[0] ? "nobody since " + c[2] : "never"); }).join("\n") + "\nName them, or try your team: " + location.origin + "/last-time?t=" + k + "&utm_source=challenge";
        var copy = function () { if (!navigator.clipboard) { said.textContent = "Copying did not work here."; return; } navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, function () { said.textContent = "Copying did not work here."; }); };
        try { window.EBKA && EBKA.send("share"); } catch (x) {}
        if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
      }, function () { said.textContent = "The shelf did not load. Try again."; });
    });
    if (asked) league(asked.split("-")[0], asked.slice(4)); else { key = S.value; if (S.value !== box.dataset.t) draw(); else done(); }
  }
  return { ball: ball, years: years, start: start };
});
