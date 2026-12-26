#!/usr/bin/env node
/* EBK · the facts behind Four in Common: node tools/four_facts.cjs [nfl|nba|mlb|nhl]  ->  data/four/facts/<sport>.json
 * For every well known player (the pool, see build_four_boards.cjs): clubs, awards, draft place, birthplace and college from a
 * second source: ESPN for the NFL and NBA, statsapi.mlb.com, api-web.nhle.com. Run it once a sport's season is complete
 * (--fresh reads everybody again, else only new players). Then node tools/build_four_boards.cjs. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), { pool } = require("./build_four_boards.cjs");
const DIR = path.join(ROOT, "data/four/facts"), fresh = process.argv.includes("--fresh"), only = process.argv.slice(2).filter((a) => !a.startsWith("--")), wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (i === 3) throw new Error(u + " " + e.message); await wait(1000 + 2000 * i); } }
const E = "https://site.web.api.espn.com/apis/common/v3/sports/", X = "https://sports.core.api.espn.com/v2/", college = {};
async function espn(kind, id) {
  const [bio, me] = await Promise.all([get(E + kind + "/athletes/" + id + "/bio"), get(X + "sports/" + kind.replace("/", "/leagues/") + "/athletes/" + id)]); if (!me) return null;
  const c = (/colleges\/(\d+)/.exec((me.college || {}).$ref || "") || [])[1]; if (c && !college[c]) college[c] = get(X + "colleges/" + c).then((j) => j && j.name || "");
  return { name: me.displayName, clubs: ((bio || {}).teamHistory || []).map((t) => [t.displayName, t.seasons]), awards: ((bio || {}).awards || []).map((a) => [a.name, a.seasons]), draft: me.draft ? [me.draft.year, me.draft.round, me.draft.selection] : null, born: [(me.birthPlace || {}).city || "", (me.birthPlace || {}).state || "", (me.birthPlace || {}).country || ""], college: c ? await college[c] : "" };
}
const IDS = {
  nfl: () => { const L = fs.readFileSync(path.join(ROOT, "data/raw/players.csv"), "utf8").split("\n"), h = L[0].split(","), i = h.indexOf("espn_id"), m = {}; for (const l of L) { const c = l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (c[i]) m[c[0]] = c[i].replace(/\.0$/, ""); } return (w) => m[w.id]; },
  nba: () => (w) => /^\d+/.exec(w.id) && /^\d+/.exec(w.id)[0], mlb: () => (w) => (/people\/(\d+)\//.exec(w.photo || "") || [])[1], nhl: () => (w) => (/\d+/.exec(w.id) || [])[0],
};
const READ = {
  nfl: (id) => espn("football/nfl", id), nba: (id) => espn("basketball/nba", id),
  mlb: async (id) => { const j = await get(`https://statsapi.mlb.com/api/v1/people?personIds=${id}&hydrate=awards,stats(group=%5Bhitting,pitching%5D,type=%5ByearByYear%5D)`), p = j && j.people[0]; if (!p) return null;
    const c = {}; (p.stats || []).forEach((s) => s.splits.forEach((x) => { if (x.team && (!x.sport || x.sport.id === 1)) (c[x.team.name] = c[x.team.name] || []).push(x.season); }));
    return { name: p.fullName, clubs: Object.entries(c), awards: Object.entries((p.awards || []).reduce((n, a) => { (n[a.id] = n[a.id] || []).push(a.season); return n; }, {})).filter(([k]) => /^(ALMVP|NLMVP|ALCY|NLCY|ALROY|NLROY|WSMVP|ALGG|NLGG|ALAS|NLAS|MLBHOF|WSCHAMP|ALSS|NLSS|ASMVP)$/.test(k)), born: [p.birthCity || "", p.birthStateProvince || "", p.birthCountry || ""] }; },
  nhl: async (id) => { const p = await get(`https://api-web.nhle.com/v1/player/${id}/landing`); if (!p) return null; const c = {}; (p.seasonTotals || []).filter((s) => s.leagueAbbrev === "NHL" && s.gameTypeId === 2).forEach((s) => { const n = s.teamName.default; (c[n] = c[n] || []).push(+String(s.season).slice(4)); });
    return { name: p.firstName.default + " " + p.lastName.default, clubs: Object.entries(c), awards: (p.awards || []).map((a) => [a.trophy.default, a.seasons.map((s) => +String(s.seasonId).slice(4))]), draft: p.draftDetails ? [p.draftDetails.year, p.draftDetails.round, p.draftDetails.overallPick] : null, hof: p.inHHOF ? 1 : 0, born: [(p.birthCity || {}).default || "", (p.birthStateProvince || {}).default || "", p.birthCountry || ""] }; },
};
async function one(sport) {
  const f = path.join(DIR, sport + ".json"), old = !fresh && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}, id = IDS[sport](), P = pool(sport), todo = P.filter((w) => !old[w.id]), bad = []; let n = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (todo.length) { const w = todo.shift(), k = id(w); try { const r = k && await READ[sport](k); if (r) { old[w.id] = r; n++; } else bad.push(w.name); } catch (e) { bad.push(w.name + ": " + e.message.slice(-40)); } } }));
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(f, "{\n" + Object.keys(old).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(old[k])).join(",\n") + "\n}\n"); console.log(`${sport}: ${P.length} in the pool, ${n} read, ${bad.length} without a second source${bad.length ? ": " + bad.slice(0, 12).join(", ") : ""}`);
}
(async () => { for (const s of only.length ? only : Object.keys(READ)) await one(s); })();
