#!/usr/bin/env node
/* EBK · two sources for the men in data/versus_pairs.json, into data/raw/versus/ (not in git). A file that is there is kept; --fresh takes them again.
 *   node tools/versus_fetch.cjs [nfl|nba|mlb|nhl] [--fresh]
 * espn-<league>-<slug>.json  ESPN: every season table and the awards
 * src-<league>-<slug>.*      the second one: NBA Basketball Reference, MLB statsapi.mlb.com, NHL api-web.nhle.com, NFL before 1999 Stats Crew (from 1999: data/raw/stats_player_reg_*.csv) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "data/raw/versus"), SRC = require("../data/versus_pairs.json");
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const args = process.argv.slice(2), fresh = args.includes("--fresh"), only = args.filter((a) => !a.startsWith("-")), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const H = { headers: { "user-agent": "Mozilla/5.0 (compatible; stats-check)" } }, E = "https://site.web.api.espn.com/apis/";
const get = async (u, how = "json") => { let e; for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { ...H, signal: AbortSignal.timeout(40000) }); if (r.ok) return await r[how](); e = r.status; if (e === 404 || e === 403) break; if (e === 429) await sleep(15000); } catch (x) { e = x.message; } await sleep(1500); } throw new Error(u + " " + e); };
const SPORT = { nfl: "football/nfl", nba: "basketball/nba", mlb: "baseball/mlb", nhl: "hockey/nhl" };
const POS = { QB: /QB/, RB: /RB|FB/, WR: /WR/, TE: /TE/, PIT: /P$/, CLO: /P$/, GOL: /^G/, DEF: /D/ };
const FIX = require("../data/versus_pairs.json").ids || {}; // "league|name": { espn, src } where a search finds the wrong man
const need = (f) => fresh || !fs.existsSync(path.join(OUT, f)), save = (f, x) => fs.writeFileSync(path.join(OUT, f), typeof x === "string" ? x : JSON.stringify(x));
async function espn(l, job, name) {
  const f = `espn-${l}-${slug(name)}.json`; if (!need(f)) return;
  let ids = FIX[l + "|" + name]?.espn ? [FIX[l + "|" + name].espn] : null;
  if (!ids) { const s = await get(E + "search/v2?type=player&limit=20&query=" + encodeURIComponent(name)); ids = (s.results || []).flatMap((r) => r.contents || []).filter((c) => c.defaultLeagueSlug === l && slug(c.displayName) === slug(name)).map((c) => c.uid.split("a:")[1]); }
  const got = [];
  for (const id of ids) {
    const p = `${E}common/v3/sports/${SPORT[l]}/athletes/${id}`, stats = await get(p + "/stats").catch(() => null); if (!stats || !stats.categories) continue;
    const more = l === "mlb" ? await get(p + "/stats?category=" + (job === "BAT" ? "batting" : "pitching")).catch(() => null) : null, st = more && more.categories ? more : stats;
    const who = (await get(p)).athlete, bio = await get(p + "/bio").catch(() => ({}));
    got.push({ id, name: who.displayName, pos: who.position?.abbreviation, born: who.displayDOB || "", debut: who.debutYear, active: who.active, head: who.headshot?.href || "", categories: st.categories.map((c) => ({ name: c.name, names: c.names, totals: c.totals, statistics: c.statistics })), awards: bio.awards || [], clubs: (bio.teamHistory || []).map((t) => [t.displayName, t.seasons]) });
  }
  const fit = got.filter((g) => !POS[job] || POS[job].test(g.pos || "")), best = (fit.length ? fit : got).sort((a, b) => Math.max(...b.categories.map((c) => c.statistics.length)) - Math.max(...a.categories.map((c) => c.statistics.length)))[0];
  if (!best) throw new Error("no ESPN page: " + name);
  save(f, best); if (got.length > 1) console.log(name, "picked", best.id, best.pos, best.debut, "of", got.map((g) => g.id + " " + g.pos).join(", "));
}
async function bbref(name) {
  const f = `src-nba-${slug(name)}.html`; if (!need(f)) return;
  const fix = FIX["nba|" + name]?.src, w = slug(name).replace(/-(jr|sr)$/, "").split("-"), last = w.slice(1).join(""), base = last.slice(0, 5) + w[0].slice(0, 2);
  for (const n of fix ? [fix] : ["01", "02", "03"].map((x) => base + x)) {
    const h = await get(`https://www.basketball-reference.com/players/${n[0]}/${n}.html`, "text").catch(() => ""); await sleep(3500);
    const t = (h.match(/<h1>\s*<span>(.*?)<\/span>/) || [])[1]; if (t && slug(t) === slug(name)) return save(f, h.replace(/<script[\s\S]*?<\/script>/g, ""));
  }
  throw new Error("no Basketball Reference page: " + name);
}
async function mlb(job, name) {
  const f = `src-mlb-${slug(name)}.json`; if (!need(f)) return;
  const fix = FIX["mlb|" + name]?.src, s = fix ? null : await get("https://statsapi.mlb.com/api/v1/people/search?names=" + encodeURIComponent(name));
  const ids = fix ? [fix] : s.people.filter((p) => slug(p.fullName) === slug(name)).map((p) => p.id), g = job === "BAT" ? "hitting" : "pitching", got = [];
  for (const id of ids) { const j = await get(`https://statsapi.mlb.com/api/v1/people/${id}/stats?stats=yearByYear,career&group=${g}&gameType=R`), aw = await get(`https://statsapi.mlb.com/api/v1/people/${id}/awards`); got.push({ id, stats: j.stats, awards: aw.awards.map((a) => [a.id, a.name, a.season]) }); }
  got.sort((a, b) => JSON.stringify(b.stats).length - JSON.stringify(a.stats).length); if (!got.length) throw new Error("no MLB page: " + name); save(f, got[0]);
}
async function nhl(job, name) {
  const f = `src-nhl-${slug(name)}.json`; if (!need(f)) return;
  const fix = FIX["nhl|" + name]?.src, s = fix ? null : await get("https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=20&q=" + encodeURIComponent(name));
  const ids = fix ? [fix] : s.filter((p) => slug(p.name) === slug(name)).map((p) => p.playerId), got = [];
  for (const id of ids) got.push(await get(`https://api-web.nhle.com/v1/player/${id}/landing`));
  const n = (j) => (j.seasonTotals || []).filter((x) => x.leagueAbbrev === "NHL").length; got.sort((a, b) => n(b) - n(a)); if (!got.length) throw new Error("no NHL page: " + name); save(f, got[0]);
}
async function crew(name) {
  const f = `src-nfl-${slug(name)}.html`; if (!need(f)) return;
  const e = JSON.parse(fs.readFileSync(path.join(OUT, `espn-nfl-${slug(name)}.json`), "utf8")); if (Math.min(...e.categories.flatMap((c) => c.statistics.map((s) => s.season.year))) >= 1999) return;
  const w = slug(name).split("-"), base = w[1].slice(0, 5) + w[0].slice(0, 3), fix = FIX["nfl|" + name]?.src;
  for (const n of fix ? [fix] : ["001", "002", "003", "004", "005"].map((x) => base + x)) { const h = await get("https://www.statscrew.com/football/stats/p-" + n, "text").catch(() => ""); await sleep(2500); if (h.includes(name) && /Rushing|Receiving|Passing/.test(h)) return save(f, h); }
  throw new Error("no Stats Crew page: " + name);
}
if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await Promise.all(["nfl", "nba", "mlb", "nhl"].filter((l) => !only.length || only.includes(l)).map(async (l) => {
    const men = new Map(); for (const [job, ps] of Object.entries(SRC[l])) for (const p of ps) for (const n of p.split("|")) men.set(n, job);
    let ok = 0, bad = 0; for (const [n, job] of men) { try { if (FIX[l + "|" + n]?.espn !== 0 /* 0 = ESPN has no page of him */) await espn(l, job, n); await (l === "nba" ? bbref(n) : l === "mlb" ? mlb(job, n) : l === "nhl" ? nhl(job, n) : crew(n)); ok++; } catch (e) { bad++; console.log(l, e.message); } }
    console.log(l, "men", ok, "failed", bad);
  }));
})();
module.exports = { slug, FIX, OUT, espn, bbref, mlb, nhl, crew }; // the last six for tools/mvp_data.cjs
