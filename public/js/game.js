/* EBK · Higher or Lower. The rules, the clock, the pools and the bests are here; everything you see
   goes through `view` below, games-v2.js (window.EBKG) and /css/games-v2.css: two player-seasons stand
   on the ground, their numbers are painted in front of them, and the ball is the answer.
   Every run is dealt from a seed (EBKQuiz.hlRun), so a finished one can be sent as ?vs=code: the friend meets the same
   players in the same order. A run you have already had is never dealt to you twice. */
(() => {
  "use strict";

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL; // team logo/name helper
  const DATA_URL = EBKD.dataUrl(SPORT);
  const BEST_KEY = SPORT === "nfl" ? "ebk_best" : "ebk_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=0e209355"; document.head.appendChild(s); } })();
  const ebkRecord = (score) => { try { window.EBKF && EBKF.recordScore(SPORT, "higher-lower", score); } catch (e) {} };
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };
  const REVEAL_PAUSE = 1100;            // ms to admire the reveal before advancing
  const TIME_LIMIT = 7000;              // ms to make each higher/lower guess
  const $ = (sel, root = document) => root.querySelector(sel);

  const state = {
    data: null,
    category: null,   // {key,label,min,decimals,icon}
    pool: [],
    anchor: null,
    challenger: null,
    streak: 0,
    best: 0,
    locked: false,
    vs: null,         // a friend's run to beat: {seed, key, streak, fell} (EBKQuiz.readHl)
    run: 0,           // bumped on every start / quit; stale timers check it
  };

  // ---- a friend's run ---------------------------------------------------------

  const Q = window.EBKQuiz, vsAsked = new URLSearchParams(location.search).get("vs");
  let dare = null, dareSaid = "";        // the run a link asks for, until it is taken or turned down
  // runs this device has had: {"seed-stat": calls right}
  const SEEN_KEY = "ebk_hl_seen_" + SPORT;
  const seenRuns = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } };
  function markSeen() {
    const all = seenRuns(), k = state.seed + "-" + state.category.key; delete all[k]; all[k] = state.streak;
    const keys = Object.keys(all); keys.slice(0, Math.max(0, keys.length - 60)).forEach((x) => delete all[x]);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(all)); } catch { /* ignore */ }
  }
  const catOf = (key) => state.data.categories.find((c) => c.key === key);
  const poolOf = (cat) => state.data.players.filter((p) => EBKD.hlEligible(p, cat.key, cat.label, SPORT));
  function readDare() {
    const r = Q.readHl(vsAsked, (key) => { const c = catOf(key); return c ? poolOf(c) : null; });
    if (!r || r.stale) { dareSaid = "The players behind that link have changed since it was sent, so pick a stat and start fresh."; return; }
    const mine = seenRuns()[r.seed + "-" + r.key];
    if (mine == null) dare = r;
    else dareSaid = mine === r.streak ? `You got ${mine} in a row on that link. Send it to a friend, or start a new run.` : `You have already met those players: they got ${r.streak}, you got ${mine}. Start a new run and send it back.`;
  }
  // the opening screen for somebody who came by link: their stat alone on the ground, their number to beat
  function dressBand() {
    const band = $("#start-band"), say = band.querySelector(".dp-say"), any = $("#any-btn"), lab = any.querySelector(".lb") || any;
    if (!band._own) band._own = { h: say.querySelector("h1").textContent, p: say.querySelector("p").innerHTML, go: lab.textContent };
    const cat = dare && catOf(dare.key), o = band._own;
    $("#app").classList.toggle("hl-dare", !!dare);
    say.querySelector("h1").textContent = dare ? (dare.streak ? `Your friend got ${dare.streak} in a row. Beat it.` : "Your friend went out on the first call.") : o.h;
    if (dare) say.querySelector("p").textContent = `${cat.label}: the same players in the same order. Seven seconds a call, and one miss ends it.`; else say.querySelector("p").innerHTML = o.p;
    lab.textContent = dare ? "Take them on" : o.go;
    let own = $("#own-btn");
    if (dare && !own) {
      own = Object.assign(document.createElement("button"), { type: "button", id: "own-btn", className: "link-quiet", textContent: "Pick my own stat" });
      own.addEventListener("click", (e) => { e.stopPropagation(); dare = null; buildCategoryGrid(); $(".spot").focus({ preventScroll: true }); });
      any.after(own);
    } else if (!dare && own) own.remove();
  }

  // ---- utilities ------------------------------------------------------------

  const randItem = (arr) => arr[(Math.random() * arr.length) | 0];

  // setTimeout that is dropped if the run it belongs to has ended (quitting
  // mid-reveal must not fire that run's advance / gameOver afterwards)
  let pending = null;
  function later(fn, ms) {
    const run = state.run;
    const go = () => { if (pending !== go) return; pending = null; if (run === state.run) fn(); };
    pending = go;
    setTimeout(go, ms);
  }
  // somebody who plays fast does not wait for the celebration: a tap or a key runs the step now
  const hurry = () => { if (pending && performance.now() - state.lockedAt > 260) { state.rushed = true; pending(); } };

  // one cached Intl formatter per decimal count: toLocaleString(opts) builds a
  // new formatter per call, and the count-up runs this every animation frame
  const NF = {};
  function fmt(value, decimals) {
    const nf = NF[decimals] || (NF[decimals] = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,   // .300 / 14.0, like a box score
      maximumFractionDigits: decimals,
    }));
    return nf.format(Number(value));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LEAGUE_NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College FB", soccer: "Premier League" }[SPORT] || SPORT.toUpperCase();

  // panel-sized photo (raw headshots are up to 600px / several MB)
  const photo = (url) => EBKG.photo(url, 256);

  function bestStore() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; }
    catch { return {}; }
  }
  function getBest(catKey) { return bestStore()[catKey] || 0; }
  function setBest(catKey, value) {
    const store = bestStore();
    store[catKey] = value;
    try { localStorage.setItem(BEST_KEY, JSON.stringify(store)); } catch { /* ignore */ }
  }

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("is-active"));
    $("#" + id).classList.add("is-active");
    $("#app").dataset.screen = id;               // the top bar adapts per screen (CSS)
  }

  // Resolve once an image is cached (or after a short timeout / on error) so
  // panels never render with a half-loaded photo popping in.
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
  const preloadPlayer = (p) =>
    Promise.all([preloadImg(p && photo(p.headshot)),
                 preloadImg(p && p.team && LEAGUE ? LEAGUE.logo(p.team) : null, 1200)]);

  // ---- the picture ------------------------------------------------------------

  // Everything drawn. Nothing in here decides a score, an answer or a time.
  const view = (() => {
    const K = window.EBKG, dress = K.dress, app = $("#app");
    // this game's cameras: [wide, tall], each [[eye], [at], field of view]
    const CAMS = {
      nba: { hl: [[[0, 4.7, 0.2], [0, 1.72, -11.2], 0.86], [[0, 7, -2.3], [0, 0.88, -11], 0.95]] },
      nhl: { hl: [[[0, 4.7, -0.55], [0, 0.6, -11], 0.86], [[0, 7, -2.8], [0, -0.67, -11], 0.95]] },
      nfl: { hl: [[[0, 4.5, 2.5], [0, 2.4, -11], 0.86], [[0, 7, 1.8], [0, 1.41, -11], 0.95]] },
      cfb: { hl: [[[0, 4.5, 2.5], [0, 2.4, -11], 0.86], [[0, 7, 1.8], [0, 1.41, -11], 0.95]] },
      mlb: { hl: [[[0, 4.7, 0.1], [0, 0.75, -11], 0.86], [[0, 7, -1.45], [0, -0.29, -11], 0.95]] },
      soccer: { hl: [[[0, 4.7, 0.6], [0, 1.86, -11], 0.86], [[0, 7, -1.2], [0, 1.6, -11], 0.95]] },
    }[SPORT];
    const TOP = { nba: [[[0, 12.5, -5.6], [0, 0, -7.9], 0.80], [[0, 13.5, -5.8], [0, 0, -8.0], 0.86]], nfl: [[[0, 13.5, -6.4], [0, 0, -8.6], 0.80], [[0, 15, -6.6], [0, 0, -8.8], 0.86]], mlb: [[[0, 11.8, -4.9], [0, 0, -7.2], 0.80], [[0, 13.5, -5.2], [0, 0, -7.6], 0.86]], soccer: [[[0, 13.5, -7.6], [0, 0, -9.8], 0.80], [[0, 14.5, -7.6], [0, 0, -9.9], 0.86]] };
    CAMS.spots = TOP[SPORT] || TOP[SPORT === "cfb" ? "nfl" : "nba"];
    // Where a stat stands on the ground, in % of the open floor (wide screens; a phone gets two files): the four that
    // most people come for in front of the others, larger; the rest in one or two shallow arcs behind them.
    function place(i, n) {
      if (i < 4) return [[13, 25], [37.5, 19], [62.5, 19], [87, 25]][i];
      const m = n - 4, rows = m > 6 ? 2 : 1, a = rows === 2 ? Math.ceil(m / 2) : m, k = i - 4, r = k < a ? 0 : 1, c = r ? m - a : a, j = r ? k - a : k, u = c > 1 ? j / (c - 1) * 2 - 1 : 0;
      return [50 + u * (c > 4 ? 41 : 34), (rows === 1 ? 72 : r ? 82 : 56) + u * u * 5 - 2];
    }
    const HOME = { nba: [0, -8.15], nhl: [0, -7.6], mlb: [0, -7.35], soccer: [0, -8.9] }[SPORT] || [0, -7.3];
    document.querySelectorAll(".hl-hud b").forEach((e) => { e.dataset.f = "num"; });
    const G = K.stage($("#ground"), SPORT, { cams: CAMS, bare: true, camera: "spots", tee: false, app, board: "#board", layout: () => paint() });
    let went = 0; let at = "menu", left = 0, on = null, spinT = 0;
    const cam = (n, ms) => G.floor.camera(n, K.moves() ? ms : 0);

    function paint() { at === "menu" ? paintSpots() : at === "play" ? paintRound() : 0; }

    /* the stats, as spots on the ground: a taped ring each, the best streak inside it */
    function paintSpots() {
      const spots = [...document.querySelectorAll(".spot")];
      G.paint("spots", [], (pick, project, grow) => {
        const b = $("#ground").getBoundingClientRect(), rings = spots.map((s) => {
          const r = s.querySelector(".spot-o").getBoundingClientRect(), p = pick(r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top), e = pick(r.right - b.left, r.top + r.height / 2 - b.top);
          if (!p || !e) return null; const R = Math.abs(e[0] - p[0]); s._at = p; grow(p[0] - R * 1.2, p[1] - R * 1.2); grow(p[0] + R * 1.2, p[1] + R * 1.2); return [p[0], p[1], R];
        });
        // the whole ground goes a shade quieter behind the words: no patch, no edge
        const W = b.width, H = b.height, all = [[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => pick(x, y)).filter(Boolean); all.forEach((p) => grow(p[0], p[1]));
        requestAnimationFrame(() => stand(on)); const S = G.floor._S && G.floor._S(); if (S && S.extra && "uHush" in S.extra) S.extra.uHush = 0;
        const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), z0 = Math.min(...all.map((p) => p[1])), z1 = Math.max(...all.map((p) => p[1]));
        return (c, X, Z, q) => { c.fillStyle = G.ice ? "rgba(232,242,246,.5)" : "rgba(6,14,9,.46)"; c.fillRect(X(x0), Z(z0), (x1 - x0) * q, (z1 - z0) * q); rings.forEach((r) => {
          if (!r) return; [[0.26, G.ice ? "#fff" : K.INK], [0.12, G.ice ? K.NAVY : K.CREAM]].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = r[2] * w * q; c.beginPath(); c.arc(X(r[0]), Z(r[1]), r[2] * 0.86 * q, 0, 7); c.stroke(); });
        }); };
      });
    }
    function stand(s) { if (at !== "menu") return; on = s || on || document.querySelector(".spot"); if (on && on._at) G.floor.ball.to(on._at[0], on._at[1]); }

    /* one round: two seasons, the ball between them, seven chalk dashes round the ball */
    function paintRound() {
      const n = state.streak;
      G.paint("hl", [...document.querySelectorAll("#screen-game [data-f], .on-g:not(.hl-hud), .hl-k, .hl-hud b")], (pick, project, grow) => {
        const r = G.tall() ? 0.52 : 0.62, dash = []; grow(HOME[0] - r - 0.1, HOME[1] - r - 0.1); grow(HOME[0] + r + 0.1, HOME[1] + r + 0.2);
        for (let i = 0; i < left; i++) { const a = -Math.PI / 2 - (i + 0.5) * Math.PI * 2 / 7, d = Math.PI * 0.105; dash.push([a - d, a + d]); }
        let tl = null; const e = $("#tally"); if (e && e.offsetParent && n) { const q = e.getBoundingClientRect(), b = $("#ground").getBoundingClientRect(), p0 = pick(q.left - b.left, q.top - b.top), p1 = pick(q.left - b.left, q.bottom - b.top); if (p0 && p1) { const w = pick(q.right - b.left, q.bottom - b.top)[0] - p1[0]; tl = [p1[0], p0[1], p1[1], Math.min(0.16, w / (Math.min(n, 15) + 1))]; } }
        // yard lines, end zone stripes and chalk fade under the stat, with no edge to it
        const S = G.floor._S && G.floor._S(), turf = S && S.extra && /nfl|cfb|mlb/.test(SPORT); let bx = null; if (turf) { S.extra.uHush = 1;
          const rs = [...document.querySelectorAll(".hl-lane .on-g")].filter((e) => e.offsetParent && e.textContent.trim()).map((e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }), b = $("#ground").getBoundingClientRect();
          if (rs.length) { const l = Math.min(...rs.map((r) => r.left)) - b.left, t = Math.min(...rs.map((r) => r.top)) - b.top, rr = Math.max(...rs.map((r) => r.right)) - b.left, bt = Math.max(...rs.map((r) => r.bottom)) - b.top, p0 = pick(l, t), p1 = pick(l, bt), p2 = pick(rr, bt); if (p0 && p1 && p2) { bx = [Math.min(p0[0], p1[0]), p0[1], p2[0], p1[1]]; grow(bx[0] - 1, bx[1] - 1.6); grow(bx[2] + 1, bx[3] + 0.8); } } }
        return (c, X, Z, q) => {
          if (bx) { c.save(); c.shadowColor = "rgba(6,14,9,.46)"; c.shadowBlur = 0.7 * q; c.shadowOffsetX = 9000; c.fillStyle = "#000"; c.fillRect(X(bx[0]) - 9000, Z(bx[1]), (bx[2] - bx[0]) * q, (bx[3] - bx[1]) * q); c.restore(); }
          dash.forEach(([a0, a1]) => [[0.17, G.ice ? "#fff" : K.INK], [0.09, left <= 2 ? "#ffb648" : G.ice ? K.NAVY : K.CREAM]].forEach(([w, col]) => { c.strokeStyle = col; c.lineCap = "round"; c.lineWidth = w * q; c.beginPath(); c.arc(X(HOME[0]), Z(HOME[1]), r * q, a0, a1); c.stroke(); }));
          if (tl && n > 1) K.tallies(c, X, Z, tl[0], tl[1], tl[2], Math.min(n, 15), tl[3], G.ice ? K.NAVY : K.CREAM);
        };
      });
    }

    // the arena keeps two follow spots on the two players and their numbers
    function lights(a, b) {
      if (SPORT !== "nba") return; const t = G.tall();
      G.spots = at === "menu" ? [[-5.4, -7.6, 7, 1.5], [5.4, -7.6, 7, 1.5]] : [[t ? -1.25 : -4.3, t ? -9.6 : -9.4, t ? 2 : 4, a], [t ? 1.25 : 4.3, t ? -9.6 : -9.4, t ? 2 : 4, b]];
    }
    // straight down, the labels stand still over the ground
    const steady = () => { if (at === "menu") G.steady = CAMS.spots[G.tall() ? 1 : 0][0]; };
    steady(); G.tee(false);
    const hop = (el, frames, o) => { if (K.moves() && el && el.animate && !document.hidden) el.animate(frames, Object.assign({ duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" }, o)); };
    return {
      G, paint, stand,
      heat: (n) => G.floor.heat(n >= 10 ? 5 : n >= 7 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0),
      menu() { at = "menu"; G.tee(false); lights(); clearInterval(spinT); G.floor.heat(0); G.floor.light(1); G.board(""); cam("spots", 900); setTimeout(steady, K.moves() ? 950 : 0); paint(); },
      spots(grid) { const n = grid.children.length; [...grid.children].forEach((el, i) => { const p = n === 1 ? [50, 40] : place(i, n); el.style.setProperty("--x", p[0] + "%"); el.style.setProperty("--y", p[1] + "%"); }); dress(grid); on = null; if (at === "menu") paint(); },
      // the camera drops to the ground the moment a spot is picked, while the photos load
      go() { at = "fly"; went = performance.now(); G.tee(true); G.steady = null; G.floor.text([], {}); G.floor.ball.to(HOME[0], HOME[1]); cam("hl", 800); },
      round(anchor) {
        at = "play"; lights(0.95, 0.95); clearInterval(spinT); left = Math.ceil(TIME_LIMIT / 1000); G.board(left); G.floor.light(1); setTimeout(() => { if (at === "play") G.floor.ball.to(null); }, state.streak ? 0 : 500); paint();
        const a = $("#panel-anchor .cut"), b = $("#panel-challenger .cut"), dx = b.getBoundingClientRect().left - a.getBoundingClientRect().left;
        [a, b].forEach((c) => c.classList.remove("is-down"));
        if (state.streak) hop(a, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${dx / 2}px) translateY(-26px) rotate(-5deg)`, offset: 0.5 }, { transform: "none" }], { duration: 380 });
        else hop(a, [{ transform: "translateY(-40vh)" }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(.5,0,.9,.6)" });
        hop(b, [{ transform: "translateY(-46vh) rotate(4deg)" }, { transform: "none", offset: 0.62 }, { transform: "rotate(-2.5deg)", offset: 0.8 }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.5,0,.8,.7)" });
        return !K.moves() || document.hidden ? 0 : Math.max(540, went + 860 - performance.now());          // how long until everybody stands
      },
      clock(k) { left = k; G.board(k); if (k <= 3 && k > 0) sfx("click"); G.floor.light(0.55 + 0.45 * k / 7); paint(); },
      // the answer: the act on the ground, the number on the board and in the paint, the loser goes down
      reveal(how, str, hiIsB) {
        const right = how === "right"; left = 0; paint(); lights(how === "time" || !hiIsB ? 1 : 0.12, how === "time" || hiIsB ? 1 : 0.12);
        if (how === "time") { G.floor.play("wrong"); } else G.floor.play(how);
        if (window.EBKFX) { try { EBKFX[right ? "right" : "wrong"](null, { silent: true }); if (right) EBKFX.streak(state.streak, { scene: true, silent: true }); } catch (e) {} }
        clearInterval(spinT); const tone = right ? "right" : "wrong"; let i = 0;
        if (!K.moves() || document.hidden) G.board(str, tone); else { const roll = () => { i++; if (i > 5) { clearInterval(spinT); G.board(str, tone); } else G.board(str.replace(/\d/g, () => (Math.random() * 10) | 0), ""); }; roll(); spinT = setInterval(roll, 55); }
        if (how !== "time") $(hiIsB ? "#panel-anchor .cut" : "#panel-challenger .cut").classList.add("is-down");
      },
      off() { at = "over"; clearInterval(spinT); G.board(""); G.floor.light(1); if (window.EBKFX) try { EBKFX.streak(0, { scene: true, silent: true }); } catch (e) {} },
    };
  })();

  // ---- data load ------------------------------------------------------------

  async function load() {
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.data = EBKD.inflate(await res.json());
      if (vsAsked) readDare();
      buildCategoryGrid();
    } catch (err) {
      const band = $("#start-band");
      if (!band._was) band._was = band.innerHTML;
      EBKG.fail(band, "The players didn’t load.", () => { band.innerHTML = band._was; load(); });
    }
  }

  // pool sizes never change for a loaded dataset; the grid is rebuilt every
  // time the player returns to the menu, so count each category once
  const counts = new Map();
  const eligibleCount = (cat) => {
    if (!counts.has(cat.key))
      counts.set(cat.key, state.data.players.reduce((n, p) => (EBKD.hlEligible(p, cat.key, cat.label, SPORT) ? n + 1 : n), 0));
    return counts.get(cat.key);
  };

  // the years a stat really covers, from the data itself
  const years = new Map();
  function yearsOf(cat) {
    if (!years.has(cat.key)) {
      let lo = null, hi = null;
      state.data.players.forEach((p) => { if (EBKD.hlEligible(p, cat.key, cat.label, SPORT)) { if (!lo || p.season < lo.season) lo = p; if (!hi || p.season > hi.season) hi = p; } });
      years.set(cat.key, lo ? `, ${lo.seasonLabel || lo.season} to ${hi.seasonLabel || hi.season}` : "");
    }
    return years.get(cat.key);
  }
  const plural = (n, w) => n.toLocaleString() + " " + w + (n === 1 ? "" : "s");
  function tellSpot(cat) {
    const b = getBest(cat.key), had = $("#spot-said"); if (!had) return;
    if (dareSaid || dare) { had.textContent = dareSaid || `Their run ended on call ${dare.streak + 1}.`; return; }
    had.textContent = `${cat.label}: ${plural(eligibleCount(cat), "season")}${yearsOf(cat)}. ` + (b ? `Your best run is ${b}.` : "No run on it yet.");
  }
  function buildCategoryGrid() {
    const grid = $("#category-grid");
    grid.innerHTML = "";
    // the stats most people come for stand in front
    const top4 = { nfl: ["passing_yards", "rushing_yards", "receiving_yards", "passing_tds"], cfb: ["pyd", "ryd", "recyd", "ptd"], nba: ["pts", "reb", "ast", "tpm"], mlb: ["hr", "hits", "rbi", "k"], nhl: ["g", "a", "pts", "w"], soccer: ["goals", "assists", "cs", "pts"] }[SPORT];
    const rank = (c) => { const i = top4.indexOf(c.key); return i < 0 ? 9 : i; }, cats = state.data.categories.slice().sort((a, b) => rank(a) - rank(b));
    dressBand();
    (dare ? [catOf(dare.key)] : cats).forEach((cat) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "spot" + (top4.includes(cat.key) ? " is-top" : "");
      const b = dare ? dare.streak : getBest(cat.key);
      el.innerHTML = `<i class="spot-o" aria-hidden="true"></i><span class="spot-l">${esc(cat.label).replace(/\S+-\S+/g, '<span class="nb">$&</span>')}</span>` + (b ? `<span class="spot-b"><span class="g2-sr">${dare ? "To beat" : "Best run"} </span>${b}</span>` : "");
      el.addEventListener("click", () => startRun(cat, dare));
      const here = (e) => { if (e) dareSaid = ""; view.stand(el); tellSpot(cat); };
      el.addEventListener("pointerenter", here); el.addEventListener("focus", here);
      grid.appendChild(el);
    });
    $("#loading").hidden = true;
    $("#any-btn").disabled = false;
    grid.hidden = false;
    const top = Math.max(0, ...state.data.categories.map((c) => getBest(c.key)));
    $("#start-best").textContent = top;
    $(".hl-top").hidden = !top || !!dare;
    tellSpot(dare ? catOf(dare.key) : state.category || cats[0]);
    view.spots(grid);
  }

  // ---- game flow ------------------------------------------------------------

  function startRun(cat, vs) {
    try { window.EBKA && EBKA.send("start"); } catch (e) {}
    state.category = cat;
    const run = ++state.run;
    state.pool = poolOf(cat);
    state.streak = 0;
    state.vs = vs || null; dare = null; dareSaid = "";
    if (vsAsked && /[?&]vs=/.test(location.search)) try { history.replaceState(null, "", location.pathname); } catch { /* ignore */ }
    state.seed = vs ? vs.seed : Q.newSeed();
    const deal = state.deal = Q.hlRun(state.pool, cat.key, state.seed);
    markSeen();
    state.best = state.best0 = getBest(cat.key);
    state.anchor = deal.next();
    state.challenger = deal.next();

    $("#hud-cat").textContent = cat.label;
    $("#streak").textContent = 0;
    $("#best").textContent = vs ? vs.streak : state.best;
    $(".hl-best .hl-k").textContent = vs ? "To beat" : "Best";
    view.heat(0);
    view.go();
    // wait for both photos before the panels appear (timer starts after)
    Promise.all([preloadPlayer(state.anchor), preloadPlayer(state.challenger)]).then(() => {
      if (run !== state.run) return;              // quit while photos loaded
      showScreen("screen-game");
      renderRound();
      const q = $("#hl-q"); q.tabIndex = -1; q.focus({ preventScroll: true });
    });
  }

  const statValue = (p) => p.stats[state.category.key];

  // ---- guess timer ----------------------------------------------------------

  let timerTO = null, timerTick = null;

  // the seven seconds begin when both players stand still, not while they are on their way in
  function startTimer(walk) {
    clearTimeout(timerTO); clearInterval(timerTick);
    if (walk) { timerTO = setTimeout(startTimer, walk); return; }
    const t0 = performance.now(), full = Math.ceil(TIME_LIMIT / 1000);
    let shown = full;
    timerTick = setInterval(() => {              // the board counts whole seconds, a chalk dash goes with each
      const k = Math.max(0, Math.ceil((TIME_LIMIT - (performance.now() - t0)) / 1000));
      if (k !== shown && !state.locked) { shown = k; view.clock(k); }
    }, 60);
    timerTO = setTimeout(timeUp, TIME_LIMIT);
  }

  function stopTimer() {
    clearTimeout(timerTO); clearInterval(timerTick);
  }

  function timeUp() {
    if (state.locked) return;
    state.locked = state.timed = true;
    stopTimer();
    state.lockedAt = performance.now();
    const a = statValue(state.anchor), c = statValue(state.challenger);
    showNumber(c);
    sfx("timeout");
    say("Time's up!", "bad");
    $("#answers").hidden = true;
    view.reveal("time", fmt(c, state.category.decimals), c > a);
    later(gameOver, REVEAL_PAUSE + 200);
  }

  // the challenger's number replaces the question mark, in the page and in the paint
  function showNumber(c) {
    $("#ask").hidden = true;
    const reveal = $("#challenger-reveal");
    reveal.hidden = false;
    $(".stat-value", reveal).textContent = fmt(c, state.category.decimals);
  }
  function say(text, cls) {
    const verdict = $("#verdict");
    verdict.textContent = text;
    verdict.className = "verdict" + (cls ? " " + cls + " show" : "");
    verdict.dataset.c = cls === "good" ? "green" : cls ? "red" : "";
    $("#hl-q").hidden = !!cls;
  }

  function fillPanel(sel, p, revealed) {
    const panel = $(sel);
    const dec = state.category.decimals;
    const name = $(".panel-name", panel);
    name.textContent = p.name;
    name.classList.toggle("is-long", p.name.length > 17);
    const club = p.team && LEAGUE ? LEAGUE.name(p.team) : "", logo = p.team && LEAGUE ? LEAGUE.logo(p.team) : "";
    const season = String(p.seasonLabel || p.season);
    $(".panel-meta", panel).innerHTML = `<span>${esc(season)}</span> <span>${esc(club)}</span>` + (p.pos ? `<span class="g2-sr"> ${esc(SPORT === "nba" ? { G: "Guard", F: "Forward", C: "Center" }[p.grp] || p.pos : p.pos)}</span>` : "");
    const badge = $(".tlogo", panel);
    badge.hidden = !logo;
    if (logo) { badge.onerror = () => { badge.hidden = true; }; badge.src = logo; }
    EBKG.face($(".panel-photo > img", panel), photo(p.headshot));
    $(".stat-label", panel).textContent = state.category.label;
    if (revealed) $(".stat-value", panel).textContent = fmt(statValue(p), dec);
  }

  function renderRound() {
    state.locked = false; state.timed = false;
    state.bornAt = state.rushed ? performance.now() : 0; state.rushed = false;          // came up under a tap that skipped the reveal

    fillPanel("#panel-anchor", state.anchor, true);
    fillPanel("#panel-challenger", state.challenger, false);
    $("#ask").hidden = false;
    $("#challenger-reveal").hidden = true;
    $("#challenger-reveal .stat-value").textContent = "0";
    $("#answers").hidden = false;
    document.querySelectorAll(".guess-btn").forEach((b) => { b.classList.remove("is-right", "is-wrong"); b.removeAttribute("aria-disabled"); });
    say("", "");
    startTimer(view.round());
  }

  function guess(direction) {
    if (state.locked) return;
    state.locked = true;
    stopTimer();

    const a = statValue(state.anchor);
    const c = statValue(state.challenger);
    const correct = (direction === "higher") ? c > a : c < a;

    state.lockedAt = performance.now();
    showNumber(c);
    document.querySelectorAll(".guess-btn").forEach((b) => {
      const mine = b.dataset.dir === direction;
      b.setAttribute("aria-disabled", "true");
      b.classList.toggle("is-right", mine === correct);
      b.classList.toggle("is-wrong", mine && !correct);
    });
    if (correct) {
      state.streak += 1;
      bumpStreak();
      sfx("correct");
      // pick + preload the next challenger during the reveal pause
      state.next = state.deal.next();
      state.nextReady = preloadPlayer(state.next);
      const ahead = state.vs ? state.streak - state.vs.streak : 9;
      say(ahead === 0 ? "Level with them!" : ahead === 1 ? "You beat them!" : "Correct!", "good");
      later(advance, REVEAL_PAUSE);
    } else {
      sfx("wrong");
      say("Wrong!", "bad");
      later(gameOver, REVEAL_PAUSE + 200);
    }
    view.reveal(correct ? "right" : "wrong", fmt(c, state.category.decimals), c > a);
  }

  function bumpStreak() {
    $("#streak").textContent = state.streak;
    markSeen();
    view.heat(state.streak);
    if (state.streak > state.best) {
      state.best = state.streak;
      setBest(state.category.key, state.best);
      if (!state.vs) $("#best").textContent = state.best;
    }
  }

  function advance() {
    state.anchor = state.challenger;          // challenger becomes the new anchor
    state.challenger = state.next || state.deal.next();
    const ready = state.nextReady || Promise.resolve();
    state.next = null; state.nextReady = null;
    // the photo gets a moment, the player does not wait for a slow one
    const run = state.run;
    Promise.race([ready, new Promise((ok) => setTimeout(ok, 250))]).then(() => { if (run === state.run) renderRound(); });
  }

  function gameOver() {
    stopTimer();
    ebkRecord(state.streak);
    const cat = state.category;
    const a = state.anchor, c = state.challenger;
    const before = Math.max(state.best, getBest(cat.key));
    const isNewBest = state.streak > state.best0;
    sfx(isNewBest ? "best" : "over");
    view.off();
    showScreen("screen-over");
    const row = (p, cls) =>
      `<span class="od-row ${cls}"><b>${esc(p.name)}</b> <span>${esc(p.seasonLabel || p.season)}</span> <strong>${fmt(statValue(p), cat.decimals)}</strong></span>`;
    const answer = `${state.timed ? "Time ran out" : statValue(c) > statValue(a) ? "Higher" : "Lower"}. ${c.name} had ${fmt(statValue(c), cat.decimals)}.`;
    const n = state.streak, F = state.vs, code = Q.hlCode(state.pool, cat.key, state.seed, n), top = 15;      // pages above 15 share one: page_meta.py
    const words = !F ? { answer } : {
      line: n > F.streak ? `You win, ${n} to ${F.streak}.` : n < F.streak ? `They hold on, ${F.streak} to ${n}.` : n ? `Dead level at ${n}.` : "Dead level. Both out on the first call.",
      note: answer + (n > F.streak ? ` They went out on ${F.fell[1].name}, ${F.fell[1].seasonLabel || F.fell[1].season}.` : n === F.streak ? " The same call stopped you both." : ""),
    };
    const r = EBKG.result($("#screen-over"), Object.assign({
      game: "higher-lower", sport: SPORT, score: state.streak, max: null, best: before, isBest: isNewBest,
      unit: "in a row", onReplay: () => startRun(state.category),
      shareLabel: F ? "Send yours back" : "Challenge a friend",
      shareText: `EBK Higher or Lower, ${LEAGUE_NAME}: ${n ? n + " in a row" : "out on the first call"} on ${cat.label}.\nSame players for you. Beat it:\n` +
        `https://eliteballknowledge.web.app/${SPORT}/higher-lower${n ? "/beat/" + (n > top ? "more" : n) : ""}?vs=${code}&utm_source=challenge`,
    }, words));
    // the call that ended it, and the ids the page has always had
    const q = (sel) => r.el.querySelector(sel), d = document.createElement("div");
    d.className = "hl-last";
    d.innerHTML = `<p>${esc(cat.label)}</p><p id="over-detail">${row(a, "a")}${row(c, "c")}</p>` +
      `<p class="g2-sr">Streak <span id="final-streak">${state.streak}</span>, best <span id="over-best">${before}</span></p>`;
    q(".rz-say").appendChild(d);
    const nb = q(".rz-banner b") || d.appendChild(Object.assign(document.createElement("span"), { hidden: true, textContent: "New best" }));
    nb.id = "new-best";
    q(".rz-replay").id = "again-btn";
    const m = document.createElement("button");
    m.type = "button"; m.id = "menu-btn"; m.className = "link-quiet"; m.textContent = "Change stat";
    m.addEventListener("click", toMenu);
    q(".rz-more").insertBefore(m, q(".rz-save"));
  }

  // ---- wiring ---------------------------------------------------------------

  // the second tap of a double tap, or a held key, is not an answer to the question that just came up
  const call = (dir) => { if (performance.now() - state.bornAt > 280) guess(dir); };
  document.querySelectorAll(".guess-btn").forEach((b) =>
    b.addEventListener("click", (e) => { if (!state.locked) { e.stopPropagation(); call(b.dataset.dir); } }));
  // a tap anywhere during the reveal moves on
  $("#screen-game").addEventListener("click", (e) => { if (state.locked && !e.target.closest("#quit-btn")) hurry(); });
  const toMenu = () => { stopTimer(); state.locked = true; state.run++; showScreen("screen-start"); view.menu(); buildCategoryGrid(); };
  $("#quit-btn").addEventListener("click", toMenu);
  $("#start-band").addEventListener("click", (e) => { if (state.data && e.target.closest("#any-btn")) dare ? startRun(catOf(dare.key), dare) : startRun(randItem(state.data.categories)); });

  document.addEventListener("keydown", (e) => {
    if (!$("#screen-game").classList.contains("is-active") || document.documentElement.classList.contains("menu-open") || (e.target.closest && e.target.closest("input, textarea, select, .ebk-modal-back"))) return;
    if (e.key === "Escape") { toMenu(); return; }
    if (state.locked && !e.repeat && /^(ArrowUp|ArrowDown|ArrowRight|Enter| )$/.test(e.key) && !(/^(Enter| )$/.test(e.key) && e.target.closest && e.target.closest("a, button") && !e.target.closest(".guess-btn"))) { e.preventDefault(); hurry(); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); if (!e.repeat) call("higher"); }
    if (e.key === "ArrowDown") { e.preventDefault(); if (!e.repeat) call("lower"); }
  });

  load();
})();
