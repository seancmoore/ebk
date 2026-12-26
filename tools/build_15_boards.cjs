#!/usr/bin/env node
/* EBK · the boards of the $15 team game: node tools/build_15_boards.cjs [nfl|nba|mlb|nhl] [--again]
 * Writes public/data/15/<sport>-<n>.json, PER boards a file: the seasons those boards use, once, and the boards as places in
 * that list. Board 1 is the day BASE, one a day after that; the last SPARE boards are the extra ones nobody gets by date.
 * Once the page is live a rebuild would change days people played, so existing files are only replaced with --again.
 *
 * Price = the name: a player's seven best seasons added up (raw career files give the years before the window), ranked among
 * his position, cut at STEPS. Baseball and hockey (best: 8) add up eight, each measured against the best 25 of its own year and
 * position, or the high-scoring eighties would hold every $5 card. One price per player, the same on every board. Score = the one season shown, from the numbers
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
  // whole seasons. Hitters: a hit, a run, an RBI and a steal are 1, a homer 3 more. Pitchers: a strikeout 1, a win 10, a save 5,
  // and 50 for every run the ERA is under 5.00. Both kinds of season land on the same scale (a good one 400, a great one 600)
  mlb: {
    file: "mlb/players.json", games: 100, few: { P: 20 }, slots: ["P", "C", "1B", "IF", "OF"], group: (p) => ({ DH: "1B", "2B": "IF", "3B": "IF", SS: "IF" }[p.pos] || p.pos), pool: { P: 110, C: 80, "1B": 80, IF: 120, OF: 130 },
    best: 8, nums: (p) => (p.pos === "P" ? ["w", "k", "sv", "era"] : ["hits", "hr", "runs", "rbi", "sb"]).map((k) => p.stats[k] || 0),
    score: (n) => r1(n.length === 4 ? n[0] * 10 + n[1] + n[2] * 5 + (5 - n[3]) * 50 : n[0] + 3 * n[1] + n[2] + n[3] + n[4]), low: { P: 200, C: 150, "1B": 230, IF: 220, OF: 220 }, year: (p) => String(p.season),
  },
  // whole seasons, shown from 1989-90 on. Skaters: a goal 3, an assist 2, the plus-minus as it is, ten shots 1. Goalies: a win or a shutout 5, twenty saves 1
  nhl: {
    file: "nhl/players.json", games: 41, few: { G: 35 }, since: 1990, slots: ["C", "W", "W", "D", "G"], group: (p) => ({ L: "W", R: "W" }[p.pos] || p.pos), pool: { C: 100, W: 150, D: 90, G: 72 },
    best: 8, nums: (p) => (p.pos === "G" ? ["w", "so", "sv"] : ["g", "a", "plus", "shots"]).map((k) => p.stats[k] || 0),
    score: (n) => r1(n.length === 3 ? 5 * n[0] + 5 * n[1] + n[2] / 20 : 3 * n[0] + 2 * n[1] + n[2] + n[3] / 10), low: { C: 90, W: 80, D: 50, G: 150 }, year: (p) => p.seasonLabel,
  },
};
const STEPS = [.09, .24, .45, .70, 1];      // where $5, $4, $3, $2 and $1 end, as a share of the names in the pool
function dice(seed) { return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }; }

// baseball: tools/mlb_photos.cjs says which photo of a player is a real one; a name without any stays out
const NAMES = process.argv.includes("--names"), number = (w) => w.photo.match(/people\/(\d+)\//)[1];
function pickPhotos(pool, C) {
  const top = (g) => pool[g].sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)).slice(0, C.pool[g] + 25);
  if (NAMES) { console.log(JSON.stringify(Object.keys(pool).flatMap((g) => top(g).map((w) => [number(w), w.name.trim()])))); process.exit(0); }
  const has = JSON.parse(fs.readFileSync(path.join(ROOT, "data/mlb_photos.json"), "utf8"));
  for (const g in pool) pool[g] = top(g).filter((w) => { const n = number(w), k = has[n]; if (k === undefined) throw new Error(`no photo line for ${w.name}: run tools/mlb_photos.cjs`); w.photo = k.startsWith("espn") ? `https://a.espncdn.com/i/headshots/mlb/players/full/${k.slice(5)}.png` : k === "67" ? `${MLB}w_213,h_156,c_fill,g_face,q_auto:best/v1/people/${n}/headshot/67/current.png` : `${MLB}w_213,q_auto:best/v1/people/${n}/headshot/silo/current.png`; return k; });
}
const MLB = "https://img.mlbstatic.com/mlb-photos/image/upload/";
function build(sport) {
  const C = SPORTS[sport], main = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data", C.file), "utf8")), old = JSON.parse(fs.readFileSync(path.join(ROOT, "data/raw/career", sport + ".json"), "utf8"));
  const last = main.seasons[1], rnd = dice({ nfl: 1517, nba: 1582, mlb: 1569, nhl: 1590 }[sport]), who = new Map();
  const rate = (p) => C.score(C.nums(p)) * (sport === "nba" ? Math.min(1, p.games / 60) : 1);
  const year = new Map(), first = main.seasons[0], key = (p) => C.group(p) + Math.max(p.season, first);
  if (C.best) { main.players.forEach((p) => { if (p.games) year.set(key(p), [...(year.get(key(p)) || []), rate(p)]); }); year.forEach((a, k) => year.set(k, a.sort((x, y) => y - x).slice(0, 25).reduce((n, x, i, l) => n + x / l.length, 0))); }
  const add = (p, shown) => {
    if (!p.games) return; const g = C.group(p); if (!C.pool[g]) return;
    const w = who.get(p.id) || who.set(p.id, { id: p.id, name: p.name, all: [], rows: [], end: 0, g: {} }).get(p.id);
    w.all.push(rate(p) / (year.get(key(p)) || 1)); w.g[g] = (w.g[g] || 0) + 1; w.end = Math.max(w.end, p.season); if (shown && p.season >= (C.since || 0)) { w.name = p.name; w.photo = p.headshot || w.photo; w.rows.push(p); }
  };
  old.players.forEach((p) => add(p, false)); main.players.forEach((p) => add(p, true));
  // a player stands where he played most; his price is his place among them. Players with no photo in our data stay out
  const pool = {}; for (const g in C.pool) pool[g] = [];
  who.forEach((w) => { const g = Object.keys(w.g).sort((a, b) => w.g[b] - w.g[a])[0]; w.v = w.all.sort((a, b) => b - a).slice(0, C.best || 7).reduce((n, x) => n + x, 0); if (w.rows.length && w.photo) pool[g].push(w); });
  if (sport === "mlb") pickPhotos(pool, C);
  for (const g in pool) {
    pool[g].sort((a, b) => b.v - a.v || (a.id < b.id ? -1 : 1)); pool[g] = pool[g].slice(0, C.pool[g]);
    pool[g].forEach((w, i) => { w.price = 5 - STEPS.findIndex((x) => (i + .5) / C.pool[g] < x); w.top = 0; w.pick = w.rows.filter((p) => p.games >= ((C.few || {})[g] || C.games) && C.group(p) === g && C.score(C.nums(p)) >= C.low[g]); });
    pool[g] = pool[g].filter((w) => w.pick.length); pool[g].forEach((w) => { w.pick.forEach((p) => { p.s15 = C.score(C.nums(p)); }); w.top = Math.max(...w.pick.map((p) => p.s15)); });
  }
  const seen = new Map(), used = new Map(), boards = [], short = {}, t0 = Date.now(); let tries = 0;
  while (boards.length < DAYS + SPARE) {
    if (++tries % 500 === 0 && Date.now() - t0 > 15e3) throw new Error(`${sport}: stuck at board ${boards.length} after ${tries} deals, short of ${JSON.stringify(short)}`);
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
  // the photo address once a file, "#" where the player's own part goes (without one it goes at the end)
  const photo = { mlb: MLB + "w_213,#/current.png", nhl: "https://assets.nhle.com/mugs/nhl/" }[sport] || main.players.find((p) => /espncdn/.test(p.headshot || "")).headshot.replace(/[^/]+$/, ""), files = [], [head, tail = ""] = photo.split("#");
  const face = (u) => u.startsWith(head) && u.endsWith(tail) ? u.slice(head.length, u.length - tail.length) : u;
  for (let at = 0; at < boards.length; at += PER) {
    const rows = [], index = new Map(), place = ({ w, p }) => { const k = w.id + p.season; if (!index.has(k)) { index.set(k, rows.length); rows.push([w.name.trim(), C.year(p), club(sport, p), face(w.photo), w.price, p.games, p.s15, ...C.nums(p)]); } return index.get(k); };
    files.push({ photo, boards: boards.slice(at, at + PER).map((b) => b.map(place)), rows });
  }
  return { files, tries, last };
}
// the club's name in that season, as Career Path says it (public/js/club-eras.js)
const page = { console }; page.window = page; vm.createContext(page); for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "club-eras"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "public/js", f + ".js"), "utf8") + (f === "teams" ? ";window.NFL = window.NFL || NFL" : ""), page);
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
