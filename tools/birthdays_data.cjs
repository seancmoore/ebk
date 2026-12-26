#!/usr/bin/env node
/* EBK · who was born on which day, for /birthday: writes data/birthdays.json. Nothing is typed in here.
 *   node tools/birthdays_fetch.cjs && node tools/birthdays_data.cjs && node tools/build_birthdays.cjs   (then page_meta, gen_sitemap, stamp_assets)
 * A player is only listed when two sources give the same full date: NFL nflverse and Wikidata (joined on the Pro Football Reference id),
 * NBA ESPN and Basketball Reference (name and date), MLB the MLB Stats API, Wikidata (MLB id) and the Lahman list: all that know him must agree, NHL the NHL and Wikidata (NHL id).
 * Order inside a league: the good seasons of a career (quiz-core.js fameOf) and the big awards in data/four/facts, then games played. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), Q = require("../public/js/quiz-core.js"), { csv } = require("./college_facts.cjs"), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const win = {}; for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "club-eras"]) new Function("window", fs.readFileSync(path.join(ROOT, `public/js/${f}.js`), "utf8"))(win);
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
// Wikidata: id to its days; one of day precision only (11), and a man with two different days there has none
const wiki = (l) => { const m = new Map(); for (const r of J(`data/raw/birthdays/wd_${l}.json`).results.bindings) { const s = m.get(r.id.value) || new Set(); s.add(r.p.value === "11" ? r.b.value.slice(0, 10) : "?"); m.set(r.id.value, s); } return (i) => { const s = m.get(String(i)); return s && s.size === 1 && !s.has("?") ? [...s][0] : ""; }; };
const P = {
  nfl: { data: "public/data/players.json", bars: [["passing_yards", 3800], ["passing_tds", 26], ["rushing_yards", 1050], ["rushing_tds", 10], ["receiving_yards", 1050], ["receiving_tds", 9], ["def_sacks", 10], ["def_interceptions", 6]], big: { "NFL MVP": 6, "Super Bowl MVP": 3, "NFL Offensive Player of the Year": 3, "NFL Defensive Player of the Year": 4, "Walter Payton NFL Man of the Year": 1, "NFL Offensive Rookie of the Year": 1, "NFL Defensive Rookie of the Year": 1 },
    two: () => { const m = new Map(csv("players.csv").map((p) => [p.gsis_id, p])), w = wiki("nfl"); return (t) => { const p = m.get(t.id) || {}; return [p.birth_date || "", p.pfr_id ? w(p.pfr_id[0] + "/" + p.pfr_id) : ""]; }; } },
  nba: { data: "public/data/nba/players.json", bars: [["ppg", 22], ["pts", 1700], ["rpg", 10.5], ["apg", 8]], big: { MVP: 6, "Finals MVP": 4, "Defensive Player of the Year": 3, "All-NBA 1st Team": 2, "All-NBA 2nd Team": 1, "All-NBA 3rd Team": .7, "Rookie of the Year": 1 },
    two: () => { const F = J("data/raw/nba_college.json"), by = new Map(); for (const r of Object.values(F.letters).flat()) (by.get(r.born) || by.set(r.born, []).get(r.born)).push(r); return (t) => { const m = F.men[t.id.replace(/\.0$/, "")] || {}, names = [fold(m.name || t.name), fold(t.name)], same = (by.get(m.born) || []).find((r) => names.includes(fold(r.name)) || names.some((n) => n.slice(-4) === fold(r.name).slice(-4) && n[0] === fold(r.name)[0])), other = Object.values(F.letters).flat().find((r) => names.includes(fold(r.name))); return [m.born || "", same ? same.born : other ? other.born : ""]; }; } },
  mlb: { data: "public/data/mlb/players.json", bars: [["hr", 32], ["rbi", 105], ["hits", 190], ["runs", 110], ["sb", 40], ["w", 18], ["k", 215], ["sv", 38]], big: { ALMVP: 5, NLMVP: 5, ALCY: 4, NLCY: 4, WSMVP: 2, MLBHOF: 8, ALAS: .4, NLAS: .4, ALROY: 1, NLROY: 1 },
    two: () => { const A = J("data/raw/birthdays/mlb.json"), w = wiki("mlb"), two = (n) => String(n).padStart(2, "0"), H = new Map(csv("mlb/People.csv").filter((p) => p.birthDay).map((p) => [p.playerID, `${p.birthYear}-${two(p.birthMonth)}-${two(p.birthDay)}`])); return (t) => [t.mlb ? (A[t.mlb] || [])[1] || "" : "", t.mlb ? w(t.mlb) : "", H.get(t.id) || ""]; } },
  nhl: { data: "public/data/nhl/players.json", bars: [["g", 42], ["a", 60], ["pts", 95], ["w", 37], ["so", 8]], big: { "Hart Memorial Trophy": 5, "Conn Smythe Trophy": 3, "Art Ross Trophy": 3, "Vezina Trophy": 4, "James Norris Memorial Trophy": 4, "Calder Memorial Trophy": 1, "Ted Lindsay Award": 2, "Maurice “Rocket” Richard Trophy": 2 },
    two: () => { const A = J("data/raw/birthdays/nhl.json"), w = wiki("nhl"); return (t) => { const i = t.id.replace(/^\D+/, ""); return [(A[i] || [])[1] || "", w(i)]; }; } },
};
const KEEP = 10, out = { asOf: new Date().toISOString().slice(0, 10), leagues: {}, days: {} };
for (const l of Object.keys(P)) {
  const C = P[l], D = J(C.data), L = win[l.toUpperCase()], T = new Map(), fact = J(`data/four/facts/${l}.json`), before = J(`data/raw/career/${l}.json`).players;
  for (const [rows, main] of [[D.players, 1], [before, 0]]) for (const r of rows) {
    const id = String(r.id); let t = T.get(id); if (!t) { if (!main) continue; T.set(id, t = { id, name: r.name, pos: r.pos, at: 0, g: 0, years: new Map(), hs: "" }); }
    if (main && r.season >= t.at) { t.at = r.season; t.name = r.name; t.pos = r.pos; if (r.headshot) t.hs = r.headshot; } if (main && !t.hs && r.headshot) t.hs = r.headshot;
    const m = /people\/(\d+)\//.exec(r.headshot || ""); if (m) t.mlb = m[1]; t.g += r.games || 0; if (!t.years.has(r.season)) t.years.set(r.season, r.teams || (r.team ? [r.team] : []));
  }
  const all = [...before, ...D.players].filter((r) => T.has(String(r.id))), last = Math.max(...D.players.map((r) => r.season)), pts = new Map();
  for (const r of all) { const top = C.bars.reduce((n, b) => Math.max(n, ((r.stats || {})[b[0]] || 0) / b[1]), 0); if (top >= .8) pts.set(String(r.id), (pts.get(String(r.id)) || 0) + top * (last - r.season < 25 ? 1 : .8)); }
  for (const id in fact) if (T.has(id)) pts.set(id, (pts.get(id) || 0) + (fact[id].awards || []).reduce((n, [k, y]) => n + (C.big[k] || 0) * (l === "mlb" || l === "nhl" ? (Array.isArray(y) ? y.length : 1) : Math.max(1, String(y).split(",").length)), 0));
  const two = C.two(), n = { players: T.size, listed: 0, one: 0, none: 0, differ: 0 }, off = [], seen = new Set();
  const list = [...T.values()].map((t) => { t.fame = pts.get(t.id) || 0; return t; }).sort((a, b) => b.fame - a.fame || b.g - a.g || (a.id < b.id ? -1 : 1));
  for (const t of list) {
    const say = two(t).filter(Boolean), a = say[0]; if (!a) { n.none++; continue; } if (say.length < 2) { n.one++; continue; } if (say.some((x) => x !== a)) { n.differ++; off.push(`${t.name} ${say.join(" ")}`); continue; }
    if (!/^(18|19|20)\d\d-\d\d-\d\d$/.test(a)) throw new Error(t.name + " " + a);
    const k = fold(t.name) + a; if (seen.has(k)) continue; seen.add(k); n.listed++;
    const yrs = [...t.years.keys()].sort((x, y) => x - y), stays = win.EBKEras.stays(l, L, yrs, t.years).map((s) => s.name);
    const at = new Map(); for (const y of yrs) for (const s of win.EBKEras.stays(l, L, [y], t.years)) at.set(s.name, (at.get(s.name) || 0) + 1); const main = [...at].sort((x, y) => y[1] - x[1])[0];
    const md = a.slice(5); ((out.days[md] = out.days[md] || {})[l] = out.days[md][l] || []).push([t.name.replace(/\s+/g, " ").trim(), t.pos, +a.slice(0, 4), yrs[0], yrs[yrs.length - 1], [...new Set(stays)], t.hs || "", Math.round(t.fame * 10) / 10, main ? main[0] : ""]);
  }
  out.leagues[l] = { ...n, first: Math.min(...D.players.map((r) => r.season)), last }; console.log(l, JSON.stringify(out.leagues[l]), "\n  best:", list.slice(0, 24).map((t) => t.name).join(", "), "\n  differ, best known:", off.slice(0, 14).join("; "));
}
for (const d of Object.values(out.days)) {
  d.n = {}; const all = Object.keys(P).flatMap((l) => (d[l] || []).map((x) => ({ l, name: x[0], y: x[2] }))).sort((x, y) => x.y - y.y), by = {}, last = (n) => fold(n.split(" ").filter((w) => !/^(jr|sr|ii|iii|iv)\.?$/i.test(w)).pop());
  const alone = (a) => a.filter((x) => x.y === a[0].y); d.old = alone(all); d.young = alone(all.slice().reverse()); for (const x of all) (by[last(x.name) + x.y] = by[last(x.name) + x.y] || []).push(x); d.same = Object.values(by).filter((a) => a.length > 1);
  for (const l in P) { d.n[l] = (d[l] || []).length; d[l] = (d[l] || []).slice(0, KEEP); }
}
fs.writeFileSync(path.join(ROOT, "data/birthdays.json"), JSON.stringify(out)); console.log(Object.keys(out.days).length, "days,", fs.statSync(path.join(ROOT, "data/birthdays.json")).size, "bytes");
for (const d of ["12-26", "02-29", "12-30", "02-17"]) for (const l in P) console.log(d, l, out.days[d].n[l], (out.days[d][l] || []).slice(0, 4).map((x) => `${x[0]} ${x[2]} ${x[7]}`).join(", "));
