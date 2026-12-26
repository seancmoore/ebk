#!/usr/bin/env node
/* EBK · Career Curve (/<sport>/career-curve): node tools/build_curve.cjs [sport], then page_meta.py, gen_sitemap.py and
 * stamp_assets.py last. The careers and the days are tools/build_curve_boards.cjs's (public/data/curve/), the game is
 * public/js/curve.js. The "best season" bars on the page are counted from the same careers on every build. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { shell, esc, PUB } = require("./page_shell.cjs"), { SPORTS, careers } = require("./build_curve_boards.cjs"), { BASE } = require("./build_15_boards.cjs");
const KIT = fs.readFileSync(path.join(__dirname, "trivia_kit.cjs"), "utf8"), row = (n) => KIT.split("\n").find((l) => l.startsWith("const " + n + " =")), ART = new Function([row("ball"), row("basketball"), row("puck"), row("soccer"), row("baseball")].join("\n") + "\nreturn { nba: basketball, nfl: ball(false), mlb: baseball, nhl: puck, soccer }")();
const C = {
  nba: { name: "NBA", what: "points a game", src: "Every NBA season is real, up to and including 2025-26.", many: { ppg: "NBA scorers" }, links: [["/nba/15-dollar-team", "$15 NBA team"], ["/nba/career-path", "NBA career path"], ["/nba/player-grid", "Today’s NBA grid"], ["/nba/leaders", "NBA season leaders"]] },
  nfl: { name: "NFL", what: "passing, rushing or receiving yards, or sacks", src: "Every NFL season is real, up to and including 2025. The sack careers all start in 1999 or later.", many: { py: "Quarterbacks", ry: "Running backs", cy: "Receivers and tight ends", sk: "Pass rushers" }, links: [["/nfl/15-dollar-team", "$15 NFL team"], ["/nfl/career-path", "NFL career path"], ["/nfl/player-grid", "Today’s NFL grid"], ["/nfl/leaders", "NFL season leaders"]] },
  mlb: { name: "MLB", what: "home runs, hits, strikeouts or saves", src: "Every season is real, up to and including the latest complete one.", many: { hr: "Home run hitters", hits: "Hitters for contact", so: "Starting pitchers", sv: "Closers" }, links: [["/mlb/career-path", "MLB career path"], ["/mlb/player-grid", "Today’s MLB grid"], ["/mlb/leaders", "MLB season leaders"], ["/mlb/trivia", "MLB trivia"]] },
  nhl: { name: "NHL", what: "points, or wins for a goalie", src: "Every season is real, up to and including 2025-26. Nobody played in 2004-05, so every line that crosses it is dotted there.", many: { pts: "Skaters", w: "Goalies" }, links: [["/nhl/career-path", "NHL career path"], ["/nhl/player-grid", "Today’s NHL grid"], ["/nhl/leaders", "NHL season leaders"], ["/nhl/trivia", "NHL trivia"]] },
  soccer: { name: "Premier League", what: "Premier League goals", src: "Only Premier League seasons count. A year abroad or in a lower division is a gap in the line.", many: { g: "Premier League scorers" }, links: [["/soccer/career-path", "Premier League career path"], ["/soccer/player-grid", "Today’s Premier League grid"], ["/soccer/leaders", "Premier League season leaders"], ["/soccer/trivia", "Premier League trivia"]] },
};
const TH = (n) => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
// finished careers of eight seasons or more whose best season is good enough for the game: the number of the season the best one was
function peaks(sport, L, all, last) {
  const ok = all.filter((w) => w.v[L.k] && w.best[L.k] >= L.min && w.n >= 8 && w.last <= last - 2 && (!L.from || w.first >= L.from) && L.who(w.pos, Object.assign({ hr: 0, hits: 0, sv: 0 }, w.sum))), n = Array(16).fill(0);
  let early = 0; const at = ok.map((w) => { const vals = w.v[L.k].filter((x) => x !== null), k = vals.indexOf(w.best[L.k]) + 1; n[Math.min(16, k) - 1]++; if (k <= vals.length / 2) early++; return k; }).sort((a, b) => a - b);
  const big = Math.max(...n), top = n.indexOf(big) + 1; return { n, big, top, ok: ok.length, mid: at[Math.floor(at.length / 2)], early: Math.round(early / ok.length * 100) };
}
const only = process.argv[2];
for (const sport of Object.keys(C)) {
  if (only && only !== sport) continue; const c = C[sport], S = SPORTS[sport], file = path.join(PUB, "data/curve", sport + ".json"), raw = fs.readFileSync(file), D = JSON.parse(raw), route = sport + "/career-curve", all = careers(sport), list = Array.isArray(all) ? all : all.list || all.all;
  const P = S.lines.map((L) => [L, peaks(sport, L, list, D.last)]).filter(([, p]) => p.ok >= 25), used = [...new Set(D.days.map((d) => d[0]))].length, other = Object.keys(C).filter((k) => k !== sport).map((k) => [k, C[k].name]);
  const figs = P.map(([L, p]) => `<figure class="cc-peak"><h3>${c.many[L.k]}</h3><div class="cc-cols" aria-hidden="true">${p.n.map((x, i) => `<i style="height:${(x / p.big * 100).toFixed(1)}%"${i + 1 === p.top ? ' class="is-top"' : ""}></i>`).join("")}</div><div class="cc-axis" aria-hidden="true">${p.n.map((_, i) => `<span>${i === 15 ? "16+" : i % 3 === 0 ? i + 1 : ""}</span>`).join("")}</div><figcaption>Best season for ${L.unit}, ${p.ok} careers. It came most often in season ${p.top}, and half had it by the ${TH(p.mid)}. ${p.early}% peaked in the first half of their career.</figcaption></figure>`).join("\n          ");
  const main = `  <main class="cc-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${c.name}</a>
      <h1 id="gb-h">${c.name} Career Curve</h1>
      <p class="br-now">One career, drawn as a line: ${c.what}, season by season. Whose is it?</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="cc is-${sport}" id="cc" aria-label="${c.name} Career Curve">
        <div class="cc-side"><div class="cc-ground"><svg class="cc-svg" aria-hidden="true"></svg><div class="cc-ball" aria-hidden="true">${ART[sport]}</div><span class="cc-tip" hidden></span></div></div>
        <div class="cc-play"><h2>A new career every day</h2><p>Six guesses. A wrong one draws that player’s line beside it and opens a clue.</p><p class="cc-acts"><button type="button" class="ga-go" id="start-btn">Draw today’s line</button></p></div>
      </section>
      <section class="ga-sheet"><h2>How it works</h2>
        <p class="ga-n">Every dot is a season, from the first to the last. The number on the gold label is the best one. Touch a dot to read it. A dotted line is a year without a game.</p>
        <p class="ga-n">Guess a player and his own line appears next to the mystery, season one on season one. You also see if his best was too high or too low, and if he started too early or too late.</p>
        <p class="ga-n">Each miss opens a clue: the years, the position, the first club, all the clubs, the initials. You can also spend a guess to get the next one.</p>
        <p class="ga-n">Mondays are easiest and Sundays are hardest. The career changes at midnight Eastern, and everyone gets the same one. ${c.src}</p></section>
      <section class="ga-sheet"><h2>When does the best season come?</h2><p class="ga-n">A hint for the guessing. These are finished careers of eight seasons or more, counted by the season number of the best year.</p>
        <div class="cc-peaks">${figs}</div></section>
      <section class="ga-sheet"><h2>Want more?</h2><p class="ga-n">There is a daily career for ${other.map((o) => (o[0] === "soccer" ? "the " : "the ") + o[1]).join(", ").replace(/, ([^,]*)$/, " and $1")} too.</p>
        <p class="gb-end">${c.links.map(([u, t], i) => `<a${i ? "" : ' class="ga-go"'} href="${u}">${esc(t)}</a>`).join("")}${other.map((o) => `<a href="/${o[0]}/career-curve">${o[1]} Career Curve</a>`).join("")}</p></section>
    </div>
    <script type="application/json" id="cc-conf">${JSON.stringify({ sport, name: c.name, base: BASE, spare: D.extra.length, v: crypto.createHash("md5").update(raw).digest("hex").slice(0, 8), split: /nba|nhl|soccer/.test(sport) ? 1 : 0, main: S.lines[0].k, lines: Object.fromEntries(S.lines.map((L) => [L.k, { unit: L.unit, dec: L.k === "ppg" ? 1 : 0 }])), other })}</script>
  </main>
`;
  shell(sport, { name: c.name, art: sport + "-career-curve", artAlt: `${c.name} Career Curve` }, ["study", "answers", "leaders", "curve"])(route, `${c.name} Career Curve | EBK`, `${c.name} Career Curve`, [["Career Curve", route]], main, `  <script src="/js/curve.js"></script>\n`);
  console.log(`${c.name}: ${used} careers in the days, ${P.map(([L, p]) => `${L.k} best in season ${p.top} (${p.ok}, half by ${p.mid}, early ${p.early}%)`).join("; ")}`);
}
