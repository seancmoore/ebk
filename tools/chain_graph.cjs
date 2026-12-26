/* EBK · Teammate chain: who shared a club and a season, from our own rows (public/data players files, with the seasons before our window of the same men from
 * data/raw/career). Used by tools/chain_pairs.cjs (picks the pairs, once) and tools/build_chain.cjs (files and pages).
 * graph(league): men best known first; a link = same club, same season; a firm link = and at least one of the two played for that club alone that season
 * (two men traded for each other share both clubs and were never teammates). */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const win = {}; for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "club-eras"]) new Function("window", fs.readFileSync(path.join(ROOT, `public/js/${f}.js`), "utf8"))(win);
const LG = ["nfl", "nba", "mlb", "nhl"], NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" };
// how well known: the good seasons of a career against these marks, plus the big awards (the same idea as tools/birthdays_data.cjs)
const P = {
  nfl: { bars: [["passing_yards", 3800], ["passing_tds", 26], ["rushing_yards", 1050], ["rushing_tds", 10], ["receiving_yards", 1050], ["receiving_tds", 9], ["def_sacks", 10], ["def_interceptions", 6]], big: { "NFL MVP": 6, "Super Bowl MVP": 3, "NFL Offensive Player of the Year": 3, "NFL Defensive Player of the Year": 4, "NFL Offensive Rookie of the Year": 1, "NFL Defensive Rookie of the Year": 1 } },
  nba: { bars: [["ppg", 22], ["pts", 1700], ["rpg", 10.5], ["apg", 8]], big: { MVP: 6, "Finals MVP": 4, "Defensive Player of the Year": 3, "All-NBA 1st Team": 2, "All-NBA 2nd Team": 1, "All-NBA 3rd Team": .7, "Rookie of the Year": 1 } },
  mlb: { bars: [["hr", 32], ["rbi", 105], ["hits", 190], ["runs", 110], ["sb", 40], ["w", 18], ["k", 215], ["sv", 38]], big: { ALMVP: 5, NLMVP: 5, ALCY: 4, NLCY: 4, WSMVP: 2, MLBHOF: 8, ALAS: .4, NLAS: .4, ALROY: 1, NLROY: 1 } },
  nhl: { bars: [["g", 42], ["a", 60], ["pts", 95], ["w", 37], ["so", 8]], big: { "Hart Memorial Trophy": 5, "Conn Smythe Trophy": 3, "Art Ross Trophy": 3, "Vezina Trophy": 4, "James Norris Memorial Trophy": 4, "Calder Memorial Trophy": 1, "Ted Lindsay Award": 2, "Maurice “Rocket” Richard Trophy": 2 } },
};
function graph(l) {
  const L = win[NAME[l]], main = J(`public/data/${l === "nfl" ? "" : l + "/"}players.json`).players, ids = new Set(main.map((r) => String(r.id))), old = J(`data/raw/career/${l}.json`).players.filter((r) => ids.has(String(r.id))), M = new Map(), fact = J(`data/four/facts/${l}.json`);
  const last = Math.max(...main.map((r) => r.season)), first = Math.min(...main.map((r) => r.season));
  for (const [rows, now] of [[main, 1], [old, 0]]) for (const r of rows) {
    const id = String(r.id); let m = M.get(id); if (!m) M.set(id, m = { id, at: 0, name: r.name, pos: r.pos, hs: "", fame: 0, g: 0, y: new Map() });
    if (now && r.season >= m.at) { m.at = r.season; m.name = r.name.replace(/\s+/g, " ").trim(); m.pos = r.pos; if (r.headshot) m.hs = r.headshot; }
    if (!m.hs && r.headshot) m.hs = r.headshot; m.g += r.games || 0;
    const s = m.y.get(r.season) || new Set(); for (const t of [r.team, ...(r.teams || [])]) if (t) { const k = L.keyOf(t); if (!k || !L.name(t)) throw new Error(`${l}: unknown club ${t}, ${r.name} ${r.season}`); s.add(k); } m.y.set(r.season, s);
    const top = P[l].bars.reduce((n, b) => Math.max(n, ((r.stats || {})[b[0]] || 0) / b[1]), 0); if (top >= .8) m.fame += top * (last - r.season < 25 ? 1 : .7);
  }
  for (const id in fact) if (M.has(id)) M.get(id).fame += (fact[id].awards || []).reduce((n, [k, y]) => n + (P[l].big[k] || 0) * (l === "mlb" || l === "nhl" ? (Array.isArray(y) ? y.length : 1) : Math.max(1, String(y).split(",").length)), 0);
  const men = [...M.values()].sort((a, b) => b.fame - a.fame || b.g - a.g || (a.id < b.id ? -1 : 1)), by = new Map();
  men.forEach((m, i) => { m.i = i; m.from = Math.min(...m.y.keys()); m.to = Math.max(...m.y.keys()); m.s = new Set(); m.y.forEach((c, y) => c.forEach((k) => { const q = k + y; m.s.add(q); (by.get(q) || by.set(q, []).get(q)).push(m); })); });
  // the stays two men shared: [club, seasons, firm]
  const shared = (a, b) => { const o = new Map(); a.y.forEach((c, y) => { const d = b.y.get(y); if (d) c.forEach((k) => { if (d.has(k)) { const e = o.get(k) || [k, [], false]; e[1].push(y); if (c.size === 1 || d.size === 1) e[2] = true; o.set(k, e); } }); }); return [...o.values()].map((e) => [e[0], e[1].sort((p, q) => p - q), e[2]]); };
  const firm = (a, b) => shared(a, b).some((e) => e[2]);
  const mates = (m) => { const s = new Set(); m.s.forEach((q) => by.get(q).forEach((o) => { if (o !== m) s.add(o); })); return s; };
  // his firm mates: all of the club when he was there alone that season, else only the men who were
  const solid = (m) => { const s = new Set(); m.y.forEach((c, y) => c.forEach((k) => by.get(k + y).forEach((o) => { if (o !== m && (c.size === 1 || o.y.get(y).size === 1)) s.add(o); }))); return s; };
  // links from a man to everybody (as far as `deep`); every club season is walked once unless the links must be firm
  const reach = (m, strict, deep = 99) => {
    const D = new Map([[m, 0]]), done = new Set(); let q = [m];
    for (let d = 1; q.length && d <= deep; d++) { const n = [], put = (o) => { if (!D.has(o)) { D.set(o, d); n.push(o); } };
      for (const a of q) a.y.forEach((c, y) => c.forEach((k) => { const one = c.size === 1, key = k + y; if (done.has(key)) return; if (one || !strict) done.add(key); by.get(key).forEach((o) => { if (one || !strict || o.y.get(y).size === 1) put(o); }); }));
      q = n; }
    return D;
  };
  return { l, L, men, byId: M, by, shared, firm, mates, solid, reach, first, last, club: (k, y) => win.EBKEras.name(l, L, k, y), logo: (k) => L.logo(k) };
}
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ (jr|sr|ii|iii|iv|v)\.?$/, "").replace(/[^a-z]/g, "");
// the second source: club rosters of other sites (data/raw/numbers, tools/numbers_fetch.cjs): Basketball, Baseball and Hockey Reference; nflverse season rosters
function second(l) {
  const m = new Map(), add = (n, c, ys) => { const k = plain(n), s = m.get(k) || new Set(); ys.forEach((y) => s.add(c + y)); m.set(k, s); };
  if (l === "nfl") for (const p of Object.values(J("data/raw/numbers/nfl.json"))) for (const w of Object.values(p.w)) for (const c in w) add(p.name, c, w[c]);
  if (l !== "nfl") for (const rows of Object.values(J(`data/raw/numbers/sr_${l}.json`))) for (const r of rows) for (const [c, ys] of r[3]) add(r[1], c, ys);
  return (a, b, years) => { const p = m.get(plain(a)), q = m.get(plain(b)); return !!p && !!q && [...p].some((x) => q.has(x) && years.includes(+x.slice(-4))); };
}
module.exports = { graph, second, plain, LG, NAME, ROOT };
