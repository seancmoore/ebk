#!/usr/bin/env node
/* EBK · a photo that is really there for the first player of each league on each day (/birthday): writes data/birthday_photos.json, our address
 * to the one to show, or "" where there is none. A picture several players share is a stand-in, and so is an NHL one under 12 KB. node tools/birthdays_photos.cjs   (about a minute;
 * after birthdays_data.cjs; keeps what it knows, --fresh asks again: in March, when MLB's winter stand-ins are gone) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data/birthday_photos.json"), hash = (b) => require("crypto").createHash("md5").update(b).digest("hex"), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const D = J("data/birthdays.json"), faces = J("public/data/mlb/faces.json"), have = fs.existsSync(OUT) && !process.argv.includes("--fresh") ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {}, W = 300, stop = Date.now() + 100000;
const espn = (u) => "https://a.espncdn.com/combiner/i?img=" + u.slice(21) + "&w=" + W;
function tries(u) {
  const m = /mlbstatic.*people\/(\d+)\//.exec(u); if (m) return [...(faces[m[1]] ? [espn(`https://a.espncdn.com/i/headshots/mlb/players/full/${faces[m[1]]}.png`)] : []), ...["silo", "67"].map((k) => `https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:${k}:current.png/w_213,q_auto:best/v1/people/${m[1]}/headshot/${k}/current.png`)];
  if (u.startsWith("https://a.espncdn.com/i/")) return [espn(u)]; return [u.replace("/f_auto,q_auto/", `/f_auto,q_auto,w_${W}/`)];
}
(async () => {
  const urls = [...new Set(Object.values(D.days).flatMap((d) => ["nfl", "nba", "mlb", "nhl"].map((l) => d[l][0] && d[l][0][6]).filter(Boolean)))].filter((u) => !(u in have)), jobs = urls.flatMap((u) => tries(u).map((t) => [u, t])), got = new Map(), times = {}, lost = [];
  await Promise.all(Array.from({ length: 16 }, async () => { for (let x; Date.now() < stop && (x = jobs.pop());) {
    for (let k = 0; k < 3; k++) try { const r = await fetch(x[1], { signal: AbortSignal.timeout(12000) }), b = r.ok ? Buffer.from(await r.arrayBuffer()) : null; if (!r.ok && r.status >= 500 && k < 2) continue; const h = b && b.length > (/nhle\.com/.test(x[1]) ? 12000 : 900) ? hash(b) : "none"; got.set(x[1], h); times[h] = (times[h] || 0) + 1; break; } catch (e) { if (k === 2) lost.push(x[1]); }
  } }));
  for (const u of urls) { const t = tries(u); if (!t.every((x) => got.has(x))) continue; have[u] = t.find((x) => got.get(x) !== "none" && times[got.get(x)] < 3) || ""; }
  fs.writeFileSync(OUT, JSON.stringify(have, null, 0).replace(/","/g, '",\n"')); const v = Object.values(have);
  console.log(`${v.length} photos asked, ${v.filter((x) => !x).length} without one, ${jobs.length + lost.length} not answered; shared pictures: ${Object.entries(times).filter((x) => x[1] > 2).map((x) => x[1]).join(", ")}`);
})();
