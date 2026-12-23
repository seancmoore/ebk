/* EBK · the book room (/<sport>/teams). Type and the books you mean come off the shelf, cover out.
   The shelves are plain links in the page; this only filters, faces them out, and walks you with the arrow keys. */
(function () {
  "use strict";
  var $ = function (s) { return document.getElementById(s); }, grid = $("team-grid"), q = $("team-q"), now = $("br-now"), said = $("team-shown"), none = $("team-none"), found = $("team-found"), idle = now.getAttribute("data-idle");
  var MOVE = !!(window.EBKMotion && EBKMotion.on), SMALL = matchMedia("(max-width: 760px)"), bays = [].slice.call(grid.querySelectorAll(".bay")), books = [].slice.call(grid.querySelectorAll(".bk")), what = { cfb: "school", soccer: "club" }[document.body.dataset.sport] || "team", list = [], held = "";
  function snd(n) { try { EBKS.play(n); } catch (e) {} }
  function fold(s) { return s.normalize ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s; }
  function name(b) { return b.querySelector("b").textContent; }
  function lost(img) { var i = document.createElement("i"); i.textContent = img.closest("[data-k]").dataset.k.slice(0, 3).toUpperCase(); img.replaceWith(i); }
  grid.addEventListener("error", function (e) { if (e.target.tagName === "IMG") lost(e.target); }, true); found.addEventListener("error", function (e) { if (e.target.tagName === "IMG") lost(e.target); }, true);
  books.forEach(function (b) { var i = b.querySelector("img"); if (i && i.complete && !i.naturalWidth && i.src && i.loading !== "lazy") lost(i); b.words = fold(b.dataset.q).split(/[\s\-&.]+/); });

  // what the book in your hand says
  function tell(b) { if (!b) { now.textContent = list.length && q.value.trim() ? list.length + " " + what + (list.length === 1 ? "" : "s") : idle; return; } var r = b.dataset.r.split("|"); now.innerHTML = "<b></b>: " + r[0] + " player-seasons by " + r[1] + " players, " + (r[2] === r[3] ? r[2] : r[2] + " to " + r[3]); now.firstChild.textContent = name(b); }
  function over(e) { var b = e.target.closest && e.target.closest("[data-r]"); if (b && b.dataset.k !== held) { held = b.dataset.k; tell(b); } }
  [grid, found].forEach(function (g) { g.addEventListener("mouseover", over); g.addEventListener("focusin", over); g.addEventListener("mouseleave", function () { held = ""; tell(); }); g.addEventListener("focusout", function () { held = ""; tell(); }); });

  // every word you type has to start a word of the book; a piece from the middle counts when nothing starts with it
  function hits(v) {
    var w = fold(v).split(/[\s\-&.]+/).filter(Boolean); if (!w.length) return books.slice();
    var a = books.filter(function (b) { return w.every(function (x) { return b.words.some(function (y) { return y.indexOf(x) === 0; }); }); }); if (!a.length) a = books.filter(function (b) { return fold(b.dataset.q).indexOf(fold(v)) !== -1; });
    var full = fold(v); return a.map(function (b, i) { var n = fold(name(b).toLowerCase()); return [n === full || b.dataset.k.toLowerCase() === full ? 0 : n.indexOf(full) === 0 ? 1 : 2, i, b]; }).sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).map(function (x) { return x[2]; });
  }
  var shownKeys = "";
  function filter() {
    var v = q.value.trim().toLowerCase(); list = hits(v); var few = v && list.length && list.length <= (SMALL.matches ? 6 : 10), keys = few ? list.map(function (b) { return b.dataset.k; }).join() : "";
    books.forEach(function (b) { b.parentNode.hidden = few || list.indexOf(b) < 0; }); bays.forEach(function (y) { y.hidden = few || !y.querySelector("li:not([hidden])"); }); grid.hidden = !!few || !list.length; grid.style.display = grid.hidden ? "none" : ""; none.hidden = list.length > 0; found.hidden = !few;
    if (few && keys !== shownKeys) {
      var had = shownKeys.split(","), n = 0; found.textContent = ""; list.forEach(function (b, i) { var li = document.createElement("li"), a = document.createElement("a"), r = b.dataset.r.split("|"), im = b.querySelector("img"), t = document.createElement("b"), s = document.createElement("span"); li.style.cssText = b.parentNode.style.cssText; a.className = "cv" + (i ? "" : " is-first"); a.href = b.href; a.dataset.k = b.dataset.k; a.dataset.r = b.dataset.r;
        if (im) { im = im.cloneNode(); im.loading = "eager"; a.appendChild(im); } else a.appendChild(b.querySelector("i").cloneNode(true)); t.textContent = name(b); if (name(b).length > 11) t.className = "long"; s.textContent = r[0] + " player-seasons"; a.appendChild(t); a.appendChild(s); if (had.indexOf(b.dataset.k) < 0) { a.classList.add("is-new"); a.style.setProperty("--n", n++); } li.appendChild(a); found.appendChild(li); });
      if (n) snd("scrape");
    }
    shownKeys = keys; held = ""; tell(); said.textContent = v ? (list.length ? list.length + " found. " + (list.length <= 5 ? list.map(name).join(", ") : "") : "None found") : "";
  }
  q.addEventListener("input", filter);

  /* ---------- keys: type anywhere, arrows walk the shelf, Enter opens ---------- */
  function shown() { return [].slice.call(document.querySelectorAll(found.hidden ? ".bay li:not([hidden]) .bk" : ".cv")); }
  function step(from, dx, dy) {
    var r = from.getBoundingClientRect(), x = (r.left + r.right) / 2, y = r.bottom, best = null, bd = 1e9; shown().forEach(function (b) { if (b === from) return; var s = b.getBoundingClientRect(), X = (s.left + s.right) / 2 - x, Y = s.bottom - y; if (dx && (Math.abs(Y) > 40 || X * dx <= 0)) return; if (dy && Y * dy < 60) return; var d = dx ? Math.abs(X) : Math.abs(Y) * 3 + Math.abs(X); if (d < bd) { bd = d; best = b; } }); return best;
  }
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; var at = document.activeElement, on = at && at.matches && at.matches(".bk, .cv"), k = e.key;
    if (at === q) { if (k === "Enter" && q.value.trim() && list.length) { e.preventDefault(); shown()[0].click(); } else if (k === "ArrowDown") { var f = shown()[0]; if (f) { e.preventDefault(); f.focus(); } } else if (k === "Escape" && q.value) { e.preventDefault(); q.value = ""; filter(); } return; }
    if (on) { var d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[k]; if (d) { e.preventDefault(); var t = step(at, d[0], d[1]); if (t) { t.focus(); snd("click"); } else if (k === "ArrowUp") q.focus(); return; } if (k === "Escape") { q.value = ""; filter(); q.focus(); return; } }
    if (k.length === 1 && /[\w&]/.test(k) && (on || at === document.body) && !document.querySelector("dialog[open], .menu.is-open, .menu.open")) q.focus();
  });

  /* ---------- pull it out and walk to the desk with it ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".bk, .cv"); if (!a || !MOVE || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault(); if (document.body.classList.contains("is-going")) return; a.classList.add("is-out"); document.body.classList.add("is-going"); snd("scrape"); setTimeout(function () { location.href = a.href; }, 380);
  });
  window.addEventListener("pageshow", function () { document.body.classList.remove("is-going"); [].forEach.call(document.querySelectorAll(".is-out"), function (a) { a.classList.remove("is-out"); }); if (q.value) filter(); });

  // your lamp
  if (MOVE && matchMedia("(hover: hover)").matches) { var l = document.createElement("div"), raf = 0, mx = 0, my = 0; l.className = "br-lamp"; l.setAttribute("aria-hidden", "true"); var m = document.querySelector("main"); m.appendChild(l); l.style.transform = "translate(" + innerWidth * 0.3 + "px,420px)"; m.addEventListener("pointermove", function (e) { mx = e.pageX; my = e.pageY - m.offsetTop; if (!raf) raf = requestAnimationFrame(function () { raf = 0; l.style.transform = "translate(" + mx + "px," + my + "px)"; }); }, { passive: true }); }
})();
