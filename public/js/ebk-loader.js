/* EBK · preloader + scroll behavior (loaded in <head> on every page). */

/* EBKD.inflate — reverses the lossless compaction that tools/slim_players.py
   applies to the players.json files (headshot prefix hoisted to `hsPrefix`,
   zero stat entries omitted per record via `z` = statCols indices of exactly
   the dropped keys). Restores each record's ORIGINAL stat key set — presence
   of a key is semantic ("threw for 0 yards" vs "never threw"), and category
   pools depend on the difference. Idempotent; safe on unslimmed files too.
   Lives here because this file is in the <head> of every page. */
window.EBKD = {
  // Where a sport's player dataset lives: the compact v4 copy (tools/slim_v4.py) of the builders'
  // players.json. Bump v with every data rebuild.
  dataUrl: function (sport) {
    return "/data/" + (sport === "nfl" ? "" : sport + "/") + "players.slim.json?v=21";
  },
  // Pre-window seasons (data/raw/career -> tools/slim_v4.py --career) for players who also have a row in
  // the main file: a veteran's FULL career for Career Path, team history and career-total grid
  // categories. Fetched lazily by those pages only; Higher/Lower, Stat Line and Team Study never load it.
  careerUrl: function (sport) {
    return (sport === "nfl" ? "/data/career.json" : "/data/" + sport + "/career.json") + "?v=20";
  },
  loadCareer: function (sport) {
    if (!/^(nfl|nba|mlb|nhl|soccer|cfb)$/.test(sport)) return Promise.resolve(null);
    return fetch(EBKD.careerUrl(sport)).then(function (r) { return r.ok ? EBKD.unpack(r) : null; })
      .catch(function () { return null; });
  },
  // appends the career rows (flagged pre:true) AFTER the main rows, so first-appearance order is unchanged
  mergeCareer: function (data, car) {
    if (!data || !car || !car.players || data.__merged) return data;
    var out = data.players, pre = car.players;
    for (var i = 0; i < pre.length; i++) { pre[i].pre = true; out.push(pre[i]); }
    data.__merged = true;
    return data;
  },
  // a gap in which the page can draw and answer a tap; a tab in the background gets none (its timers run once a second)
  rest: function () { return document.hidden ? Promise.resolve() : new Promise(function (r) { setTimeout(r, 0); }); },
  // a response to its data, unpacked in short turns instead of one freeze
  unpack: function (res) {
    return res.json().then(function (j) { return EBKD.rest().then(function () { return EBKD.inflate(j, true); }); });
  },
  // turns = true: gives back a promise and rests every 20 ms
  inflate: function (d, turns) {
    if (!d || d.__inflated) return d;
    if (d.v === 4 && d.p) {
      var n = d.n, PT = d.ptab, HP = d.hsPrefix || "", SC = d.statCols, F = d.f, FK = Object.keys(F), out = new Array(n);
      var FC = FK.map(function (k) { return F[k]; }), nf = FK.length, ST = d.st, ns = SC.length, HS = d.hs, IX = d.p;
      var next = 0, SM = d.same || [], last = SM.map(function () { return {}; });
      var i = 0, rows = function (to) { for (; i < to; i++) {
        var pt = PT[IX[i] < 0 ? next++ : IX[i]], r = { id: pt[0], name: pt[1] };
        for (var j = 0; j < nf; j++) { var v = FC[j][i]; if (v != null) r[FK[j]] = v; }
        for (var m = 0; m < SM.length; m++) {   // 0 = as in the last record with the same key
          var mf = SM[m][0], mk = r[SM[m][1]];
          if (r[mf] === 0) r[mf] = last[m][mk];
          last[m][mk] = r[mf];
        }
        var h = HS[i];
        if (h == null) h = pt[2] === 1 ? pt[0] + ".png" : pt[2];
        if (h) r.headshot = HP + h;
        var s = {};
        for (var c = 0; c < ns; c++) { var x = ST[c][i]; if (x != null) s[SC[c]] = x; }
        r.stats = s;
        out[i] = r;
      } };
      var close = function () {
      d.players = out; d.people = {};
      if (d.pe) {   // college and draft facts, one column each in ptab order
        var none = {}, PK = Object.keys(d.pe);
        d.peNone.forEach(function (k) { none[k] = 1; });
        for (var k = 0; k < PT.length; k++) if (!none[k]) {
          var bio = d.people[PT[k][0]] = {};
          for (var b = 0; b < PK.length; b++) bio[PK[b]] = d.pe[PK[b]][k];
        }
        delete d.pe; delete d.peNone;
      }
      delete d.same;
      delete d.p; delete d.f; delete d.hs; delete d.st; delete d.ptab;
      d.__inflated = true;
      return d;
      };
      if (!turns) { rows(n); return close(); }
      return (function more() {
        var t = performance.now();
        do rows(Math.min(n, i + 1000)); while (i < n && performance.now() - t < 20);
        return EBKD.rest().then(i < n ? more : close);
      })();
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
    // college means the top division (FBS): these schools' other seasons stay out (CFBD team lists by year)
    else if (sport === "cfb") { var up = FBS[p.team]; if (up && (p.season < up[0] || p.season > up[1])) return false; }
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
var FBS = { "James Madison": [2022, 9999], "Jacksonville State": [2023, 9999], "Sam Houston": [2023, 9999], "Kennesaw State": [2024, 9999], "Missouri State": [2025, 9999], "Delaware": [2025, 9999], "Liberty": [2018, 9999], "Idaho": [0, 2017] };

// A game's data starts to download now, beside its scripts, and not after the last of them has run: the game
// can start without its stadium, never without its data. The roster's address must be the one in grid-engine.js (tools/stamp_assets.py checks it).
(function () {
  var m = /^\/(nfl|nba|mlb|nhl|cfb|soccer)\/(higher-lower|stat-line|career-path|player-grid)(?:\/unlimited)?(?:\/|\/index\.html)?$/.exec(location.pathname);
  var q = /^\/(rate|slate|mystery)(?:\/|\/index\.html)?$/.exec(location.pathname), urls = [];
  if (m && m[2] === "player-grid") urls = [(m[1] === "nfl" ? "/data/" : "/data/" + m[1] + "/") + "grid-roster.json?v=19"];
  else if (m) urls = m[2] === "career-path" ? [EBKD.dataUrl(m[1]), EBKD.careerUrl(m[1])] : [EBKD.dataUrl(m[1])];
  else if (q) urls = [q[1] === "mystery" ? "/data/mystery.json" : "/data/quiz-bank.json"];
  urls.forEach(function (u) {
    var l = document.createElement("link");
    l.rel = "preload"; l.as = "fetch"; l.crossOrigin = "anonymous"; l.href = u;
    document.head.appendChild(l);
  });
})();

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
    var KEY = "ebk_motion", pref = null;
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
    s.src = "/js/ebk-motion.js?v=99379f3d"; s.async = true;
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

  // ---------- waiting for a slow page (once per session) ----------
  // The home page (<html data-quiet>) opens on its own first frame and never shows this. Elsewhere: the dark gym and the
  // wordmark with its ball bouncing. The mark only appears if the page really takes a moment (0.35 s).
  var seen = document.documentElement.hasAttribute("data-quiet");
  try { if (seen) sessionStorage.setItem("ebk_seen", "1"); else seen = !!sessionStorage.getItem("ebk_seen"); } catch (e) {}
  if (seen) return;

  var MIN = 0, MAX = 7000, start = Date.now();
  var css =
    '#ebk-load{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#0c0a08;transition:opacity .25s;}' +
    '#ebk-load.ebk-hide{opacity:0;pointer-events:none;}' +
    '#ebk-load svg{width:min(56vw,250px);height:auto;overflow:visible;animation:ebk-in .2s .35s both;}' +
    '#ebk-load .b{transform-box:fill-box;transform-origin:50% 100%;animation:ebk-bounce .84s infinite;}' +
    '#ebk-load .s{transform-box:fill-box;transform-origin:50% 50%;animation:ebk-shade .84s infinite;}' +
    '@keyframes ebk-in{from{opacity:0}}' +
    '@keyframes ebk-bounce{0%,100%{transform:scale(1.06,.92);animation-timing-function:cubic-bezier(.15,.5,.5,1)}8%{transform:none;animation-timing-function:cubic-bezier(.2,.5,.55,1)}50%{transform:translateY(-78px);animation-timing-function:cubic-bezier(.45,0,.8,.5)}92%{transform:none}}' +
    '@keyframes ebk-shade{50%{opacity:.25;transform:scale(.6,1)}}' +
    'html.motion-off #ebk-load *{animation:none;}';

  var st = document.createElement("style");
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var o = document.createElement("div");
  o.id = "ebk-load";
  o.setAttribute("aria-hidden", "true");
  o.innerHTML = '<svg viewBox="0 0 306 140"><path fill="#f3ead6" d="M0 12h64v25H29v13h28v22H29v15h35v25H0zM204 12h30v33l27-33h36l-37 45 40 55h-36l-23-35-7 8v27h-30z"/>' +
    '<ellipse class="s" cx="134" cy="126" rx="42" ry="6" fill="#3a2a18"/><g class="b"><circle cx="134" cy="62" r="56" fill="#3ddc97"/>' +
    '<path fill="#06251a" fill-rule="evenodd" d="M108 32h32c16 0 25 7 25 18 0 7-4 11-10 13 8 2 13 7 13 15 0 12-10 18-26 18h-34zM125 45v12h11c6 0 9-2 9-6s-3-6-9-6zM125 69v14h13c6 0 9-2 9-7s-3-7-9-7z"/></g></svg>';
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
