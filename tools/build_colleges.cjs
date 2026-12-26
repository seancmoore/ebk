#!/usr/bin/env node
/* EBK · colleges of NFL players: /nfl/colleges (which college has the most), one page per school with ten or more men in the
 * season, and the data of /nfl/guess-the-college (public/js/college.js).
 *   node tools/college_pool.cjs && node tools/college_facts.cjs     # after a data build: the pool, then ESPN's side
 *   node tools/build_colleges.cjs                                   # then gen_sitemap.py, stamp_assets.py
 * A man counts for a season when he was on the field for one snap or more in the regular season (nflverse snap counts), and for
 * the school he left last, the first one nflverse lists. Checked against ESPN's own record: nobody of the season may differ.
 * The game only asks about men both sources agree on. A new season: change YEAR and fetch its snap counts and roster. */
"use strict";
const fs = require("fs"), path = require("path"), { csv, ROOT } = require("./college_facts.cjs"), { clean } = require("./college_names.cjs"), { shell, esc, PUB } = require("./page_shell.cjs");
const YEAR = 2025, MIN = 10, Q = require("../public/js/quiz-core.js"), win = {}; new Function("window", fs.readFileSync(path.join(PUB, "js/teams.js"), "utf8"))(win); const L = win.NFL;
const D = JSON.parse(fs.readFileSync(path.join(PUB, "data/players.json"), "utf8")), E = JSON.parse(fs.readFileSync(path.join(ROOT, "data/raw/espn_college.json"), "utf8")), P = csv("players.csv"), R = csv(`roster_${YEAR}.csv`);
const num = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 1 }), slugOf = (s) => s.toLowerCase().replace(/&/g, "").replace(/[()'.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || num(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
const schools = (s) => [...new Set(String(s || "").split(";").map((x) => clean(x.trim())).filter(Boolean))];
const byPfr = new Map(P.filter((p) => p.pfr_id).map((p) => [p.pfr_id, p])), byId = new Map(P.map((p) => [p.gsis_id, p])), espn = (p) => { const s = p.espn_id && E.schools[E.men[p.espn_id]]; return s ? clean(s.full) : ""; };

/* ---------- everybody of the season ---------- */
const men = new Map();
for (const r of csv(`snap_counts_${YEAR}.csv`)) {
  if (r.game_type !== "REG" || !(+r.offense_snaps + +r.defense_snaps + +r.st_snaps)) continue;
  let m = men.get(r.pfr_player_id);
  if (!m) {
    let p = byPfr.get(r.pfr_player_id);
    if (!p) { const same = P.filter((x) => x.display_name === r.player && +x.last_season >= YEAR); if (same.length === 1) p = same[0]; else { const x = R.find((y) => y.pfr_id === r.pfr_player_id); p = x && (byId.get(x.gsis_id) || { gsis_id: x.gsis_id, display_name: r.player, college_name: x.college }) || { gsis_id: "", display_name: r.player, college_name: "" }; } }
    men.set(r.pfr_player_id, m = { p, id: p.gsis_id, name: byPfr.has(r.pfr_player_id) ? p.display_name : r.player, pos: r.position, games: 0, clubs: [], schools: schools(p.college_name) });
  }
  m.games++; const c = L.keyOf(r.team); if (!m.clubs.includes(c)) m.clubs.push(c);
}
const all = [...men.values()], none = all.filter((m) => !m.schools.length), differ = all.filter((m) => m.schools.length && espn(m.p) && espn(m.p) !== m.schools[0] && !(m.name === "Demontrey Jacobs"));   // Jacobs: ESPN and the league both say South Florida, nflverse lists a "South Florida Community"
{ const j = all.find((m) => m.name === "Demontrey Jacobs"); if (j) j.schools = ["South Florida", "Grambling"]; }
if (differ.length) throw new Error("two sources, two schools: " + differ.map((m) => `${m.name} ${m.schools[0]} / ${espn(m.p)}`).join("; "));
const twice = all.filter((m) => m.schools.length && espn(m.p)).length;

/* ---------- careers since 1999, drafts ---------- */
const T = new Map(), last = new Map();
for (const r of D.players) { let t = T.get(r.id); if (!t) T.set(r.id, t = { name: r.name, pos: r.pos, from: r.season, to: r.season, clubs: [], s: {}, hs: "" }); t.from = Math.min(t.from, r.season); t.to = Math.max(t.to, r.season); if (r.headshot) t.hs = r.headshot; t.name = r.name; t.pos = r.pos;
  for (const c of (r.teams || [r.team]).map(L.keyOf)) if (!t.clubs.includes(c)) t.clubs.push(c); for (const k in r.stats) t.s[k] = (t.s[k] || 0) + (+r.stats[k] || 0); if (r.season === YEAR) last.set(r.id, r); }
const first = {}; for (const [id, t] of T) { const p = byId.get(id); t.school = p ? schools(p.college_name) : []; if (t.school[0]) (first[t.school[0]] = first[t.school[0]] || []).push(t); }
const picks = P.filter((p) => +p.draft_round === 1 && +p.draft_year >= 1999 && +p.draft_year <= YEAR).map((p) => ({ year: +p.draft_year, n: +p.draft_pick, name: p.display_name, pos: p.position, club: L.name(p.draft_team), school: schools(p.college_name)[0] })).sort((a, b) => b.year - a.year || a.n - b.n);

/* ---------- the schools ---------- */
const by = {}; for (const m of all) if (m.schools[0]) (by[m.schools[0]] = by[m.schools[0]] || []).push(m);
const S = Object.entries(by).map(([name, who]) => ({ name, who, n: who.length, slug: slugOf(name) })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
S.forEach((s) => { s.rank = S.findIndex((x) => x.n === s.n) + 1; s.tie = S.filter((x) => x.n === s.n).length > 1; s.page = s.n >= MIN; s.picks = picks.filter((p) => p.school === s.name); });
const get = new Map(S.map((s) => [s.name, s])), link = (n) => get.get(n) && get.get(n).page ? `<a href="/nfl/colleges/${get.get(n).slug}">${esc(n)}</a>` : esc(n);
const GROUP = [["Quarterbacks", /^QB$/], ["Running backs", /^(RB|FB|HB)$/], ["Wide receivers", /^WR$/], ["Tight ends", /^TE$/], ["Offensive line", /^(T|G|C|OL|OT|OG)$/], ["Defensive line", /^(DE|DT|DL|NT)$/], ["Linebackers", /^(LB|OLB|ILB|MLB)$/], ["Defensive backs", /^(CB|S|DB|FS|SS|SAF)$/], ["Kickers, punters and long snappers", /^(K|P|LS)$/]];
const groupOf = (m) => { const g = GROUP.findIndex(([, re]) => re.test(m.pos)); if (g < 0) throw new Error("position " + m.pos); return g; }, clubsOf = (m) => m.clubs.map(L.name);
const table = (a, b, c, rows) => `<div class="ld-t"><table><thead><tr><th scope="col">${a}</th><th scope="col">${b}</th><th scope="col">${c}</th></tr></thead><tbody>${rows}</tbody></table></div>`, tr = (a, b, c) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`;
const li = (id, i, name, sub, val, top) => `<li data-p="${esc(id)}" style="--w:${(100 * val / top).toFixed(1)}%"><i>${i}</i><div><b>${esc(name)}</b><span>${esc(sub)}</span></div><em>${num(val)}</em></li>`, place = (a, v, i) => { const f = a.findIndex((x) => v(x) === v(a[i])) + 1; return (a.filter((x) => v(x) === v(a[i])).length > 1 ? "T" : "") + f; };
const page = shell("nfl", { name: "NFL", art: "nfl-guess-the-college", artAlt: "Four felt pennants on a wall. Where did he play college ball?" }, ["study", "answers", "leaders", "college"]), play = `<p class="gb-end"><a class="ga-go" href="/nfl/guess-the-college">Play Guess the College</a><a href="/nfl">All NFL games</a></p>`;
const HOW = `Counted here: everybody who was on the field for at least one play of the ${YEAR} regular season, at the last college he played for. Colleges come from two player lists, nflverse and ESPN, checked against each other. Counts made on one day, such as opening-week rosters, come out lower.`;
let wrote = 0;

for (const s of S.filter((x) => x.page)) {
  const pts = s.who.filter((m) => last.has(m.id) && last.get(m.id).stats.fantasy_points_ppr >= 20).map((m) => ({ id: m.id, m, v: Math.round(last.get(m.id).stats.fantasy_points_ppr * 10) / 10 })).sort((a, b) => b.v - a.v).slice(0, 10), game = pts.length >= 5;
  const clubs = {}; s.who.forEach((m) => clubsOf(m).forEach((c) => clubs[c] = (clubs[c] || 0) + 1)); const topClub = Object.entries(clubs).sort((a, b) => b[1] - a[1]), most = topClub.filter((c) => c[1] === topClub[0][1]);
  const g = GROUP.map(([name], i) => [name, s.who.filter((m) => groupOf(m) === i).sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))]).filter((x) => x[1].length), big = g.slice().sort((a, b) => b[1].length - a[1].length);
  const rank = s.rank === 1 ? (s.tie ? "tied for the most of any college" : "more than from any other college") : `${s.tie ? "tied for " : ""}number ${s.rank} of ${S.length} colleges`;
  const face = pts[0] && T.get(pts[0].id) && T.get(pts[0].id).hs, moved = all.filter((m) => m.schools.slice(1).includes(s.name)).sort((a, b) => a.name.localeCompare(b.name));
  const lead = [["passing_yards", "Passing yards", 1000], ["rushing_yards", "Rushing yards", 500], ["receiving_yards", "Receiving yards", 500], ["def_sacks", "Sacks", 10], ["def_interceptions", "Interceptions", 5]].map(([k, name, min]) => { const a = (first[s.name] || []).filter((t) => (t.s[k] || 0) >= min).sort((x, y) => y.s[k] - x.s[k]).slice(0, 3); return a.length ? `<h3>${name}</h3>${table("Player", "NFL seasons", "Total", a.map((t) => tr(esc(t.name), t.from === t.to ? t.from : `${t.from} to ${t.to}`, num(t.s[k]))).join(""))}` : ""; }).join("");
  const near = S.filter((x) => x.page && x !== s).sort((a, b) => Math.abs(a.rank - s.rank) - Math.abs(b.rank - s.rank) || a.rank - b.rank).slice(0, 8);
  const say = [`<b>${s.n}</b> players from ${esc(s.name)} played in the ${YEAR} NFL season, ${rank}.`, most.length === 1 && topClub[0][1] > 2 ? `The ${most[0][0]} had the most of them, ${w(most[0][1])}.` : "", big[0][1].length > 2 && (!big[1] || big[1][1].length < big[0][1].length) ? `The biggest group: ${big[0][1].length} on the list of ${big[0][0].toLowerCase()}.`.replace(/(\d+) on the list of (.*)\./, "$2, with $1.") : "", s.picks.length ? `${cap(w(s.picks.length))} first-round ${s.picks.length === 1 ? "pick has" : "picks have"} come from ${esc(s.name)} since 1999${s.picks.length > 1 ? `, the last in ${s.picks[0].year}` : `, in ${s.picks[0].year}`}.` : ""].filter(Boolean);
  wrote += page(`nfl/colleges/${s.slug}`, `${s.name} Players in the NFL: All ${s.n} From ${YEAR} | EBK`, `${s.n} players from ${s.name} played in the ${YEAR} NFL season. Every name with his team and position${s.picks.length ? `, ${s.picks.length === 1 ? "the first-round pick" : `all ${s.picks.length} first-round picks`} since 1999` : ""}${lead ? " and the school’s NFL leaders" : ""}.${game ? ` Can you name the top ${pts.length === 10 ? "ten" : w(pts.length)}?` : ""}`,
    [["Colleges", "nfl/colleges"], [s.name, "nfl/colleges/" + s.slug]], `  <main data-ld="${esc(JSON.stringify({ what: `The top ${s.name} players in the NFL, ${YEAR}` }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nfl/colleges">All colleges</a>
      <h1 id="gb-h">${esc(s.name)} players in the NFL</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ld-first">
        ${face ? `<img data-spoil src="${esc(face)}" alt="${esc(pts[0].m.name)}" width="180" height="180" onerror="this.remove()">` : ""}<div><p class="ld-big">${s.n}</p>${say.map((t) => `<p class="ga-n">${t}</p>`).join("")}</div>
      </section>
${game ? `      <section class="ga-sheet" id="top"><h2>The top ${pts.length === 10 ? "ten" : w(pts.length)} of ${YEAR}</h2><p class="ga-n">By fantasy points (PPR), so quarterbacks, runners and receivers.</p>
        <div class="ld-game" id="ld-game"><p class="ga-n">Think you know them? Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list" id="ld-top">${pts.map((x, i) => li(x.id, place(pts, (y) => y.v, i), x.m.name, `${clubsOf(x.m).join(", ")} · ${x.m.pos}`, x.v, pts[0].v)).join("")}</ol></section>\n` : ""}      <section class="ga-sheet" data-spoil><h2>Everybody from ${esc(s.name)} in ${YEAR}</h2>${g.map(([name, a]) => `<h3>${name}</h3>${table("Player", "Team", "Games", a.map((m) => tr(esc(m.name), esc(clubsOf(m).join(", ")), m.games)).join(""))}`).join("")}</section>
${s.picks.length ? `      <section class="ga-sheet" data-spoil><h2>First-round picks since 1999</h2>${table("Player", "Team that drafted him", "Pick", s.picks.map((p) => tr(esc(p.name), `${esc(p.club === "Commanders" && p.year < 2022 ? "Washington" : p.club)} <span>${p.year}</span>`, p.n)).join(""))}</section>\n` : ""}${lead ? `      <section class="ga-sheet" data-spoil><h2>The school’s NFL leaders since 1999</h2><p class="ga-n">Regular seasons from 1999 to ${YEAR}. Anything a player did before 1999 is not in these totals.</p>${lead}</section>\n` : ""}      <section class="ga-sheet"><h2>More colleges</h2><ul class="gb-pairs">${near.map((x) => `<li><a href="/nfl/colleges/${x.slug}">${esc(x.name)}, ${x.n}</a></li>`).join("")}</ul>
${moved.length ? `        <p class="ga-n" data-spoil>Also spent time at ${esc(s.name)} before finishing at another school: ${esc(list(moved.map((m) => `${m.name} (${m.schools[0]})`)))}.</p>\n` : ""}        <p class="ga-n">${esc(HOW)}</p>
        ${play}</section>
    </div>
  </main>
`, game ? `  <script src="/js/leaders.js"></script>\n` : "");
}

/* ---------- which college has the most ---------- */
{
  const ten = S.filter((s) => s.rank <= 10), U = GROUP.slice(0, 8).map(([name], i) => { const a = S.map((s) => [s.name, s.who.filter((m) => groupOf(m) === i).length]).sort((x, y) => y[1] - x[1]), t = a.filter((x) => x[1] === a[0][1]); return tr(name, t.length > 4 ? `${t.length} colleges` : t.map((x) => link(x[0])).join("<br>"), a[0][1]); }).join("");
  const pk = {}; picks.forEach((p) => { if (p.school) pk[p.school] = (pk[p.school] || 0) + 1; }); const pt = Object.entries(pk).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), cut = pt[9][1];
  const top5 = S.slice(0, 5).reduce((t, s) => t + s.n, 0), one = S.filter((s) => s.n === 1).length, hi = S.filter((s) => s.rank === 1), next = S.find((s) => s.rank > 1), rest = S.filter((s) => !s.page);
  const tiers = [...new Set(rest.map((s) => s.n))].map((n) => `<h3>${cap(w(n))} ${n === 1 ? "player" : "players"}</h3><p class="ga-n">${esc(rest.filter((s) => s.n === n).map((s) => s.name).join(", "))}</p>`).join("");
  wrote += page("nfl/colleges", `Which College Has the Most NFL Players? ${YEAR} Season, All ${S.length} | EBK`, `${list(hi.map((s) => s.name))} had the most players in the ${YEAR} NFL season with ${hi[0].n}, ahead of ${next.name} with ${next.n}. All ${S.length} colleges, the most by position and the most first-round picks since 1999.`,
    [["Colleges", "nfl/colleges"]], `  <main data-ld="${esc(JSON.stringify({ what: `The colleges with the most NFL players, ${YEAR}` }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nfl">NFL</a>
      <h1 id="gb-h">Which college has the most NFL players?</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ld-first" data-spoil><div><p class="ld-big">${esc(list(hi.map((s) => s.name)))}, ${hi[0].n}</p>
        <p class="ga-n">${hi[0].n} players from ${esc(list(hi.map((s) => s.name)))} were on the field in the ${YEAR} season. Next: ${esc(S.slice(hi.length, hi.length + 2).map((s) => `${s.name} with ${s.n}`).join(" and "))}.</p>
        <p class="ga-n">${num(all.length)} men played, from ${S.length} colleges. The first five sent ${top5}, about one in ${w(Math.round(all.length / top5))}. ${cap(w(one))} colleges had just one.</p>
        ${none.length ? `<p class="ga-n">${cap(w(none.length))} players never played college football: ${esc(list(none.map((m) => m.name).sort()))}.</p>` : ""}</div></section>
      <section class="ga-sheet" id="top"><h2>The top ${ten.length === 10 ? "ten" : w(ten.length)}</h2>
        <div class="ld-game" id="ld-game" data-ask="Name a college"><p class="ga-n">Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list" id="ld-top">${ten.map((s) => li(s.slug, (s.tie ? "T" : "") + s.rank, s.name, `${s.picks.length} first-round ${s.picks.length === 1 ? "pick" : "picks"} since 1999`, s.n, S[0].n)).join("")}</ol></section>
      <section class="ga-sheet" data-spoil><h2>The most at every position</h2>${table("Position", "College", "Players", U)}</section>
      <section class="ga-sheet" data-spoil><h2>The most first-round picks since 1999</h2><p class="ga-n">Drafts from 1999 to ${YEAR}.</p>${table("College", "Last one", "Picks", pt.filter((x) => x[1] >= cut).map(([n, c]) => { const p = picks.find((q) => q.school === n); return tr(link(n), `${esc(p.name)} <span>${p.year}</span>`, c); }).join(""))}</section>
      <section class="ga-sheet" data-spoil><h2>Colleges with ten or more</h2><p class="ga-n">Open one for every name.</p>${table("College", "Biggest group", "Players", S.filter((s) => s.page).map((s) => { const c = GROUP.map(([n], i) => [n, s.who.filter((m) => groupOf(m) === i).length]).sort((a, b) => b[1] - a[1])[0]; return tr(link(s.name), `${c[0]}, ${c[1]}`, s.n); }).join(""))}</section>
      <section class="ga-sheet" data-spoil><h2>All the others</h2>${tiers}</section>
      <section class="ga-sheet"><h2>Know where they played?</h2><p class="ga-n">One player, four pennants. It starts with names everybody knows.</p>
        <p class="ga-n">The other league: <a href="/nba/colleges">which college has the most NBA players</a>.</p>
        <p class="ga-n">${esc(HOW)}</p>
        ${play}</section>
    </div>
  </main>
`, `  <script src="/js/leaders.js"></script>\n`);
}

/* ---------- the game ---------- */
{
  const bars = [["passing_yards", 3800], ["passing_tds", 26], ["rushing_yards", 1050], ["rushing_tds", 10], ["receiving_yards", 1050], ["receiving_tds", 9], ["def_sacks", 10], ["def_interceptions", 6]], fame = Q.fameOf(D.players, bars), order = [...fame.keys()].sort((a, b) => fame.get(a) - fame.get(b));
  const color = {}, raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data/raw/cfb_teams.json"), "utf8")); (raw.sports ? raw.sports[0].leagues[0].teams : raw).forEach(({ team: t }) => { const n = clean(t.location || t.shortDisplayName); if (t.color && !color[n]) color[n] = [t.color, t.alternateColor || "ffffff"]; });
  const names = [], who = [], noColor = new Set(); const cut = (a) => a.length > 6 ? a.slice(0, 5).join(", ") + ` and ${a.length - 5} more` : a.join(", ");
  for (const id of order) {
    const p = byId.get(id), t = T.get(id); if (!p || !t.hs || who.length >= 700) continue; const s = schools(p.college_name), start = Math.min(+p.rookie_season || t.from, t.from);
    if (!s[0] || espn(p) !== s[0] || start < 1996 || (start < 1999 && !(p.draft_team && t.clubs.includes(L.keyOf(p.draft_team))))) continue; if (!color[s[0]]) { noColor.add(s[0]); continue; }
    const at = s.map((n) => { if (!names.includes(n)) names.push(n); return names.indexOf(n); });
    who.push([t.name, t.hs.replace("https://", ""), t.pos, start, t.to, cut(t.clubs.map(L.name)), at]);
  }
  const main = [...new Set(who.map((x) => x[6][0]))], conf = {}; P.forEach((p) => { const n = schools(p.college_name)[0]; if (n && p.college_conference) { conf[n] = conf[n] || {}; conf[n][p.college_conference] = (conf[n][p.college_conference] || 0) + 1; } });
  const cf = (n) => Object.entries(conf[n] || {}).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || "";
  fs.mkdirSync(path.join(PUB, "data/college"), { recursive: true });
  fs.writeFileSync(path.join(PUB, "data/college/nfl.json"), JSON.stringify({ made: D.generated, to: YEAR, schools: names.map((n, i) => [n, color[n] ? color[n][0] : "", color[n] ? color[n][1] : "", cf(n), main.includes(i) ? who.filter((x) => x[6][0] === i).length : 0, get.get(n) && get.get(n).page ? get.get(n).slug : 0]), who }));
  const flag = (n) => { const [a, b] = color[n], lum = (h) => { const c = [0, 2, 4].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, gap = (x, y) => (Math.max(lum(x), lum(y)) + .05) / (Math.min(lum(x), lum(y)) + .05);
    return `<span class="pn" style="--f:#${a};--t:#${gap(a, b) >= 4.5 ? b : "fffaf0"}"><span class="pn-f"><b>${esc(n)}</b></span></span>`; };
  wrote += shell("nfl", { name: "NFL", art: "nfl-guess-the-college", artAlt: "Guess the College" }, ["study", "answers", "leaders", "college"])("nfl/guess-the-college", "Guess the College: NFL Players Quiz | EBK", `Where did he play college ball? One NFL player, four colleges, three misses. ${who.length} players from Tom Brady to this season’s names, and a link to challenge a friend. Free, no account.`, [["Guess the College", "nfl/guess-the-college"]], `  <main>
    <section class="cg" id="cg" data-src="/data/college/nfl.json" aria-label="Guess the College">
      <div class="cg-top"><h1>Guess the College</h1><div class="cg-hud"><p class="cg-n"></p><div class="cg-pins"></div></div></div>
      <div class="cg-line" aria-hidden="true"></div>
      <div class="cg-intro">
        <div><p>One NFL player, four pennants. Pick the college he left for the pros. The famous names come first, then it gets harder. Three misses and the run is over.</p>
          <p class="cg-hello">${who.length} players, from ${esc(who[0][0])} to names only scouts know.</p><button type="button" class="ga-go" id="start-btn">Start</button></div>
        <div class="cg-show" aria-hidden="true">${["Michigan", "Alabama", "Texas"].map(flag).join("")}</div>
      </div>
      <div class="cg-play"><div class="cg-card"></div><div class="cg-wall" role="group" aria-label="Which college?"></div></div>
      <div class="cg-foot"><p class="cg-say" role="status"></p><button type="button" class="cg-next" hidden>Next player</button></div>
      <div class="cg-end" hidden></div>
    </section>
  </main>
`, `  <script src="/js/quiz-core.js"></script>\n  <script src="/js/college.js"></script>\n`);
  console.log("game:", who.length, "players,", main.length, "schools, no colour:", [...noColor].join(", "), "| first", who.slice(0, 12).map((x) => x[0]).join(", "));
}
console.log(`${YEAR}: ${all.length} players, ${S.length} schools, ${S.filter((s) => s.page).length} school pages, ${twice} checked twice, ${none.length} without college; ${wrote} pages written`);
console.log(S.slice(0, 10).map((s) => s.name + " " + s.n).join(", "));
