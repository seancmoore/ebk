#!/usr/bin/env node
/* EBK · Name the year: freezes the clues and the days once, data/year_days.json (tools/build_year.cjs builds the pages from it). Never reshuffle it: past days and friend
 * links would change.
 *   node tools/year_days.cjs --new              # only the very first time
 *   node tools/year_days.cjs --add nfl          # a new season is in our data: adds its leaders to the shelf; hold them against a second source first
 *   node tools/year_days.cjs --days 28          # adds days at the end
 * Clues: only stats whose leader was the same in a second source for EVERY season (26 Dec 2026: Wikipedia's lists of yearly leaders, stats.nba.com, ESPN, Hockey Databank,
 * Baseball Almanac; NFL tackles, NHL shots, plus/minus and saves did not pass). ONE = seasons whose MLB leader changed leagues on the way: the second source counts one
 * league at a time, so those figures rest on our data alone and are left out. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data", "year_days.json");
// hardest first: [slug of the leader page, the words on the clue]
const STATS = {
  nfl: [["interceptions", "most interceptions, defense"], ["receptions", "most catches"], ["rushing-touchdowns", "most rushing touchdowns"], ["receiving-touchdowns", "most touchdown catches"], ["sacks", "most sacks"], ["receiving-yards", "most receiving yards"], ["rushing-yards", "most rushing yards"], ["passing-touchdowns", "most touchdown passes"], ["passing-yards", "most passing yards"]],
  nba: [["steals", "most steals"], ["blocks", "most blocks"], ["three-pointers", "most threes"], ["rebounds-per-game", "most rebounds a game"], ["assists-per-game", "most assists a game"], ["points-per-game", "most points a game"]],
  mlb: [["saves", "most saves"], ["wins", "most wins, pitcher"], ["hits", "most hits"], ["runs", "most runs"], ["stolen-bases", "most stolen bases"], ["strikeouts", "most strikeouts, pitcher"], ["rbi", "most runs batted in"], ["home-runs", "most home runs"]],
  nhl: [["shutouts", "most shutouts"], ["power-play-goals", "most power-play goals"], ["goalie-wins", "most wins, goalie"], ["assists", "most assists"], ["goals", "most goals"], ["points", "most points"]],
};
// college football and the Premier League: free play only, no days. Leaders held against a second source in round 37 (SURE in leaders_season.cjs)
const MORE = {
  cfb: [["receptions", "most catches"], ["receiving-touchdowns", "most touchdown catches"], ["rushing-touchdowns", "most rushing touchdowns"], ["receiving-yards", "most receiving yards"], ["passing-touchdowns", "most touchdown passes"], ["rushing-yards", "most rushing yards"], ["passing-yards", "most passing yards"]],
  soccer: [["clean-sheets", "most clean sheets"], ["goals", "most goals"]],
}, ALL = { ...STATS, ...MORE };
const ONE = { "mlb home-runs": ["1997"], "mlb strikeouts": ["1992", "1998"], "mlb stolen-bases": ["2021"], "mlb hits": ["1990"] };
const leaders = () => { // every leader by year, as the leader pages show them
  const f = path.join(os.tmpdir(), "ebk-leaders.json"); require("child_process").execFileSync(process.execPath, [path.join(__dirname, "build_leaders.cjs"), "--json", f], { stdio: "ignore" }); const j = JSON.parse(fs.readFileSync(f, "utf8")); fs.unlinkSync(f);
  return Object.fromEntries(Object.keys(ALL).map((l) => { const by = {}; for (const [slug] of ALL[l]) for (const [y, who, v] of j[l][slug].years) { by[y] = by[y] || {}; const men = who.split(" / "); if (men.length < 4 && !(ONE[`${l} ${slug}`] || []).includes(y)) by[y][slug] = [men, v]; } return [l, by]; }));
};
const WEEKS = 12, CLUES = 5;
function days(l, years, n, had) { // every year once a round, no year again within half a round, no man twice in a puzzle if it can be helped
  const key = Object.keys(years).sort(), all = had.map((d) => d[0]), out = [], seen = new Set(had.map(String)); let h = had.length * 7919 + l.charCodeAt(1) * 97 + l.charCodeAt(2); const rnd = () => (h = (h * 48271 + 11) % 2147483647) / 2147483647;
  while (out.length < n) {
    const start = Math.floor(all.length / key.length) * key.length, used = all.slice(start), half = all.slice(-Math.floor(key.length / 2)), pool = key.filter((y) => !used.includes(y)), free = pool.filter((y) => !half.includes(y)), from = free.length ? free : pool, y = from[Math.floor(rnd() * from.length)];
    let best, top = -99; for (let t = 0; t < 40; t++) { const s = Object.keys(years[y]).map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).slice(0, CLUES).map((x) => x[1]), men = new Set(s.flatMap((k) => years[y][k][0])).size, sc = men - (seen.has(y + "," + order(l, years, y, s)) ? 9 : 0); if (sc > top) { top = sc; best = s; } }
    const d = [y, order(l, years, y, best)]; seen.add(String(d)); all.push(y); out.push(d);
  }
  return out;
}
// the order on the page: by stat, but a man who led it in many years says little and comes earlier
function order(l, years, y, set) { const rank = Object.fromEntries(ALL[l].map((s, i) => [s[0], i])), often = (k) => Object.values(years).filter((r) => r[k] && r[k][0].some((m) => years[y][k][0].includes(m))).length; return set.slice().sort((a, b) => rank[a] - Math.min(3, often(a) - 1) - rank[b] + Math.min(3, often(b) - 1) || rank[a] - rank[b]); }
module.exports = { STATS, MORE, leaders, order, CLUES };
if (require.main === module) {
  const a = process.argv.slice(2), L = leaders(), save = (o) => fs.writeFileSync(OUT, "{\n" + Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ` + (typeof v === "string" ? JSON.stringify(v) : "{\n" + Object.entries(v).map(([l, x]) => `  "${l}": ` + (Array.isArray(x) ? "[" + x.map((d) => JSON.stringify(d)).join(", ") + "]" : "{\n" + Object.entries(x).map(([y, r]) => `    "${y}": ${JSON.stringify(r)}`).join(",\n") + "\n  }")).join(",\n") + "\n}")).join(",\n") + "\n}\n");
  if (a[0] === "--new") { if (fs.existsSync(OUT)) throw new Error("the days are frozen: use --add or --days"); save({ base: "2026-12-27", checked: "2026-12-26", years: L, days: Object.fromEntries(Object.keys(STATS).map((l) => [l, days(l, L[l], WEEKS * 7, [])])) }); }
  else { const S = JSON.parse(fs.readFileSync(OUT, "utf8"));
    if (a[0] === "--add") { S.years[a[1]] = S.years[a[1]] || {}; for (const y in L[a[1]]) if (!S.years[a[1]][y]) { S.years[a[1]][y] = L[a[1]][y]; console.log("added", a[1], y, JSON.stringify(L[a[1]][y])); } save(S); }
    else if (a[0] === "--days") { for (const l in STATS) S.days[l].push(...days(l, S.years[l], +a[1], S.days[l])); save(S); } else throw new Error("--new, --add <league> or --days <n>"); }
}
