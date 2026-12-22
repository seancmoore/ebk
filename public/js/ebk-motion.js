/* ============================================================
   EBK · shared motion (revamp foundation). CSS half: the "MOTION" section at
   the end of /css/base.css. Injected on every page by /js/ebk-loader.js, so a
   page needs NO script tag: add the attributes below to the HTML and it works.

   THE SWITCH
     ebk-loader.js (first thing in <head>) puts  motion-on  or  motion-off  on
     <html> and sets window.EBKMotion.on. It is "off" when the OS asks for
     reduced motion, unless the visitor opened any page with ?motion=on
     (remembered in localStorage "ebk_motion"). ?motion=off forces it off,
     ?motion=auto forgets the choice and follows the OS again.
     Key ALL new CSS off  html.motion-on  and all new JS off  EBKMotion.on ;
     do not read prefers-reduced-motion yourself.
     With motion off everything below is a no-op and content is just visible.

   REVEALS (fire once, when the element's top crosses 85% of the viewport)
     <p data-reveal>…</p>                 opacity 0 + blur 8px  ->  clear, 1s
     <h2 data-reveal="lines">Plain text</h2>
                                          split into lines, 80ms apart. Text and
                                          <br> only; with other child elements it
                                          falls back to a plain reveal.
     <div data-reveal="cards">            every direct child rises 30px and blurs
       <a>…</a><a>…</a>                   in, 120ms apart. Children may be added by
     </div>                               script any time before it scrolls in.
     style="--i:2"                        delay step on a data-reveal element
                                          (80ms each) to stagger siblings by hand.
     Budget: blur is capped at 8px. Do not put data-reveal on a whole section or
     on more than about six things in one viewport; reveal the headline, the lead
     and the action.

   FOCUS LIST (scroll-scrubbed, reverses when you scroll back)
     <ul data-focus-list><li>NFL</li><li>NBA</li>…</ul>
     Each direct child goes from 20% opacity + blur to sharp, one after another,
     while the list travels from 90% to 55% of the viewport height.

   ARROW LINK
     <a class="arrow-link" href="/nfl">Play NFL</a>
     The arrow span is appended for you; on hover it leaves right and re-enters
     from the left. (Write <span class="al-arrow" aria-hidden="true"></span>
     yourself if the link is created after DOMContentLoaded.)

   DUST
     <canvas data-dust aria-hidden="true"></canvas>   inside a position:relative box.
     Optional: data-dust-density="1" (multiplier), data-dust-rgb="234,241,255".
     Fills its box, DPR capped at 1.5, pauses off screen and when the tab is hidden.

   PARALLAX (one rAF loop for the page, only runs while something changes)
     <section data-parallax-root>
       <div data-parallax="0.36" data-parallax-scale="1.03">scene</div>
       <div data-parallax="0.67" data-parallax-zoom="0.1" data-parallax-fade
            data-parallax-mouse="-16,-8">word</div>
     </section>
       data-parallax="k"         translateY(k * px scrolled past the root's top)
       data-parallax-scale="s"   constant scale (hides the edges while it moves)
       data-parallax-zoom="z"    scale grows by z over the root's height
       data-parallax-fade        opacity 1 -> 0 over the root's height
       data-parallax-mouse="x,y" px offset at the pointer extremes, eased; fine
                                 pointers only

   FRAME LOOP (one requestAnimationFrame for the whole page)
     var h = EBKMotion.loop(fn, el)   fn(dt, t) every frame (seconds) while el is on
                                      screen and the tab is visible; h.stop() ends it.
                                      Returns null with motion off: draw a still instead.
     Never start your own requestAnimationFrame loop on a page.

   FROM SCRIPT (content you add later)
     EBKMotion.refresh(scope?)   pick up new data-reveal / data-focus-list /
                                 data-dust / data-parallax-root / .arrow-link
     EBKMotion.on                boolean, read it before starting your own animation
   No smooth-scroll hijack here on purpose: wheel scrolling stays native.
   ============================================================ */
(function () {
  "use strict";
  var M = window.EBKMotion = window.EBKMotion || {};
  if (M.ready) return;
  var root = document.documentElement;
  if (typeof M.on !== "boolean") {            // page without ebk-loader.js
    var os = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    M.on = root.classList.contains("motion-on") || (!root.classList.contains("motion-off") && !os);
    root.classList.add(M.on ? "motion-on" : "motion-off");
  }
  var ON = M.on && "IntersectionObserver" in window && "requestAnimationFrame" in window;
  var EASE_MS = 1000, STEP = 80, CARD_STEP = 120;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  // matches inside scope, and scope itself when it matches
  function all(scope, sel) {
    var sc = scope || document, out = Array.prototype.slice.call(sc.querySelectorAll(sel));
    if (sc.nodeType === 1 && sc.matches(sel)) out.unshift(sc);
    return out;
  }

  /* ---------- one frame loop for scroll-linked work ---------- */
  var subs = [], raf = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    var more = false;
    for (var i = 0; i < subs.length; i++) if (subs[i](t)) more = true;
    if (more) kick();
  }
  if (ON) {
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick, { passive: true });
  }

  /* ---------- the shared frame loop ---------- */
  var loops = [], lraf = 0, lastT = 0;
  function pump(t) {
    lraf = 0;
    var dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0.016; lastT = t;
    var live = false;
    for (var i = 0; i < loops.length; i++) if (loops[i].on) { live = true; loops[i].fn(dt, t / 1000); }
    if (live && !document.hidden) lraf = requestAnimationFrame(pump);
  }
  function wake() { if (!lraf && !document.hidden) { lastT = 0; lraf = requestAnimationFrame(pump); } }
  function loop(fn, el) {
    if (!ON) return null;
    var h = { fn: fn, on: !el, stop: function () { var i = loops.indexOf(h); if (i > -1) loops.splice(i, 1); if (io) io.disconnect(); } }, io = null;
    loops.push(h);
    if (el) { io = new IntersectionObserver(function (es) { h.on = es[es.length - 1].isIntersecting; if (h.on) wake(); }); io.observe(el); } else wake();
    return h;
  }
  document.addEventListener("visibilitychange", wake);

  /* ---------- reveals ---------- */
  var pending = [];                              // observed, not yet shown
  function drop(el) { var i = pending.indexOf(el); if (i > -1) pending.splice(i, 1); }
  function finish(el) {
    drop(el);
    el.classList.add("is-in", "rv-done");
    if (el.__rvHTML != null) { el.innerHTML = el.__rvHTML; el.__rvHTML = null; el.classList.remove("rv-split"); }
  }
  // wrap each rendered line of a text-only element in a block span carrying --i
  function splitLines(el, base) {
    var parts = [], ok = true;
    each(el.childNodes, function (n) {
      if (n.nodeType === 3) n.nodeValue.split(/\s+/).forEach(function (w) { if (w) parts.push(w); });
      else if (n.nodeType === 1 && n.tagName === "BR") parts.push(null);
      else if (n.nodeType === 1) ok = false;
    });
    if (!ok || !parts.length) return 0;
    var html = el.innerHTML, probe = document.createDocumentFragment(), spans = [];
    parts.forEach(function (w) {
      if (w === null) { probe.appendChild(document.createElement("br")); return; }
      var s = document.createElement("span"); s.textContent = w; spans.push(s);
      probe.appendChild(s); probe.appendChild(document.createTextNode(" "));
    });
    el.textContent = ""; el.appendChild(probe);
    var lines = [], top = null;
    spans.forEach(function (s) {
      var t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.textContent = "";
    lines.forEach(function (ws, i) {
      var l = document.createElement("span");
      l.className = "rv-line"; l.style.setProperty("--i", base + i); l.textContent = ws.join(" ");
      el.appendChild(l);
    });
    el.__rvHTML = html;
    el.classList.add("rv-split");
    return lines.length;
  }
  function show(el) {
    drop(el);
    var mode = el.getAttribute("data-reveal"), n = 1, step = STEP;
    // the element's own --i (style="--i:1") delays it; split lines start from it
    var own = parseFloat(getComputedStyle(el).getPropertyValue("--i")) || 0;
    if (mode === "lines") n = splitLines(el, own) || 1;
    else if (mode === "cards") {
      step = CARD_STEP; n = el.children.length || 1;
      each(el.children, function (c, i) { c.style.setProperty("--i", i); });
    }
    void el.offsetWidth;                         // commit the hidden state first
    el.classList.add("is-in");
    setTimeout(function () { finish(el); }, EASE_MS + 250 + (n - 1) * step + own * STEP);
  }
  var revealIO = ON ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) { revealIO.unobserve(e.target); show(e.target); }
      else if (e.boundingClientRect.bottom < 0) { revealIO.unobserve(e.target); finish(e.target); }  // already scrolled past
    });
  }, { rootMargin: "0px 0px -15% 0px" }) : null;
  function reveals(scope) {
    each(all(scope, "[data-reveal]:not(.rv-seen)"), function (el) {
      el.classList.add("rv-seen");
      // html.rv-all: the loader gave up waiting for this script and showed everything
      if (revealIO && !root.classList.contains("rv-all")) { pending.push(el); revealIO.observe(el); } else finish(el);
    });
  }
  // The observer's bottom margin (-15%) means the last things on a page can sit
  // in view and never cross the line: on a very tall window, or on a page that
  // fits the window. At the end of the page, show whatever is still waiting.
  function atBottom() {
    if (!pending.length) return;
    var doc = document.documentElement;
    if (window.innerHeight + window.pageYOffset < Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0) - 2) return;
    pending.slice().forEach(function (el) { revealIO.unobserve(el); show(el); });
  }
  if (ON) {
    subs.push(function () { atBottom(); return false; });       // runs on every scroll / resize frame
    var settle = function () { setTimeout(atBottom, 400); };     // once the page has its real height
    if (document.readyState === "complete") settle(); else window.addEventListener("load", settle);
  }

  /* ---------- focus list ---------- */
  function focusList(list) {
    if (list.__fl || !ON || !list.children.length) return;   // an empty list can be filled and refreshed later
    list.__fl = true;
    var items = list.children, n = items.length, p = -1, target = 0, inView = false, last = [];
    function measure() {
      var r = list.getBoundingClientRect(), vh = window.innerHeight;
      target = clamp((0.9 * vh - r.top) / (r.height + 0.35 * vh), 0, 1);
    }
    function paint() {
      var span = 1 + 0.3 * (n - 1);
      for (var i = 0; i < n; i++) {
        var f = clamp(p * span - 0.3 * i, 0, 1), q = Math.round(f * 16) / 16;   // 16 steps: fewer style writes
        if (last[i] === q) continue;
        last[i] = q;
        items[i].style.opacity = q >= 1 ? "" : (0.2 + 0.8 * q).toFixed(3);
        items[i].style.filter = q >= 1 ? "" : "blur(" + (8 * (1 - q)).toFixed(1) + "px)";
      }
    }
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) kick(); },
      { rootMargin: "20% 0px 20% 0px" }).observe(list);
    subs.push(function () {
      if (!inView && p >= 0) return false;
      measure();
      if (p < 0) p = target;                       // first paint: no easing
      var d = target - p;
      p = Math.abs(d) < 0.002 ? target : p + d * 0.2;
      paint();
      return p !== target;
    });
    list.classList.add("fl-on");
    kick();
  }

  /* ---------- parallax ---------- */
  var finePointer = !!(window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches);
  function parallax(el) {
    if (el.__px || !ON) return;
    el.__px = true;
    var layers = [];
    each(el.querySelectorAll("[data-parallax],[data-parallax-mouse],[data-parallax-fade],[data-parallax-zoom]"), function (l) {
      var m = (l.getAttribute("data-parallax-mouse") || "").split(",");
      layers.push({
        el: l, k: parseFloat(l.getAttribute("data-parallax")) || 0,
        s: parseFloat(l.getAttribute("data-parallax-scale")) || 1,
        z: parseFloat(l.getAttribute("data-parallax-zoom")) || 0,
        fade: l.hasAttribute("data-parallax-fade"),
        mx: parseFloat(m[0]) || 0, my: parseFloat(m[1]) || 0,
      });
    });
    if (!layers.length) return;
    var top = 0, H = 1, inView = true, lastS = -1, tx = 0, ty = 0, cx = 0, cy = 0, dirty = true;
    var wantsMouse = finePointer && layers.some(function (l) { return l.mx || l.my; });
    // geometry is cached; a scroll frame never reads layout
    function measure() {
      var r = el.getBoundingClientRect();
      top = r.top + window.pageYOffset; H = Math.max(1, r.height); dirty = true; kick();
    }
    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("load", measure);
    if (window.ResizeObserver) new ResizeObserver(measure).observe(el);
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) { dirty = true; kick(); } }).observe(el);
    if (wantsMouse) window.addEventListener("pointermove", function (e) {
      if (!inView) return;
      tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; kick();
    }, { passive: true });
    subs.push(function () {
      if (!inView) return false;
      var s = clamp(window.pageYOffset - top, 0, H);
      var moving = false;
      if (wantsMouse) {
        var dx = tx - cx, dy = ty - cy;
        if (Math.abs(dx) > 0.0008 || Math.abs(dy) > 0.0008) { cx += dx * 0.06; cy += dy * 0.06; moving = true; }
      }
      if (s === lastS && !moving && !dirty) return false;
      lastS = s; dirty = false;
      var p = s / H;
      for (var i = 0; i < layers.length; i++) {
        var l = layers[i], sc = l.s + l.z * p;
        l.el.style.transform = "translate3d(" + (l.mx * cx).toFixed(2) + "px," + (l.k * s + l.my * cy).toFixed(2) + "px,0)" +
          (sc !== 1 ? " scale(" + sc.toFixed(4) + ")" : "");
        if (l.fade) l.el.style.opacity = (1 - p).toFixed(3);
      }
      return moving;
    });
    kick();
  }

  /* ---------- dust ---------- */
  function dust(cv) {
    if (cv.__dust || !ON || !cv.getContext) return;
    cv.__dust = true;
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var dens = parseFloat(cv.getAttribute("data-dust-density")) || 1;
    var rgb = cv.getAttribute("data-dust-rgb") || "234,241,255";
    // one soft dot, drawn scaled: cheaper and softer than 100 arcs a frame
    var dot = document.createElement("canvas"); dot.width = dot.height = 32;
    var g = dot.getContext("2d"), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(" + rgb + ",1)"); grad.addColorStop(0.35, "rgba(" + rgb + ",.55)"); grad.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    var W = 0, Hh = 0, ps = [];
    function mk(anywhere) {
      var r = 0.7 + Math.pow(Math.random(), 2.2) * 2.6;
      return { x: Math.random() * W, y: anywhere ? Math.random() * Hh : Hh + 10, r: r,
        vy: -(0.06 + r * 0.05), vx: (Math.random() - 0.5) * 0.12, d: Math.random() * 6.28,
        a: 0.25 + Math.random() * 0.55, tw: 0.4 + Math.random() * 0.9 };
    }
    function size() {
      var r = cv.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w === W && h === Hh) return;             // setting width/height clears and reallocates the canvas
      W = w; Hh = h;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
      var want = Math.min(120, Math.round(W / (W < 700 ? 22 : 14) * dens));
      while (ps.length < want) ps.push(mk(true));
      ps.length = want;
    }
    var acc = 0;
    function tick(sec) {
      // dust drifts well under a pixel a frame: about 30 draws a second is plenty
      acc += sec; if (acc < 0.03) return;
      var dt = Math.min(4, acc * 60); acc = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hh);
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        p.d += 0.01 * dt;
        p.x += (p.vx + Math.sin(p.d) * 0.22) * dt; p.y += p.vy * dt;
        if (p.y < -12 || p.x < -12 || p.x > W + 12) { ps[i] = p = mk(false); }
        // brighter high in the frame, where the lights are; a slow twinkle on top
        var lit = 0.35 + 0.65 * (1 - p.y / Hh);
        ctx.globalAlpha = p.a * lit * (0.75 + 0.25 * Math.sin(p.d * 3 * p.tw));
        var d = p.r * 4;
        ctx.drawImage(dot, p.x - d / 2, p.y - d / 2, d, d);
      }
    }
    size();
    var rz = 0;
    window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(size, 150); }, { passive: true });
    loop(tick, cv);
    cv.classList.add("dust-on");
  }

  /* ---------- arrow links ---------- */
  function arrows(scope) {
    each(all(scope, ".arrow-link"), function (a) {
      if (a.querySelector(".al-arrow")) return;
      var s = document.createElement("span");
      s.className = "al-arrow"; s.setAttribute("aria-hidden", "true");
      a.appendChild(s);
    });
  }

  function refresh(scope) {
    arrows(scope);
    reveals(scope);
    each(all(scope, "[data-focus-list]"), focusList);
    each(all(scope, "[data-parallax-root]"), parallax);
    each(all(scope, "canvas[data-dust]"), dust);
    if (ON) kick();
  }
  M.refresh = refresh;
  M.kick = kick;
  M.loop = loop;
  M.ready = true;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { refresh(); });
  else refresh();
})();
