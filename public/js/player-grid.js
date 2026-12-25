/* EBK · Player Grid — daily immaculate-grid. One board per sport per day
   (resets midnight ET), one attempt, scored on community rarity. The board, the rules, the clock and the
   saved day are here; what you see is `view` below, games-v2.js (window.EBKG) and /css/games-v2.css. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);
  const ROSTER_URL = (SPORT === "nfl" ? "/data/grid-roster.json" : "/data/" + SPORT + "/grid-roster.json") + "?v=19";
  const BEST_KEY = SPORT === "nfl" ? "ebk_grid_best" : "ebk_grid_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=82fb812a"; document.head.appendChild(s); } })();
  const ebkRecord = (score) => { try { window.EBKF && EBKF.recordScore(SPORT, "player-grid", score); } catch (e) {} };
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };

  // Each achievement: [key, label, statColumn, threshold].
  //   ach        = single-season marks   (labelled "(season)")
  //   careerAch  = career totals in our data window (labelled "(career)" where full careers are loaded, else "(since YYYY)")
  // Career totals only span the seasons present in the dataset.
  const CFG = {
    nfl: {
      ach: [
        ["pass4000", "4,000+ Pass Yds (season)", "passing_yards", 4000],
        ["pass30",   "30+ Pass TD (season)",     "passing_tds",   30],
        ["rush1000", "1,000+ Rush Yds (season)", "rushing_yards", 1000],
        ["rush10",   "10+ Rush TD (season)",     "rushing_tds",   10],
        ["rec1000",  "1,000+ Rec Yds (season)",  "receiving_yards", 1000],
        ["rec100",   "100+ Catches (season)",    "receptions",    100],
        ["rec10",    "10+ Rec TD (season)",      "receiving_tds", 10],
        ["sack10",   "10+ Sacks (season)",       "def_sacks",     10],
        ["tk100",    "100+ Tackles (season)",    "tackles",       100],
        ["int5",     "5+ INT (season)",          "def_interceptions", 5],
        ["pd15",     "15+ Passes Def (season)",  "def_pass_defended", 15],
        ["ff4",      "4+ Forced Fum (season)",   "def_fumbles_forced", 4],
      ],
      careerAch: [
        ["cpass20k", "20,000+ Pass Yds (career)", "passing_yards", 20000],
        ["cptd150",  "150+ Pass TD (career)",     "passing_tds",   150],
        ["crush6k",  "6,000+ Rush Yds (career)",  "rushing_yards", 6000],
        ["crec6k",   "6,000+ Rec Yds (career)",   "receiving_yards", 6000],
        ["crec400",  "400+ Catches (career)",     "receptions",    400],
        ["csack50",  "50+ Sacks (career)",        "def_sacks",     50],
      ],
      positions: [["QB", "QB"], ["RB", "RB"], ["WR", "WR"], ["TE", "TE"],
                  ["DL", "D-Line"], ["LB", "Linebacker"], ["DB", "Def. Back"]],
      flags: [["r1", "1st-Rd Pick"], ["undrafted", "Undrafted"]],
      posKey: "grp",
    },
    nba: {
      ach: [
        ["p20",  "20+ PPG (season)",       "ppg", 20],
        ["p2k",  "2,000+ Points (season)", "pts", 2000],
        ["r10",  "10+ RPG (season)",       "rpg", 10],
        ["a7",   "7+ APG (season)",        "apg", 7],
        ["t150", "150+ 3PM (season)",      "tpm", 150],
        ["b100", "100+ Blocks (season)",   "blk", 100],
        ["s120", "120+ Steals (season)",   "stl", 120],
      ],
      careerAch: [
        ["c10k", "10,000+ Points (career)", "pts", 10000],
        ["c5kr", "5,000+ Rebounds (career)", "reb", 5000],
        ["c3ka", "3,000+ Assists (career)",  "ast", 3000],
        ["c1k3", "1,000+ 3PM (career)",      "tpm", 1000],
        ["c1ks", "1,000+ Steals (career)",   "stl", 1000],
        ["c1kb", "1,000+ Blocks (career)",   "blk", 1000],
      ],
      positions: [["G", "Guard"], ["F", "Forward"], ["C", "Center"]],
      flags: [],
      posKey: "grp",
    },
    mlb: {
      ach: [
        ["hr30",  "30+ HR (season)",      "hr",  30],
        ["hr40",  "40+ HR (season)",      "hr",  40],
        ["rbi100","100+ RBI (season)",    "rbi", 100],
        ["h200",  "200+ Hits (season)",   "hits", 200],
        ["sb30",  "30+ SB (season)",      "sb",  30],
        ["avg300",".300+ AVG (season)",   "avg", 0.300],
        ["w18",   "18+ Wins (season)",    "w",   18],
        ["k200",  "200+ K (season)",      "k",   200],
        ["sv30",  "30+ Saves (season)",   "sv",  30],
      ],
      careerAch: [
        ["c200hr", "200+ HR (career)",     "hr",  200],
        ["c1krbi", "1,000+ RBI (career)",  "rbi", 1000],
        ["c1500h", "1,500+ Hits (career)", "hits", 1500],
        ["c200sb", "200+ SB (career)",     "sb",  200],
        ["c100w",  "100+ Wins (career)",   "w",   100],
        ["c1500k", "1,500+ K (career)",    "k",   1500],
      ],
      positions: [["P", "Pitcher"], ["C", "Catcher"], ["1B", "1B"], ["2B", "2B"],
                  ["3B", "3B"], ["SS", "SS"], ["OF", "Outfield"]],
      flags: [],
      posKey: "pos",
    },
    nhl: {
      ach: [
        ["g40", "40+ Goals (season)", "g", 40], ["g30", "30+ Goals (season)", "g", 30],
        ["a50", "50+ Assists (season)", "a", 50], ["p80", "80+ Points (season)", "pts", 80],
        ["p100", "100+ Points (season)", "pts", 100], ["sh250", "250+ Shots (season)", "shots", 250],
        ["w35", "35+ Wins (season)", "w", 35], ["so6", "6+ Shutouts (season)", "so", 6],
      ],
      careerAch: [
        ["c200g", "200+ Goals (career)",   "g",   200],
        ["c400a", "400+ Assists (career)", "a",   400],
        ["c600p", "600+ Points (career)",  "pts", 600],
        ["c150w", "150+ Wins (career)",    "w",   150],
      ],
      positions: [["F", "Forward"], ["D", "Defense"], ["G", "Goalie"]],
      flags: [],
      posKey: "grp",
    },
    soccer: {
      ach: [
        ["g15", "15+ Goals (season)", "goals", 15], ["g20", "20+ Goals (season)", "goals", 20],
        ["a10", "10+ FPL Assists (season)", "assists", 10], ["cs15", "15+ Clean Sheets (season, GK/DEF)", "cs", 15],
        ["sv100", "100+ Saves (season)", "saves", 100], ["pts150", "150+ FPL Pts (season)", "pts", 150],
        ["min3000", "3,000+ Minutes (season)", "minutes", 3000],
      ],
      careerAch: [
        ["c40g",  "40+ Goals (since 1992-93)",      "goals",   40],
        ["c30a",  "30+ FPL Assists (since 2016)", "assists", 30],
        ["c500p", "500+ FPL Pts (since 2016)",   "pts",     500],
        ["c50cs", "50+ Clean Sheets (since 2016, GK/DEF)", "cs",    50],
      ],
      positions: [["GK", "Keeper"], ["DEF", "Defender"], ["MID", "Midfielder"], ["FWD", "Forward"]],
      flags: [],
      posKey: "grp",
    },
  }[SPORT];
  const ACH = CFG.ach;
  const CAREER = CFG.careerAch || [];
  const CAREER_COLS = [...new Set(CAREER.map((x) => x[2]))];

  const S = {
    R: [],            // roster: per-player attribute objects
    crit: [],         // all criteria, each with .set (Set of roster indices)
    rows: [], cols: [],
    cells: [],        // 9 cell states: null | {pid,name,pos,headshot} | 'dead'
    used: new Set(),  // used player ids
    entries: 9, score: 0, best: 0, active: null, // active = cell index being guessed
    over: false, lastIdx: null,
    acItems: [],
    date: null,       // ET date of the daily grid
    pts: null,        // per-cell rarity points after scoring
    recPs: [],        // in-flight answer-count writes
  };

  const ENTRIES = 9;        // every guess — right, wrong or timed out — costs one
  const SHOT_MS = 20000;    // shot clock per entry

  // ---- everything drawn ----
  // Nine squares marked on the ground. The page holds the words and the taps; the lines, the claimed squares and
  // the twenty dashes of the shot clock round the outside are painted on the ground under them.
  const view = (() => {
    const K = window.EBKG, app = $("#app"), stage = $("#stage"), area = $("#area"), clockEl = $("#clock"), rack = [...$("#rack").children];
    const CAMS = {
      nba: [[[0, 12.6, -4.0], [0, 0, -9.7], 0.8], [[0, 14, -4.6], [0, 0, -9.4], 0.9]],
      nhl: [[[0, 12.4, -3.2], [0, 0, -9.0], 0.8], [[0, 14, -3.4], [0, 0, -8.6], 0.9]],
      nfl: [[[0, 16.8, -3.6], [0, 0, -13.4], 0.8], [[0, 18, -4], [0, 0, -11.6], 0.94]],
      cfb: null,
      mlb: [[[0, 12.6, -1.8], [0, 0, -8.4], 0.8], [[0, 14.4, -3], [0, 0, -8.4], 0.9]],
      soccer: [[[0, 16, -2.6], [0, 0, -11.9], 0.8], [[0, 18, -3.2], [0, 0, -11.0], 0.94]],
    }[SPORT];
    let live = null; const lit = new Promise((r) => { live = r; });
    const OK = SPORT === "nhl" ? "#128a57" : SPORT === "nba" ? K.GREEN : "#45d45c";      // the lamps outdoors turn the site's green to blue
    const G = K.stage($("#ground"), SPORT, { cams: { pg: CAMS }, camera: "pg", app: stage, shift: [0, 0], ball: false, tee: false, ready: () => live(), layout: () => place() });
    G.floor.on("land", () => G.floor.ball.hide());
    let said = null, Q = null, left = 20, row = null, overT = 0, best0 = 0, told = 0, kb = false;

    // the same camera by hand, for a browser without WebGL
    function own(fn) {
      const g = $("#ground").getBoundingClientRect(), p = CAMS[G.tall() ? 1 : 0], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nor = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
      const f = nor(sub(p[1], p[0])), r = nor([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(p[2] / 2), a = g.width / g.height, s = G.floor._shift || [0, 0];
      return fn((x, y) => { const nx = (x / g.width * 2 - 1 - s[0]) * t * a, ny = (1 - y / g.height * 2 - s[1]) * t, d = f.map((v, i) => v + r[i] * nx + u[i] * ny); if (d[1] > -0.02) return null; const k = -p[0][1] / d[1]; return [p[0][0] + d[0] * k, p[0][2] + d[2] * k]; },
        (q) => { const d = sub(q, p[0]), w = dot(d, f); return { x: ((dot(d, r) / w / t / a + s[0]) + 1) / 2 * g.width, y: (1 - (dot(d, u) / w / t + s[1])) / 2 * g.height }; });
    }

    /* the board lies on the ground: its near edge as wide as the marked area, its far edge where the area ends */
    function place() {
      if ($("#game").hidden || !S.rows.length || !area.offsetWidth) return;
      const g = $("#ground").getBoundingClientRect(), a = area.getBoundingClientRect(), x0 = a.left - g.left, y0 = a.top - g.top, y1 = a.bottom - g.top;
      G.shift((x0 + a.width / 2) / g.width * 2 - 1, G.tall() ? (SPORT === "nba" ? 0.25 : 0.13) : SPORT === "nba" ? 0.17 : 0.12);      // the goal stands over the middle column, just clear of its label
      Q = (G.live ? (fn) => G.at("pg", fn) : own)((pick, project) => {
        const n0 = pick(x0, y1), n1 = pick(x0 + a.width, y1), f = pick(x0 + a.width / 2, y0); if (!n0 || !n1 || !f) return null;
        const X = [0, 1, 2, 3].map((i) => n0[0] + (n1[0] - n0[0]) * i / 3), Z = [0, 1, 2, 3].map((i) => f[1] + (n0[1] - f[1]) * i / 3), P = Z.map((z) => X.map((x) => project([x, 0, z])));
        return { X, Z, P };
      });
      if (!Q) return;
      const P = Q.P, cells = [...document.querySelectorAll("#grid .gcell")], heads = [...document.querySelectorAll("#grid .gh")], tall = G.tall(), set = (el, l, t, w, h) => { el.style.cssText = `left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; };
      cells.forEach((el, i) => { const r = (i / 3) | 0, c = i % 3, A = P[r][c], B = P[r][c + 1], C = P[r + 1][c], D = P[r + 1][c + 1], l = (A.x + C.x) / 2, w = (B.x + D.x) / 2 - l; set(el, l, A.y, w, C.y - A.y); });
      for (let c = 0; c < 3; c++) { const w = P[0][c + 1].x - P[0][c].x; set(heads[c], P[0][c].x - (tall ? 0 : 4), P[0][c].y - (tall ? 94 : 110), w + (tall ? 0 : 8), tall ? 84 : 92); }
      for (let r = 0; r < 3; r++) { const y = P[r][0].y, h = P[r + 1][0].y - y, x = P[r][0].x + (P[r + 1][0].x - P[r][0].x) * (tall ? 0.6 : 0.76), w = tall ? x - 8 : 156; set(heads[3 + r], x - w - (tall ? 5 : 22), y, w, h); }
      paint();
    }

    const sides = () => { const e = (Q.X[3] - Q.X[0]) * 0.028, a = [Q.X[0] - e, Q.Z[0] - e], b = [Q.X[3] + e, Q.Z[0] - e], c = [Q.X[3] + e, Q.Z[3] + e], d = [Q.X[0] - e, Q.Z[3] + e]; return [[a, b], [b, c], [c, d], [d, a]]; };
    // twenty dashes, clockwise from the top left, one for every second
    function dashes() { const out = [], pos = (t) => { const s = sides()[Math.min(3, t | 0)], k = t - Math.min(3, t | 0); return [s[0][0] + (s[1][0] - s[0][0]) * k, s[0][1] + (s[1][1] - s[0][1]) * k]; }; for (let i = 20 - left; i < 20; i++) out.push([pos(i / 5 + 0.022), pos((i + 1) / 5 - 0.022)]); return out; }
    const stain = (s, i) => i === S.active ? (G.ice ? "rgba(18,138,87,.34)" : "rgba(38,120,80,.62)") : !s ? (G.ice ? "rgba(255,255,255,.62)" : "rgba(8,12,10,.5)") : s === "dead" ? (G.ice ? "rgba(120,130,136,.6)" : "rgba(8,9,8,.74)") : (G.ice ? "rgba(12,60,42,.92)" : "rgba(9,52,33,.92)");

    // several changes in one tap are one picture
    let due = false;
    function paint() { if (due) return; due = true; queueMicrotask(() => { due = false; draw(); }); }
    function draw() {
      if (!Q) return; const X = Q.X, Z = Q.Z, line = G.ice ? K.NAVY : K.CREAM, under = G.ice ? "rgba(255,255,255,.9)" : K.INK, D = S.over ? [] : dashes(), W = X[3] - X[0];
      G.paint("pg", [], (pick, project, grow) => {
        grow(X[0] - W * 0.05, Z[0] - W * 0.05); grow(X[3] + W * 0.05, Z[3] + W * 0.05);
        return (c, x, z, q) => {
          const R = (i) => { const r = (i / 3) | 0, k = i % 3; return [x(X[k]), z(Z[r]), x(X[k + 1]) - x(X[k]), z(Z[r + 1]) - z(Z[r])]; };
          for (let i = 0; i < 9; i++) { c.fillStyle = stain(S.cells[i], i); c.fillRect(...R(i)); }
          const lw = W * 0.0105 * q; c.lineCap = "square";
          [[lw * 1.9, under], [lw, line]].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x(X[i]), z(Z[0])); c.lineTo(x(X[i]), z(Z[3])); c.moveTo(x(X[0]), z(Z[i])); c.lineTo(x(X[3]), z(Z[i])); c.stroke(); } });
          for (let i = 0; i < 9; i++) {
            const s = S.cells[i], r = R(i), m = lw * 0.5, cx = r[0] + r[2] / 2, cy = r[1] + r[3] / 2, a = Math.min(r[2], r[3]);
            if (s && s !== "dead" || i === S.active) { c.lineWidth = lw * 1.7; c.strokeStyle = OK; c.strokeRect(r[0] + m, r[1] + m, r[2] - 2 * m, r[3] - 2 * m); }
            c.lineCap = "round";
            if (s === "dead") [[lw * 3.4, under], [lw * 1.9, G.ice ? "#a3262b" : "#ff7d74"]].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx - a * 0.2, cy - a * 0.2); c.lineTo(cx + a * 0.2, cy + a * 0.2); c.moveTo(cx + a * 0.2, cy - a * 0.2); c.lineTo(cx - a * 0.2, cy + a * 0.2); c.stroke(); });
            else if (!s && !S.over && !S.wait && i !== S.active) { c.strokeStyle = line; c.lineWidth = lw * 1.1; c.beginPath(); c.moveTo(cx - a * 0.09, cy); c.lineTo(cx + a * 0.09, cy); c.moveTo(cx, cy - a * 0.09); c.lineTo(cx, cy + a * 0.09); c.stroke(); }
          }
          // a finished row or column is struck through with one long line of paint
          if (row) row.forEach(([a, b]) => { c.lineCap = "round"; [[lw * 3.6, under], [lw * 2.2, OK]].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x(a[0]), z(a[1])); c.lineTo(x(b[0]), z(b[1])); c.stroke(); }); });
          c.lineCap = "butt"; D.forEach(([a, b]) => [[lw * 2.6, under], [lw * 1.6, left <= 5 ? (G.ice ? "#b3501a" : "#ffb648") : line]].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x(a[0]), z(a[1])); c.lineTo(x(b[0]), z(b[1])); c.stroke(); }));
        };
      });
      let svg = $("#grid2d"); if (G.live) { if (svg) svg.remove(); return; }
      if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "grid2d"; svg.setAttribute("aria-hidden", "true"); $("#game").prepend(svg); }
      own((pick, project) => {
        const pt = (x, z) => { const p = project([x, 0, z]); return p.x.toFixed(1) + " " + p.y.toFixed(1); }; let h = "";
        for (let i = 0; i < 9; i++) { const r = (i / 3) | 0, k = i % 3, s = S.cells[i], fin = s && s !== "dead"; h += `<path d="M${pt(X[k], Z[r])}L${pt(X[k + 1], Z[r])}L${pt(X[k + 1], Z[r + 1])}L${pt(X[k], Z[r + 1])}Z" fill="${fin ? "rgba(9,52,33,.94)" : s === "dead" ? "rgba(8,9,8,.8)" : i === S.active ? "rgba(30,104,68,.86)" : G.ice ? "rgba(255,255,255,.7)" : "rgba(8,12,10,.62)"}" stroke="${fin || i === S.active ? OK : line}" stroke-width="${fin || i === S.active ? 5 : 3.5}"/>`; const c = project([(X[k] + X[k + 1]) / 2, 0, (Z[r] + Z[r + 1]) / 2]), a = s === "dead" ? 26 : 11; if (s === "dead") h += `<path d="M${c.x - a} ${c.y - a}l${2 * a} ${2 * a}M${c.x + a} ${c.y - a}l${-2 * a} ${2 * a}" stroke="#ff7d74" stroke-width="9"/>`; else if (!s && !S.over && !S.wait && i !== S.active) h += `<path d="M${c.x - a} ${c.y}h${2 * a}M${c.x} ${c.y - a}v${2 * a}" stroke="${line}" stroke-width="4"/>`; }
        D.forEach(([a, b]) => { h += `<path d="M${pt(...a)}L${pt(...b)}" stroke="${left <= 5 ? "#ffb648" : line}" stroke-width="7"/>`; }); svg.innerHTML = h;
      });
    }

    // the ball leaves the square that was just answered and goes for goal
    function shoot(i, act) {
      const F = G.floor.F, b = G.floor._b; G.floor.ball.show();
      if (G.live && F && b && Q) { b.mode = "rest"; b.goTo = null; b.p[0] = (Q.X[i % 3] + Q.X[i % 3 + 1]) / 2; b.p[1] = F.S.ballR; b.p[2] = (Q.Z[(i / 3) | 0] + Q.Z[((i / 3) | 0) + 1]) / 2; }
      G.floor.play(act);
    }
    const ORD = [["Top row", "Middle row", "Bottom row"], ["Left column", "Middle column", "Right column"]], filled = (i) => S.cells[i] && S.cells[i] !== "dead";
    // phones: while a name is being typed the search takes the whole of what is left above the keyboard
    const vv = () => { const v = window.visualViewport; if (v) { stage.style.setProperty("--vt", v.offsetTop + "px"); stage.style.setProperty("--vh", v.height + "px"); } };
    if (window.visualViewport) { visualViewport.addEventListener("resize", vv); visualViewport.addEventListener("scroll", vv); }
    const pop = (el, o) => { if (K.moves() && el && el.animate && !document.hidden) el.animate([{ transform: "translateY(26%) scale(.7)", opacity: 0 }, { transform: "translateY(-4%) scale(1.06)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], Object.assign({ duration: 300, easing: "ease-out" }, o)); };

    return {
      G, place, paint,
      ready: () => Promise.race([lit, new Promise((r) => setTimeout(r, 1600))]),
      start(prev) { best0 = typeof prev === "number" ? prev : S.best; },
      show() { place(); },
      uncover() { [...document.querySelectorAll("#grid .gh")].forEach((e, i) => { if (K.moves() && e.animate && !document.hidden) e.animate([{ transform: "perspective(500px) rotateX(-88deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, delay: i * 35, fill: "backwards", easing: "cubic-bezier(.2,.9,.3,1)" }); }); },
      clock(k) {
        const n = Math.max(0, Math.ceil(SHOT_MS / 1000 * (1 - k))); if (n === left && k) return; left = n; clockEl.firstElementChild.textContent = n; stage.classList.toggle("is-low", n <= 5 && !S.over);
        if (n && n <= 3 && k) sfx("click"); if (S.entries > 1) G.floor.light(n <= 5 ? 0.72 + n * 0.05 : 1); paint();
      },
      entries(n) {
        rack.forEach((b, i) => { const gone = i >= n; if (gone && !b.classList.contains("gone") && K.moves() && b.animate && !document.hidden && told) b.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-26px) scale(1.15)", opacity: 0.9, offset: 0.4 }, { transform: "translateY(16px) scale(.6)", opacity: 0 }], { duration: 340 }); b.classList.toggle("gone", gone); });
        $("#entries-k").textContent = n === 1 ? "guess left" : "guesses left"; stage.classList.toggle("is-last", n === 1 && !S.over); if (n === 1 && !S.over) G.floor.light(0.7);
      },
      open(i) { stage.classList.add("is-asking"); document.documentElement.classList.toggle("pg-kb", matchMedia("(max-width: 820px), (max-aspect-ratio: 17/20)").matches); vv(); [...document.querySelectorAll("#grid .gcell")].forEach((c, k) => c.classList.toggle("is-on", k === i)); paint(); },
      close(i) { stage.classList.remove("is-asking"); document.documentElement.classList.remove("pg-kb"); const c = document.querySelectorAll("#grid .gcell"); c.forEach((e) => e.classList.remove("is-on")); if (i != null && kb && c[i]) { const t = [...c.keys()].map((k) => (i + k) % 9).find((k) => !S.cells[k]); if (t != null) c[t].focus({ preventScroll: true }); } paint(); },
      keys(on) { kb = on; },
      // the square is claimed or lost; says which lines it finished
      told(i, ok) {
        told = 1; let words = ""; const r = (i / 3) | 0, c = i % 3, lines = [];
        if (ok) {
          if ([0, 1, 2].every((k) => filled(r * 3 + k))) { words += " " + ORD[0][r] + " done."; lines.push("r"); } if ([0, 1, 2].every((k) => filled(k * 3 + c))) { words += " " + ORD[1][c] + " done."; lines.push("c"); }
          const X = Q && Q.X, Z = Q && Q.Z; if (lines.length && X) { row = lines.map((l) => l === "r" ? [[X[0], (Z[r] + Z[r + 1]) / 2], [X[3], (Z[r] + Z[r + 1]) / 2]] : [[(X[c] + X[c + 1]) / 2, Z[0]], [(X[c] + X[c + 1]) / 2, Z[3]]]); setTimeout(() => { row = null; paint(); }, 900); }
        }
        const cell = document.querySelectorAll("#grid .gcell")[i]; if (ok) { pop($(".cell-ph", cell)); if (lines.length) [0, 1, 2].forEach((k) => { if (lines[0] === "r") pop($(".cell-ph", document.querySelectorAll("#grid .gcell")[r * 3 + k]), { delay: 90 * k }); }); }
        shoot(i, ok ? "right" : "wrong"); paint();
        if (window.EBKFX) try { EBKFX[ok ? "right" : "wrong"](null, { silent: true }); if (ok) EBKFX.streak(lines.length ? Math.max(3, S.score) : Math.min(S.score, 2), { scene: true, silent: true }); } catch (e) {}
        if (ok) G.floor.heat(S.score >= 9 ? 5 : lines.length ? Math.max(3, Math.ceil(S.score / 2)) : Math.ceil(S.score / 2.4));
        return words;
      },
      best0: () => best0,
      done() { left = 0; stage.classList.remove("is-low", "is-last", "is-asking"); app.classList.add("pg-ended"); paint(); },
      // the result page comes up over the board; the finished board stays right under it
      over(total, restored) {
        clearTimeout(overT); const host = $("#over"); const note = () => (total != null ? `Rarity score ${total} of 900, and rarer picks score more.` : "") + ` New grid in ${hoursToReset()}.`;
        if (!host.hidden && host._rz) {          // opened before the rarity was in
          const n = host.querySelector(".rz-note"); if (total != null && said && n) { n.lastChild.textContent = " " + note().trim(); said.shareText = shareText(total); said = null; }
          return;
        }
        app.classList.add("pg-done"); host.hidden = false;
        const r = K.result(host, said = {
          game: "player-grid", sport: SPORT, score: S.score, max: 9, best: Math.max(S.best, S.score), isBest: !restored && S.score > best0, prev: best0 || undefined, restored: !!restored,
          note: note(), shareText: shareText(total),
        });
        const d = document.createElement("div"); d.className = "hl-last"; const b = document.createElement("button"); b.type = "button"; b.className = "link-quiet"; b.textContent = "Look over your board"; b.onclick = () => stage.scrollIntoView({ behavior: K.moves() ? "smooth" : "auto" }); d.append(b); r.el.querySelector(".rz-say").appendChild(d);
        if (!restored) scrollTo(0, 0); requestAnimationFrame(place);
      },
      later(ms, total) { clearTimeout(overT); overT = setTimeout(() => view.over(total), ms); },
    };
  })();

  // ---- shot clock ----
  let rtTO = null, rtTick = null;
  function rtStart(used = 0) {          // used: what a refresh already took off this guess
    clearTimeout(rtTO); clearInterval(rtTick);
    const t0 = S.t0 = performance.now() - used;
    view.clock(used / SHOT_MS);
    rtTick = setInterval(() => { if (!S.over) view.clock(Math.min(1, (performance.now() - t0) / SHOT_MS)); }, 100);
    rtTO = setTimeout(shotClockOut, SHOT_MS - used);
  }
  function rtStop() {
    S.t0 = null; clearTimeout(rtTO); clearInterval(rtTick);
  }

  function shotClockOut() {
    if (S.over) return;
    if (S.active != null) closeModal();
    sfx("timeout");
    flash("Time. That guess is gone.", false);
    consumeEntry();
  }

  function setEntries(n) {
    S.entries = n;
    $("#entries").textContent = n;
    view.entries(n);
  }

  // an entry was used (guess or timeout) — end the game or rearm the clock
  function consumeEntry() {
    setEntries(S.entries - 1);
    const resolved = S.cells.filter((c) => c !== null).length;
    if (S.entries <= 0 || resolved >= 9) { finish(); return; }
    rtStart();
    saveProgress();
  }

  const normPos = (p) => (p === "FB" || p === "HB" ? "RB" : p);
  // Every position a season lists: "grps" marks an NBA season split across
  // groups, "poss" an MLB two-way season (hitter who also pitched).
  const posOf = (p) => (p.poss || p.grps || [p[CFG.posKey] || p.grp || normPos(p.pos)]).filter(Boolean);
  // "joao" should find "João", "lukasz" should find "Łukasz"; dots and
  // apostrophes are dropped so "TJ Watt" finds "T.J. Watt" and "oneal" finds
  // "O'Neal". Hyphens become spaces (word breaks). foldC also drops spaces,
  // for "tjwatt" / "mccaffrey" typed as one word.
  const foldW = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[łŁ]/g, "l").replace(/[øØ]/g, "o").replace(/[đĐ]/g, "d").toLowerCase()
    .replace(/[.'’`]/g, "").replace(/[\s-]+/g, " ").trim();
  const foldC = (s) => s.replace(/ /g, "");
  // cell-sized photo (raw headshots are up to 600px / several MB)
  const photo = (url) => EBKG.photo(url, 128);
  const getBest = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } };
  const setBest = (v) => { try { localStorage.setItem(BEST_KEY, v); } catch {} };
  const shuffle = (a, rnd = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- daily: same grid for everyone, resets midnight ET --------------------
  const etDate = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  // deterministic RNG seeded from "<sport>|<date>" so every client builds the
  // identical grid from the identical (static) dataset
  function seededRng(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    let a = (h ^= h >>> 16) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const PLAY_KEY = () => "ebk_daily_" + SPORT + "_" + S.date;
  function loadLocalPlay() {
    try { return JSON.parse(localStorage.getItem(PLAY_KEY())); } catch { return null; }
  }
  function saveLocalPlay(data) {
    try { localStorage.setItem(PLAY_KEY(), JSON.stringify(data)); } catch {}
  }
  function serializeCells() {
    return S.cells.map((c) =>
      c && c !== "dead"
        ? { pid: c.pid, name: c.name, pos: c.pos, headshot: c.headshot || "" }
        : (c === "dead" ? "dead" : null));
  }
  // save an in-progress snapshot so a refresh resumes (can't restart the day)
  function saveProgress() {
    if (S.over || S.wait) return;
    saveLocalPlay({ cells: serializeCells(), board: boardKeys(), score: S.score, entries: S.entries, prev: view.best0(), used: S.t0 ? Math.min(SHOT_MS, Math.round(performance.now() - S.t0)) : 0, done: false, ts: Date.now() });
  }
  // leaving stops the clock where it stands, and Carry on starts it there again
  const leaving = () => { if (S.t0 && !S.over && !S.wait) saveProgress(); };
  addEventListener("pagehide", leaving);
  document.addEventListener("visibilitychange", () => { if (document.hidden) leaving(); });
  // The board is regenerated from the dataset, so a data refresh during the
  // day would drop a resumed game onto a different board. Replay the saved one.
  const boardKeys = () => S.rows.concat(S.cols).map((c) => c.type + ":" + c.key);
  function restoreBoard(keys) {
    const picks = (keys || []).map((k) => S.crit.find((c) => c.type + ":" + c.key === k));
    if (picks.length !== 6 || picks.some((c) => !c)) return;
    S.rows = picks.slice(0, 3); S.cols = picks.slice(3, 6);
  }
  function hoursToReset() {
    const p = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", hour12: false,
      hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date());
    const get = (t) => +p.find((x) => x.type === t).value;
    const mins = 1440 - ((get("hour") % 24) * 60 + get("minute"));
    return Math.floor(mins / 60) + "h " + (mins % 60) + "m";
  }

  async function load() {
    try {
      // precomputed roster first; the full dataset is the fallback
      let ok = false;
      try { const r = await fetch(ROSTER_URL); if (r.ok) { hydrateRoster(await r.json()); ok = true; } } catch (e) {}
      if (!ok) {
        const res = await fetch(DATA_URL);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const full = EBKD.inflate(await res.json());
        EBKD.mergeCareer(full, await EBKD.loadCareer(SPORT));    // full careers, like the precomputed roster
        buildRoster(full);
      }
      buildCriteria();
      S.best = getBest();
      $("#best").textContent = S.best;
      await view.ready();
      $("#loading").hidden = true;
      $("#game").hidden = false;
      startDaily();
    } catch (e) {
      EBKG.fail($("#loading"), "The board didn’t load.", load);
    }
  }

  function startDaily() {
    S.date = etDate();
    const saved = loadLocalPlay();
    view.start(saved && !saved.done ? saved.prev : null);          // the best from before today, also after a refresh
    if (saved && saved.done) { showCompleted(saved); return; }   // already played today
    buildBoard();
    if (saved && saved.cells) { restoreBoard(saved.board); resumeProgress(saved); }   // mid-game refresh
    else {
      setEntries(ENTRIES);
    }
    if (!S.over) hold(saved && saved.cells ? Math.min(SHOT_MS, saved.used || 0) : null);
    render();
    whenUser(checkRemotePlay);
  }

  // The squares are marked out, but what they ask for stays covered until the player starts: nobody can study the
  // daily board for free, and a refresh covers it again.
  let starter = null;
  const reveal = () => { S.wait = false; $("#stage").classList.remove("is-start"); if (starter) { starter.stop(); starter = null; } };
  function hold(used) {
    const again = used != null, secs = Math.max(1, Math.ceil((SHOT_MS - (used || 0)) / 1000)), line = $("#status-line");
    S.wait = true; $("#stage").classList.add("is-start"); view.clock((used || 0) / SHOT_MS);
    line.textContent = "";
    starter = EBKG.start($(".pg-info"), again
      ? { rule: `Your board is as you left it: ${S.entries} ${S.entries === 1 ? "guess" : "guesses"} left, and ${secs} ${secs === 1 ? "second" : "seconds"} on this one.`, go: "Carry on", stub: "Go on" }
      : { rule: "Each square needs one player who fits its row and its column. Nine guesses, twenty seconds each, one try.", go: "Uncover the board", stub: "Today" }, () => {
      if (etDate() !== S.date) { location.reload(); return; }          // it lay here past midnight
      reveal(); try { window.EBKA && EBKA.send("start"); } catch (e) {}
      line.textContent = again ? "Where you left off. Everybody gets this board today, and one try at it." : "Everybody gets this board today. Nine guesses, twenty seconds each, one try.";
      render(); view.uncover(); rtStart(used || 0); saveProgress();
      EBKG.focus($(".pg-info h1"));
    });
  }

  function whenUser(cb) {
    let fired = false;
    const tick = () => {
      if (window.EBKF && EBKF.onChange) EBKF.onChange((u) => { if (u && !fired) { fired = true; cb(); } });
      else setTimeout(tick, 150);
    };
    tick();
  }

  // played today on another device? lock to the completed view
  async function checkRemotePlay() {
    try {
      const play = await EBKF.getGridPlay(SPORT, S.date);
      if (play && !S.over && !loadLocalPlayDone()) {
        rtStop();
        saveLocalPlay({ cells: play.cells, score: play.score, rarity: play.rarity, pts: play.pts, done: true, ts: Date.now() });
        showCompleted(play);
      }
    } catch (e) {}
  }
  function loadLocalPlayDone() { const s = loadLocalPlay(); return s && s.done; }

  function buildRoster(data) {
    const people = data.people || {};
    const byId = new Map();
    for (const p of data.players) {
      if (!p.id) continue;
      let a = byId.get(p.id);
      if (!a) {
        const bio = people[p.id] || {};
        a = { id: p.id, name: p.name, pos: p[CFG.posKey] || p.grp || normPos(p.pos), headshot: p.headshot,
              teams: new Set(), positions: new Set(), teamPos: new Map(), ach: new Set(), career: {}, alts: new Set(),
              r1: bio.draftRound === 1, undrafted: bio.draftYear == null,
              min: p.season, max: p.season };
        byId.set(p.id, a);
      }
      // "teams" (plural) is only present on a player-season split across
      // multiple clubs (e.g. a mid-season trade) — the season-aggregate
      // stat row alone can't tell us that, so build_players.py fills it in
      // from per-week rosters. Fall back to the single "team" otherwise.
      const teamList = p.teams && p.teams.length ? p.teams : [p.team];
      const seasonPos = posOf(p);
      for (const t of teamList) {
        if (!t) continue;
        const tkey = LEAGUE.keyOf(t);
        a.teams.add(tkey);
        let tp = a.teamPos.get(tkey);
        if (!tp) a.teamPos.set(tkey, (tp = new Set()));
        seasonPos.forEach((x) => tp.add(x));
      }
      seasonPos.forEach((x) => a.positions.add(x));
      a.min = Math.min(a.min, p.season); a.max = Math.max(a.max, p.season);
      if (p.headshot && !a.headshot) a.headshot = p.headshot;
      if (p.name && p.name !== a.name) a.alts.add(p.name);
      if (p.aka) a.alts.add(p.aka);
      const csOk = (col) => col !== "cs" || p.grp === "GK" || p.grp === "DEF"; // outfield cs = team clean sheets
            for (const [key, , col, thr] of ACH) if (csOk(col) && (p.stats[col] || 0) >= thr) a.ach.add(key);
      for (const col of CAREER_COLS) if (csOk(col)) a.career[col] = (a.career[col] || 0) + (p.stats[col] || 0);
    }
    for (const a of byId.values()) {
      for (const [key, , col, thr] of CAREER) if ((a.career[col] || 0) >= thr) a.ach.add(key);
      delete a.career;
    }
    S.R = [...byId.values()];
    finishRoster();
  }

  // The same roster, precomputed by tools/build_grid_roster.cjs (about a third
  // of the bytes, no per-season pass). Rows are [id, name, pos, headshot,
  // [[team, [pos...]]...], ach, flags (1 = 1st round, 2 = undrafted), min,
  // max, positions not tied to a team (or 0), alternate names].
  function hydrateRoster(J) {
    const pre = J.hsPrefix || "";
    S.R = J.players.map(([id, name, pos, hs, tp, ach, fl, min, max, extra, alts]) => {
      const teams = new Set(), positions = new Set(), teamPos = new Map();
      for (const [t, ps] of tp) { teams.add(t); teamPos.set(t, new Set(ps)); ps.forEach((x) => positions.add(x)); }
      (extra || []).forEach((x) => positions.add(x));
      return { id, name, pos, headshot: hs ? (hs[0] === "~" ? pre + hs.slice(1) : hs) : undefined,
               teams, positions, teamPos, ach: new Set(ach), r1: !!(fl & 1), undrafted: !!(fl & 2),
               min, max, alts: new Set(alts || []) };
    });
    finishRoster();
  }

  function finishRoster() {
    // Search keys: the shown name, then other spellings fans type: a later
    // season's name ("Ben Chilwell"), FPL's short name ("Casemiro") and the
    // first + last word of a long legal name ("Bruno Fernandes").
    S.R.forEach((a) => {
      a.nameW = foldW(a.name); a.nameC = foldC(a.nameW);
      const ws = new Set();
      for (const n of [a.name, ...a.alts]) {
        const w = foldW(n), parts = w.split(" ");
        ws.add(w);
        if (parts.length >= 3) ws.add(parts[0] + " " + parts[parts.length - 1]);
      }
      ws.delete(a.nameW);
      a.altW = [...ws]; a.altC = a.altW.map(foldC);
    });
    S.R.sort((x, y) => x.name.localeCompare(y.name));
  }

  function buildCriteria() {
    const crit = [];
    LEAGUE.franchises.forEach((f) => crit.push({ type: "team", key: f.key, label: f.name }));
    ACH.forEach(([key, label]) => crit.push({ type: "ach", key, label }));
    CAREER.forEach(([key, label]) => crit.push({ type: "ach", key, label }));
    CFG.positions.forEach(([k, l]) => crit.push({ type: "pos", key: k, label: l }));
    CFG.flags.forEach(([k, l]) => crit.push({ type: "flag", key: k, label: l }));
    crit.forEach((c) => (c.set = new Set()));
    S.R.forEach((p, i) => crit.forEach((c) => { if (satisfies(p, c)) c.set.add(i); }));
    S.crit = crit;
    S.teams = crit.filter((c) => c.type === "team");
    S.specials = crit.filter((c) => c.type !== "team");
  }

  function satisfies(p, c) {
    if (c.type === "team") return p.teams.has(c.key);
    if (c.type === "ach") return p.ach.has(c.key);
    if (c.type === "pos") return p.positions.has(c.key);
    return c.key === "r1" ? p.r1 : p.undrafted;
  }

  // A team × position square needs that position AT that team: LeBron is a
  // Laker and has been listed at guard somewhere, but only counts as a Lakers
  // guard if a Lakers season lists him there.
  const teamPosPair = (r, c) =>
    r.type === "team" && c.type === "pos" ? [r, c] : r.type === "pos" && c.type === "team" ? [c, r] : null;
  function fits(p, r, c) {
    if (!satisfies(p, r) || !satisfies(p, c)) return false;
    const tp = teamPosPair(r, c);
    return !tp || p.teamPos.get(tp[0].key).has(tp[1].key);
  }

  function enough(r, c, min) {
    const [small, big] = r.set.size < c.set.size ? [r.set, c.set] : [c.set, r.set];
    const strict = teamPosPair(r, c);
    let n = 0;
    for (const i of small)
      if (big.has(i) && (!strict || fits(S.R[i], r, c)) && ++n >= min) return true;
    return false;
  }

  // Attempts before generate() gives up on a difficulty floor. 400 was too low
  // for leagues whose club pool is sparse: soccer (Premier League, FPL data,
  // 2016-17..2024-25) has clubs with only one or two seasons in the window, so a
  // random 6-club draw rarely clears min=2. Measured over the 30 days from
  // 2026-08-24, soccer fell through to min=1 on 13 of them, and every one of
  // those days had a min=2 board waiting between attempts 417 and 752. The
  // other sports return inside the first few dozen attempts and are unaffected:
  // the loop returns on first success, so a board that already generates cannot
  // change.
  const GEN_ATTEMPTS = 4000;

  function generate(min, rnd) {
    for (let attempt = 0; attempt < GEN_ATTEMPTS; attempt++) {
      const teams = shuffle(S.teams.slice(), rnd).slice(0, 6);
      const picks = teams.slice();
      const nSpecial = 1 + ((rnd() * 2) | 0); // 1..2 special axes for variety
      const slots = shuffle([0, 1, 2, 3, 4, 5], rnd).slice(0, nSpecial);
      const usedKeys = new Set(picks.map((c) => c.key));
      for (const slot of slots) {
        const sp = S.specials[(rnd() * S.specials.length) | 0];
        if (usedKeys.has(sp.key)) continue;
        usedKeys.delete(picks[slot].key);
        picks[slot] = sp; usedKeys.add(sp.key);
      }
      const rows = picks.slice(0, 3), cols = picks.slice(3, 6);
      let ok = true;
      for (let r = 0; r < 3 && ok; r++)
        for (let c = 0; c < 3 && ok; c++)
          if (!enough(rows[r], cols[c], min)) ok = false;
      if (ok) return { rows, cols };
    }
    return null;
  }

  // Difficulty floors, hardest first: every cell on the board must have at
  // least this many valid answers. buildBoard walks the ladder and keeps the
  // first floor the day's data can actually satisfy, so the board is as fair as
  // the rosters allow rather than merely legal. The old ladder was [2, 1],
  // which accepted the FIRST board clearing two answers per cell and so kept
  // landing on cells with exactly two — soccer did it on 27 of the 30 days from
  // 2026-08-26, and the live boards on 24, 25 and 26 Aug each shipped cells
  // with one or two. Measured over those same 30 days, [4, 3, 2, 1] removes
  // every thinnest-2 and thinnest-3 day from nfl, nba, mlb and nhl outright and
  // cuts soccer's thinnest-2 days from 27 to 2.
  //
  // Cost is bounded and paid after the data is already loaded, so it is nowhere
  // near first paint: nfl/nba/mlb/nhl stay at ~0.1ms because they clear min=4
  // within a few dozen attempts, and soccer — the only league that has to
  // exhaust a floor before stepping down — goes from 1.2ms to 12.6ms average,
  // 36ms worst case.
  const FLOORS = [4, 3, 2, 1];

  // deterministic board for today
  function buildBoard() {
    let g = null;
    // Each floor restarts from the same seed, so the board stays a pure
    // function of SPORT and the date.
    for (const floor of FLOORS) {
      g = generate(floor, seededRng(SPORT + "|" + S.date));
      if (g) break;
    }
    S.rows = g.rows; S.cols = g.cols;
    S.cells = Array(9).fill(null);
    S.used = new Set();
    S.score = 0; S.over = false; S.lastIdx = null; S.pts = null; S.recPs = [];
    $("#score").textContent = 0;
    $("#banner").textContent = ""; $("#banner").className = "banner";
    $("#end-row").hidden = true; $("#end-row").innerHTML = "";
  }

  // re-apply a saved in-progress snapshot onto today's board
  function resumeProgress(saved) {
    const cells = saved.cells || [];
    for (let i = 0; i < 9; i++) {
      const c = cells[i];
      if (c && c !== "dead") { S.cells[i] = c; S.used.add(c.pid); }
      else if (c === "dead") S.cells[i] = "dead";
    }
    S.score = saved.score || 0;
    $("#score").textContent = S.score;
    setEntries(saved.entries != null ? saved.entries : ENTRIES);
    if (S.entries <= 0) { S.over = true; finish(); }
  }

  // restore a finished daily (this device or another, via Firestore)
  function showCompleted(saved) {
    if (S.wait) reveal();
    buildBoard();
    restoreBoard(saved.board);
    S.over = true;
    S.pts = saved.pts || null;
    const cells = saved.cells || [];
    for (let i = 0; i < 9; i++) {
      const c = cells[i];
      S.cells[i] = c && c !== "dead" ? c : (c === "dead" ? "dead" : null);
    }
    S.score = saved.score || 0;
    setEntries(0);
    $("#score").textContent = S.score;
    const total = saved.rarity != null ? saved.rarity : (S.pts ? S.pts.reduce((a, b) => a + (b || 0), 0) : 0);
    $("#status-line").textContent = doneLine(total);
    render();
    view.done();
    const row = $("#end-row"); row.hidden = false; row.innerHTML = "";
    addBtn(row, "Back to the result", "primary", () => scrollTo({ top: 0, behavior: EBKG.moves() ? "smooth" : "auto" }));
    try { window.EBKDaily && EBKDaily.markPlayed(S.date); } catch (e) {}
    view.over(total, true);
  }

  // a club shows its badge (hotlinked, so a broken one is dropped and the name is enough);
  // a mark shows the number large and its span small
  function critLabel(c) {
    if (S.wait) return `<span class="gh-cov" aria-hidden="true">?</span>`;
    if (c.type === "team")
      return `<img class="gh-logo" src="${LEAGUE.logo(c.key)}" alt="" onerror="this.remove()" /><span class="gh-name">${c.label}</span>`;
    const m = /^(.*?) \((.*)\)$/.exec(c.label);
    return m ? `<span class="gh-name">${m[1]}</span><span class="gh-sub">${m[2]}</span>` : `<span class="gh-name">${c.label}</span>`;
  }

  function render() {
    const g = $("#grid");
    g.innerHTML = "";
    S.cols.concat(S.rows).forEach((c, i) => g.appendChild(headerCell(i < 3 ? "is-col" : "is-row", critLabel(c))));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        g.appendChild(cellEl(idx, S.cells[idx]));
      }
    }
    view.show();
  }

  function headerCell(extra, html) {
    const d = document.createElement("div");
    d.className = "gh " + extra;
    d.innerHTML = html;
    return d;
  }

  function cellEl(idx, state) {
    const d = document.createElement("div");
    d.className = "gcell";
    if (idx === S.lastIdx) { d.classList.add("just"); S.lastIdx = null; }
    if (state && state !== "dead") {
      d.classList.add("filled");
      const pts = (S.pts && S.pts[idx] != null) ? `<span class="cell-pts">+${S.pts[idx]}</span>` : "";
      d.innerHTML = `<img class="cell-ph" alt="" /><span class="cell-name${state.name.length > 15 ? " is-long" : ""}">${EBKG.esc(state.name)}</span>` + pts;
      EBKG.face($(".cell-ph", d), photo(state.headshot));
    } else if (state === "dead") {
      d.classList.add("dead");
      d.innerHTML = `<span class="g2-sr">Missed</span>`;
    } else if (!S.wait) {
      d.addEventListener("click", () => { if (!S.over) openModal(idx); });
      // keyboard + screen readers: an open square is a button
      d.tabIndex = 0; d.setAttribute("role", "button");
      d.setAttribute("aria-label", "Name a player for " + S.rows[(idx / 3) | 0].label + " and " + S.cols[idx % 3].label);
      d.addEventListener("keydown", (e) => {
        const step = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); view.keys(true); d.click(); }
        else if (step) { e.preventDefault(); const c = $("#grid").querySelectorAll(".gcell"); for (let k = idx + step; k >= 0 && k < 9; k += step) if (!S.cells[k]) { c[k].focus(); break; } }
        else if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); view.keys(true); d.click(); if (S.active === idx) { $("#ac").value = e.key; renderAC(e.key); } }      // just start typing
      });
    }
    return d;
  }

  // ---- guess modal + autocomplete ----
  function openModal(idx) {
    S.active = idx;
    const r = S.rows[(idx / 3) | 0], c = S.cols[idx % 3];
    $("#m-sub").innerHTML = `<b>${r.label}</b> and <b>${c.label}</b>`;
    $("#m-msg").textContent = "";
    const ac = $("#ac"); ac.value = "";
    shutAC();
    $("#modal").hidden = false;
    view.open(idx);
    ac.focus({ preventScroll: true });
  }
  function closeModal() { const i = S.active; $("#modal").hidden = true; S.active = null; view.close(i); }
  // the highlighted name is the one Enter takes
  let acAt = 0;
  function shutAC() { $("#ac-list").hidden = true; $("#ac").setAttribute("aria-expanded", "false"); $("#ac").removeAttribute("aria-activedescendant"); }
  function markAC(i) {
    const l = [...$("#ac-list").querySelectorAll(".ac-item")]; if (!l.length) return;
    acAt = (i + l.length) % l.length;
    l.forEach((e, k) => e.setAttribute("aria-selected", String(k === acAt)));
    $("#ac").setAttribute("aria-activedescendant", "ac" + acAt); l[acAt].scrollIntoView({ block: "nearest" });
  }

  function renderAC(q) {
    const list = $("#ac-list");
    const qW = foldW(q), qC = foldC(qW);
    $("#m-msg").textContent = "";
    if (qC.length < 2) { shutAC(); return; }
    // name starts with q, then a word starts with q, then q inside a word.
    // The space-free form only matches across words as a prefix or for 4+
    // letters, so "mc" doesn't surface "Adam Clendening".
    const starts = [], words = [], has = [];
    const wq = " " + qW, cross = qC.length >= 4;
    // best tier over the shown name and its alternate spellings
    const tier = (w, c) => (w.startsWith(qW) || c.startsWith(qC) ? 0 : w.includes(wq) ? 1
      : w.includes(qW) || (cross && c.includes(qC)) ? 2 : 3);
    for (const p of S.R) {
      let t = tier(p.nameW, p.nameC);
      for (let i = 0; t && i < p.altW.length; i++) t = Math.min(t, tier(p.altW[i], p.altC[i]));
      if (t < 3) [starts, words, has][t].push(p);
      if (starts.length >= 8) break;
    }
    const items = starts.concat(words, has).slice(0, 8);
    S.acItems = items;
    list.hidden = false; $("#ac").setAttribute("aria-expanded", "true");
    if (!items.length) { list.innerHTML = `<div class="ac-empty">Nobody by that name on the list. Try the last name.</div>`; $("#ac").removeAttribute("aria-activedescendant"); return; }
    list.innerHTML = items.map((p, i) =>
      `<div class="ac-item${S.used.has(p.id) ? " is-used" : ""}" role="option" id="ac${i}" data-i="${i}"><span>${EBKG.esc(p.name)}</span><span class="ac-meta">${S.used.has(p.id) ? "On the grid" : (p.pos && p.pos !== "NA" ? p.pos + ", " : "") + (p.min === p.max ? p.min : p.min + " to " + p.max)}</span></div>`
    ).join("");
    [...list.children].forEach((el) => {
      if (el.dataset.i == null) return;
      el.addEventListener("click", () => submitGuess(S.acItems[+el.dataset.i]));
    });
    list.scrollTop = 0; markAC(0);
  }

  function submitGuess(p) {
    if (S.active == null || S.over) return;
    if (S.used.has(p.id)) { $("#m-msg").textContent = `${p.name} is already on the grid. Pick another.`; return; }
    const idx = S.active;
    const r = S.rows[(idx / 3) | 0], c = S.cols[idx % 3];
    const ok = fits(p, r, c);
    if (ok) {
      S.cells[idx] = { pid: p.id, name: p.name, pos: p.pos, headshot: p.headshot || "" };
      S.used.add(p.id);
      S.score++;
      // this answer joins the community counts that set rarity
      try {
        if (window.EBKF)
          S.recPs.push(EBKF.recordGridAnswer(SPORT, S.date, idx, p).catch(() => {}));
      } catch (e) {}
      $("#score").textContent = S.score;
      if (S.score > S.best) { S.best = S.score; setBest(S.best); $("#best").textContent = S.best; }
    } else {
      S.cells[idx] = "dead";
    }
    S.lastIdx = idx;
    render();
    closeModal();          // after the squares are drawn again, so the next one can take the focus
    sfx(ok ? "fill" : "wrong");
    const more = view.told(idx, ok);
    flash(ok ? `${p.name} fits.${more}` : `${p.name} doesn’t fit that square.`, ok);
    consumeEntry();
  }

  function flash(msg, good) {
    const b = $("#banner"); b.textContent = msg; b.className = "banner " + (good ? "good" : "bad");
  }

  // the finished day in one sentence, and the streak it belongs to
  function doneLine(total) {
    let more = "";
    try { const c = window.EBKDaily && EBKDaily.card({ exclude: SPORT }).querySelector(".dc-lab-v"); if (c) more = " " + c.textContent; } catch (e) {}
    return `${S.score} of 9 filled, rarity score ${total} of 900. New grid in ${hoursToReset()}.${more}`;
  }

  function finish() {
    S.over = true;
    rtStop();
    sfx(S.score === 9 ? "best" : "over");
    ebkRecord(S.score);
    flash(S.score === 9 ? "All nine. Immaculate." : `That’s the board. ${S.score} of 9.`, S.score >= 5);
    $("#status-line").textContent = "Checking how rare your picks were.";
    render();
    view.done();
    const row = $("#end-row"); row.hidden = false; row.innerHTML = "";
    addBtn(row, "See the result", "primary", () => view.over(S.pts ? S.pts.reduce((a, b) => a + b, 0) : null));
    S.endAt = performance.now();
    finishDaily();
  }

  // Rarity scoring: a pick's "share" = its count / all answers for that cell.
  // Common picks (high share) score low; rare picks (low share) score high.
  //   points = max(5, 100 - share)   (correct squares only; misses score 0)
  // Total out of 900 — higher is better. Shares reflect today's picks so far.
  async function finishDaily() {
    const pts = Array(9).fill(0);
    // lock in "played today" before any network wait: closing the tab while the
    // community stats load must not leave an unfinished, replayable snapshot
    saveLocalPlay({ cells: serializeCells(), board: boardKeys(), score: S.score, done: true, ts: Date.now() });
    try {
      try { await Promise.allSettled(S.recPs); } catch (e) {}
      let stats = [];
      try { stats = (window.EBKF && await EBKF.gridStats(SPORT, S.date)) || []; } catch (e) {}
      const cellTotals = Array(9).fill(0), counts = {};
      for (const s of stats) {
        cellTotals[s.cell] = (cellTotals[s.cell] || 0) + (s.n || 0);
        counts[s.cell + "_" + s.pid] = (counts[s.cell + "_" + s.pid] || 0) + (s.n || 0);
      }
      for (let i = 0; i < 9; i++) {
        const c = S.cells[i];
        if (!c || c === "dead") continue;          // misses = 0 points
        let n = counts[i + "_" + c.pid] || 0, t = cellTotals[i] || 0;
        if (!n) { n = 1; t += 1; }                 // include our own (signed-out) pick
        const share = Math.max(1, Math.round((n / Math.max(t, 1)) * 100));
        pts[i] = Math.max(5, 100 - share);
      }
    } catch (e) {}
    S.pts = pts;
    const total = pts.reduce((a, b) => a + b, 0);
    render();
    // the last square is watched to the end before the result comes up
    view.later(Math.max(300, (S.score === 9 ? 3200 : 2300) - (performance.now() - S.endAt)), total);
    // save the finished play first: the daily card counts today's done grids
    // from these local records, so it would still read this one as unfinished
    const cells = serializeCells();
    saveLocalPlay({ cells, board: boardKeys(), score: S.score, rarity: total, pts, done: true, ts: Date.now() });
    try { window.EBKDaily && EBKDaily.markPlayed(S.date); } catch (e) {}
    $("#status-line").textContent = doneLine(total);
    try {
      if (window.EBKF)
        EBKF.saveGridPlay(SPORT, S.date, { cells, score: S.score, rarity: total, pts }).catch(() => {
          const el = $("#status-line");
          if (el) el.textContent += " It couldn’t be synced to the leaderboard.";
        });
    } catch (e) {}
  }

  // ---- spoiler-free share -----------------------------------------------
  // Emoji-only board: filled squares are green, misses white. No player names,
  // so a result can be pasted into a group chat without ruining the grid.
  function shareText(total) {
    const meta = window.EBK && EBK.sport ? EBK.sport(SPORT) : null;
    const name = meta ? meta.name : SPORT.toUpperCase();
    let board = "";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const cell = S.cells[r * 3 + c];
        board += cell && cell !== "dead" ? "\u{1F7E9}" : "⬜";
      }
      board += "\n";
    }
    // The streak is the only line in the share that gives a reader a reason to
    // be impressed and a reason to start one of their own. It is derived from
    // this browser's own completed days, so it is honest and needs no account.
    let streakLine = "";
    try {
      const st = window.EBKDaily && EBKDaily.streak();
      if (st && st.days > 1) streakLine = " · day " + st.days + " streak \u{1F525}";
    } catch (e) {}
    return "EBK Player Grid · " + name + " · " + S.date + "\n" +
           S.score + "/9" + (total != null ? " · " + total + "/900" : "") + streakLine + "\n\n" +
           board + "\nhttps://eliteballknowledge.web.app/" + SPORT +
           "/player-grid?utm_source=share";
  }

  function addBtn(row, label, kind, fn) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn-second"; b.textContent = label;
    b.addEventListener("click", fn); row.appendChild(b);
    EBKG.dress(row);
  }

  $("#ac").addEventListener("input", (e) => renderAC(e.target.value));
  $("#m-cancel").addEventListener("click", closeModal);
  $("#ac").addEventListener("keydown", (e) => {
    const open = !$("#ac-list").hidden && S.acItems.length;
    if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); markAC(acAt + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (open && !e.repeat) { view.keys(true); submitGuess(S.acItems[acAt]); } }
  });
  $("#ac-list").addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") e.preventDefault(); });      // the field keeps the caret
  $("#grid").addEventListener("pointerdown", () => view.keys(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

  load();
})();
