/* The players whose college the site talks about: data/colleges/pool.json = nflverse ids, everybody in the top 300 of a career
 * total since 1999 (passing, rushing, receiving yards, sacks, interceptions, tackles) or picked in a first round since 1999.
 * Run before tools/college_facts.cjs. */
"use strict";
const fs = require("fs"), path = require("path"), { csv, ROOT } = require("./college_facts.cjs");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/players.json"), "utf8")), T = {}, out = new Set();
for (const r of D.players) { const t = T[r.id] = T[r.id] || {}; for (const k in r.stats) t[k] = (t[k] || 0) + (+r.stats[k] || 0); }
for (const k of ["passing_yards", "rushing_yards", "receiving_yards", "def_sacks", "def_interceptions", "tackles"]) Object.keys(T).filter((i) => T[i][k] > 0).sort((a, b) => T[b][k] - T[a][k]).slice(0, 300).forEach((i) => out.add(i));
for (const p of csv("players.csv")) if (p.gsis_id && +p.draft_year >= 1999 && +p.draft_year <= 2025 && +p.draft_round === 1) out.add(p.gsis_id);
fs.writeFileSync(path.join(ROOT, "data/colleges/pool.json"), JSON.stringify([...out].sort())); console.log(out.size);
