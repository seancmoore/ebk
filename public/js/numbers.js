/* EBK · /jersey-number: pick a number, and the best known player of each league who wore it hangs on the rail. Tap a jersey to say who wore it best and
   send it. The data and the 101 pages come from tools/build_numbers.cjs, which draws its rail with hang() too. Nothing is stored. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else make().start(); })(this, function () {
  "use strict";
  var LG = ["nfl", "nba", "mlb", "nhl"];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // the back of a jersey, cut the way each league cuts it: c cloth, t trim and letters
  var CUT = {
    nfl: ["M80 42Q120 60 160 42L200 58L228 120L190 136L184 116L186 256Q120 266 54 256L56 116L50 136L12 120L40 58Z", '<path d="M20 103L56 119M184 119L220 103" stroke-width="7"/><path d="M15 114L52 131M188 131L225 114" stroke-width="4"/>'],
    nba: ["M82 40Q86 70 120 72Q154 70 158 40L178 40Q176 90 198 112L198 256Q120 264 42 256L42 112Q64 90 62 40Z", '<path d="M82 40Q86 70 120 72Q154 70 158 40M62 40Q64 90 42 112M178 40Q176 90 198 112" stroke-width="7"/>'],
    mlb: ["M82 42Q120 58 158 42L198 60L222 128L188 138L184 118L188 244Q176 262 120 262Q64 262 52 244L56 118L52 138L18 128L42 60Z", '<path d="M82 42Q120 58 158 42" stroke-width="5"/><path d="M20 121L54 131M186 131L220 121" stroke-width="5"/>'],
    nhl: ["M82 42Q120 58 158 42L194 56L234 206L200 214L186 140L188 260L52 260L54 140L40 214L6 206L46 56Z", '<path d="M53 236L187 236" stroke-width="13"/><path d="M12 183L46 191M194 191L228 183" stroke-width="12"/>'],
  };
  function back(m, l, n) {
    var s = m[1], c = CUT[l];
    return '<svg viewBox="0 0 240 270" aria-hidden="true"><path class="jn-hook" d="M120 34V20q0-6 6-8q7-3 5-9q-3-6-10-4q-5 2-5 7"/><path class="jn-wood" d="M62 52Q92 32 120 32Q148 32 178 52"/>' +
      '<path d="' + c[0] + '" fill="' + m[4] + '"/><g fill="none" stroke="' + m[5] + '">' + c[1] + '</g><path d="' + c[0] + '" fill="url(#jn-fold)"/>' +
      '<text class="jn-name" x="120" y="' + (l === "nba" ? 104 : 96) + '" fill="' + m[5] + '"' + (s.length > 7 ? ' textLength="122" lengthAdjust="spacingAndGlyphs"' : "") + ">" + esc(s.toUpperCase()) + '</text><text class="jn-num' + (n.length > 1 ? " is-two" : "") + '" x="120" y="' + ((l === "nhl" ? 206 : 214) - (n.length > 1 ? 6 : 0)) + '" fill="' + m[5] + '">' + n + "</text></svg>";
  }
  // m = [name, name on the back, clubs, seasons in the number (below 0: at least that many; 0: not known), cloth, letters], or 0 when a league has nobody
  function hang(m, i, n) {
    var l = LG[i], L = l.toUpperCase(), t = m && /[^ -]{12}/.test(m[0]);
    if (!m) return '<div class="jn-one is-none" style="--i:' + i + '"><span class="jn-cloth"><svg viewBox="0 0 240 270" aria-hidden="true"><path class="jn-hook" d="M120 34V20q0-6 6-8q7-3 5-9q-3-6-10-4q-5 2-5 7"/><path class="jn-wood" d="M62 52Q92 32 120 32Q148 32 178 52Z"/></svg></span><span class="jn-tag"><i>' + L + "</i><b>Nobody</b><span>No checked player in " + n + "</span></span></div>";
    return '<button type="button" class="jn-one' + (t ? " is-long" : "") + '" data-l="' + l + '" aria-pressed="false" style="--i:' + i + '"><span class="jn-cloth">' + back(m, l, n) + '<i class="jn-pin" aria-hidden="true"></i></span><span class="jn-tag"><i>' + L + "</i><b>" + esc(m[0]) + "</b><span>" + esc(m[2]) + "<br>" + (m[3] === 0 ? "Wore " + n + ", seasons not known" : m[3] < 0 ? "At least " + -m[3] + (m[3] === -1 ? " season in " : " seasons in ") + n : m[3] + (m[3] === 1 ? " season" : " seasons") + " in " + n) + "</span></span></button>";
  }
  var FOLD = '<svg class="jn-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="jn-fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".24" stop-color="#fff" stop-opacity=".09"/><stop offset=".4" stop-color="#000" stop-opacity=".1"/><stop offset=".56" stop-color="#fff" stop-opacity=".1"/><stop offset=".78" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs></svg>';
  function route(n) { return "/jersey-number/" + n; }
  function start() {
    var box = document.getElementById("jn"); if (!box) return;
    var $ = function (s) { return box.querySelector(s); }, S = $("#jn-n"), rail = $("#jn-rail"), said = $(".cg-said"), say = $("#jn-say"), all = null, now = box.dataset.n || "", pick = "", turn = 0;
    var asked = (/[?&]pick=(nfl|nba|mlb|nhl)\b/.exec(location.search) || [])[1];
    function name(l) { var e = rail.querySelector('[data-l="' + l + '"] .jn-tag b'); return e ? e.textContent : ""; }
    function friend() { var who = asked && name(asked); if (who) say.innerHTML = "Your friend says <b>" + esc(who) + "</b> wore " + now + " best. Who do you say?"; }
    rail.addEventListener("click", function (e) {
      var b = e.target.closest("button.jn-one"); if (!b) return; var on = pick !== b.dataset.l; pick = on ? b.dataset.l : ""; said.textContent = "";
      rail.querySelectorAll("button.jn-one").forEach(function (x) { x.setAttribute("aria-pressed", x === b && on ? "true" : "false"); });
      if (on) { var w = esc(name(pick)), f = asked && name(asked); say.innerHTML = f ? pick === asked ? "You and your friend both say <b>" + w + "</b>." : "You say <b>" + w + "</b>, your friend says <b>" + esc(f) + "</b>." : "You say <b>" + w + "</b>. Send it and see who they say."; }
      else say.innerHTML = say.dataset.ask;
    });
    function copy(t) { if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { said.textContent = "Copied. Paste it to a friend."; }, function () { said.textContent = "Copying did not work here."; }); else said.textContent = "Copying did not work here."; }
    $("#jn-send").addEventListener("click", function () {
      if (!now) return; var names = [].map.call(rail.querySelectorAll("button.jn-one"), function (e) { return e.dataset.l.toUpperCase() + ": " + name(e.dataset.l); });
      var text = "Who wore number " + now + " best?\n" + names.join("\n") + "\n" + (pick ? "I say " + name(pick) + ". You? " : "") + location.origin + route(now) + "?" + (pick ? "pick=" + pick + "&" : "") + "utm_source=challenge";
      try { window.EBKA && EBKA.send("share"); } catch (x) {}
      if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(text); }); else copy(text);
    });
    if (!S) { friend(); return; }
    function load() { return all || (all = fetch("/data/jersey-numbers.json?v=" + box.dataset.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { all = null; throw e; })); }
    function draw() {
      var n = S.value, my = ++turn; said.textContent = "";
      load().then(function (j) {
        if (my !== turn) return; now = n; pick = ""; rail.innerHTML = j[n].s.map(function (m, i) { return hang(m, i, n); }).join("");
        say.dataset.ask = "Who wore <b>" + n + "</b> best? Tap a jersey."; say.innerHTML = say.dataset.ask; var a = $("#jn-all"); a.href = route(n); a.textContent = "See everyone who wore " + n;
      }, function () { if (my === turn) say.textContent = "The list did not load. Pick the number again."; });
    }
    say.dataset.ask = say.innerHTML; if (S.value !== now) draw();
    S.addEventListener("change", draw);
    box.querySelectorAll(".bn-step").forEach(function (b) { b.addEventListener("click", function () { var k = S.options.length; S.selectedIndex = (S.selectedIndex + +b.dataset.d + k) % k; draw(); }); });
  }
  return { hang: hang, FOLD: FOLD, route: route, LG: LG, start: start };
});
