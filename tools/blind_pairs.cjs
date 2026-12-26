#!/usr/bin/env node
/* EBK · Blind resume: makes the pairs and the daily fives once, data/blind_pairs.json (tools/build_blind.cjs builds the pages from it). Never reshuffle it: past days and
 * friend links would change. To add days, make a longer file and append.   node tools/blind_pairs.cjs <folder with the second source> [--write]
 * A season may be used only when every number shown is the same in a second source: ESPN's season tables (NFL, MLB, NHL), Basketball Reference (NBA).
 * The bigger name = the man with far more seasons like it in our data (at least `big`, the other at most `small`). A pair must cost something both ways. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), DIR = process.argv[2], WRITE = process.argv.includes("--write"), OUT = path.join(ROOT, "data", "blind_pairs.json");
const half = (p) => p.games >= (p.season === 2012 ? 33 : p.season === 2020 || p.season === 2021 ? 36 : 41);
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ (jr|sr|ii|iii|iv|v)\.?$/, "").replace(/[^a-z]/g, "");
// [our key, how far apart is a real gap, second source: file and field]
const J = {
  QB: { l: "nfl", say: "3,500-yard passing seasons since 1999", c: (p) => p.pos === "QB" && p.stats.passing_yards >= 3500, f: (p) => p.pos === "QB" && p.games >= 14 && p.stats.passing_yards >= 3500, big: 6, small: 3, src: "pass", g: "general.gamesPlayed", s: [["passing_yards", 300, "passing.passingYards"], ["passing_tds", 3, "passing.passingTouchdowns"], ["int", 3, "passing.interceptions", -1], ["rushing_yards", 130, "rushing.rushingYards"], ["rushing_tds", 2, "rushing.rushingTouchdowns"]] },
  RB: { l: "nfl", say: "1,000-yard rushing seasons since 1999", c: (p) => p.stats.rushing_yards >= 1000, f: (p) => p.pos === "RB" && p.games >= 13 && p.stats.rushing_yards >= 1000, big: 5, small: 2, src: "rush", g: "general.gamesPlayed", s: [["rushing_yards", 110, "rushing.rushingYards"], ["rushing_tds", 2, "rushing.rushingTouchdowns"], ["receptions", 12, "receiving.receptions"], ["receiving_yards", 110, "receiving.receivingYards"]] },
  WR: { l: "nfl", say: "1,000-yard receiving seasons since 1999", c: (p) => p.stats.receiving_yards >= 1000, f: (p) => p.pos === "WR" && p.games >= 13 && p.stats.receiving_yards >= 1000, big: 6, small: 2, src: "rec", g: "general.gamesPlayed", s: [["receptions", 8, "receiving.receptions"], ["receiving_yards", 90, "receiving.receivingYards"], ["receiving_tds", 2, "receiving.receivingTouchdowns"]] },
  NBA: { l: "nba", say: "20-point seasons since 2001-02", c: (p) => half(p) && p.stats.ppg >= 20, f: (p) => p.games >= 58 && p.stats.ppg >= 20, big: 6, small: 3, src: "", s: [["ppg", 1.4], ["rpg", 1.4], ["apg", 1.2], ["3pg", .5]] },
  BAT: { l: "mlb", say: "30-homer seasons since 1990", c: (p) => p.stats.hr >= 30, f: (p) => p.grp === "H" && p.games >= 130 && p.stats.hr >= 30, big: 6, small: 2, src: "bat", g: "batting.gamesPlayed", s: [["avg", .014, "batting.avg"], ["hr", 4, "batting.homeRuns"], ["rbi", 10, "batting.RBIs"], ["runs", 11, "batting.runs"], ["sb", 7, "batting.stolenBases"]] },
  PIT: { l: "mlb", say: "15-win seasons since 1990", c: (p) => p.stats.w >= 15, f: (p) => p.pos === "P" && p.stats.w >= 15 && p.stats.k >= 130, big: 5, small: 2, src: "pit", g: "pitching.gamesPlayed", s: [["w", 1.5, "pitching.wins"], ["era", .25, "pitching.ERA", -1], ["k", 20, "pitching.strikeouts"]] },
  FWD: { l: "nhl", say: "80-point seasons since 1979-80", c: (p) => p.stats.pts >= 80, f: (p) => p.grp === "F" && p.games >= 65 && p.stats.pts >= 85, big: 5, small: 2, src: "sk", g: "general.games", s: [["g", 5, "offensive.goals"], ["a", 6, "offensive.assists"], ["pts", 6, "offensive.points"], ["plus", 10, "general.plusMinus"]] },
  GOL: { l: "nhl", say: "30-win seasons since 1979-80", c: (p) => p.stats.w >= 30, f: (p) => p.pos === "G" && p.games >= 55 && p.stats.w >= 30, big: 5, small: 2, src: "go", g: "general.games", s: [["w", 2.5, "general.wins"], ["svpct", .005, "defensive.savePct"], ["gaa", .16, "defensive.avgGoalsAgainst", -1], ["so", 2, "defensive.shutouts"]] },
};
// left out by hand: stars in their own right whose best years our data does not hold (before our first season, or still to come), and names that are no contest or no fun here
const NOT = new Set(`Jerry Rice,Cris Carter,Cooper Kupp,Puka Nacua,Jaxon Smith-Njigba,Donovan McNabb,Joe Burrow,Jalen Hurts,Drew Bledsoe,Caleb Williams,Deshaun Watson,Reggie Bush,Brian Westbrook,Jahmyr Gibbs,Larry Johnson,Kareem Hunt,Tim Brown,Odell Beckham Jr.,Robbie Chosen,Domanick Williams,Joe Mixon,Brandin Cooks,Vincent Jackson,Baker Mayfield,Amari Cooper,Derrick Mason,Rod Smith,Thomas Jones,Antonio Brown,Tyreek Hill
Michael Jordan,Karl Malone,Tony Parker,Chris Webber,Pau Gasol,Derrick Rose,Victor Wembanyama,Shawn Marion,Miles Bridges,Kevin Martin,Michael Redd,Julius Randle,Terry Rozier,Dejounte Murray,Luka Doncic
Cal Ripken,Ryne Sandberg,Andre Dawson,Barry Larkin,David Wright,Fernando Tatis Jr.,Nomar Garciaparra,Ivan Rodriguez,Bernie Williams,Cody Bellinger,Kris Bryant,Robinson Canó,Andrew McCutchen,Corbin Carroll,Julio Rodríguez,Edgar Martinez,Darryl Strawberry,Torii Hunter,Jorge Posada,Junior Caminero,Hideki Matsui,Dave Winfield,Eddie Murray,Trevor Bauer,Jacob deGrom,Tarik Skubal,Dwight Gooden,Julio Urías,Jose Fernandez,Yu Darvish,Paul Skenes,Eugenio Suárez,Vinny Castilla,Jeromy Burnitz,Richie Sexson,Chuck Finley,Salvador Perez,Alek Manoah
Daniel Sedin,Henrik Sedin,Bobby Clarke,Ryan Getzlaf,Cam Neely,Macklin Celebrini,Jack Hughes,Jack Eichel,John Tavares,Anze Kopitar,Henrik Zetterberg,Alexander Mogilny,Vincent Lecavalier,Patrick Marleau,Keith Tkachuk,Marian Hossa,Aleksander Barkov,Corey Perry,Johnny Gaudreau,Tom Barrasso,Mike Richter,Ilya Sorokin,Devan Dubnyk,Frederik Andersen,Jake Oettinger,Kari Lehtonen,Vincent Damphousse,Cam Ward`.split(/[,\n]/));
const DATA = {}, SECOND = {}, INTS = {}, read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const ints = (p) => { const y = p.season; if (!INTS[y]) { const L = fs.readFileSync(path.join(ROOT, "data/raw/stats_player_reg_" + y + ".csv"), "utf8").split(/\r?\n/), h = L[0].split(","), a = h.indexOf("player_id"), b = h.indexOf("passing_interceptions"); INTS[y] = {}; for (const r of L.slice(1)) if (r) { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")); INTS[y][c[a]] = +c[b]; } } return INTS[y][p.id]; };
const second = (j, y) => { const k = `${j.l}${j.src ? "-" + j.src : ""}-${y}`; if (SECOND[k] === undefined) { const f = path.join(DIR, k + ".json"); SECOND[k] = fs.existsSync(f) ? read(f) : null; } return SECOND[k]; };
const why = {};
function same(j, p, v) {   // every number shown, against the second source
  const rows = second(j, p.season); if (!rows) return "no table";
  if (j.l === "nba") { const m = rows.filter((r) => plain(r[0]) === plain(p.name)); if (!m.length) return "no name"; return m.some((r) => r[1] === p.games && [2, 3, 4, 5].every((i, n) => Math.abs(r[i] - v[n]) < .051)) ? "" : "differs"; }
  const m = rows.filter((r) => plain(r.name) === plain(p.name)); if (!m.length) return "no name";
  return m.some((r) => r[j.g] === p.games && j.s.every((s, i) => r[s[2]] !== undefined && Math.abs(r[s[2]] - v[i]) < (s[0] === "svpct" || s[0] === "avg" ? .00051 : s[0] === "era" || s[0] === "gaa" ? .0051 : .01))) ? "" : "differs";
}
const pools = {}; let h = 20261227; const rnd = () => (h = (h * 48271) % 2147483647) / 2147483647;
for (const k in J) {
  const j = J[k], all = DATA[j.l] = DATA[j.l] || read(path.join(ROOT, "public/data", j.l === "nfl" ? "" : j.l, "players.json")).players, n = {}, like = all.filter((p) => p.stats && j.f(p)); for (const p of all) if (p.stats && j.c(p)) n[p.id] = (n[p.id] || 0) + 1;
  const val = (p) => j.s.map((s) => s[0] === "int" ? ints(p) : s[0] === "3pg" ? Math.round((p.stats.tpm || 0) / p.games * 10) / 10 : p.stats[s[0]] || 0), W = why[k] = { used: 0 }, rows = [];
  for (const p of like) if (!(p.teams && p.teams.length > 1) && !NOT.has(p.name)) { const big = n[p.id] >= j.big, small = n[p.id] <= j.small; if (!big && !small) continue; const v = val(p), e = same(j, p, v); if (e) { W[e] = (W[e] || 0) + 1; if (big && process.env.V) console.log(k, e, p.name, p.season, v.join("/")); continue; } W.used++; rows.push({ p, v, big, n: n[p.id] }); }
  const S = rows.filter((r) => r.big), T = rows.filter((r) => !r.big), c = [];
  for (const a of S) for (const b of T) {
    if (Math.abs(a.p.season - b.p.season) > 15) continue; let d = 0, up = 0, dn = 0;
    j.s.forEach((s, i) => { const x = (b.v[i] - a.v[i]) / s[1] * (s[3] || 1); d += Math.abs(x); if (x >= .3) up++; if (x <= -.3) dn++; }); d /= j.s.length;
    if (up && dn && d <= .85) c.push({ a, b, d: d + rnd() * .25 - Math.min(a.n, 14) * .04 });
  }
  c.sort((x, y) => x.d - y.d); const A = {}, B = {}, us = new Set(), got = [];
  for (const cap of k === "NBA" ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4]) for (const x of c) { const ka = x.a.p.id + x.a.p.season, kb = x.b.p.id + x.b.p.season; if (us.has(ka) || us.has(kb) || (A[x.a.p.id] || 0) >= cap || (B[x.b.p.id] || 0) >= (cap > 4 ? 3 : cap > 2 ? 2 : 1)) continue; us.add(ka); us.add(kb); A[x.a.p.id] = (A[x.a.p.id] || 0) + 1; B[x.b.p.id] = (B[x.b.p.id] || 0) + 1; got.push(x); }
  pools[k] = got; W.pairs = got.length;
}
console.log(JSON.stringify(why, null, 0).replace(/},/g, "},\n"));
if (process.env.LIST) for (const k of process.env.LIST.split(",")) console.log("\n" + k + "\n" + pools[k].map((x) => `${x.a.p.name} ${x.a.p.season} ${x.a.v.join("/")} (${x.a.n}) | ${x.b.p.name} ${x.b.p.season} ${x.b.v.join("/")} (${x.b.n})`).join("\n"));
if (WRITE) {
  if (fs.existsSync(OUT)) throw new Error(OUT + " is there already: the days are frozen");
  const DAYS = 75, mix = (a) => a.map((x) => [rnd(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), pair = (k, x) => ({ k, a: [x.a.p.id, x.a.p.season], b: [x.b.p.id, x.b.p.season], v: [[x.a.p.games, ...x.a.v], [x.b.p.games, ...x.b.v]], n: [x.a.n, x.b.n], who: x.a.p.name + " / " + x.b.p.name });
  const take = (k, n) => { const a = pools[k].splice(0, n); if (a.length < n) throw new Error(k + " has only " + a.length); return a.map((x) => pair(k, x)); };
  const T = [mix(take("QB", 38).concat(take("RB", 37))), mix(take("WR", 75)), take("NBA", 75), mix(take("BAT", 45).concat(take("PIT", 30))), mix(take("FWD", 50).concat(take("GOL", 25)))];
  // nobody twice within eight days; the five of a day in their own order
  const last = {}, days = []; for (let d = 0; d < DAYS; d++) days.push(mix(T.map((t) => { const ok = (x, gap) => [x.a[0], x.b[0]].every((i) => last[i] === undefined || d - last[i] > gap); let i = -1; for (const gap of [8, 4, 1]) if ((i = t.findIndex((x) => ok(x, gap))) >= 0) break; if (i < 0) i = 0; const x = t.splice(i, 1)[0]; last[x.a[0]] = last[x.b[0]] = d; return x; })));
  const free = {}; for (const k in pools) (free[J[k].l] = free[J[k].l] || []).push(...pools[k].map((x) => pair(k, x)));
  const row = (x) => "  " + JSON.stringify(x); fs.writeFileSync(OUT, `{"about": "Made once by tools/blind_pairs.cjs. a = the bigger name, b = the other; v = games, then the figures of that job; n = seasons like it. Never reshuffle, only add.",\n"checked": "${new Date().toISOString().slice(0, 10)}", "base": "2026-12-27",\n"days": [\n${days.map((d) => " [\n" + d.map(row).join(",\n") + "\n ]").join(",\n")}\n],\n"free": {\n${Object.keys(free).map((l) => ` "${l}": [\n${mix(free[l]).map(row).join(",\n")}\n ]`).join(",\n")}\n}}\n`);
  console.log("days", days.length, "free", Object.keys(free).map((l) => l + " " + free[l].length).join(", "));
}
module.exports = { J };
