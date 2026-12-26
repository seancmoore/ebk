#!/usr/bin/env node
/* EBK · the baseball players MLB has no photo of right now: node tools/mlb_faces.cjs [--since=2019]
 * Writes public/data/mlb/faces.json, MLB's number to ESPN's, for the players whose two MLB pictures are both stand-ins (a grey
 * figure, or in the winter a blue home plate for the players of today). EBKG.face (games-v2.js) asks it only after MLB's own
 * photo failed, so it stops mattering by itself once MLB puts the photos back. ESPN's player is matched on the name AND
 * the birth date MLB gives; no match, no photo. build_leaders.cjs reads it too. Run it in December and again in March. */
"use strict";
const fs = require("fs"), path = require("path"), hash = (b) => require("crypto").createHash("md5").update(b).digest("hex");
const MLB = "https://img.mlbstatic.com/mlb-photos/image/upload/", ESPN = "https://site.web.api.espn.com/apis/common/v3/", PUB = path.join(__dirname, "../public/data/mlb");
const flat = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii)\b/g, "").replace(/[^a-z]/g, "");
async function get(url, how) { for (let i = 0; ; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (r.ok) return how === "json" ? await r.json() : Buffer.from(await r.arrayBuffer()); if (r.status === 404) return null; throw new Error(r.status + " " + url); } catch (e) { if (i > 3) throw e; await new Promise((f) => setTimeout(f, 800 * (i + 1))); } } }
async function each(list, fn) { const jobs = list.slice(); await Promise.all(Array.from({ length: 28 }, async () => { for (let x; (x = jobs.pop());) await fn(x); })); }

(async () => {
  const since = +((process.argv.find((a) => a.startsWith("--since=")) || "=2019").split("=")[1]), names = new Map();
  for (const p of JSON.parse(fs.readFileSync(path.join(PUB, "players.json"), "utf8")).players) { const m = p.season >= since && /people\/(\d+)\//.exec(p.headshot || ""); if (m) names.set(m[1], p.name); }
  // a picture several players share is a stand-in
  async function missing(ids, kind) {
    const h = new Map(), times = {};
    await each(ids, async (id) => { const b = await get(`${MLB}d_people:generic:headshot:${kind}:current.png/w_213,q_auto:best/v1/people/${id}/headshot/${kind}/current.png`), k = b ? hash(b) : "none"; h.set(id, k); times[k] = (times[k] || 0) + 1; });
    return ids.filter((id) => h.get(id) === "none" || times[h.get(id)] > 3);
  }
  const wall = await missing([...names.keys()], "67"), ids = await missing(wall, "silo"), born = new Map(), out = {}, lost = [];
  for (let i = 0; i < ids.length; i += 100) (await get(`https://statsapi.mlb.com/api/v1/people?personIds=${ids.slice(i, i + 100)}&fields=people,id,birthDate`, "json")).people.forEach((x) => born.set(String(x.id), x.birthDate));
  await each(ids, async (id) => {
    const name = names.get(id), s = await get(`${ESPN}search?query=${encodeURIComponent(name)}&type=player&limit=20`, "json");
    for (const x of (s && s.items) || []) {
      if (x.league !== "mlb" || flat(x.displayName) !== flat(name)) continue;
      const a = await get(`${ESPN}sports/baseball/mlb/athletes/${x.id}`, "json"), [d, m, y] = String((a && a.athlete.displayDOB) || "").split("/").map(Number);
      const day = born.get(id), two = (n) => String(n).padStart(2, "0"); if (`${y}-${two(m)}-${two(d)}` !== day) continue;
      if (await get(`https://a.espncdn.com/combiner/i?img=/i/headshots/mlb/players/full/${x.id}.png&w=160`)) { out[id] = +x.id; return; }
    }
    lost.push(name);
  });
  fs.writeFileSync(path.join(PUB, "faces.json"), JSON.stringify(out));
  console.log(`${names.size} players since ${since}: ${ids.length} without an MLB photo, ${Object.keys(out).length} of them found at ESPN, ${lost.length} without any (${lost.slice(0, 12).join(", ")}${lost.length > 12 ? " ..." : ""})`);
})();
