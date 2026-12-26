/* EBK · /birthday: pick a day, and the best known player of each league born on it comes out of the cake. The data and the 366 day pages come
   from tools/build_birthdays.cjs, which draws its cakes with slice() too. The day you pick is kept nowhere: it stays in this tab. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else make().start(); })(this, function () {
  "use strict";
  var LG = ["nfl", "nba", "mlb", "nhl"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function initials(n) { var w = n.replace(/\b(Jr|Sr|II|III|IV)\b\.?/g, "").trim().split(/\s+/); return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); }
  // m = [name, position, club, year born, photo], or 0 when a league has nobody on this day
  function slice(m, i) {
    var long = m && /[^ -]{11}/.test(m[0]);
    return '<div class="bd-one' + (m ? long ? " is-long" : "" : " is-none") + '" style="--i:' + i + '"><span class="bd-man" aria-hidden="true">' + (m ? '<b>' + esc(initials(m[0])) + "</b>" + (m[4] ? '<img src="' + esc(m[4]) + '" alt="" width="300" height="218" onload="this.parentNode.classList.add(\'is-in\')" onerror="this.remove()">' : "") : "") + "</span>" +
      '<span class="bd-wax" aria-hidden="true"><i></i></span><div class="bd-slice"><i>' + LG[i].toUpperCase() + "</i><b>" + (m ? esc(m[0]) : "Nobody") + "</b><span>" + (m ? esc(m[1]) + (m[2] ? ", " + esc(m[2]) : "") + "<br>Born " + m[3] : "No checked player on this day") + "</span></div></div>";
  }
  function route(m, d) { return "/birthday/" + MONTHS[m - 1].toLowerCase() + "-" + d; }
  function start() {
    var $ = function (s) { return document.querySelector(s); }, box = $("#bd"), said = $(".cg-said"), cake = $("#bd-cake"), M = $("#bd-m"), D = $("#bd-d"), got = {}, now = box.dataset.day ? box.dataset.day.split("-").map(Number) : null, men = null, turn = 0;
    function copy(t) { if (!navigator.clipboard) { said.textContent = "Could not copy it here."; return; } navigator.clipboard.writeText(t).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, function () { said.textContent = "Could not copy it here."; }); }
    $("#bd-send").addEventListener("click", function () {
      var names = [].map.call(cake.querySelectorAll(".bd-one:not(.is-none) .bd-slice"), function (e) { return e.children[0].textContent + ": " + e.children[1].textContent; }), day = MONTHS[now[0] - 1] + " " + now[1];
      var text = "Born on " + day + ":\n" + names.join("\n") + "\nWho shares your birthday? " + location.origin + route(now[0], now[1]) + "?utm_source=challenge";
      try { window.EBKA && EBKA.send("share"); } catch (x) {}
      if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(text); }); else copy(text);
    });
    if (!M) return;
    function month(m) { return got[m] || (got[m] = fetch("/data/birthdays/" + m + ".json?v=" + box.dataset.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { got[m] = null; throw e; })); }
    function days() { var n = DAYS[M.value - 1], h = ""; if (D.options.length !== n) { var d = Math.min(+D.value || 1, n); for (var i = 1; i <= n; i++) h += "<option>" + i + "</option>"; D.innerHTML = h; D.value = d; } }
    function draw() {
      var m = +M.value, d = +D.value, my = ++turn; now = [m, d]; said.textContent = "";
      month(m).then(function (j) {
        if (my !== turn) return; men = j[d]; cake.innerHTML = men.s.map(slice).join(""); cake.classList.remove("is-wait");
        $("#bd-say").innerHTML = "<b>" + men.n + "</b> players share " + MONTHS[m - 1] + " " + d + "."; var a = $("#bd-all"); a.href = route(m, d); a.textContent = "See everyone born on " + MONTHS[m - 1] + " " + d;
      }, function () { if (my === turn) $("#bd-say").textContent = "The list did not load. Pick the day again."; });
    }
    var t = new Date(); M.value = t.getMonth() + 1; days(); D.value = t.getDate(); draw();
    M.addEventListener("change", function () { days(); draw(); }); D.addEventListener("change", draw);
    document.querySelectorAll(".bn-step").forEach(function (b) { b.addEventListener("click", function () {
      var m = +M.value, d = +D.value + +b.dataset.d; if (d < 1) { m = m === 1 ? 12 : m - 1; d = DAYS[m - 1]; } else if (d > DAYS[m - 1]) { m = m === 12 ? 1 : m + 1; d = 1; } M.value = m; days(); D.value = d; draw(); }); });
  }
  return { slice: slice, route: route, MONTHS: MONTHS, DAYS: DAYS, start: start };
});
