/* EBK · Career Path — all clues shown as facts; name the player.
   Sport-aware via <body data-sport>. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const rand = (a) => a[(Math.random() * a.length) | 0];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const take = (a) => a.splice((Math.random() * a.length) | 0, 1)[0];
  // reveal-sized photo (raw headshots are up to 600px / several MB)
  const photo = (url) => (EBKD.img ? EBKD.img(url, 160) : url);

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);
  const BEST_KEY = SPORT === "nfl" ? "ebk_careerpath_best_v2" : "ebk_careerpath_" + SPORT + "_best";
  (function () { if (!window.EBKF) { var s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=r1"; document.head.appendChild(s); } })();
  const ebkRecord = (score) => { try { window.EBKF && EBKF.recordScore(SPORT, "career-path", score); } catch (e) {} };
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };
  // ---- presentation: LED scoreboard digits + clue icons ----
  const pad2 = (v) => (+v < 10 ? "0" : "") + v;
  function led(el, v) {
    if (!el) return;
    if (window.EBKKit) EBKKit.seg(el, pad2(v), String(v)); else el.textContent = v;
  }
  const ico = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  const ICON = {
    draft: ico('<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 8v2M14 14v2"/>'),
    college: ico('<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c3.5 2.2 8.5 2.2 12 0v-4.5"/>'),
    career: ico('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    teampath: ico('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H16"/>'),
  };
  const BALL = '<span class="k-ball auto" aria-hidden="true"></span>';
  const ROUND_MS = 12000;               // per-round clock; timeout ends the run

  // ---- round timer ----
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
    fill.style.transition = `transform ${ROUND_MS}ms linear`;
    fill.style.transform = "scaleX(0)";
    rtLowTO = setTimeout(() => { if (!S.solved) fill.classList.add("low"); }, ROUND_MS - 2500);
    rtTO = setTimeout(timeUp, ROUND_MS);
  }
  function rtStop() {
    clearTimeout(rtTO); clearTimeout(rtLowTO);
    if (!rtEl) return;
    const fill = $(".fill", rtEl);
    fill.style.transition = "none";
    fill.style.transform = getComputedStyle(fill).transform;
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
    showReveal(S.mystery);
    addBtn("New run", "primary", newRun);
    addBtn("Back to EBK", "ghost", () => (location.href = "/" + SPORT));
  }

  // cache the reveal photo so it never pops in late
  function preloadImg(src, ms = 1800) {
    return new Promise((resolve) => {
      if (!src) return resolve();
      const img = new Image();
      const done = () => { clearTimeout(to); resolve(); };
      const to = setTimeout(done, ms);
      img.onload = done; img.onerror = done;
      img.src = src;
    });
  }

  const CFG = {
    nfl: {
      icon: "🏈", seasonFmt: (y) => String(y),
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
      icon: "🏀", seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      facts: ["position", "career", "teampath"],
      posNames: { PG: "Point Guard", SG: "Shooting Guard", SF: "Small Forward",
                  PF: "Power Forward", C: "Center", G: "Guard", F: "Forward" },
      notable: [["ppg", 10], ["pts", 500], ["rpg", 6], ["apg", 4]],
    },
    mlb: {
      icon: "⚾", seasonFmt: (y) => String(y),
      facts: ["position", "career", "teampath"],
      posNames: { P: "Pitcher", C: "Catcher", "1B": "First Base", "2B": "Second Base",
                  "3B": "Third Base", SS: "Shortstop", OF: "Outfield", DH: "Designated Hitter" },
      notable: [["hr", 12], ["hits", 120], ["rbi", 60], ["runs", 60], ["sb", 20],
                ["w", 8], ["k", 100], ["sv", 10]],
    },
    nhl: {
      icon: "🏒", seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
      facts: ["position", "career", "teampath"],
      posNames: { C: "Center", L: "Left Wing", R: "Right Wing", D: "Defense", G: "Goalie", F: "Forward" },
      notable: [["pts", 30], ["g", 15], ["a", 20], ["w", 15], ["sv", 600], ["so", 3]],
    },
    cfb: {
      icon: "🏈", seasonFmt: (y) => String(y),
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
      icon: "⚽", seasonFmt: (y) => (y - 1) + "-" + String(y).slice(2),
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
  const posName = (p) => CFG.posNames[p] || p;

  const S = {
    careers: new Map(), pool: [], colleges: {},
    mystery: null, options: [],
    score: 0, best: 0, locked: false,
  };

  async function load() {
    // college logos (NFL) download alongside the dataset, not after it
    const collP = CFG.facts.includes("college")
      ? fetch("/data/colleges.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : null;
    try {
      const res = await fetch(DATA_URL);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = EBKD.inflate(await res.json());
      // pre-window seasons of the same players, so a career starts at his real debut
      EBKD.mergeCareer(data, await EBKD.loadCareer(SPORT));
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
      for (const c of S.careers.values()) {
        // household-name filter: at least one star season, or a multi-year
        // run of notable ones — no one-week wonders as the mystery player
        if (!(c.star || (c.nSeasons || 0) >= 3)) continue;
        const yrs = [...c.years.keys()].sort((a, b) => a - b);
        c.min = yrs[0]; c.max = yrs[yrs.length - 1]; c.count = yrs.length;
        c.path = teamPath(yrs, c.years, (t) => LEAGUE.keyOf(t));
        S.pool.push(c);
      }

      S.best = getBest();
      led($("#best"), S.best);
      $("#loading").hidden = true;
      $("#game").hidden = false;
      try { window.EBKA && EBKA.send("start"); } catch (e) {}
      newRun();
    } catch (e) {
      $("#loading").textContent = "Couldn't load player data. " + e.message;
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

  const teamTag = (k) => (LEAGUE.logo(k) ? `<img class="tlogo" src="${LEAGUE.logo(k)}" alt="" /> ` : "") + LEAGUE.name(k);
  const collegeTag = (name) => { if (!name) return "Unknown"; const u = S.colleges[name]; return u ? `<img class="tlogo" src="${u}" alt="" /> ${name}` : name; };

  // "2000-01 to 2013-14 · 13 seasons" as two mono LED chips and a count,
  // so hyphenated seasons never run into a range dash
  function careerSpan(c) {
    const a = CFG.seasonFmt(c.min), b = CFG.seasonFmt(c.max), n = c.count + " season" + (c.count > 1 ? "s" : "");
    const chips = a === b
      ? `<span class="k-mled cp-yr"><i>in</i> ${a}</span>`
      : `<span class="k-mled cp-yr"><i>from</i> ${a}</span><span class="k-mled cp-yr"><i>to</i> ${b}</span>`;
    return `<span class="cp-span">${chips}<span class="cp-n">${n}</span></span>`;
  }

  function facts(c) {
    const draft = c.dy
      ? `${c.dy} · Round ${c.dr || "?"} · Pick ${c.dp || "?"}${c.dt ? " · " + teamTag(c.dt) : ""}`
      : "Undrafted";
    const all = {
      position: { icon: BALL, k: "Position", v: posName(c.pos) },
      draft: { icon: ICON.draft, k: "Draft", v: draft },
      college: { icon: ICON.college, k: "College", v: collegeTag(c.college) },
      career: { icon: ICON.career, k: "Career", v: careerSpan(c) },
      teampath: { icon: ICON.teampath, k: "Team path", v: c.path.map(teamTag).join('<span class="arr" aria-label="then">&rarr;</span>') },
    };
    return CFG.facts.map((key) => all[key]);
  }

  function pickOptions(c) {
    let cand = S.pool.filter((o) => o.id !== c.id && o.max >= c.min - 8 && o.min <= c.max + 8);
    if (cand.length < 6) cand = S.pool.filter((o) => o.id !== c.id);
    const byPos = {};
    cand.forEach((o) => { (byPos[o.pos] = byPos[o.pos] || []).push(o); });
    const picks = [];
    if (byPos[c.pos] && byPos[c.pos].length) picks.push(take(byPos[c.pos]));
    else { const sp = S.pool.filter((o) => o.id !== c.id && o.pos === c.pos); if (sp.length) picks.push(take(sp)); }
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

  function newRun() { S.score = 0; led($("#score"), 0); nextRound(); }

  function nextRound() {
    S.mystery = rand(S.pool);
    S.options = pickOptions(S.mystery);
    S.solved = false;
    S.wrongId = null;
    $("#banner").textContent = ""; $("#banner").className = "banner";
    $("#reveal").hidden = true;
    $("#next-row").hidden = true; $("#next-row").innerHTML = "";
    preloadImg(photo(S.mystery.headshot));           // reveal photo, ahead of time
    render();
    rtStart();
  }

  function render() {
    const fs = facts(S.mystery);
    const cl = $("#facts");
    cl.innerHTML = "";
    fs.forEach((f) => {
      const div = document.createElement("div");
      div.className = "clue";
      div.innerHTML = `<span class="c-icon">${f.icon}</span>` +
        `<div><div class="c-k">${f.k}</div><div class="c-v">${f.v}</div></div>`;
      cl.appendChild(div);
    });

    const ol = $("#options");
    ol.innerHTML = "";
    S.options.forEach((o) => {
      const b = document.createElement("button");
      b.className = "opt";
      b.textContent = o.name;
      if (S.solved) {
        b.disabled = true;
        if (o.id === S.mystery.id) b.classList.add("correct");
        else if (o.id === S.wrongId) b.classList.add("wrong");
      } else {
        b.addEventListener("click", () => guess(o.id));
      }
      ol.appendChild(b);
    });
  }

  function guess(id) {
    if (S.solved) return;
    S.solved = true;
    rtStop();
    const c = S.mystery;
    const correct = id === c.id;
    S.wrongId = correct ? null : id;
    render();
    sfx(correct ? "correct" : "wrong");
    const banner = $("#banner");
    if (correct) {
      S.score += 1;
      const sc = $("#score"); led(sc, S.score);
      sc.classList.remove("pop"); void sc.offsetWidth; sc.classList.add("pop");
      if (S.score > S.best) { S.best = S.score; setBest(S.best); led($("#best"), S.best); }
      banner.textContent = "Correct!"; banner.className = "banner good";
      showReveal(c);
      addBtn("Next player ›", "primary", nextRound);
    } else {
      ebkRecord(S.score);
      banner.textContent = "Wrong!"; banner.className = "banner bad";
      showReveal(c);
      addBtn("New run", "primary", newRun);
    }
    addBtn("Back to EBK", "ghost", () => (location.href = "/" + SPORT));
  }

  function showReveal(c) {
    const r = $("#reveal");
    const img = `<img alt="" src="${photo(c.headshot) || "/img/avatar.svg"}" onerror="this.onerror=null;this.src='/img/avatar.svg'" />`;
    r.innerHTML = `${img}<div class="pr-name">${c.name}</div>` +
      `<div class="pr-meta">${posName(c.pos)} · ${CFG.seasonFmt(c.min)}${c.max !== c.min ? " to " + CFG.seasonFmt(c.max) : ""}</div>`;
    r.hidden = false;
  }

  function addBtn(label, kind, fn) {
    const row = $("#next-row"); row.hidden = false;
    const b = document.createElement("button");
    b.className = "gbtn " + kind; b.textContent = label;
    b.addEventListener("click", fn); row.appendChild(b);
  }

  load();
})();
