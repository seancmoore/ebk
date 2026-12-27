#!/usr/bin/env node
/* EBK · the figures for /<sport>/compare: reads data/raw/versus/ (tools/versus_fetch.cjs), holds the two sources against each other season by season, and writes
 * data/versus.json (every man who passed). A man with a season the sources tell differently stays out unless data/versus_pairs.json "settled" gives the reason.
 *   node tools/versus_data.cjs [-v]     -v = every difference */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), RAW = path.join(ROOT, "data/raw/versus"), { slug } = require("./versus_fetch.cjs"), SRC = require("../data/versus_pairs.json");
const V = process.argv.includes("-v"), rd = (f) => fs.readFileSync(path.join(RAW, f), "utf8"), num = (x) => (x === undefined || x === null || x === "" || x === "-" || x === "--" ? null : +String(x).replace(/,/g, "")), LAST = { nfl: 2025, nba: 2026, mlb: 2026, nhl: 2026 };
// the columns that are added up: name, ESPN table, ESPN column, second source's column. "a/b" in ESPN: the part of "8-19"
const C = {
  QB: [["g", "passing", "gamesPlayed", ""], ["cmp", "passing", "completions", "completions"], ["att", "passing", "passingAttempts", "attempts"], ["yds", "passing", "passingYards", "passing_yards"], ["td", "passing", "passingTouchdowns", "passing_tds"], ["int", "passing", "interceptions", "passing_interceptions"], ["ry", "rushing", "rushingYards", "rushing_yards"], ["rtd", "rushing", "rushingTouchdowns", "rushing_tds"]],
  RB: [["g", "rushing", "gamesPlayed", ""], ["car", "rushing", "rushingAttempts", "carries"], ["yds", "rushing", "rushingYards", "rushing_yards"], ["td", "rushing", "rushingTouchdowns", "rushing_tds"], ["rec", "receiving", "receptions", "receptions"], ["ry", "receiving", "receivingYards", "receiving_yards"], ["rtd", "receiving", "receivingTouchdowns", "receiving_tds"]],
  WR: [["g", "receiving", "gamesPlayed", ""], ["rec", "receiving", "receptions", "receptions"], ["yds", "receiving", "receivingYards", "receiving_yards"], ["td", "receiving", "receivingTouchdowns", "receiving_tds"]],
  NBA: [["g", "averages", "gamesPlayed", "games"], ["pts", "totals", "points", "pts"], ["reb", "totals", "totalRebounds", "trb"], ["ast", "totals", "assists", "ast"], ["fgm", "totals", "fieldGoalsMade-fieldGoalsAttempted/0", "fg"], ["fga", "totals", "fieldGoalsMade-fieldGoalsAttempted/1", "fga"], ["tpm", "totals", "threePointFieldGoalsMade-threePointFieldGoalsAttempted/0", "fg3"]],
  BAT: [["g", "career-batting", "gamesPlayed", "gamesPlayed"], ["ab", "career-batting", "atBats", "atBats"], ["h", "career-batting", "hits", "hits"], ["hr", "career-batting", "homeRuns", "homeRuns"], ["rbi", "career-batting", "RBIs", "rbi"], ["r", "career-batting", "runs", "runs"], ["sb", "career-batting", "stolenBases", "stolenBases"], ["ops", "career-batting", "OPS", "ops"]],
  PIT: [["g", "pitching", "gamesPlayed", "gamesPlayed"], ["w", "pitching", "wins", "wins"], ["l", "pitching", "losses", "losses"], ["ip", "pitching", "innings", "inningsPitched"], ["er", "pitching", "earnedRuns", "earnedRuns"], ["k", "pitching", "strikeouts", "strikeOuts"], ["bb", "pitching", "walks", "baseOnBalls"], ["h", "pitching", "hits", "hits"], ["sv", "pitching", "saves", "saves"]],
  FWD: [["g", "*", "games", "gamesPlayed"], ["go", "*", "goals", "goals"], ["a", "*", "assists", "assists"], ["pts", "*", "points", "points"]],
  GOL: [["g", "goaltender", "games", "gamesPlayed"], ["w", "goaltender", "wins", "wins"], ["ga", "goaltender", "goalsAgainst", "goalsAgainst"], ["sa", "goaltender", "shotsAgainst", "shotsAgainst"], ["so", "goaltender", "shutouts", "shutouts"], ["min", "", "", "timeOnIce"]],
};
C.TE = C.WR; C.CLO = C.PIT; C.DEF = C.FWD;
const outs = (x) => { const [a, b] = String(x).split("."); return +a * 3 + +(b || 0); }, ADD = (k, xs) => (k === "ops" ? null : xs.some((x) => x === null) ? null : xs.reduce((a, b) => a + b, 0));
const csv = (() => { const by = new Map(); for (let y = 1999; y <= LAST.nfl; y++) { const L = fs.readFileSync(path.join(ROOT, `data/raw/stats_player_reg_${y}.csv`), "utf8").split(/\r?\n/), sp = (l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, "")), h = sp(L[0]); for (const l of L.slice(1)) { if (!l) continue; const r = sp(l); by.set(y + " " + r[0], Object.fromEntries(h.map((k, i) => [k, r[i]]))); } } return by; })();
const GSIS = {}; { const L = fs.readFileSync(path.join(ROOT, "data/raw/players.csv"), "utf8").split(/\r?\n/), h = L[0].split(","), i = h.indexOf("espn_id"); for (const l of L.slice(1)) { const r = (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((x) => x.replace(/,$/, "")); if (r[i]) GSIS[r[i]] = r[0]; } }
const OURS = {}; for (const l of ["nfl", "nba", "mlb", "nhl"]) for (const p of [...JSON.parse(fs.readFileSync(path.join(ROOT, "public/data", l === "nfl" ? "" : l, "players.json"), "utf8")).players]) (OURS[l] ||= new Map()).set(p.id + " " + p.season, p);
function espnRows(l, job, e) {
  const by = {}, cat = (n) => (n === "*" ? e.categories.filter((c) => c.names.includes("plusMinus")).sort((x, y) => y.statistics.length - x.statistics.length).slice(0, 1) : e.categories.filter((c) => c.name === n).slice(0, 1)); // the second table of a name is the playoffs
  C[job].forEach(([k, t, col], i) => { if (!t) return; const [cn, part] = col.split("/"); for (const c of cat(t)) { const at = c.names.indexOf(cn); const seen = new Set(); for (const s of c.statistics) { const y = s.season.year, same = y + s.teamId + s.stats.join(); if (y > LAST[l] || seen.has(same)) continue; seen.add(same); const o = (by[y] ||= { clubs: [], v: {} }), raw = part ? s.stats[at]?.split("-")[+part] : s.stats[at]; (o.v[k] ||= []).push(k === "ip" ? outs(raw) : num(raw)); const cl = s.teamSlug || ""; if (cl && !o.clubs.includes(cl)) o.clubs.push(cl); o.rows = Math.max(o.rows || 0, o.v[k].length); } } });
  const out = {}; for (const y in by) { const o = by[y]; out[y] = { clubs: o.clubs, v: C[job].map(([k]) => { const xs = o.v[k]; if (!xs) return /^(nfl)$/.test(l) ? 0 : null; if (xs.length === 1) return xs[0]; const t = Math.max(...xs); return xs.length > 2 && xs.reduce((a, b) => a + b, 0) === 2 * t ? t : ADD(k, xs); }) }; }
  return out;
}
function second(l, job, name, e) {
  const s = slug(name), cols = C[job], out = {};
  if (l === "nba") {
    const h = rd(`src-nba-${s}.html`), i = h.indexOf('id="totals_stats"'), t = h.slice(i, h.indexOf("</table>", i));
    for (const m of t.matchAll(/<tr[^>]*id="totals_stats\.(\d+)"[^>]*>([\s\S]*?)<\/tr>/g)) { const o = {}; for (const d of m[2].matchAll(/data-stat="(\w+)"[^>]*>([\s\S]*?)<\/t[dh]>/g)) o[d[1]] = d[2].replace(/<[^>]+>/g, ""); if (out[m[1]] || (o.comp_name_abbr && o.comp_name_abbr !== "NBA")) continue; out[m[1]] = { club: o.team_name_abbr, v: cols.map((c) => num(o[c[3]])) }; }
    return out;
  }
  if (l === "mlb") { const j = JSON.parse(rd(`src-mlb-${s}.json`)), y = j.stats.find((x) => x.type.displayName === "yearByYear").splits, g = {}; for (const x of y) (g[x.season] ||= []).push(x); for (const k in g) { const tot = g[k].find((x) => !x.team), xs = tot ? [tot] : g[k]; out[k] = { club: g[k].filter((x) => x.team).map((x) => x.team.name), v: cols.map(([a, , , c]) => ADD(xs.length === 1 ? "" : a, xs.map((x) => (c === "inningsPitched" ? outs(x.stat[c]) : num(x.stat[c]))))) }; } return out; }
  if (l === "nhl") { const j = JSON.parse(rd(`src-nhl-${s}.json`)), g = {}; for (const x of j.seasonTotals) if (x.leagueAbbrev === "NHL" && x.gameTypeId === 2) (g[String(x.season).slice(4)] ||= []).push(x); const sec = (t) => { const [a, b] = t.split(":"); return +a * 60 + +b; }; for (const k in g) out[k] = { club: g[k].map((x) => x.teamName.default), v: cols.map(([a, , , c]) => ADD(a, g[k].map((x) => (c === "timeOnIce" ? sec(x[c] || "0:0") : x[c] === undefined ? (c === "wins" || c === "shutouts" ? 0 : null) : x[c])))) }; return out; }
  const id = GSIS[e.id]; for (let y = 1999; y <= LAST.nfl; y++) { const r = csv.get(y + " " + id); if (r) { const o = OURS.nfl.get(id + " " + y); out[y] = { club: r.recent_team, v: cols.map((c) => { const k = { yds: c[3], td: c[3], ry: c[3], rtd: c[3], rec: c[3] }[c[0]]; return !c[3] ? (o ? o.games : null) : o && k && o.stats[k] !== undefined ? o.stats[k] : num(r[c[3]]) || 0; }) }; } }
  if (fs.existsSync(path.join(RAW, `src-nfl-${s}.html`))) {
    const T = rd(`src-nfl-${s}.html`).replace(/&nbsp;/g, " "), tab = (w) => { const m = T.split(/<table/).find((x) => T.includes(x) && new RegExp(w + ":?").test(T.slice(Math.max(0, T.indexOf(x) - 400), T.indexOf(x)).replace(/<[^>]+>/g, ""))); const g = {}; if (m) for (const r of m.split(/<tfoot/)[0].split(/(?=<td[^>]*>(?:19|20)\d\d<\/td>)/)) { const d = [...r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((x) => x[1].replace(/<[^>]+>/g, "").trim()); if (/^(19|20)\d\d$/.test(d[0]) && /^NFL /.test(d[1])) (g[d[0]] ||= []).push(d.slice(2)); } return g; };
    const P = tab("Passing"), R = tab("Rushing"), W = tab("Receiving"), at = (g, y, i) => (g[y] || []).reduce((a, r) => a + (num(r[i]) || 0), 0);
    const M = { completions: [P, 1], attempts: [P, 0], passing_yards: [P, 3], passing_tds: [P, 5], passing_interceptions: [P, 7], carries: [R, 0], rushing_yards: [R, 1], rushing_tds: [R, 4], receptions: [W, 0], receiving_yards: [W, 1], receiving_tds: [W, 4] };
    for (const y of new Set([...Object.keys(P), ...Object.keys(R), ...Object.keys(W)])) if (y < 1999) out[y] = { club: "", v: cols.map((c) => (c[3] ? at(...[M[c[3]][0], y, M[c[3]][1]]) : null)) };
  }
  return out;
}
// titles and most valuable player awards: [titles, MVP] and what the other source says
const SB = require("../data/super_bowls.json").games;
function honours(l, job, s, e, b) {
  const esp = (re) => e.awards.filter((a) => re.test(a.name)).reduce((n, a) => n + (parseInt(a.displayCount) || a.seasons.length), 0);
  if (l === "nfl") { const by = {}; for (const c of e.categories) for (const x of c.statistics) if (x.season.year <= LAST.nfl) by[x.season.year] = x.teamSlug; const won = Object.keys(by).filter((y) => SB.some((g) => +g.date.slice(0, 4) === +y + 1 && slug(g.win) === by[y])); return { titles: won, mvp: esp(/^NFL MVP$/), sbmvp: esp(/^Super Bowl MVP$/) }; }
  if (l === "nba") { const h = (rd(`src-nba-${s}.html`).match(/<ul id="bling">[\s\S]*?<\/ul>/) || [""])[0].replace(/<\/li>/g, "|").replace(/<[^>]+>/g, "").split("|").map((x) => x.trim()), n = (re) => { const x = h.find((t) => re.test(t)); return x ? (/^\d+x/.test(x) ? parseInt(x) : 1) : 0; }; return { titles: n(/NBA Champ$/), mvp: n(/^(\d+x|\d{4}-\d\d) MVP$/), espnMvp: esp(/^MVP$/), fmvp: n(/Finals MVP$/), espnF: esp(/^Finals MVP$/) }; }
  if (l === "mlb") { const a = JSON.parse(rd(`src-mlb-${s}.json`)).awards, n = (re) => new Set(a.filter((x) => re.test(x[0])).map((x) => x[2])).size; return { titles: [...new Set(a.filter((x) => x[0] === "WSCHAMP").map((x) => x[2]))], mvp: n(/^(AL|NL)MVP$/), espnMvp: esp(/^MVP$/), cy: n(/^(AL|NL|MLB|ML)?CY/), espnCy: esp(/^Cy Young$/) }; }
  const a = JSON.parse(rd(`src-nhl-${s}.json`)).awards || [], n = (t) => (a.find((x) => x.trophy.default === t) || { seasons: [] }).seasons.length; return { titles: n("Stanley Cup"), hart: n("Hart Memorial Trophy"), espnH: esp(/^Hart/), norris: n("James Norris Memorial Trophy"), espnN: esp(/Norris/), vezina: n("Vezina Trophy"), espnV: esp(/Vezina/) };
}
const MAIN = { QB: "yds", RB: "yds", WR: "yds", TE: "yds" }, out = {}, stop = [], SET = fs.existsSync(path.join(ROOT, "data/versus_settled.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "data/versus_settled.json"), "utf8")) : {}, settled = SET.figures || {}, honFix = SET.honours || {}, drop = SET.drop || {};
module.exports = { C, espnRows, second, rd, GSIS, OURS, RAW }; // for tools/mvp_data.cjs
if (require.main === module) {
let figs = 0;
for (const l of ["nfl", "nba", "mlb", "nhl"]) {
  const men = new Map(); for (const [job, ps] of Object.entries(SRC[l])) for (const p of ps) for (const n of p.split("|")) men.set(n, job);
  out[l] = {}; let ok = 0;
  for (const [name, job] of men) { if (drop[l + "|" + name]) continue; const st = settled[l + "|" + name] || {};
    const s = slug(name); let e, a, b; try { e = fs.existsSync(path.join(RAW, `espn-${l}-${s}.json`)) ? JSON.parse(rd(`espn-${l}-${s}.json`)) : { id: "", head: "", awards: [], categories: [], none: 1 }; a = espnRows(l, job, e); b = second(l, job, name, e); } catch (x) { stop.push(`${l} ${name}: ${x.message.slice(0, 120)}`); continue; }
    const diff = [], seasons = []; if (e.none) diff.push("no ESPN page");
    for (const y of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
      if (y > LAST[l]) continue; const p = a[y], q = b[y], zero = (r) => !r || r.v.every((v) => !v || v === null);
      if (!p || !q) { if (l === "nfl" && !zero(p || q) && (p || q).v.slice(1).every((v) => !v)) { /* games without a figure */ } else if (zero(p || q)) continue; else { diff.push(`${y} only in ${p ? "ESPN" : "2nd"} ${JSON.stringify((p || q).v)}`); } }
      const v = C[job].map(([k], i) => { const x = p ? p.v[i] : null, z = q ? q.v[i] : null; if (p && q && x !== null && z !== null) { figs++; if (Math.abs(x - z) > (k === "ops" ? 0.00101 : 0)) diff.push(`${y} ${k}: ESPN ${x}, 2nd ${z}`); } const own = (st.set || {})[y + "|" + k]; return own !== undefined ? own : st.pick === "espn" ? x ?? z : st.pick === "second" ? z ?? x : l === "nfl" && k === "g" ? x ?? z : z ?? x; });
      seasons.push([+y, (p && p.clubs) || [], ...v]);
    }
    if (diff.length) { if (V) console.log(l, name, job, "\n   " + diff.slice(0, 12).join("\n   ")); }
    if (diff.length && !settled[l + "|" + name]) stop.push(`${l} ${name}: ${diff.length}  ${diff.slice(0, 3).join(" · ")}`); else ok++;
    out[l][name] = { job, espn: e.id, pic: e.head, seasons, diff, hon: honours(l, job, s, e, b) };
  }
  console.log(l, "men", men.size, "clean", ok);
}
if (!stop.length) {
  // the photo: ours first, then ESPN's; the career OPS as the league counts it
  const by = {}; for (const l in OURS) { by[l] = {}; for (const p of OURS[l].values()) if (p.headshot) by[l][p.id] = p.headshot; } const mlbPic = {}; for (const u of Object.values(by.mlb)) { const m = u.match(/people\/(\d+)\//); if (m) mlbPic[m[1]] = u; }
  const file = {}, PHOTO = require("../data/versus_pairs.json").photos; for (const l in out) { file[l] = {}; for (const [name, m] of Object.entries(out[l])) { const s = slug(name), j = l === "mlb" || l === "nhl" ? JSON.parse(rd(`src-${l}-${s}.json`)) : null, id = l === "nfl" ? GSIS[m.espn] : l === "nba" ? m.espn + ".0" : l === "nhl" ? (m.job === "GOL" ? "g" : "s") + j.playerId : j.id;
    const h = { ...m.hon, titles: Array.isArray(m.hon.titles) ? m.hon.titles.length : m.hon.titles, ...(honFix[l + "|" + name] || {}) }, T = (k) => h[k] || 0;
    const car = l === "mlb" ? j.stats.find((x) => x.type.displayName === "career").splits[0].stat : null;
    file[l][name] = { j: m.job, p: (l === "mlb" ? (m.seasons.at(-1)[0] === LAST.mlb && m.pic) /* MLB took down the photos of its active men in December 2026 */ || mlbPic[id] || `https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_auto:best/v1/people/${id}/headshot/67/current` : by[l][id]) || m.pic || (j && j.headshot) || PHOTO[l + "|" + name] || "", y: m.seasons.map((x) => [x[0], ...x.slice(2)]), h: l === "nfl" ? [T("titles"), T("mvp"), T("sbmvp")] : l === "nba" ? [T("titles"), T("mvp"), T("fmvp")] : l === "mlb" ? [T("titles"), T("mvp"), T("cy")] : [T("titles"), T("hart"), T("norris"), T("vezina")], ...(m.job === "BAT" ? { o: +car.ops } : m.job === "PIT" || m.job === "CLO" ? { o: [+car.era, +car.whip] } : {}) }; } }
  fs.writeFileSync(path.join(ROOT, "data/versus.json"), JSON.stringify({ asOf: "2026-12-26", last: LAST, cols: Object.fromEntries(Object.entries(C).map(([k, c]) => [k, c.map((x) => x[0])])), men: file }).replace(/("[^"]+":\{"j")/g, "\n$1")); console.log("data/versus.json written");
}
console.log("figures compared", figs, "stopped", stop.length); fs.writeFileSync(path.join(RAW, "stop.txt"), stop.join("\n")); fs.writeFileSync(path.join(RAW, "all.json"), JSON.stringify(out));
}
