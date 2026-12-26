#!/usr/bin/env node
/* EBK · Top Ten (/top-ten): node tools/build_ten.cjs, then page_meta.py, gen_sitemap.py and stamp_assets.py last.
 * The lists and the days are tools/build_ten_boards.cjs's (public/data/top-ten/), the game is public/js/top-ten.js. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { shell, esc, PUB } = require("./page_shell.cjs"), { SPORTS } = require("./build_ten_boards.cjs"), PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/top-ten/plan.json"), "utf8"));
const KIT = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8"), row = (n) => KIT.split("\n").find((l) => l.startsWith("const " + n + " =")), ART = new Function([row("ball"), row("basketball"), row("puck"), row("baseball")].join("\n") + "\nreturn { nfl: ball(false), nba: basketball, mlb: baseball, nhl: puck }")();
const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" }, DAY = { nfl: "Sunday, Monday and Thursday", nba: "Tuesday and Saturday", mlb: "Wednesday", nhl: "Friday" }, sum = (a) => a.reduce((n, x) => n + x, 0);
const conf = { base: PLAN.base, days: PLAN.days.map((d) => d.slice(0, 3)), sports: {} }, cards = [];
for (const s in SPORTS) {
  const raw = fs.readFileSync(path.join(PUB, "data/top-ten", s + ".json")), D = JSON.parse(raw), stats = [...new Set(D.lists.map((l) => l[0]))], L = JSON.parse(raw).lists;
  conf.sports[s] = { name: NAME[s], extra: L.length - D.days, v: crypto.createHash("md5").update(raw).digest("hex").slice(0, 8) };
  cards.push([s, stats, L.length - D.days, D]);
}
conf.days = conf.days.map((s) => Object.keys(SPORTS).indexOf(s)).join("");
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], first = PLAN.days[0].slice(0, 3), extra = sum(cards.map((c) => c[2]));
const main = `  <main class="cc-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/">All games</a>
      <h1 id="gb-h">Top Ten</h1>
      <p class="br-now">One real stat list a day. Name everybody on it before the third miss.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="cc tt is-${first}" id="tt" aria-label="Top Ten">
        <div class="cc-play"><h2>A new list every day</h2><p>Three misses and it is over. Every name you get rolls into its place.</p><p class="cc-acts"><button type="button" class="ga-go" id="start-btn">Show today’s list</button></p></div>
        <div class="cc-ground"><ol class="tt-lanes" aria-label="The list">${Array.from({ length: 10 }, (_, i) => `<li><b>${i + 1}</b></li>`).join("")}</ol><div class="tt-off" hidden></div><div class="cc-ball" aria-hidden="true">${ART[first]}</div></div>
      </section>
      <section class="ga-sheet"><h2>How it works</h2>
        <p class="ga-n">You see every place on the list with the number and the club. Type a name in any order. A right one rolls down its lane and stays.</p>
        <p class="ga-n">A wrong one costs a miss, and you see where he really finished if he was in the first 25. For one miss you can also open everybody’s initials.</p>
        <p class="ga-n">Most lists have ten names. When tenth place is shared, the list stops at a clean place nearby, so it can be eight to twelve. On lists over more than one season, the club is the one he put up most of the number with.</p>
        <p class="ga-n">The list changes at midnight Eastern, and everyone gets the same one. ${Object.keys(SPORTS).map((s) => `${NAME[s]} on ${DAY[s]}`).join(", ").replace(/, (NHL[^,]*)$/, " and $1")}. Regular season only. Every list was checked against a second source, name by name.</p></section>
      <section class="ga-sheet"><h2>Pick a league</h2><p class="ga-n">${extra} more lists that are not in the daily run, for when one a day is not enough.</p>
        <div class="tt-cards">${cards.map(([s, stats, n]) => `<a class="tt-card" href="?b=${s}-1#tt"><span aria-hidden="true">${ART[s]}</span><b>${NAME[s]}</b><i>${n} lists: ${esc(list(stats.map((x) => x.replace(/ (made|by a pitcher)$/, "")).slice(0, 4)))}${stats.length > 4 ? " and more" : ""}</i></a>`).join("")}</div>
        <h3>Want to study first?</h3>
        <p class="gb-end">${Object.keys(SPORTS).map((s) => `<a href="/${s}/leaders">${NAME[s]} season leaders</a>`).join("")}<a href="/nfl/career-curve">Career Curve</a><a href="/nba/15-dollar-team">$15 team</a><a href="/trivia">Sports trivia</a></p></section>
    </div>
    <div hidden id="tt-art">${Object.keys(SPORTS).map((s) => `<div data-s="${s}">${ART[s]}</div>`).join("")}</div>
    <script type="application/json" id="tt-conf">${JSON.stringify(conf)}</script>
  </main>
`;
shell("nfl", { name: "NFL", art: "top-ten", artAlt: "Top Ten" }, ["study", "answers", "leaders", "curve", "top-ten"])("top-ten", "Top Ten | EBK", "Top Ten", [], main, `  <script src="/js/top-ten.js"></script>\n`);
console.log("/top-ten: " + PLAN.days.length + " days, " + extra + " extra lists");
