/* Which college each NBA player since 2001-02 went to, from two sources, for tools/build_colleges_nba.cjs:
 * ESPN's athlete record (school, birth date) and Basketball Reference's player index, one page per letter.
 * Cached in data/raw/nba_college.json: { men: { espnId: { name, born, school } }, schools: { id: {...} }, ref: [ { name, slug, from, to, born, schools } ] }.
 * node tools/college_facts_nba.cjs [--fresh]   (about 100 s, both sources side by side; run again to fill what failed) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data/raw/nba_college.json"), X = "https://sports.core.api.espn.com/v2/";
const have = fs.existsSync(OUT) && !process.argv.includes("--fresh") ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { men: {}, schools: {}, letters: {} };
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/nba/players.json"), "utf8")), ids = [...new Set(D.players.map((p) => String(p.id).replace(/\.0$/, "")))];
const save = () => fs.writeFileSync(OUT, JSON.stringify(have)), wait = (ms) => new Promise((r) => setTimeout(r, ms)), stop = Date.now() + 150000;
const get = async (u, as) => { for (let k = 0; k < 3; k++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(12000), headers: { "user-agent": "Mozilla/5.0" } }); if (r.status === 404) return as === "text" ? "" : {}; if (r.ok) return await r[as || "json"](); if (r.status === 429) return null; } catch (e) { /* again */ } } return null; };
const pool = async (list, f) => { const q = list.slice(); await Promise.all(Array.from({ length: 20 }, async () => { while (q.length && Date.now() < stop) await f(q.pop()); })); };
const text = (h) => h.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").trim();
async function espn() {
  await pool(ids.filter((i) => !have.men[i]), async (i) => { const j = await get(X + "sports/basketball/leagues/nba/athletes/" + i); if (j) have.men[i] = { name: j.fullName || "", born: (j.dateOfBirth || "").slice(0, 10), school: (/colleges\/(\d+)/.exec((j.college || {}).$ref || "") || [])[1] || "", draft: j.draft ? [j.draft.year, j.draft.round, j.draft.selection] : 0 }; });
  await pool([...new Set(Object.values(have.men).map((m) => m.school).filter(Boolean))].filter((c) => !have.schools[c]), async (c) => { const j = await get(X + "colleges/" + c); if (j) have.schools[c] = { name: j.shortDisplayName || j.name || "", full: j.name || "", mascot: j.mascot || "" }; });
  console.log("espn", Object.keys(have.men).length, "of", ids.length, "schools", Object.keys(have.schools).length); save();
}
async function ref() {
  for (const l of "abcdefghijklmnopqrstuvwxyz") {
    if (have.letters[l] || Date.now() > stop) continue;
    const h = await get("https://www.basketball-reference.com/players/" + l + "/", "text"); await wait(3300); if (h === null) { console.log("ref failed", l); continue; }
    have.letters[l] = h.split(/<tr\b/).filter((r) => /data-stat="player"/.test(r) && /\/players\/.\/[^"]+\.html/.test(r)).map((r) => { const c = (k) => (new RegExp('data-stat="' + k + '"[^>]*>(.*?)</t[dh]>').exec(r) || [])[1] || ""; const b = /csk="(\d{4})(\d\d)(\d\d)"/.exec((/<td[^>]*data-stat="birth_date"[^>]*>/.exec(r) || [""])[0]);
      return { name: text(c("player")).replace(/\*$/, ""), slug: /\/players\/.\/([^"]+)\.html/.exec(r)[1], from: +text(c("year_min")), to: +text(c("year_max")), born: b ? b.slice(1).join("-") : "", schools: [...c("colleges").matchAll(/<a[^>]*>(.*?)<\/a>/g)].map((m) => text(m[1])) }; });
  }
  console.log("ref letters", Object.keys(have.letters).length, "men", Object.values(have.letters).flat().length); save();
}
Promise.all([espn(), ref()]);
