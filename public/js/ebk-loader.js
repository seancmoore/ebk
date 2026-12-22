/* EBK · preloader + scroll behavior (loaded in <head> on every page). */

/* EBKD.inflate — reverses the lossless compaction that tools/slim_players.py
   applies to the players.json files (headshot prefix hoisted to `hsPrefix`,
   zero stat entries omitted per record via `z` = statCols indices of exactly
   the dropped keys). Restores each record's ORIGINAL stat key set — presence
   of a key is semantic ("threw for 0 yards" vs "never threw"), and category
   pools depend on the difference. Idempotent; safe on unslimmed files too.
   Lives here because this file is in the <head> of every page. */
window.EBKD = {
  // Where a sport's player dataset lives. MLB and NHL ship a compact v4 copy (tools/slim_v4.py);
  // the other sports are served as the builders wrote them. Bump v with every data rebuild.
  dataUrl: function (sport) {
    var v = "?v=18";
    if (sport === "nfl") return "/data/players.json" + v;
    return "/data/" + sport + "/players" + (sport === "mlb" || sport === "nhl" ? ".slim" : "") + ".json" + v;
  },
  // Pre-window seasons (data/raw/career -> tools/slim_v4.py --career) for players who also have a row in
  // the main file: a veteran's FULL career for Career Path, team history and career-total grid
  // categories. Fetched lazily by those pages only; Higher/Lower, Stat Line and Team Study never load it.
  careerUrl: function (sport) {
    return (sport === "nfl" ? "/data/career.json" : "/data/" + sport + "/career.json") + "?v=18";
  },
  loadCareer: function (sport) {
    if (!/^(nfl|nba|mlb|nhl|soccer|cfb)$/.test(sport)) return Promise.resolve(null);
    return fetch(EBKD.careerUrl(sport)).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j ? EBKD.inflate(j) : null; }).catch(function () { return null; });
  },
  // appends the career rows (flagged pre:true) AFTER the main rows, so first-appearance order is unchanged
  mergeCareer: function (data, car) {
    if (!data || !car || !car.players || data.__merged) return data;
    var out = data.players, pre = car.players;
    for (var i = 0; i < pre.length; i++) { pre[i].pre = true; out.push(pre[i]); }
    data.__merged = true;
    return data;
  },
  inflate: function (d) {
    if (!d || d.__inflated) return d;
    if (d.v === 4 && d.p) {
      var n = d.n, PT = d.ptab, HP = d.hsPrefix || "", SC = d.statCols, F = d.f, FK = Object.keys(F), out = new Array(n);
      for (var i = 0; i < n; i++) {
        var pt = PT[d.p[i]], r = { id: pt[0], name: pt[1] };
        for (var j = 0; j < FK.length; j++) { var v = F[FK[j]][i]; if (v != null) r[FK[j]] = v; }
        var h = d.hs[i];
        if (h == null) h = pt[2];
        if (h) r.headshot = HP + h;
        var s = {};
        for (var c = 0; c < SC.length; c++) { var x = d.st[c][i]; if (x != null) s[SC[c]] = x; }
        r.stats = s;
        out[i] = r;
      }
      d.players = out; d.people = {};
      delete d.p; delete d.f; delete d.hs; delete d.st; delete d.ptab;
      d.__inflated = true;
      return d;
    }
    var pre = d.hsPrefix || "";
    var cols = d.statCols || [];
    (d.players || []).forEach(function (r) {
      if (pre && r.headshot && r.headshot.charAt(0) === "~")
        r.headshot = pre + r.headshot.slice(1);
      if (r.z) {
        var s = r.stats || (r.stats = {});
        for (var i = 0; i < r.z.length; i++) s[cols[r.z[i]]] = 0;
        delete r.z;
      }
    });
    d.__inflated = true;
    return d;
  },
  // Higher/Lower pool eligibility (shared by game.js and h2h.js so solo play
  // and both H2H clients agree): the stat must have applied AND be meaningful
  // — nonzero everywhere, and at least 10 for yardage categories so trick-play
  // passing lines etc. don't enter the pool.
  hlEligible: function (p, key, label, sport) {
    var v = p.stats[key];
    if (v == null || v <= 0) return false;
    // notability floor for the deep hockey/baseball pools: no 3-game call-ups or 1-AB "hitters"
    var g = p.games || 0, gr = p.grp;
    if (sport === "nhl") { if (gr === "G" ? g < 15 : g < 20) return false; }
    else if (sport === "mlb") { if (gr === "P" ? g < 20 : g < 50) return false; }
    // the yardage floor is per category: test it once per key, not per record
    // (this runs categories x players times while the start screen builds)
    var m = HL_MIN[key];
    if (!m || m.label !== label)
      m = HL_MIN[key] = { label: label, min: /yard|yds/i.test(key + " " + (label || "")) ? 10 : 0 };
    return v >= m.min;
  },
  // Sized variant of a remote headshot, for the CDNs that resize on the fly
  // (raw files are 600px+ and 100KB-5MB; the slots are 40-128 CSS px). A
  // missing file still 404s at the sized URL, so onerror fallbacks keep
  // working. Other hosts (mlbstatic is already sized, NHL mugs have no
  // resizer, PL photos are 110x140) pass through unchanged. Team and league
  // logos are stored pre-sized in the *-teams.js / catalog.js helpers.
  img: function (url, w) {
    if (!url) return url;
    if (url.indexOf("https://a.espncdn.com/i/") === 0)
      return "https://a.espncdn.com/combiner/i?img=" + url.slice(21) + "&w=" + w;
    if (url.indexOf("https://static.www.nfl.com/image/") === 0)
      return url.replace("/f_auto,q_auto/", "/f_auto,q_auto,w_" + w + "/");
    return url;
  },
};
var HL_MIN = {};

(function () {
  "use strict";

  // ---------- motion switch (the ONE place that decides) ----------
  // <html> gets .motion-on or .motion-off before first paint; all revamp CSS
  // and /js/ebk-motion.js key off that, never off the raw media query.
  // Order: a choice made on the site, then a link's ?motion=, then the OS.
  //   EBKMotion.set("on" | "off" | "auto")   the visitor's own choice (the
  //       "Animations" control in the home footer): kept in localStorage
  //   ?motion=on | off    from a link: this browser session only (sessionStorage),
  //       so a shared link never switches animations on for good for somebody
  //       whose system asks for reduced motion
  //   ?motion=auto        forget both, follow the OS again
  (function () {
    var KEY = "ebk_motion", V = "r2", pref = null;
    var q = /[?&]motion=(on|off|auto)(?:&|#|$)/.exec(location.search);
    function get(store) { try { var v = window[store].getItem(KEY); return v === "on" || v === "off" ? v : null; } catch (e) { return null; } }
    function put(store, v) { try { if (v) window[store].setItem(KEY, v); else window[store].removeItem(KEY); } catch (e) {} }
    if (q) {
      if (q[1] === "auto") { put("sessionStorage", null); put("localStorage", null); }
      else put("sessionStorage", q[1]);
    }
    pref = (q && q[1] !== "auto" ? q[1] : null) || get("sessionStorage") || get("localStorage");
    var os = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var on = pref === "on" ? true : pref === "off" ? false : !os;
    var root = document.documentElement;
    root.classList.add(on ? "motion-on" : "motion-off");
    window.EBKMotion = {
      on: on, pref: pref || "auto",
      // an explicit choice: remembered, and applied by reloading the page
      set: function (v) {
        put("sessionStorage", null);
        put("localStorage", v === "on" || v === "off" ? v : null);
        var url = location.href.replace(/([?&])motion=(on|off|auto)(&|#|$)/, function (m, a, x, c) { return c === "&" ? a : c; });
        if (url === location.href) location.reload(); else location.replace(url);
      },
    };
    // shared reveal / parallax / dust helpers, for every page
    var s = document.createElement("script");
    s.src = "/js/ebk-motion.js?v=" + V; s.async = true;
    (document.head || root).appendChild(s);
    // if that script is slow or never arrives, nothing may stay hidden
    if (on) setTimeout(function () { if (!window.EBKMotion.ready) root.classList.add("rv-all"); }, 1500);
  })();

  // ---------- per-sport accent ----------
  // Every page with <body data-sport> takes its league's accent color, so
  // game screens (timers, buttons, glows) match the sport you're playing.
  var ACCENTS = { nfl: "#3ddc97", cfb: "#f4a300", nba: "#ff7a3c",
                  mlb: "#4aa3ff", nhl: "#5fd0e6", soccer: "#8ee04a" };
  function applyAccent() {
    var sport = document.body && document.body.dataset.sport;
    var a = sport && ACCENTS[sport];
    if (a) document.documentElement.style.setProperty("--accent", a);
  }
  if (document.body) applyAccent();
  else document.addEventListener("DOMContentLoaded", applyAccent);

  // ---------- scroll behavior ----------
  // Lock page scroll when the content fits the viewport on desktop; allow
  // scrolling on mobile, on touch, or whenever content is taller than the
  // viewport (so nothing is ever unreachable).
  function applyScrollNow() {
    var el = document.documentElement;
    var mobile = window.matchMedia("(max-width: 820px)").matches ||
                 window.matchMedia("(pointer: coarse)").matches;
    var desired;
    if (mobile) {
      desired = "";
    } else {
      var content = Math.max(el.scrollHeight, document.body ? document.body.scrollHeight : 0);
      // Hysteresis: the scrollbar appearing/disappearing reflows the page, and
      // this runs FROM a ResizeObserver on <body> — without a dead zone the
      // two states feed each other in a relayout loop whenever content height
      // hovers near the viewport height (which game rounds cause constantly).
      // Once scrollable, stay scrollable until content is clearly shorter.
      if (content > window.innerHeight + 1) desired = "auto";
      else if (el.style.overflowY === "auto" && content > window.innerHeight - 32) desired = "auto";
      else desired = "hidden";
    }
    if (el.style.overflowY !== desired) el.style.overflowY = desired;
  }
  var scrollTO = null;
  function applyScroll() {
    clearTimeout(scrollTO);
    scrollTO = setTimeout(applyScrollNow, 80);
  }
  function initScroll() {
    applyScrollNow();
    window.addEventListener("resize", applyScroll);
    window.addEventListener("load", applyScroll);
    if (window.ResizeObserver && document.body) {
      try { new ResizeObserver(applyScroll).observe(document.body); } catch (e) { setInterval(applyScroll, 1200); }
    } else {
      setInterval(applyScroll, 1200);
    }
  }
  if (document.body) initScroll();
  else document.addEventListener("DOMContentLoaded", initScroll);

  // ---------- branded preloader (once per session) ----------
  var seen = false;
  try { seen = !!sessionStorage.getItem("ebk_seen"); } catch (e) {}
  if (seen) return;

  var MIN = 500, MAX = 7000, start = Date.now();
  var css =
    '#ebk-load{position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;' +
    'align-items:center;justify-content:center;gap:20px;' +
    'background:radial-gradient(120% 80% at 50% -20%,#121a32,#0a0e1c 60%);' +
    'opacity:1;transition:opacity .45s ease;}' +
    '#ebk-load.ebk-hide{opacity:0;pointer-events:none;}' +
    '#ebk-load .wm{font-family:"Bricolage Grotesque","Segoe UI",system-ui,-apple-system,Arial,sans-serif;font-weight:800;' +
    'font-size:clamp(2.6rem,9vw,4.4rem);letter-spacing:-.03em;color:#f3f6ff;line-height:1;}' +
    '#ebk-load .wm b{color:#3ddc97;}' +
    '#ebk-load .ring{width:40px;height:40px;border-radius:50%;border:3px solid rgba(255,255,255,.15);' +
    'border-top-color:#3ddc97;animation:ebkspin .8s linear infinite;}' +
    '#ebk-load .sub{font-family:"Bricolage Grotesque","Segoe UI",system-ui,sans-serif;color:#9aa6cc;font-size:.72rem;' +
    'letter-spacing:.28em;text-transform:uppercase;}' +
    '@keyframes ebkspin{to{transform:rotate(360deg);}}' +
    'html.motion-off #ebk-load .ring{animation:none;}';

  var st = document.createElement("style");
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var o = document.createElement("div");
  o.id = "ebk-load";
  o.setAttribute("aria-hidden", "true");
  o.innerHTML = '<div class="wm">E<b>B</b>K</div><div class="ring"></div><div class="sub">Elite Ball Knowledge</div>';
  (document.body || document.documentElement).appendChild(o);

  function intoBody() { if (document.body && o.parentNode !== document.body) document.body.appendChild(o); }
  document.addEventListener("DOMContentLoaded", intoBody);

  var done = false;
  function hide() {
    if (done) return; done = true;
    intoBody();
    try { sessionStorage.setItem("ebk_seen", "1"); } catch (e) {}
    var wait = Math.max(0, MIN - (Date.now() - start));
    setTimeout(function () {
      o.classList.add("ebk-hide");
      setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 500);
    }, wait);
  }
  // reveal at DOMContentLoaded (CSS is applied by then — end-of-body scripts
  // gate it) rather than window load, which waits on the 3D hero and images
  if (document.readyState !== "loading") hide();
  else document.addEventListener("DOMContentLoaded", hide);
  setTimeout(hide, MAX);
})();
