/* EBK · home page — multi-sport marquee + "choose your sport" grid. */
(function () {
  "use strict";

  // ---- greet the player by name in the headline (else "guest")
  (function () {
    var el = document.getElementById("hero-name");
    if (!el) return;
    function set(user) {
      var nm = user ? ((window.EBKF && EBKF.profileName) || user.displayName || "Player") : "guest";
      el.textContent = nm;
    }
    var tick = function () {
      if (window.EBKF && EBKF.onChange) EBKF.onChange(set);
      else setTimeout(tick, 80);
    };
    tick();
  })();

  // ---- "Play today's grid" links go straight to today's counted grid
  (function () {
    try {
      if (!window.EBKDaily) return;
      var sport = EBKDaily.sportOn(EBKDaily.etDate());
      if (!sport) return;
      var links = document.querySelectorAll("[data-play-today]");
      for (var i = 0; i < links.length; i++) { links[i].setAttribute("href", "/" + sport + "/player-grid"); links[i].setAttribute("data-ball", sport); }
      if (window.EBKLooks && EBKLooks.ball) EBKLooks.ball();
    } catch (e) { /* the links keep pointing at #sports */ }
  })();

  // ---- footer "Animations: On / Off / Auto": the visitor's own, remembered choice
  (function () {
    var box = document.querySelector("[data-motion-pick]"), M = window.EBKMotion;
    if (!box || !M || !M.set) return;
    var btns = box.querySelectorAll("button[data-v]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-pressed", btns[i].getAttribute("data-v") === M.pref ? "true" : "false");
      btns[i].addEventListener("click", function () { M.set(this.getAttribute("data-v")); });
    }
    box.hidden = false;
  })();

  // ---- phone menu: the painted lane drops in; the ball rolls to the line you touch
  (function () {
    var b = document.querySelector(".burger"), m = document.getElementById("menu"), root = document.documentElement;
    if (!b || !m) return;
    var ball = m.querySelector(".lane-ball"), links = m.querySelectorAll(".lane a"), hideT = 0;
    function roll(a) {
      var y = a.offsetTop + a.offsetHeight / 2;
      ball.style.transform = "translate3d(0," + y + "px,0) rotate(" + (y * 1.9).toFixed(0) + "deg)";
    }
    function set(open) {
      clearTimeout(hideT);
      b.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { m.hidden = false; void m.offsetWidth; roll(links[0]); }
      else hideT = setTimeout(function () { m.hidden = true; }, 320);
      root.classList.toggle("menu-open", open);
    }
    b.addEventListener("click", function () { set(!root.classList.contains("menu-open")); });
    for (var i = 0; i < links.length; i++) ["pointerenter", "focus", "pointerdown"].forEach(function (ev) { links[i].addEventListener(ev, function () { roll(this); }); });
    m.addEventListener("click", function (e) {
      if (e.target.closest("[data-menu-sign]")) { set(false); if (window.EBKopenAuth) EBKopenAuth(); }
      else if (e.target.closest("a")) set(false);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && root.classList.contains("menu-open")) { e.stopImmediatePropagation(); set(false); b.focus(); } }, true);   // first in line: the game behind must not hear it
    if (window.matchMedia) matchMedia("(min-width: 901px)").addEventListener("change", function (e) { if (e.matches) set(false); });
  })();

  // ---- all-sports marquee: each league logo leads a run of its team logos
  (function () {
    var strip = document.getElementById("logo-strip");
    if (!strip || !window.EBK || !window.EBKBanner) return;
    var items = [];
    EBK.sports.forEach(function (s) {
      if (!EBK.sportLive(s.key)) return;
      if (s.logo) items.push({ href: "/" + s.key, title: s.name, src: s.logo, big: true });
      items = items.concat(EBKBanner.teamItems(s.key, 5));
    });
    if (items.length) EBKBanner.build(strip, items, "strip-arena");
    else strip.remove();
  })();

  // ---- daily-grid reset countdown (midnight ET)
  (function () {
    var el = document.getElementById("daily-reset");
    if (!el) return;
    function fmt() {
      var p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date());
      var g = function (t) { return +p.find(function (x) { return x.type === t; }).value; };
      var secs = 86400 - (((g("hour") % 24) * 3600) + g("minute") * 60 + g("second"));
      el.textContent = "New grids in " + Math.floor(secs / 3600) + "h " + Math.floor((secs % 3600) / 60) + "m";
    }
    fmt(); setInterval(fmt, 30000);
  })();

  // ---- personal "your form" line (signed in only)
  (function () {
    var el = document.getElementById("replay-you");
    if (!el) return;
    function show(user) {
      if (!user) { el.hidden = true; return; }
      Promise.all([
        EBKF.myScores ? EBKF.myScores().catch(function () { return []; }) : Promise.resolve([]),
        EBKF.db.collection("elo").doc(user.uid).get().then(function (d) { return d.exists ? d.data() : null; }).catch(function () { return null; }),
      ]).then(function (res) {
        var scores = res[0] || [], elo = res[1];
        var plays = scores.reduce(function (n, r) { return n + (r.plays || 0); }, 0);
        var parts = ["Welcome back, " + ((EBKF.profileName || user.displayName || "Player"))];
        if (plays) parts.push(plays.toLocaleString() + " games played");
        if (elo) {
          var best = null;
          Object.keys(elo).forEach(function (k) { if (k.indexOf("e_") === 0 && typeof elo[k] === "number" && (!best || elo[k] > best.v)) best = { s: k.slice(2), v: elo[k] }; });
          if (best) parts.push(best.s.toUpperCase() + " Elo " + best.v);
        }
        el.textContent = parts.join("  ·  ");
        el.hidden = false;
      });
    }
    var tick = function () { if (window.EBKF && EBKF.onChange) EBKF.onChange(show); else setTimeout(tick, 80); };
    tick();
  })();
})();
