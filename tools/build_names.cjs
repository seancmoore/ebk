#!/usr/bin/env node
/* EBK · Name them all: /name-them-all (public/js/name-all.js), a page per milestone at /<sport>/name-them-all/<slug>, and the lists, public/data/name-them-all/<sport>.json.
 *   node tools/build_names.cjs   # after every data build (after build_last.cjs); then page_meta, gen_sitemap, stamp_assets. -v lists every page
 * One list = everybody who had the milestone for one club since the first season we have (5 names at least), or in the whole league (112 at most). As on /last-time a
 * season split between clubs counts for neither; those men are in `s`, so the game can say why he is not on the board. The daily lists are data/name_days.json:
 * written once, never reshuffled (past days would change under people). */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { TEAM_FILE, S, FIX } = require("./milestones.cjs"), COLORS = require("../data/club_colors.json"), DAYS = path.join(__dirname, "..", "data", "name_days.json");
const MIN = 5, MOST = 112, LGS = Object.keys(S), title = (s) => s.replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase()), many = (s) => s.replace(/(rusher|receiver|passer|player|scorer|hitter|batter|winner|pitcher|shooter|goalie)$/, "$1s"), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const fits = (n) => n >= MIN && n <= MOST, conf = {}, pages = []; let bytes = 0;
for (const l of LGS) {
  const C = S[l], w = {}; for (const f of [TEAM_FILE[l], "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(w);
  const T = w[l.toUpperCase()], data = JSON.parse(fs.readFileSync(path.join(PUB, "data", l === "nfl" ? "" : l, "players.json"), "utf8")).players, now = Math.max(...data.map((p) => p.season)), split = l === "nba" || l === "nhl", lab = (y) => split ? y - 1 + "-" + String(y).slice(2) : String(y);
  const of = (p) => p.teams && p.teams.length ? [...new Set(p.teams.map(T.keyOf))] : [T.keyOf(p.team)], alive = new Set(data.filter((p) => p.season === now).flatMap(of)), clubs = T.franchises.filter((f) => alive.has(f.key)).map((f) => ({ k: f.key, n: T.name(f.key) })).sort((a, b) => a.n.localeCompare(b.n));
  if (lab(Math.min(...data.map((p) => p.season))) !== C.since) throw new Error(l + ": the data no longer starts in " + C.since);
  // 2003 to 2005, 2007; more than two runs are counted instead
  const years = (ys) => { const r = []; for (const y of ys) { const e = r[r.length - 1]; if (e && y - e[1] === 1) e[1] = y; else r.push([y, y]); } return r.length > 2 ? `${ys.length} times, ${lab(ys[0])}${split ? " to " : "-"}${lab(ys[ys.length - 1])}` : r.map((x) => x[0] === x[1] ? lab(x[0]) : x[1] - x[0] === 1 && r.length === 1 ? lab(x[0]) + " and " + lab(x[1]) : lab(x[0]) + (split ? " to " : "-") + lab(x[1])).join(", "); };
  const out = { q: {}, s: {} }, ms = C.L.map(([key, min, slug, one, unit, lead, q]) => {
    const dec = key === "ppg" || key === "rpg", v = (p) => FIX[`${l} ${key} ${p.season} ${p.name}`] || p.stats[key], all = data.filter((p) => p.stats && v(p) >= min && (!q || q(p))).sort((a, b) => a.season - b.season || v(b) - v(a) || a.name.localeCompare(b.name));
    const men = (rows, league) => { const by = new Map(); for (const p of rows) by.has(p.id) ? by.get(p.id).push(p) : by.set(p.id, [p]); return [...by.values()].map((ps) => { const b = ps.reduce((x, p) => v(p) > v(x) ? p : x), c = [...new Set(ps.flatMap(of))]; return [ps[ps.length - 1].name, years([...new Set(ps.map((p) => p.season))]), v(b).toLocaleString("en-US", dec ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : {}), ...(league ? [c.length > 2 ? c.length + " clubs" : c.map((k) => w.EBKEras.name(l, T, k, ps.find((p) => of(p).includes(k)).season)).join(", ")] : [])]; }); };
    const cells = {}, cut = {}; for (const c of clubs) { cells[c.k] = men(all.filter((p) => { const t = of(p); return t.length === 1 && t[0] === c.k; })); const on = new Set(cells[c.k].map((x) => x[0])), s = all.filter((p) => of(p).length > 1 && of(p).includes(c.k) && !on.has(p.name)); if (s.length) cut[c.k] = s.map((p) => [p.name, lab(p.season)]); }
    const league = men(all, true), n = {}; if (fits(league.length)) n.ALL = league.length; for (const c of clubs) if (fits(cells[c.k].length)) n[c.k] = cells[c.k].length;
    out.q[slug] = Object.fromEntries(Object.keys(n).map((k) => [k, k === "ALL" ? league : cells[k]])); out.s[slug] = Object.fromEntries(Object.entries(cut).filter(([k]) => n[k]));
    const page = { l, C, slug, one, unit, lead, q, clubs, cells, league, n, since: C.since, now: lab(now), all, route: `${l}/name-them-all/${slug}` }; pages.push(page); return [slug, many(one), n, unit];
  });
  // two men of one name on one list could never both be named
  for (const s in out.q) for (const k in out.q[s]) { const a = out.q[s][k].map((x) => x[0]); if (new Set(a).size !== a.length) throw new Error("one name twice: " + l + " " + s + " " + k); }
  const json = JSON.stringify(out); fs.mkdirSync(path.join(PUB, "data/name-them-all"), { recursive: true }); fs.writeFileSync(path.join(PUB, "data/name-them-all", l + ".json"), json); bytes += json.length;
  conf[l] = { name: C.name, since: C.since, v: require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8), m: ms, t: Object.fromEntries(clubs.map((c) => [c.k, [c.n, ...COLORS[l][c.n]]])) };
}
const count = (id) => { const [, l, k, s] = /^([a-z]+)-([A-Z]+)-(.+)$/.exec(id), m = conf[l].m.find((x) => x[0] === s); return m && m[2][k]; };
if (!fs.existsSync(DAYS)) {   // every other day the NFL; 6 to 14 names, no club or milestone twice in a row
  let h = 20261227; const rnd = () => (h = (h * 48271) % 2147483647) / 2147483647, pool = {}; for (const p of pages) for (const k in p.n) if (k !== "ALL" && p.n[k] >= 6 && p.n[k] <= 14) (pool[p.l] = pool[p.l] || []).push([p.slug, `${p.l}-${k}-${p.slug}`]); for (const l in pool) pool[l] = pool[l].map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const turn = ["nfl", "mlb", "nfl", "nba", "nfl", "nhl"], ids = [], last = {}; for (let i = 0; ids.length < 120; i++) { const l = turn[i % 6], a = pool[l]; if (!a.length) continue; let j = a.findIndex((x) => x[0] !== last[l]); if (j < 0) j = 0; last[l] = a[j][0]; ids.push(a.splice(j, 1)[0][1]); }
  fs.writeFileSync(DAYS, JSON.stringify({ base: "2026-12-26", ids }, null, 1) + "\n");
}
const D = JSON.parse(fs.readFileSync(DAYS, "utf8")); for (const id of D.ids) if (!count(id)) throw new Error("a daily list is gone: " + id);
const dayIds = D.ids.map((id) => { const [, l, k, s] = /^([a-z]+)-([A-Z]+)-(.+)$/.exec(id); return `${l}-${k}-${conf[l].m.findIndex((x) => x[0] === s)}`; });
const SHEETS = ["study", "answers", "leaders", "college", "numbers", "last-time", "name-all"], ART = { art: "name-them-all", artAlt: "Name them all: a hand-worked scoreboard with a slot for every name" };
const secs = (n) => Math.min(720, Math.max(90, Math.ceil(n * 15 / 30) * 30)), clock = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
// the same markup name-all.js draws, so nothing moves when it takes over
function game(only, id, h1) {
  const used = only ? { [only]: conf[only] } : conf, c = { base: D.base, days: only ? [] : dayIds, first: id, l: used };
  const [, l, k, s] = /^([a-z]+)-([A-Z]+)-(.+)$/.exec(id), C = conf[l], m = C.m.find((x) => x[0] === s), n = m[2][k], opt = (v, t, on) => `<option value="${v}"${on ? " selected" : ""}>${esc(t)}</option>`, t = secs(n);
  return `<section class="cg nt${n > 24 ? " is-many" : ""}" id="nt" aria-labelledby="nt-h">
      <div class="cg-top"><h1 id="nt-h">${esc(h1)}</h1></div>
      <div class="lt-pick">${only ? "" : `<div class="lt-lg" role="group" aria-label="League">${LGS.map((x) => `<button type="button" data-l="${x}" aria-pressed="${x === l}">${S[x].name}</button>`).join("")}</div>`}<select id="nt-m" aria-label="Milestone">${C.m.map((x) => opt(x[0], x[1][0].toUpperCase() + x[1].slice(1), x === m)).join("")}</select><select id="nt-t" aria-label="Team">${Object.keys(m[2]).sort((a, b) => (a !== "ALL") - (b !== "ALL") || C.t[a][0].localeCompare(C.t[b][0])).map((x) => opt(x, x === "ALL" ? "All " + C.name : C.t[x][0], x === k)).join("")}</select></div>
      <div class="nt-wall">
        <div class="nt-bar"><p class="nt-head"><small>${only ? "Since " + esc(C.since) : "Today’s list, since " + esc(C.since)}</small><b>${esc(k === "ALL" ? C.name : C.t[k][0])}</b><span>${esc(m[1])}</span></p>
          <p class="nt-clock" role="timer" aria-label="Time left">${[...clock(t).padStart(5, " ")].map((x) => x === ":" ? "<i>:</i>" : x === " " ? "" : `<b>${x}</b>`).join("")}</p><p class="nt-count"><b>0</b> of ${n}</p>
          <div class="nt-type"><button type="button" class="ga-go" id="start-btn">Start the clock</button></div><p class="nt-say" role="status">${n} names, ${clock(t)} on the clock. A last name is enough.</p></div>
        <div class="nt-end" hidden></div>
        <ol class="nt-slots">${"<li><span></span><i></i></li>".repeat(n)}</ol>
      </div>
      <script type="application/json" id="nt-conf">${JSON.stringify(c).replace(/</g, "\\u003c")}</script>
    </section>`;
}
const script = '  <script src="/js/name-all.js"></script>\n', RULE = "Regular season, complete seasons only. A season counts for a club when the player spent all of it there; a season split between two clubs counts for neither.", LAST = { nfl: "2025", nba: "2025-26", mlb: "2026", nhl: "2025-26" };
for (const p of pages) if (p.now !== LAST[p.l]) throw new Error("new " + p.l + " season: update LAST");
const links = (l, but) => `<ul class="lt-more">${pages.filter((p) => p.l === l && p !== but).map((p) => `<li><a href="/${p.route}">${esc(many(p.one)[0].toUpperCase() + many(p.one).slice(1))}</a></li>`).join("")}</ul>`;
let wrote = shell("nfl", { name: "Name them all", loose: true, ...ART }, SHEETS)("name-them-all", "Name Them All | EBK", "Name them all", [["Name them all", "name-them-all"]], `  <main>
    ${game("", D.ids[0], "Name them all")}
    <div class="ga-main">
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">Every slot on the board is one player. Type a last name and his board slides in. A wrong name costs nothing but time. When two players share a last name, add the first one. There is a new list every day, and ${pages.reduce((a, p) => a + Object.keys(p.n).length, 0)} to pick from in all.</p><p class="ga-n">${RULE} NFL seasons from 1999 to ${LAST.nfl}, NBA from 2001-02 to ${LAST.nba}, MLB from 1990 to ${LAST.mlb}, NHL from 1979-80 to ${LAST.nhl}.</p></section>
      <section class="ga-sheet"><h2>Pick a milestone</h2>
        ${LGS.map((l) => `<h3 class="lt-lh">${S[l].name}</h3>${links(l)}`).join("")}
        <p class="gb-end"><a class="ga-go" href="/top-ten">Name the top ten</a><a href="/last-time">When did your team last have one?</a><a href="/four-in-common">Four in Common</a><a href="/blind-resume">Blind resume</a></p></section>
    </div>
  </main>
`, script);
for (const p of pages) {
  const { l, C, one, clubs, cells, league, n } = p, N = C.name, ms = many(one), own = clubs.filter((c) => n[c.k]), order = clubs.slice().sort((a, b) => cells[b.k].length - cells[a.k].length || a.n.localeCompare(b.n)), top = order[0], most = order.filter((c) => cells[c.k].length === cells[top.k].length), first = !n.ALL || own.length > 9 ? top.k : "ALL", none = order.filter((c) => !cells[c.k].length);
  const h = own.length ? `Name every ${one} your team has had` : `Name every ${one} since ${C.since}`, what = title(one), t = [`Name Every ${what} by Team: ${N} Quiz | EBK`, `Every ${what} by Team: ${N} Quiz | EBK`, `Every ${what} by Team, a Quiz | EBK`].find((x) => x.length <= 60) || `Every ${what} by Team | EBK`;
  const desc = `${league.length} players have been ${/^(8|11|18)/.test(one) ? "an" : "a"} ${one} since ${C.since}. Name them ${own.length ? "team by team" : "all"} against the clock, then see the full ${N} list for every club. Free, no account.`;
  const lead = `${league.length} players have done it since ${C.since}. ${most.length < 4 ? `The ${esc(list(most.map((c) => c.n)))} had the most: ${cells[top.k].length}${most.length > 1 ? " each" : ""}.` : ""}${none.length ? ` The ${esc(list(none.map((c) => c.n)))} had nobody.` : ""} The names are shut away until you open a club.`;
  const names = (c) => cells[c.k].map((x) => `<li><b>${esc(x[0])}</b> ${esc(x[1])}</li>`).join("");
  wrote += shell(l, { name: N, ...ART }, SHEETS)(p.route, t, desc, [["Name them all", "name-them-all"], [ms[0].toUpperCase() + ms.slice(1), p.route]], `  <main data-ld="${esc(JSON.stringify({ what: `Every ${one} by ${N} team since ${C.since}` }))}">
    ${game(l, `${l}-${first}-${p.slug}`, h)}
    <div class="ga-main">
      <section class="ga-sheet"><h2>Every ${esc(one)} by team</h2><p class="ga-n">${lead}</p>
        ${order.filter((c) => cells[c.k].length).map((c) => `<details class="nt-club"><summary><b>${esc(c.n)}</b><span>${cells[c.k].length} ${cells[c.k].length === 1 ? "name" : "names"}</span></summary><ul>${names(c)}</ul>${n[c.k] ? `<p><a href="?q=${l}-${c.k}-${p.slug}">Play the ${esc(c.n)} list</a></p>` : ""}</details>`).join("")}
        <p class="ga-n">Through ${p.now}. ${RULE}${p.q ? " An average counts when he played at least half the season." : ""} Clubs with fewer than ${MIN} names have no board of their own.</p></section>
      <section class="ga-sheet"><h2>More to name</h2>${links(l, p)}
        <p class="gb-end"><a class="ga-go" href="/name-them-all">Today’s list</a><a href="/${l}/last/${p.slug}">The last one for every team</a><a href="/${l}/leaders/${p.lead}">The best single seasons</a><a href="/${l}/trivia">${N} trivia</a></p></section>
    </div>
  </main>
`, script);
}
console.log(`${wrote} of ${pages.length + 1} pages written; ${pages.reduce((a, p) => a + Object.keys(p.n).length, 0)} lists, data ${bytes} bytes, conf ${JSON.stringify(conf).length}`);
if (process.argv.includes("-v")) for (const p of pages) console.log(p.route, "league", p.league.length, p.n.ALL ? "(on)" : "", "clubs", Object.keys(p.n).length - (p.n.ALL ? 1 : 0));
