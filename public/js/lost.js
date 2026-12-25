/* EBK · the 404 page. The shot you took: it misses everything, finds the wall and rolls all the way back to you. Tap the ball for
   another try. The same small camera as the picture (nf cams: wide, tall); no WebGL, no library. Off with animations off: the ball
   just lies there. Paths are arcs between points on the floor, in metres, y up, the hoop at (0, 2.62, -12.9). */
(function () {
  "use strict";
  var gym = document.querySelector(".gym"), st = document.querySelector(".st-top"), ball = document.querySelector(".ball"), shade = document.querySelector(".shade"), net = document.querySelector(".net"),
    again = document.querySelector(".again"), said = document.getElementById("said"), R = 0.34, FR = 20;
  if (!gym || !ball) return;
  var tallQ = window.matchMedia("(max-aspect-ratio: 9/10)"), C = null, H = 1;
  var CAMS = {
    wide: { eye: [-3.4, 4, -0.4], pitch: Math.atan(2.7 / 11.6), f: 0.5 / Math.tan(0.42), rest: [0.9, R, -8.55], from: [1.5, 0.3, -4.6] },
    tall: { eye: [-0.12, 5.4, 0.2], pitch: Math.atan(5.15 / 12.2), f: 0.5 / Math.tan(0.48), rest: [1.35, R, -8.35], from: [1.2, 0.2, -5.4] },
  };
  function size() { var c = CAMS[tallQ.matches ? "tall" : "wide"]; H = st.offsetHeight; if (c !== C) { C = c; pos = C.rest.slice(); if (path) { netT = -1; frame(0); done(); return; } } put(pos, roll, false); }
  function eye(p) { var c = Math.cos(C.pitch), s = Math.sin(C.pitch), x = p[0] - C.eye[0], y = p[1] - C.eye[1], z = p[2] - C.eye[2], d = -y * s - z * c, u = y * c - z * s; return [C.f * x / d * H, (0.5 - C.f * u / d) * H, C.f / d * H]; }
  function put(p, turn, inside) {
    var a = eye(p), g = eye([p[0] + 0.05, 0, p[2] + 0.1]), k = Math.max(0, 1 - (p[1] - R) / 3.4), w = R * 20 * a[2] / H, i = ((Math.floor(turn) % FR) + FR) % FR;
    ball.style.transform = "translate(" + a[0].toFixed(1) + "px," + a[1].toFixed(1) + "px) scale(" + (w * 1.03).toFixed(4) + ")";
    ball.style.backgroundPosition = (i / (FR - 1) * 100).toFixed(3) + "% 0"; ball.classList.toggle("in", !!inside);
    shade.style.transform = "translate(" + g[0].toFixed(1) + "px," + g[1].toFixed(1) + "px) scale(" + (w * (1.7 - 0.45 * k)).toFixed(4) + "," + (w * 0.42).toFixed(4) + ")"; shade.style.opacity = (0.12 + 0.88 * k * k).toFixed(3);
  }
  function frame(n) { net.style.backgroundPosition = (n / 15 * 100).toFixed(3) + "% 0"; }

  // one leg: from a to b in T seconds, over the top h (an arc), or along the floor (ease: slows down to nothing)
  function leg(a, s, t) {
    var k = t / s.T, p = [a[0] + (s.to[0] - a[0]) * k, 0, a[2] + (s.to[2] - a[2]) * k];
    if (s.roll) { k = 1 - Math.pow(1 - k, 1.75); p = [a[0] + (s.to[0] - a[0]) * k + Math.sin(k * Math.PI) * (s.bend || 0), R, a[2] + (s.to[2] - a[2]) * k]; }
    else if (s.top) { var h0 = Math.sqrt(s.top - a[1]), h1 = Math.sqrt(s.top - s.to[1]), g = 2 * Math.pow((h0 + h1) / s.T, 2); p[1] = a[1] + h0 * Math.sqrt(2 * g) * t - g * t * t / 2; }
    else p[1] = a[1] + (s.to[1] - a[1]) * k * (s.fall ? 0.4 + 0.6 * k : 1);
    return p;
  }
  function miss() { return [{ to: [-1.62, R, -14.1], T: 1.42, top: 5.3, back: 1, hit: 1 }, { to: [-1.7, 0.95, -16.2], T: 0.42, top: 1.45, hit: 0.7 }, { to: [-1.5, R, -14.9], T: 0.36, top: 1.15, hit: 0.8 }, { to: [-1.15, R, -13.6], T: 0.34, top: 0.72, hit: 0.4 }, { to: [-0.85, R, -12.7], T: 0.24, top: 0.48 }, { to: C.rest, T: 3.3, roll: 1, bend: -0.35 }]; }
  function make() { return [{ to: [0, 2.72, -12.9], T: 1.12, top: 4.9, back: 1, swish: 1 }, { to: [0, 1.45, -12.9], T: 0.24, inside: 1 }, { to: [0, R, -12.85], T: 0.22, fall: 1, hit: 0.9 }, { to: [0.1, R, -12.2], T: 0.5, top: 1.1, hit: 0.5 }, { to: [0.25, R, -11.5], T: 0.32, top: 0.62, hit: 0.3 }, { to: C.rest, T: 2.7, roll: 1, bend: 0.25 }]; }

  C = CAMS[tallQ.matches ? "tall" : "wide"];
  var pos = C.rest.slice(), roll = 3, raf = 0, path = null, i = 0, t = 0, from = null, last = 0, netT = -1, on = !!(window.EBKMotion && EBKMotion.on), first = true;
  function sound(n) { if (window.EBKS && EBKS.play) EBKS.play(n); }
  function step(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; t += dt;
    while (path && t >= path[i].T) { var s = path[i]; t -= s.T; from = s.to.slice(); if (s.swish) { netT = 0; sound("swish"); } if (s.hit && !first) sound("bounce"); i++; if (i >= path.length) { done(); break; } }
    if (path) { var o = pos; pos = leg(from, path[i], t); roll += path[i].back ? -dt * 26 : (pos[2] - o[2]) / (2 * Math.PI * R) * FR; put(pos, roll, path[i].inside); }
    if (netT >= 0) { netT += dt; var n = netT < 0.334 ? netT * 30 : 10 + (netT - 0.334) * 12; frame(n >= 15 ? 0 : Math.floor(n)); if (n >= 15) netT = -1; }
    if (path || netT >= 0) raf = requestAnimationFrame(step); else raf = 0;
  }
  function shoot(p, start) { path = p; i = 0; t = 0; from = start; last = 0; ball.style.opacity = ""; again.disabled = true; if (!raf) raf = requestAnimationFrame(step); }
  function done() {
    path = null; ball.style.opacity = ""; pos = C.rest.slice(); put(pos, roll, false); again.disabled = false; again.hidden = false;
    if (!first) { said.textContent = ""; said.textContent = "Good. The page is still missing, though."; if (refocus) again.focus({ preventScroll: true }); } first = false;
  }
  var refocus = false;
  again.addEventListener("click", function () { refocus = document.activeElement === again; shoot(make(), pos.slice()); });
  window.addEventListener("resize", size); size();
  if (!on) return;
  // the shot goes up once the picture is there; if that takes too long the ball simply lies on the floor
  var im = new Image(), t0 = performance.now(); im.onload = function () { if (performance.now() - t0 < 4000 && !document.hidden) shoot(miss(), C.from); else done(); }; im.onerror = done; im.src = "/img/lost/gym-" + (tallQ.matches ? "tall" : "wide") + ".webp";
  ball.style.opacity = shade.style.opacity = "0";
})();
