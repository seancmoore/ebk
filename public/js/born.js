/* EBK · /birth-year: pick a year, and the four champions of that year take their place in four trophy cases. The data and the page
   come from tools/build_champions.cjs. ?y=1995 opens a friend's year. Nothing is kept: the year stays in this tab. */
(function () {
  "use strict";
  var D = JSON.parse(document.getElementById("bn-data").textContent), $ = function (s) { return document.querySelector(s); }, box = $("#bn-y"), bar = $("#bn-r"), four = $("#bn-four"), say = $("#bn-say"), said = $(".cg-said");
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }, words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = function (n) { return words[n] || String(n); };
  var from = parseInt(new URLSearchParams(location.search).get("y"), 10), friend = from >= D.from && from <= D.to ? from : 0, year = 0;
  function find(l, y) { for (var i = 0; i < l.g.length; i++) if (l.g[i][0] === y) return l.g[i]; return null; }
  function since(g, y) { return y === D.to ? "The champions now" : g[5] ? cap(w(g[5])) + " more since" : "None since"; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function draw(y) {
    if (y === year) return; year = y; said.textContent = "";
    var got = 0, more = 0;
    four.innerHTML = D.l.map(function (l, i) {
      var g = find(l, y), logo = g && l.logo[g[1]]; if (g) { got++; more += g[5]; }
      return '<div class="wt-case bn-case' + (g ? "" : " is-none") + '" style="--i:' + i + '"><span class="wt-glass">' + (g ? '<span class="wt-disc">' + (logo ? '<img src="' + esc(logo) + '" alt="" width="150" height="150" onerror="this.remove()">' : "<b>" + esc(g[2].replace(/[^A-Z]/g, "")) + "</b>") + "</span>" : "") + '<span class="wt-shelf"></span><span class="wt-shine"></span></span>' +
        '<a class="wt-plate" href="' + l.page + "#y" + Math.floor(Math.max(y, l.first) / 10) * 10 + '"><i class="bn-cup">' + esc(l.cup) + "</i>" + (g ? "<b>" + esc(g[6]) + '</b><span class="wt-got"><em>' + since(g, y) + "</em><i>Beat the " + esc(g[3]) + " " + g[4] + "</i></span>" : '<b>Nobody</b><span class="wt-got"><i>' + esc(l.why[y] || (y < l.first ? l.before : "Not played yet this year.")) + "</i></span>") + "</a></div>";
    }).join("");
    say.textContent = (friend && y === friend ? "Your friend’s year is " + y + ". Now put in yours. " : "") + (got < 2 ? "" : more ? "Together these " + w(got) + " have won " + w(more) + " more since " + y + "." : y === D.to ? "" : "None of these " + w(got) + " has won it again since.");
  }
  function set(y, keep) { y = Math.min(D.to, Math.max(D.from, Math.round(y))); if (!keep) box.value = y; bar.value = y; draw(y); }
  box.addEventListener("input", function () { var y = +box.value; if (box.value.length === 4 && y >= D.from && y <= D.to) set(y, true); });
  box.addEventListener("change", function () { set(+box.value || year); });
  box.addEventListener("focus", function () { box.select(); });
  bar.addEventListener("input", function () { set(+bar.value); });
  document.querySelectorAll(".bn-step").forEach(function (b) { b.addEventListener("click", function () { set(year + +b.dataset.d); }); });
  $("#bn-send").addEventListener("click", function () {
    var text = "Champions of " + year + ", my year:\n" + D.l.map(function (l) { var g = find(l, year); return g ? l.name + ": " + g[6] : ""; }).filter(Boolean).join("\n") + "\nWho won in yours? " + location.origin + "/birth-year?y=" + year + "&utm_source=challenge";
    var copy = function () { if (!navigator.clipboard) { said.textContent = "Could not copy it here."; return; } navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, function () { said.textContent = "Could not copy it here."; }); };
    try { window.EBKA && EBKA.send("share"); } catch (x) {}
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  });
  set(friend || 1995);
})();
