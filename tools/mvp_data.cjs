#!/usr/bin/env node
/* EBK · who won the MVP (NFL, NBA, MLB, NHL) and the Heisman, for the winners pages: data/mvps.json
 *   node tools/mvp_data.cjs            # from the kept copies in data/raw/mvp; what is missing there is fetched
 *   node tools/mvp_data.cjs --fresh    # after a new winner is named
 * Every winner must be the same on Wikipedia's list and on ESPN's awards feed (MLB: MLB's own award list as well). NFL winners ESPN does not
 * carry are checked against data/mvp_second.json (a source beside every row). It stops when two sources disagree and it is not a known case. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), RAW = path.join(ROOT, "data/raw/mvp"), fresh = process.argv.includes("--fresh"), UA = { "user-agent": "Mozilla/5.0 (data check)" }, NOW = new Date().getFullYear();
fs.mkdirSync(RAW, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), CORE = "https://sports.core.api.espn.com/v2/sports/";
async function get(file, url, again) { const f = path.join(RAW, file); if (!again && fs.existsSync(f)) return fs.readFileSync(f, "utf8"); for (let i = 0; ; i++) { try { const r = await fetch(url, { headers: UA }); if (r.status === 404) { fs.writeFileSync(f, "{}"); return "{}"; } if (!r.ok) throw Error(r.status); const t = await r.text(); fs.writeFileSync(f, t); await wait(60); return t; } catch (e) { if (i > 3) throw Error(url + " " + e.message); await wait(1500 * (i + 1)); } } }
async function pool(list, n, fn) { const q = list.slice(), out = []; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); out.push(await fn(x)); } })); return out; }
const txt = (h) => h.replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>/g, "").replace(/<br[^>]*>/g, " / ").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (m, c) => String.fromCodePoint(+c)).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/* every table of a page as rows of cells, rowspans and colspans filled in */
function tables(html) {
  return (html.match(/<table[\s\S]*?<\/table>/g) || []).map((t) => { const rows = [], hold = []; for (const tr of t.match(/<tr[\s\S]*?<\/tr>/g) || []) { const row = [], cells = [...tr.matchAll(/<(t[hd])([^>]*)>([\s\S]*?)<\/\1>/g)]; let c = 0, k = 0; while (k < cells.length || hold[c]) { if (hold[c]) { row[c] = hold[c].v; if (!--hold[c].n) hold[c] = 0; c++; continue; } const [, , at, inner] = cells[k++], rs = +(/rowspan="?(\d+)/.exec(at) || [0, 1])[1], cs = +(/colspan="?(\d+)/.exec(at) || [0, 1])[1], v = txt(inner); for (let j = 0; j < cs; j++) { row[c] = v; if (rs > 1) hold[c] = { v, n: rs - 1 }; c++; } } if (row.length) rows.push(row); } return rows; });
}
const LG = {
  nfl: { wiki: "AP_NFL_Most_Valuable_Player", api: "football/leagues/nfl", id: 477, from: 1957, shift: 0 },
  nba: { wiki: "NBA_Most_Valuable_Player", api: "basketball/leagues/nba", id: 33, from: 1956, shift: 1 },
  mlb: { wiki: "Major_League_Baseball_Most_Valuable_Player_Award", api: "baseball/leagues/mlb", id: 63, from: 1931, shift: 0 },
  nhl: { wiki: "Hart_Memorial_Trophy", api: "hockey/leagues/nhl", id: 112, from: 1924, shift: 1 },
  cfb: { wiki: "List_of_Heisman_Trophy_winners", api: "football/leagues/college-football", id: 9, from: 1935, shift: 0 } };
const CLEAN = (s) => s.replace(/\([^)]*\)/g, "").replace(/[*^†‡§#+~]/g, "").replace(/\s+/g, " ").trim(), key = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii)\b\.?/g, "").replace(/[^a-z]/g, "");
/* the winners on Wikipedia's list: [season, league or "", name, club, position, class] */
const WIKI = {
  nfl: (t) => t.find((x) => x[0][0] === "Season" && /Votes/.test(x[0].join())).slice(1).map((r) => [+r[0].slice(0, 4), "", r[1], r[3], r[2], ""]),
  nba: (t) => t.find((x) => x[0][0] === "Season" && x[0][3] === "Nationality").slice(1).map((r) => [+r[0].slice(0, 4) + 1, "", r[1], r[4], r[2], ""]),
  mlb: (t) => t.find((x) => /American League winner/.test(x[0].join()) && x.length > 60).slice(1).filter((r) => /^\d{4}/.test(r[0])).flatMap((r) => [[+r[0].slice(0, 4), "AL", r[1], r[2], r[3], ""], [+r[0].slice(0, 4), "NL", r[4], r[5], r[6], ""]]),
  nhl: (t) => t.find((x) => x[0][0] === "Season" && x[0][2] === "Position").slice(1).filter((r) => /^\d{4}/.test(r[0])).map((r) => [+r[0].slice(0, 4) + 1, "", r[1], r[3], r[2], ""]),
  cfb: (t) => t.find((x) => x[0][0] === "Year" && /Points/.test(x[0].join())).slice(1).map((r) => [+r[0].slice(0, 4), "", r[2], r[3], r[4], r[7]]) };
const KNOWN = fs.existsSync(path.join(ROOT, "data/mvp_second.json")) ? require("../data/mvp_second.json") : { same: {}, winners: {} };
async function winners() {
  const out = {}, stop = [];
  for (const [k, L] of Object.entries(LG)) {
    const rows = WIKI[k](tables(await get(k + "_wiki.html", "https://en.wikipedia.org/w/index.php?action=render&title=" + L.wiki, fresh))).flatMap((r) => r[2].split(" / ").map((n, i, a) => [r[0], r[1], CLEAN(n), CLEAN(a.length > 1 && r[3].includes(" / ") ? r[3].split(" / ")[i] : r[3]), CLEAN(a.length > 1 && r[4].includes(" / ") ? r[4].split(" / ")[i] : r[4]), r[5]])).filter((r, i, a) => a.findIndex((x) => x[0] === r[0] && x[1] === r[1] && x[2] === r[2]) === i && r[2] && !/not awarded|no award|lockout|vacated by|cancel/i.test(r[2]));
    const espn = {}, clubs = {}; for (let y = L.from; y <= NOW; y++) { const j = JSON.parse(await get(`${k}_${y}.json`, CORE + L.api + `/seasons/${y}/awards/${L.id}`, fresh && y >= NOW - 1)); espn[y] = (j.winners || []).map((w) => ({ id: (/athletes\/(\d+)/.exec(w.athlete?.$ref || "") || [])[1], ref: w.athlete?.$ref })); }
    const ids = [...new Map(Object.values(espn).flat().filter((x) => x.id).map((x) => [x.id, x.ref])).entries()], name = {};
    await pool(ids, 6, async ([id, ref]) => { const j = JSON.parse(await get(`${k}_a${id}.json`, ref.replace("http:", "https:"))); name[id] = j.displayName || j.fullName || ""; });
    out[k] = rows.map((r) => { const e = (espn[r[0]] || []).find((x) => key(name[x.id] || "") === key(r[2]) || KNOWN.same[k + "|" + r[2]] === name[x.id]), other = KNOWN.winners[k + "|" + r[0]]; if (!e && !(other && other.name === r[2])) stop.push(`${k} ${r[0]} ${r[1]} ${r[2]}: ESPN has ${(espn[r[0]] || []).map((x) => name[x.id]).join(", ") || "nobody"}`); return { y: r[0], lg: r[1], name: r[2], club: r[3], pos: r[4], cls: r[5], id: e ? e.id : null }; });
    for (const y in espn) { const n = out[k].filter((r) => r.y === +y).length; if (espn[y].length && espn[y].length !== n) stop.push(`${k} ${y}: Wikipedia ${n}, ESPN ${espn[y].length} (${espn[y].map((x) => name[x.id])})`); }
  }
  return { out, stop };
}
/* the season behind each award: careers from ESPN and a second source (tools/versus_fetch.cjs keeps them in data/raw/versus) */
const NAME = { "nba|Lew Alcindor": "Kareem Abdul-Jabbar", "nhl|Alexander Ovechkin": "Alex Ovechkin", "nhl|Aurele Joliat": "Aurel Joliat", "nhl|Tommy Anderson": "Tom Anderson", "nfl|Y. A. Tittle": "Y.A. Tittle", "nfl|O. J. Simpson": "O.J. Simpson" }, full = (l, n) => NAME[l + "|" + n] || n;
const JOB = (l, r) => l === "nba" ? "NBA" : l === "mlb" ? (/HP|^P\b|pitcher/i.test(r.pos) && !/DH/.test(r.pos) ? "PIT" : "BAT") : l === "nhl" ? (/goal/i.test(r.pos) ? "GOL" : "FWD") : /quarterback/i.test(r.pos) ? "QB" : /running|fullback|halfback/i.test(r.pos) ? "RB" : "";
// Stats Crew for a man ESPN has no page of (F.crew asks ESPN's page for his years first)
const CREW = { "Norm Van Brocklin": "vanbrnor001" };
async function crew(F, n) {
  const f = path.join(F.OUT, `src-nfl-${F.slug(n)}.html`); if (fs.existsSync(f)) return; const w = F.slug(n).split("-"), base = w[w.length - 1].slice(0, 5) + w[0].slice(0, 3);
  for (const x of CREW[n] ? [CREW[n]] : ["001", "002", "003", "004"].map((i) => base + i)) { const h = await (await fetch("https://www.statscrew.com/football/stats/p-" + x, { headers: UA })).text().catch(() => ""); await wait(2000); if (h.includes(n) && /Passing|Rushing/.test(h)) return fs.writeFileSync(f, h); }
  throw new Error("no Stats Crew page: " + n);
}
async function careers(W, only) {
  const F = require("./versus_fetch.cjs"); fs.mkdirSync(F.OUT, { recursive: true });
  await Promise.all(["nfl", "nba", "mlb", "nhl"].filter((l) => !only.length || only.includes(l)).map(async (l) => {
    const men = new Map(); for (const r of W[l]) { const n = full(l, r.name), j = JOB(l, r); if (j && !men.has(n)) men.set(n, [j, r.id]); }
    let ok = 0; const bad = [];
    await pool([...men], l === "mlb" || l === "nhl" ? 4 : 1, async ([n, [job, id]]) => {
      const k = l + "|" + n, had = F.FIX[k]; if (!had && id) F.FIX[k] = { espn: id }; let e1 = "";
      try { await F.espn(l, job, n); } catch (e) { delete F.FIX[k]; try { await F.espn(l, job, n); } catch (x) { e1 = "no ESPN page: " + n; } } if (had) F.FIX[k] = had; else delete F.FIX[k];
      try { await (l === "nba" ? F.bbref(n) : l === "mlb" ? F.mlb(job, n) : l === "nhl" ? F.nhl(job, n) : e1 ? crew(F, n) : F.crew(n)); if (!e1) ok++; else bad.push(e1); } catch (e) { bad.push(e1 + " / " + e.message.slice(0, 90)); }
    });
    console.log(l, "men", men.size, "with both sources", ok, "\n  " + bad.join("\n  "));
  }));
}
/* one season on a man's own Wikipedia page, for those ESPN has no page of */
const PAGE = {}; // league|name -> page title, from the links in the winners' table
function pageLinks(l) { const h = fs.readFileSync(path.join(RAW, l + "_wiki.html"), "utf8"); for (const m of h.matchAll(/<a [^>]*href="[^"]*?(?:\/wiki\/|\.\/)([^"#?]+)"[^>]*>([^<]+)<\/a>/g)) PAGE[l + "|" + key(m[2])] ||= decodeURIComponent(m[1]); }
const WANT = { QB: [["yds", /Pass.*\/Yds$/], ["td", /Pass.*\/TD$/], ["int", /Pass.*\/Int$/i]], RB: [["yds", /Rush.*\/Yds$/], ["td", /Rush.*\/TD$/]], NBA: [["pts", /PPG$/], ["reb", /RPG$/], ["ast", /APG$/]], FWD: [["go", /(^|\/)G$/], ["a", /(^|\/)A$/], ["pts", /(^|\/)P(ts|TS)?$/]], GOL: [["w", /\/W$/], ["ga", /\/GA$/], ["so", /\/SO$/]] };
async function wikiRow(l, job, r) {
  if (!Object.keys(PAGE).some((k) => k.startsWith(l + "|"))) pageLinks(l);
  const page = PAGE[l + "|" + key(r.name)]; if (!page) return null;
  const T = tables(await get("page_" + page.replace(/[^\w]+/g, "_") + ".html", "https://en.wikipedia.org/w/index.php?action=render&title=" + encodeURIComponent(page)));
  const yr = l === "nfl" ? [String(r.y)] : [`${r.y - 1}–${String(r.y).slice(2)}`, `${r.y - 1}–${r.y}`, `${r.y - 1}-${String(r.y).slice(2)}`];
  for (const t of T) {
    const hd = t.findIndex((x) => /^(Season|Year)$/.test(x[0])); if (hd < 0 || t.length < 4) continue; const two = t[hd + 1] && /^(Season|Year)$/.test(t[hd + 1][0]), lab = t[hd].map((c, i) => { const up = two ? c : hd > 0 ? t[hd - 1][i] || "" : "", low = two ? t[hd + 1][i] : c; return up.replace(/.*>/, "") + "/" + low.replace(/.*>/, ""); });
    const rows = t.filter((x) => yr.includes(x[0].replace(/[*†‡]/g, "").trim()) && (l !== "nhl" || x.includes("NHL"))); if (!rows.length) continue;
    const ix = WANT[job].map(([, re]) => lab.findIndex((x) => re.test(x))); if (ix.some((i) => i < 0)) continue;
    return Object.fromEntries(WANT[job].map(([k], q) => [k, rows.reduce((a, x) => a + +String(x[ix[q]]).replace(/[^\d.]/g, ""), 0)]));
  }
  return null;
}
/* the line of the season: what is shown, each figure the same in both sources */
async function lines(W) {
  const V = require("./versus_data.cjs"), stop = []; let two = 0, one = 0;
  for (const l of ["nfl", "nba", "mlb", "nhl"]) for (const r of W[l]) {
    const job = JOB(l, r), name = full(l, r.name), slug = require("./versus_fetch.cjs").slug; if (!job) continue; const cols = V.C[job].map((c) => c[0]), rd = (f) => JSON.parse(V.rd(f)), O = (x) => x && Object.fromEntries(cols.map((c, i) => [c, x.v[i]]));
    let e = null, b = null, id = ""; try { const j = rd(`espn-${l}-${slug(name)}.json`); id = j.id; e = O(V.espnRows(l, job, j)[r.y]); } catch (x) {} try { b = O(V.second(l, job, name, { id })[r.y]); } catch (x) {}
    const tag = `${l} ${r.y} ${name}`, own = KNOWN.lines?.[`${l}|${r.y}|${r.name}`]; if (own && own.set) { r.job = job; r.v = { ...(b || {}), ...own.set }; r.full = name; one++; continue; } if (!b) { stop.push(tag + ": no second source"); continue; }
    const SHOW = { QB: ["yds", "td", "int"], RB: ["yds", "td"], NBA: ["g", "pts", "reb", "ast"], BAT: ["ab", "h", "hr", "rbi", "sb"], PIT: ["w", "l", "ip", "er", "k", "sv"], FWD: ["go", "a", "pts"], GOL: ["w", "ga", "so"] }[job];
    const bad = e ? SHOW.filter((k) => e[k] !== b[k]) : ["all"], known = KNOWN.lines?.[l + "|" + r.y + "|" + r.name]; let src = "ESPN";
    if (bad.length) { // a third look, at his own Wikipedia page: two of the three must agree
      const w = await wikiRow(l, job, r).catch(() => null), per = (o) => l === "nba" ? { pts: o.pts / o.g, reb: o.reb / o.g, ast: o.ast / o.g } : o, off = (o) => Object.keys(w).filter((k) => Math.abs(w[k] - per(o)[k]) > (l === "nba" ? 0.0501 : 0));
      if (w && !off(b).length) src = "Wikipedia"; else if (w && e && !off(e).length) { b = e; src = "Wikipedia"; } else if (known) src = "known";
      else { stop.push(`${tag}: ${bad.map((k) => k === "all" ? "no ESPN" : `${k} ESPN ${e[k]}, 2nd ${b[k]}`).join(", ")}; Wikipedia ${JSON.stringify(w)}, 2nd ${JSON.stringify(b)}`); continue; } }
    const v = { ...(e || {}), ...Object.fromEntries(Object.entries(b).filter(([, x]) => x != null)), ...(KNOWN.lines?.[l + "|" + r.y + "|" + r.name]?.set || {}) }; r.job = job; r.v = v; r.full = name; src === "ESPN" ? two++ : one++;
  }
  return { stop, two, one };
}
module.exports = { LG, get, tables, txt, pool, RAW, CORE, fresh, NOW, winners, JOB, full, key };
if (require.main === module) (async () => {
  const { out, stop } = await winners(); for (const k in out) console.log(k, out[k].length, "winners,", new Set(out[k].map((r) => r.name)).size, "men,", out[k][0].y, "to", out[k][out[k].length - 1].y);
  console.log(stop.length + " to look at\n" + stop.join("\n")); fs.writeFileSync(path.join(RAW, "winners.json"), JSON.stringify(out));
  if (process.argv.includes("--careers")) await careers(out, process.argv.slice(2).filter((a) => !a.startsWith("-")));
  const L = await lines(out); console.log(`lines: ${L.two} ESPN + second source, ${L.one} second source + Wikipedia, stopped ${L.stop.length}\n` + L.stop.join("\n"));
  fs.writeFileSync(path.join(RAW, "lines.json"), JSON.stringify(out));
  if (stop.length || L.stop.length) { console.log("data/mvps.json NOT written"); process.exit(1); }
  const KEEP = { QB: ["yds", "td", "int"], RB: ["yds", "td"], NBA: ["g", "pts", "reb", "ast"], BAT: ["ab", "h", "hr", "rbi", "sb"], PIT: ["w", "l", "ip", "er", "k", "sv"], FWD: ["go", "a", "pts"], GOL: ["w", "ga", "so"] }, zero = [];
  const file = Object.fromEntries(Object.entries(out).map(([k, rs]) => [k, rs.map((r) => { const v = r.v && KEEP[r.job].map((c) => r.v[c]); if (v && !v[0] && r.job !== "GOL" || v && v.some((x) => x == null)) zero.push(`${k} ${r.y} ${r.name} ${v}`); return { y: r.y, ...(r.lg ? { lg: r.lg } : {}), name: r.name, ...(r.full && r.full !== r.name ? { now: r.full } : {}), club: r.club.replace(/ \/$/, ""), pos: r.pos, ...(r.cls ? { cls: r.cls } : {}), ...(v ? { job: r.job, v } : {}) }; })]));
  if (zero.length) { console.log("a line with nothing in it:\n" + zero.join("\n") + "\ndata/mvps.json NOT written"); process.exit(1); }
  fs.writeFileSync(path.join(ROOT, "data/mvps.json"), JSON.stringify({ note: "Made by tools/mvp_data.cjs. v: " + JSON.stringify(KEEP) + "; ip in outs", ...file }).replace(/\{"y"/g, '\n{"y"') + "\n"); console.log("data/mvps.json written");
})();
