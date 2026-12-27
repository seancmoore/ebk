#!/usr/bin/env node
/* EBK · champions by year: /nba/champions, /mlb/world-series-winners, /nhl/stanley-cup-winners, /nfl/super-bowl-winners, and
 * /birth-year (public/js/born.js): who won the year you were born.
 *   node tools/build_champions.cjs   # after data/<league>_titles.json or data/super_bowls.json changed; then page_meta, gen_sitemap, stamp_assets
 * Nothing is typed in here but the reasons a year has no champion. The sources and their checks are named in those data files. A year is
 * the one the last game was played in, so the Super Bowl of January 1967 is 1967's. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { LEAGUES } = require("./build_titles.cjs"), SB = require("../data/super_bowls.json");
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], day = (d) => `${M[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`, short = (d) => `${M[+d.slice(5, 7) - 1].slice(0, 3)} ${+d.slice(8)}`;
const table = (heads, rows) => `<div class="ld-t"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
// a club of the Super Bowl list is found by its nickname; this one has another today
const MOVED = { Washington: "WAS" };
const P = {
  nfl: { name: "NFL", route: "nfl/super-bowl-winners", art: "super-bowl-trivia", h: "Super Bowl winners by year", title: "Super Bowl Winners by Year: Every Champion, Every Score | EBK", crumb: "Super Bowl winners", cup: "Super Bowl", title1: "a Super Bowl", titles: "Super Bowls", score: "Score", hub: ["/nfl/playoffs", "Every NFL team’s last playoff win"], trivia: ["/nfl/super-bowl-trivia", "Super Bowl trivia"],
    why: {}, before: "The first Super Bowl was played on January 15, 1967.", src: "Results are checked against Wikipedia’s list of champions, ESPN’s list of winners and, since the 1999 season, nflverse. The year is the one the game was played in, which is one later than the season." },
  nba: { name: "NBA", route: "nba/champions", art: "nba-longer-wait", h: "NBA champions by year", title: "NBA Champions by Year: Every Finals Winner Since 1947 | EBK", crumb: "NBA champions", title1: "an NBA title", titles: "NBA titles", score: "Games", hub: ["/nba/finals", "Every team’s last NBA title"], trivia: ["/nba/trivia", "NBA trivia"],
    why: {}, before: "The league’s first champions were crowned in 1947.", extra: "The first three titles, 1947 to 1949, were won in the BAA, which the NBA counts as its own. Titles won in the ABA are not in this list." },
  mlb: { name: "MLB", route: "mlb/world-series-winners", art: "mlb-longer-wait", h: "World Series winners by year", title: "World Series Winners by Year: Every Champion Since 1903 | EBK", crumb: "World Series winners", title1: "a World Series", titles: "World Series", score: "Games", hub: ["/mlb/world-series", "Every team’s last World Series win"], trivia: ["/mlb/trivia", "Baseball trivia"],
    why: { 1904: "Not played: the Giants would not meet the American League’s champions", 1994: "Not played: the players were on strike" }, before: "The first World Series was played in 1903.", extra: "The World Series was best of nine in 1903 and from 1919 to 1921." },
  nhl: { name: "NHL", route: "nhl/stanley-cup-winners", art: "nhl-longer-wait", h: "Stanley Cup winners by year", title: "Stanley Cup Winners by Year: Every Champion Since 1918 | EBK", crumb: "Stanley Cup winners", title1: "a Stanley Cup", titles: "Stanley Cups", score: "Games", hub: ["/nhl/stanley-cup", "Every team’s last Stanley Cup"], trivia: ["/nhl/trivia", "NHL trivia"],
    why: { 1919: "No winner: the flu stopped the final", 2005: "Not played: the season was lost to a lockout" }, before: "The NHL’s first season ended in 1918.", extra: "The list starts with the NHL’s first season. The Cup itself is older, from 1893, and the Canadiens also won it in 1916." },
};
const club = (sport) => { const win = {}; new Function("window", fs.readFileSync(path.join(PUB, `js/${sport === "nfl" ? "" : sport + "-"}teams.js`), "utf8"))(win); return win[sport.toUpperCase()]; }, ALL = {}, NOTE = `<p class="ga-n">`;
let wrote = 0;
for (const [sport, C] of Object.entries(P)) {
  const L = club(sport), nick = Object.fromEntries(L.franchises.map((f) => [f.key, f.name])); let G;
  if (sport === "nfl") {
    const key = (n) => { const f = MOVED[n] || (L.franchises.find((f) => n.endsWith(" " + f.name)) || {}).key; if (!f || !nick[f]) throw new Error("no club " + n); return f; };
    G = SB.games.map((g) => ({ y: +g.date.slice(0, 4), date: g.date, W: key(g.win), X: key(g.lose), win: g.win, lose: g.lose, a: g.ws, b: g.ls, tag: "Super Bowl " + g.sb }));
  } else {
    const D = require(`../data/${sport}_titles.json`), T = LEAGUES[sport], full = (k) => `${T.city[k]} ${nick[k]}`.trim();
    G = D.series.filter((s) => s[1] === T.top).map(([y, , date, W, X, a, b, wn, ln]) => ({ y, date, W, X, win: wn || full(W), lose: ln || full(X), a, b }));
    C.src = T.src.replace(/ (The 1919 final|A tiebreaker|One-game).*$/, "");
  }
  const FIRST = G[0].y, LAST = G[G.length - 1].y, by = Object.fromEntries(G.map((g) => [g.y, g])); if (Object.keys(by).length !== G.length) throw new Error(sport + ": two champions in a year");
  for (let y = FIRST; y <= LAST; y++) if (!by[y] && !C.why[y]) throw new Error(`${sport} ${y}: no champion and no reason`); for (const y in C.why) if (by[y]) throw new Error(`${sport} ${y}: a champion and a reason`);
  G.forEach((g) => { g.id = g.W || g.win; }); ALL[sport] = { G, by, C, L, FIRST, LAST };
  // two or more in a row, by the years the title was played for
  const runs = []; for (const g of G) { const r = runs[runs.length - 1]; if (r && r.id === g.id) r.g.push(g); else runs.push({ id: g.id, g: [g] }); } const rows = runs.filter((r) => r.g.length > 1).sort((a, b) => b.g.length - a.g.length || b.g[0].y - a.g[0].y);
  const rings = {}; G.forEach((g) => (rings[g.id] = rings[g.id] || []).push(g)); const most = Object.values(rings).sort((a, b) => b.length - a.length || b[b.length - 1].y - a[a.length - 1].y), last = G[G.length - 1], name = (g) => nick[g.W] || g.win, href = (g) => g.W && !(LEAGUES[sport] && LEAGUES[sport].skip.includes(g.W)) ? `<a href="${C.hub[0]}/${slug(nick[g.W])}">${esc(g.win)}</a>` : esc(g.win);
  const decades = [...new Set(G.map((g) => Math.floor(g.y / 10) * 10))].reverse(), line = (y) => by[y] ? [`${y}<br><span>${short(by[y].date)}</span>`, `<b>${href(by[y])}</b><br><span>beat the ${esc(by[y].lose)}</span>`, `${by[y].a}-${by[y].b}`] : [String(y), `<span class="ch-no">${C.why[y]}</span>`, ""];
  const years = (d) => Array.from({ length: 10 }, (_, i) => d + 9 - i).filter((y) => y >= FIRST && y <= LAST), n = (f) => G.filter(f).length, wide = G.slice().sort((a, b) => b.a - b.b - a.a + a.b)[0], tight = G.slice().sort((a, b) => a.a - a.b - b.a + b.b)[0];
  const facts = sport === "nfl" ? [["Biggest win", `${wide.a}-${wide.b}`, `${wide.win} over the ${wide.lose}, ${wide.y}.`], ["Closest game", `${tight.a}-${tight.b}`, `${tight.win} over the ${tight.lose}, ${tight.y}.`]] : [["Swept 4-0", String(n((g) => g.a === 4 && !g.b)), `The last by the ${G.filter((g) => g.a === 4 && !g.b).pop().win}, ${G.filter((g) => g.a === 4 && !g.b).pop().y}.`], ["Went 4-3", String(n((g) => g.a === 4 && g.b === 3)), `The last won by the ${G.filter((g) => g.a === 4 && g.b === 3).pop().win}, ${G.filter((g) => g.a === 4 && g.b === 3).pop().y}.`]];
  const page = shell(sport, { name: C.name, art: C.art, artAlt: C.h }, ["study", "answers", "leaders", "wait", "born"]);
  wrote += page(C.route, C.title, `The ${last.win} are the champions of ${LAST}. Every ${C.name} champion back to ${FIRST}, who they beat and the score, plus the clubs that won it two or more years in a row.`, [[C.crumb, C.route]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${C.name}</a>
      <h1 id="gb-h">${C.h}</h1>
      <p class="br-now">All ${G.length} champions, newest first, back to the ${esc(G[0].win)} of ${FIRST}.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet"><div class="ld-first po-first">${last.W ? `<span class="po-l"><img src="${esc(L.logo(last.W))}" alt="" width="200" height="200" onerror="this.remove()"></span>` : ""}<div><p class="ld-big">${esc(name(last))}</p><p class="ga-n">The champions of ${LAST}. The ${esc(last.win)} beat the ${esc(last.lose)} ${last.a}-${last.b}${last.tag ? " in " + last.tag : ""} on ${day(last.date)}.</p></div></div>
        <p class="gb-end"><a class="ga-go" href="/birth-year">Who won the year you were born?</a><a href="${C.hub[0]}">${C.hub[1]}</a></p>
        <nav class="ch-jump" aria-label="Jump to a decade">${decades.map((d) => `<a href="#y${d}">${d}s</a>`).join("")}</nav></section>
${decades.map((d) => `      <section class="ga-sheet ch-ten" id="y${d}"><h2>${d}s</h2>${table(["Year", "Champion", C.score], years(d).map(line))}</section>`).join("\n")}
      <section class="ga-sheet"><h2>Two or more in a row</h2>${table(["Champion", "Years", "In a row"], rows.map((r) => [esc(name(r.g[r.g.length - 1])), `${r.g[0].y} to ${r.g[r.g.length - 1].y}`, r.g.length]))}</section>
      <section class="ga-sheet"><h2>Most ${C.titles}</h2>${table(["Team", "Last one", "Won"], most.slice(0, 10).map((r) => [esc(name(r[0])), r[r.length - 1].y, r.length]))}
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${k}</dt><dd><b>${v}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl>
        ${NOTE}As of ${day(last.date)}. ${C.src}${C.extra ? " " + C.extra : ""} A club’s titles in an old city or under an old name count for the club it is now.</p>
        <p class="gb-end"><a class="ga-go" href="/${sport}/longer-wait">Play The Longer Wait</a><a href="${C.trivia[0]}">${C.trivia[1]}</a><a href="/${sport}/${sport === "nhl" ? "hart-trophy" : "mvp"}-winners">${sport === "nhl" ? "Hart Trophy" : C.name + " MVP"} winners by year</a>${Object.entries(P).filter(([k]) => k !== sport).map(([, x]) => `<a href="/${x.route}">${x.h}</a>`).join("")}<a href="/cfb/national-champions">College football champions by year</a></p></section>
    </div>
  </main>
`);
  console.log(`${sport}: ${G.length} champions, ${FIRST} to ${LAST}; most: ${most.slice(0, 3).map((r) => name(r[0]) + " " + r.length).join(", ")}; longest run: ${rows[0].g.length} ${name(rows[0].g[0])} ${rows[0].g[0].y}; ${facts.map((f) => f[0] + " " + f[1]).join(", ")}`);
}

// /birth-year. A row: [year, club's short name, name then, who they beat, score, titles since then, logo]
const ORDER = ["nfl", "nba", "mlb", "nhl"], D = { from: 1903, to: Math.max(...ORDER.map((k) => ALL[k].LAST)), l: ORDER.map((k) => { const { G, C, L, FIRST } = ALL[k], nick = Object.fromEntries(L.franchises.map((f) => [f.key, f.name]));
  return { k, name: C.name, cup: k === "nfl" ? "Super Bowl" : k === "nba" ? "NBA title" : k === "mlb" ? "World Series" : "Stanley Cup", page: "/" + C.route, first: FIRST, before: C.before, why: C.why, logo: Object.fromEntries([...new Set(G.map((g) => g.W).filter(Boolean))].map((x) => [x, L.logo(x)])), g: G.map((g, i) => [g.y, g.W, g.win, g.lose, `${g.a}-${g.b}`, G.slice(i + 1).filter((x) => x.id === g.id).length, nick[g.W] && g.win.endsWith(nick[g.W]) ? nick[g.W] : g.win]) }; }) };
const born = shell("nfl", { name: "NFL", art: "birth-year", artAlt: "Who won the year you were born?" }, ["study", "answers", "leaders", "college", "wait", "born"]);
wrote += born("birth-year", "Who Won the Year You Were Born? | EBK", "Who won the year you were born?", [["Birth year", "birth-year"]], `  <main>
    <section class="cg bn" id="bn" aria-labelledby="bn-h">
      <div class="cg-top"><h1 id="bn-h">Who won the year you were born?</h1></div>
      <div class="bn-pick" role="group" aria-label="Your year">
        <button type="button" class="bn-step" data-d="-1" aria-label="One year earlier">&minus;</button>
        <label class="bn-year"><span class="sr">Year</span><input id="bn-y" type="number" inputmode="numeric" min="${D.from}" max="${D.to}" value="1995" /></label>
        <button type="button" class="bn-step" data-d="1" aria-label="One year later">+</button>
        <input id="bn-r" class="bn-range" type="range" min="${D.from}" max="${D.to}" value="1995" aria-label="Year" />
      </div>
      <p class="bn-say" id="bn-say" role="status"></p>
      <div class="bn-four" id="bn-four"></div>
      <div class="cg-acts bn-acts"><button type="button" class="ga-go" id="bn-send">Send yours to a friend</button><p class="cg-said" role="status"></p></div>
      <p class="cg-more bn-more">${ORDER.map((k) => `<a href="/${P[k].route}">${P[k].h}</a>`).join("")}<a href="/cfb/national-champions">College football champions by year</a><a href="/birthday">Athletes born on your birthday</a><a href="/jersey-number">Who wore your number best?</a><a href="/trivia">Sports trivia</a></p>
      <p class="bn-src">Champions by the year the last game was played in, as of ${day(ORDER.map((k) => ALL[k].G[ALL[k].G.length - 1].date).sort().pop())}. The sources are named on each list.</p>
    </section>
    <script type="application/json" id="bn-data">${JSON.stringify(D).replace(/</g, "\\u003c")}</script>
  </main>
`, `  <script src="/js/born.js"></script>\n`);
console.log(wrote + " pages written");
