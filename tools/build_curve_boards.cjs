#!/usr/bin/env node
/* EBK · the careers of the Career Curve game: node tools/build_curve_boards.cjs [nba|nfl|mlb|nhl|soccer] [--again]
 * Writes two files a sport. data/curve/<sport>.json is the plan: which player (by id) is on which day, and the extra ones.
 * public/data/curve/<sport>.json is what the page loads: everybody you can guess, with the numbers behind their line, and
 * photo and clubs for the ones that come up. Run it again after a data update: the plan is kept, only the numbers move.
 * --again deals a new plan and so changes past days: only before the first go-live. Day 1 is BASE in build_15_boards.cjs.
 *
 * Whole careers: the main files plus the seasons before their window (data/raw/career). Fame = the best seven seasons,
 * recent ones counting for more, ranked inside each kind of line. Mondays get the best known names, Sundays the least. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, ".."), { BASE } = require("./build_15_boards.cjs");
const DAYS = 400, r1 = (x) => Math.round(x * 10) / 10, read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const get = (k) => (p) => p.stats[k] || 0;
/* lines: key, the words on the page, the number, who may be the player of a day (how many, best season, which positions),
   and the season a player needs to have to be in the guess list */
const SPORTS = {
  nba: { file: "nba/players.json", lines: [{ k: "ppg", unit: "points a game", v: (p) => p.games ? r1((p.stats.pts || 0) / p.games) : 0, n: 290, min: 14, list: 5, who: () => true }] },
  nfl: { file: "players.json", lines: [
    { k: "py", unit: "passing yards", v: get("passing_yards"), n: 65, min: 2200, list: 700, who: (g) => g === "QB" },
    { k: "ry", unit: "rushing yards", v: get("rushing_yards"), n: 75, min: 800, list: 300, who: (g) => g === "RB" || g === "FB" },
    { k: "cy", unit: "receiving yards", v: get("receiving_yards"), n: 120, min: 750, list: 300, who: (g) => g === "WR" || g === "TE" },
    { k: "sk", unit: "sacks", v: get("def_sacks"), n: 26, min: 10, list: 4, from: 1999, who: (g) => !/QB|RB|WR|TE|FB/.test(g) }] },
  mlb: { file: "mlb/players.json", lines: [
    { k: "hr", unit: "home runs", v: get("hr"), n: 130, min: 25, list: 8, who: (g, x) => g !== "P" && x.hr >= x.hits / 6.5 },
    { k: "hits", unit: "hits", v: get("hits"), n: 65, min: 150, list: 90, who: (g, x) => g !== "P" && x.hr < x.hits / 6.5 },
    { k: "so", unit: "strikeouts", v: (p) => p.pos === "P" ? p.stats.k || 0 : 0, n: 72, min: 150, list: 70, who: (g, x) => g === "P" && x.sv < 100 },
    { k: "sv", unit: "saves", v: get("sv"), n: 18, min: 30, list: 8, who: (g, x) => g === "P" && x.sv >= 100 }] },
  nhl: { file: "nhl/players.json", lines: [
    { k: "pts", unit: "points", v: (p) => p.pos === "G" ? 0 : p.stats.pts || 0, n: 245, min: 55, list: 20, who: (g) => g !== "G" },
    { k: "w", unit: "wins", v: (p) => p.pos === "G" ? p.stats.w || 0 : 0, n: 34, min: 28, list: 5, who: (g) => g === "G" }] },
  soccer: { file: "soccer/players.json", lines: [{ k: "g", unit: "Premier League goals", v: get("goals"), n: 145, min: 6, list: 1, who: (g) => g !== "GK" }] },
};
const POS = {
  nba: { PG: "Guard", SG: "Guard", G: "Guard", SF: "Forward", PF: "Forward", F: "Forward", C: "Center" },
  nfl: { QB: "Quarterback", RB: "Running back", FB: "Fullback", WR: "Receiver", TE: "Tight end", DE: "Defensive end", DT: "Defensive tackle", NT: "Nose tackle", DL: "Defensive lineman", LB: "Linebacker", OLB: "Linebacker", ILB: "Linebacker", MLB: "Linebacker" },
  mlb: { P: "Pitcher", C: "Catcher", "1B": "First base", "2B": "Second base", "3B": "Third base", SS: "Shortstop", OF: "Outfield", DH: "Designated hitter" },
  nhl: { C: "Center", L: "Left wing", R: "Right wing", D: "Defense", G: "Goalie", F: "Forward" }, soccer: { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" },
};
const page = { console }; page.window = page; vm.createContext(page);
for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "soccer-teams", "club-eras"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js", f + ".js"), "utf8") + (f === "teams" ? ";window.NFL = window.NFL || NFL" : ""), page);
function dice(seed) { return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }
const mode = (a) => { const n = {}; a.forEach((x) => { n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((x, y) => n[y] - n[x])[0]; };

function careers(sport) {
  const C = SPORTS[sport], main = read("public/data/" + C.file), old = read("data/raw/career/" + sport + ".json"), who = new Map(), last = main.players.reduce((n, p) => Math.max(n, p.season), 0);
  const add = (p, pre) => { if (!p.id) return; const w = who.get(p.id) || who.set(p.id, { id: p.id, rows: new Map() }).get(p.id); if (w.rows.has(p.season)) return; w.rows.set(p.season, p); if (!pre) { w.name = p.name.trim(); if (p.headshot) w.photo = p.headshot; } };
  main.players.forEach((p) => add(p)); old.players.forEach((p) => add(p, true));
  const out = [];
  who.forEach((w) => {
    if (!w.name) return; const ys = [...w.rows.keys()].sort((a, b) => a - b), rows = ys.map((y) => w.rows.get(y)); w.pos = mode(rows.map((p) => p.pos));
    // where the line has something to say: seasons before the first and after the last number are left on (they are part of it)
    w.first = ys[0]; w.last = ys[ys.length - 1]; w.n = rows.length; w.v = {}; w.best = {}; w.fame = {}; const span = w.last - w.first + 1;
    for (const L of C.lines) {
      const a = Array(span).fill(null); rows.forEach((p) => { a[p.season - w.first] = r1(L.v(p)); }); const top = Math.max(...a.map((x) => x || 0)); if (!top) continue; w.v[L.k] = a; w.best[L.k] = top;
      w.fame[L.k] = a.map((x, i) => (x || 0) * (last - (w.first + i) < 14 ? 1 : last - (w.first + i) < 26 ? .8 : .5)).sort((x, y) => y - x).slice(0, 7).reduce((n, x) => n + x, 0);
    }
    w.sum = {}; for (const k in w.v) w.sum[k] = w.v[k].reduce((n, x) => n + (x || 0), 0); out.push(w);
  });
  return { all: out, last };
}
// the clubs in order, with the place on the season axis where each one starts: between two seasons, or inside one after a trade
function clubs(sport, w) {
  const L = page[sport.toUpperCase()], out = []; let at = "";
  [...w.rows.keys()].sort((a, b) => a - b).forEach((y) => { const p = w.rows.get(y), t = p.teams ? (p.teams.includes(p.team) ? p.teams : p.teams.concat(p.team)) : [p.team]; t.forEach((k, j) => { const key = L.keyOf(k), name = page.EBKEras.name(sport, L, k, y); if (key === at) return; at = key; out.push([name, out.length ? r1(y - w.first - .5 + j / t.length) : -.5]); }); });
  return out;
}
function deal(sport, all) {
  const C = SPORTS[sport], pool = [], x = (w) => Object.assign({ hr: 0, hits: 0, sv: 0 }, w.sum);
  for (const L of C.lines) {
    const ok = all.filter((w) => w.best[L.k] >= L.min && w.n >= 4 && (!L.from || w.first >= L.from) && L.who(w.pos, x(w))).sort((a, b) => b.fame[L.k] - a.fame[L.k] || (a.id < b.id ? -1 : 1)).slice(0, L.n);
    ok.forEach((w, i) => pool.push({ id: w.id, k: L.k, r: (i + .5) / L.n })); console.log(`  ${L.unit}: ${ok.length}, last in: ${ok.slice(-3).map((w) => w.name).join(", ")}${ok.some((w) => !w.photo) ? "; no photo: " + ok.filter((w) => !w.photo).map((w) => w.name).join(", ") : ""}`);
  }
  const rnd = dice(sport.length * 977 + sport.charCodeAt(1)), mix = (a) => { for (let i = a.length - 1; i; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  mix(pool); const extra = pool.splice(0, Math.min(80, Math.floor(pool.length / 4))); pool.sort((a, b) => a.r - b.r);
  // seven shelves from the best known to the least, one for each day of the week; a shelf is used up before it starts over
  const tiers = Array.from({ length: 7 }, (_, i) => mix(pool.slice(Math.floor(i * pool.length / 7), Math.floor((i + 1) * pool.length / 7)))), at = [0, 0, 0, 0, 0, 0, 0], days = [];
  for (let d = 0; d < DAYS; d++) { const wd = (new Date(Date.parse(BASE) + d * 864e5).getUTCDay() + 6) % 7, t = tiers[wd]; days.push(t[at[wd]++ % t.length]); }
  const id = (p) => p.id + " " + p.k; return { base: BASE, days: days.map(id), extra: extra.map(id) };
}
module.exports = { SPORTS, careers };
if (require.main === module) for (const sport of Object.keys(SPORTS).filter((k) => !process.argv.slice(2).some((a) => SPORTS[a]) || process.argv.includes(k))) {
  const C = SPORTS[sport], plan = path.join(ROOT, "data/curve", sport + ".json"), { all, last } = careers(sport); console.log(sport);
  let P = fs.existsSync(plan) && !process.argv.includes("--again") ? JSON.parse(fs.readFileSync(plan, "utf8")) : null; if (!P) { P = deal(sport, all); fs.mkdirSync(path.dirname(plan), { recursive: true }); fs.writeFileSync(plan, JSON.stringify(P)); }
  const by = new Map(all.map((w) => [w.id, w])), on = new Set([...P.days, ...P.extra].map((x) => x.split(" ")[0]));
  const list = all.filter((w) => on.has(w.id) || w.n >= 2 && C.lines.some((L) => w.best[L.k] >= L.list)).sort((a, b) => a.name.localeCompare(b.name) || a.first - b.first), at = new Map(list.map((w, i) => [w.id, i]));
  const gone = [...on].filter((id) => !by.has(id)); if (gone.length) throw new Error(sport + ": players of the plan are missing from the data: " + gone.slice(0, 5));
  if (sport === "mlb") { const faces = read("public/data/mlb/faces.json"); on.forEach((id) => { const w = by.get(id), e = faces[(/people\/(\d+)\//.exec(w.photo || "") || [])[1]]; if (e) w.photo = `https://a.espncdn.com/i/headshots/mlb/players/full/${e}.png`; }); }      // no photo at MLB: tools/mlb_faces.cjs
  const shots = [...on].map((id) => by.get(id).photo).filter(Boolean), like = shots.filter((p) => p.slice(0, 22) === mode(shots.map((s) => s.slice(0, 22)))); let photo = like[0]; for (const p of like) while (!p.startsWith(photo)) photo = photo.slice(0, -1);
  const mine = new Set([...P.days, ...P.extra]), rows = list.map((w) => { const v = {}; for (const L of C.lines) if (w.v[L.k] && (mine.has(w.id + " " + L.k) || w.best[L.k] >= L.list)) v[L.k] = w.v[L.k].map((x) => x === null ? "" : x).join(); return [w.name, POS[sport][w.pos] || "", w.first, v]; });
  const more = {}; on.forEach((id) => { const w = by.get(id); more[at.get(id)] = [!w.photo ? "" : w.photo.startsWith(photo) ? w.photo.slice(photo.length) : w.photo, clubs(sport, w)]; });
  const ref = (x) => { const [id, k] = x.split(" "); return [at.get(id), k]; }, f = path.join(ROOT, "public/data/curve", sport + ".json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ last, photo, rows, more, days: P.days.map(ref), extra: P.extra.map(ref) }));
  console.log(`  ${new Set(P.days).size} players over ${P.days.length} days, ${P.extra.length} extra, ${rows.length} names to guess, ${Math.round(fs.statSync(f).size / 1024)} KB, zipped ${Math.round(require("zlib").gzipSync(fs.readFileSync(f)).length / 1024)} KB`);
}
