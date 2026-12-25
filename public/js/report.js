/* EBK · a study's technical report: marks the section you are in, lets wide tables and figures slide by keyboard too,
   and opens a figure at full size. The report reads fine without this file. */
(function () {
  "use strict";
  var doc = document, all = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };

  // contents: the section you are reading
  var nav = doc.querySelector(".rep nav.toc"), links = nav ? all("a", nav) : [], now = null;
  var spots = links.map(function (a) { return doc.getElementById(decodeURIComponent(a.hash.slice(1))); });
  function mark() {
    var hit = -1;
    spots.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < 140) hit = i; });
    if (innerHeight + scrollY > doc.documentElement.scrollHeight - 40) hit = -1;
    var a = links[hit] || null;
    if (a === now) return;
    if (now) now.removeAttribute("aria-current");
    now = a; if (!a) return;
    a.setAttribute("aria-current", "true");
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    else if (nav.scrollHeight > nav.clientHeight) nav.scrollTop = a.offsetTop - nav.clientHeight / 2;
  }

  // wide tables and figures
  var wide = all(".rep .table-wrap, .rep .fig-wrap, .rep div.fig, .rep .matrix-wrap, .rep .eq");
  function name(w) { var h = w; while (h && !/^H[23]$/.test(h.tagName)) h = h.previousElementSibling || h.parentElement; return h ? h.textContent.trim() : "Table"; }
  function edge(w) { w.classList.toggle("more-right", w.scrollLeft + w.clientWidth < w.scrollWidth - 4); w.classList.toggle("moved", w.scrollLeft > 2); }
  function size() {
    wide.forEach(function (w) { w._over = w.scrollWidth > w.clientWidth + 2; });
    wide.forEach(function (w) {
      w.classList.toggle("slides", w._over);
      if (w._over) { w.tabIndex = 0; w.setAttribute("role", "region"); w.setAttribute("aria-label", name(w) + ", slides sideways"); }
      else { w.removeAttribute("tabindex"); w.removeAttribute("role"); w.removeAttribute("aria-label"); }
    });
    wide.forEach(edge); mark();
  }
  wide.forEach(function (w) { w.addEventListener("scroll", function () { edge(w); }, { passive: true }); });

  // a figure at full size, over the page
  all(".rep a.figlink").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return;
      e.preventDefault();
      var d = doc.createElement("dialog"), b = doc.createElement("button"), im = new Image(), old = a.querySelector("img");
      d.className = "rep-big"; b.type = "button"; b.textContent = "Close"; im.alt = old ? old.alt : ""; im.src = a.href; d.setAttribute("aria-label", im.alt || "Figure");
      b.onclick = function () { d.close(); }; d.addEventListener("close", function () { d.remove(); a.focus(); });
      d.appendChild(b); d.appendChild(im); doc.body.appendChild(d); d.showModal();
    });
  });

  var tick = 0, t = 0;
  addEventListener("scroll", function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; mark(); }); }, { passive: true });
  addEventListener("resize", function () { clearTimeout(t); t = setTimeout(size, 120); });
  size(); if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(size); addEventListener("load", size);
})();
