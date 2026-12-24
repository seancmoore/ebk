#!/usr/bin/env node
/* public/data/team-index.json: what the hubs and the teams lists say about each team, counted from the same
 * players files Team Study reads. Run it again after every data rebuild:  node tools/build_team_index.cjs
 * { sport: { rows, players, first, last, teams: { KEY: [player-seasons, players, first season, last season, conference?] } } }
 * The conference (college only) is the one in the school's latest season in the file.
 * Also writes public/data/team/<sport>/<slug>.json, one small file per team, so a team page does not download the
 * whole league (js/team.js reads it): { f: row fields, s: stat keys, r: [[...fields, ...stats]] }, null = not there. */
const fs = require("fs"), path = require("path"), PUB = path.join(__dirname, "..", "public"), win = {}, OUT = path.join(PUB, "data/team-index.json");
let old = {}; try { old = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}   // the logo colours in it are kept
const loader = fs.readFileSync(path.join(PUB, "js/ebk-loader.js"), "utf8"), a = loader.indexOf("window.EBKD = {"), b = loader.indexOf("\n};", a) + 3;
new Function("window", loader.slice(a, b))(win);
const slug = (k) => k.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase();   // same rule in js/team.js
function pack(rows) {
  const f = [], s = [];
  for (const p of rows) { for (const k in p) if (k !== "stats" && !f.includes(k)) f.push(k); for (const k in p.stats) if (!s.includes(k)) s.push(k); }
  return { f, s, r: rows.map((p) => { const a = f.map((k) => p[k] ?? null).concat(s.map((k) => p.stats[k] ?? null)); while (a.length && a[a.length - 1] === null) a.pop(); return a; }) };
}
const FILE = { nfl: "teams.js", nba: "nba-teams.js", mlb: "mlb-teams.js", nhl: "nhl-teams.js", cfb: "cfb-teams.js", soccer: "soccer-teams.js" }, out = {};
for (const s of Object.keys(FILE)) {
  new Function("window", fs.readFileSync(path.join(PUB, "js", FILE[s]), "utf8"))(win);
  const L = win[s.toUpperCase()], data = win.EBKD.inflate(JSON.parse(fs.readFileSync(path.join(PUB, win.EBKD.dataUrl(s).split("?")[0]), "utf8"))), T = {}, all = new Set();
  let first = 9999, last = 0;
  for (const p of data.players) {
    const k = L.keyOf(p.team), t = T[k] || (T[k] = { n: 0, who: new Set(), a: 9999, b: 0, c: {} }), id = p.id || p.name;
    t.n++; t.who.add(id); all.add(id); t.a = Math.min(t.a, p.season); t.b = Math.max(t.b, p.season); first = Math.min(first, p.season); last = Math.max(last, p.season);
    if (p.conf) { const y = t.c[p.season] || (t.c[p.season] = {}); y[p.conf] = (y[p.conf] || 0) + 1; }
  }
  const teams = {}, dir = path.join(PUB, "data/team", s), byTeam = {}, slugs = {}; let bytes = 0;
  for (const p of data.players) { const k = L.keyOf(p.team); (byTeam[k] || (byTeam[k] = [])).push(p); }
  fs.mkdirSync(dir, { recursive: true });
  for (const f of L.franchises) { const t = T[f.key]; if (!t) { console.log(s, "no rows for", f.key, f.name); continue; } const r = [t.n, t.who.size, t.a, t.b], c = t.c[t.b]; if (c) r.push(Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]); teams[f.key] = r; }
  for (const k in teams) { const n = slug(k); if (slugs[n]) throw new Error("same file name for " + k + " and " + slugs[n]); slugs[n] = k; const j = JSON.stringify(pack(byTeam[k])); bytes += j.length; fs.writeFileSync(path.join(dir, n + ".json"), j); }
  console.log(s, Object.keys(teams).length, "team files, average", Math.round(bytes / Object.keys(teams).length / 1024), "KB");
  out[s] = { rows: data.players.length, players: all.size, first, last, teams };
  if (old[s] && old[s].colors) out[s].colors = old[s].colors;
  console.log(s, data.players.length, all.size, first, last, Object.keys(teams).length, "teams; keys with rows but no franchise:", Object.keys(T).filter((k) => !teams[k]).join(" ") || "none");
}
fs.writeFileSync(path.join(PUB, "data/team-index.json"), JSON.stringify(out));
console.log(fs.statSync(path.join(PUB, "data/team-index.json")).size, "bytes");
