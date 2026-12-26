#!/usr/bin/env node
/* EBK · birth dates for /birthday, two sources a player, cached in data/raw/birthdays/:
 *   wikidata   nfl (Pro Football Reference id), mlb (MLB id), nhl (NHL id), one question a league
 *   the league MLB Stats API people; NHL player pages. NFL's own list is data/raw/players.csv (nflverse), the NBA's two are data/raw/nba_college.json
 * node tools/birthdays_fetch.cjs [nfl|mlb|nhl|wd] [--fresh]   (each about a minute; run again to fill what failed) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "data/raw/birthdays"), only = process.argv[2] || "", fresh = process.argv.includes("--fresh");
fs.mkdirSync(DIR, { recursive: true });
const read = (f) => fs.existsSync(path.join(DIR, f)) && !fresh ? JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")) : {}, keep = (f, o) => fs.writeFileSync(path.join(DIR, f), JSON.stringify(o)), stop = Date.now() + 100000;
const get = async (u, o) => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(o ? 90000 : 12000), headers: { "user-agent": "Mozilla/5.0", ...(o || {}) } }); if (r.status === 404) return {}; if (r.ok) return await r.json(); await new Promise((f) => setTimeout(f, 1500 * (k + 1))); } catch (e) { /* again */ } } return null; };
const pool = async (list, n, f) => { const q = list.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length && Date.now() < stop) await f(q.shift()); })); return q.length; };
const players = (l) => JSON.parse(fs.readFileSync(path.join(ROOT, "public/data", l, "players.json"), "utf8")).players;
async function wd(l, prop) {
  if (fs.existsSync(path.join(DIR, `wd_${l}.json`)) && !fresh) return;
  const q = `SELECT ?id ?b ?p WHERE { ?m wdt:${prop} ?id; p:P569 ?s. ?s psv:P569 ?v; a wikibase:BestRank. ?v wikibase:timeValue ?b; wikibase:timePrecision ?p. }`;
  const j = await get("https://query.wikidata.org/sparql?query=" + encodeURIComponent(q), { accept: "application/sparql-results+json" });
  if (j) keep(`wd_${l}.json`, j); console.log("wikidata", l, j ? j.results.bindings.length : "failed");
}
async function mlb() {
  const have = read("mlb.json"), ids = [...new Set(players("mlb").map((p) => (/people\/(\d+)\//.exec(p.headshot || "") || [])[1]).filter(Boolean))].filter((i) => !have[i]), packs = [];
  while (ids.length) packs.push(ids.splice(0, 100));
  await pool(packs, 6, async (p) => { const j = await get(`https://statsapi.mlb.com/api/v1/people?personIds=${p}&fields=people,id,fullName,birthDate`); if (j) for (const x of j.people || []) have[x.id] = [x.fullName, x.birthDate || ""]; });
  keep("mlb.json", have); console.log("mlb", Object.keys(have).length);
}
async function nhl() {
  const have = read("nhl.json"), n = {}; for (const p of players("nhl")) { const i = String(p.id).replace(/^\D+/, ""); n[i] = (n[i] || 0) + (p.games || 0) + 4 * ((p.stats || {}).pts || 0) + 10 * ((p.stats || {}).w || 0); }
  const ids = Object.keys(n).filter((i) => !have[i]).sort((a, b) => n[b] - n[a]);
  const left = await pool(ids, 12, async (i) => { const j = await get(`https://api-web.nhle.com/v1/player/${i}/landing`); if (j) have[i] = [j.firstName ? j.firstName.default + " " + j.lastName.default : "", j.birthDate || ""]; });
  keep("nhl.json", have); console.log("nhl", Object.keys(have).length, "left", left);
}
const W = () => Promise.all([wd("nfl", "P3561"), wd("mlb", "P3541"), wd("nhl", "P3522")]);
(only === "mlb" ? mlb() : only === "nhl" ? nhl() : only === "nfl" || only === "wd" ? W() : Promise.all([W(), mlb(), nhl()]));
