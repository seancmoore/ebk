#!/usr/bin/env node
/* EBK · every NFL playoff game since the 1999 season -> data/nfl_playoffs.json, read by tools/build_playoffs.cjs.
 *   node tools/playoffs_data.cjs            # from data/raw/games.csv (nflverse) alone
 *   node tools/playoffs_data.cjs --check    # and every game against ESPN's scoreboard: writes nothing when one differs
 *   node tools/playoffs_data.cjs --new      # adds the finished playoff games of the season after the last one in the file, from
 *                                           # ESPN's scoreboard: run it after each playoff round, then build_playoffs.cjs
 * A row: [season, round (WC DIV CON SB), date, away, away points, home, home points, overtime 0/1, neutral ground 0/1]. Clubs by
 * today's code (js/teams.js). "in": clubs with a place in a season that is still being played, so a first-round bye counts as a trip:
 * fill it by hand from nfl.com when the field is set. A season's games run into the next January and February. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data/nfl_playoffs.json"), win = {};
new Function("window", fs.readFileSync(path.join(ROOT, "public/js/teams.js"), "utf8"))(win);
const KEY = {}; win.NFL.franchises.forEach((f) => f.abbrs.forEach((a) => (KEY[a] = f.key))); KEY.WSH = KEY.WAS; const key = (a) => { if (!KEY[a]) throw new Error("no club " + a); return KEY[a]; };
const flag = (f) => process.argv.includes("--" + f), ROUND = { 1: "WC", 2: "DIV", 3: "CON", 4: "SB", 5: "SB" }; // the Pro Bowl is week 4 from the 2009 season on
// ESPN does not mark it as neutral ground: Vikings at Rams, 13 January 2025, moved from Los Angeles to Glendale because of the fires
// (https://www.nfl.com/news/vikings-rams-wild-card-game-moved-to-arizona-due-to-los-angeles-area-wildfires)
const MOVED = new Set(["2025-01-13MIN"]);
// by week, or by day for the 1999 season, which ESPN's weeks leave out (it files a game without a start time under the day before)
async function espn(season, week, day) {
  const u = `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?` + (day ? "dates=" + day.replace(/-/g, "") : `dates=${season}&seasontype=3&week=${week}`), r = await fetch(u); if (!r.ok) throw new Error(r.status + " " + u);
  return (await r.json()).events.filter((e) => e.season.year === season && e.competitions[0].status.type.completed).map((e) => {
    const c = e.competitions[0], h = c.competitors.find((x) => x.homeAway === "home"), a = c.competitors.find((x) => x.homeAway === "away");
    // ESPN's time is UTC: a night game's date is the next day there
    const date = new Date(new Date(e.date) - 5 * 36e5).toISOString().slice(0, 10);
    return [season, day ? "" : ROUND[week], date, key(a.team.abbreviation), +a.score, key(h.team.abbreviation), +h.score, c.status.period > 4 ? 1 : 0, c.neutralSite || MOVED.has(date + key(a.team.abbreviation)) ? 1 : 0];
  });
}
(async () => {
  let D;
  if (flag("new")) {
    D = JSON.parse(fs.readFileSync(OUT, "utf8")); const last = D.games[D.games.length - 1], season = last[1] === "SB" ? last[0] + 1 : last[0], had = new Set(D.games.map((g) => g[2] + g[3])), add = [];
    for (const w of [1, 2, 3, 5]) for (const g of await espn(season, w)) if (!had.has(g[2] + g[3])) add.push(g);
    if (!add.length) return console.log(season + ": no finished playoff game that is not in the file"); D.games.push(...add); console.log(add.map((g) => g.join(" ")).join("\n"));
  } else {
    const [head, ...rows] = fs.readFileSync(path.join(ROOT, "data/raw/games.csv"), "utf8").trim().split(/\r?\n/).map((l) => l.split(",")), at = (r, k) => r[head.indexOf(k)];
    const games = rows.filter((r) => at(r, "game_type") !== "REG" && at(r, "home_score") !== "" && at(r, "home_score") !== "NA").map((r) => [+at(r, "season"), at(r, "game_type"), at(r, "gameday"), key(at(r, "away_team")), +at(r, "away_score"), key(at(r, "home_team")), +at(r, "home_score"), +at(r, "overtime"), at(r, "location") === "Neutral" ? 1 : 0]);
    D = { sources: ["nflverse games.csv", "ESPN scoreboard"], in: {}, games };
    if (flag("check")) {
      const first = games[0][0], seasons = [...new Set(games.map((g) => g[0]))], bad = []; let n = 0;
      for (let i = 0; i < seasons.length; i += 5) await Promise.all(seasons.slice(i, i + 5).map(async (s) => {
        const own = games.filter((g) => g[0] === s), E = (await Promise.all(s === 1999 ? ["2000-01-07", "2000-01-08", "2000-01-14", "2000-01-15", "2000-01-22", "2000-01-23", "2000-01-30"].map((d) => espn(s, 0, d)) : [1, 2, 3, s < 2009 ? 4 : 5].map((w) => espn(s, w)))).flat().filter((e, i, a) => a.findIndex((x) => x[2] + x[3] === e[2] + e[3]) === i);
        if (s === 1999) E.forEach((e) => { const g = own.find((g) => g[2] === e[2]); e[1] = g ? g[1] : ""; });
        for (const g of own) { const m = E.find((e) => e[1] === g[1] && ((e[3] === g[3] && e[5] === g[5]) || (g[1] === "SB" && e[3] === g[5] && e[5] === g[3]))); n++; if (!m) bad.push("not at ESPN: " + g.join(" ")); else { const x = m[3] === g[3] ? m : [m[0], m[1], m[2], m[5], m[6], m[3], m[4], m[7], m[8]]; if (x.join() !== g.join()) bad.push(g.join(" ") + "   ESPN: " + x.join(" ")); } }
        if (E.length !== own.length) bad.push(s + ": ESPN has " + E.length);
      }));
      console.log(`${n} games since ${first} held against ESPN, ${bad.length} differ`); if (bad.length) { console.log(bad.join("\n")); process.exitCode = 1; return; }
      D.checked = new Date().toISOString().slice(0, 10);
    }
  }
  D.games.sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); D.asOf = D.games[D.games.length - 1][2];
  const { games, ...rest } = D; fs.writeFileSync(OUT, JSON.stringify(rest, null, 1).slice(0, -2) + ',\n "games": [\n' + games.map((g) => "  " + JSON.stringify(g)).join(",\n") + "\n ]\n}\n"); console.log(games.length + " games, to " + D.asOf);
})();
