#!/usr/bin/env node
/* EBK · forty questions on a whole league (/<sport>/trivia) and the mixed forty with the list of them all (/trivia):
 * node tools/build_trivia.cjs [sport|mix|2026]
 * then page_meta.py, gen_sitemap.py and stamp_assets.py last.
 * Questions: data/trivia/<sport>.json, ten of each level, the right option first, every row with two sources that were read.
 * No fact may change while the page stands: finished seasons and games only. The Super Bowl has its own page (build_super_bowl.cjs).
 * /trivia/2026: forty on one calendar year, data/trivia/2026.json (same rows plus "sport"; "wins" = the title games, the bright days on its ground). */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc } = require("./page_shell.cjs"), kit = require("./trivia_kit.cjs");
const YEAR = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "trivia", "2026.json"), "utf8")); kit.year(YEAR.wins.map((w) => w[0]));
const LEVELS = ["Easy", "Medium", "Hard", "Impossible"];
// in the order the mixed page crosses them: no two green fields side by side
const PAGES = {
  nfl: { name: "NFL", scene: "field", seed: 32, links: [["/nfl/super-bowl-trivia", "Forty more on the Super Bowl"], ["/nfl/longer-wait", "The Longer Wait"], ["/nfl/name-them-all/mvp", "Name every NFL MVP"], ["/nfl/number-one-picks", "Every No. 1 draft pick"], ["/nba/trivia", "NBA trivia"], ["/nfl/leaders", "NFL season leaders"]] },
  nba: { name: "NBA", scene: "court", seed: 30, links: [["/nba/longer-wait", "The Longer Wait"], ["/nba/champions", "NBA champions by year"], ["/nba/name-them-all/mvp", "Name every NBA MVP"], ["/nba/number-one-picks", "Every No. 1 draft pick"], ["/nfl/trivia", "NFL trivia"], ["/nba/leaders", "NBA season leaders"], ["/nba/higher-lower", "NBA higher or lower"]] },
  soccer: { name: "Premier League", scene: "pitch", seed: 38, links: [["/mlb/trivia", "MLB trivia"], ["/soccer/leaders", "Premier League season leaders"], ["/soccer/higher-lower", "Premier League higher or lower"]] },
  mlb: { name: "MLB", scene: "diamond", seed: 40, links: [["/mlb/longer-wait", "The Longer Wait"], ["/mlb/world-series-winners", "World Series winners by year"], ["/mlb/name-them-all/mvp", "Name every MLB MVP"], ["/mlb/number-one-picks", "Every No. 1 draft pick"], ["/nhl/trivia", "NHL trivia"], ["/mlb/leaders", "MLB season leaders"], ["/mlb/higher-lower", "MLB higher or lower"]] },
  cfb: { name: "College football", scene: "campus", seed: 36, links: [["/cfb/longer-wait", "The Longer Wait"], ["/cfb/national-champions", "College football champions by year"], ["/cfb/name-them-all/heisman", "Name every Heisman winner"], ["/nfl/trivia", "NFL trivia"], ["/cfb/leaders", "College season leaders"], ["/cfb/career-path", "College career path"]] },
  nhl: { name: "NHL", scene: "rink", seed: 34, links: [["/nhl/longer-wait", "The Longer Wait"], ["/nhl/stanley-cup-winners", "Stanley Cup winners by year"], ["/nhl/name-them-all/mvp", "Name every NHL MVP"], ["/nhl/number-one-picks", "Every No. 1 draft pick"], ["/nba/trivia", "NBA trivia"], ["/nhl/leaders", "NHL season leaders"], ["/nhl/higher-lower", "NHL higher or lower"]] },
};
const SHORT = { nfl: "NFL", nba: "NBA", soccer: "Soccer", mlb: "MLB", cfb: "College", nhl: "NHL" }, ALL = Object.keys(PAGES), read = (k) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "trivia", k + ".json"), "utf8"));
// which of the ten of a level the mixed page takes from a file, when the first choice does not stand well alone: "<sport><level 0-3>": [places]
const PICK = {};
const check = (D, bad) => {
  D.q.forEach((x, i) => {
    const say = (m) => bad.push(m + ": " + x.q), all = [x.q, x.n, ...x.a].join(" ");
    if (x.level !== LEVELS[Math.floor(i / 10)]) say("level"); if (x.a.length !== 4 || new Set(x.a).size !== 4) say("options"); if (!x.n) say("no note");
    if (x.q.length > 95 || x.n.length > 160 || x.a.some((a) => a.length > 32)) say("too long"); if (/[–—']/.test(all)) say("dash or straight quote");
    if (!Array.isArray(x.src) || new Set(x.src.map((u) => new URL(u).hostname)).size < 2) say("needs two sources");
  });
};
kit.mix(ALL.map((k) => PAGES[k].scene));
for (const sport of process.argv[2] ? [process.argv[2]].filter((k) => PAGES[k]) : ALL) {
  const C = PAGES[sport], D = read(sport), bad = [], name = C.name + " trivia";
  if (D.q.length !== 40 || new Set(D.q.map((x) => x.q)).size !== 40) bad.push("not forty different questions");
  check(D, bad);
  if (bad.length) { console.error(sport + "\n" + bad.join("\n")); process.exitCode = 1; continue; }
  const Q = LEVELS.map((l, i) => [l, D.q.slice(i * 10, i * 10 + 10).map((x) => [x.q, x.a, x.n])]), route = sport + "/trivia";
  const main = `  <main class="sb-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${C.name}</a>
      <h1 id="gb-h">${name}</h1>
      <p class="br-now">Forty questions from easy to impossible. Play them yourself, put them on the TV for the whole room, or print them.</p>
    </section>
    <div class="gb-room ga-room-in">
      ${kit.stage(C.scene)}
      ${kit.answers(Q, C.scene)}
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">Every answer here was checked in two places. There is a new game every day, and these stay put.</p>
        <p class="gb-end"><a class="ga-go" href="/slate">Play today’s Daily Slate</a><a href="/trivia">Mixed sports trivia</a>${sport === "cfb" ? `<a href="/cfb/higher-lower">College higher or lower</a>` : `<a href="/${sport}/player-grid">Today’s ${C.name} grid</a>`}${C.links.map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join("")}</p></section>
    </div>
    ${kit.data({ key: sport, path: "/" + route, name, scene: C.scene }, kit.deal(Q.flatMap((l) => l[1]), C.seed))}
  </main>
`;
  shell(sport, { name: C.name, art: sport + "-trivia", artAlt: name }, ["study", "answers", "leaders", "trivia"])(route, name + " | EBK", name, [["Trivia", route]], main, `  <script src="/js/trivia.js"></script>\n`);
  console.log(`${name}: 40 questions`);
}

// the mixed forty: ten of a level from all the pages in turn, so no sport comes twice running and each gives (nearly) the same number
if (!process.argv[2] || process.argv[2] === "mix") {
  const files = Object.fromEntries(ALL.map((k) => [k, read(k).q])), used = {}; let turn = 0;
  const Q = LEVELS.map((l, i) => [l, Array.from({ length: 10 }, () => { const k = ALL[turn++ % ALL.length], c = k + i, at = (PICK[c] || [0, 2, 4, 6, 8, 9])[used[c] = (used[c] ?? -1) + 1], x = files[k][i * 10 + at]; return [x.q, x.a, x.n, SHORT[k]]; })]);
  const total = ALL.length * 40 + 80, rows = [...ALL.map((k) => ["/" + k + "/trivia", PAGES[k].name, PAGES[k].scene, files[k][PAGES[k].taste || 5].q]), ["/nfl/super-bowl-trivia", "Super Bowl", "field", "Every winner, score and MVP is on the page too."], ["/trivia/2026", "The year 2026", "year", "Every sport, January to December."]];
  const main = `  <main class="sb-main">
    <section class="br-top" aria-labelledby="gb-h">
      <h1 id="gb-h">Sports trivia</h1>
      <p class="br-now">Forty questions from ${["", "", "", "", "four", "five", "six"][ALL.length]} leagues, easy to impossible. Play them yourself, put them on the TV for the whole room, or print them. ${total} in all, with a page for each league and one for the year 2026 below.</p>
    </section>
    <div class="gb-room ga-room-in">
      ${kit.stage("mix")}
      <section class="ga-sheet tl"><h2>Forty on one league, or one year</h2><p class="ga-n">Same game, its own ground. Every answer was checked in two places.</p>
        <ul>${rows.map(([u, n, s, q]) => `<li><a href="${u}">${kit.strip(s)}<span class="tl-say"><b>${esc(n)}</b><span>${esc(q)}</span></span></a></li>`).join("\n        ")}</ul></section>
      ${kit.answers(Q, "mix")}
      <section class="ga-sheet"><h2>Want a new one every day?</h2><p class="ga-n">These stay put. The daily games change at midnight Eastern, and everyone gets the same ones.</p>
        <p class="gb-end"><a class="ga-go" href="/slate">Play today’s Daily Slate</a><a href="/deep-cut">One hard question a day</a><a href="/rate">Rate your ball knowledge</a><a href="/birth-year">Who won the year you were born?</a><a href="/group">Keep a table with friends</a></p></section>
    </div>
    ${kit.data({ key: "mix", path: "/trivia", name: "Sports trivia", scene: "mix", zones: ALL.map((k) => PAGES[k].scene) }, kit.deal(Q.flatMap((l) => l[1]), 41))}
  </main>
`;
  shell("nfl", { name: "NFL", art: "trivia", artAlt: "Sports trivia" }, ["study", "answers", "leaders", "trivia"])("trivia", "Sports trivia | EBK", "Sports trivia", [], main, `  <script src="/js/trivia.js"></script>\n`);
  console.log("mixed forty, " + rows.length + " pages listed");
}

// the year in forty questions, all sports
if (!process.argv[2] || process.argv[2] === "2026") {
  const D = YEAR, bad = [], TAGS = ["NFL", "NBA", "WNBA", "College", "MLB", "NHL", "Soccer", "Olympics", "Golf", "Tennis", "Racing"];
  if (D.q.length !== 40 || new Set(D.q.map((x) => x.q)).size !== 40) bad.push("not forty different questions");
  check(D, bad); D.q.forEach((x) => { if (!TAGS.includes(x.sport)) bad.push("sport: " + x.q); });
  if (bad.length) { console.error("2026\n" + bad.join("\n")); process.exitCode = 1; } else {
    const Q = LEVELS.map((l, i) => [l, D.q.slice(i * 10, i * 10 + 10).map((x) => [x.q, x.a, x.n, x.sport])]);
    const main = `  <main class="sb-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/trivia">Sports trivia</a>
      <h1 id="gb-h">2026 sports trivia</h1>
      <p class="br-now">The whole sports year in forty questions, easy to impossible. Play them yourself, put them on the TV for the whole room, or print them.</p>
    </section>
    <div class="gb-room ga-room-in">
      ${kit.stage("year")}
      ${kit.answers(Q, "year")}
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">Every answer here was checked in two places. These stay put, and the daily games change at midnight Eastern.</p>
        <p class="gb-end"><a class="ga-go" href="/slate">Play today’s Daily Slate</a><a href="/trivia">Mixed sports trivia</a><a href="/nfl/super-bowl-trivia">Super Bowl trivia</a><a href="/name-the-year">Name the year</a><a href="/birth-year">Who won the year you were born?</a><a href="/group">Keep a table with friends</a></p></section>
    </div>
    ${kit.data({ key: "y2026", path: "/trivia/2026", name: "2026 sports trivia", scene: "year" }, kit.deal(Q.flatMap((l) => l[1]), 2026))}
  </main>
`;
    shell("nfl", { name: "NFL", art: "trivia-2026", artAlt: "2026 sports trivia", loose: true }, ["study", "answers", "leaders", "trivia"])("trivia/2026", "2026 sports trivia | EBK", "2026 sports trivia", [["Sports Trivia", "trivia"], ["2026", "trivia/2026"]], main, `  <script src="/js/trivia.js"></script>\n`);
    console.log("2026: 40 questions");
  }
}
