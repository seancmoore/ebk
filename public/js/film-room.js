/* EBK · the film room (/deep-bag and the study pages; css/film.css). The page is complete without this file.
   1. the projector: the room is dark for a beat, the lamp catches, the slide comes into focus and its chart draws
   2. dust in the beam   3. every throw of light on the wall comes on as you reach it
   4. picture to picture: a throw you click grows into the study's screen (cross-document view transitions) */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement, body = doc.body;
  var motion = function () { return !!(window.EBKMotion && EBKMotion.on); };
  var $$ = function (s, el) { return [].slice.call((el || doc).querySelectorAll(s)); };
  var room = doc.querySelector(".room"), FR = window.EBKFilm = {};

  /* ---- throws ---- */
  var io = null;
  function on(el) { el.classList.add("lit"); }
  function align() { // the block seams inside a throw run on from the wall it lands on
    $$(".rest").forEach(function (w) {
      var wr = w.getBoundingClientRect(), px = (parseFloat(getComputedStyle(w, "::before").paddingLeft) || 0);
      $$(".seams", w).forEach(function (s) {
        var r = s.getBoundingClientRect();
        s.style.backgroundPosition = (wr.left - r.left + px) + "px " + (wr.top - r.top) + "px";
      });
    });
  }
  FR.watch = function () {
    align();
    var all = $$(".thr:not(.lit)");
    if (!motion() || !("IntersectionObserver" in window)) { all.forEach(on); return; }
    root.classList.add("film-wait");
    if (!io) io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); setTimeout(on, 170 * k++, e.target); } });
    }, { threshold: .3 });
    all.forEach(function (t) { io.observe(t); });
  };
  doc.addEventListener("focusin", function (e) { var t = e.target.closest && e.target.closest(".thr"); if (t) on(t); }); // a throw you tab to is never dark

  /* ---- the projector ---- */
  FR.show = function () { // the next slide: the lamp catches again (css: .room.roll). The first one needs no script
    if (!room) return;
    FR.fit();
    room.classList.remove("roll"); void room.offsetWidth; room.classList.add("roll", "quick");
  };

  /* ---- a screen with only a message on it is as tall as the message (css/deep-bag-post.css: --k courses of wall come out) ---- */
  FR.fit = function () {
    var s = room && room.querySelector(".scr.say:not([hidden])");
    if (!s) { if (room) room.classList.remove("fit"); return; }
    room.style.setProperty("--k", 0); room.classList.add("fit");
    var full = s.offsetHeight, probe = doc.createElement("i"); // one course of blocks, in pixels
    probe.style.cssText = "position:absolute;height:var(--co)"; room.appendChild(probe); var co = probe.getBoundingClientRect().height; probe.remove();
    s.style.height = "auto"; var need = s.offsetHeight; s.style.height = "";
    room.style.setProperty("--k", Math.max(0, Math.floor((full - need) / co)));
  };
  if (doc.querySelector(".scr.say")) { window.addEventListener("resize", FR.fit); if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(FR.fit); }

  /* ---- dust in the beam ---- */
  function dust() {
    var cv = room && room.querySelector(".beam");
    if (!cv || !cv.getContext || getComputedStyle(cv).display === "none") return;
    var g = cv.getContext("2d"), W = 0, H = 0, D = 1, P = [], raf = 0, seen = true, last = 0;
    // lens and the four corners of the screen, as shares of the picture (css/film.css has the same numbers)
    var cs = getComputedStyle(room), num = function (n) { return parseFloat(cs.getPropertyValue(n)) / 100; };
    var lens = [num("--lx"), num("--ly")], s = [num("--sx"), num("--sy"), num("--sw"), num("--sh")];
    function size() { D = Math.min(1.5, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D; }
    function mote(p) { p.u = Math.random(); p.a = Math.random(); p.b = Math.random(); p.r = .5 + Math.random() * 1.3; p.t = Math.random() * 6.3; p.v = .3 + Math.random() * .7; return p; }
    for (var i = 0; i < 70; i++) P.push(mote({}));
    function draw(now) {
      raf = 0;
      if (!seen || doc.hidden || !motion()) return;
      raf = requestAnimationFrame(draw);
      if (now - last < 30) return;
      var dt = Math.min(.1, (now - last) / 1000); last = now;
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = "#ffeecb";
      P.forEach(function (p) {
        p.t += dt * p.v; p.a += Math.sin(p.t) * dt * .012; p.b += dt * .008 * p.v; if (p.b > 1) mote(p).b = 0;
        var u = .12 + p.u * .8, x = lens[0] + (s[0] + s[2] * p.a - lens[0]) * u, y = lens[1] + (s[1] + s[3] * p.b - lens[1]) * u;
        g.globalAlpha = (.18 + .5 * Math.max(0, Math.sin(p.t * 1.7))) * (1 - u * .75);
        g.beginPath(); g.arc(x * W, y * H, p.r, 0, 6.3); g.fill();
      });
    }
    function go() { if (!raf) raf = requestAnimationFrame(draw); }
    size(); window.addEventListener("resize", size);
    doc.addEventListener("visibilitychange", go);
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; if (seen) go(); }).observe(room);
    go();
  }

  /* ---- one picture into the next ---- */
  var slugOf = function (u) { try { var m = new URL(u, location.href).pathname.match(/^\/deep-bag\/([a-z0-9-]+)\/?$/); return m ? m[1] : ""; } catch (e) { return ""; } };
  function hand(slug) {
    var lead = doc.querySelector(".room .scr"), t = slug && doc.querySelector('.thr[data-slug="' + slug + '"]');
    if (!t || !t.offsetWidth) return;
    if (lead) lead.style.viewTransitionName = "none";
    t.querySelector(".light").style.viewTransitionName = "film-screen";
  }
  function hush(t) { [t.ready, t.finished, t.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () {}); }); } // the next page may not take part: no picture to picture, no error
  window.addEventListener("pageswap", function (e) {
    if (!e.viewTransition) return; hush(e.viewTransition);
    if (!motion()) { e.viewTransition.skipTransition(); return; }
    if (e.activation && e.activation.entry) hand(slugOf(e.activation.entry.url));
  });
  window.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return; hush(e.viewTransition);
    if (!motion()) { e.viewTransition.skipTransition(); return; }
    if (window.navigation && navigation.activation && navigation.activation.from) hand(slugOf(navigation.activation.from.url));
  });

  FR.watch(); dust();
  var rt = 0;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(align, 150); });
  window.addEventListener("load", align);
})();
