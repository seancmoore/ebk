/* EBK · No. 1 picks: the card of a chosen draft goes back into the envelope and the next one is pulled out. The table below holds the same facts. */
(function () {
  "use strict";
  var desk = document.getElementById("fp"), pick = document.getElementById("fp-year"), older = document.getElementById("fp-old"), newer = document.getElementById("fp-new");
  if (!desk || !pick) return;
  var rows = JSON.parse(desk.getAttribute("data-p")), card = desk.querySelector(".fp-card"), timer = 0, first = rows[0][0], last = rows[rows.length - 1][0];
  function write(y) {
    var r = rows[y - first], p = card.children;
    p[0].querySelector("b").textContent = r[0]; p[1].textContent = "the " + r[1] + " select"; p[2].textContent = r[2]; p[3].textContent = r[3]; p[4].textContent = r[4];
  }
  function show(y) {
    y = Math.max(first, Math.min(last, +y)); pick.value = y; older.disabled = y === first; newer.disabled = y === last; clearTimeout(timer);
    if (!document.documentElement.classList.contains("motion-on")) { write(y); return; }
    desk.classList.add("is-in"); timer = setTimeout(function () { write(y); desk.classList.remove("is-in"); }, 260);
  }
  pick.addEventListener("change", function () { show(pick.value); });
  older.addEventListener("click", function () { show(+pick.value - 1); });
  newer.addEventListener("click", function () { show(+pick.value + 1); });
  pick.value = last; newer.disabled = true; older.disabled = false;
})();
