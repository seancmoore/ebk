#!/usr/bin/env node
/* EBK · the daily $15 team (/<sport>/15-dollar-team: nba, nfl, mlb, nhl): node tools/build_15.cjs
 * then page_meta.py, gen_sitemap.py and stamp_assets.py last. The boards are tools/build_15_boards.cjs's (public/data/15/), the
 * game is public/js/fifteen.js. The price list on the page is read from the boards, so it can never say anything else. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { SPORTS, BASE, DAYS, SPARE, PER } = require("./build_15_boards.cjs");
// ten units to the foot, rim drawn bigger; the front of an NBA half court, 36 feet deep
const HALF = `<svg viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g stroke="#f8efdc" stroke-width="3.500" fill="none"><path d="M170 0V190H330V0z" fill="#14573a"/><path d="M190 190A60 60 0 0 0 310 190M30 0V142A237.500 237.500 0 0 0 470 142V0M210 52A40 40 0 0 0 290 52M2 0V360M498 0V360M0 2H500"/><path d="M190 190A60 60 0 0 1 310 190" stroke-dasharray="16 13"/></g><path d="M218 30H282" stroke="#f8efdc" stroke-width="7"/><circle cx="250" cy="52" r="23" fill="#0e3a27" stroke="#e8622a" stroke-width="6"/><g class="net" stroke="#f8efdc" stroke-width="2" fill="none"><circle cx="250" cy="52" r="15" stroke-dasharray="6 4"/><circle cx="250" cy="52" r="8" stroke-dasharray="4 3"/></g></svg>`;
// a football field from above, 36 yards deep with the end zone on top; the five linemen are painted, the other spots are yours
const FIELD = `<svg viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0H500V48H0z" fill="#b98a1f"/><path d="M-20 48L28 0H52L4 48zM76 48L124 0H148L100 48zM172 48L220 0H244L196 48zM268 48L316 0H340L292 48zM364 48L412 0H436L388 48zM460 48L508 0H532L484 48z" fill="#a67a18"/><g stroke="#f3ead6" fill="none"><path d="M0 48H500" stroke-width="6"/><path d="M0 100H500M0 152H500M0 204H500M0 256H500M0 308H500" stroke-width="2.500" opacity=".6"/><path d="M175 58.400h12M175 68.800h12M175 79.200h12M175 89.600h12M175 110.400h12M175 120.800h12M175 131.200h12M313 58.400h12M313 68.800h12M313 79.200h12M313 89.600h12M313 110.400h12M313 120.800h12M313 131.200h12M175 214.400h12M175 224.800h12M175 235.200h12M175 245.600h12M313 214.400h12M313 224.800h12M313 235.200h12M313 245.600h12M175 266.400h12M175 276.800h12M313 266.400h12M313 276.800h12" stroke-width="2" opacity=".5"/></g><g fill="#0c1613" stroke="#f3ead6" stroke-width="3" opacity=".8"><circle cx="135" cy="158" r="13"/><circle cx="170" cy="156" r="13"/><circle cx="205" cy="154" r="13"/><circle cx="240" cy="156" r="13"/><circle cx="275" cy="158" r="13"/></g></svg>`;
// people in the stands, row by row; rows are [y, first x, last x]
const crowd = (rows) => `<g class="crowd">${rows.map(([y, a, b], r) => { let s = ""; for (let x = a + r % 2 * 7, i = r * 3; x < b; x += 14, i += 5) s += `<circle cx="${x}" cy="${y}" r="4.500" fill="${["#c9b48a", "#8d6a4a", "#b7c4cc", "#a5533c", "#e2d3ad", "#5f7d8f", "#d8a94a"][i % 7]}"/>`; return s; }).join("")}</g>`;
// a ballpark from above: 90 feet between the bases are 150 units and the mound stands at its 60 feet 6; the outfield is drawn short
const PARK = `<svg viewBox="0 0 500 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><clipPath id="pk"><path d="M250 300L-30 20V-10H530V20z"/></clipPath></defs><path d="M0 0H500V62Q250 -34 0 62z" fill="#101c22"/>${crowd([[6, 4, 150], [20, 4, 108], [34, 4, 72], [48, 4, 36], [6, 354, 500], [20, 396, 500], [34, 432, 500], [48, 468, 500]])}<path d="M0 62Q250 -34 500 62V82Q250 -14 0 82z" fill="#a9713f"/><path d="M0 62Q250 -34 500 62" fill="none" stroke="#123f2a" stroke-width="9"/><g clip-path="url(#pk)"><circle cx="250" cy="187" r="150" fill="#b87a45"/></g><path d="M250 270L344 182 250 94 156 182z" fill="#3a7d46"/><path d="M250 288L230 268 156 182 144 170 124 182 224 300z" fill="#b87a45"/><path d="M250 288L270 268 344 182 356 170 376 182 276 300z" fill="#b87a45"/><circle cx="250" cy="290" r="31" fill="#b87a45"/><circle cx="250" cy="187" r="19" fill="#b87a45"/><path d="M243 185h14v4h-14z" fill="#fffdf5"/><path d="M250 288L12 50M250 288L488 50" stroke="#fffdf5" stroke-width="3.500"/><g fill="#fffdf5"><path d="M250 67l9 9-9 9-9-9zM356 173l9 9-9 9-9-9zM144 173l9 9-9 9-9-9zM243 281h14v7l-7 7-7-7z"/></g><g class="boom" stroke="#ffe08a" stroke-width="5" stroke-linecap="round" opacity="0"><path d="M440 -4V-16M440 32V46M422 14H406M458 14H474M427 1L416 -10M453 27L464 38M453 1L464 -10M427 27L416 38"/></g></svg>`;
// the whole rink, 200 by 85 feet at two and a half units to the foot, with the nets drawn bigger
const RINK = (rink) => `<svg viewBox="0 0 500 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0H500V300H0z" fill="#101c22"/>${crowd([[7, 4, 500], [21, 4, 500], [35, 4, 500], [265, 4, 500], [279, 4, 500], [293, 4, 500]])}<g transform="translate(0 44) scale(.25)"><rect x="5" y="5" width="1990" height="840" rx="280" fill="#e9f1f4"/>${rink.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g><g class="lamp"><circle cx="491" cy="118" r="7" fill="#7d1f16"/><circle class="on" cx="491" cy="118" r="13" fill="#ff4a2e" opacity="0"/></g></svg>`;
const BALL = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8"), art = (name) => new Function(BALL.slice(BALL.indexOf("const ball ="), BALL.indexOf("const yards")) + BALL.slice(BALL.indexOf("const basketball"), BALL.indexOf("// a real court")) + "return " + name)();
const kit = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8").split(/\r?\n/), part = (...names) => new Function(names.map((n) => kit.find((l) => l.startsWith("const " + n + " ="))).join("\n") + ";return " + names[names.length - 1])();
const C = {
  mlb: {
    name: "MLB", games: 162, ground: PARK, ball: part("baseball"), goal: [88, 4], start: [50, 47], spots: [[50, 46], [50, 83], [80, 48], [29, 33], [66, 20]],
    words: ["Pitcher", "Catcher", "First base or DH", "Infielder", "Outfielder"], many: { P: "Pitchers", C: "Catchers", "1B": "First basemen and designated hitters", IF: "Second, third and short", OF: "Outfielders" },
    score: "The whole season. For a hitter, a hit, a run, an RBI and a stolen base are 1 each, and a homer is 3 more. For a pitcher, a strikeout is 1, a win 10, a save 5, and every tenth of a run his ERA is under 5.00 is 5.",
    real: "1990 to 2026, 100 games or more for hitters and 20 for pitchers, so nobody comes from the short season of 2020",
    links: [["/mlb/player-grid", "Today’s MLB grid"], ["/mlb/career-path", "MLB career path"], ["/mlb/leaders", "MLB season leaders"], ["/mlb/trivia", "Baseball trivia"]],
  },
  nhl: {
    name: "NHL", games: 82, ground: RINK(part("net", "spots", "rinkEnd", "rink")), ball: part("puck").replace(/<g class="stk">.*?<\/g>/, ""), goal: [95, 50], start: [6, 50], path: [4, 3, 0, 1, 2], spots: [[50, 34], [77, 28], [77, 68], [31, 66], [13, 44]],
    words: ["Center", "Winger", "Winger", "Defenseman", "Goalie"], many: { C: "Centers", W: "Wingers", D: "Defensemen", G: "Goalies" },
    score: "The whole season. For a skater, a goal is 3, an assist 2, ten shots 1, and the plus-minus counts as it is. For a goalie, a win or a shutout is 5 and twenty saves are 1.",
    real: "1989-90 to 2025-26, 41 games or more for skaters and 35 for goalies",
    links: [["/nhl/player-grid", "Today’s NHL grid"], ["/nhl/career-path", "NHL career path"], ["/nhl/leaders", "NHL season leaders"], ["/nhl/trivia", "NHL trivia"]],
  },
  nba: {
    name: "NBA", games: 82, ground: HALF, ball: art("basketball"), goal: [50, 14.4], start: [50, 97], spots: [[34, 74], [67, 74], [13, 42], [87, 42], [50, 40]],
    words: ["Guard", "Guard", "Forward", "Forward", "Center"], many: { G: "Guards", F: "Forwards", C: "Centers" }, real: "2001-02 to 2025-26, 41 games or more",
    score: "Per game that season: a point is 1, a rebound 1.2, an assist 1.5, a steal or a block 3. Add them up. 25 points, 10 rebounds, 5 assists, 1 steal and 1 block is 50.5.",
    links: [["/nba/player-grid", "Today’s NBA grid"], ["/nba/career-path", "NBA career path"], ["/nba/leaders", "NBA season leaders"], ["/nba/trivia", "NBA trivia"]],
  },
  nfl: {
    name: "NFL", games: 17, ground: FIELD, ball: art("football"), goal: [50, 6.5], start: [41, 43], spots: [[41, 74], [72, 76], [12, 44], [88, 44], [64, 42]],
    words: ["Quarterback", "Running back", "Receiver", "Receiver", "Tight end"], many: { QB: "Quarterbacks", RB: "Running backs", WR: "Receivers", TE: "Tight ends" }, real: "1999 to 2025, eight games or more",
    score: "The whole season: 25 passing yards are a point, a passing touchdown is 4, ten rushing or receiving yards are a point, a rushing or receiving touchdown is 6. Catches and turnovers do not count.",
    links: [["/nfl/player-grid", "Today’s NFL grid"], ["/nfl/career-path", "NFL career path"], ["/nfl/leaders", "NFL season leaders"], ["/nfl/trivia", "NFL trivia"]],
  },
};
for (const sport of Object.keys(C)) {
  const c = C[sport], route = sport + "/15-dollar-team", others = ["nfl", "nba", "mlb", "nhl"].filter((k) => k !== sport).map((k) => [k, C[k].name]), slots = SPORTS[sport].slots, names = {};
  for (let n = 0; n * PER < DAYS + SPARE; n++) { const x = JSON.parse(fs.readFileSync(path.join(PUB, "data/15", sport + "-" + n + ".json"), "utf8")); for (const b of x.boards) b.forEach((i, k) => { const g = slots[Math.floor(k / 5)], r = x.rows[i]; (names[g] ??= new Map()).set(r[0], r[4]); }); }
  const byLast = (a, b) => a.split(" ").slice(1).join(" ").localeCompare(b.split(" ").slice(1).join(" ")) || a.localeCompare(b), total = Object.values(names).reduce((n, m) => n + m.size, 0);
  const list = Object.entries(names).map(([g, m]) => `<details><summary>${c.many[g]}, ${m.size} names</summary>${[5, 4, 3, 2, 1].map((p) => `<h3>$${p}</h3><p class="ft-names">${[...m].filter((x) => x[1] === p).map((x) => x[0]).sort(byLast).map(esc).join(", ")}</p>`).join("")}</details>`).join("\n        ");
  const main = `  <main class="ft-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${c.name}</a>
      <h1 id="gb-h">$15 ${c.name} team</h1>
      <p class="br-now">Five spots, five prices, 15 dollars. The price is the name. The score is the one season on the card, so a five-dollar legend can be a bad buy. Then your five play ${c.games} games.</p>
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
        <p class="ga-n"><b>The price</b> is the size of the name: the best seasons of a whole career${SPORTS[sport].best ? ", each measured against its own year" : ""}, ranked inside the position. A player costs the same on every board, so a young star can be cheap until the seasons add up.</p>
        <p class="ga-n"><b>The score</b> is only the season on the card. ${c.score}</p>
        <p class="ga-n"><b>The record</b> comes from the board. There are 381 ways to spend exactly $15 on it. Your five play ${c.games} of those teams, from the weakest to the best, and the higher score wins. Going ${c.games}-0 means nobody could have spent it better.</p>
        <p class="ga-n">The seasons are real, ${c.real}. The board changes at midnight Eastern.</p></section>
      <section class="ga-sheet"><h2>What every player costs</h2><p class="ga-n">${total} names are in the game. A price is the same on every board, and knowing it does not tell you which season comes up.</p>
        ${list}</section>
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">There is a daily $15 board for the ${others[0][1]}, the ${others[1][1]} and the ${others[2][1]} too.</p>
        <p class="gb-end">${others.map(([k, n], i) => `<a${i ? "" : ' class="ga-go"'} href="/${k}/15-dollar-team">$15 ${n} team</a>`).join("")}<a href="/slate">Daily Slate</a>${c.links.map(([u, t]) => `<a href="${u}">${esc(t)}</a>`).join("")}</p></section>
    </div>
    <script type="application/json" id="ft-conf">${JSON.stringify({ sport, name: c.name, others, games: c.games, path: c.path, slots, words: c.words, goal: c.goal, start: c.start, spots: c.spots, base: BASE, days: DAYS, spare: SPARE, per: PER })}</script>
  </main>
`;
  shell(sport, { name: c.name, art: sport + "-15-dollar-team", artAlt: `$15 ${c.name} team` }, ["study", "answers", "leaders", "fifteen"])(route, `$15 ${c.name} Team | EBK`, `$15 ${c.name} team`, [["$15 Team", route]], main, `  <script src="/js/fifteen.js"></script>\n`);
  console.log(`$15 ${c.name} team: ${total} names`);
}
