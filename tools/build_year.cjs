#!/usr/bin/env node
/* EBK · Name the year: /name-the-year (one hidden year a league a day) and /<sport>/name-the-year (as many as you like, all six leagues; college football and the Premier League have few seasons, so four clues instead of six and no daily year), with public/js/year.js, from
 * data/year_days.json (made once by tools/year_days.cjs) and the title files.   node tools/build_year.cjs   # then page_meta, gen_sitemap, stamp_assets
 * Stops when a leader in our data is no longer the one that was checked, and when a season is in our data but not on the shelf. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { STATS, MORE, leaders, order } = require("./year_days.cjs"), rd = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8")), S = rd("year_days.json");
const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College Football", soccer: "Premier League" }, LGS = Object.keys(STATS), EVERY = Object.keys(NAME), WORD = { ...NAME, cfb: "college football" }, ALL = { ...STATS, ...MORE }, now = leaders(), bad = [];
for (const l of EVERY) for (const y in now[l]) { const a = JSON.stringify(now[l][y]), b = JSON.stringify(S.years[l][y]); if (!b) bad.push(`${l} ${y} is new: check its leaders in a second source, then node tools/year_days.cjs --add ${l}`); else if (a !== b) bad.push(`${l} ${y}: checked ${b}, now ${a}`); }
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
const w = {}; for (const l of LGS) new Function("window", fs.readFileSync(path.join(PUB, "js", (l === "nfl" ? "" : l + "-") + "teams.js"), "utf8"))(w);
const { LEAGUES } = require("./build_titles.cjs"), end = (l, y) => l === "mlb" ? +y : l === "nfl" ? +y + 1 : +y.slice(0, 4) + 1, by = {};
for (const l of LGS) { by[l] = {}; if (l === "nfl") rd("super_bowls.json").games.forEach((g) => { by.nfl[+g.date.slice(0, 4)] = [g.win, `${g.ws}-${g.ls}`]; }); else { const T = LEAGUES[l], nick = Object.fromEntries(w[NAME[l]].franchises.map((f) => [f.key, f.name])); rd(l + "_titles.json").series.filter((s) => s[1] === T.top).forEach(([y, , , W, , a, b, wn]) => { by[l][y] = [wn || `${T.city[W]} ${nick[W]}`, `${a}-${b}`]; }); } }
const WON = { nfl: "won the Super Bowl", nba: "won the Finals", mlb: "won the World Series", nhl: "won the Stanley Cup" };
const champ = (l, y) => { if (l === "cfb") { const g = CFB.games.find((x) => x.season === +y); return [g.win, `${g.ws}-${g.ls}`, "won the national title"]; } if (l === "soccer") return [...at3(rows(y)[0]), "points, champions"]; const c = by[l][end(l, y)]; if (c) return [c[0], c[1], WON[l]]; if (l === "mlb" && y === "1994") return ["Nobody", "None", "no World Series, a strike"]; throw new Error(`${l} ${y}: no champion`); };
const and = (a) => a.length < 3 ? a.join(" and ") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], fig = (k, v) => /per-game/.test(k) ? v.toFixed(1) : v.toLocaleString("en-US"), WORDS = Object.fromEntries(EVERY.map((l) => [l, Object.fromEntries(ALL[l])]));
// college football: the Heisman winner and the title game; Premier League: the final table (both files were held against a second source)
const CFB = rd("cfb_titles.json"), TAB = rd("soccer_tables.json").seasons, club = (() => { const o = {}; new Function("window", fs.readFileSync(path.join(PUB, "js/soccer-teams.js"), "utf8"))(o); return Object.fromEntries(o.SOCCER.franchises.map((f) => [f.key, f.name])); })(), rows = (y) => TAB[+y.slice(0, 4) + 1].rows, at3 = (r) => [club[r[0]], String(r[6])];
const extra = { cfb: (y) => [[CFB.heisman[y][0], "1st", "won the Heisman Trophy"]], soccer: (y) => { const r = rows(y), d = r.slice(-3).map((x) => club[x[0]]); return [[...at3(r[2]), "points for third place"], [`${d[0]}, ${d[1]}`, "Down", `and ${d[2]}, relegated`], [...at3(r[1]), "points for second place"]]; } };
// two or three men on one line: initials when the full names would not fit a phone
const short = (a) => { if (a.length < 2 || and(a).length < 24) return and(a); const i = and(a.map((n) => n.replace(/^(\S)\S* /, "$1. "))), f = a.map((n) => n.replace(/^\S+ /, "")); return i.length < 25 || new Set(f).size < f.length ? i : and(f); };
const V = {}, YEARS = {};
for (const l of EVERY) {
  const Y = S.years[l], c = {}, wi = {}, at = {}; YEARS[l] = Object.keys(Y).sort();
  for (const y of YEARS[l]) { const ks = order(l, Y, y, Object.keys(Y[y])); at[y] = ks; c[y] = ks.map((k) => [short(Y[y][k][0]), fig(k, Y[y][k][1]), WORDS[l][k]]); if (extra[l]) c[y].push(...extra[l](y)); wi[y] = champ(l, y); }
  const d = (S.days[l] || []).map(([y, ks]) => [y, ks.map((k) => { const i = at[y].indexOf(k); if (i < 0) throw new Error(`${l} ${y}: ${k} is gone`); return i; })]);
  const j = JSON.stringify({ p: Buffer.from(JSON.stringify({ c, w: wi, d }), "utf8").toString("base64") }); fs.mkdirSync(path.join(PUB, "data/name-the-year"), { recursive: true }); fs.writeFileSync(path.join(PUB, "data/name-the-year", l + ".json"), j); V[l] = require("crypto").createHash("md5").update(j).digest("hex").slice(0, 8);
}
const SHEETS = ["study", "answers", "leaders", "college", "numbers", "year"], ART = { art: "name-the-year", artAlt: "Name the year: a shelf of yearbooks, and the leaders of one hidden season" };
// the same markup year.js draws, so nothing moves when it takes over
const books = (l) => YEARS[l].map((y) => `<button type="button" data-y="${y}" aria-label="${y}" aria-disabled="true">${y.length > 4 ? y.slice(2) : y}</button>`).join("");
const CLUES = (l) => l in MORE ? 4 : 6, game = (free, h1, lead) => `<section class="cg ny" id="ny" aria-labelledby="ny-h">
      <div class="cg-top"><h1 id="ny-h">${esc(h1)}</h1></div>
      <p class="ny-lead">${esc(lead)}</p>
      <div class="ny-case">
        ${free ? "" : `<div class="ny-tabs" role="group" aria-label="League">${LGS.map((l, i) => `<button type="button" data-l="${l}" aria-pressed="${!i}"><b>${NAME[l]}</b><span>open</span></button>`).join("")}</div>
        `}<div class="ny-two">
          <div class="ny-side"><ol class="ny-page" aria-label="Clues">${"<li></li>".repeat(CLUES(free))}</ol>
            <div class="ny-say" role="status">${free ? "One hidden year. Fewer clues is better." : "One hidden year in each league. Play all four, or only yours."}</div>
            <div class="ny-bar"><button type="button" class="ga-go" id="start-btn">Show the first clue</button></div></div>
          <div><div class="ny-shelf" data-l="${free || "nfl"}" role="group" aria-label="Seasons">${books(free || "nfl")}</div><div class="ny-cover" hidden></div></div>
        </div>
      </div>
      <script type="application/json" id="ny-conf">${JSON.stringify(free ? { free, base: S.base, v: { [free]: V[free] }, ...(free in MORE ? { max: CLUES(free) } : {}) } : { base: S.base, v: V })}</script>
    </section>`;
const script = '  <script src="/js/year.js"></script>\n', links = (but) => EVERY.filter((l) => l !== but).map((l) => `<a href="/${l}/name-the-year">Name the ${WORD[l]} year</a>`).join("");
const HOWS = (n) => "One season is hidden. Its leaders are written on the page one at a time, the harder ones first. After every clue you take a yearbook off the shelf. Is it the wrong one, you hear whether the year was earlier or later, those books go back into the shadow and the next clue is written. There are " + n + " clues; the last one is the champion. Fewest clues wins.", HOW = HOWS("six");
const CHECK = "Every leader comes from our own data, regular season only, and was the same in a second source (Wikipedia’s lists of yearly leaders, stats.nba.com, ESPN or Hockey Databank) when we checked in December 2026.", BOTH = "In MLB the leader is the best of both leagues together, so he can differ from the American or National League leader you remember.";
let wrote = shell("nfl", { name: "Name the year", loose: true, ...ART }, SHEETS)("name-the-year", "Name the Year | EBK", "Name the year", [["Name the year", "name-the-year"]], `  <main>
    ${game("", "Name the year", "Its leaders come out one at a time. Take the right yearbook off the shelf in as few clues as you can.")}
    <div class="ga-main">
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">${HOW} There is a new year every day in the NFL, the NBA, MLB and the NHL, the same for everybody. Send your four to a friend and see who needs fewer.</p><p class="ga-n">${CHECK} ${BOTH}</p><p class="ga-n">The shelves start in 1999 for the NFL, 2001-02 for the NBA, 1990 for MLB and 1979-80 for the NHL, where our data starts. An NFL season is named after the year it began in.</p></section>
      <section class="ga-sheet"><h2>One league, no limit</h2><p class="gb-end">${links()}</p><p class="gb-end"><a class="ga-go" href="/blind-resume">Blind resume</a><a href="/teammate-chain">Teammate chain</a><a href="/top-ten">Top Ten</a><a href="/name-them-all">Name them all</a><a href="/birth-year">Champions of your birth year</a></p></section>
    </div>
  </main>
`, script);
// five columns a league for the table under the free game
const COLS = { nfl: ["passing-yards", "rushing-yards", "receiving-yards", "passing-touchdowns", "sacks"], nba: ["points-per-game", "rebounds-per-game", "assists-per-game", "three-pointers", "blocks"], mlb: ["home-runs", "rbi", "stolen-bases", "wins", "strikeouts"], nhl: ["points", "goals", "assists", "goalie-wins", "shutouts"], cfb: ["passing-yards", "passing-touchdowns", "rushing-yards", "receiving-yards"], soccer: ["goals", "clean-sheets"] };
// the clues that are no leader of a stat page get columns of their own
const MOREC = { cfb: ["Heisman winner"], soccer: ["Second", "Relegated"] }, morec = (l, y) => l === "cfb" ? [`<b>${esc(CFB.heisman[y][0])}</b>${esc(CFB.heisman[y][1])}`] : [`<b>${at3(rows(y)[1])[1]}</b>${esc(at3(rows(y)[1])[0])}`, esc(and(rows(y).slice(-3).map((r) => club[r[0]])))];
const CHECKS = { cfb: "Every leader comes from our own data, bowls and playoff games included, and was the same on cfbstats.com in all 12 seasons when we checked in December 2026. Heisman winners and title games were checked on Wikipedia and ESPN.", soccer: "Goals, clean sheets and the final tables were each the same in two sources when we checked in December 2026 (our own data and Wikipedia for the leaders, football-data.co.uk and ESPN for the tables). The clean sheets are the Golden Glove count, goalkeepers only." };
const cap = (s) => s[0].toUpperCase() + s.slice(1), CUP = { nfl: "Super Bowl winner", nba: "NBA champion", mlb: "World Series winner", nhl: "Stanley Cup winner", cfb: "National champion", soccer: "Champion" };
for (const l of EVERY) {
  const N = NAME[l], M = WORD[l], few = l in MORE, Y = S.years[l], ys = YEARS[l].slice().reverse(), first = YEARS[l][0], cell = (y, k) => Y[y][k] ? `<td><b>${fig(k, Y[y][k][1])}</b>${esc(and(Y[y][k][0]))}</td>` : `<td><a href="/${l}/leaders/${k}">See the list</a></td>`;
  // who led something most often, for the paragraph above the table
  const led = {}; ys.forEach((y) => Object.values(Y[y]).forEach(([men]) => men.forEach((m) => { led[m] = (led[m] || 0) + 1; }))); const top = Object.entries(led).sort((a, b) => b[1] - a[1]).slice(0, 3);
  wrote += shell(l, { name: N, ...ART }, SHEETS)(`${l}/name-the-year`, `Name the ${N} Year | EBK`, `Name the ${M} year`, [["Name the year", l + "/name-the-year"]], `  <main>
    ${game(l, `Name the ${M} year`, `The leaders of one hidden ${M} season, one at a time. Take the right yearbook in as few clues as you can.`)}
    <div class="ga-main">
      <section class="ga-sheet"><h2>${few ? N + " season leaders" : N + " leaders"} by year, ${first} to ${ys[0]}</h2><p class="ga-n">Good men to know: ${top.map(([m, n]) => `<b>${esc(m)}</b> (${n})`).join(", ")} led ${l === "cfb" ? "college football" : "the " + N} most often in the ${ALL[l].length} statistics of this game since ${first}.${few ? "" : " Years shared by four men or more are left out."} The whole list is under the lid, because it gives the answers away.</p>
        <details class="ny-lid"><summary>Every season on one line</summary><div class="ny-roll" tabindex="0" role="region" aria-label="${N} leaders by year"><table><thead><tr><th scope="col">Season</th>${COLS[l].map((k) => `<th scope="col"><a href="/${l}/leaders/${k}">${cap(WORDS[l][k])}</a></th>`).join("")}${(MOREC[l] || []).map((t) => `<th scope="col">${t}</th>`).join("")}<th scope="col">${CUP[l]}</th></tr></thead><tbody>
${ys.map((y) => { const c = champ(l, y); return `<tr><th scope="row"><a href="/${l}/leaders/${y}">${y}</a></th>${COLS[l].map((k) => cell(y, k)).join("")}${few ? morec(l, y).map((t) => `<td>${t}</td>`).join("") : ""}<td><b>${esc(c[1])}</b>${esc(c[0])}</td></tr>`; }).join("\n")}
</tbody></table></div></details></section>
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">${few ? HOWS("four") : HOW}</p><p class="ga-n">${CHECKS[l] || CHECK}${l === "mlb" ? " " + BOTH : l === "nfl" ? " A season is named after the year it began in: the Super Bowl is played in the February after." : l === "cfb" ? " A season is named after the year it began in: the title game is played in the January after." : ""}</p>
        <p class="gb-end"><a class="ga-go" href="/name-the-year">Today’s four</a>${links(l)}<a href="/${l}/leaders">${N} season leaders</a><a href="/${l}/trivia">${N} trivia</a></p></section>
    </div>
  </main>
`, script);
  console.log(l, "seasons", ys.length, "led most:", top.map((t) => t.join(" ")).join(", "));
}
console.log("pages written", wrote, "days", S.days.nfl.length, "through", new Date(Date.parse(S.base) + (S.days.nfl.length - 1) * 864e5).toISOString().slice(0, 10));
