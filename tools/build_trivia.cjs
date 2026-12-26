#!/usr/bin/env node
/* EBK · forty questions on a whole league (/nfl/trivia, /nba/trivia): node tools/build_trivia.cjs [sport]
 * then page_meta.py, gen_sitemap.py and stamp_assets.py last.
 * Questions: data/trivia/<sport>.json, ten of each level, the right option first, every row with two sources that were read.
 * No fact may change while the page stands: finished seasons and games only. The Super Bowl has its own page (build_super_bowl.cjs). */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc } = require("./page_shell.cjs"), kit = require("./trivia_kit.cjs");
const LEVELS = ["Easy", "Medium", "Hard", "Impossible"];
const PAGES = {
  nfl: { name: "NFL", scene: "field", seed: 32, links: [["/nfl/super-bowl-trivia", "Forty more on the Super Bowl"], ["/nba/trivia", "NBA trivia"], ["/nfl/leaders", "NFL season leaders"]] },
  nba: { name: "NBA", scene: "court", seed: 30, links: [["/nfl/trivia", "NFL trivia"], ["/nba/leaders", "NBA season leaders"], ["/nba/higher-lower", "NBA higher or lower"]] },
};
for (const sport of process.argv[2] ? [process.argv[2]] : Object.keys(PAGES)) {
  const C = PAGES[sport], D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "trivia", sport + ".json"), "utf8")), bad = [], name = C.name + " trivia";
  if (D.q.length !== 40 || new Set(D.q.map((x) => x.q)).size !== 40) bad.push("not forty different questions");
  D.q.forEach((x, i) => {
    const say = (m) => bad.push(m + ": " + x.q), all = [x.q, x.n, ...x.a].join(" ");
    if (x.level !== LEVELS[Math.floor(i / 10)]) say("level"); if (x.a.length !== 4 || new Set(x.a).size !== 4) say("options"); if (!x.n) say("no note");
    if (x.q.length > 95 || x.n.length > 160 || x.a.some((a) => a.length > 32)) say("too long"); if (/[–—']/.test(all)) say("dash or straight quote");
    if (!Array.isArray(x.src) || new Set(x.src.map((u) => new URL(u).hostname)).size < 2) say("needs two sources");
  });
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
      ${kit.answers(Q)}
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">Every answer here was checked in two places. There is a new game every day, and these stay put.</p>
        <p class="gb-end"><a class="ga-go" href="/slate">Play today’s Daily Slate</a><a href="/${sport}/player-grid">Today’s ${C.name} grid</a>${C.links.map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join("")}</p></section>
    </div>
    ${kit.data({ key: sport, path: "/" + route, name, scene: C.scene }, kit.deal(Q.flatMap((l) => l[1]), C.seed))}
  </main>
`;
  shell(sport, { name: C.name, art: sport + "-trivia", artAlt: name }, ["study", "answers", "leaders", "trivia"])(route, name + " | EBK", name, [["Trivia", route]], main, `  <script src="/js/trivia.js"></script>\n`);
  console.log(`${name}: 40 questions`);
}
