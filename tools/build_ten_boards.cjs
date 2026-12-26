#!/usr/bin/env node
/* EBK · the lists of Top Ten (/top-ten): node tools/build_ten_boards.cjs [--again]
 * data/top-ten/plan.json is the plan: which list is on which day, and the extra ones of each sport. public/data/top-ten/<sport>.json
 * is what the page loads: the names you can type and, for every list of the plan, the first 25 places.
 * Run it again after a data update: the plan is kept, only names and numbers move. --again deals a new plan, so past days
 * change: only before the first go-live. Day 1 is BASE in build_15_boards.cjs.
 *
 * A list is only used when a second source says the same: the names, the order and the numbers of the whole list and of the first
 * man outside it (data/top-ten/check/<sport>.json, the best 100 of every season: ESPN for NFL and NHL, stats.nba.com, statsapi.mlb.com; made by tools/ten_check.py).
 * A list has ten names; when tenth place is shared it is cut at the nearest clean place between 8 and 12. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), PUB = path.join(ROOT, "public"), { BASE } = require("./build_15_boards.cjs");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), WEEKS = 52, EXTRA = 60;
const WEEK = { 1: "nfl", 2: "nba", 3: "mlb", 4: "nfl", 5: "nhl", 6: "nba", 0: "nfl" };   // Sunday is 0
// stat: words, how well people know its leaders (more is better known)
const SPORTS = {
  nfl: { file: "players.json", teams: "nfl", split: 0, spans: [[2000, 2009], [2010, 2019], [2020, 0]], stats: { passing_yards: ["passing yards", 6], passing_tds: ["passing touchdowns", 6], rushing_yards: ["rushing yards", 4], rushing_tds: ["rushing touchdowns", 2], receiving_yards: ["receiving yards", 5], receptions: ["receptions", 3], receiving_tds: ["receiving touchdowns", 3], def_sacks: ["sacks", 2] } },
  nba: { file: "nba/players.json", teams: "nba", split: 1, spans: [[2011, 2020], [2021, 0]], stats: { pts: ["points", 7], reb: ["rebounds", 5], ast: ["assists", 5], stl: ["steals", 2], blk: ["blocks", 3], tpm: ["three-pointers made", 5] } },
  mlb: { file: "mlb/players.json", teams: "mlb", split: 0, spans: [[1990, 1999], [2000, 2009], [2010, 2019], [2020, 0]], stats: { hr: ["home runs", 8], rbi: ["runs batted in", 5], hits: ["hits", 5], runs: ["runs scored", 2], sb: ["stolen bases", 3], w: ["wins by a pitcher", 4], k: ["strikeouts by a pitcher", 5], sv: ["saves", 3] } },
  nhl: { file: "nhl/players.json", teams: "nhl", split: 1, spans: [[1981, 1990], [1991, 2000], [2001, 2010], [2011, 2020], [2021, 0]], stats: { pts: ["points", 6], g: ["goals", 6], a: ["assists", 4] } },
};
const fold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/ø/g, "o").replace(/[^a-z0-9]+/g, " ").replace(/ (jr|sr|ii|iii|iv|v)$/, "").trim();
const round = (x) => Math.round(x * 10) / 10;
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const yr = (S, y) => S.split ? y - 1 + "-" + String(y).slice(2) : String(y);

function lists(sport) {
  const S = SPORTS[sport], data = read("public/data/" + S.file).players, two = read("data/top-ten/check/" + sport + ".json"), last = Math.max(...data.map((p) => p.season));
  const w = {}; for (const f of [{ nfl: "teams.js" }[sport] || sport + "-teams.js", "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(w);
  const L = w[sport.toUpperCase()], seen = new Map(), club = (t, y) => w.EBKEras.name(sport, L, t, y), man = new Map(), out = {}, no = { tie: 0, other: 0, gap: 0 }, why = [];
  for (const p of data) { (seen.get(p.id) || seen.set(p.id, []).get(p.id)).push(p); const m = man.get(p.id) || man.set(p.id, { id: p.id, name: p.name, first: p.season, last: p.season, best: 0 }).get(p.id); if (p.season >= m.last) m.name = p.name; m.first = Math.min(m.first, p.season); m.last = Math.max(m.last, p.season); }
  for (const [stat, [words, known]] of Object.entries(S.stats)) {
    const by = {}; for (const p of data) { const v = p.stats && p.stats[stat]; if (v > 0) (by[p.season] = by[p.season] || []).push(p); }
    const span = (a, z) => {
      const M = new Map(); for (let y = a; y <= z; y++) for (const p of by[y] || []) { const m = M.get(p.id) || M.set(p.id, { id: p.id, v: 0, at: {}, ys: [] }).get(p.id); m.v += p.stats[stat]; m.ys.push([y, p.stats[stat]]); for (const t of p.teams && p.teams.length ? p.teams : [p.team]) m.at[t] = (m.at[t] || 0) + p.stats[stat]; m.y = y; }
      return [...M.values()].map((m) => Object.assign(m, { v: round(m.v) })).sort((x, y) => y.v - x.v || man.get(x.id).name.localeCompare(man.get(y.id).name));
    };
    // the best 80 of every season can be typed
    for (const y in by) span(+y, +y).slice(0, 80).forEach((m, i) => { const q = man.get(m.id); q.best += Math.max(0, 40 - i) * known / 5 + .1; });
    const cut = (R) => [10, 9, 11, 8, 12].find((n) => R[n] && R[n - 1].v > R[n].v);
    const table = {}, floor = {}; for (const y in two) { const t = two[y][stat]; if (!t || !t.length) continue; table[y] = new Map(); for (const [n, v] of t) { const k = fold(n); table[y].set(k, (table[y].get(k) || []).concat(v)); } floor[y] = t[t.length - 1][1]; }
    const add = (key, a, z, one) => {
      const R = span(a, z); if (R.length < 25) { no.gap++; return; } const n = cut(R); if (!n) { no.tie++; return; }
      // the same in the second source? Every season figure of the list and of the next man, and nobody there who is missing here
      let bad = ""; for (let y = a; y <= z && !bad; y++) if (by[y] && !table[y]) bad = "no table " + y;
      const near = bad ? [] : R.slice(0, n + 1); for (const m of near) for (const [y, v] of m.ys) { const t = table[y].get(fold(man.get(m.id).name)); if (t ? !t.some((x) => Math.abs(x - v) < .05) : v > floor[y] || one) { bad = bad || man.get(m.id).name + " " + y + " " + v + " / " + (t || "none"); } }
      if (!bad && one) { const t = two[a][stat], theirs = t.slice(0, n).map((x) => fold(x[0])).sort().join(), ours = R.slice(0, n).map((m) => fold(man.get(m.id).name)).sort().join(); if (theirs !== ours || !(t[n][1] < t[n - 1][1])) bad = "other names: " + t.slice(0, n + 1).map((x) => x.join(" ")).filter((x) => !ours.includes(fold(x.replace(/ [\d.]+$/, "")))).join(); }
      if (!bad && !one) { const sum = new Map(); for (let y = a; y <= z; y++) for (const [k, v] of table[y] || []) if (v.length === 1) sum.set(k, (sum.get(k) || 0) + v[0]); const ours = new Set(R.slice(0, n).map((m) => fold(man.get(m.id).name))); for (const [k, v] of sum) if (!ours.has(k) && v >= R[n - 1].v) bad = "missing here: " + k + " " + v; }
      if (bad) { no.other++; why.push(key + ": " + bad); return; }
      // everybody level with place 25 or better
      out[key] = { key, stat, a, z, one, n, fame: known * 4 + (one ? (a - last) * (sport === "nhl" ? .7 : 1.1) : 8 + (a - last) * .5), rows: R.slice(0, 25).map((m) => { const t = Object.entries(m.at).sort((x, y) => y[1] - x[1])[0][0], y = one ? a : Math.max(...seen.get(m.id).filter((p) => p.season >= a && p.season <= z && (p.teams || [p.team]).concat(p.team).includes(t)).map((p) => p.season)); return [m.id, m.v, one ? Object.keys(m.at).map((k) => club(k, a)).join(", ") : club(t, y)]; }) };
    };
    for (const y of Object.keys(by).map(Number)) add(stat + "-" + y, y, y, true);
    for (const [a, z] of S.spans) add(stat + "-" + a + "-" + (z || last), a, z || last, false);
  }
  return { S, last, man, out, no, why };
}

function deal(all) {
  const need = {}, plan = { base: BASE, days: [], extra: {} }, left = {}, was = {}, rnd = rng(20261226); for (const d in WEEK) need[WEEK[d]] = (need[WEEK[d]] || 0) + WEEKS;
  for (const s in all) {
    const pool = Object.values(all[s].out).sort((a, b) => b.fame - a.fame || (a.key < b.key ? -1 : 1)); if (pool.length < need[s] + 20) throw new Error(s + ": only " + pool.length + " lists for " + need[s] + " days");
    const day = pool.slice(0, need[s]), front = day.splice(0, 12); for (const p of [front, day]) for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    left[s] = front.concat(day); was[s] = []; plan.extra[s] = pool.slice(need[s], need[s] + EXTRA).map((b) => b.key);
  }
  for (let i = 0; i < WEEKS * 7; i++) {
    const s = WEEK[new Date(Date.parse(BASE) + i * 864e5).getUTCDay()], W = was[s], ok = (b, k) => W.slice(-k).every((o) => o.stat !== b.stat) && (!W.length || Math.abs(W[W.length - 1].a - b.a) > 2);
    let at = -1; for (let k = 3; k >= 0 && at < 0; k--) at = left[s].findIndex((b) => k ? ok(b, k) : true); const b = left[s].splice(at, 1)[0]; W.push(b); plan.days.push(s + ":" + b.key);
  }
  return plan;
}

function main() {
  const all = {}; for (const s in SPORTS) { const r = all[s] = lists(s); console.log(`${s}: ${Object.keys(r.out).length} lists the second source agrees with; left out ${r.no.other} that differ, ${r.no.tie} with a long tie, ${r.no.gap} too short`); if (process.argv.includes("--why")) console.log("  " + r.why.join("\n  ")); }
  const f = path.join(ROOT, "data/top-ten/plan.json"), old = fs.existsSync(f) && !process.argv.includes("--again") ? JSON.parse(fs.readFileSync(f, "utf8")) : null, plan = old || deal(all);
  if (plan.base !== BASE) throw new Error("the plan starts on " + plan.base + ", BASE is " + BASE + ": run with --again (only before go-live)");
  // a planned list that no longer passes keeps its place and stops the build: somebody has to look
  const gone = plan.days.concat(...Object.entries(plan.extra).map(([s, x]) => x.map((k) => s + ":" + k))).filter((d) => { const [s, k] = d.split(":"); return !all[s].out[k]; }); if (gone.length) throw new Error("in the plan but no longer good (see --why): " + gone.join(", "));
  fs.mkdirSync(path.join(PUB, "data/top-ten"), { recursive: true }); fs.writeFileSync(f, JSON.stringify(plan).replace(/","/g, '",\n"') + "\n");
  for (const s in SPORTS) {
    const { S, man, out, last } = all[s], keys = plan.days.filter((d) => d.startsWith(s + ":")).map((d) => d.slice(s.length + 1)).concat(plan.extra[s]), used = new Set(keys.flatMap((k) => out[k].rows.map((r) => r[0])));
    const names = [...man.values()].filter((m) => m.best > 0 || used.has(m.id)).sort((a, b) => b.best - a.best || (a.id < b.id ? -1 : 1)), at = new Map(names.map((m, i) => [m.id, i])), clubs = [], C = (c) => { let i = clubs.indexOf(c); if (i < 0) i = clubs.push(c) - 1; return i; };
    const L = keys.map((k) => { const b = out[k]; return [S.stats[b.stat][0], b.one ? yr(S, b.a) : b.z === last ? "since " + yr(S, b.a) : yr(S, b.a) + " to " + yr(S, b.z), b.n, b.rows.map((r) => [at.get(r[0]), r[1], C(r[2])]), b.one ? 0 : 1]; });
    const J = { split: S.split, days: keys.length - plan.extra[s].length, names: names.map((m) => [m.name, m.first, m.last]), clubs, lists: L }, file = path.join(PUB, "data/top-ten", s + ".json"); fs.writeFileSync(file, JSON.stringify(J));
    console.log(`${s}: ${J.days} days, ${plan.extra[s].length} extra, ${names.length} names, ${Math.round(fs.statSync(file).size / 1024)} KB`);
  }
}
module.exports = { SPORTS, WEEK };
if (require.main === module) main();
