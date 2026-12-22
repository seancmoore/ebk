/* EBK · Player Grid — daily immaculate-grid. One board per sport per day
   (resets midnight ET), one attempt, scored on community rarity. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);
  const ROSTER_URL = (SPORT === "nfl" ? "/data/grid-roster.json" : "/data/" + SPORT + "/grid-roster.json") + "?v=18";
  const BEST_KEY = SPORT === "nfl" ? "ebk_grid_best" : "ebk_grid_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=r1"; document.head.appendChild(s); } })();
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

  // ---- presentation: LED scoreboard digits (EBKKit, /js/ebk-kit.js) ----
  const pad2 = (v) => (+v < 10 ? "0" : "") + v;
  function led(el, v) {
    if (!el) return;
    if (window.EBKKit) EBKKit.seg(el, pad2(v), String(v)); else el.textContent = v;
  }

  // ---- shot clock ----
  let rtTO = null, rtLowTO = null, rtEl = null;
  function rtBar() {
    if (rtEl) return rtEl;
    rtEl = document.createElement("div");
    rtEl.className = "round-timer";
    rtEl.innerHTML = '<div class="fill"></div>';
    $("#game").prepend(rtEl);
    return rtEl;
  }
  function rtStart() {
    const fill = $(".fill", rtBar());
    clearTimeout(rtTO); clearTimeout(rtLowTO);
    fill.classList.remove("low");
    fill.style.transition = "none";
    fill.style.transform = "scaleX(1)";
    void fill.offsetWidth;
    fill.style.transition = `transform ${SHOT_MS}ms linear`;
    fill.style.transform = "scaleX(0)";
    rtLowTO = setTimeout(() => { if (!S.over) fill.classList.add("low"); }, SHOT_MS - 5000);
    rtTO = setTimeout(shotClockOut, SHOT_MS);
  }
  function rtStop() {
    clearTimeout(rtTO); clearTimeout(rtLowTO);
    if (!rtEl) return;
    const fill = $(".fill", rtEl);
    fill.style.transition = "none";
    fill.style.transform = getComputedStyle(fill).transform;
  }

  function shotClockOut() {
    if (S.over) return;
    if (S.active != null) closeModal();
    sfx("timeout");
    flash("Shot clock! That entry is gone.", false);
    consumeEntry();
  }

  function setEntries(n) {
    S.entries = n;
    const el = $("#entries");
    if (el) {
      led(el, n);
      el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    }
  }

  // an entry was used (guess or timeout) — end the game or rearm the clock
  function consumeEntry() {
    setEntries(S.entries - 1);
    const resolved = S.cells.filter((c) => c !== null).length;
    if (S.entries <= 0 || resolved >= 9) { finish(); return; }
    saveProgress();
    rtStart();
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
  const photo = (url) => (EBKD.img ? EBKD.img(url, 128) : url);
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
    if (S.over) return;
    saveLocalPlay({ cells: serializeCells(), board: boardKeys(), score: S.score, entries: S.entries, done: false, ts: Date.now() });
  }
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
      led($("#best"), S.best);
      // entries-left chip in the header
      const gs = document.querySelector(".gscore");
      if (gs && !$("#entries")) {
        const chip = document.createElement("div");
        chip.className = "chip";
        chip.innerHTML = '<span class="k">Entries</span><span class="v w" id="entries">9</span>';
        gs.insertBefore(chip, gs.firstChild);
      }
      $("#loading").hidden = true;
      $("#game").hidden = false;
      startDaily();
    } catch (e) {
      $("#loading").textContent = "Couldn't load player data. " + e.message;
    }
  }

  function startDaily() {
    try { window.EBKA && EBKA.send("start"); } catch (e) {}
    S.date = etDate();
    const saved = loadLocalPlay();
    if (saved && saved.done) { showCompleted(saved); return; }   // already played today
    buildBoard();
    if (saved && saved.cells) { restoreBoard(saved.board); resumeProgress(saved); }   // mid-game refresh
    else {
      setEntries(ENTRIES);
      $("#status-line").textContent =
        "Daily grid · " + S.date + ". Everyone plays this exact board. One attempt: 9 entries, 20s shot clock.";
    }
    render();
    if (!S.over) rtStart();
    whenUser(checkRemotePlay);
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
    led($("#score"), 0);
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
    led($("#score"), S.score);
    setEntries(saved.entries != null ? saved.entries : ENTRIES);
    $("#status-line").textContent =
      "Daily grid · " + S.date + ", resumed. One attempt: " + S.entries + " entries left.";
    if (S.entries <= 0) { S.over = true; finish(); }
  }

  // restore a finished daily (this device or another, via Firestore)
  function showCompleted(saved) {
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
    led($("#score"), S.score);
    const total = saved.rarity != null ? saved.rarity : (S.pts ? S.pts.reduce((a, b) => a + (b || 0), 0) : 0);
    $("#status-line").innerHTML = statusStrip("You've played today's " + SPORT.toUpperCase() + " grid", S.score, total);
    render();
    const row = $("#end-row"); row.hidden = false; row.innerHTML = "";
    addShareBtn(row, total);
    addBtn(row, "Back to EBK", "ghost", () => (location.href = "/" + SPORT));
    // Returning to a grid already played is the highest-value moment to point
    // at the four still open, not to show a countdown and a way out.
    try { window.EBKDaily && EBKDaily.markPlayed(S.date); } catch (e) {}
    showDailyCard();
  }

  function critLabel(c) {
    if (c.type === "team")
      // Team logos are hotlinked to third-party CDNs and can fail without notice.
      // Drop the broken image rather than render a broken-image glyph — the axis
      // name alone is still a complete, playable header.
      return `<span class="gh-coin"><img class="gh-logo" src="${LEAGUE.logo(c.key)}" alt="${c.label}" loading="lazy" onerror="this.parentNode.remove()" /></span>` +
             `<span class="gh-name">${c.label}</span>`;
    return `<span class="gh-name">${c.label}</span>`;
  }

  function render() {
    const g = $("#grid");
    g.innerHTML = "";
    g.appendChild(headerCell("corner", '<span class="k-ball auto" aria-hidden="true"></span>'));
    S.cols.forEach((c) => g.appendChild(headerCell("", critLabel(c))));
    for (let r = 0; r < 3; r++) {
      g.appendChild(headerCell("", critLabel(S.rows[r])));
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        g.appendChild(cellEl(idx, S.cells[idx]));
      }
    }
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
      const head = state.headshot
        ? `<img class="cell-ph" src="${photo(state.headshot)}" alt="" loading="lazy" onerror="this.remove()" />`
        : `<div class="cell-ph ph-blank"></div>`;
      const pts = (S.pts && S.pts[idx] != null) ? `<div class="cell-pts">+${S.pts[idx]}</div>` : "";
      d.innerHTML = head + `<div class="cell-name">${state.name}</div>` + pts;
    } else if (state === "dead") {
      d.classList.add("dead");
      d.innerHTML = `<div class="cell-plus">✕</div>`;
    } else {
      d.innerHTML = `<div class="cell-plus" aria-hidden="true">＋</div>`;
      d.addEventListener("click", () => { if (!S.over) openModal(idx); });
      // keyboard + screen readers: an open square is a button
      d.tabIndex = 0; d.setAttribute("role", "button");
      d.setAttribute("aria-label", "Name a player for " + S.rows[(idx / 3) | 0].label + " and " + S.cols[idx % 3].label);
      d.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); d.click(); } });
    }
    return d;
  }

  // ---- guess modal + autocomplete ----
  function openModal(idx) {
    S.active = idx;
    const r = S.rows[(idx / 3) | 0], c = S.cols[idx % 3];
    $("#m-title").textContent = "Name a player";
    $("#m-sub").innerHTML = `<b>${r.label}</b> &nbsp;×&nbsp; <b>${c.label}</b>`;
    $("#m-msg").textContent = "";
    const ac = $("#ac"); ac.value = "";
    $("#ac-list").hidden = true;
    $("#modal").hidden = false;
    setTimeout(() => ac.focus(), 30);
  }
  function closeModal() { $("#modal").hidden = true; S.active = null; }

  function renderAC(q) {
    const list = $("#ac-list");
    const qW = foldW(q), qC = foldC(qW);
    if (qC.length < 2) { list.hidden = true; return; }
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
    if (!items.length) { list.innerHTML = `<div class="ac-empty">No players found</div>`; list.hidden = false; return; }
    list.innerHTML = items.map((p, i) =>
      `<div class="ac-item" data-i="${i}"><span>${p.name}</span><span class="ac-meta">${p.pos} · ${p.min}–${p.max}</span></div>`
    ).join("");
    [...list.children].forEach((el) => {
      if (el.dataset.i == null) return;
      el.addEventListener("click", () => submitGuess(S.acItems[+el.dataset.i]));
    });
    list.hidden = false;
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
      const sc = $("#score"); led(sc, S.score);
      sc.classList.remove("pop"); void sc.offsetWidth; sc.classList.add("pop");
      if (S.score > S.best) { S.best = S.score; setBest(S.best); led($("#best"), S.best); }
    } else {
      S.cells[idx] = "dead";
    }
    S.lastIdx = idx;
    closeModal();
    render();
    sfx(ok ? "fill" : "wrong");
    flash(ok ? `✓ ${p.name} fits!` : `✕ ${p.name} doesn't fit that square.`, ok);
    consumeEntry();
  }

  function flash(msg, good) {
    const b = $("#banner"); b.textContent = msg; b.className = "banner " + (good ? "good" : "bad");
  }

  // finished-grid readout: an LED-style data strip (Filled / Rarity / Resets)
  // with the full sentence kept for screen readers
  function statusStrip(lead, score, total) {
    const reset = hoursToReset();
    return `<span class="k-sr">${lead}: ${score} of 9 filled, rarity score ${total} of 900 (rarer picks score more), new grid in ${reset}.</span>` +
      `<span class="g-strip" aria-hidden="true">` +
      `<span><b class="k-dv">${score}<small>/9</small></b><span class="k-dk">Filled</span></span>` +
      `<span><b class="k-dv y">${total}<small>/900</small></b><span class="k-dk">Rarity</span></span>` +
      `<span><b class="k-dv w">${reset}</b><span class="k-dk">New grid in</span></span>` +
      `</span>`;
  }

  function finish() {
    S.over = true;
    rtStop();
    sfx(S.score === 9 ? "best" : "over");
    ebkRecord(S.score);
    flash(S.score === 9 ? "Immaculate! 9/9 🎉" : `You filled ${S.score}/9.`, S.score >= 5);
    $("#status-line").textContent = `Daily grid done: ${S.score}/9 filled. Scoring rarity…`;
    const row = $("#end-row"); row.hidden = false; row.innerHTML = "";
    addBtn(row, "Back to EBK", "primary", () => (location.href = "/" + SPORT));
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
    $("#status-line").innerHTML = statusStrip("Daily " + S.date, S.score, total);
    const erow = $("#end-row"); erow.hidden = false; erow.innerHTML = "";
    addShareBtn(erow, total);
    addBtn(erow, "Back to EBK", "ghost", () => (location.href = "/" + SPORT));
    // save the finished play first: the daily card counts today's done grids
    // from these local records, so it would still read this one as unfinished
    const cells = serializeCells();
    saveLocalPlay({ cells, board: boardKeys(), score: S.score, rarity: total, pts, done: true, ts: Date.now() });
    try { window.EBKDaily && EBKDaily.markPlayed(S.date); } catch (e) {}
    showDailyCard();
    try {
      if (window.EBKF)
        EBKF.saveGridPlay(SPORT, S.date, { cells, score: S.score, rarity: total, pts }).catch(() => {
          const el = $("#status-line");
          if (el) el.innerHTML += ' <span class="muted">· ⚠ couldn\'t sync to the leaderboard</span>';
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

  async function doShare(total) {
    const text = shareText(total);
    try {
      if (navigator.share) { await navigator.share({ text: text }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    try {
      await navigator.clipboard.writeText(text);
      flash("Result copied. Paste it anywhere.", true);
      return;
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      flash("Result copied. Paste it anywhere.", true);
    } catch (e) {
      flash("Couldn't copy. Long-press to select your result.", false);
    }
  }

  function addShareBtn(row, total) {
    addBtn(row, "Share result", "primary", function () { doShare(total); });
  }

  // Finishing a grid used to dead-end on "Back to EBK" while four other daily
  // grids sat live and unmentioned. Show what is still open today, and the
  // streak this play just extended, at the one moment the player is engaged.
  function showDailyCard() {
    try {
      if (!window.EBKDaily) return;
      const shell = $("#game");
      if (!shell) return;
      const old = shell.querySelector(".daily-card");
      if (old) old.remove();
      const card = EBKDaily.card({ exclude: SPORT });
      // sit directly under the end buttons, above the eligibility footnote
      const foot = shell.querySelector("p.center.muted:last-of-type");
      if (foot && foot !== $("#status-line")) shell.insertBefore(card, foot);
      else shell.appendChild(card);
    } catch (e) {}
  }

  function addBtn(row, label, kind, fn) {
    const b = document.createElement("button");
    b.className = "gbtn " + kind; b.textContent = label;
    b.addEventListener("click", fn); row.appendChild(b);
  }

  $("#ac").addEventListener("input", (e) => renderAC(e.target.value));
  $("#m-cancel").addEventListener("click", closeModal);
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

  load();
})();
