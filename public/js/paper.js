/* EBK · privacy and terms: marks the section you are reading in the contents (aria-current, the green ribbon). The page needs no script. */
(function () {
  "use strict";
  var links = [].slice.call(document.querySelectorAll(".legal-toc a")), heads = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }), now = null, wait = false;
  var fold = document.querySelector(".toc-d"), phone = matchMedia("(max-width: 760px)"); // on a phone the contents are one line that opens
  if (fold) {
    phone.addEventListener("change", function () { fold.open = !phone.matches; });
    fold.addEventListener("click", function (e) { if (phone.matches && e.target.closest("a")) fold.open = false; });
  }
  if (!links.length || heads.indexOf(null) >= 0) return;
  function mark() {
    wait = false; var i = -1, y = Math.max(90, innerHeight * 0.12), end = innerHeight + scrollY >= heads[heads.length - 1].parentNode.getBoundingClientRect().bottom + scrollY;
    heads.forEach(function (h, k) { if (h.getBoundingClientRect().top <= y) i = k; });
    if (end) heads.forEach(function (h, k) { if (location.hash === "#" + h.id && h.getBoundingClientRect().top < innerHeight) i = Math.max(i, k); });
    if (links[i] === now) return; if (now) now.removeAttribute("aria-current"); now = links[i] || null; if (now) now.setAttribute("aria-current", "true");
  }
  function ask() { if (!wait) { wait = true; requestAnimationFrame(mark); } }
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); addEventListener("hashchange", ask); mark();
})();
