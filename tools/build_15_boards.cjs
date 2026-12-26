#!/usr/bin/env node
/* EBK · the boards of the $15 team game: node tools/build_15_boards.cjs [nfl|nba] [--again]
 * Writes public/data/15/<sport>-<n>.json, PER boards a file: the seasons those boards use, once, and the boards as places in
 * that list. Board 1 is the day BASE, one a day after that; the last SPARE boards are the extra ones nobody gets by date.
 * Once the page is live a rebuild would change days people played, so existing files are only replaced with --again.
 *
 * Price = the name: a player's seven best seasons added up (raw career files give the years before the window), ranked among
 * his position, cut at STEPS. One price per player, the same on every board. Score = the one season shown, from the numbers
 * the card shows, so anybody can add it up. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, "..");
const BASE = "2026-12-26", DAYS = 400, SPARE = 120, PER = 40, r1 = (x) => Math.round(x * 10) / 10;
const SPORTS = {
  // yards and touchdowns, the common fantasy weights; the numbers are whole-season totals
  nfl: {
    file: "players.json", games: 8, slots: ["QB", "RB", "WR", "WR", "TE"], group: (p) => ({ FB: "RB" }[p.pos] || p.pos), pool: { QB: 75, RB: 100, WR: 135, TE: 50 },
    nums: (p) => ["passing_yards", "passing_tds", "rushing_yards", "rushing_tds", "receiving_yards", "receiving_tds"].map((k) => p.stats[k] || 0),
    score: ([py, pt, ry, rt, cy, ct]) => r1(py / 25 + pt * 4 + (ry + cy) / 10 + (rt + ct) * 6), low: { QB: 110, RB: 60, WR: 50, TE: 35 }, year: (p) => String(p.season),
  },
  // per game, the common fantasy weights without turnovers (our data has none)
  nba: {
    file: "nba/players.json", games: 41, slots: ["G", "G", "F", "F", "C"], group: (p) => p.grp, pool: { G: 150, F: 150, C: 75 },
    nums: (p) => ["pts", "reb", "ast", "stl", "blk"].map((k) => r1((p.stats[k] || 0) / p.games)),
    score: ([p, r, a, s, b]) => r1(p + 1.2 * r + 1.5 * a + 3 * s + 3 * b), low: { G: 16, F: 16, C: 14 }, year: (p) => p.seasonLabel,
  },
};
const STEPS = [.09, .24, .45, .70, 1];      // where $5, $4, $3, $2 and $1 end, as a share of the names in the pool
function dice(seed) { return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }

function build(sport) {
  const C = SPORTS[sport], main = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data", C.file), "utf8")), old = JSON.parse(fs.readFileSync(path.join(ROOT, "data/raw/career", sport + ".json"), "utf8"));
  const last = main.seasons[1], rnd = dice(sport === "nfl" ? 1517 : 1582), who = new Map();
  const rate = (p) => C.score(C.nums(p)) * (sport === "nba" ? Math.min(1, p.games / 60) : 1);
  const add = (p, shown) => {
    if (!p.games) return; const g = C.group(p); if (!C.pool[g]) return;
    const w = who.get(p.id) || who.set(p.id, { id: p.id, name: p.name, all: [], rows: [], end: 0, g: {} }).get(p.id);
    w.all.push(rate(p)); w.g[g] = (w.g[g] || 0) + 1; w.end = Math.max(w.end, p.season); if (shown) { w.name = p.name; w.photo = p.headshot || w.photo; w.rows.push(p); }
  };
  old.players.forEach((p) => add(p, false)); main.players.forEach((p) => add(p, true));
  // a player stands where he played most; his price is his place among them. Players with no photo in our data stay out
  const pool = {}; for (const g in C.pool) pool[g] = [];
  who.forEach((w) => { const g = Object.keys(w.g).sort((a, b) => w.g[b] - w.g[a])[0]; w.v = w.all.sort((a, b) => b - a).slice(0, 7).reduce((n, x) => n + x, 0); if (w.rows.length && w.photo) pool[g].push(w); });
  for (const g in pool) {
    pool[g].sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)); pool[g] = pool[g].slice(0, C.pool[g]);
    pool[g].forEach((w, i) => { w.price = 5 - STEPS.findIndex((x) => (i + .5) / C.pool[g] < x); w.top = 0; w.pick = w.rows.filter((p) => p.games >= C.games && C.group(p) === g && C.score(C.nums(p)) >= C.low[g]); });
    pool[g] = pool[g].filter((w) => w.pick.length); pool[g].forEach((w) => { w.pick.forEach((p) => { p.s15 = C.score(C.nums(p)); }); w.top = Math.max(...w.pick.map((p) => p.s15)); });
  }
  const seen = new Map(), used = new Map(), boards = [], short = {}, t0 = Date.now(); let tries = 0;
  while (boards.length < DAYS + SPARE) {
    if (++tries % 500 === 0 && Date.now() - t0 > 4e4) throw new Error(`${sport}: stuck at board ${boards.length} after ${tries} deals, short of ${JSON.stringify(short)}`);
    const day = boards.length, on = new Set(), b = [];
    deal: for (const g of C.slots) for (let price = 5; price; price--) {
      const free = pool[g].filter((w) => w.price === price && !on.has(w.id) && day - (seen.get(w.id) ?? -99) > (price === 5 ? 2 : 6)); if (!free.length) { short[g + price] = (short[g + price] || 0) + 1; b.length = 0; break deal; }
      const w = free[Math.floor(rnd() * free.length)], ps = w.pick.filter((p) => day - (used.get(w.id + p.season) ?? -999) > (price > 3 ? 20 : 60)); if (!ps.length) { short[g + price] = (short[g + price] || 0) + 1; b.length = 0; break deal; }
      // big names come with any year of theirs, small names mostly with a good one: that is where the bargains are
      const good = ps.filter((p) => p.s15 >= w.top * .8), from = price < 3 && good.length && rnd() < .75 ? good : ps; on.add(w.id); b.push({ w, p: from[Math.floor(rnd() * from.length)] });
    }
    if (b.length !== 25 || !fair(b.map((x) => Math.round(x.p.s15 * 10)))) continue;
    b.forEach((x) => { seen.set(x.w.id, day); used.set(x.w.id + x.p.season, day); }); boards.push(b);
  }
  const photo = main.players.find((p) => /espncdn/.test(p.headshot || "")).headshot.replace(/[^/]+$/, ""), files = [];
  for (let at = 0; at < boards.length; at += PER) {
    const rows = [], index = new Map(), place = ({ w, p }) => { const k = w.id + p.season; if (!index.has(k)) { index.set(k, rows.length); rows.push([w.name.trim(), C.year(p), club(sport, p), w.photo.replace(photo, ""), w.price, p.games, p.s15, ...C.nums(p)]); } return index.get(k); };
    files.push({ photo, boards: boards.slice(at, at + PER).map((b) => b.map(place)), rows });
  }
  return { files, tries, last };
}
// the club's name in that season, as Career Path says it (public/js/club-eras.js)
const page = { console }; page.window = page; vm.createContext(page); for (const f of ["teams", "nba-teams", "club-eras"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js", f + ".js"), "utf8") + (f === "teams" ? ";window.NFL = window.NFL || NFL" : ""), page);
const club = (sport, p) => page.EBKEras.name(sport, page[sport.toUpperCase()], p.team, p.season).replace("New Orleans ", "");
// every team fifteen dollars can buy: a place (0 is the $5 name, 4 the $1 name) for each of the five spots, then the cost
const ROSTERS = []; for (let n = 0; n < 3125; n++) { const at = [0, 1, 2, 3, 4].map((g) => Math.floor(n / 5 ** g) % 5), cost = at.reduce((c, k) => c + 5 - k, 0); if (cost <= 15) ROSTERS.push([...at, cost]); }
// what makes a board worth playing: money matters, a small name is a find somewhere and a big name a trap, and the middle road is not the answer
function fair(s) {
  for (let g = 0; g < 5; g++) { const x = s.slice(g * 5, g * 5 + 5); if (new Set(x).size < 5) return false; }
  const rank = s.map((x, i) => { const g = i - i % 5; return s.slice(g, g + 5).filter((y) => y > x).length; });
  const finds = rank.filter((r, i) => i % 5 >= 3 && r < 2).length, traps = rank.filter((r, i) => i % 5 <= 1 && r > 2).length; if (finds < 1 || finds > 4 || traps < 1 || traps > 4) return false;
  let best = 0, at = null; const full = []; for (const r of ROSTERS) { const x = s[r[0]] + s[5 + r[1]] + s[10 + r[2]] + s[15 + r[3]] + s[20 + r[4]]; if (r[5] === 15) full.push(x); if (x > best) { best = x; at = r; } }
  const dull = s[2] + s[7] + s[12] + s[17] + s[22], below = full.filter((x) => x < dull).length / full.length;
  return at[5] >= 13 && new Set(at.slice(0, 5)).size >= 3 && below > .15 && below < .8;
}
module.exports = { SPORTS, STEPS, BASE, DAYS, SPARE, PER };
if (require.main === module) for (const sport of Object.keys(SPORTS).filter((k) => !process.argv.slice(2).some((a) => SPORTS[a]) || process.argv.includes(k))) {
  const dir = path.join(ROOT, "public/data/15"), f = (n) => path.join(dir, sport + "-" + n + ".json"); if (fs.existsSync(f(0)) && !process.argv.includes("--again")) { console.log(sport + ": boards are there already (--again replaces them, and changes past days)"); continue; }
  const { files, tries } = build(sport); fs.mkdirSync(dir, { recursive: true }); files.forEach((x, n) => fs.writeFileSync(f(n), JSON.stringify(x)));
  console.log(`${sport}: ${DAYS + SPARE} boards, ${tries} deals, ${files.length} files of ${Math.round(files.reduce((n, x, i) => n + fs.statSync(f(i)).size, 0) / files.length / 1024)} KB`);
}
