/* EBK · Guess the Stat Line — name the player from a mystery season's numbers.
   Sport-aware via <body data-sport>. The rules, the clock and the bests are here; what you see is
   `view` below, games-v2.js (window.EBKG) and /css/games-v2.css. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);
  const BEST_KEY = SPORT === "nfl" ? "ebk_statline_best_v2" : "ebk_statline_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=0e209355"; document.head.appendChild(s); } })();
  const ebkRecord = (score) => { try { window.EBKF && EBKF.recordScore(SPORT, "stat-line", score); } catch (e) {} };
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };

  const CFG = {
    nfl: {
      yMin: 1999, yMax: 2025,
      seasonFmt: (y) => String(y),
      display: [
        ["passing_yards", "Pass Yds"], ["passing_tds", "Pass TD"],
        ["rushing_yards", "Rush Yds"], ["rushing_tds", "Rush TD"],
        ["receptions", "Receptions"], ["receiving_yards", "Rec Yds"], ["receiving_tds", "Rec TD"],
        ["fantasy_points_ppr", "Fantasy (PPR)"],
        ["def_sacks", "Sacks"], ["tackles", "Tackles"], ["def_interceptions", "Interceptions"],
        ["def_pass_defended", "Passes Def"], ["def_fumbles_forced", "Forced Fum"],
      ],
      dec: { def_sacks: 1, fantasy_points: 1, fantasy_points_ppr: 1 },
      posNames: {
        QB: "Quarterback", RB: "Running Back", FB: "Fullback", HB: "Running Back",
        WR: "Wide Receiver", TE: "Tight End",
        DE: "Defensive End", DT: "Defensive Tackle", NT: "Nose Tackle", DL: "Defensive Lineman", EDGE: "Edge Rusher",
        LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker", MLB: "Middle Linebacker",
        CB: "Cornerback", S: "Safety", FS: "Free Safety", SS: "Strong Safety", DB: "Defensive Back",
      },
      sides: { QB: "off", RB: "off", WR: "off", TE: "off", DL: "def", LB: "def", DB: "def" },
      notable: [["fantasy_points_ppr", 60], ["passing_yards", 1200], ["rushing_yards", 450],
                ["receiving_yards", 450], ["def_sacks", 5], ["tackles", 75],
                ["def_interceptions", 3], ["def_fumbles_forced", 3], ["def_pass_defended", 12]],
    },
    nba: {
      yMin: 2002, yMax: 2026,
      seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      display: [
        ["pts", "Points"], ["ppg", "PPG"], ["reb", "Rebounds"], ["rpg", "RPG"],
        ["ast", "Assists"], ["apg", "APG"], ["stl", "Steals"], ["blk", "Blocks"], ["tpm", "3-Pointers"],
      ],
      dec: { ppg: 1, rpg: 1, apg: 1 },
      posNames: { PG: "Guard", SG: "Guard", G: "Guard", SF: "Forward", PF: "Forward", F: "Forward", C: "Center" },
      sides: {},                              // one side: wildcard drawn from all
      notable: [["ppg", 10], ["pts", 500], ["rpg", 6], ["apg", 4]],
    },
    mlb: {
      yMin: 2000, yMax: 2026, seasonFmt: (y) => String(y),
      display: [
        ["hr", "Home Runs"], ["rbi", "RBI"], ["hits", "Hits"], ["runs", "Runs"],
        ["sb", "Stolen Bases"], ["avg", "Batting Avg"],
        ["w", "Wins"], ["k", "Strikeouts"], ["sv", "Saves"], ["era", "ERA"],
      ],
      dec: { avg: 3, era: 2 },
      posNames: { P: "Pitcher", C: "Catcher", "1B": "First Base", "2B": "Second Base",
                  "3B": "Third Base", SS: "Shortstop", OF: "Outfield", DH: "Designated Hitter" },
      sides: { H: "bat", P: "pitch" },
      notable: [["hr", 12], ["hits", 120], ["rbi", 60], ["runs", 60], ["sb", 20],
                ["w", 8], ["k", 100], ["sv", 10]],
    },
    nhl: {
      yMin: 2001, yMax: 2026, seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      display: [
        ["g", "Goals"], ["a", "Assists"], ["pts", "Points"], ["plus", "Plus/Minus"],
        ["shots", "Shots"], ["ppg_g", "PP Goals"], ["ppg", "Points/Game"],
        ["w", "Wins"], ["sv", "Saves"], ["svpct", "Save %"], ["gaa", "GAA"], ["so", "Shutouts"],
      ],
      dec: { ppg: 2, svpct: 3, gaa: 2 },
      posNames: { C: "Center", L: "Left Wing", R: "Right Wing", D: "Defense", G: "Goalie", F: "Forward" },
      sides: { F: "skater", D: "skater", G: "goalie" },
      notable: [["pts", 30], ["g", 15], ["a", 20], ["w", 15], ["sv", 600], ["so", 3]],
    },
    cfb: {
      yMin: 2014, yMax: 2025, seasonFmt: (y) => String(y),
      display: [
        ["pyd", "Pass Yds"], ["ptd", "Pass TD"], ["pint", "Interceptions"],
        ["ryd", "Rush Yds"], ["rtd", "Rush TD"], ["car", "Carries"],
        ["recyd", "Rec Yds"], ["rec", "Receptions"], ["rectd", "Rec TD"],
        ["tkl", "Tackles"], ["sk", "Sacks"], ["tfl", "Tackles for Loss"],
      ],
      dec: { sk: 1 },
      posNames: { QB: "Quarterback", RB: "Running Back", FB: "Fullback", WR: "Wide Receiver",
                  TE: "Tight End", DL: "Defensive Line", DE: "Defensive End", DT: "Defensive Tackle",
                  LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker",
                  CB: "Cornerback", S: "Safety", SS: "Strong Safety", FS: "Free Safety",
                  DB: "Defensive Back", ATH: "Athlete" },
      sides: { QB: "off", RB: "off", WR: "off", TE: "off", DL: "def", LB: "def", DB: "def", ATH: "off" },
      notable: [["pyd", 1500], ["ptd", 12], ["ryd", 600], ["rtd", 8], ["recyd", 600],
                ["rec", 40], ["rectd", 6], ["tkl", 60], ["sk", 6]],
    },
    soccer: {
      yMin: 2017, yMax: 2026, seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      display: [
        ["goals", "Goals"], ["assists", "FPL Assists"], ["minutes", "Minutes"], ["cs", "Clean Sheets"],
        ["saves", "Saves"], ["gc", "Goals Conceded"], ["bonus", "Bonus Pts"], ["pts", "FPL Points"],
      ],
      dec: {},
      posNames: { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" },
      sides: { GK: "gk", DEF: "out", MID: "out", FWD: "out" },
      notable: [["goals", 3], ["assists", 3], ["minutes", 1500], ["saves", 40], ["pts", 80], ["cs", 8]],
    },
  }[SPORT];

  // cached Intl formatter per decimal count (toLocaleString(opts) builds a new one per call)
  const NF = {};
  const fmt = (v, d = 0) => (NF[d] || (NF[d] = new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }))).format(Number(v));
  // reveal-sized photo (raw headshots are up to 600px / several MB)
  const photo = (url) => EBKG.photo(url, 160);
  let dice = Math.random;               // a round's own dice (EBKQuiz.climb), so a friend's link brings the same names in the same places
  const take = (a) => a.splice((dice() * a.length) | 0, 1)[0];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (dice() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sideOf = (g) => CFG.sides[g] || "all";
  const decOf = (k) => CFG.dec[k] || 0;
  const posName = (p) => CFG.posNames[p] || (p === "NA" ? "" : p);     // some rows carry no position

  const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Premier League" }[SPORT];
  function seasonBadge(exact) {
    const el = $("#season-badge"), m = S.mystery;
    const a = CFG.seasonFmt(S.range[0]), b = CFG.seasonFmt(S.range[1]);
    el.className = "sl-season" + (exact ? " exact" : "");
    el.innerHTML = exact ? CFG.seasonFmt(m.season) : `<span>${a}</span> to <span>${b}</span>`;
  }
  const teamLine = (m) => `<img class="tlogo" src="${LEAGUE.logo(m.team)}" alt="" onerror="this.remove()" /><span>${LEAGUE.name(m.team)}</span>`;

  const EXACT_REVEALS = 5;
  const ROUND_MS = 7000;                // per-round clock; timeout ends the run

  // ---- round timer ----
  let rtTO = null, rtTick = null;
  function rtStart() {
    clearTimeout(rtTO); clearInterval(rtTick);
    const t0 = performance.now();
    view.clock(0);
    rtTick = setInterval(() => { if (!S.locked) view.clock(Math.min(1, (performance.now() - t0) / ROUND_MS)); }, 100);
    rtTO = setTimeout(timeUp, ROUND_MS);
  }
  function rtStop() {
    clearTimeout(rtTO); clearInterval(rtTick);
  }

  function timeUp() {
    if (S.locked) return;
    S.locked = true;
    rtStop();
    sfx("timeout");
    ebkRecord(S.score);
    [...$("#options").children].forEach((b, i) => {
      b.disabled = true;
      if (S.options[i].id === S.answerId) b.classList.add("is-right");
    });
    $("#lifelines").hidden = true;
    const banner = $("#banner");
    banner.textContent = "Time's up. Run over.";
    banner.className = "banner bad";
    view.clock(1);
    showReveal(S.mystery);
    view.told("time");
    addBtn("New run", "primary", newRun);
    endSoon();
  }

  // the last line stays up for a moment (a tap or a key cuts it short), then the result takes the page
  let endTO = 0, toldAt = 0;
  function endSoon() {
    const m = S.mystery;
    toldAt = performance.now();
    clearTimeout(endTO);
    endTO = setTimeout(() => { if (S.locked && S.mystery === m) view.over(m); }, 1900);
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

  const S = {
    players: [], byId: new Map(), posIndex: new Map(), sideIndex: {}, notable: [],
    mystery: null, answerId: null, score: 0, best: 0, locked: false,
    exactLeft: EXACT_REVEALS, exactShown: false, range: [CFG.yMin, CFG.yMax], options: [],
  };

  // ---- everything drawn ----
  // The sheet lies at the near edge of the ground and the ball sits on the name. The answer throws the
  // ball off it (in the page first, then the ball of the live floor takes over), which uncovers the name.
  const view = (() => {
    const K = window.EBKG, app = $("#app"), ball = $("#ball"), watch = $("#watch");
    const CAMS = {
      nba: [[[0, 3.6, 4.8], [0, -0.05, -11], 0.80], [[0, 5, 3.6], [0, -1.2, -11], 0.90]],
      nhl: [[[0, 4.6, -2.7], [0, 0.1, -11], 0.80], [[0, 5, -1.2], [0, -1.48, -11], 0.90]],
      nfl: [[[0, 3.6, 3.05], [0, 1.8, -11], 0.80], [[0, 3.6, 5], [0, -1.1, -11], 0.90]],
      cfb: [[[0, 3.6, 3.05], [0, 1.35, -11], 0.80], [[0, 3.6, 5], [0, -1.1, -11], 0.90]],
      mlb: [[[0, 3.6, 2.0], [0, -1.5, -11], 0.80], [[0, 5, 4.4], [0, -3.4, -11], 0.90]],
      soccer: [[[0, 3.6, -0.3], [0, 0.85, -11], 0.80], [[0, 5, 3.45], [0, -0.9, -11], 0.90]],
    }[SPORT];
    // where the thrown ball enters the picture
    const FROM = { nba: [0, 1.5, -6], nhl: [0, 0.05, -9.6], nfl: [0, 0.4, -8.6], cfb: [0, 0.4, -8.6], mlb: [0, 1.7, -4.2], soccer: [0, 0.3, -10.4] }[SPORT];
    let live = null; const lit = new Promise((r) => { live = r; }), cap = new Promise((r) => setTimeout(r, 1600));   // counted from here, while the data loads
    const G = K.stage($("#ground"), SPORT, { ready: () => live(), cams: { sl: CAMS }, camera: "sl", app, board: "#board", ball: false, tee: false, layout: () => paint() });
    G.floor.on("land", () => G.floor.ball.hide());
    let flight = null, best = 0;

    function paint() { G.paint("sl", []); }
    function cover() { if (flight) flight.cancel(); flight = null; ball.hidden = false; }
    function off(how) {
      const F = G.floor.F, b = G.floor._b, act = how === "right" ? "right" : "wrong";
      if (!G.live || !K.moves() || !F || !b) { ball.hidden = true; G.floor.ball.show(); G.floor.play(act); return; }
      const g = $("#ground").getBoundingClientRect(), r = ball.getBoundingClientRect(), p = F.project(FROM), e = F.project([FROM[0] + F.S.ballR, FROM[1], FROM[2]]), k = Math.max(0.12, 2 * (e.x - p.x) / r.width);
      const dx = g.left + p.x - (r.left + r.width / 2), dy = g.top + p.y - (r.top + r.height / 2);
      flight = ball.animate([{ transform: "none" }, { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-200deg)` }], { duration: 150, easing: "cubic-bezier(.3,.2,.7,1)", fill: "forwards" });
      setTimeout(() => { ball.hidden = true; G.floor.ball.show(); b.mode = "rest"; b.goTo = null; b.p[0] = FROM[0]; b.p[1] = FROM[1]; b.p[2] = FROM[2]; G.floor.play(act); }, 140);
    }
    return {
      G, paint,
      // the first sheet waits for the ground (never more than 1.6 s), so the clock does not run on an empty page
      ready: () => Promise.race([lit, cap]),
      run() { best = S.best; G.floor.heat(0); if (window.EBKFX) try { EBKFX.streak(0, { scene: true, silent: true }); } catch (e) {} },
      best: () => best,
      // the numbers share the width of the sheet by their own length
      fit(line) {
        let sum = 0, max = 0; const cells = [...line.children];
        cells.forEach((c) => { const v = $(".s-v", c).textContent, w = v.replace(/[.,]/g, "").length * 0.82 + (v.match(/[.,]/g) || []).length * 0.4; max = Math.max(max, w); sum += Math.max(w, $(".s-k", c).textContent.length * 0.2); });
        line.style.setProperty("--n", cells.length); line.style.setProperty("--sum", sum.toFixed(2)); line.style.setProperty("--max", max.toFixed(2));
        // on a phone: five columns, or fewer when a label would run into the next box
        line.classList.remove("four", "three");
        for (const c of ["four", "three"]) { if (!cells.some((e) => $(".s-k", e).scrollWidth > $(".s-k", e).clientWidth)) break; line.classList.remove("four"); line.classList.add(c); }
      },
      // a new line: name covered, watch wound, scene lit
      round() {
        if (app.classList.contains("dp-over")) { app.classList.remove("dp-over"); $("#over").hidden = true; const o = $("#over"); if (o._rz) { o._rz.destroy(); o._rz = null; } const nr = $("#next-row"); if (nr && !nr.classList.contains("sl-next")) { nr.id = ""; document.querySelector(".sl-next").id = "next-row"; } }
        $("#game").hidden = false; cover(); app.classList.remove("is-told"); G.floor.ball.hide(); G.floor.light(1); G.board(S.score || "", ""); paint();
        const sh = $(".sl-sheet"); if (K.moves() && sh.animate && !document.hidden) sh.animate([{ transform: "translateY(46px) rotate(.8deg)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.9,.3,1)" });
      },
      clock(k) { watch.style.setProperty("--k", k); const n = Math.max(0, Math.ceil(ROUND_MS / 1000 * (1 - k))), b = $("b", watch); if (+b.textContent !== n) { b.textContent = n; if (n && n <= 3 && k) sfx("click"); watch.classList.toggle("low", n <= 2); if (k) G.floor.light(1 - 0.4 * k); } },
      told(how) {
        app.classList.add("is-told"); off(how);
        const right = how === "right";
        if (window.EBKFX) try { EBKFX[right ? "right" : "wrong"](null, { silent: true }); if (right) EBKFX.streak(S.score, { scene: true, silent: true }); } catch (e) {}
        if (right) { G.floor.heat(S.score >= 10 ? 5 : S.score >= 7 ? 4 : S.score >= 5 ? 3 : S.score >= 3 ? 2 : 1); G.board(S.score, "right"); paint(); }
      },
      over(m) {
        app.classList.add("dp-over"); $("#game").hidden = true; $("#over").hidden = false; G.board("");
        const r = K.result($("#over"), {
          game: "stat-line", sport: SPORT, score: S.score, max: null, best: S.best, isBest: S.score > best, prev: best || undefined, unit: "in a row", onReplay: () => { document.querySelector(".sl-next").id = "next-row"; newRun(); },
          ...duel.end(S.score, (S.said ? "It was " : "Time ran out. It was ") + m.name.replace(/\.$/, "") + "."),
        });
        const d = document.createElement("div"); d.className = "hl-last";
        d.innerHTML = `<p class="sl-was">${CFG.seasonFmt(m.season)} ${K.esc(LEAGUE.name(m.team))}.${S.said ? " You said " + K.esc(S.said.replace(/\.$/, "")) + "." : ""}</p>`;
        r.el.querySelector(".rz-say").appendChild(d);
        document.querySelector(".sl-next").id = ""; r.el.querySelector(".rz-next").id = "next-row";
        const a = document.createElement("a"); a.className = "link-quiet"; a.href = "/" + SPORT; a.textContent = "All " + NAME + " games"; r.el.querySelector(".rz-more").insertBefore(a, r.el.querySelector(".rz-save"));
      },
    };
  })();

  const getBest = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } };
  const setBest = (v) => { try { localStorage.setItem(BEST_KEY, v); } catch {} };
  const isNotable = (p) => CFG.notable.some(([k, thr]) => (p.stats[k] || 0) >= thr);
  // a season people remember: double the bar in anything
  const isStar = (p) => CFG.notable.some(([k, thr]) => (p.stats[k] || 0) >= thr * 2);

  async function load() {
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await EBKD.unpack(res);
      S.players = data.players;
      // the first season on file, not a typed-in year: MLB starts in 1990 and the NHL in 1979-80
      CFG.yMin = S.players.reduce((y, p) => Math.min(y, p.season), CFG.yMin);
      for (const p of S.players) {
        if (!p.id) continue;
        const grp = p.grp || p.pos;
        let b = S.byId.get(p.id);
        if (!b) { b = { id: p.id, name: p.name, grp, min: p.season, max: p.season }; S.byId.set(p.id, b); }
        b.min = Math.min(b.min, p.season); b.max = Math.max(b.max, p.season);
        if (!S.posIndex.has(grp)) S.posIndex.set(grp, new Set());
        S.posIndex.get(grp).add(p.id);
      }
      await EBKD.rest();
      for (const [grp, set] of S.posIndex) S.posIndex.set(grp, [...set]);
      S.sideIndex = {};
      for (const b of S.byId.values()) (S.sideIndex[sideOf(b.grp)] = S.sideIndex[sideOf(b.grp)] || []).push(b);
      S.notable = S.players.filter((p) => p.id && isNotable(p));
      await EBKD.rest();
      S.place = EBKQuiz.fameOf(S.players, CFG.notable);
      S.best = getBest();
      $("#best").textContent = S.best;
      await view.ready();
      $("#loading").hidden = true;
      $("#game").hidden = false;
      // the sheet is there, its numbers are not: nothing counts before the player starts
      app0.classList.add("is-start"); view.paint();
      EBKG.start($(".sl-sheet"), duel.open({ rule: "One real season, and the ball sits on the name. Say whose it is inside seven seconds; one miss ends the run.", same: "The same seasons in the same order: seven seconds each.", go: "Show the numbers", stub: "7 sec" }), () => {
        app0.classList.remove("is-start");
        try { window.EBKA && EBKA.send("start"); } catch (e) {}
        newRun(); EBKG.focus($(".sl-sheet h1"));
      });
    } catch (e) {
      const band = $("#loading");
      band.hidden = false;
      EBKG.fail(band, "The sheet didn’t load.", load);
    }
  }

  function newRun() { S.score = 0; S.exactLeft = EXACT_REVEALS; view.run(); S.run = duel.begin(S.best); $("#score").textContent = 0; nextRound(); }

  function seasonRange(season) {
    const W = 3;
    let lo = season - ((dice() * (W + 1)) | 0);
    lo = Math.min(Math.max(lo, CFG.yMin), CFG.yMax - W);
    return [lo, lo + W];
  }

  // the rounds of one seed: big seasons of known players first, then rarer ones
  function deal(seed) {
    const run = EBKQuiz.climb(S.notable, S.place, seed, "sl", isStar);
    return { next() { const r = run.next(), p = r.at; dice = r.rnd; const range = seasonRange(p.season), options = pickOptions(p, r.near); return { at: p, who: p.name, range, options, sign: p.id + p.season + CFG.display.map(([k]) => p.stats[k]).join() + options.map((o) => o.id).join() }; } };
  }
  const duel = EBKG.runs({ key: "sl", path: "stat-line", title: "Guess the Stat Line", sport: SPORT, name: NAME, best: $("#best"), deal });

  function pickOptions(mystery, near) {
    const grp = mystery.grp || mystery.pos;
    const side = sideOf(grp);
    const samePos = (S.posIndex.get(grp) || []).map((id) => S.byId.get(id)).filter((b) => b.id !== mystery.id && b.name !== mystery.name);
    const known = samePos.filter((b) => near(b.id));
    const era = (known.length >= 6 ? known : samePos).filter((b) => b.max >= mystery.season - 6 && b.min <= mystery.season + 6);
    const samePool = (era.length >= 2 ? era : samePos).slice();
    const picks = [];
    while (picks.length < 2 && samePool.length) picks.push(take(samePool));
    const free = (S.sideIndex[side] || []).filter((b) => b.id !== mystery.id && b.name !== mystery.name && !picks.some((x) => x.id === b.id)), sideEra = free.filter((b) => near(b.id) && b.max >= mystery.season - 6 && b.min <= mystery.season + 6), sidePool = sideEra.length ? sideEra : free;
    if (sidePool.length) picks.push(take(sidePool));
    const fb = samePos.filter((b) => !picks.some((x) => x.id === b.id));
    while (picks.length < 3 && fb.length) picks.push(take(fb));
    const opts = picks.map((b) => ({ id: b.id, name: b.name }));
    opts.push({ id: mystery.id, name: mystery.name });
    return shuffle(opts);
  }

  let bornAt = 0;
  function nextRound() {
    bornAt = performance.now();          // it came up under a tap: Start, Next or Play again
    clearTimeout(endTO);
    const r = S.run.next();
    S.mystery = r.at;
    S.answerId = S.mystery.id;
    S.exactShown = false;
    S.range = r.range;
    S.locked = false; S.said = "";
    S.options = r.options;
    preloadImg(photo(S.mystery.headshot));           // reveal photo, ahead of time
    render();
    view.round();
    rtStart();
  }

  function render() {
    const m = S.mystery;
    $("#pos-line").textContent = posName(m.pos);
    $("#team-line").innerHTML = teamLine(m);
    seasonBadge(S.exactShown);

    // CFB and soccer sources carry no games count (always 0): skip the row
    const rows = m.games ? [`<div class="s-cell g"><div class="s-v">${m.games}</div><div class="s-k">Games</div></div>`] : [];
    for (const [k, label] of CFG.display) {
      if (m.stats[k] == null) continue;
      rows.push(`<div class="s-cell${+m.stats[k] ? "" : " z"}"><div class="s-v">${fmt(m.stats[k], decOf(k))}</div><div class="s-k">${label}</div></div>`);
    }
    $("#statline").innerHTML = rows.join("");
    view.fit($("#statline"));

    $("#lifelines").hidden = false;
    const eb = $("#reveal-exact");
    if (S.exactShown) { eb.disabled = true; eb.textContent = "That is the season"; }
    else if (S.exactLeft <= 0) { eb.disabled = true; eb.textContent = "No season hints left"; }
    else { eb.disabled = false; eb.textContent = `Show the exact season (${S.exactLeft} left)`; }

    const ol = $("#options");
    ol.innerHTML = "";
    for (const o of S.options) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "answer pick";
      b.innerHTML = `<span class="lb">${EBKG.esc(o.name)}</span>`;
      b.addEventListener("click", (e) => { e.stopPropagation(); if (performance.now() - bornAt > 280) guess(o.id, b); });   // the second tap of a double tap is not an answer
      ol.appendChild(b);
    }
    EBKG.dress(ol);
    $("#banner").textContent = ""; $("#banner").className = "banner";
    $("#reveal").hidden = true;
    $("#next-row").hidden = true; $("#next-row").innerHTML = "";
  }

  function guess(id, btn) {
    if (S.locked) return;
    S.locked = true;
    rtStop();
    const correct = id === S.answerId; S.said = (S.byId.get(id) || {}).name || "";
    const m = S.mystery;
    [...$("#options").children].forEach((b, i) => {
      b.disabled = true;
      if (S.options[i].id === S.answerId) b.classList.add("is-right");
      else if (b === btn) b.classList.add("is-wrong");
    });
    $("#lifelines").hidden = true;
    sfx(correct ? "correct" : "wrong");
    const banner = $("#banner");
    if (correct) {
      S.score += 1;
      $("#score").textContent = S.score;
      if (S.score > S.best) { S.best = S.score; setBest(S.best); }
      banner.textContent = duel.right(S.score, S.best); banner.className = "banner good";
      showReveal(m); view.told("right"); addBtn("Next player", "primary", nextRound); toldAt = performance.now();
    } else {
      ebkRecord(S.score);
      banner.textContent = "Wrong!"; banner.className = "banner bad";
      showReveal(m); view.told("wrong"); addBtn("New run", "primary", newRun);
      endSoon();
    }
  }

  function showReveal(m) {
    const r = $("#reveal");
    r.innerHTML = `<img alt="" /><p class="pr-name">${EBKG.esc(m.name)}</p><p class="pr-meta">${posName(m.pos)}</p>`;
    r.classList.toggle("is-long", m.name.length > 20);
    EBKG.face($("img", r), photo(m.headshot));
    r.hidden = false;
    seasonBadge(true);
    $("#team-line").innerHTML = teamLine(m);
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

  // quick hands: 1 to 4 answer, E shows the season, and once a line is told any tap or key moves on
  function goOn() {
    if (!S.locked || app0.classList.contains("dp-over") || performance.now() - toldAt < 280) return;
    if (S.mystery && $("#banner").classList.contains("good")) nextRound(); else { clearTimeout(endTO); view.over(S.mystery); }
  }
  const app0 = $("#app");
  $("#game").addEventListener("click", (e) => { if (!e.target.closest("a")) goOn(); });
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $("#game").hidden || app0.classList.contains("is-start") || document.documentElement.classList.contains("menu-open") || (e.target.closest && e.target.closest("input, textarea, select, .ebk-modal-back"))) return;
    const k = "1234".indexOf(e.key);
    if (!S.locked && k >= 0 && e.key.length === 1) { e.preventDefault(); $("#options").children[k].click(); }
    else if (!S.locked && /^e$/i.test(e.key)) $("#reveal-exact").click();
    else if (S.locked && /^(Enter| |ArrowRight|[1-4])$/.test(e.key) && !(e.target.closest && e.target.closest("a, button") && !e.target.closest("#game"))) { e.preventDefault(); goOn(); }
  });

  $("#reveal-exact").addEventListener("click", () => {
    if (S.locked || S.exactShown || S.exactLeft <= 0) return;
    S.exactShown = true; S.exactLeft--;
    render();
  });

  load();
})();
