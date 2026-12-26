#!/usr/bin/env node
/* EBK · Four in Common (/four-in-common): node tools/build_four.cjs, then page_meta.py, gen_sitemap.py and stamp_assets.py last.
 * The boards and the days are tools/build_four_boards.cjs's (public/data/four/), the game is public/js/four.js. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { shell, PUB } = require("./page_shell.cjs"), { SPORTS } = require("./build_four_boards.cjs"), PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/four/plan.json"), "utf8"));
const KIT = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8"), row = (n) => KIT.split("\n").find((l) => l.startsWith("const " + n + " =")), ART = new Function([row("ball"), row("basketball"), row("puck"), row("baseball")].join("\n") + "\nreturn { nfl: ball(false), nba: basketball, mlb: baseball, nhl: puck }")();
const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" }, DAY = { nfl: "Tuesday, Wednesday and Saturday", nba: "Monday and Friday", mlb: "Thursday", nhl: "Sunday" }, conf = { base: PLAN.base, days: PLAN.days.map((s) => SPORTS.indexOf(s)).join(""), sports: {} }, cards = []; let extra = 0;
for (const s of SPORTS) {
  const raw = fs.readFileSync(path.join(PUB, "data/four", s + ".json")), D = JSON.parse(raw), n = D.boards.length - D.days; extra += n;
  conf.sports[s] = { name: NAME[s], extra: n, v: crypto.createHash("md5").update(raw).digest("hex").slice(0, 8) }; cards.push([s, n, new Set(D.boards.flatMap((b) => b[0].flatMap((g) => g.slice(1)))).size]);
}
const first = PLAN.days[0], main = `  <main class="cc-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/">All games</a>
      <h1 id="gb-h">Four in Common</h1>
      <p class="br-now">Sixteen players, four hidden groups. Find the four that belong together.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="cc fc is-${first}" id="fc" aria-label="Four in Common">
        <div class="cc-ground"><div class="fc-board"><div class="fc-tiles" aria-hidden="true">${'<span class="fc-tile is-blank"></span>'.repeat(16)}</div></div></div>
        <div class="cc-play"><h2>A new board every day</h2><p>A club, a college, a trophy, a last name. Four misses and it is over.</p><p class="cc-acts"><button type="button" class="ga-go" id="start-btn">Show today’s board</button></p></div>
      </section>
      <section class="ga-sheet"><h2>How it works</h2>
        <p class="ga-n">Pick four players you think share something and press Check. When you are right, they line up for the photo. When three of your four belong together, you hear that you are one away.</p>
        <p class="ga-n">Some players fit two groups. Only one split uses all sixteen, and every board was checked for that.</p>
        <p class="ga-n">The colors run from easiest to hardest: yellow, green, blue, orange. Clubs go by the name they have today, and a club counts when he played for it in a regular season game.</p>
        <p class="ga-n">The board changes at midnight Eastern, and everyone gets the same one: ${SPORTS.map((s) => `${NAME[s]} on ${DAY[s]}`).join(", ").replace(/, (NHL[^,]*)$/, " and $1")}. Every player is in his group by two sources.</p></section>
      <section class="ga-sheet"><h2>Pick a league</h2><p class="ga-n">${extra} more boards that are not in the daily run, for when one a day is not enough.</p>
        <div class="tt-cards">${cards.map(([s, n, m]) => `<a class="tt-card" href="?b=${s}-1#fc"><span aria-hidden="true">${ART[s]}</span><b>${NAME[s]}</b><i>${n} boards, ${m} players to know</i></a>`).join("")}</div>
        <h3>More daily games</h3>
        <p class="gb-end"><a href="/top-ten">Top Ten</a><a href="/name-them-all">Name Them All</a><a href="/blind-resume">Blind Resume</a><a href="/teammate-chain">Teammate Chain</a><a href="/slate">Daily Slate</a><a href="/mystery">Mystery Player</a>${SPORTS.map((s) => `<a href="/${s}/player-grid">${NAME[s]} player grid</a>`).join("")}<a href="/trivia">Sports trivia</a></p></section>
    </div>
    <script type="application/json" id="fc-conf">${JSON.stringify(conf)}</script>
  </main>
`;
shell("nfl", { name: "NFL", art: "four-in-common", artAlt: "Four in Common" }, ["study", "answers", "leaders", "curve", "top-ten", "four"])("four-in-common", "Four in Common | EBK", "Four in Common", [], main, `  <script src="/js/four.js"></script>\n`);
console.log("/four-in-common: " + PLAN.days.length + " days, " + extra + " extra boards");
