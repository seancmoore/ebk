/* EBK · the daily grid's rules: what a square can ask for, who fits it, and which board a date deals.
   No page and no player state in here. player-grid.js plays it, grid-answers.js opens it the day after,
   and tools/solvable.cjs, build_grid_roster.cjs run this same file in node.
     const E = EBKGrid("nfl", window.NFL); await E.load(); E.board("2026-12-26") -> { rows, cols, floor }
     E.deal("4821-m-DAL") -> a board that belongs to no day, for /<sport>/player-grid/unlimited
     E.answers(row, col) -> every player who fits that square; E.guess(player, row, col) -> how many would name him, estimated */
window.EBKGrid = function (SPORT, LEAGUE) {
  "use strict";
  const ROSTER_URL = (SPORT === "nfl" ? "/data/grid-roster.json" : "/data/" + SPORT + "/grid-roster.json") + "?v=19";
  // the first day this roster dealt on the live site. A new roster deals other boards, so when ROSTER_URL moves on,
  // move this to the day it goes live: the answer room opens no board that nobody was dealt.
  const BOARDS_FROM = "2026-12-26";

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

  const S = { R: [], crit: [], teams: [], specials: [] };   // R: one row per player; crit: every row or column a board can ask for, each with .set (indices into R)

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
  const shuffle = (a, rnd = Math.random) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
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

  // Search keys: the shown name, then other spellings fans type: a later
  // season's name ("Ben Chilwell"), FPL's short name ("Casemiro") and the
  // first + last word of a long legal name ("Bruno Fernandes"). They cost more
  // than the rest of the roster together, so a row makes its own when first
  // asked, and warm() makes them all in idle moments, before anybody types.
  function keysOf(a) {
    const nameW = foldW(a.name), ws = new Set();
    for (const n of [a.name, ...a.alts]) {
      const w = foldW(n), parts = w.split(" ");
      ws.add(w);
      if (parts.length >= 3) ws.add(parts[0] + " " + parts[parts.length - 1]);
    }
    ws.delete(nameW);
    const altW = [...ws];
    return a._keys = { nameW, nameC: foldC(nameW), altW, altC: altW.map(foldC) };
  }
  const ROW = {};
  ["nameW", "nameC", "altW", "altC"].forEach((k) => Object.defineProperty(ROW, k, { get() { return (this._keys || keysOf(this))[k]; } }));
  function warm() {
    let i = 0;
    const R = S.R, soon = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(f, 60);
    (function some() { for (const end = i + 250; i < end && i < R.length; i++) if (!R[i]._keys) keysOf(R[i]); if (i < R.length) soon(some); })();
  }

  function finishRoster() {
    S.R.forEach((a) => Object.setPrototypeOf(a, ROW));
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
    // each player goes to the headings they carry (the same answer as asking satisfies() of every pair, many times quicker)
    const by = { team: new Map(), ach: new Map(), pos: new Map(), flag: new Map() };
    crit.forEach((c) => { const m = by[c.type], l = m.get(c.key); if (l) l.push(c); else m.set(c.key, [c]); });
    S.R.forEach((p, i) => {
      const put = (l) => { if (l) for (const c of l) c.set.add(i); };
      p.teams.forEach((k) => put(by.team.get(k))); p.ach.forEach((k) => put(by.ach.get(k))); p.positions.forEach((k) => put(by.pos.get(k)));
      by.flag.forEach((l, k) => { if (k === "r1" ? p.r1 : p.undrafted) put(l); });
    });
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

  // The board of a date (YYYY-MM-DD, ET). Each floor restarts from the same seed,
  // so it stays a pure function of the sport, the date and the roster.
  function board(date) {
    for (const floor of FLOORS) {
      const g = generate(floor, seededRng(SPORT + "|" + date));
      if (g) return { rows: g.rows, cols: g.cols, floor };
    }
    return null;
  }
  // Boards without end (/<sport>/player-grid/unlimited): "4821-m" or "4821-h-DAL" is a number, a level and, if asked
  // for, a club that is always on it. LEVELS: the thinnest square has at least the first number of names and fewer than
  // the second, so easy means "plenty of names fit everywhere", measured over 400 boards a sport. A club that shares few
  // players (Utah, Luton) cannot fill every level: the range opens step by step and `thin` says what really came out.
  const LEVELS = { nfl: { e: [20, 1e9], m: [10, 20], h: [4, 10] }, nba: { e: [20, 1e9], m: [11, 20], h: [4, 11] }, mlb: { e: [40, 1e9], m: [15, 40], h: [4, 15] },
    nhl: { e: [28, 1e9], m: [10, 28], h: [4, 10] }, soccer: { e: [6, 1e9], m: [4, 7], h: [2, 4] } }[SPORT];
  const readCode = (t) => { const m = /^([1-9]\d{0,5})-([emh])(?:-([A-Za-z0-9]{1,4}))?$/.exec(t || ""); return m && (!m[3] || S.teams.some((x) => String(x.key) === m[3])) ? { n: +m[1], level: m[2], team: m[3] || "" } : null; };
  const codeOf = (o) => o.n + "-" + o.level + (o.team ? "-" + o.team : "");
  let dealt = {};                                     // the last board, so asking twice costs nothing
  const deal = (code) => (dealt.code === code ? dealt : dealt = { code, board: dealNew(code) }).board;
  function dealNew(code) {
    const o = readCode(code); if (!o) return null;
    const own = S.teams.find((x) => String(x.key) === o.team), all = S.teams.filter((x) => x !== own), [lo, hi] = LEVELS[o.level];
    for (const [min, max] of [[lo, hi], [Math.max(Math.min(lo, 4), Math.ceil(lo / 2)), hi], [4, 1e9], [2, 1e9], [1, 1e9]]) {
      const rnd = seededRng(SPORT + "|free|" + codeOf(o));
      for (let t = 0; t < 1500; t++) {
        const nSp = 1 + ((rnd() * (o.level === "e" ? 3 : 2)) | 0), sp = shuffle(S.specials.slice(), rnd).slice(0, nSp);
        const picks = shuffle((own ? [own] : []).concat(shuffle(all.slice(), rnd)).slice(0, 6 - nSp).concat(sp), rnd), rows = picks.slice(0, 3), cols = picks.slice(3);
        if (!rows.every((r) => cols.every((c) => enough(r, c, min)))) continue;
        if (max < 1e9 && rows.every((r) => cols.every((c) => enough(r, c, max)))) continue;
        return { rows, cols, thin: Math.min(...rows.map((r) => Math.min(...cols.map((c) => answers(r, c).length)))) };
      }
    }
    return own ? dealNew(codeOf({ n: o.n, level: o.level, team: "" })) : null;
  }
  // a board as a saved play keeps it: ["team:DAL", ...], three rows then three columns
  function fromKeys(keys) {
    const picks = (keys || []).map((k) => S.crit.find((c) => c.type + ":" + c.key === k));
    return picks.length !== 6 || picks.some((c) => !c) ? null : { rows: picks.slice(0, 3), cols: picks.slice(3, 6) };
  }
  const answers = (r, c) => [...r.set].filter((i) => c.set.has(i) && fits(S.R[i], r, c)).map((i) => S.R[i]);

  // How often a player would be named for a square if everybody played: an estimate from the roster alone (years played,
  // marks reached, how long ago), as a part of 1. player-grid.js leans on it until enough real picks are in, because on
  // a quiet day every pick would otherwise be "everyone's pick" and score 5 of 100. Not a count of anything.
  const FADE = 8;                                     // years after which a retired player counts half
  function guess(p, r, c) {
    const last = S.last || (S.last = S.R.reduce((m, x) => Math.max(m, x.max), 0));
    const w = (x) => Math.pow((x.max - x.min + 1) / 4 + x.ach.size, 2.5) * Math.pow(.5, (last - x.max) / FADE);
    const all = answers(r, c).reduce((t, x) => t + w(x), 0);
    return all ? w(p) / all : 1;
  }

  async function load() {
    // precomputed roster first; the full dataset is the fallback
    let ok = false;
    try { const r = await fetch(ROSTER_URL); if (r.ok) { hydrateRoster(await r.json()); ok = true; } } catch (e) {}
    if (!ok) {
      const res = await fetch(EBKD.dataUrl(SPORT));
      if (!res.ok) throw new Error("HTTP " + res.status);
      const full = await EBKD.unpack(res);
      EBKD.mergeCareer(full, await EBKD.loadCareer(SPORT));    // full careers, like the precomputed roster
      buildRoster(full);
    }
    buildCriteria();
    setTimeout(warm, 1500);
  }

  // Past boards. One played on its own day is saved under ebk_daily_, one played later under ebk_past_, so the
  // streak and the day's card (ebk-daily.js reads ebk_daily_ only) never count a late one.
  const stepDay = (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const pastDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d || "") && d >= BOARDS_FROM && d < etDate() && !isNaN(Date.parse(d)) && stepDay(d, 0) === d;
  const longDay = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
  function finished(d) {
    for (const k of ["daily", "past"]) try { const s = JSON.parse(localStorage.getItem("ebk_" + k + "_" + SPORT + "_" + d)); if (s && s.done) return s; } catch (e) {}
    return null;
  }
  // the newest past board this browser has not finished
  function missed(not) {
    for (let d = stepDay(etDate(), -1), n = 0; d >= BOARDS_FROM && n < 60; d = stepDay(d, -1), n++) if (d !== not && !finished(d)) return d;
    return null;
  }

  return { S, CFG, GEN_ATTEMPTS, FLOORS, BOARDS_FROM, load, buildRoster, hydrateRoster, buildCriteria, fits, board, LEVELS, readCode, codeOf, deal, fromKeys, answers, guess, foldW, foldC, etDate, stepDay, pastDay, longDay, finished, missed };
};
