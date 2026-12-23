#!/usr/bin/env node
/* public/data/team-index.json: what the hubs and the teams lists say about each team, counted from the same
 * players files Team Study reads. Run it again after every data rebuild:  node tools/build_team_index.cjs
 * { sport: { rows, players, first, last, teams: { KEY: [player-seasons, players, first season, last season, conference?] } } }
 * The conference (college only) is the one in the school's latest season in the file. */
const fs = require("fs"), path = require("path"), PUB = path.join(__dirname, "..", "public"), win = {}, OUT = path.join(PUB, "data/team-index.json");
let old = {}; try { old = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch (e) {}   // the logo colours in it are kept
const loader = fs.readFileSync(path.join(PUB, "js/ebk-loader.js"), "utf8"), a = loader.indexOf("window.EBKD = {"), b = loader.indexOf("\n};", a) + 3;
new Function("window", loader.slice(a, b))(win);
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
  const teams = {};
  for (const f of L.franchises) { const t = T[f.key]; if (!t) { console.log(s, "no rows for", f.key, f.name); continue; } const r = [t.n, t.who.size, t.a, t.b], c = t.c[t.b]; if (c) r.push(Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]); teams[f.key] = r; }
  out[s] = { rows: data.players.length, players: all.size, first, last, teams };
  if (old[s] && old[s].colors) out[s].colors = old[s].colors;
  console.log(s, data.players.length, all.size, first, last, Object.keys(teams).length, "teams; keys with rows but no franchise:", Object.keys(T).filter((k) => !teams[k]).join(" ") || "none");
}
fs.writeFileSync(path.join(PUB, "data/team-index.json"), JSON.stringify(out));
console.log(fs.statSync(path.join(PUB, "data/team-index.json")).size, "bytes");
