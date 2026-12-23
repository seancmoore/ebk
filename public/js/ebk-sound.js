/* EBK · sound effects. Synthesized with WebAudio (no audio files, no
   licensing, instant load). Exposes window.EBKS:
     EBKS.play("click|correct|wrong|timeout|fill|best|over")
     EBKS.play("bounce|swish|rim|whistle|heat|horn|thunk|scrape")   the floor (fx.js, home)
     EBKS.jingle("nfl|nba|mlb|nhl|cfb|soccer")   — short league-flavored sting
     EBKS.on / EBKS.toggle()
   A floating 🔊/🔇 toggle is injected on every page; preference persists in
   localStorage. The AudioContext resumes on the first user gesture (browser
   autoplay rules). */
(function () {
  "use strict";
  if (window.EBKS) return;

  var KEY = "ebk_sound";
  var on = true;
  // <html data-quiet> (the home film): silent until the visitor asks for sound, and no audio device before a gesture
  var quiet = document.documentElement.hasAttribute("data-quiet"), UA = navigator.userActivation;
  try { var kept = localStorage.getItem(KEY); on = quiet ? kept === "1" : kept !== "0"; } catch (e) { on = !quiet; }

  var ctx = null;
  function ac() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }
  // Constructing the context opens the audio device (360-700ms on desktop),
  // which made the first tap on every page slow. Build it (suspended) once the
  // page is idle, so the first gesture below only has to resume() it.
  function warm() {
    if (!on || ctx || quiet) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) try { ctx = new AC(); } catch (e) {}
  }
  function idle() {
    if (window.requestIdleCallback) window.requestIdleCallback(warm);
    else setTimeout(warm, 1500);
  }
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle);
  // wake the context on the first gesture so timed sounds (timeouts) can play
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, function once() {
      document.removeEventListener(ev, once);
      if (on) ac();
    }, { passive: true });
  });

  // one note: freq -> (optional) slide, with a quick attack/decay envelope
  function tone(opts) {
    var c = ac();
    if (!c || !on) return;
    var t0 = c.currentTime + (opts.at || 0);
    var dur = opts.dur || 0.15;
    var o = c.createOscillator(), g = c.createGain();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(opts.f, t0);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t0 + dur);
    var peak = (opts.gain || 0.16);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function seq(notes, type, step, dur, gain) {
    notes.forEach(function (f, i) {
      if (f) tone({ f: f, at: i * step, dur: dur || step * 1.2, type: type, gain: gain || 0.13 });
    });
  }

  // a burst of filtered noise: nets, whistles' air, tape, skate blades
  var nb = null;
  function noise(o) {
    var c = ac();
    if (!c || !on) return;
    if (!nb) { nb = c.createBuffer(1, c.sampleRate, c.sampleRate); var d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var t0 = c.currentTime + (o.at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = nb; s.loop = true; f.type = o.type || "bandpass"; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f, t0); if (o.slide) f.frequency.exponentialRampToValueAtTime(o.slide, t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.gain, t0 + (o.attack || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t0, Math.random() * 0.8); s.stop(t0 + o.dur + 0.05);
  }

  var SFX = {
    /* the floor */
    bounce:  function () { tone({ f: 128, slide: 58, dur: 0.13, type: "sine", gain: 0.30 }); noise({ f: 900, dur: 0.04, gain: 0.05, type: "lowpass" }); },
    swish:   function () { noise({ f: 5200, slide: 1500, dur: 0.30, gain: 0.20, q: 0.8, attack: 0.03 }); noise({ f: 2400, slide: 700, dur: 0.16, at: 0.09, gain: 0.12, q: 1.4 }); tone({ f: 660, at: 0.05, dur: 0.16, gain: 0.07 }); tone({ f: 990, at: 0.13, dur: 0.24, gain: 0.07 }); },
    rim:     function () { tone({ f: 415, slide: 402, dur: 0.34, type: "triangle", gain: 0.17 }); tone({ f: 1130, slide: 1090, dur: 0.20, type: "sine", gain: 0.07 }); noise({ f: 1800, dur: 0.05, gain: 0.10 }); },
    whistle: function () { for (var i = 0; i < 9; i++) tone({ f: i % 2 ? 2380 : 2210, at: i * 0.032, dur: 0.045, type: "square", gain: 0.030 }); noise({ f: 3300, dur: 0.32, gain: 0.05, q: 5 }); },
    heat:    function () { noise({ f: 180, slide: 1400, dur: 0.55, gain: 0.16, q: 0.6, attack: 0.3 }); seq([392, 523, 659], "sawtooth", 0.08, 0.16, 0.05); },
    horn:    function () { [233, 294, 349].forEach(function (f) { tone({ f: f, dur: 0.95, type: "sawtooth", gain: 0.055 }); }); },
    thunk:   function () { tone({ f: 88, slide: 48, dur: 0.12, type: "square", gain: 0.06 }); noise({ f: 2600, dur: 0.03, gain: 0.06 }); },
    scrape:  function () { noise({ f: 3600, slide: 1700, dur: 0.34, gain: 0.10, q: 1.2, attack: 0.05 }); },
    click:   function () { tone({ f: 1500, dur: 0.04, type: "square", gain: 0.05 }); },
    fill:    function () { tone({ f: 520, slide: 880, dur: 0.12, type: "sine", gain: 0.14 }); },
    correct: function () { seq([660, 880], "sine", 0.09, 0.14, 0.16); },
    wrong:   function () { tone({ f: 220, slide: 110, dur: 0.32, type: "sawtooth", gain: 0.12 }); },
    timeout: function () { seq([180, 0, 150], "square", 0.12, 0.14, 0.1); },
    best:    function () { seq([523, 659, 784, 1046], "triangle", 0.09, 0.2, 0.15); },
    over:    function () { seq([392, 330, 262], "triangle", 0.16, 0.22, 0.13); },
  };

  // short league-flavored stings (distinct voice + motif per sport)
  var JINGLES = {
    nfl:    function () { seq([196, 262, 330, 392], "sawtooth", 0.13, 0.18, 0.07); },           // brassy march up
    cfb:    function () { seq([392, 392, 392, 523], "sawtooth", 0.11, 0.14, 0.07); },           // fight-song triplet
    nba:    function () { seq([330, 392, 440, 0, 392, 440], "square", 0.1, 0.12, 0.05); },      // funky riff
    mlb:    function () { seq([392, 523, 659, 784, 659, 784], "triangle", 0.11, 0.16, 0.12); }, // ballpark organ "charge"
    nhl:    function () { seq([262, 330, 392, 330, 523], "triangle", 0.12, 0.18, 0.12); },      // arena organ
    soccer: function () { seq([440, 440, 440, 392, 440, 523], "sine", 0.12, 0.16, 0.12); },     // terrace chant
  };

  window.EBKS = {
    get on() { return on; },
    play: function (name) { try { if (on && SFX[name] && !(quiet && UA && !UA.hasBeenActive)) SFX[name](); } catch (e) {} },
    jingle: function (sport) { try { if (on && JINGLES[sport]) JINGLES[sport](); } catch (e) {} },
    toggle: function () {
      on = !on;
      try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {}
      paint();
      if (on) { ac(); SFX.click(); }
      return on;
    },
  };

  // mute toggle — rides inside the page's top bar (.gtop / .hud /
  // .site-header) as a flex child so it can never cover gameplay buttons;
  // floats bottom-right only on pages with no top bar at all
  var btn = document.createElement("button");
  btn.id = "ebk-mute";
  btn.setAttribute("aria-label", "Toggle sound");
  function paint() { btn.textContent = on ? "🔊" : "🔇"; btn.classList.toggle("off", !on); }
  var css = document.createElement("style");
  // a quiet hairline circle with a drawn speaker (CSS mask), the same button the
  // site header styles in home.css; the emoji text is hidden (font-size 0)
  var ICON_ON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M2 6h2.5L8 3v10L4.5 10H2z'/%3E%3Cpath d='M10.5 5.5a3.5 3.5 0 0 1 0 5M12.4 3.6a6.2 6.2 0 0 1 0 8.8' fill='none' stroke='%23000' stroke-width='1.3' stroke-linecap='round'/%3E%3C/svg%3E\")";
  var ICON_OFF = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M2 6h2.5L8 3v10L4.5 10H2z'/%3E%3Cpath d='M10.5 6l4 4M14.5 6l-4 4' fill='none' stroke='%23000' stroke-width='1.3' stroke-linecap='round'/%3E%3C/svg%3E\")";
  css.textContent =
    "#ebk-mute{position:relative;flex:none;width:38px;height:38px;border-radius:50%;" +
    "border:1px solid rgba(255,255,255,0.16);background:transparent;" +
    "color:#f3f6ff;font-size:0;cursor:pointer;padding:0;line-height:1;" +
    "transition:border-color .3s,background .3s,opacity .3s;}" +
    "#ebk-mute:hover{border-color:var(--accent,#3ddc97);background:rgba(255,255,255,0.06);}" +
    "#ebk-mute::before{content:\"\";position:absolute;inset:0;margin:auto;width:16px;height:16px;background:currentColor;" +
    "-webkit-mask:" + ICON_ON + " center/contain no-repeat;mask:" + ICON_ON + " center/contain no-repeat;}" +
    "#ebk-mute.off::before{-webkit-mask-image:" + ICON_OFF + ";mask-image:" + ICON_OFF + ";}" +
    "#ebk-mute.floating{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:80;" +
    "background:rgba(16,22,44,0.92);box-shadow:0 6px 18px rgba(0,0,0,0.45);}" +
    /* always last in the header row, even though the account nav is injected async */
    ".site-header #ebk-mute{order:99;}" +
    /* in a game bar: an invisible ring makes the hit area 44px */
    ".gtop #ebk-mute::after{content:\"\";position:absolute;inset:-3px;border-radius:50%;}" +
    "#ebk-mute.off{opacity:0.55;}#ebk-mute:active{transform:scale(0.92);}";
  function mount() {
    (document.head || document.documentElement).appendChild(css);
    paint();
    var host = document.querySelector(".gtop") || document.querySelector(".hud") ||
               document.querySelector(".site-header");
    if (host) host.appendChild(btn);
    else { btn.classList.add("floating"); document.body.appendChild(btn); }
    btn.addEventListener("click", function () { EBKS.toggle(); });
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
