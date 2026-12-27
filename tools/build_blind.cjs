#!/usr/bin/env node
/* EBK · Blind resume: /blind-resume (the daily five) and /<sport>/blind-resume (as many as you like, NFL, NBA, MLB, NHL), with public/js/blind.js, from
 * data/blind_pairs.json (made and checked once by tools/blind_pairs.cjs).   node tools/build_blind.cjs   # then page_meta, gen_sitemap, stamp_assets
 * Stops when a figure in our data is no longer the one that was checked. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), SRC = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "blind_pairs.json"), "utf8"));
const w = {}; for (const f of ["teams.js", "nba-teams.js", "mlb-teams.js", "nhl-teams.js", "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(w);
const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" }, LGS = Object.keys(NAME), CASES = 5;
// a row: label, format (0 whole, 1 or 2 decimals, 3 = .300, 9 = plus or minus), 1 = more is better, -1 = less is better
const G = ["Games", 0, 0], JOBS = {
  QB: ["nfl", "Quarterback", "3,500-yard passing seasons since 1999", [G, ["Passing yards", 0, 1], ["Touchdown passes", 0, 1], ["Interceptions", 0, -1], ["Rushing yards", 0, 1], ["Rushing touchdowns", 0, 1]], ["passing_yards", "passing_tds", null, "rushing_yards", "rushing_tds"]],
  RB: ["nfl", "Running back", "1,000-yard rushing seasons since 1999", [G, ["Rushing yards", 0, 1], ["Rushing touchdowns", 0, 1], ["Catches", 0, 1], ["Receiving yards", 0, 1]], ["rushing_yards", "rushing_tds", "receptions", "receiving_yards"]],
  WR: ["nfl", "Wide receiver", "1,000-yard receiving seasons since 1999", [G, ["Catches", 0, 1], ["Receiving yards", 0, 1], ["Touchdowns", 0, 1], ["Yards a catch", 1, 1]], ["receptions", "receiving_yards", "receiving_tds"]],
  NBA: ["nba", "", "20-point seasons since 2001-02", [G, ["Points a game", 1, 1], ["Rebounds a game", 1, 1], ["Assists a game", 1, 1], ["Threes a game", 1, 1]], ["ppg", "rpg", "apg", null]],
  BAT: ["mlb", "Hitter", "30-homer seasons since 1990", [G, ["Batting average", 3, 1], ["Home runs", 0, 1], ["RBI", 0, 1], ["Runs", 0, 1], ["Stolen bases", 0, 1]], ["avg", "hr", "rbi", "runs", "sb"]],
  PIT: ["mlb", "Pitcher", "15-win seasons since 1990", [G, ["Wins", 0, 1], ["ERA", 2, -1], ["Strikeouts", 0, 1]], ["w", "era", "k"]],
  FWD: ["nhl", "Forward", "80-point seasons since 1979-80", [G, ["Goals", 0, 1], ["Assists", 0, 1], ["Points", 0, 1], ["Plus-minus", 9, 1]], ["g", "a", "pts", "plus"]],
  GOL: ["nhl", "Goalie", "30-win seasons since 1979-80", [G, ["Wins", 0, 1], ["Save percentage", 3, 1], ["Goals against a game", 2, -1], ["Shutouts", 0, 1]], ["w", "svpct", "gaa", "so"]],
};
JOBS.NBA[1] = "NBA player";
const DB = {}; for (const l of LGS) { DB[l] = new Map(); for (const p of JSON.parse(fs.readFileSync(path.join(PUB, "data", l === "nfl" ? "" : l, "players.json"), "utf8")).players) DB[l].set(p.id + " " + p.season, p); }
const lab = (l, y) => l === "nba" || l === "nhl" ? y - 1 + "-" + String(y).slice(2) : String(y), num = (v, how) => how === 3 ? v.toFixed(3).replace(/^0/, "") : how === 9 ? (v > 0 ? "+" : "") + v : how ? v.toFixed(how) : v.toLocaleString("en-US");
const man = (k, id, v) => {
  const [l, , , , keys] = JOBS[k], p = DB[l].get(id.join(" ")); if (!p) throw new Error("season gone: " + id.join(" "));
  [["games", p.games], ...keys.map((s) => [s, s && (p.stats[s] || 0)])].forEach(([s, x], i) => { if (s && x !== v[i]) throw new Error(`${p.name} ${p.season} ${s}: checked ${v[i]}, now ${x}. Check it again in a second source.`); });
  return { name: p.name, year: lab(l, p.season), club: w.EBKEras.name(l, w[NAME[l]], p.team, p.season), pic: p.headshot || "", v: k === "WR" ? [...v, Math.round(v[2] / v[1] * 10) / 10] : v };
};
let h = 5; const flip = () => (h = (h * 48271) % 2147483647) % 2;
const pair = (x) => { const a = man(x.k, x.a, x.v[0]), b = man(x.k, x.b, x.v[1]); return { x, a, b, out: [x.k, flip(), a.v, b.v, x.n[0], x.n[1], Buffer.from(JSON.stringify([a, b].map((m) => [m.name, m.year, m.club, m.pic])), "utf8").toString("base64")] }; };
const put = (f, o) => { const j = JSON.stringify(o); fs.mkdirSync(path.join(PUB, "data/blind-resume"), { recursive: true }); fs.writeFileSync(path.join(PUB, "data/blind-resume", f + ".json"), j); return require("crypto").createHash("md5").update(j).digest("hex").slice(0, 8); };
const jobs = (l) => Object.fromEntries(Object.entries(JOBS).filter(([, j]) => !l || j[0] === l).map(([k, j]) => [k, { job: j[1], say: j[2], rows: j[3] }]));
const daily = SRC.days.map((d) => d.map((x) => pair(x).out)), vDaily = put("daily", { d: daily });
const SHEETS = ["study", "answers", "leaders", "college", "numbers", "blind"], ART = { art: "blind-resume", artAlt: "Blind resume: two real seasons, no names. Which would you take?" };
// the same markup blind.js fills, taped over, so nothing moves when it takes over
const sheet = (i) => `<article class="br-sheet" aria-label="Season ${"AB"[i]}"><div class="br-head"><p class="br-job">Season ${"AB"[i]}</p><p class="br-name"><i class="br-tape"></i></p><p class="br-from">Name withheld</p><div class="br-pic"></div></div>
          <dl class="br-rows">${["Games", "Yards", "Touchdowns", "Goals", "Home runs", "Points"].map((r) => `<div><dd><em></em></dd><dt>${r}</dt></div>`).join("")}</dl><div class="br-foot"><button type="button" class="br-take" disabled hidden>Take this one</button></div></article>`;
const game = (free, conf, h1, lead) => `<section class="cg br" id="br" aria-labelledby="br-h">
      <div class="cg-top"><h1 id="br-h">${esc(h1)}</h1></div>
      <p class="br-lead">${esc(lead)}</p>
      <div class="br-desk">
        <p class="br-tabs">${free ? "As many as you like" : "<i></i>".repeat(5) + "<span>Today’s five</span>"}</p>
        <div class="br-two">${sheet(0)}${sheet(1)}</div>
        <p class="br-say" role="status">The gold stroke marks the better figure. There is no right answer, only your answer.</p>
        <div class="br-bar"><button type="button" class="ga-go" id="start-btn">${free ? "Show me two" : "Open today’s five"}</button></div>
        <div class="br-end" hidden></div>
      </div>
      <script type="application/json" id="br-conf">${JSON.stringify(conf).replace(/</g, "\\u003c")}</script>
    </section>`;
const script = '  <script src="/js/blind.js"></script>\n', CHECK = "Every figure is a complete regular season from our own data, and every one was the same in a second source when we made the pairs (December 2026).";
const RULE = "The bigger name is a plain count, not our opinion: the player with more seasons like it, such as 1,000-yard rushing seasons since 1999. Our data starts in 1999 for the NFL, 2001-02 for the NBA, 1990 for MLB and 1979-80 for the NHL.";
const links = (but) => LGS.filter((l) => l !== but).map((l) => `<a href="/${l}/blind-resume">${NAME[l]} blind resumes</a>`).join("");
let wrote = shell("nfl", { name: "Blind resume", loose: true, ...ART }, SHEETS)("blind-resume", "Blind Resume | EBK", "Blind resume", [["Blind resume", "blind-resume"]], `  <main>
    ${game(false, { base: SRC.base, file: "daily", v: vDaily, jobs: jobs() }, "Blind resume", "Two real seasons, no names. Take one, then see whose it was.")}
    <div class="ga-main">
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">Two players did the same job and had close seasons. One is a much bigger name than the other. You see only the numbers. Take the season you would want, and the tape comes off both names. Five pairs a day, the same for everybody, from the NFL, the NBA, MLB and the NHL. Send your five to a friend and see where you two agree.</p><p class="ga-n">${RULE}</p><p class="ga-n">${CHECK}</p></section>
      <section class="ga-sheet"><h2>One league, no limit</h2><p class="gb-end">${links()}</p><p class="gb-end"><a class="ga-go" href="/name-the-year">Name the year</a><a href="/teammate-chain">Teammate chain</a><a href="/four-in-common">Four in Common</a><a href="/name-them-all">Name them all</a><a href="/top-ten">Top Ten</a><a href="/jersey-number">Who wore your number best?</a></p></section>
    </div>
  </main>
`, script);
for (const l of LGS) {
  const all = SRC.free[l].map(pair), jobsOf = Object.keys(jobs(l)), cases = []; // the clearest gaps in name, written out and kept out of the game
  for (const c of all.slice().sort((a, b) => b.x.n[0] - b.x.n[1] - (a.x.n[0] - a.x.n[1]))) { if (cases.length < CASES && !cases.some((o) => o.a.name === c.a.name) && cases.filter((o) => o.x.k === c.x.k).length < Math.ceil(CASES / jobsOf.length)) cases.push(c); }
  // blind.js adds the league's pairs from the days that are over, so free play never spoils a five
  const play = all.filter((c) => !cases.includes(c)), v = put(l, { p: play.map((c) => c.out) }), N = NAME[l];
  const table = (c) => { const J = JOBS[c.x.k], up = (i, m, o) => { const s = J[3][i][2]; return s && (s > 0 ? m.v[i] > o.v[i] : m.v[i] < o.v[i]) ? ' class="is-up"' : ""; }; return `<h3 class="lt-lh">${esc(c.a.name)} or ${esc(c.b.name)}?</h3>
        <table class="br-case"><thead><tr><th scope="col">${esc(J[1])}</th>${[c.a, c.b].map((m) => `<th scope="col">${esc(m.name)}<small>${esc(m.year + " " + m.club)}</small></th>`).join("")}</tr></thead><tbody>${J[3].map((r, i) => `<tr><th scope="row">${r[0]}</th><td${up(i, c.a, c.b)}>${num(c.a.v[i], r[1])}</td><td${up(i, c.b, c.a)}>${num(c.b.v[i], r[1])}</td></tr>`).join("")}<tr><th scope="row">${esc(J[2])}</th><td>${c.x.n[0]}</td><td>${c.x.n[1]}</td></tr></tbody></table>`; };
  wrote += shell(l, { name: N, ...ART }, SHEETS)(`${l}/blind-resume`, `${N} Blind Resume | EBK`, `${N} blind resume`, [["Blind resume", l + "/blind-resume"]], `  <main>
    ${game(true, { free: true, base: SRC.base, file: l, v, old: vDaily, jobs: jobs(l) }, `${N} blind resumes`, `Two real ${N} seasons, no names. Take one, then see whose it was.`)}
    <div class="ga-main">
      <section class="ga-sheet"><h2>${cases.length} blind resumes with the names on</h2><p class="ga-n">Nearly the same season, a very different name. The better figure is bold.</p>
        ${cases.map(table).join("\n        ")}</section>
      <section class="ga-sheet"><h2>How we pick them</h2><p class="ga-n">Same job, seasons at most 15 years apart, close figures, and each man better at something. ${play.length} ${N} pairs are in the game, on top of the daily five. ${RULE}</p><p class="ga-n">${CHECK}</p>
        <p class="gb-end"><a class="ga-go" href="/blind-resume">Today’s five</a><a href="/${l}/compare">Compare two players by name</a>${links(l)}<a href="/${l}/leaders">${N} season leaders</a><a href="/${l}/trivia">${N} trivia</a></p></section>
    </div>
  </main>
`, script);
  console.log(l, "pairs", play.length, "cases", cases.map((c) => c.x.who).join("; "));
}
console.log("pages written", wrote, "days", daily.length);
