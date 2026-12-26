#!/usr/bin/env node
/* EBK · the boards of Four in Common (/four-in-common): node tools/build_four_boards.cjs [--again]
 * Sixteen players, four groups of four. Reads our data and the second source (data/four/facts, tools/four_facts.cjs) and writes
 * data/four/plan.json (which players, which groups, by id) and public/data/four/<sport>.json (what the page loads).
 * A player is put IN a group only when both sources say so. Where only one says so (or a club had another name then) he "may" fit,
 * and a board is kept only if it still has exactly one solution with every "may" counted as a yes.
 * Run it again after a data update: the plan is kept and every board is proved again. --again deals new boards and changes past
 * days and friend links: only before the first go-live. Day 1 is BASE in build_15_boards.cjs. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), vm = require("vm"), { careers } = require("./build_curve_boards.cjs"), { BASE } = require("./build_15_boards.cjs");
/* who may stand on a board: the best of these stats (seven best seasons, recent ones counting for more), */
const POOL = {
  nfl: { passing_yards: 80, rushing_yards: 95, receiving_yards: 170, def_sacks: 80, def_interceptions: 45, tackles: 30 },
  nba: { pts: 330, reb: 130, ast: 110, blk: 50, stl: 50, tpm: 80 },
  mlb: { hr: 200, hits: 170, sb: 40, w: 90, k: 130, sv: 35 },
  nhl: { pts: 300, g: 150, a: 150, w: 55 },
};
const cache = {};
function pool(sport) {
  if (cache[sport]) return cache[sport]; const { all, last } = careers(sport), S = POOL[sport], got = new Map();
  for (const k in S) all.filter((w) => w.n >= 3).map((w) => {
    let v = [...w.rows.values()].filter((p) => !(sport === "mlb" && k === "hits" && p.pos === "P")).map((p) => (p.stats[k] || 0) * (last - p.season < 14 ? 1 : last - p.season < 26 ? .8 : .5)); return [w, v.sort((a, b) => b - a).slice(0, 7).reduce((n, x) => n + x, 0) * (w.last === last && w.n < 7 ? Math.pow(7 / w.n, .7) : 1)];
  }).sort((a, b) => b[1] - a[1] || (a[0].id < b[0].id ? -1 : 1)).slice(0, S[k]).forEach(([w], i) => { const r = (i + .5) / S[k]; if (!got.has(w.id) || got.get(w.id).r > r) got.set(w.id, Object.assign(w, { r })); });
  return cache[sport] = [...got.values()].sort((a, b) => a.r - b.r || (a.id < b.id ? -1 : 1));
}

/* Sunday to Saturday: another league than Top Ten, Career Curve and the $15 team on nearly every day. Extra boards: not in the daily run. */
const WEEK = ["nhl", "nba", "nfl", "nfl", "mlb", "nba", "nfl"], DAYS = 364, EXTRA = { nfl: 40, nba: 40, mlb: 40, nhl: 40 };
const page = { console }; page.window = page; vm.createContext(page);
for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "club-eras"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js", f + ".js"), "utf8") + (f === "teams" ? ";window.NFL = window.NFL || NFL" : ""), page);
const flat = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ---- clubs. A club that only changed its name keeps one group under the city; the rest count under today's name only. ---- */
const CITY = { nfl: { WAS: "Washington" }, mlb: { CLE: "Cleveland", TBD: "Tampa Bay" }, nhl: { ANA: "Anaheim" } };
const OLD = [[/^New Orleans Hornets|^NO\/Okl/, "Pelicans"], [/SuperSonics/, "Thunder"], [/Bobcats/, "Hornets"], [/Bullets/, "Wizards"], [/Oilers$/, "Titans", "nfl"], [/Redskins|Washington Football/, "Commanders"], [/Expos/, "Nationals"], [/Devil Rays/, "Rays"], [/Indians/, "Guardians"], [/Thrashers/, "Jets"], [/Jets \(1979\)|Phoenix Coyotes$|Arizona Coyotes$/, "Coyotes"], [/Nordiques/, "Avalanche"], [/Whalers/, "Hurricanes"], [/North Stars/, "Stars"], [/Utah Hockey Club/, "Mammoth"], [/Colorado Rockies$/, "Devils", "nhl"]];
const SAME = /Coyotes$/;                                                            // same nickname, another city: not another name
function clubKey(sport, name) {
  const L = page[sport.toUpperCase()], n = flat(name), o = OLD.find((r) => r[0].test(n) && (!r[2] || r[2] === sport)), t = o ? o[1] : n;
  const F = L.franchises.filter((f) => (" " + t).endsWith(" " + f.name)).sort((a, b) => b.name.length - a.name.length)[0]; if (!F) return null; return [F.key, !o || SAME.test(n)];
}
/* ---- names ---- */
const PRES = "Washington Adams Jefferson Madison Monroe Jackson Harrison Tyler Polk Taylor Fillmore Pierce Buchanan Lincoln Johnson Grant Hayes Garfield Arthur Cleveland McKinley Roosevelt Taft Wilson Harding Coolidge Hoover Truman Kennedy Nixon Ford Carter Reagan Bush Clinton Obama Trump Biden".split(" ");
const COLOR = "Brown Green White Black Gray Grey Gold Silver Blue".split(" "), COLOR_MAY = "Greene Whyte Greenway Browne Blackmon Rose Tan Redd".split(" ");
const JOB = "Cook Baker Mason Carpenter Miller Hunter Fisher Archer Bishop Butler Judge Marshall Porter Potter Barber Farmer Singer Brewer Weaver Gardner Driver".split(" "), JOB_MAY = "Smith Taylor Tyler Carter Cooper Fowler Harper Page Parker Shepherd Sheppard Turner Walker Ward Wheeler Wright Chandler Collier Fuller Glover Knight Pope Sawyer Skinner Slater Tanner Cutler Draper Faulkner Foreman King Prince Duke Fletcher Bowman Schmidt Kaplan Bowyer Spencer Stewart Clark Dyer Tucker Waller Kucherov Kovalchuk Kovalev Schneider Zimmerman Bauer Wagner Reeves Bailey Sargent Rider Ryder Thatcher Tillman Chapman Hooper Coleman Gage Cutter Sander Sanders Cheeseman Cousins Butcher Goldsmith Player Trainer Webb Crocker".split(" ");
/* ---- what else four players can share: [key, label, kind, how hard, test -> 1 yes, .5 maybe, 0 no] ---- */
const best = (w, k) => Math.max(0, ...[...w.rows.values()].map((p) => p.stats[k] || 0)), sum = (w, k) => [...w.rows.values()].reduce((n, p) => n + (p.stats[k] || 0), 0);
/* an average counts from 41 games on; a mark missed by a hair (another source may round it over) is a "may" */
const season = (k, n, from) => (w) => { const a = [...w.rows.values()].filter((p) => p.stats[k] >= n), per = /pg$/.test(k); return a.some((p) => !per || p.games >= 41) ? 1 : a.length || best(w, k) >= n * .985 || from && w.first < from ? .5 : 0; }, total = (k, n, from) => (w) => sum(w, k) >= n ? 1 : sum(w, k) >= n * .985 || from && w.first < from ? .5 : 0;
/* ESPN's award lists are complete from 1999 on (checked season by season); before that a missing one is a "may" */
const won = (...names) => (w) => w.f.awards.some((a) => names.includes(a[0])) ? 1 : w.first < 1999 && /[a-z]/.test(names[0]) && !/Trophy|Cup/.test(names[0]) ? .5 : 0;
const HOME = { DOM: "Dominican Republic", VEN: "Venezuela", CAN: "Canada", SWE: "Sweden", RUS: "Russia", FIN: "Finland", CZE: "Czechia" }, land = (w) => HOME[w.f.born[2]] || w.f.born[2], born = (c) => (w) => land(w) === c ? 1 : land(w) ? 0 : .5;
const first = (w) => w.f.draft && w.f.draft[1] === 1 && w.f.draft[2] === 1 ? 1 : 0;
const pos = (re) => (w) => re.test(w.pos) ? 1 : [...w.rows.values()].some((p) => re.test(p.pos)) ? .5 : 0;
const CATS = {
  nfl: [["1st", "Went first in the draft", "draft", 1.6, (w) => { const c = w.csv, a = c && +c.draft_pick === 1, b = first(w); return a && b ? 1 : a || b ? .5 : 0; }],
    ["und", "Went undrafted", "draft", 1.9, (w) => { const a = w.csv && !w.csv.draft_year, b = !w.f.draft; return a && b ? 1 : a || b ? .5 : 0; }],
    ["mvp", "Won league MVP", "award", 1, won("NFL MVP")], ["sbm", "Won Super Bowl MVP", "award", 1.2, won("Super Bowl MVP")], ["opy", "Offensive Player of the Year", "award", 1.5, won("NFL Offensive Player of the Year")], ["dpy", "Defensive Player of the Year", "award", 1.1, won("NFL Defensive Player of the Year")], ["oro", "Offensive Rookie of the Year", "award", 1.6, won("NFL Offensive Rookie of the Year")], ["cmb", "Comeback Player of the Year", "award", 1.8, won("NFL Comeback Player of the Year")], ["wpm", "Won the Walter Payton Man of the Year award", "award", 2.1, won("Walter Payton NFL Man of the Year")], ["hei", "Won the Heisman Trophy", "award", 1.3, won("Heisman Memorial Trophy")],
    ["p40", "Threw 40 touchdowns in a season", "stat", 1.1, season("passing_tds", 40)], ["p5k", "Threw for 5,000 yards in a season", "stat", 1.2, season("passing_yards", 5000)], ["r15", "Ran for 1,600 yards in a season", "stat", 1.3, season("rushing_yards", 1600)], ["r18", "Ran for 18 touchdowns in a season", "stat", 1.4, season("rushing_tds", 18)], ["c15", "Had 1,600 receiving yards in a season", "stat", 1.4, season("receiving_yards", 1600)], ["c12", "Caught 120 passes in a season", "stat", 1.4, season("receptions", 120)], ["t15", "Caught 15 touchdowns in a season", "stat", 1.4, season("receiving_tds", 15)], ["s18", "Had 18 sacks in a season", "stat", 1.4, season("def_sacks", 18, 1999)], ["i08", "Had 9 interceptions in a season", "stat", 1.6, season("def_interceptions", 9, 1999)], ["s100", "Had 100 sacks in a career", "stat", 1.3, total("def_sacks", 100, 1999)], ["y10", "Had 12,000 receiving yards in a career", "stat", 1.4, total("receiving_yards", 12000)],
    ["te", "Tight ends", "pos", .3, pos(/^TE$/)], ["qb", "Quarterbacks", "pos", 0, pos(/^QB$/)]],
  nba: [["1st", "Went first in the draft", "draft", 1.4, first], ["mvp", "Won league MVP", "award", .8, won("MVP")], ["fmv", "Won Finals MVP", "award", 1.2, won("Finals MVP")], ["dpy", "Defensive Player of the Year", "award", 1.2, won("Defensive Player of the Year")], ["six", "Sixth Man of the Year", "award", 1.6, won("Sixth Man of the Year")], ["roy", "Rookie of the Year", "award", 1.3, won("Rookie of the Year")], ["mip", "Most Improved Player", "award", 1.7, won("Most Improved Player")], ["asm", "Won All-Star Game MVP", "award", 1.7, won("All-Star MVP")],
    ["p30", "Averaged 30 points in a season", "stat", 1.1, season("ppg", 30)], ["a10", "Averaged 10 assists in a season", "stat", 1.2, season("apg", 10)], ["r13", "Averaged 13 rebounds in a season", "stat", 1.3, season("rpg", 13)], ["t25", "Made 280 threes in a season", "stat", 1.3, season("tpm", 280)], ["b20", "Blocked 200 shots in a season", "stat", 1.4, season("blk", 200)], ["s17", "Had 180 steals in a season", "stat", 1.6, season("stl", 180)], ["k20", "Scored 20,000 points in a career", "stat", 1.4, total("pts", 20000)],
    ["out", "Born outside the United States", "land", 1.2, (w) => !w.f.born[2] || /Virgin|Puerto|Guam/.test(w.f.born[2]) ? .5 : w.f.born[2] === "USA" ? 0 : 1], ["can", "Born in Canada", "land", 1.4, born("Canada")], ["aus", "Born in Australia", "land", 1.9, born("Australia")]],
  mlb: [["mvp", "Won league MVP", "award", 1, won("ALMVP", "NLMVP")], ["cy", "Won a Cy Young", "award", .9, won("ALCY", "NLCY")], ["roy", "Rookie of the Year", "award", 1.4, won("ALROY", "NLROY")], ["wsm", "Won World Series MVP", "award", 1.8, won("WSMVP")], ["hof", "In the Hall of Fame", "award", 1.1, won("MLBHOF")],
    ["h50", "Hit 50 home runs in a season", "stat", 1, season("hr", 50)], ["s60", "Stole 50 bases in a season", "stat", 1.3, season("sb", 50)], ["w21", "Won 21 games in a season", "stat", 1.3, season("w", 21)], ["k30", "Struck out 270 in a season", "stat", 1.3, season("k", 270)], ["v45", "Saved 45 games in a season", "stat", 1.1, season("sv", 45)], ["h22", "Had 215 hits in a season", "stat", 1.5, season("hits", 215)], ["c50", "Hit 450 career home runs", "stat", 1.2, total("hr", 450)], ["c3k", "Had 2,900 career hits", "stat", 1.4, total("hits", 2900)],
    ["ca", "Catchers", "pos", .4, pos(/^C$/)], ["ss", "Shortstops", "pos", .5, pos(/^SS$/)],
    ["dr", "Born in the Dominican Republic", "land", 1.2, born("Dominican Republic")], ["ven", "Born in Venezuela", "land", 1.4, born("Venezuela")], ["cub", "Born in Cuba", "land", 1.4, born("Cuba")], ["pr", "Born in Puerto Rico", "land", 1.4, born("Puerto Rico")], ["jap", "Born in Japan", "land", .3, born("Japan")]],
  nhl: [["1st", "Went first in the draft", "draft", 1.2, first], ["cup", "Won the Stanley Cup", "award", 1.4, won("Stanley Cup")], ["har", "Won the Hart Trophy (MVP)", "award", 1, won("Hart Memorial Trophy")], ["cal", "Won the Calder Trophy (best rookie)", "award", 1.3, won("Calder Memorial Trophy")], ["con", "Won the Conn Smythe (playoff MVP)", "award", 1.4, won("Conn Smythe Trophy")], ["nor", "Won the Norris Trophy (best defenseman)", "award", .9, won("James Norris Memorial Trophy")], ["sel", "Won the Selke Trophy (best defensive forward)", "award", 1.4, won("Frank J. Selke Trophy")], ["roc", "Won the Rocket Richard Trophy (most goals)", "award", 1.4, won("Maurice “Rocket” Richard Trophy")],
    ["g50", "Scored 55 goals in a season", "stat", 1.2, season("g", 55)], ["p11", "Had 115 points in a season", "stat", 1.2, season("pts", 115)], ["w42", "Won 42 games in a season", "stat", .9, season("w", 42)], ["g60", "Scored 550 career goals", "stat", 1.4, total("g", 550)],
    ["go", "Goalies", "pos", 0, pos(/^G$/)], ["de", "Defensemen", "pos", .4, pos(/^D$/)],
    ["swe", "Born in Sweden", "land", .9, born("Sweden")], ["rus", "Born in Russia", "land", .7, born("Russia")], ["fin", "Born in Finland", "land", .9, born("Finland")], ["cze", "Born in Czechia", "land", 1.1, (w) => land(w) === "Slovakia" || w.f.born[2] === "SVK" ? 0 : born("Czechia")(w)], ["usa", "Born in the United States", "land", 1, born("USA")]],
};
const NAMES = [["pre", "Last name of a US president", "name", 2.6, (w, l) => PRES.includes(l) ? 1 : 0], ["col", "Last name is a color", "name", 2.2, (w, l) => COLOR.includes(l) ? 1 : COLOR_MAY.includes(l) ? .5 : 0], ["job", "Last name is a job", "name", 2.7, (w, l) => JOB.includes(l) ? 1 : JOB_MAY.includes(l) ? .5 : 0], ["two", "First and last name start with the same letter", "name", 3, (w, l) => flat(w.name)[0] === flat(l)[0] ? 1 : 0], ["ini", "First name is just initials", "name", 1.2, (w) => /^([A-Z]\.? ?){2} ?[A-Z][a-z]/.test(w.name) ? 1 : /^[A-Z]{2}/.test(w.name) ? .5 : 0]];
const SOLO = ["one", "Played for one club only", "solo", 2], sur = (n) => n.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").split(" ").slice(1).join(" ");
let csv; function players() { if (csv) return csv; csv = {}; const L = fs.readFileSync(path.join(ROOT, "data/raw/players.csv"), "utf8").split("\n"), cut = (l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/), h = cut(L[0]); for (const l of L.slice(1)) { const c = cut(l); csv[c[0]] = { college: (c[h.indexOf("college_name")] || "").replace(/"/g, "").split(/; ?/), draft_year: c[h.indexOf("draft_year")], draft_pick: c[h.indexOf("draft_pick")] }; } return csv; }

/* every player with what he fits: fit = { group key: 1 or .5 }, own = groups he may stand for */
function load(sport) {
  const facts = JSON.parse(fs.readFileSync(path.join(ROOT, "data/four/facts", sport + ".json"), "utf8")), L = page[sport.toUpperCase()], cats = {}, P = pool(sport).filter((w) => facts[w.id]), city = CITY[sport] || {}, odd = {}; let differ = 0;
  for (const f of L.franchises) cats["c:" + f.key] = { label: city[f.key] ? "Played for " + city[f.key] : "Played for the " + f.name, kind: "club", hard: 1 };
  for (const [k, label, kind, hard] of CATS[sport].concat(NAMES, [SOLO])) cats[k] = { label, kind, hard };
  const seen = {}; P.forEach((w) => { seen[w.name] = (seen[w.name] || 0) + 1; });
  const full = Math.max(...P.flatMap((w) => [...w.rows.values()].map((p) => p.games || 0)));
  for (const w of P) {
    w.f = facts[w.id]; w.fit = {}; w.own = []; if (sport === "nfl") w.csv = players()[w.id]; const l = sur(w.name), a = {}, b = {}, time = {};
    for (const [y, p] of w.rows) for (const t of p.teams ? [...new Set(p.teams.concat(p.team))] : [p.team]) { const k = L.keyOf(t), now = city[k] || page.EBKEras.name(sport, L, k, y) === L.name(k); a[k] = a[k] || now; time[k] = (time[k] || 0) + (p.teams && p.teams.length > 1 ? .5 : (p.games || 0) >= full * .4 || sport === "nfl" ? 1 : .5); }
    for (const [n] of w.f.clubs) { const c = clubKey(sport, n); if (!c) { odd[n] = 1; continue; } b[c[0]] = b[c[0]] || !!city[c[0]] || c[1]; }
    let same = true; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (!cats["c:" + k]) continue; w.fit["c:" + k] = a[k] && b[k] ? 1 : .5; if (!(k in a) || !(k in b)) same = false; if (a[k] && b[k] && time[k] >= 1) w.own.push("c:" + k); } if (!same) differ++;
    w.main = Object.keys(time).sort((x, y) => time[y] - time[x])[0]; w.share = (k) => time[k] / Object.values(time).reduce((n, x) => n + x, 0);
    const na = Object.keys(a).length, nb = Object.keys(b).length; if (na === 1 || nb === 1) { w.fit.one = na === 1 && nb === 1 && w.n >= 9 ? 1 : .5; if (w.fit.one === 1) w.own.push("one"); }
    for (const [k, , , , test] of CATS[sport].concat(NAMES)) { const v = test(w, l); if (v) w.fit[k] = v; if (v === 1) w.own.push(k); }
    const c1 = w.csv ? w.csv.college : null, c2 = w.f.college || "", norm = (x) => ({ "Miami (FL)": "Miami", "Southern California": "USC", "Mississippi": "Ole Miss", "Connecticut": "UConn", "North Carolina State": "NC State", "Louisiana State": "LSU", "Pitt": "Pittsburgh" }[x] || x);
    const one = [...new Set((c1 || []).concat(c2).filter(Boolean).map(norm))]; one.forEach((c) => { const k = "u:" + c, v = !c1 || c1.map(norm).includes(c) && norm(c2) === c ? 1 : .5; w.fit[k] = v; if (v === 1) w.own.push(k); cats[k] = cats[k] || { label: "Went to " + c, kind: "college", hard: 1.9 }; });
  }
  for (const k in cats) { cats[k].key = k; cats[k].who = P.filter((w) => seen[w.name] < 2 && w.own.includes(k)); }
  return { sport, P, cats, differ, odd: Object.keys(odd), by: new Map(P.map((w) => [w.id, w])) };
}
/* how many ways the sixteen fall into the four groups (stops at two) */
function ways(men, keys) {
  const F = keys.map((k) => men.map((w, i) => w.fit[k] ? i : -1).filter((i) => i >= 0)), order = [0, 1, 2, 3].sort((a, b) => F[a].length - F[b].length); let n = 0;
  (function go(d, used) { if (n > 1) return; if (d === 4) { n++; return; } const L = F[order[d]].filter((i) => !(used >> i & 1)); (function pick(from, got, u) { if (n > 1) return; if (got === 4) { go(d + 1, u); return; } for (let i = from; i <= L.length - 4 + got; i++) pick(i + 1, got + 1, u | 1 << L[i]); })(0, 0, used); })(0, 0);
  return n;
}
const CLOSED = /^(club|college|draft|award|land|solo)$/, shut = (D, k) => CLOSED.test(D.cats[k].kind) && !/^(cup|usa|hof|out)$/.test(k);
function faults(D, keys, groups) {
  const men = groups.flat(), out = []; if (new Set(men.map((w) => w.id)).size !== 16) out.push("a player twice");
  groups.forEach((g, i) => g.forEach((w) => { if (w.fit[keys[i]] !== 1) out.push(w.name + " is not sure in " + keys[i]); })); if (out.length) return out;
  const n = ways(men, keys); if (n !== 1) out.push(n + " solutions");
  for (const k in D.cats) if (!keys.includes(k) && shut(D, k) && men.filter((w) => w.fit[k]).length > 3) out.push("a fifth group: " + k);
  return out;
}
function dice(seed) { return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }
function deal(D, count) {
  const rnd = dice(D.sport.length * 7919 + D.sport.charCodeAt(1) * 31), usedCat = {}, usedMan = {}, out = [], all = Object.values(D.cats).filter((c) => c.who.length >= (c.kind === "club" ? 8 : 5)), clubs = all.filter((c) => c.kind === "club"), rest = all.filter((c) => c.kind !== "club"), kinds = [...new Set(rest.map((c) => c.kind))], gap = (c) => c.kind === "club" ? 5 : c.kind === "college" ? 9 : 6, pick = (a) => a[Math.floor(rnd() * a.length)], sets = new Set();
  let tries = 0;
  while (out.length < count) {
    if (++tries > count * 9000) throw new Error(D.sport + ": stuck at board " + out.length); const n = out.length, relax = tries > count * 5000 ? 2 : 0, free = (c) => !(n - usedCat[c.key] < gap(c) - relax);
    const nc = rnd() < .6 ? 2 : 1, cs = [], kd = kinds.slice().sort(() => rnd() - .5).slice(0, 4 - nc); for (let i = 0; i < nc; i++) cs.push(pick(clubs)); kd.forEach((k) => cs.push(pick(rest.filter((c) => c.kind === k)))); if (new Set(cs).size < 4 || !cs.every(free)) continue;
    // the groups with the fewest names choose first; whoever also fits another group is wanted, up to a point
    const men = new Set(), groups = new Map(), seen = {}, near = (w) => Object.keys(w.fit).filter((k) => !cs.some((c) => c.key === k) && shut(D, k)); let cross = 0, ok = true;
    for (const c of cs.slice().sort((a, b) => a.who.length - b.who.length)) {
      const can = c.who.filter((w) => !men.has(w) && !(n - usedMan[w.id] < 7 - relax) && w.r < (c.kind === "club" ? .85 : 1)).map((w) => { const x = cs.filter((o) => o !== c && w.fit[o.key]).length; return [w, rnd() * (1.25 - w.r) * (x ? cross < 5 ? 2.6 : .4 : 1) * (c.kind === "club" ? .55 + w.share(c.key.slice(2)) : 1), x]; }).sort((a, b) => b[1] - a[1]); if (can.length < 4) { ok = false; break; }
      const g = []; for (const [w, , x] of can) { if (g.length === 4) break; if (x && cross > 6) continue; if (g.some((o) => sur(o.name) === sur(w.name)) && c.kind !== "name") continue; const N = near(w); if (N.some((k) => seen[k] === 3)) continue; N.forEach((k) => { seen[k] = (seen[k] || 0) + 1; }); g.push(w); men.add(w); if (x) cross++; } if (g.length < 4) { ok = false; break; } groups.set(c, g);
    }
    if (!ok || cross < 3) continue; const key = cs.map((c) => groups.get(c).map((w) => w.id).sort().join()).join(); if (sets.has(key)) continue;
    const keys = cs.map((c) => c.key), G = cs.map((c) => groups.get(c)); if (new Set([...men].map((w) => w.name)).size < 16 || faults(D, keys, G).length) continue;
    const hard = cs.map((c, i) => c.hard + G[i].reduce((s, w) => s + w.r, 0) / 4 + (c.kind === "club" ? G[i].reduce((s, w) => s + 1 - w.share(c.key.slice(2)), 0) / 4 * 1.4 : 0) + [...men].filter((w) => !G[i].includes(w) && w.fit[c.key]).length * .15), at = [0, 1, 2, 3].sort((a, b) => hard[a] - hard[b]);
    sets.add(key); at.forEach((i) => { usedCat[keys[i]] = n; }); men.forEach((w) => { usedMan[w.id] = n; }); out.push(at.map((i) => [keys[i], ...G[i].map((w) => w.id)]));
  }
  console.log(`  ${tries} tries for ${count} boards`); return out;
}
const SPORTS = Object.keys(POOL), dayList = () => Array.from({ length: DAYS }, (_, d) => WEEK[new Date(Date.parse(BASE) + d * 864e5).getUTCDay()]);
module.exports = { pool, load, faults, ways, SPORTS, dayList, WEEK };
if (require.main === module) {
  const f = path.join(ROOT, "data/four/plan.json"), again = process.argv.includes("--again"), why = process.argv.includes("--why"); let plan = !again && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : null; const fresh = !plan; let bad = 0;
  if (fresh) plan = { base: BASE, days: dayList(), boards: {} };
  for (const s of SPORTS) {
    const D = load(s), n = plan.days.filter((x) => x === s).length; console.log(`${s}: ${D.P.length} players, ${D.differ} with a club only one source has${D.odd.length ? ", clubs not matched: " + D.odd : ""}`);
    if (why) console.log("  " + Object.values(D.cats).filter((c) => c.kind !== "club" && c.who.length >= 5).map((c) => `${c.label} (${c.who.length}): ${c.who.slice(0, 40).map((w) => w.name).join(", ")}`).join("\n  "));
    if (fresh) plan.boards[s] = deal(D, n + EXTRA[s]);
    const cats = [], names = [], cat = (k) => { let i = cats.indexOf(k); return i < 0 ? cats.push(k) - 1 : i; }, man = (w) => { let i = names.indexOf(w); return i < 0 ? names.push(w) - 1 : i; };
    const boards = plan.boards[s].map((b, j) => {
      const keys = b.map((g) => g[0]), G = b.map((g) => g.slice(1).map((id) => D.by.get(id))), wrong = G.flat().includes(undefined) || keys.some((k) => !D.cats[k]) ? ["a player or group is gone"] : faults(D, keys, G); if (wrong.length) { bad++; console.log(`  board ${j + 1}: ${wrong.join("; ")}`); return null; }
      const also = []; G.forEach((g, i) => g.forEach((w) => keys.forEach((k, o) => { if (o !== i && w.fit[k] === 1) also.push([man(w), cat(k)]); }))); return [b.map((g, i) => [cat(g[0]), ...G[i].map(man)]), also];
    });
    const faces = s === "mlb" ? JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/mlb/faces.json"), "utf8")) : {}, shot = (w) => { const e = faces[(/people\/(\d+)\//.exec(w.photo) || [])[1]]; return e ? `https://a.espncdn.com/i/headshots/mlb/players/full/${e}.png` : w.photo || ""; }, shots = names.map(shot), heads = {}; shots.filter(Boolean).forEach((p) => { const h = p.slice(0, 22); heads[h] = (heads[h] || 0) + 1; }); const top = Object.keys(heads).sort((a, b) => heads[b] - heads[a])[0]; let photo = shots.find((p) => p.startsWith(top)); shots.filter((p) => p.startsWith(top)).forEach((p) => { while (!p.startsWith(photo)) photo = photo.slice(0, -1); });
    const o = path.join(ROOT, "public/data/four", s + ".json"); fs.mkdirSync(path.dirname(o), { recursive: true }); const body = JSON.stringify({ photo, days: n, cats: cats.map((k) => D.cats[k].label), names: names.map((w, i) => [w.name === "Ken Griffey" ? "Ken Griffey Jr." : w.name, shots[i].startsWith(photo) ? shots[i].slice(photo.length) : shots[i]]), boards });
    if (!bad) fs.writeFileSync(o, body); console.log(`  ${n} days and ${boards.length - n} extra, ${names.length} players, ${cats.length} groups, ${Math.round(body.length / 1024)} KB, zipped ${Math.round(require("zlib").gzipSync(body).length / 1024)}`);
  }
  if (bad) { console.error(bad + " boards no longer hold: deal those again by hand in data/four/plan.json"); process.exit(1); } if (fresh) fs.writeFileSync(f, JSON.stringify(plan));
}
