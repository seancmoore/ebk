#!/usr/bin/env node
/* EBK · who wore which number, two sources a player, cached in data/raw/numbers/ (nothing is typed in here):
 *   sr <nba|mlb|nhl>  the uniform number pages of Basketball, Baseball and Hockey Reference: number -> players, clubs, seasons (0 to 99 and 00; 3.2 s a page, as their robots.txt asks: 6 minutes a league, the three side by side)
 *   nfl               nflverse season rosters, 1920 on     nhl   the NHL's own club rosters, season by season
 *   mlb               MLB Stats API: primaryNumber and the number of each roster stay
 *   fame              Wikidata: his Wikipedia title and in how many languages he has a page (the order on the pages)
 *   wiki              after fame, nfl and sr nba: the infobox number of Wikipedia (NFL and NBA players), and who is in the Pro Football Hall of Fame
 *   wikidata          the sport numbers Wikidata gives a player, on himself or on a club stay (Wikipedia only shows the number an active player has now)
 *   hof               the uniform number on the Pro Football Hall of Fame's own page of each member
 *   colors            the clubs' two colours from ESPN (data/club_colors.json), for the drawn jerseys
 * node tools/numbers_fetch.cjs <job> [league] [--fresh]   (run again to fill what failed) */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "data/raw/numbers"), job = process.argv[2], arg = process.argv[3], fresh = process.argv.includes("--fresh");
fs.mkdirSync(DIR, { recursive: true });
const file = (f) => path.join(DIR, f), read = (f) => fs.existsSync(file(f)) && (!fresh || f === "fame.json") ? JSON.parse(fs.readFileSync(file(f), "utf8")) : {}, keep = (f, o) => fs.writeFileSync(file(f), JSON.stringify(o)), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u, o = {}) => { let why = ""; for (let k = 0; k < 3; k++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(o.ms || 20000), method: o.body ? "POST" : "GET", body: o.body, headers: { "user-agent": o.ua || "Mozilla/5.0", ...(o.headers || {}) } }); if (r.status === 404) return null; if (r.status === 429) { const s = +r.headers.get("retry-after") || 0; if (o.patient && k < 2) { await wait(Math.min(60, s || 20) * 1000); continue; } throw new Error("429"); } if (r.ok) return o.text ? await r.text() : await r.json(); why = r.status; } catch (e) { why = e.message; if (why === "429" && o.stop) throw e; } await wait(1500 * (k + 1)); } console.log("failed", why, u.slice(0, 120)); };
const pool = async (list, n, f) => { const q = list.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); };
const csvRows = (t) => { const out = []; let row = [], s = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { s += c; i++; } else q = false; } else s += c; } else if (c === '"') q = true; else if (c === ",") { row.push(s); s = ""; } else if (c === "\n") { row.push(s.replace(/\r$/, "")); out.push(row); row = []; s = ""; } else s += c; } if (s || row.length) { row.push(s); out.push(row); } const h = out.shift(); return out.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const NUMS = [...Array.from({ length: 100 }, (_, i) => String(i)), "00"], ent = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, '"');
const SITE = { nba: ["https://www.basketball-reference.com/friv/numbers.fcgi?number="], mlb: ["https://www.baseball-reference.com/friv/numbers.cgi?number="], nhl: ["https://www.hockey-reference.com/friv/numbers.cgi?number="] };
async function sr(l) {
  const have = read(`sr_${l}.json`);
  for (const n of NUMS) {
    if (have[n]) continue; const t = await get(SITE[l][0] + n, { text: true, stop: true }); await wait(3200); if (!t) { console.log(l, n, "no page"); continue; }
    const men = []; for (const m of t.matchAll(/<tr ><th scope="row"[^>]*data-append-csv="([^"]+)"[^>]*><a[^>]*>(?:<strong>)?([^<]+)(?:<\/strong>)?<\/a>([^<]*)<\/th>(.*?)<\/tr>/g)) {
      const clubs = [...m[4].matchAll(/(?:>|<br>|(?<=\)))\s*([^<>()]+) \(((?:<a[^>]*>\d\d<\/a>(?:, )?)+)\)/g)].map((c) => [ent(c[1]).trim(), [...c[2].matchAll(/year=(\d{4})/g)].map((y) => +y[1])]);
      const says = +(/data-stat="seasons"[^>]*>(\d+)/.exec(m[4]) || [])[1], got = new Set(clubs.flatMap((c) => c[1])).size; if (says && says !== got) console.log("COUNT", l, n, m[1], "the page says", says, "read", got);   // no club may be dropped
      men.push([m[1], ent(m[2]), m[3].includes("*") ? 1 : 0, clubs, +((/data-stat="WAR" csk="([-\d.]+)"/.exec(m[4]) || [])[1] || 0)]);
    }
    have[n] = men; keep(`sr_${l}.json`, have);
  }
  console.log("sr", l, Object.keys(have).length, "numbers", Object.values(have).reduce((a, b) => a + b.length, 0), "rows");
}
// soft: seasons he ended cut or on the practice squad; the file does not say if he played, so they are not counted
async function nfl() {
  const men = {}; let miss = [];
  await pool(Array.from({ length: 2025 - 1920 + 1 }, (_, i) => 1920 + i), 5, async (y) => {
    const t = await get(`https://github.com/nflverse/nflverse-data/releases/download/rosters/roster_${y}.csv`, { text: true, ms: 60000 }); if (!t) { miss.push(y); return; }
    for (const r of csvRows(t)) { const n = r.jersey_number === "" || r.jersey_number == null ? "" : String(Math.round(+r.jersey_number)); if (n === "" || n === "NaN" || /^(RET|RSR|UFA|RFA|NWT)$/.test(r.status)) continue; const k = r.gsis_id || r.pfr_id || r.full_name + "|" + r.birth_date; const p = men[k] = men[k] || { name: r.full_name, born: r.birth_date, pfr: r.pfr_id || "", pos: r.position, w: {} }; if (/^(CUT|DEV)$/.test(r.status)) { (p.soft = p.soft || []).push(y); continue; } const w = p.w[n] = p.w[n] || {}; (w[r.team] = w[r.team] || []).push(y); }
  });
  for (const p of Object.values(men)) for (const w of Object.values(p.w)) for (const t in w) w[t] = [...new Set(w[t])].sort();
  keep("nfl.json", men); console.log("nfl", Object.keys(men).length, "missing years", miss.join(" "));
}
async function nhl() {
  const have = read("nhl.json"), T = (await get("https://api.nhle.com/stats/rest/en/team")).data.map((t) => t.triCode), todo = [];
  await pool([...new Set(T)], 8, async (t) => { const s = await get(`https://api-web.nhle.com/v1/roster-season/${t}`); for (const y of s || []) if (!have[t + y]) todo.push([t, y]); });
  await pool(todo, 10, async ([t, y]) => { const j = await get(`https://api-web.nhle.com/v1/roster/${t}/${y}`); if (j) have[t + y] = ["forwards", "defensemen", "goalies"].flatMap((k) => (j[k] || []).map((p) => [p.id, `${p.firstName.default} ${p.lastName.default}`, p.sweaterNumber == null ? "" : String(p.sweaterNumber), p.birthDate || "", p.positionCode])); });
  keep("nhl.json", have); console.log("nhl club seasons", Object.keys(have).length, "of", Object.keys(have).length + todo.length - todo.filter(([t, y]) => have[t + y]).length);
}
async function mlb() {
  const have = read("mlb.json"), ids = new Set(); for (const f of fs.readdirSync(path.join(ROOT, "data/raw/mlb")).filter((f) => f.startsWith("register-people"))) { const t = fs.readFileSync(path.join(ROOT, "data/raw/mlb", f), "utf8").split("\n"), h = t[0].split(","), a = h.indexOf("key_mlbam"), b = h.indexOf("key_bbref"), c = h.indexOf("mlb_played_first"); for (const r of t.slice(1)) { const x = r.split(","); if (x[a] && x[b] && x[c]) ids.add(x[a] + "|" + x[b]); } }
  const packs = [], left = [...ids].filter((i) => !have[i.split("|")[1]]); while (left.length) packs.push(left.splice(0, 100));
  await pool(packs, 6, async (p) => { const by = new Map(p.map((i) => i.split("|"))), j = await get(`https://statsapi.mlb.com/api/v1/people?personIds=${[...by.keys()]}&hydrate=rosterEntries&fields=people,id,fullName,primaryNumber,primaryPosition,abbreviation,rosterEntries,jerseyNumber,team`, { ms: 60000 }); for (const x of (j && j.people) || []) have[by.get(String(x.id))] = [x.id, x.fullName, x.primaryNumber || "", [...new Set((x.rosterEntries || []).filter((r) => r.jerseyNumber && r.team && r.team.id >= 108 && r.team.id <= 158).map((r) => r.jerseyNumber))], (x.primaryPosition || {}).abbreviation || ""]; });
  keep("mlb.json", have); console.log("mlb", Object.keys(have).length, "with a number", Object.values(have).filter((x) => x[2] || x[3].length).length);
}
// Wikidata: id -> [English Wikipedia title, in how many languages Wikipedia has a page on him]. Ids: Pro Football, Basketball, Baseball and Hockey Reference
const UA = "trivia-number-check/1.0", WD = { nfl: "P3561", nba: "P2685", mlb: "P1825", nhl: "P3598" };
async function fame() {
  const out = read("fame.json"); await Promise.all(Object.keys(WD).filter((l) => !out[l]).map(async (l) => {
    const j = await get("https://query.wikidata.org/sparql?query=" + encodeURIComponent(`SELECT ?id ?n ?t WHERE { ?m wdt:${WD[l]} ?id; wikibase:sitelinks ?n. OPTIONAL { ?a schema:about ?m; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t. } }`), { ua: UA, ms: 90000, headers: { accept: "application/sparql-results+json" } }); if (!j) return;
    out[l] = {}; for (const b of j.results.bindings) { const i = b.id.value.replace(/^.\//, ""), n = +b.n.value; if (!out[l][i] || out[l][i][1] < n) out[l][i] = [b.t ? b.t.value : "", n]; } console.log("fame", l, Object.keys(out[l]).length); }));
  keep("fame.json", out);
}
// one question at a time with a pause: Wikipedia refuses faster readers. The best known are read first.
async function wiki() {
  const have = read("wiki.json"), F = read("fame.json"), W = "https://en.wikipedia.org/w/api.php?format=json&formatversion=2&maxlag=5&action=query&", hof = []; let c = "";
  do { const j = await get(`${W}list=categorymembers&cmtitle=Category:Pro_Football_Hall_of_Fame_inductees&cmlimit=500&cmnamespace=0${c}`, { ua: UA }); hof.push(...j.query.categorymembers.map((m) => m.title)); c = j.continue ? "&cmcontinue=" + encodeURIComponent(j.continue.cmcontinue) : ""; } while (c);
  const gsis = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/players.json"), "utf8")).players.map((p) => String(p.id))), ours = new Set(csvRows(fs.readFileSync(path.join(ROOT, "data/raw/players.csv"), "utf8")).filter((p) => gsis.has(p.gsis_id)).map((p) => p.pfr_id).filter(Boolean)), H = new Set(hof), B = new Set(Object.values(read("sr_nba.json")).flat().map((m) => m[0]));
  const want = [...Object.entries(F.nfl).filter(([i, x]) => ours.has(i) || H.has(x[0])).map(([i, x]) => ["nfl", i, ...x]), ...Object.entries(F.nba).filter(([i]) => B.has(i)).map(([i, x]) => ["nba", i, ...x])].filter((w) => w[2] && !have[w[0] + ":" + w[1]]).sort((a, b) => b[3] - a[3]), by = new Map(); for (const w of want) (by.get(w[2]) || by.set(w[2], []).get(w[2])).push(w);
  console.log("wiki: hof", hof.length, "to read", by.size); const q = [...by.keys()]; let done = 0, bad = 0;
  while (q.length) {
    const p = q.splice(0, 50), j = await get(`${W}prop=revisions&rvprop=content&rvslots=main&rvsection=0`, { ua: UA, ms: 60000, patient: 1, body: new URLSearchParams({ titles: p.join("|") }) }); await wait(2500); if (!j || !j.query) { q.push(...p); if (++bad > 12) break; continue; }
    const back = new Map((j.query.normalized || []).map((n) => [n.to, n.from]));
    for (const g of j.query.pages) { const t = back.get(g.title) || g.title, x = g.revisions ? g.revisions[0].slots.main.content : ""; if (!x) continue; const num = [...x.matchAll(/^\s*\|\s*(number|career_number|jersey_number|currentnumber|no)\s*=[ \t]*(.*)$/gim)].map((m) => m[2]).join(" , "); for (const w of by.get(t) || []) have[w[0] + ":" + w[1]] = [t, num.slice(0, 300), H.has(t) ? 1 : 0]; }
    if (++done % 10 === 0) keep("wiki.json", have);
  }
  keep("wiki.json", have); console.log("wiki", Object.keys(have).length, "with a number", Object.values(have).filter((x) => /\d/.test(x[1])).length);
}
async function wikidata() {
  const out = {}, jobs = ["nfl", "nba", "mlb"].flatMap((l) => [`p:P54 ?st. ?st pq:P1618 ?no`, `wdt:P1618 ?no`].map((w) => [l, w]));
  await pool(jobs, 3, async ([l, w]) => { const j = await get("https://query.wikidata.org/sparql?query=" + encodeURIComponent(`SELECT ?id ?no WHERE { ?m wdt:${WD[l]} ?id; ${w}. }`), { ua: UA, ms: 60000, headers: { accept: "application/sparql-results+json" } }); if (!j) throw new Error("wikidata " + l);
    for (const b of j.results.bindings) { const k = l + ":" + b.id.value.replace(/^.\//, ""), n = b.no.value.trim(); if (!/^\d{1,2}$/.test(n)) continue; const x = n === "00" ? n : String(+n); (out[k] = out[k] || []).includes(x) || out[k].push(x); } });
  keep("wikidata.json", out); console.log("wikidata", Object.keys(out).length, "players");
}
// the Pro Football Hall of Fame's own page of each member: his uniform number (old rosters often lack it)
async function hof() {
  const have = read("hof.json"), T = Object.values(read("fame.json").nfl).map((x) => x[0]), j = []; let c = "";
  do { const r = await get(`https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&list=categorymembers&cmtitle=Category:Pro_Football_Hall_of_Fame_inductees&cmlimit=500&cmnamespace=0${c}`, { ua: UA, patient: 1 }); j.push(...r.query.categorymembers.map((m) => m.title)); c = r.continue ? "&cmcontinue=" + encodeURIComponent(r.continue.cmcontinue) : ""; } while (c);
  const played = new Set(T), left = j.filter((t) => played.has(t) && !(t in have)); let n = 0;
  await pool(left, 2, async (t) => { const slug = t.replace(/ \(.*/, "").normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"), h = await get(`https://www.profootballhof.com/players/${slug}/`, { text: true }); await wait(250); const say = h ? [...h.matchAll(/uniform number/gi)].map((m) => h.slice(m.index + 14, m.index + 170).replace(/\\+u0026/g, "&").replace(/\\+u003c/g, "<").replace(/\\+u003e/g, ">").replace(/&nbsp;/g, " ").split(/<\/(?:p|span)>/)[0].replace(/<[^>]*>/g, " ")) : []; have[t] = [...new Set(say.flatMap((x) => x.match(/\b\d{1,2}\b/g) || []))]; if (++n % 40 === 0) keep("hof.json", have); });
  keep("hof.json", have); console.log("hof", Object.keys(have).length, "with a number", Object.values(have).filter((x) => x.length).length);
}
async function colors() {
  const out = {}; await Promise.all(Object.entries({ nfl: "football", nba: "basketball", mlb: "baseball", nhl: "hockey" }).map(async ([l, s]) => { const j = await get(`https://site.api.espn.com/apis/site/v2/sports/${s}/${l}/teams?limit=50`); out[l] = Object.fromEntries(j.sports[0].leagues[0].teams.map((t) => [t.team.name, ["#" + t.team.color, "#" + t.team.alternateColor]])); }));
  fs.writeFileSync(path.join(ROOT, "data/club_colors.json"), JSON.stringify(out, null, 1)); console.log("colors", Object.values(out).map((x) => Object.keys(x).length).join(" "));
}
({ sr: () => sr(arg), nfl, nhl, mlb, fame, wiki, wikidata, hof, colors }[job] || (() => console.log("which job?")))();
