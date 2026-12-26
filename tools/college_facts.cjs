/* Which college each NFL player went to, from two sources: nflverse (data/raw/players.csv) and ESPN's athlete record.
 * Pool: everybody with a snap in the 2025 regular season (data/raw/snap_counts_2025.csv) plus everybody in players.json with a
 * career worth asking about (tools/build_colleges.cjs decides). Cached in data/raw/espn_college.json: { espnId: "name" or "" }.
 * node tools/college_facts.cjs   (24 at a time, about a minute; run again to fill what failed) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data/raw/espn_college.json");
const X = "https://sports.core.api.espn.com/v2/";
function csv(f) { // quoted fields may hold commas
  const L = fs.readFileSync(path.join(ROOT, "data/raw", f), "utf8").split(/\r?\n/).filter(Boolean), cut = (l) => { const o = []; let c = "", q = false; for (const h of l) { if (h === '"') q = !q; else if (h === "," && !q) { o.push(c); c = ""; } else c += h; } o.push(c); return o; };
  const H = cut(L[0]); return L.slice(1).map((l) => { const v = cut(l), r = {}; H.forEach((h, i) => { r[h] = v[i] || ""; }); return r; });
}
module.exports = { csv, ROOT };
if (require.main === module) (async () => {
  const have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { men: {}, schools: {} };
  const P = csv("players.csv"), snap = new Set(csv("snap_counts_2025.csv").filter((r) => r.game_type === "REG" && +r.offense_snaps + +r.defense_snaps + +r.st_snaps > 0).map((r) => r.pfr_player_id));
  const D = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/players.slim.json"), "utf8")), big = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "data/colleges/pool.json"), "utf8")));
  const want = [...new Set(P.filter((p) => p.espn_id && (snap.has(p.pfr_id) || big.has(p.gsis_id))).map((p) => p.espn_id))].filter((i) => !(i in have.men));
  const get = async (u) => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (r.status === 404) return {}; if (r.ok) return await r.json(); } catch (e) { /* again */ } } return null; };
  let bad = 0, n = 0; const stop = Date.now() + 100000;
  const run = async (list, f) => { const q = list.slice(); await Promise.all(Array.from({ length: 24 }, async () => { while (q.length && Date.now() < stop) await f(q.pop()); })); };
  await run(want, async (id) => { const j = await get(X + "sports/football/leagues/nfl/athletes/" + id); if (!j) { bad++; return; } n++; have.men[id] = (/colleges\/(\d+)/.exec((j.college || {}).$ref || "") || [])[1] || ""; });
  const sch = [...new Set(Object.values(have.men).filter(Boolean))].filter((c) => !(c in have.schools));
  await run(sch, async (c) => { const j = await get(X + "colleges/" + c); if (j) have.schools[c] = { name: j.shortDisplayName || j.name || "", full: j.name || "", mascot: j.mascot || "", abbr: j.abbrev || "", logo: ((j.logos || [])[0] || {}).href || "" }; });
  fs.writeFileSync(OUT, JSON.stringify(have)); console.log("asked", want.length, "got", n, "failed", bad, "men", Object.keys(have.men).length, "schools", Object.keys(have.schools).length);
})();
