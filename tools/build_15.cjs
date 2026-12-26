#!/usr/bin/env node
/* EBK · the daily $15 team (/nba/15-dollar-team, /nfl/15-dollar-team): node tools/build_15.cjs
 * then page_meta.py, gen_sitemap.py and stamp_assets.py last. The boards are tools/build_15_boards.cjs's (public/data/15/), the
 * game is public/js/fifteen.js. The price list on the page is read from the boards, so it can never say anything else. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { SPORTS, BASE, DAYS, SPARE, PER } = require("./build_15_boards.cjs");
// ten units to the foot, rim drawn bigger; the front of an NBA half court, 36 feet deep
const HALF = `<svg viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#f8efdc" stroke-width="3.500" fill="none"><path d="M170 0V190H330V0z" fill="#14573a"/><path d="M190 190A60 60 0 0 0 310 190M30 0V142A237.500 237.500 0 0 0 470 142V0M210 52A40 40 0 0 0 290 52M2 0V360M498 0V360M0 2H500"/><path d="M190 190A60 60 0 0 1 310 190" stroke-dasharray="16 13"/></g><path d="M218 30H282" stroke="#f8efdc" stroke-width="7"/><circle cx="250" cy="52" r="23" fill="#0e3a27" stroke="#e8622a" stroke-width="6"/><g class="net" stroke="#f8efdc" stroke-width="2" fill="none"><circle cx="250" cy="52" r="15" stroke-dasharray="6 4"/><circle cx="250" cy="52" r="8" stroke-dasharray="4 3"/></g></svg>`;
// a football field from above, 36 yards deep with the end zone on top; the five linemen are painted, the other spots are yours
const FIELD = `<svg viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0H500V48H0z" fill="#b98a1f"/><path d="M-20 48L28 0H52L4 48zM76 48L124 0H148L100 48zM172 48L220 0H244L196 48zM268 48L316 0H340L292 48zM364 48L412 0H436L388 48zM460 48L508 0H532L484 48z" fill="#a67a18"/><g stroke="#f3ead6" fill="none"><path d="M0 48H500" stroke-width="6"/><path d="M0 100H500M0 152H500M0 204H500M0 256H500M0 308H500" stroke-width="2.500" opacity=".6"/><path d="M175 58.400h12M175 68.800h12M175 79.200h12M175 89.600h12M175 110.400h12M175 120.800h12M175 131.200h12M313 58.400h12M313 68.800h12M313 79.200h12M313 89.600h12M313 110.400h12M313 120.800h12M313 131.200h12M175 214.400h12M175 224.800h12M175 235.200h12M175 245.600h12M313 214.400h12M313 224.800h12M313 235.200h12M313 245.600h12M175 266.400h12M175 276.800h12M313 266.400h12M313 276.800h12" stroke-width="2" opacity=".5"/></g><g fill="#0c1613" stroke="#f3ead6" stroke-width="3" opacity=".8"><circle cx="135" cy="158" r="13"/><circle cx="170" cy="156" r="13"/><circle cx="205" cy="154" r="13"/><circle cx="240" cy="156" r="13"/><circle cx="275" cy="158" r="13"/></g></svg>`;
const BALL = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8"), art = (name) => new Function(BALL.slice(BALL.indexOf("const ball ="), BALL.indexOf("const yards")) + BALL.slice(BALL.indexOf("const basketball"), BALL.indexOf("// a real court")) + "return " + name)();
const C = {
  nba: {
    name: "NBA", other: ["nfl", "NFL"], games: 82, ground: HALF, ball: art("basketball"), goal: [50, 14.4], start: [50, 97], spots: [[34, 74], [67, 74], [13, 42], [87, 42], [50, 40]],
    words: ["Guard", "Guard", "Forward", "Forward", "Center"], many: { G: "Guards", F: "Forwards", C: "Centers" }, stat: ["pts", "reb", "ast", "stl", "blk"],
    score: "Per game that season: a point is 1, a rebound 1.2, an assist 1.5, a steal or a block 3. Add them up. 25 points, 10 rebounds, 5 assists, 1 steal and 1 block is 50.5.",
    now: "Five spots, five prices, 15 dollars. The price is the name. The score is the one season on the card, so a five-dollar legend can be a bad buy. Then your five play 82 games.",
    links: [["/nba/player-grid", "Today’s NBA grid"], ["/nba/career-path", "NBA career path"], ["/nba/leaders", "NBA season leaders"], ["/nba/trivia", "NBA trivia"]],
  },
  nfl: {
    name: "NFL", other: ["nba", "NBA"], games: 17, ground: FIELD, ball: art("football"), goal: [50, 6.5], start: [41, 43], spots: [[41, 74], [72, 76], [12, 44], [88, 44], [64, 42]],
    words: ["Quarterback", "Running back", "Receiver", "Receiver", "Tight end"], many: { QB: "Quarterbacks", RB: "Running backs", WR: "Receivers", TE: "Tight ends" }, stat: ["pass yds", "pass TD", "rush yds", "rush TD", "rec yds", "rec TD"],
    score: "The whole season: 25 passing yards are a point, a passing touchdown is 4, ten rushing or receiving yards are a point, a rushing or receiving touchdown is 6. Catches and turnovers do not count.",
    now: "Five spots, five prices, 15 dollars. The price is the name. The score is the one season on the card, so a five-dollar legend can be a bad buy. Then your five play 17 games.",
    links: [["/nfl/player-grid", "Today’s NFL grid"], ["/nfl/career-path", "NFL career path"], ["/nfl/leaders", "NFL season leaders"], ["/nfl/trivia", "NFL trivia"]],
  },
};
for (const sport of Object.keys(C)) {
  const c = C[sport], route = sport + "/15-dollar-team", slots = SPORTS[sport].slots, names = {};
  for (let n = 0; n * PER < DAYS + SPARE; n++) { const x = JSON.parse(fs.readFileSync(path.join(PUB, "data/15", sport + "-" + n + ".json"), "utf8")); for (const b of x.boards) b.forEach((i, k) => { const g = slots[Math.floor(k / 5)], r = x.rows[i]; (names[g] ??= new Map()).set(r[0], r[4]); }); }
  const byLast = (a, b) => a.split(" ").slice(1).join(" ").localeCompare(b.split(" ").slice(1).join(" ")) || a.localeCompare(b), total = Object.values(names).reduce((n, m) => n + m.size, 0);
  const list = Object.entries(names).map(([g, m]) => `<details><summary>${c.many[g]}, ${m.size} names</summary>${[5, 4, 3, 2, 1].map((p) => `<h3>$${p}</h3><p class="ft-names">${[...m].filter((x) => x[1] === p).map((x) => x[0]).sort(byLast).map(esc).join(", ")}</p>`).join("")}</details>`).join("\n        ");
  const main = `  <main class="ft-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${c.name}</a>
      <h1 id="gb-h">$15 ${c.name} team</h1>
      <p class="br-now">${c.now}</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ft is-${sport}" id="ft" aria-label="$15 ${c.name} team">
        <div class="ft-side">
          <div class="ft-ground">${c.ground}<div class="ft-spots">${c.spots.map(([x, y], i) => `<button type="button" class="ft-spot" data-s="${i}" style="left:${x}%;top:${y}%" disabled aria-label="${c.words[i]}, empty"><span class="ft-face">${esc(slots[i])}</span></button>`).join("")}</div><div class="ft-ball" aria-hidden="true">${c.ball}</div></div>
          <div class="ft-purse"><span class="ft-coins" aria-hidden="true">${"<i></i>".repeat(15)}</span><b class="ft-left">$15 left</b></div>
          <div class="ft-go" hidden><p class="ft-say" role="status"></p><button type="button" class="ga-go ft-lock" disabled></button></div>
        </div>
        <div class="ft-play"><h2>A new board every day</h2><p>Pick one name for each of the five spots. Everyone gets the same 25 today.</p><p class="ft-acts"><button type="button" class="ga-go" id="start-btn">Deal today’s board</button></p></div>
      </section>
      <section class="ga-sheet"><h2>How it works</h2>
        <p class="ga-n">Each spot has five players: one costs $5, one $4, and so on down to $1. You have $15 for all five spots. The names, seasons and clubs are on the cards. The scores stay hidden until you lock your five in.</p>
        <p class="ga-n"><b>The price</b> is the size of the name: the best seasons of a whole career, ranked inside the position. A player costs the same on every board, so a young star can be cheap until the seasons add up.</p>
        <p class="ga-n"><b>The score</b> is only the season on the card. ${c.score}</p>
        <p class="ga-n"><b>The record</b> comes from the board. There are 381 ways to spend exactly $15 on it. Your five play ${c.games} of those teams, from the weakest to the best, and the higher score wins. Going ${c.games}-0 means nobody could have spent it better.</p>
        <p class="ga-n">The seasons are real, ${sport === "nba" ? "2001-02 to 2025-26, 41 games or more" : "1999 to 2025, eight games or more"}. The board changes at midnight Eastern.</p></section>
      <section class="ga-sheet"><h2>What every player costs</h2><p class="ga-n">${total} names are in the game. A price is the same on every board, and knowing it does not tell you which season comes up.</p>
        ${list}</section>
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">There is a daily $15 board for the ${c.other[1]} too.</p>
        <p class="gb-end"><a class="ga-go" href="/${c.other[0]}/15-dollar-team">$15 ${c.other[1]} team</a><a href="/slate">Daily Slate</a>${c.links.map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join("")}</p></section>
    </div>
    <script type="application/json" id="ft-conf">${JSON.stringify({ sport, name: c.name, other: c.other, games: c.games, slots, words: c.words, stat: c.stat, goal: c.goal, start: c.start, spots: c.spots, base: BASE, days: DAYS, spare: SPARE, per: PER })}</script>
  </main>
`;
  shell(sport, { name: c.name, art: sport + "-15-dollar-team", artAlt: `$15 ${c.name} team` }, ["study", "answers", "leaders", "fifteen"])(route, `$15 ${c.name} Team | EBK`, `$15 ${c.name} team`, [["$15 Team", route]], main, `  <script src="/js/fifteen.js"></script>\n`);
  console.log(`$15 ${c.name} team: ${total} names`);
}
