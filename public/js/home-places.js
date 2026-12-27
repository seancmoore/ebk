/* ============================================================
   EBK · home: moves the places under the film (looks: /css/home-places.css).
   One scroll reader feeds every place its own progress in viewport heights;
   nothing runs while the page is still, except the piece you are touching.
   Motion off: only the rack's facts, the board and the search are live.
   ============================================================ */
(function () {
  "use strict";
  var root = document.documentElement, MOVE = window.EBKMotion ? EBKMotion.on : root.classList.contains("motion-on");
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function snd(n) { try { if (window.EBKS && EBKS.play) EBKS.play(n); } catch (e) {} }
  var narrow = window.matchMedia("(max-aspect-ratio: 1/1)");

  /* ---------- the one scroll reader ---------- */
  var places = [], vh = 1, vw = 1, queued = false, live = [];
  // early: call once when the place is still this many screens away (to get heavy things ready)
  function place(el, fn, resize, early) { if (el) places.push({ el: el, fn: fn, rs: resize, early: early || 0, top: 0, h: 0, on: null }); }
  function measure() {
    vh = window.innerHeight; vw = root.clientWidth;
    places.forEach(function (p) { var r = p.el.getBoundingClientRect(); p.top = r.top + window.pageYOffset; p.h = r.height; if (p.rs) p.rs(); });
    read();
  }
  function read() {
    queued = false; var y = window.pageYOffset;
    places.forEach(function (p) { var on = y + vh * 1.05 > p.top && y < p.top + p.h + vh * 0.05; if (on || p.on !== on || p.early && !p.done && y + p.early * vh > p.top) { p.fn(y - p.top, on); if (!on && p.on === on) p.done = true; } p.on = on; });
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(read); } }
  // short-lived loops (a falling ball, flying snow): add a step, return false from it to stop
  var looping = 0;
  function run(fn) { if (live.indexOf(fn) < 0) live.push(fn); if (!looping) { looping = performance.now(); requestAnimationFrame(tick); } }
  function tick(t) { var d = Math.min(0.04, Math.max(0.001, (t - looping) / 1000)); looping = t; live = live.filter(function (f) { return f(d) !== false; }); if (live.length) requestAnimationFrame(tick); else looping = 0; }

  /* ---------- the rack ---------- */
  (function () {
    var sec = $("#rack"), host = $("[data-rack]"), today = $(".rack-today"), R = null; if (!sec) return;
    // centre x, centre y, width of the sprite frame, tag y: percent of the picture, projected from the scene's camera
    var AT = { wide: [[18.58, 62.61, 11.14, 71.6], [29.05, 63.2, 11.14, 71.6], [39.53, 63.88, 11.14, 71.6], [50, 63.29, 11.14, 71.6], [60.47, 62.61, 11.14, 71.6], [70.95, 62.61, 11.14, 71.6], [81.42, 63.29, 11.14, 71.6]],
      tall: [[24.14, 47.59, 24.54, 53.6], [41.38, 47.99, 24.54, 53.6], [58.61, 48.45, 24.54, 53.6], [75.85, 47.99, 24.54, 53.6], [28.61, 64.63, 24.95, 71.1], [50, 64.63, 24.95, 71.1], [71.38, 65.04, 24.95, 71.1]] };
    var PRINTED = ["nba", "nhl", "mlb", "nfl", "soccer", "soccer", "nfl"], SPRITE = { nba: 0, nhl: 1, mlb: 2, nfl: 3, soccer: 4 };
    var NAME = { nba: "basketball", nhl: "hockey", mlb: "baseball", nfl: "football", soccer: "soccer" }, DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    try { R = window.EBKDaily && EBKDaily.rack(); } catch (e) {}
    var week = R && R.week && R.week.length === 7 ? R.week : null, ti = week ? week.map(function (d) { return d.off; }).indexOf(0) : -1;
    if (ti < 0) { today.hidden = true; }
    function gap(P, k) {
      var tall = narrow.matches, w = tall ? 17.3 : 10.47, ar = tall ? 560 / 1064 : 1.6, h = (tall ? 19.5 : 9.4) * ar, x = P[0] - w / 2, y = P[1] - h * 0.5;
      return '<i class="gap" style="left:' + x + "%;top:" + y + "%;width:" + w + "%;height:" + h + "%;background:url(/img/home/rack-" + (tall ? "tall" : "wide") + "-empty.webp) " + x / (100 - w) * 100 + "% " + y / (100 - h) * 100 + "% / " + 1e4 / w + "% " + 1e4 / h + '%"></i>';
    }
    function draw() {
      if (!week) return; var A = AT[narrow.matches ? "tall" : "wide"];
      host.innerHTML = week.map(function (d, i) {
        var P = A[i], h = "", odd = d.sport !== PRINTED[i], gone = d.off < 0 && !d.squares, now = d.off === 0;
        if (gone || now || odd) h += gap(P); if (odd && !gone && !now) h += '<img class="odd" src="/img/home/rack-ball-' + SPRITE[d.sport] + '.webp" alt="" style="left:' + P[0] + "%;top:" + P[1] + "%;width:" + P[2] + '%">';
        var got = d.squares > 0, say = LONG[i] + ", " + NAME[d.sport] + (got ? ": " + d.squares + " of 9" : now ? ": today" : gone ? ": not played" : ": coming up");
        return "<li" + (now ? ' class="now"' : "") + ">" + h + '<span class="tag" style="left:' + P[0] + "%;top:" + P[3] + '%"><span class="sr">' + say + '</span><span aria-hidden="true">' + DAY[i] + (got ? "<b>" + d.squares + "/9</b>" : "") + "</span></span></li>";
      }).join("");
      var T = A[ti]; today.style.left = T[0] + "%"; today.style.top = T[1] + "%"; today.style.width = T[2] + "%";
    }
    if (week) {
      var S = week[ti].sport, img = $("img", today), done = R.playedToday, n = R.days || 0;
      img.src = "/img/home/rack-ball-" + (PRINTED[ti] === S ? ti : SPRITE[S]) + ".webp"; today.href = "/" + S + "/player-grid";
      $("[data-rack-today]").textContent = done ? "Today, done" : "Today, " + NAME[S];
      today.setAttribute("aria-label", "Today's grid, " + NAME[S] + (done ? ", already played" : ""));
      $("[data-rack-p]").textContent = done ? "You got " + R.squaresToday + " of 9 on" + " today's " + NAME[S] + " grid" + (n > 1 ? ", and that's " + n + " days in a row" : "") + ". The next ball comes out at midnight Eastern."
        : "It's " + LONG[ti] + ", so it's " + NAME[S] + ": nine squares, one grid. It's the only one today that counts toward your streak" + (n > 0 ? ", and yours stands at " + n + (n === 1 ? " day." : " days.") : ".");
      var go = $("[data-rack-go]"); go.href = today.href; ($(".lb", go) || go).textContent = done ? "Look at today's grid again" : "Play the " + NAME[S] + " grid";
      // the last days of the year and the first of the next one: the year in forty questions; then, to the final, the college title waits
      var now = new Date(), nye = Date.UTC(2026, 11, 26) <= now && now < Date.UTC(2027, 0, 11), cfp = !nye && Date.UTC(2027, 0, 11) <= now && now < Date.UTC(2027, 0, 26, 12);
      if (nye && !$(".rack-year", sec)) go.insertAdjacentHTML("afterend", '<a class="link-quiet rack-year" href="/trivia/2026">The 2026 quiz</a>');
      if (cfp && !$(".rack-year", sec)) go.insertAdjacentHTML("afterend", '<a class="link-quiet rack-year" href="/cfb/national-championship">College title waits</a>');
      draw(); narrow.addEventListener("change", draw);
    }
    if (!week || !MOVE) return;

    var b = { x: 0, y: 0, vx: 0, vy: 0, r: 0, z: 1, mode: "rest" }, grab = null, moved = 0, shown = false;
    function put() { today.style.transform = "translate(-50%,-50%) translate3d(" + b.x.toFixed(1) + "px," + b.y.toFixed(1) + "px,0) scale(" + b.z.toFixed(3) + ")"; img.style.transform = b.mode === "rest" ? "" : "rotate(" + b.r.toFixed(1) + "deg)"; }
    function step(d) {
      if (b.mode === "drop") {                               // off the film's floor, down onto the rail
        b.vy += 3600 * d; b.y += b.vy * d; b.r *= Math.exp(-d * 3); if (b.y > 0) { b.y = 0; if (b.vy > 260) { snd("thunk"); b.vy *= -0.38; } else { b.mode = "rest"; b.r = 0; today.classList.remove("off"); put(); return false; } }
      } else if (b.mode === "held") { b.vx = (grab.tx - b.x) * 18; b.vy = (grab.ty - b.y) * 18; b.x += b.vx * d; b.y += b.vy * d; b.r += b.vx * d * 0.6; b.z += (1.16 - b.z) * Math.min(1, d * 14); }
      else if (b.mode === "fall") {
        b.vy += 3400 * d; b.x += b.vx * d; b.y += b.vy * d; b.r += (b.vx * 0.5 + 200) * d; b.z += d * 1.5; b.t += d;
        if (today.getBoundingClientRect().top > sec.getBoundingClientRect().bottom || b.t > 1.1) { snd("thunk"); location.href = today.href; return false; }
      } else return false;
      put();
    }
    function fall(vx, vy) { b.mode = "fall"; b.t = 0; b.vx = vx; b.vy = vy; today.classList.add("off"); snd("bounce"); run(step); }
    today.addEventListener("pointerdown", function (e) { if (e.button || b.mode === "fall") return; moved = 0; grab = { x: e.clientX - b.x, y: e.clientY - b.y, tx: b.x, ty: b.y }; if (e.pointerType === "mouse") e.preventDefault(); try { today.setPointerCapture(e.pointerId); } catch (x) {} });
    today.addEventListener("pointermove", function (e) { if (!grab) return; grab.tx = e.clientX - grab.x; grab.ty = e.clientY - grab.y; moved = Math.max(moved, Math.hypot(grab.tx, grab.ty)); if (moved > 6 && b.mode !== "held") { b.mode = "held"; today.classList.add("off"); run(step); } });
    today.addEventListener("pointerup", function () { if (!grab) return; grab = null; if (b.mode === "held") { if (Math.hypot(b.x, b.y) > 40) fall(clamp(b.vx, -900, 900), clamp(b.vy, -900, 500)); else { b.x = 0; b.mode = "drop"; b.z = 1; b.vy = 0; run(step); } } });
    today.addEventListener("pointercancel", function () { grab = null; if (b.mode === "held") { b.x = 0; b.z = 1; b.mode = "drop"; b.vy = 0; run(step); } });
    today.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (b.mode === "rest" && moved <= 6 || !e.detail) fall(40, -760); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) { b = { x: 0, y: 0, vx: 0, vy: 0, r: 0, z: 1, mode: "rest" }; today.classList.remove("off"); put(); } });
    place(sec, function (y, on) {
      if (!on || shown) return; if (y < -vh * 0.99) { return; }
      if (y > -vh * 0.62 || y > 0) { shown = true; if (y > 0) return; b.mode = "drop"; b.y = -vh * 0.75; b.vy = 300; b.r = -160; today.classList.add("off"); put(); run(step); }
    });
  })();

  /* ---------- six leagues: the scroll carries you along the field ---------- */
  // links for a season: data-days="first last", both counted
  $$("[data-days]").forEach(function (e) { var d = window.EBKDaily && EBKDaily.etDate(), r = e.dataset.days.split(" "); if (d && d >= r[0] && d <= r[1]) e.hidden = false; });
  (function () {
    var sec = $("#sports"); if (!sec || !MOVE) return;
    var strip = $(".lots-strip"), hall = $(".lots-pin"), lots = $$(".lot", strip), end = $(".lot-end"), frame = $("b", end), shut = $(".shutter"), ball = $(".lots-ball"), face = $("i", ball), nav = $$(".lots-nav a");
    var L = 1, sv = 1, travel = 1, OPEN = 32, rate = 0.6, size = 78, at = -1, who = -1, rolled = 0, lastX = 0, up = false, lightY = 0, inner = 1, stop = 0;
    var KIND = ["kick", "basketball", "baseball", "hockey", "football", "soccer"], GOALY = [0.20, 0.235, 0.40, 0.37, 0.20, 0.35], SMALL = [0.62, 0.62, 0.8, 0.8, 0.62, 0.7];
    function size0() {
      sv = strip.offsetHeight / 100; L = lots[0].offsetWidth; travel = lots.reduce(function (n, l) { return n + l.offsetWidth; }, 0); size = ball.offsetWidth;
      rate = parseFloat(getComputedStyle(sec).getPropertyValue("--rate")) || 0.6;
      // where the light at the far end stands in the door's picture (420 x 750, "cover", 62 % down)
      inner = frame.clientWidth; var hh = frame.clientHeight - (parseFloat(getComputedStyle(frame, "::before").bottom) || 0), k = Math.max(inner / 420, hh / 750); lightY = frame.offsetTop + frame.clientTop + (hh - 750 * k) * 0.62 + 0.425 * 750 * k;
      stop = travel + vw / 2 - frame.offsetWidth / 2 - size * 0.72;       // the ball waits beside the door
    }
    function yFor(x) { var o = OPEN * sv; return o + x * rate; }        // page offset inside the section for a strip position
    place(sec, function (y, on) {
      if (!on) { if (y > 0) hall.style.visibility = "hidden"; return; }
      var o = OPEN * sv, lift = ss(0.18 * o, o, y), x = clamp((y - o) / rate, 0, travel), door = clamp((y - o - travel * rate) / (40 * sv), 0, 1);
      shut.style.transform = "translate3d(0," + (-102 * lift).toFixed(2) + "%,0)"; shut.style.visibility = lift >= 1 ? "hidden" : "";
      if (lift > 0.02 !== up) { up = lift > 0.02; if (up) snd("scrape"); }
      strip.style.transform = "translate3d(" + (-x).toFixed(1) + "px,0,0)";
      // through the door: the wall comes at you round the light at the far end, until the opening is wider than the screen
      var tall = vw < vh, all = Math.max(4, vw / inner * 1.12), z = Math.pow(all, ss(0, 1, door) * 0.45 + door * 0.55), ty = ((tall ? 0.405 : 0.46) * vh - lightY) * ss(0, 0.28, door);
      end.style.transformOrigin = "50% " + lightY.toFixed(1) + "px"; end.style.transform = door > 0 ? "translate3d(0," + ty.toFixed(1) + "px,0) scale(" + z.toFixed(4) + ")" : "";
      end.style.setProperty("--in", door > 0 ? (1 - ss(0.17, 0.36, door)).toFixed(3) : 1); hall.style.background = door > 0 ? "none" : ""; hall.style.visibility = door >= 1 ? "hidden" : "";
      nav[0].parentNode.style.opacity = door > 0.1 ? 0 : 1; nav[0].parentNode.style.visibility = door > 0.3 ? "hidden" : "";
      // the ball stays with you, clears every seam, and goes for every goal
      var bx = x + vw / 2, i = clamp(Math.floor(bx / L), 0, 5), u = bx / L - i, H = strip.offsetHeight, h = 0, s = 1, gy = 0.535 * H, py = gy;
      var g = clamp(1 - Math.pow((u - goalAt()) / 0.17, 2), 0, 1), e = Math.min(u, 1 - u), j = i === 0 && u < 0.5 || i === 5 && u > 0.5 ? 0 : clamp(1 - Math.pow(e / 0.07, 2), 0, 1);
      if (g > 0) { py = lerp(gy, GOALY[i] * H, g); s = lerp(1, SMALL[i], g); h = g; } else if (j > 0) { py = gy - j * H * 0.09; h = j * 0.5; }
      if (i !== who) { who = i; face.style.backgroundImage = "url(/img/balls/spin/" + KIND[i] + ".webp)"; }
      // past the last field it drops to the floor, two bounces, and stops at the wall beside the door
      var wx = Math.min(bx, stop), off = clamp((wx - travel) / Math.max(1, stop - travel), 0, 1);
      if (off > 0) { var fl = 100 * sv - size * 0.52, f = off < 0.45 ? Math.pow(off / 0.45, 2) : off < 0.78 ? 1 - 0.20 * (1 - Math.pow((off - 0.615) / 0.165, 2)) : 1 - 0.04 * (1 - Math.pow((off - 0.89) / 0.11, 2)); py = lerp(gy, fl, f); gy = fl; h = clamp((fl - py) / (H * 0.4), 0, 1); }
      rolled += (wx - lastX) / (Math.PI * size) * 24; lastX = wx; face.style.backgroundPosition = (((Math.round(rolled) % 24) + 24) % 24) / 23 * 100 + "% 0";
      var sx = wx - bx, sy = py - size * 0.4 + size / 2; if (door > 0) { sx *= z; sy = lightY + ty + (sy - lightY) * z; }       // on the wall's side of the door, so it comes at you with the wall
      ball.style.transform = "translate3d(" + sx.toFixed(1) + "px," + (sy - size / 2).toFixed(1) + "px,0) scale(" + (s * (door > 0 ? z : 1)).toFixed(3) + ")"; ball.style.setProperty("--sh", ((gy - py) / s).toFixed(0) + "px"); ball.style.setProperty("--ss", (1 - h * 0.6).toFixed(2));
      if (i !== at) { at = i; nav.forEach(function (a, k) { if (k === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); }
    }, size0);
    function goalAt() { return narrow.matches ? 0.5 : 0.683; }
    function show(i, smooth) { var x = narrow.matches ? i * L + Math.max(0, (L - vw) * 0.02) : clamp(i * L - (vw - L) * 0.35, 0, travel); window.scrollTo({ top: places.filter(function (p) { return p.el === sec; })[0].top + yFor(x), behavior: smooth ? "smooth" : "auto" }); }
    nav.forEach(function (a, i) { a.addEventListener("click", function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(i, true); }); });
    // keyboard: a focused link is brought into view by walking there, never by scrolling the strip itself
    strip.addEventListener("focusin", function (e) { var l = e.target.closest(".lot"); if (!l || !e.target.matches(":focus-visible")) return; strip.scrollLeft = 0; $(".lots-pin").scrollLeft = 0; show(lots.indexOf(l), false); });
  })();

  /* ---------- Head-to-Head: the tunnel, drawn live ---------- */
  (function () {
    var sec = $("#h2h"), pin = sec && $(".tunnel-pin", sec), cv = sec && $("canvas", sec); if (!sec) return;
    var gl = null, U = {}, z = 0, out = 0, lamps = -1, t0 = 0, visible = false, said = 0, white = $(".tn-out", sec), P = 0;
    var FS = "#version 300 es\nprecision highp float;uniform vec2 R;uniform float z,on,out_,t,tall;out vec4 o;\n" +
      "float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n" +
      "const float W=1.95,H=2.9,Z=34.,F=27.;float lamp(float i){float k=on-i;if(k<=0.)return 0.;float a=k*1.4;return a<.10?1.3:a<.2?.25:a<.28?1.1:a<.34?.5:1.+.02*sin(t*9.+i*7.);}\n" +
      "float cp(vec2 p,vec2 a,vec2 b,float r,float s){vec2 d=b-a;float k=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*k)-mix(r,s,k);}float un(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}\n" +
      "float man(vec2 p){vec2 m=vec2(abs(p.x),p.y);float d=length((p-vec2(0,1.665))*vec2(1.14,.92))-.114;d=un(d,cp(p,vec2(0,1.42),vec2(0,1.54),.074,.064),.04);d=un(d,cp(m,vec2(.03,1.50),vec2(.17,1.405),.055,.075),.03);d=un(d,cp(p,vec2(-.19,1.375),vec2(.19,1.375),.082,.082),.05);d=un(d,cp(p,vec2(0,1.32),vec2(0,.98),.196,.158),.06);d=un(d,cp(p,vec2(-.06,.92),vec2(.06,.92),.135,.135),.05);\n" +
      " vec2 el=p.x<0.?vec2(-.285,1.10):vec2(.395,1.10),ha=p.x<0.?vec2(-.272,.84):vec2(.375,.90);d=un(d,cp(p,vec2(sign(p.x)*.232,1.365),el,.070,.054),.02);d=min(d,cp(p,el,ha,.052,.044));d=min(d,length(p-vec2(.300,.985))-.122);\n" +
      " d=un(d,cp(m,vec2(.088,.90),vec2(.109,.575),.112,.108),.02);d=un(d,cp(m,vec2(.105,.55),vec2(.115,.315),.064,.066),.01);d=un(d,cp(m,vec2(.115,.315),vec2(.115,.075),.066,.044),.02);return min(d,cp(m,vec2(.115,.075),vec2(.150,.045),.055,.050));}\n" +
      "vec3 sh(vec3 p,vec3 n,out float gl){vec3 a;gl=0.;if(abs(n.x)>.5){vec2 b=p.zy/vec2(.8,.29);float r=floor(b.y);b.x+=mod(r,2.)*.5;vec2 f=.5-abs(fract(b)-.5);f*=vec2(.8,.29);float j=1.-smoothstep(.004,.014+.004*abs(p.z-z)*.25,min(f.x,f.y));j*=smoothstep(22.,4.,abs(p.z-z));vec2 id=floor(b);float g=smoothstep(-.01,.01,p.y-1.02);a=mix(vec3(.020,.105,.070),vec3(.66,.61,.51),g)*(.86+.2*h1(id))*(.86+.2*vn(p.zy*3.));a=mix(a,vec3(.05,.55,.31),smoothstep(.035,.028,abs(p.y-1.07)));a*=1.-.4*j;gl=.030*(1.-g)+.004;\n" +
      " float sc=smoothstep(.72,.8,vn(p.zy*vec2(1.6,9.)))*smoothstep(1.1,.5,p.y);a=mix(a,vec3(.30,.28,.24),sc*.35);}\n" +
      " else if(n.y>.5){a=vec3(.030,.033,.034)*(.8+.5*vn(p.xz*2.));vec2 s=fract(p.xz*9.)-.5;a*=1.+.5*(smoothstep(.34,.28,length(s))-.4)*smoothstep(9.,2.,abs(p.z-z));gl=.35;}\n" +
      " else {a=vec3(.13,.125,.115)*(.8+.3*vn(p.xz*vec2(2.,.7)));a*=.5+.5*smoothstep(.02,.05,abs(abs(p.x)-1.2));}\n" +
      " vec3 l=vec3(0);for(int i=0;i<8;i++){float fi=float(i);float k=lamp(fi);if(k<=0.)continue;vec3 q=vec3(clamp(p.x,-.18,.18),H-.06,clamp(p.z,3.6*fi+1.6,3.6*fi+2.8));vec3 d=q-p;float r=dot(d,d);d/=sqrt(r);l+=vec3(1.,.86,.66)*k*2.9*(max(dot(n,d),0.)+.06)*clamp(d.y*1.2+.25,0.,1.)/(.35+r);}\n" +
      " vec3 e=vec3(0,1.4,Z)-p;float r=length(e);e/=r;l+=vec3(.80,.90,1.)*out_*30.*(max(dot(n,e),0.)*.9+.10)/(8.+r*r);return a*(l+.004);}\n" +
      "float sf=0.;vec3 hit(vec3 ro,vec3 rd,out vec3 p,out vec3 n,out float gl){vec3 s=sign(rd);float tx=(s.x*W-ro.x)/rd.x,ty=((rd.y>0.?H:0.)-ro.y)/rd.y,tz=(Z-ro.z)/rd.z;float k=min(tx,min(ty,tz));p=ro+rd*k;vec3 c;gl=0.;if(k==tz){n=vec3(0,0,-1);c=mix(vec3(.02,.03,.04),vec3(1.05,1.12,1.18)*2.6,out_);}\n" +
      " else{n=k==tx?vec3(-s.x,0,0):vec3(0,-s.y,0);c=sh(p,n,gl);if(n.y<-.5&&sf>0.){float ii=floor((p.z-.4)/3.6),dz=abs(p.z-.4-3.6*ii-1.8);if(ii>=0.&&ii<8.)c=mix(c,vec3(1.,.90,.74)*2.6*lamp(ii),smoothstep(.36,.05,abs(p.x))*smoothstep(1.25,.15,dz));}else if(n.y<-.5){float zz=mod(p.z-1.6,3.6),ii=floor((p.z-1.6)/3.6);if(abs(p.x)<.2&&zz<1.2&&ii>=0.&&ii<8.)c=vec3(1.,.90,.74)*3.2*lamp(ii)+.03;}}\n" +
      " float tf=(F-ro.z)/rd.z;if(tf>0.&&tf<k){vec2 q=(ro+rd*tf).xy;float d=man(q);float px=tf*.0016;float in_=smoothstep(px,-px,d);vec3 body=vec3(.010,.013,.016)+vec3(.55,.66,.75)*out_*smoothstep(-.030,.0,d)*.30;c=mix(c,body,in_);if(in_>.5)gl=0.;}return c;}\n" +
      "void main(){vec2 uv=(gl_FragCoord.xy*2.-R)/R.y;float f=mix(.62,.80,tall);vec3 ro=vec3(.05*sin(z*1.7),1.62+.028*abs(sin(z*2.2)),z),rd=normalize(vec3(uv*f+vec2(0.,mix(-.055,-.16,tall)),1.));vec3 p,n;float g;vec3 c=hit(ro,rd,p,n,g);\n" +
      " if(g>.003){vec3 nn=n;float w=1.,sp=0.;if(n.y>.5){float pd=smoothstep(.38,.74,vn(p.xz*vec2(1.3,.8)+3.)*.8+.2*vn(p.xz*vec2(5.,3.)));float a=vn(p.xz*vec2(9.,5.))-.5,b=vn(p.xz*vec2(31.,17.)+9.)-.5;float m=mix(1.,.12,pd);nn=normalize(n+vec3((a+b*.4)*.020,0,(a+b*.5)*.045)*m);sp=.030*m;w=mix(.55,1.25,pd);}vec3 r=reflect(rd,nn);vec3 p2,n2;float g2;float fr=g*w*(.25+.75*pow(1.-max(dot(-rd,n),0.),3.));sf=1.;vec3 rc=vec3(0);float N=sp>.004?3.:1.;for(float i=0.;i<N;i++){float q=N>1.?i-1.:0.;rc+=hit(p+n*.01,normalize(r+vec3(sp*.25*q,sp*q,0)),p2,n2,g2);}c+=rc/N*fr;}\n" +
      " vec2 e=rd.xy/rd.z-vec2(0.,(1.3-ro.y)/(Z-ro.z));float q=length(e*vec2(1.,.8));vec2 mm=(ro+rd*((F-ro.z)/rd.z)).xy;float bl=.35+.65*smoothstep(-.02,.10,man(mm));c+=vec3(.75,.86,1.)*out_*(.030/(q*q*3.+.05)*.30+.05*exp(-q*2.))*bl;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h1(gl_FragCoord.xy+t)-.5)*.012;o=vec4(c,1);}";
    var pr = null, kh = null, ok = false, still = false;
    // compiled ahead of time and in parallel where the browser can, so the first step into the tunnel never stalls
    function boot() {
      if (gl !== null) return gl; gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }) || false; if (!gl) { pin.classList.add("no-gl"); return gl; }
      var p = pr = gl.createProgram(); kh = gl.getExtension("KHR_parallel_shader_compile"); [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) { var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h); gl.attachShader(p, h); if (window.EBK_GLDEBUG && !gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error("tunnel " + gl.getShaderInfoLog(h)); });
      gl.linkProgram(p); pin.classList.add("tn-wait"); return gl;       // the still stands in until the program is ready: a busy machine can take seconds
    }
    function able() {
      if (ok) return true; if (!boot() || kh && !gl.getProgramParameter(pr, kh.COMPLETION_STATUS_KHR)) return false; var p = pr; ok = true; gl.useProgram(p); ["R", "z", "on", "out_", "t", "tall"].forEach(function (n) { U[n] = gl.getUniformLocation(p, n); }); gl.bindVertexArray(gl.createVertexArray()); return true;
    }
    var scale = 0.8, slow = 0;
    function fit() { var k = Math.min(1, 1400 / pin.clientWidth) * scale * (narrow.matches ? 1.25 : 1), w = Math.round(pin.clientWidth * k), h = Math.round(pin.clientHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
    function draw() { if (!able()) return; fit(); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.z, z); gl.uniform1f(U.on, lamps); gl.uniform1f(U.out_, out); gl.uniform1f(U.t, t0); gl.uniform1f(U.tall, cv.width < cv.height ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!still) { still = true; pin.classList.add("tn-live"); } }
    if (!MOVE) return;                                         // the still in the stylesheet
    root.classList.add("tn"); $$(".tn-side, .tn-say", sec).forEach(function (e) { e.classList.add("tn-late"); });
    function step(d) {                                          // lamps bang on one after another, then the tunnel only redraws as you walk
      if (!visible) return false; t0 += d; if (gl && !ok && !able()) lamps = 12;       // the still has its lamps on, so the live one takes over with them on
      var was = Math.floor(lamps * 1); if ((ok || gl === false)) lamps = Math.min(12, lamps + d * 5.2); if (Math.floor(lamps) > was && lamps < 7 && lamps > 0) snd("thunk");
      if (d > 0.026) { if (++slow > 30 && scale > 0.5) { scale -= 0.12; slow = 0; } } else slow = Math.max(0, slow - 1);
      if (lamps > 1.5 && P > 0.02 && said < 1) { said = 1; $(".tn-you", sec).classList.remove("tn-late"); $(".tn-say", sec).classList.remove("tn-late"); } if (lamps > 3.5 && P > 0.05 && said < 2) { said = 2; $(".tn-them", sec).classList.remove("tn-late"); }
      draw();
    }
    place(sec, function (y, on) {
      visible = on && y > 0 && y < sec.offsetHeight - pin.offsetHeight; if (!on) { if (y > 0) pin.style.visibility = "hidden"; if (y < 0) { lamps = -1; if (y > -6 * vh && gl === null) boot(); } return; }
      if (y <= 0) return;                              // still behind the league wall
      var D = 0.32 * vh; P = clamp((y - D) / vh, -1, 3); var q = clamp((y - D) / Math.max(1, sec.offsetHeight - pin.offsetHeight - D), 0, 1);      // D: the door is still opening
      z = 14.5 * ss(0, 1, q * 0.9 + 0.05); out = 0.35 + 0.65 * ss(0.1, 0.9, q); white.style.opacity = ss(0.74, 0.89, q).toFixed(3); pin.style.opacity = q > 0.88 ? (1 - ss(0.88, 1, q)).toFixed(3) : ""; pin.classList.toggle("tn-gone", q > 0.74);      // the white opens onto the ice
      pin.style.visibility = q >= 1 ? "hidden" : ""; run(step);
    }, null, 5);
  })();

  /* ---------- Deep Cut: scrape the snow off the question, then the ice splits ---------- */
  (function () {
    var sec = $("#deep-cut"); if (!sec || !MOVE) return;
    var pin = $(".cut-pin", sec), halves = $$(".half", sec), C = halves.map(function (h) { return $("canvas", h); }), G = C.map(function (c) { return c.getContext("2d"); }), fly = $(".cut-fly", sec), fg = fly.getContext("2d"), line = $(".cut-line", sec), txt = $("[data-dc-q]", sec);
    var Q = [0.7, 0.7, 0.5], lab = $("#stat-lab"), A0 = 0.71, B0 = 0.61,      // Q: snow is soft, so its canvases are smaller than the screen
      W = 0, H = 0, snow = new Image(), ready = false, did = 0, path = [], bits = [], last = null, dirty = true, cutS = 0;
    snow.onload = function () { (snow.decode ? snow.decode() : Promise.resolve()).then(function () { ready = true; dirty = true; (window.requestIdleCallback || setTimeout)(function () { if (dirty) lay(); }); }); };
    function lay() {                                            // a fresh sheet of snow
      W = pin.clientWidth; H = pin.clientHeight; A0 = W <= 760 ? 0.72 : 0.71; B0 = W <= 760 ? 0.67 : 0.61; [C[0], C[1], fly].forEach(function (c, i) { c.width = W * Q[i]; c.height = H * Q[i]; c.getContext("2d").setTransform(Q[i], 0, 0, Q[i], 0, 0); }); did = 0; dirty = false; txt.classList.toggle("long", txt.textContent.length > 135);
      G.forEach(function (g) { g.globalCompositeOperation = "source-over"; var p = g.createPattern(snow, "repeat"); g.fillStyle = p; g.fillRect(0, 0, W, H); });
      // the way the shovel goes: across the heading and every line of the question, then over the button
      var r0 = pin.getBoundingClientRect(), a = $(".cut-q", sec).getBoundingClientRect(), b = $(".cut-do", sec).getBoundingClientRect(), t = txt.getBoundingClientRect(), bw = brush(), x0 = Math.max(0, a.left - 40), x1 = Math.min(W, a.left + Math.max(t.width, W * 0.3) + 50), y = a.top - r0.top + bw * 0.22, y1 = t.bottom - r0.top + 10, d = 1; path = [[-bw, y - 20]];
      for (; y < y1 + bw * 0.4; y += bw * 0.72, d = -d) { path.push([d > 0 ? x0 : x1, y]); path.push([d > 0 ? x1 : x0, y + bw * 0.10]); }
      var by = b.top - r0.top + 10, bx = b.left - 30, be = b.right + bw; d = 1; for (y = by; y < b.bottom - r0.top + bw * 0.3; y += bw * 0.72, d = -d) { path.push([d > 0 ? bx : be, y]); path.push([d > 0 ? be : bx, y + bw * 0.08]); }
      var len = 0; path.forEach(function (p, i) { if (i) len += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); p[2] = len; });
      line.style.setProperty("--rot", (-Math.atan2(H * (A0 - B0), W) * 57.296).toFixed(2) + "deg");
    }
    function brush() { return Math.max(74, Math.min(128, W * 0.1)); }
    function at(k) { var l = k * path[path.length - 1][2], i = 1; while (i < path.length - 1 && path[i][2] < l) i++; var a = path[i - 1], b = path[i], f = clamp((l - a[2]) / Math.max(1, b[2] - a[2]), 0, 1); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)]; }
    function scrape(p, q, w, free) {
      var dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy); if (n < 1) return; var nx = -dy / n, ny = dx / n;
      var cut = function (x) { return H * lerp(A0, B0, clamp(x / W, 0, 1)); }, lo = Math.min(p[1] - cut(p[0]), q[1] - cut(q[0])) - w * 0.7, hi = Math.max(p[1] - cut(p[0]), q[1] - cut(q[0])) + w * 0.7;
      G.forEach(function (g, half) {
        if (half ? hi < 0 : lo > 0) return;                    // only the half of the ice this stroke is on
        g.lineCap = "round"; g.globalCompositeOperation = "destination-out"; g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = w * 1.12; seg(g, p, q); g.strokeStyle = "#000"; g.lineWidth = w * 0.94; seg(g, p, q);
        // crumbs pile up on the snow; on bare ice only where the shovel has not been yet, so no letter is ever covered
        var A = [], O = [], i, k, sd, o;
        for (i = 0; i < n / 5; i++) { k = Math.random(); sd = Math.random() < 0.5 ? -1 : 1; o = sd * w * (0.47 + Math.random() * Math.random() * 0.12); (!free && sd * ny > 0.5 ? O : A).push([p[0] + dx * k + nx * o, p[1] + dy * k + ny * o, 1.2 + Math.random() * 3.4]); }
        [A, O].forEach(function (c, j) { if (!c.length) return; g.globalCompositeOperation = j ? "source-over" : "source-atop"; g.fillStyle = "rgba(96,132,160,.32)"; dots(g, c, 1.4, 2); g.fillStyle = "#fbfdfe"; dots(g, c, 0, 0); });
      });
      if (bits.length < 260) for (var j = 0; j < Math.min(14, n / 6); j++) { var s = (Math.random() - 0.5) * w; bits.push([q[0] + nx * s, q[1] + ny * s, dx / n * (120 + Math.random() * 260) + (Math.random() - 0.5) * 120, dy / n * 160 - 60 - Math.random() * 160, 0.35 + Math.random() * 0.4, 1 + Math.random() * 3]); }
      if (bits.length) run(flies);
    }
    function dots(g, c, ox, oy) { g.beginPath(); c.forEach(function (d) { g.moveTo(d[0] + ox + d[2], d[1] + oy); g.arc(d[0] + ox, d[1] + oy, d[2], 0, 7); }); g.fill(); }      // one fill for the lot
    function seg(g, p, q) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    function flies(d) {
      fg.clearRect(0, 0, W, H); fg.fillStyle = "#fff"; bits = bits.filter(function (b) { b[4] -= d; b[3] += 620 * d; b[0] += b[2] * d; b[1] += b[3] * d; return b[4] > 0; });
      dots(fg, bits.map(function (b) { return [b[0], b[1], b[5] * Math.min(1, b[4] * 5)]; }), 0, 0); return bits.length > 0;
    }
    pin.addEventListener("pointermove", function (e) { if (!W || dirty || e.pointerType === "touch") return; var r = pin.getBoundingClientRect(), p = [e.clientX - r.left, e.clientY - r.top]; if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 300) scrape(last, p, brush() * 0.8, true); last = p; });
    pin.addEventListener("pointerleave", function () { last = null; });
    sec.addEventListener("ebk:cut", function () { dirty = true; ask(); });
    // a keyboard visitor gets the ice cleared at once
    sec.addEventListener("focusin", function () { if (!dirty && did < 1) { while (did < 1) go(Math.min(1, did + 0.01)); } });
    function go(k) {                                           // round every corner on the way, never across it
      var L = path[path.length - 1][2], p = at(did), q = at(k); path.forEach(function (v) { if (v[2] > did * L + 0.5 && v[2] < k * L - 0.5) { scrape(p, v, brush()); p = v; } }); scrape(p, q, brush()); did = k;
    }
    place(sec, function (y, on) {
      if (!snow.src && y > -5 * vh) snow.src = "/img/home/snow.webp"; if (!on) { lab.classList.remove("lab-under"); if (y > 0) sec.classList.add("cut-gone"); return; } if (!ready) return;
      var s = y / (strip100() || 1); if (dirty) { lay(); }
      pin.style.transform = y < 0 && s > -0.3 ? "translate3d(0," + y.toFixed(1) + "px,0)" : "";      // it already lies still while the white of the tunnel opens onto it
      var k = clamp((s + 0.42) / 0.80, 0, 1); if (s > -0.42) {          // half of the snow is off before you can see it
        var guard = 0; while (did < k && guard++ < 9) go(Math.min(k, did + (k - did > 0.2 ? 0.03 : 0.012))); if (did < k) setTimeout(ask, 0); }      // a jump is caught up over a few frames
      lab.classList.toggle("lab-under", s > 0.02 && s < 0.56);                // nothing of the table shows yet: do not paint it
      var c = ss(0.74, 0.92, s), part = ss(0.94, 1.42, s); if (c > 0 && cutS === 0) snd("scrape"); cutS = c; line.style.setProperty("--cut", c.toFixed(3)); line.style.opacity = part > 0 ? 0 : 1;
      if (c > 0 && c < 1 && bits.length < 200) { for (var i = 0; i < 9; i++) bits.push([W * c, H * lerp(A0, B0, c), 80 + Math.random() * 360, -80 - Math.random() * 380, 0.3 + Math.random() * 0.4, 1 + Math.random() * 2.6]); run(flies); }
      halves[0].style.transform = "translate3d(0," + (-part * 104).toFixed(2) + "%,0) rotate(" + (part * -2.4).toFixed(2) + "deg)"; halves[1].style.transform = "translate3d(0," + (part * 60).toFixed(2) + "%,0) rotate(" + (part * 2).toFixed(2) + "deg)";
      sec.classList.toggle("cut-gone", part >= 1);
    }, function () { if (pin.clientWidth !== W || Math.abs(pin.clientHeight - H) > 90) dirty = true; }, 4);
    function strip100() { return $(".lots-strip") ? $(".lots-strip").offsetHeight : vh; }
  })();

  /* ---------- the scorer's board: flips through real best seasons ---------- */
  (function () {
    var bt = $("[data-flap]"); if (!bt) return; var rows = $(".flap-rows", bt), say = $("[data-flap-say]"), N = 20, data = null, i = 0, cells = [], busy = 0, seen = false;
    rows.innerHTML = [0, 1, 2].map(function (r) { return "<span" + (r === 2 ? ' class="v"' : "") + ">" + new Array(N + 1).join("<i></i>") + "</span>"; }).join(""); cells = $$("i", rows);
    var AB = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.,'";
    function pad(a, b) { a = a.slice(0, N - b.length); return (a + new Array(N + 1).join(" ")).slice(0, N - b.length) + b; }
    function text(d) { var LAB = window.EBKLab, t = LAB ? (d[5] === "soccer" ? LAB.team("soccer", d[2]) : d[5] === "cfb" ? d[2] : LAB.team(d[5], d[2])) : d[2]; return [pad(d[0].toUpperCase(), ""), pad(String(t).toUpperCase().slice(0, N - d[1].length - 1), d[1]), pad(d[3].toUpperCase(), d[4].toLocaleString("en-US"))]; }
    function show(quiet) {
      if (!data) return; var d = data[i++ % data.length], T = text(d).join(""), id = ++busy; say.textContent = d[0] + ", " + d[1] + ": " + d[4].toLocaleString("en-US") + " " + d[3] + ".";
      if (!MOVE || quiet) { cells.forEach(function (c, k) { c.textContent = T[k].trim(); }); return; }
      var left = cells.map(function (c, k) { return (c.textContent || " ") === T[k] ? 0 : 3 + (k % N) * 0.35 + Math.random() * 5 | 0; }), n = 0;
      var iv = setInterval(function () { if (id !== busy) return clearInterval(iv); var more = false; cells.forEach(function (c, k) { if (n > left[k]) return; if (!left[k]) return; more = true; c.textContent = (n === left[k] ? T[k] : AB[Math.random() * AB.length | 0]).trim(); c.className = n & 1 ? "f" : "g"; }); if (n % 3 === 0 && more) snd("tick"); n++; if (!more) clearInterval(iv); }, 62);
    }
    bt.addEventListener("click", function () { show(); });
    var io = "IntersectionObserver" in window && new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; if (!data) { data = []; fetch("/data/home-board.json?v=1").then(function (r) { return r.json(); }).then(function (d) { data = d.filter(function (x) { return x[0].length <= N; }); i = Math.random() * data.length | 0; show(true); }).catch(function () { bt.hidden = true; }); } else if (e.intersectionRatio > 0.7 && !seen && data.length) { seen = true; show(); } }); }, { threshold: [0, 0.72] });
    if (io) io.observe(bt);
  })();

  /* ---------- the rafters, and lights out ---------- */
  (function () {
    var sec = $("#rafters"), foot = $(".foot"); if (!sec || !MOVE) return;
    var B = $(".banners", sec), rope = $("[data-rope]", sec), lampsOff = $$(".raft-dark i", sec), lit = -1, timer = 0, down = false, g = null;
    $$("li", B).forEach(function (li) { li.style.setProperty("--roll", li.firstElementChild.offsetHeight + "px"); });
    function pull() { if (down) return; down = true; clearTimeout(timer); rope.classList.add("pulled"); setTimeout(function () { rope.classList.remove("pulled"); }, 260); B.classList.add("down"); snd("whistle"); }
    rope.addEventListener("click", function () { if (down) { down = false; B.classList.remove("down"); setTimeout(pull, 700); } else pull(); });
    B.addEventListener("focusin", pull);                                                    // tabbing to a furled banner lets it down
    rope.addEventListener("pointerdown", function (e) { g = e.clientY; rope.classList.add("held"); });
    window.addEventListener("pointermove", function (e) { if (g === null) return; var d = clamp(e.clientY - g, 0, 90); rope.style.setProperty("--pull", d + "px"); if (d > 55) { drop(); pull(); } }, { passive: true });
    function drop() { g = null; rope.classList.remove("held"); rope.style.removeProperty("--pull"); }
    window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
    function lamps(n) { if (n === lit) return; if (lit >= 0) snd("thunk"); lit = n; lampsOff.forEach(function (l, i) { l.classList.toggle("off", i >= n); }); }
    place(sec, function (y, on) {
      if (!on) return; var s = y / vh, f = (foot.getBoundingClientRect().top) / vh;      // s 0: the table still covers everything, 1: it has gone
      lamps(f < 0.95 ? Math.max(0, Math.ceil((f - 0.45) / 0.125)) : clamp(Math.floor((s - 0.10) / 0.13), 0, 4));
      if (s > 0.5 && !down && !timer) timer = setTimeout(pull, 350); if (s < 0.3 && timer && !down) { clearTimeout(timer); timer = 0; }
    });
  })();

  /* ---------- rehearsal: the graphics chip builds the rafters and the table once, unseen, while the visitor looks at the shot.
     Without it their first appearance freezes the scroll twice for about half a second. ---------- */
  (function () {
    var lab = $("#stat-lab"), raft = $("#rafters .raft-pin"), KEY = "ebk_rehearsed", box = null, moved = 0; if (!MOVE || !lab || !raft) return;
    try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}
    window.addEventListener("scroll", function () { moved = performance.now(); }, { passive: true });
    function put(src) {
      var w = document.createElement("div"), c = src.cloneNode(true); w.className = src.parentNode.className; w.style.cssText = "position:absolute;inset:0;margin:0;height:auto;background:none"; c.style.cssText = "position:absolute;inset:0;opacity:1";
      [c].concat($$("[id]", c)).forEach(function (e) { e.removeAttribute("id"); }); $$("img", c).forEach(function (i) { i.loading = "eager"; }); w.appendChild(c); box.style.opacity = 0; box.textContent = ""; box.appendChild(w);
      requestAnimationFrame(function () { requestAnimationFrame(function () { box.style.opacity = 0.004; }); }); return c;                 // first painted at 0, so it never counts as page content in load timings
    }
    function only(c, keep) { $$(".book, .flap, .bag", c).forEach(function (e) { if (!e.matches(keep)) e.style.display = "none"; }); return c; }
    var steps = [
      function () { $(".banners", put(raft)).style.display = "none"; },
      function () { var b = $(".banners", put(raft)); $$("b, span, em", b).forEach(function (e) { e.textContent = ""; }); setTimeout(function () { b.classList.add("down"); }, 60); },
      function () { only(put(lab), ".book"); },
      function () { only(put(lab), ".bag"); },
      function () { $$(".flap i", only(put(lab), ".flap")).forEach(function (c, k) { c.textContent = "ABCDEFGHIJ0123456789"[k % 20]; c.className = k & 1 ? "f" : "g"; c.style.animationDuration = ".4s"; }); }
    ];
    function next() {
      if (window.scrollY > 40 && !box) return setTimeout(next, 1500);                                  // already on the way down: leave the scroll alone
      if (performance.now() - moved < 400) return setTimeout(next, 400);
      if (!box) { box = document.createElement("div"); box.setAttribute("aria-hidden", "true"); box.inert = true; box.style.cssText = "position:fixed;inset:0;opacity:.004;pointer-events:none;z-index:1;contain:strict;overflow:hidden"; document.body.appendChild(box); }
      var s = steps.shift(); if (s) { s(); return setTimeout(next, 900); } box.remove(); try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    }
    (function wait() { var R = window.EBKRun; if (R && R.G && R.G.state === "ask" && !R.film()) setTimeout(next, 700); else setTimeout(wait, 600); })();
  })();

  window.addEventListener("scroll", ask, { passive: true });
  var rz = 0; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(measure, 120); }, { passive: true });
  window.addEventListener("load", measure); if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  if ("ResizeObserver" in window) new ResizeObserver(function () { clearTimeout(rz); rz = setTimeout(measure, 120); }).observe(document.body);
  measure();
  window.EBKPlaces = { measure: measure, places: places };
})();
