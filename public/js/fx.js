/* ============================================================
   EBK · EFFECTS. Right, wrong, streak, new best, game over: the same five
   events look and sound the same on every surface. Any page can call these.
   CSS: /css/fx.css (injected here). Sounds: /js/ebk-sound.js.

     EBKFX.right(el, { text, points })  chalk bursts off el, a chalk tick is
                                        drawn on it, the crowd light swells
     EBKFX.wrong(el, { text })          two strips of red floor tape slap an X
                                        over el, the house lights dip, whistle
     EBKFX.streak(n)                    the floor heats up: 0 cold, 1-2 warm
                                        seams, 3-4 "heat check", 5+ on fire.
                                        Sets html[data-heat] and --heat (0..1).
     EBKFX.newBest(n, { label })        a tape banner is pulled across the screen
     EBKFX.gameOver({ title, line })    the light banks go out one by one and the
                                        title is left under the last lamp;
                                        returns { close }
     EBKFX.clear(el)                    take the tick / tape off again
     EBKFX.chalk(x, y, n, rgb)          a loose burst at a viewport point

   el may be null (no mark is drawn then, only light and sound).
   options.silent = true leaves the sound to the caller.
   Rules: nothing here waits for an animation, blocks a tap or moves layout.
   Every call starts in the same frame. With motion off (EBKMotion.on false) the
   marks and words appear at once, nothing moves, and the words still say it.
   Right and wrong never differ by colour alone: tick + word, X + word.
   ============================================================ */
(function () {
  "use strict";
  if (window.EBKFX) return;
  function on() { return !!(window.EBKMotion && EBKMotion.on); }
  var link = document.createElement("link"); link.rel = "stylesheet"; link.href = "/css/fx.css?v=062074b3";
  document.head.appendChild(link);

  var root = document.documentElement, layer, cv, ctx, dip, lift, heat, live, parts = [], run = null, W = 0, H = 0, D = 1, level = 0, soft = null;
  function div(cls, host) { var d = document.createElement("div"); d.className = cls; d.setAttribute("aria-hidden", "true"); (host || layer).appendChild(d); return d; }
  function mount() {
    if (layer) return;
    layer = document.createElement("div"); layer.className = "fx-layer";
    document.body.appendChild(layer);
    heat = div("fx-heat"); dip = div("fx-dip"); lift = div("fx-lift");
    cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); layer.appendChild(cv); ctx = cv.getContext("2d");
    live = document.createElement("div"); live.className = "fx-live"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); layer.appendChild(live);
    size(); window.addEventListener("resize", size, { passive: true });
    soft = document.createElement("canvas"); soft.width = soft.height = 48;
    var g = soft.getContext("2d"), r = g.createRadialGradient(24, 24, 2, 24, 24, 24);
    r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(0.45, "rgba(255,255,255,.32)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 48, 48);
  }
  function size() { D = Math.min(1.5, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = W * D; cv.height = H * D; }
  function say(t) { mount(); live.textContent = ""; live.textContent = t; }
  function snd(name, o) { if (!(o && o.silent) && window.EBKS) EBKS.play(name); }
  // spring-ish Web Animation; a no-op with motion off
  function anim(el, frames, ms, ease) { return on() && el && el.animate ? el.animate(frames, { duration: ms, easing: ease || "cubic-bezier(.2,1.5,.4,1)", fill: "none" }) : null; }
  function flash(el, peak, up, down) { if (on() && el.animate) el.animate([{ opacity: 0 }, { opacity: peak, offset: up / (up + down), easing: "cubic-bezier(.3,0,.6,1)" }, { opacity: 0 }], { duration: up + down, easing: "cubic-bezier(.1,.8,.3,1)" }); }

  /* ---------- particles (chalk, embers, tape scraps) on the shared loop ---------- */
  function start() { if (!run && window.EBKMotion && EBKMotion.loop) run = EBKMotion.loop(tick); }
  function tick(dt) {
    if (level >= 3 && Math.random() < dt * (level >= 5 ? 26 : 11)) ember();
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.t += dt;
      if (p.t >= p.l) { parts.splice(i, 1); continue; }
      var k = Math.exp(-p.d * dt), f = p.t / p.l; p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = p.a * Math.min(1, f * 14) * (1 - f);
      if (p.k === "bit") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * p.w); ctx.scale(1, Math.cos(p.t * p.w * 1.7)); ctx.fillStyle = p.c; ctx.fillRect(-p.s, -p.s * 0.4, p.s * 2, p.s * 0.8); ctx.restore(); }
      else if (p.k === "ember") { ctx.fillStyle = f < 0.4 ? "#ffd27a" : "#ff7a2a"; var s = p.s * (1 - f * 0.6); ctx.fillRect(p.x + Math.sin(p.t * 5 + p.r) * 6, p.y, s, s); }
      else { var z = p.s * (1 + f * 2.4); ctx.drawImage(soft, p.x - z, p.y - z, z * 2, z * 2); }
    }
    ctx.globalAlpha = 1;
    if (!parts.length && level < 3) { run.stop(); run = null; }
  }
  function add(p) { if (parts.length > 260) parts.shift(); p.t = 0; parts.push(p); }
  function chalk(x, y, n, pow) {
    if (!on()) return; mount();
    for (var i = 0; i < (n || 40); i++) {
      var a = Math.random() * 6.283, v = (80 + Math.random() * 420) * (pow || 1);
      add({ k: "chalk", x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 120, g: 260, d: 3.4, s: 5 + Math.random() * 15, a: 0.55, l: 0.5 + Math.random() * 0.9 });
    }
    start();
  }
  function ember() { add({ k: "ember", x: Math.random() * W, y: H + 6, vx: (Math.random() - 0.5) * 40, vy: -120 - Math.random() * 240, g: -30, d: 0.3, s: 2 + Math.random() * 3.5, a: 0.95, l: 1.2 + Math.random() * 1.8, r: Math.random() * 6 }); }
  function bits(x, y, n) {
    var c = ["#f3ead6", "#3ddc97", "#e9b872", "#0b1a14"];
    for (var i = 0; i < n; i++) { var a = -Math.random() * 3.14, v = 300 + Math.random() * 620; add({ k: "bit", x: x + (Math.random() - 0.5) * W * 0.5, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 900, d: 0.9, s: 4 + Math.random() * 7, a: 1, l: 1.3 + Math.random() * 1.2, r: Math.random() * 6, w: 4 + Math.random() * 9, c: c[i % 4] }); }
    start();
  }

  /* ---------- marks laid over an element ---------- */
  function mark(el, cls, html) {
    clear(el);
    var m = document.createElement("span"); m.className = "fx-mark " + cls; m.setAttribute("aria-hidden", "true"); m.innerHTML = html;
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    el.appendChild(m); el.__fx = m;
    return m;
  }
  function clear(el) { if (el && el.__fx) { el.__fx.remove(); el.__fx = null; } if (el) el.classList.remove("fx-is-right", "fx-is-wrong"); }
  function centre(el) { var r = el ? el.getBoundingClientRect() : { left: W / 2, top: H / 2, width: 0, height: 0 }; return [r.left + r.width / 2, r.top + r.height / 2]; }

  function right(el, o) {
    o = o || {}; mount(); snd("swish", o); say((o.text || "Right") + (o.points ? ", " + o.points : ""));
    flash(lift, 1, 110, 900);
    if (el) {
      mark(el, "fx-tick", '<svg viewBox="0 0 100 70"><path d="M8 38 L36 62 L93 7"/></svg>' + (o.word === false ? "" : "<b>" + (o.text || "Good") + "</b>"));
      el.classList.add("fx-is-right");
      anim(el, [{ transform: "scale(.955)" }, { transform: "scale(1.035)", offset: 0.4 }, { transform: "scale(1)" }], 420);
      var c = centre(el); chalk(c[0], c[1], 44);
    }
  }
  function wrong(el, o) {
    o = o || {}; mount(); snd("whistle", o); say(o.text || "Wrong");
    flash(dip, 1, 70, 1100);
    if (el) {
      mark(el, "fx-tape", "<i></i><i></i>" + (o.word === false ? "" : "<b>" + (o.text || "No good") + "</b>"));
      el.classList.add("fx-is-wrong");
      anim(el, [{ transform: "none" }, { transform: "translateX(-9px) rotate(-1.1deg)" }, { transform: "translateX(7px) rotate(.8deg)" }, { transform: "translateX(-4px) rotate(-.4deg)" }, { transform: "none" }], 340, "linear");
    }
  }
  function streak(n, o) {
    mount(); n = Math.max(0, n | 0);
    var was = level; level = n;
    var step = n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
    root.dataset.heat = step; root.style.setProperty("--heat", (Math.min(n, 5) / 5).toFixed(2));
    if (o && o.scene) { root.classList.add("fx-scene"); return step; }                 // the page draws its own floor (home)
    if (n > was && (n === 3 || n === 5)) { snd("heat", o); say(n === 3 ? "Heat check, streak 3" : "On fire, streak 5"); flash(lift, 0.7, 90, 600); }
    if (on() && n >= 3) start();
    return step;
  }
  function newBest(n, o) {
    o = o || {}; mount(); snd("best", o);
    var label = o.label || "New best"; say(label + ", " + n);
    var b = div("fx-best"); b.innerHTML = "<span><em>" + label + "</em><strong>" + n + "</strong><em>" + label + "</em></span>";
    anim(b, [{ transform: "translate(-104%,-50%) rotate(-3deg)" }, { transform: "translate(1.5%,-50%) rotate(-3deg)", offset: 0.75 }, { transform: "translate(0,-50%) rotate(-3deg)" }], 420, "cubic-bezier(.2,.9,.3,1)");
    if (on()) bits(W / 2, H * 0.44, 90);
    setTimeout(function () {
      var a = anim(b, [{ transform: "translate(0,-50%) rotate(-3deg)" }, { transform: "translate(106%,-50%) rotate(-3deg)" }], 300, "cubic-bezier(.7,0,.9,.4)");
      if (a) a.onfinish = function () { b.remove(); }; else b.remove();
    }, o.hold || 1500);
    return b;
  }
  function gameOver(o) {
    o = o || {}; mount(); snd("horn", o); streak(0, { silent: true });
    var g = document.createElement("div"); g.className = "fx-over"; g.innerHTML = '<i></i><i></i><i></i><i></i><div class="fx-over-in"><strong></strong><p></p></div>';
    g.querySelector("strong").textContent = o.title || "Ball game"; g.querySelector("p").textContent = o.line || "";
    layer.appendChild(g); say((o.title || "Ball game") + ". " + (o.line || ""));
    if (o.host) g.querySelector(".fx-over-in").appendChild(o.host);
    return { el: g, close: function () { g.remove(); } };
  }

  window.EBKFX = { right: right, wrong: wrong, streak: streak, newBest: newBest, gameOver: gameOver, clear: clear, chalk: chalk };
})();
