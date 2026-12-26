/* EBK · Career Path — all clues shown from the start; name the player.
   Sport-aware via <body data-sport>. The rules, the clock and the bests are here; what you see is
   `view` below, games-v2.js (window.EBKG) and /css/games-v2.css. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  let dice = Math.random;               // a round's own dice (EBKQuiz.climb), so a friend's link brings the same names in the same places
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (dice() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const take = (a) => a.splice((dice() * a.length) | 0, 1)[0];
  // reveal-sized photo (raw headshots are up to 600px / several MB)
  const photo = (url) => EBKG.photo(url, 160);

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);
  const BEST_KEY = SPORT === "nfl" ? "ebk_careerpath_best_v2" : "ebk_careerpath_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=0e209355"; document.head.appendChild(s); } })();
  const ebkRecord = (score) => { try { window.EBKF && EBKF.recordScore(SPORT, "career-path", score); } catch (e) {} };
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };
  const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Premier League" }[SPORT];
  const ROUND_MS = 12000;               // per-round clock; timeout ends the run

  // ---- round timer ----
  let rtTO = null, rtTick = null;
  function rtStart() {
    clearTimeout(rtTO); clearInterval(rtTick);
    const t0 = performance.now();
    view.clock(0);
    rtTick = setInterval(() => { if (!S.solved) view.clock(Math.min(1, (performance.now() - t0) / ROUND_MS)); }, 100);
    rtTO = setTimeout(timeUp, ROUND_MS);
  }
  function rtStop() {
    clearTimeout(rtTO); clearInterval(rtTick);
  }

  function timeUp() {
    if (S.solved) return;
    S.solved = true;
    S.wrongId = null;
    rtStop();
    sfx("timeout");
    ebkRecord(S.score);
    render();                                  // disables options, highlights answer
    const banner = $("#banner");
    banner.textContent = "Time's up. Run over.";
    banner.className = "banner bad";
    view.clock(1);
    showReveal(S.mystery);
    view.told("time");
    addBtn("New run", "primary", newRun);
    endSoon();
  }

  // the end of the route stays up for a moment (a tap or a key cuts it short), then the result takes the page
  let endTO = 0, toldAt = 0;
  function endSoon() {
    const m = S.mystery;
    toldAt = performance.now();
    clearTimeout(endTO);
    endTO = setTimeout(() => { if (S.solved && S.mystery === m) view.over(m); }, 1900);
  }

  // cache the reveal photo so it never pops in late
  function preloadImg(src, ms = 1800) {
    return new Promise((resolve) => {
      if (!src) return resolve();
      const img = new Image(); if (/mlbstatic/.test(src)) img.crossOrigin = "anonymous";      // the same request as EBKG.face makes
      const done = () => { clearTimeout(to); resolve(); };
      const to = setTimeout(done, ms);
      img.onload = done; img.onerror = done;
      img.src = src;
    });
  }

  const CFG = {
    nfl: {
      seasonFmt: (y) => String(y),
      facts: ["position", "draft", "college", "career", "teampath"],
      posNames: {
        QB: "Quarterback", RB: "Running Back", FB: "Fullback", HB: "Running Back",
        WR: "Wide Receiver", TE: "Tight End",
        DE: "Defensive End", DT: "Defensive Tackle", NT: "Nose Tackle", DL: "Defensive Lineman", EDGE: "Edge Rusher",
        LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker", MLB: "Middle Linebacker",
        CB: "Cornerback", S: "Safety", FS: "Free Safety", SS: "Strong Safety", DB: "Defensive Back",
      },
      notable: [["fantasy_points_ppr", 60], ["passing_yards", 1200], ["rushing_yards", 450],
                ["receiving_yards", 450], ["def_sacks", 5], ["tackles", 75],
                ["def_interceptions", 3], ["def_fumbles_forced", 3], ["def_pass_defended", 12]],
    },
    nba: {
      seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      facts: ["position", "career", "teampath"],
      posNames: { PG: "Guard", SG: "Guard", G: "Guard", SF: "Forward", PF: "Forward", F: "Forward", C: "Center" },
      notable: [["ppg", 10], ["pts", 500], ["rpg", 6], ["apg", 4]],
    },
    mlb: {
      seasonFmt: (y) => String(y),
      facts: ["position", "career", "teampath"],
      posNames: { P: "Pitcher", C: "Catcher", "1B": "First Base", "2B": "Second Base",
                  "3B": "Third Base", SS: "Shortstop", OF: "Outfield", DH: "Designated Hitter" },
      notable: [["hr", 12], ["hits", 120], ["rbi", 60], ["runs", 60], ["sb", 20],
                ["w", 8], ["k", 100], ["sv", 10]],
    },
    nhl: {
      seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      facts: ["position", "career", "teampath"],
      posNames: { C: "Center", L: "Left Wing", R: "Right Wing", D: "Defense", G: "Goalie", F: "Forward" },
      notable: [["pts", 30], ["g", 15], ["a", 20], ["w", 15], ["sv", 600], ["so", 3]],
    },
    cfb: {
      seasonFmt: (y) => String(y),
      facts: ["position", "career", "teampath"],
      posNames: { QB: "Quarterback", RB: "Running Back", FB: "Fullback", WR: "Wide Receiver",
                  TE: "Tight End", DL: "Defensive Line", DE: "Defensive End", DT: "Defensive Tackle",
                  LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker",
                  CB: "Cornerback", S: "Safety", SS: "Strong Safety", FS: "Free Safety",
                  DB: "Defensive Back", ATH: "Athlete" },
      notable: [["pyd", 1500], ["ptd", 12], ["ryd", 600], ["rtd", 8], ["recyd", 600],
                ["rec", 40], ["rectd", 6], ["tkl", 60], ["sk", 6]],
    },
    soccer: {
      seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      facts: ["position", "career", "teampath"],
      posNames: { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" },
      notable: [["goals", 3], ["assists", 3], ["minutes", 1500], ["saves", 40], ["pts", 80], ["cs", 8]],
    },
  }[SPORT];

  const getBest = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } };
  const setBest = (v) => { try { localStorage.setItem(BEST_KEY, v); } catch {} };
  const isNotable = (s) => CFG.notable.some(([k, thr]) => (s[k] || 0) >= thr);
  // star season = double a notability bar in anything (a year people remember)
  const isStar = (s) => CFG.notable.some(([k, thr]) => (s[k] || 0) >= thr * 2);
  const posName = (p) => CFG.posNames[p] || (p === "NA" ? "" : p);     // some rows carry no position

  const S = {
    careers: new Map(), pool: [], colleges: {},
    mystery: null, options: [],
    score: 0, best: 0, locked: false,
  };

  // ---- everything drawn ----
  // The career is a route on the ground: a stop for every club, in order, and the player at the end of it.
  // The ball travels the route in exactly the time of the round clock; when it arrives, time is up.
  const view = (() => {
    const K = window.EBKG, app = $("#app"), ball = $("#ball"), man = $("#man"), game = $("#game");
    const CAMS = {
      nba: [[[0, 9, 1.0], [0, -1.27, -11], 0.86], [[0, 12, 0.95], [0, -3.44, -11], 0.92]],
      nhl: [[[0, 9, -0.3], [0, -2.75, -11], 0.86], [[0, 12, 0], [0, -5.28, -11], 0.92]],
      nfl: [[[0, 7.5, 4], [0, -0.6, -11], 0.9], [[0, 10, 4.6], [0, -1.6, -11], 1.0]],
      cfb: [[[0, 7.5, 4], [0, -0.6, -11], 0.9], [[0, 10, 4.6], [0, -1.6, -11], 1.0]],
      mlb: [[[0, 9, 1.8], [0, -2.23, -11], 0.86], [[0, 12, 3.45], [0, -3.99, -11], 0.92]],
      soccer: [[[0, 9, 3.0], [0, -0.25, -11], 0.86], [[0, 12, 4.95], [0, -1.65, -11], 0.92]],
    }[SPORT];
    let live = null; const lit = new Promise((r) => { live = r; }), cap = new Promise((r) => setTimeout(r, 1600));   // counted from here, while the data loads
    const SHIFT = [0, 0], tallNow = () => innerWidth / innerHeight < 0.85;
    const G = K.stage($("#ground"), SPORT, { cams: { cp: CAMS }, bare: true, camera: "cp", app, ball: false, tee: false, shift: SHIFT, ready: () => { live(); }, layout: () => { if (path.length) lay(); } });
    G.floor.on("land", () => G.floor.ball.hide());
    const OK = SPORT === "nhl" ? "#128a57" : SPORT === "nba" ? K.GREEN : "#45d45c";      // the lamps outdoors turn the site's green to blue
    let path = [], len = 0, seen = 0, stops = [], roll = null, t0 = 0, how = "", best = 0, ats = [], R = [];

    /* where the stops stand: rows that wind down the ground, the last one running into the player */
    function lay() {
      const route = $(".cp-route"); if (!route || !route.offsetParent) return; /* hidden under the result: the next round lays it out */ stops = [...route.children];
      const g = game.getBoundingClientRect(), a = route.getBoundingClientRect(), m = man.getBoundingClientRect(), n = stops.length, W = a.width, H = a.height, tall = G.tall();
      const free = m.left - a.left - (tall ? 6 : 26), cell = tall ? (n > 8 ? 84 : 104) : n > 8 ? 142 : 176, minRow = tall ? 66 : 104;
      const want = n === 1 ? 1 : n <= 4 ? 2 : n <= 8 ? 3 : n <= 13 ? 4 : 5;
      let rows = [];
      for (let r = Math.min(want, Math.floor(H / minRow)) || 1; r < 9; r++) {
        const h = H / r, cap = []; let sum = 0;
        for (let i = 0; i < r; i++) { const low = a.top + h * (i + 1) > m.top + (tall ? 8 : 30); cap[i] = { w: low ? free : W, n: Math.max(1, Math.floor((low ? free : W) / cell)) }; sum += cap[i].n; }
        if (sum < n && h > minRow * 0.8) continue;
        // share the clubs out over the rows, fullest rows last trimmed first
        rows = cap.map((c) => ({ w: c.w, n: 0, max: c.n })); let left = n;
        while (left > 0) { let k = 0, bestFill = Infinity; rows.forEach((q, i) => { const f = q.n / q.max; if (f < bestFill) { bestFill = f; k = i; } }); rows[k].n++; left--; }
        break;
      }
      rows = rows.filter((q) => q.n); const h = H / rows.length, last = rows.length - 1, size = tall ? [68, 58, 50, 44, 40, 36] : [132, 112, 92, 78, 66, 60]; let k = 0;
      const big = Math.min(size[Math.min(5, n <= 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : n <= 13 ? 4 : 5)], h * 0.62);
      route.style.setProperty("--s", big + "px"); route.style.setProperty("--w", (tall ? cell - 6 : cell - 10) + "px");
      R = rows.flatMap((q, i) => { const back = (last - i) % 2 === 1, out = [], step = q.w / q.n; for (let j = 0; j < q.n; j++) { let x = step * (j + 0.5); if (q.n === 1) x = q.w * (back ? 0.66 : n === 1 ? 0.36 : 0.3); if (back && q.n > 1) x = q.w - x; const s = stops[k++]; const y = h * (i + (tall ? 0.36 : 0.4)) + (q.n > 1 ? Math.sin(j * 1.9 + i) * h * 0.05 : 0); s.style.left = x + "px"; s.style.top = y + "px"; out.push([a.left - g.left + x, a.top - g.top + y]); } return out; });
      const first = R[0], dir = R[1] ? Math.sign(R[1][0] - first[0]) || 1 : 1, off = big * 0.95;
      const end = [m.left - g.left + m.width * (tall ? 0.02 : 0.08), m.bottom - g.top - m.height * (tall ? 0.16 : 0.12)];
      const pts = [[Math.max(6, Math.min(g.width - 6, first[0] - dir * off)), first[1]], ...R, end];
      path = []; ats = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, steps = 14; if (i) ats.push(path.length);
        for (let j = 0; j < steps; j++) { const t = j / steps, q = (u) => 0.5 * (2 * p1[u] + (p2[u] - p0[u]) * t + (2 * p0[u] - 5 * p1[u] + 4 * p2[u] - p3[u]) * t * t + (3 * p1[u] - p0[u] - 3 * p2[u] + p3[u]) * t * t * t); path.push([q(0), q(1)]); }
      }
      path.push(end); len = 0; path.forEach((p, i) => { if (i) len += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); p[2] = len; });
      size1(); go(); paint();
    }
    function size1() {
      let w = G.tall() ? 34 : 52;
      G.at("cp", (pick, project) => { const mid = path[path.length >> 1], z = pick(mid[0], mid[1]); if (!z) return; const r = G.floor.F.S.ballR, p = project([z[0], r, z[1]]), e = project([z[0] + r, r, z[1]]); w = Math.max(G.tall() ? 34 : 46, Math.min(72, 2 * (e.x - p.x))); });
      ball.style.width = w + "px";
    }
    // the ball rolls at an even pace; without motion it steps from second to second
    function go() {
      if (roll) roll.cancel(); if (!ball.animate) return; const w = parseFloat(ball.style.width), turn = SPORT === "nhl" ? 0.4 : 1;
      const fr = path.map((p, i) => ({ offset: p[2] / len, transform: `translate(${p[0] - w / 2}px, ${p[1] - w * 0.62}px) rotate(${(p[0] - path[0][0]) / w * 115 * turn}deg)` }));
      roll = ball.animate(fr, { duration: ROUND_MS, fill: "both", easing: K.moves() ? "linear" : "steps(12)" }); roll.currentTime = how ? Math.min(ROUND_MS, seen * ROUND_MS) : performance.now() - t0; if (how) roll.pause();
    }
    const upto = (k) => { let i = 0; while (i < path.length - 1 && path[i][2] < k * len) i++; return i; };

    function paint() {
      const tall = G.tall();
      G.paint("cp", tall && innerHeight <= 720 ? [] : [...document.querySelectorAll(".cp-hud b, .cp-hud span")], (pick, project, grow) => {
        const P = path.map((p) => pick(p[0], p[1])), D = stops.map((s, i) => { const big = parseFloat(s.parentNode.style.getPropertyValue("--s")), a = pick(R[i][0], R[i][1]), b = pick(R[i][0] + big * 0.66, R[i][1]); return a && b ? [a[0], a[1], b[0] - a[0]] : null; });
        P.forEach((p) => p && (grow(p[0] - 0.5, p[1] - 0.5), grow(p[0] + 0.5, p[1] + 0.5))); D.forEach((d) => d && (grow(d[0] - d[2] * 1.2, d[1] - d[2] * 1.2), grow(d[0] + d[2] * 1.2, d[1] + d[2] * 1.2)));
        const done = how === "right" ? P.length - 1 : upto(seen), w = tall ? 0.13 : 0.12, ink = G.ice ? K.NAVY : K.CREAM, under = G.ice ? "rgba(255,255,255,.85)" : K.INK, ahead = how === "right" || how === "time" ? ink : seen > 0.74 ? "#ffb648" : ink, passed = ats.filter((i) => i <= done).length;
        return (c, X, Z, q) => {
          const line = (i, j) => { c.beginPath(); let on = false; for (let k = i; k <= j; k++) { const p = P[k]; if (!p) { on = false; continue; } on ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1])); on = true; } c.stroke(); };
          c.lineCap = "butt"; c.lineJoin = "round";
          // still to come: dashes. behind the ball: a solid line
          [[w + 0.1, under], [w, ahead]].forEach(([lw, col]) => { c.setLineDash([0.42 * q, 0.3 * q]); c.lineWidth = lw * q; c.strokeStyle = col; line(done, P.length - 1); });
          c.setLineDash([]); c.lineCap = "round"; [[w * 1.35 + 0.12, under], [w * 1.35, how === "right" ? OK : ink]].forEach(([lw, col]) => { c.lineWidth = lw * q; c.strokeStyle = col; if (done > 0) line(0, done); });
          // each club stands on its own spot
          D.forEach((d, i) => { if (!d) return; const got = i < passed; c.fillStyle = under; c.beginPath(); c.arc(X(d[0]), Z(d[1]), d[2] * 1.14 * q, 0, 7); c.fill(); c.fillStyle = got && how === "right" ? OK : G.ice ? K.NAVY : got ? K.CREAM : "#8b8b7c"; c.beginPath(); c.arc(X(d[0]), Z(d[1]), d[2] * 1.05 * q, 0, 7); c.fill(); c.fillStyle = "#f7f3e8"; c.beginPath(); c.arc(X(d[0]), Z(d[1]), d[2] * 0.93 * q, 0, 7); c.fill(); });
        };
      });
      // no WebGL: the same route as a drawing over the still
      let svg = $("#route2d");
      if (!G.live) {
        if (!svg) { svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.id = "route2d"; svg.setAttribute("aria-hidden", "true"); game.prepend(svg); }
        const done = how === "right" ? path.length - 1 : upto(seen), d = (i, j) => path.slice(i, j + 1).map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
        svg.innerHTML = `<path class="u" d="${d(0, path.length - 1)}"/><path class="a${seen > 0.74 && !how ? " low" : ""}" d="${d(done, path.length - 1)}"/><path class="b${how === "right" ? " ok" : ""}" d="${d(0, done)}"/>`;
      } else if (svg) svg.remove();
    }

    // the ball leaves the route and goes for goal from where it is
    function off(act) {
      if (!roll) { G.floor.play(act); return; }
      const F = G.floor.F, b = G.floor._b, g = $("#ground").getBoundingClientRect(), r = ball.getBoundingClientRect(); roll.pause();
      if (!G.live || !F || !b) { G.floor.ball.show(); G.floor.play(act); ball.hidden = act === "right"; return; }
      const p = G.at("cp", (pick) => pick(r.left + r.width / 2 - g.left, r.top + r.height * 0.62 - g.top));
      ball.hidden = true; G.floor.ball.show(); if (p) { b.mode = "rest"; b.goTo = null; b.p[0] = p[0]; b.p[1] = F.S.ballR; b.p[2] = p[1]; } G.floor.play(act);
    }
    return {
      G, paint,
      ready: () => Promise.race([lit, cap]),
      run() { best = S.best; G.floor.heat(0); if (window.EBKFX) try { EBKFX.streak(0, { scene: true, silent: true }); } catch (e) {} },
      facts(f) {
        const el = $("#facts"), stop = (x) => `<li class="cp-stop${x.cls || ""}">${x.logo ? `<img src="${x.logo}" alt="" onerror="this.remove()" />` : `<i aria-hidden="true">${K.esc((x.name || "?").charAt(0))}</i>`}<span class="cp-n">${K.esc(x.name)}</span></li>`;
        el.innerHTML = `<div class="cp-notes"><h1>Whose career is this?</h1><p class="cp-pos">${K.esc(f.pos)}</p><p class="cp-span"><span>${f.from}</span>${f.to ? ` to <span>${f.to}</span>` : ""}</p><p class="cp-len">${f.seasons}</p>${f.draft ? `<p class="cp-draft">${f.draft}</p>` : ""}</div><ol class="cp-route" aria-label="The clubs, in order">${f.stops.map(stop).join("")}</ol>`;
      },
      wait() {
        this.facts({ pos: "", from: "", to: "", seasons: "", draft: "", stops: [{}, {}, {}, {}, {}].map(() => ({ name: "" })) }); $(".cp-route").setAttribute("aria-hidden", "true");
        app.classList.add("is-start"); game.hidden = false; how = "wait"; seen = 0; ball.hidden = false; G.floor.ball.hide(); lay();
      },
      round() {
        if (app.classList.contains("dp-over")) { app.classList.remove("dp-over"); const o = $("#over"); o.hidden = true; if (o._rz) { o._rz.destroy(); o._rz = null; } const nr = $("#next-row"); if (nr && !nr.classList.contains("cp-next")) { nr.id = ""; $(".cp-next").id = "next-row"; } }
        game.hidden = false; how = ""; seen = 0; t0 = performance.now(); app.classList.remove("is-told", "is-low"); ball.hidden = false; G.floor.ball.hide(); G.floor.light(1); lay();
        if (K.moves() && !document.hidden) stops.forEach((s, i) => { if (s.animate) s.firstElementChild.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 200, delay: Math.min(i * 28, 260), fill: "backwards", easing: "cubic-bezier(.2,1.4,.4,1)" }); });
      },
      clock(k) {
        const n = Math.ceil(ROUND_MS / 1000 * (1 - k)), was = Math.ceil(ROUND_MS / 1000 * (1 - seen)), p0 = ats.filter((i) => i <= upto(seen)).length; seen = k; if (!path.length) return;
        const p1 = ats.filter((i) => i <= upto(seen)).length;
        if (p1 > p0 && K.moves() && stops[p1 - 1]) stops[p1 - 1].firstElementChild.animate([{ transform: "none" }, { transform: "translateY(-16%) scale(1.14)", offset: 0.35 }, { transform: "none" }], { duration: 320, easing: "ease-out" });
        if (n !== was || !k) { if (n && n <= 3 && k) sfx("click"); app.classList.toggle("is-low", n <= 3); G.floor.light(1 - 0.35 * k * k); }
        if (n !== was || p1 > p0) paint();
      },
      told(h) {
        how = h; app.classList.add("is-told"); app.classList.remove("is-low"); off(h === "right" ? "right" : "wrong");
        const right = h === "right";
        if (window.EBKFX) try { EBKFX[right ? "right" : "wrong"](null, { silent: true }); if (right) EBKFX.streak(S.score, { scene: true, silent: true }); } catch (e) {}
        if (right) G.floor.heat(S.score >= 10 ? 5 : S.score >= 7 ? 4 : S.score >= 5 ? 3 : S.score >= 3 ? 2 : 1);
        paint();
        if (K.moves() && man.animate && !document.hidden) man.animate([{ transform: "scale(.92)" }, { transform: "scale(1.05)", offset: 0.5 }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      },
      over(c) {
        app.classList.add("dp-over"); game.hidden = true; $("#over").hidden = false; 
        const r = K.result($("#over"), {
          game: "career-path", sport: SPORT, score: S.score, max: null, best: S.best, isBest: S.score > best, prev: best || undefined, unit: "in a row", onReplay: () => { $(".cp-next").id = "next-row"; newRun(); },
          ...duel.end(S.score, (S.said ? "It was " : "Time ran out. It was ") + c.name.replace(/\.$/, "") + "."),
        });
        const d = document.createElement("div"); d.className = "hl-last";
        d.innerHTML = `<p class="sl-was">${CFG.seasonFmt(c.min)}${c.max !== c.min ? " to " + CFG.seasonFmt(c.max) : ""}.${S.said ? " You said " + K.esc(S.said.replace(/\.$/, "")) + "." : ""}</p>`;
        r.el.querySelector(".rz-say").appendChild(d);
        $(".cp-next").id = ""; r.el.querySelector(".rz-next").id = "next-row";
        const a = document.createElement("a"); a.className = "link-quiet"; a.href = "/" + SPORT; a.textContent = "All " + NAME + " games"; r.el.querySelector(".rz-more").insertBefore(a, r.el.querySelector(".rz-save"));
      },
    };
  })();

  async function load() {
    // college logos (NFL) download alongside the dataset, not after it
    const collP = CFG.facts.includes("college")
      ? fetch("/data/colleges.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : null;
    try {
      const early = EBKD.loadCareer(SPORT), res = await fetch(DATA_URL);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await EBKD.unpack(res);
      // pre-window seasons of the same players, so a career starts at his real debut
      EBKD.mergeCareer(data, await early);
      const people = data.people || {};
      if (collP) S.colleges = (await collP) || {};

      for (const p of data.players) {
        if (!p.id) continue;
        let c = S.careers.get(p.id);
        if (!c) {
          const bio = people[p.id] || {};
          c = { id: p.id, name: p.name, pos: p.pos, headshot: p.headshot,
                college: bio.college || "", dy: bio.draftYear, dr: bio.draftRound,
                dp: bio.draftPick, dt: bio.draftTeam || "", years: new Map(), notable: false };
          S.careers.set(p.id, c);
        }
        c.years.set(p.season, seasonTeams(p));
        if (p.headshot && !c.headshot) c.headshot = p.headshot;
        if (isNotable(p.stats)) c.nSeasons = (c.nSeasons || 0) + 1;
        if (isStar(p.stats)) c.star = true;
      }
      await EBKD.rest();
      for (const c of S.careers.values()) {
        // household-name filter: at least one star season, or a multi-year
        // run of notable ones — no one-week wonders as the mystery player
        if (!(c.star || (c.nSeasons || 0) >= 3)) continue;
        const yrs = [...c.years.keys()].sort((a, b) => a - b);
        c.min = yrs[0]; c.max = yrs[yrs.length - 1]; c.count = yrs.length;
        c.path = teamPath(yrs, c.years, (t) => LEAGUE.keyOf(t));
        S.pool.push(c);
      }
      await EBKD.rest();
      S.place = EBKQuiz.fameOf(data.players, CFG.notable);

      S.best = getBest();
      $("#best").textContent = S.best;
      await view.ready();
      $("#loading").hidden = true;
      // a route without a single club on it, and the ball standing at its start: nothing counts before the player starts
      view.wait();
      EBKG.start($(".cp-side"), duel.open({ rule: "Every club of one career, in order. Name the player before the ball reaches them: twelve seconds, and one miss ends the run.", same: "The same careers in the same order: twelve seconds each, and one miss ends it.", go: "Roll the ball", stub: "12 sec" }), () => {
        $("#app").classList.remove("is-start");
        try { window.EBKA && EBKA.send("start"); } catch (e) {}
        newRun(); EBKG.focus($(".cp-notes h1"));
      });
    } catch (e) {
      S.careers.clear(); S.pool.length = 0;
      const band = $("#loading");
      band.hidden = false;
      EBKG.fail(band, "The route didn’t load.", load);
    }
  }

  // every club a player suited up for that season (p.teams lists traded
  // players' stints), not just the primary one
  const seasonTeams = (p) => (p.teams ? (p.teams.includes(p.team) ? p.teams : p.teams.concat(p.team)) : [p.team]);
  // Team path, oldest club first. Every builder lists a season's stints in
  // date order (NFL by week, NBA by game date, MLB by stint, NHL as the API
  // gives them), so only repeated consecutive clubs need collapsing.
  function teamPath(yrs, years, keyOf) {
    const path = [];
    for (const y of yrs)
      for (const k of years.get(y).map(keyOf)) if (path[path.length - 1] !== k) path.push(k);
    return path;
  }

  // every clue of the old fact list, as one object for the ground to lay out
  function facts(c) {
    // the clubs under the names they had in the years played (club-eras.js); without it, today's names
    const E = window.EBKEras, stops = E ? E.stays(SPORT, LEAGUE, [...c.years.keys()].sort((a, b) => a - b), c.years) : c.path.map((k) => ({ logo: LEAGUE.logo(k), name: LEAGUE.name(k) }));
    if (CFG.facts.includes("college")) stops.unshift({ logo: S.colleges[c.college], name: c.college || "College unknown", cls: " cp-college" });
    return {
      pos: posName(c.pos), stops,
      from: CFG.seasonFmt(c.min), to: c.max !== c.min ? CFG.seasonFmt(c.max) : "",
      seasons: c.count + " season" + (c.count > 1 ? "s" : ""),
      draft: !CFG.facts.includes("draft") ? "" : c.dy
        ? `<span>${c.dy} draft, round ${c.dr || "?"}, pick ${c.dp || "?"}</span>${c.dt ? `<span class="cp-dt">${E ? E.name(SPORT, LEAGUE, c.dt, c.dy) : LEAGUE.name(c.dt)}</span>` : ""}`
        : "Undrafted",
    };
  }

  // the rounds of one seed: known players first, then rarer ones
  function deal(seed) {
    const run = EBKQuiz.climb(S.pool, S.place, seed, "cp");
    return { next() { const r = run.next(); dice = r.rnd; const options = pickOptions(r.at, r.near); return { at: r.at, who: r.at.name, options, sign: r.at.id + r.at.path.join() + options.map((o) => o.id).join() }; } };
  }
  const duel = EBKG.runs({ key: "cp", path: "career-path", title: "Career Path", sport: SPORT, name: NAME, best: $("#best"), deal });

  function pickOptions(c, near) {
    let cand = S.pool.filter((o) => o.id !== c.id && o.name !== c.name && near(o.id) && o.max >= c.min - 8 && o.min <= c.max + 8);
    if (cand.length < 6) cand = S.pool.filter((o) => o.id !== c.id && o.name !== c.name && o.max >= c.min - 8 && o.min <= c.max + 8);
    if (cand.length < 6) cand = S.pool.filter((o) => o.id !== c.id && o.name !== c.name);
    const byPos = {};
    cand.forEach((o) => { (byPos[o.pos] = byPos[o.pos] || []).push(o); });
    const picks = [];
    if (byPos[c.pos] && byPos[c.pos].length) picks.push(take(byPos[c.pos]));
    else { const sp = S.pool.filter((o) => o.id !== c.id && o.name !== c.name && o.pos === c.pos); if (sp.length) picks.push(take(sp)); }
    for (const p of shuffle(Object.keys(byPos).filter((p) => p !== c.pos))) {
      if (picks.length >= 3) break;
      if (byPos[p].length) picks.push(take(byPos[p]));
    }
    const rest = cand.filter((o) => !picks.includes(o));
    while (picks.length < 3 && rest.length) picks.push(take(rest));
    const opts = picks.map((o) => ({ id: o.id, name: o.name }));
    opts.push({ id: c.id, name: c.name });
    return shuffle(opts);
  }

  function newRun() { S.score = 0; view.run(); S.run = duel.begin(S.best); $("#score").textContent = 0; nextRound(); }

  let bornAt = 0;
  function nextRound() {
    bornAt = performance.now();          // it came up under a tap: Start, Next or Play again
    clearTimeout(endTO);
    const r = S.run.next(); S.mystery = r.at; S.options = r.options;
    S.solved = false;
    S.wrongId = null; S.said = "";
    $("#banner").textContent = ""; $("#banner").className = "banner";
    $("#reveal").hidden = true;
    $("#next-row").hidden = true; $("#next-row").innerHTML = "";
    preloadImg(photo(S.mystery.headshot));           // reveal photo, ahead of time
    view.facts(facts(S.mystery));
    render();
    view.round();
    rtStart();
  }

  function render() {
    const ol = $("#options");
    ol.innerHTML = "";
    S.options.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "answer pick";
      b.innerHTML = `<span class="lb">${EBKG.esc(o.name)}</span>`;
      if (S.solved) {
        b.disabled = true;
        if (o.id === S.mystery.id) b.classList.add("is-right");
        else if (o.id === S.wrongId) b.classList.add("is-wrong");
      } else {
        b.addEventListener("click", (e) => { e.stopPropagation(); if (performance.now() - bornAt > 280) guess(o.id); });   // the second tap of a double tap is not an answer
      }
      ol.appendChild(b);
    });
    EBKG.dress(ol);
  }

  function guess(id) {
    if (S.solved) return;
    S.solved = true;
    rtStop();
    const c = S.mystery;
    const correct = id === c.id;
    S.wrongId = correct ? null : id; S.said = (S.options.find((o) => o.id === id) || {}).name || "";
    render();
    sfx(correct ? "correct" : "wrong");
    const banner = $("#banner");
    if (correct) {
      S.score += 1;
      $("#score").textContent = S.score;
      if (S.score > S.best) { S.best = S.score; setBest(S.best); }
      banner.textContent = duel.right(S.score, S.best); banner.className = "banner good";
      showReveal(c); view.told("right");
      addBtn("Next player", "primary", nextRound); toldAt = performance.now();
    } else {
      ebkRecord(S.score);
      banner.textContent = "Wrong!"; banner.className = "banner bad";
      showReveal(c); view.told("wrong");
      addBtn("New run", "primary", newRun);
      endSoon();
    }
  }

  function showReveal(c) {
    const r = $("#reveal");
    r.innerHTML = `<img alt="" /><div class="cp-plate"><p class="pr-name">${EBKG.esc(c.name)}</p><p class="pr-meta">${CFG.seasonFmt(c.min)}${c.max !== c.min ? " to " + CFG.seasonFmt(c.max) : ""}</p></div>`;
    r.classList.toggle("is-long", c.name.length > 17);
    EBKG.face($("img", r), photo(c.headshot));
    r.hidden = false;
  }

  function addBtn(label, kind, fn) {
    const row = $("#next-row"); row.hidden = false;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-second"; b.textContent = label;
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); }); row.appendChild(b);
    EBKG.dress(row);
    if (matchMedia("(pointer: fine)").matches) b.focus({ preventScroll: true });
  }

  // quick hands: 1 to 4 answer, and once a career is told any tap or key moves on
  const app0 = $("#app");
  function goOn() {
    if (!S.solved || app0.classList.contains("dp-over") || performance.now() - toldAt < 280) return;
    if ($("#banner").classList.contains("good")) nextRound(); else { clearTimeout(endTO); view.over(S.mystery); }
  }
  $("#game").addEventListener("click", (e) => { if (!e.target.closest("a")) goOn(); });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $("#game").hidden || app0.classList.contains("is-start") || document.documentElement.classList.contains("menu-open") || (e.target.closest && e.target.closest("input, textarea, select, .ebk-modal-back"))) return;
    const k = "1234".indexOf(e.key);
    if (!S.solved && k >= 0 && e.key.length === 1) { e.preventDefault(); $("#options").children[k].click(); }
    else if (S.solved && /^(Enter| |ArrowRight|[1-4])$/.test(e.key) && !(e.target.closest && e.target.closest("a, button") && !e.target.closest("#game"))) { e.preventDefault(); goOn(); }
  });

  load();
})();
