#!/usr/bin/env node
/* EBK · which photo each baseball name of the $15 team gets: node tools/mlb_photos.cjs, then build_15_boards.cjs mlb
 * Writes data/mlb_photos.json, player id to photo. MLB keeps two (cut out, or on a grey wall) and answers with a stand-in
 * where it has none: a grey figure, or, in the winter, a blue home plate for the players of today. A picture several players
 * share is a stand-in. Those get ESPN's photo, matched on the name and the birth date MLB gives, or an empty line. */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), hash = (b) => require("crypto").createHash("md5").update(b).digest("hex");
const MLB = "https://img.mlbstatic.com/mlb-photos/image/upload/", ESPN = "https://site.web.api.espn.com/apis/common/v3/";
const flat = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii)\b/g, "").replace(/[^a-z]/g, "");
async function get(url, how) { for (let i = 0; ; i++) { try { const r = await fetch(url); if (r.ok) return how === "json" ? r.json() : Buffer.from(await r.arrayBuffer()); if (r.status === 404) return null; throw new Error(r.status + " " + url); } catch (e) { if (i > 2) throw e; } } }
async function each(list, fn) { const jobs = list.slice(); await Promise.all(Array.from({ length: 12 }, async () => { for (let x; (x = jobs.pop());) await fn(x); })); }

(async () => {
  const names = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, "build_15_boards.cjs"), "mlb", "--names", "--again"], { encoding: "utf8", maxBuffer: 1e8 }));      // [MLB's number, name]
  const got = { silo: new Map(), 67: new Map() }, times = {}, born = new Map(), out = {}, espn = [];
  await each(names.flatMap(([id]) => [["silo", id], ["67", id]]), async ([kind, id]) => { const b = await get(`${MLB}d_people:generic:headshot:${kind}:current.png/w_213,q_auto:best/v1/people/${id}/headshot/${kind}/current.png`); const h = b && hash(b); got[kind].set(id, h); times[h] = (times[h] || 0) + 1; });
  const real = (kind, id) => { const h = got[kind].get(id); return h && times[h] < 4; }, ids = names.map((x) => x[0]), packs = []; while (ids.length) packs.push(ids.splice(0, 100));
  await each(packs, async (p) => { (await get(`https://statsapi.mlb.com/api/v1/people?personIds=${p}&fields=people,id,birthDate`, "json")).people.forEach((x) => born.set(String(x.id), x.birthDate)); });
  await each(names, async ([id, name]) => {
    if (real("silo", id)) return void (out[id] = "silo"); if (real("67", id)) return void (out[id] = "67");
    out[id] = ""; const s = await get(`${ESPN}search?query=${encodeURIComponent(name)}&type=player&limit=20`, "json");
    for (const x of (s && s.items) || []) {
      if (x.league !== "mlb" || flat(x.displayName) !== flat(name)) continue; const a = await get(`${ESPN}sports/baseball/mlb/athletes/${x.id}`, "json"), [d, m, y] = String((a && a.athlete.displayDOB) || "").split("/").map(Number);
      if (`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` !== born.get(id)) continue; if (await get(`https://a.espncdn.com/combiner/i?img=/i/headshots/mlb/players/full/${x.id}.png&w=160`)) { out[id] = "espn " + x.id; espn.push(name); break; }
    }
  });
  const file = path.join(__dirname, "../data/mlb_photos.json"), keys = Object.keys(out).sort((a, b) => a - b); fs.writeFileSync(file, "{\n" + keys.map((k) => `"${k}": "${out[k]}"`).join(",\n") + "\n}\n");
  const n = (t) => keys.filter((k) => t(out[k])).length; console.log(`${keys.length} names: ${n((x) => x === "silo")} cut out, ${n((x) => x === "67")} on the wall, ${espn.length} from ESPN, none for ${n((x) => !x)}: ${names.filter((x) => !out[x[0]]).map((x) => x[1]).join(", ")}`);
})();
