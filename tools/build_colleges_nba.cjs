#!/usr/bin/env node
/* EBK · colleges of NBA players: /nba/colleges (which college has the most), one page per school with MIN or more men since
 * 2001-02, and the data and page of /nba/guess-the-college (public/js/college.js).
 *   node tools/college_facts_nba.cjs          # after a data build: ESPN and Basketball Reference, about 100 s
 *   node tools/build_colleges_nba.cjs [--dry] # then page_meta.py, gen_sitemap.py, stamp_assets.py
 * A man counts for a season when he played in one regular season game, and for the school he left last. Basketball Reference lists
 * every school in order, ESPN one: they must name the same man's school, or he stands in the short list this prints and stays out
 * of the game. A new season: YEAR. */
"use strict";
const fs = require("fs"), path = require("path"), { school, NOT, SAME } = require("./college_facts_nba_map.cjs"), { shell, esc, PUB } = require("./page_shell.cjs"), ROOT = path.join(__dirname, "..");
const YEAR = 2026, FIRST = 2002, MIN = 12, DRY = process.argv.includes("--dry"), Q = require("../public/js/quiz-core.js"), win = {};
for (const f of ["nba-teams.js", "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(win);
const L = win.NBA, ERA = Object.values(win).find((x) => x && x.stays), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), D = J("public/data/nba/players.json"), CAREER = J("data/raw/career/nba.json").players, F = J("data/raw/nba_college.json");
const lab = (y) => `${y - 1}-${String(y).slice(2)}`, NOW = lab(YEAR), num = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 1 }), slugOf = (s) => s.toLowerCase().replace(/&/g, "").replace(/[()'.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || num(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");

/* ---------- everybody since 2001-02, with his schools ---------- */
const T = new Map(), key = (r) => String(r.id).replace(/\.0$/, "");
for (const [rows, main] of [[D.players, 1], [CAREER, 0]]) for (const r of rows) {
  const id = key(r); let t = T.get(id); if (!t) { if (!main) continue; T.set(id, t = { id, name: r.name, grp: r.grp, from: r.season, to: r.season, g: 0, s: {}, years: new Map(), hs: "", now: null }); }
  if (main && r.season >= t.to) { t.to = r.season; t.grp = r.grp; t.name = r.name; } if (r.headshot && main) t.hs = r.headshot; t.from = Math.min(t.from, r.season); t.g += r.games;
  for (const k of ["pts", "reb", "ast"]) t.s[k] = (t.s[k] || 0) + (+r.stats[k] || 0); t.years.set(r.season, r.teams || [r.team]); if (main && r.season === YEAR) t.now = r;
}
const ref = Object.values(F.letters).flat().filter((r) => r.to >= FIRST), open = { "ESPN has none": [], "Basketball Reference has none": [], "two schools": [], "not found": [] }, seen = new Map(), twice = [];
for (const t of T.values()) {
  const m = F.men[t.id] || {}, e = m.school && F.schools[m.school] ? school(F.schools[m.school].full) : ""; let r;
  if (t.id in SAME) { const [n, b] = SAME[t.id].split("|"); r = ref.filter((x) => n && x.name === n && (!b || x.born === b)); }
  else { const born = (x) => x.born && x.born === m.born, names = [fold(m.name || t.name), fold(t.name)]; r = ref.filter((x) => names.includes(fold(x.name))); if (r.length !== 1) r = (r.length ? r.filter(born) : ref.filter((x) => born(x) && fold(x.name).slice(-4) === fold(t.name).slice(-4))); }
  // ESPN keeps two records of a few men: one player in the index is one man here
  if (r.length === 1) { const first = seen.get(r[0].slug); if (first) { twice.push(`${t.name} (${first.id}, ${t.id})`); if (t.now) first.now = t.now; if (t.to >= first.to) { first.name = t.name; first.grp = t.grp; first.hs = t.hs || first.hs; } first.from = Math.min(first.from, t.from); first.to = Math.max(first.to, t.to); first.g += t.g; for (const k in t.s) first.s[k] += t.s[k]; t.years.forEach((v, y) => first.years.set(y, v)); T.delete(t.id); continue; } seen.set(r[0].slug, t); }
  const b = r.length === 1 ? r[0].schools.map(school).reverse() : [], say = `${t.name} (ESPN ${e || "none"}, BR ${b.join(" < ") || "none"})`; t.schools = NOT[t.name] ? [] : b.length ? [...new Set(b)] : e ? [e] : []; t.both = !!e && b.includes(e);
  if (r.length !== 1) { if (SAME[t.id] !== "" || t.now) open["not found"].push(say); } else if (e && !b.length) open["Basketball Reference has none"].push(say); else if (!e && b.length) open["ESPN has none"].push(say); else if (e && !b.includes(e)) open["two schools"].push(say);
}
const all = [...T.values()], now = all.filter((t) => t.now), none = now.filter((t) => !t.schools.length), known = all.filter((t) => t.schools.length);
const one = now.filter((t) => t.schools.length && !t.both);

/* ---------- the schools ---------- */
const by = {}; for (const t of known) (by[t.schools[0]] = by[t.schools[0]] || []).push(t);
const S = Object.entries(by).map(([name, who]) => ({ name, who, all: who.length, now: who.filter((t) => t.now), slug: slugOf(name) })); S.forEach((s) => { s.n = s.now.length; s.page = s.all >= MIN; s.pts = who(s, "pts"); });
function who(s, k) { return s.who.reduce((a, t) => a + (t.s[k] || 0), 0); }
const rank = (k) => { const o = S.slice().sort((a, b) => b[k] - a[k] || a.name.localeCompare(b.name)); o.forEach((s) => { s[k + "R"] = o.findIndex((x) => x[k] === s[k]) + 1; s[k + "T"] = o.filter((x) => x[k] === s[k]).length > 1; }); return o; };
const N = rank("n").filter((s) => s.n), A = rank("all"), P = rank("pts"), get = new Map(S.map((s) => [s.name, s])), link = (n) => get.get(n) && get.get(n).page ? `<a href="/nba/colleges/${get.get(n).slug}">${esc(n)}</a>` : esc(n);
if (new Set(S.filter((s) => s.page).map((s) => s.slug)).size !== S.filter((s) => s.page).length) throw new Error("two schools, one address");
const GROUP = [["Guards", "G"], ["Forwards", "F"], ["Centers", "C"]]; for (const t of all) if (!GROUP.some((g) => g[1] === t.grp)) throw new Error("position " + t.name + " " + t.grp);
const place = (s, k) => s[k + "R"] === 1 ? (s[k + "T"] ? "tied for the most of any college" : "more than from any other college") : `${s[k + "T"] ? "tied for " : ""}number ${s[k + "R"]} of ${(k === "n" ? N : S).length} colleges`;
const clubs = (r) => (r.teams || [r.team]).map((c) => L.name(c)), run = (t) => t.from === t.to ? lab(t.from) : `${lab(t.from)} to ${lab(t.to)}`;
const table = (a, b, c, rows) => `<div class="ld-t"><table><thead><tr><th scope="col">${a}</th><th scope="col">${b}</th><th scope="col">${c}</th></tr></thead><tbody>${rows}</tbody></table></div>`, tr = (a, b, c) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`;
const li = (id, i, name, sub, val, top) => `<li data-p="${esc(id)}" style="--w:${(100 * val / top).toFixed(1)}%"><i>${i}</i><div><b>${esc(name)}</b><span>${esc(sub)}</span></div><em>${num(val)}</em></li>`;
const page = DRY ? () => 0 : shell("nba", { name: "NBA", art: "nba-guess-the-college", artAlt: "Four felt pennants on a wall. Where did he play college ball?" }, ["study", "answers", "leaders", "college"]);
const play = `<p class="gb-end"><a class="ga-go" href="/nba/guess-the-college">Play Guess the College</a></p>`;
const HOW = `Counted here: everybody who played in at least one regular season game, at the last college listed for him. Colleges come from two player lists, ESPN and Basketball Reference, checked against each other. The player seasons in our data start in 2001-02, so men who retired before that are missing. Counts made from them through ${NOW}.`;
// at the school, never on the floor for it: on3.com and outkick.com (Sharpe), cbssports.com one-and-done ranking (Kanter)
const NOTE = { "Kentucky": "Shaedon Sharpe and Enes Kanter Freedom are counted too. Both were at Kentucky, neither played a game for it." };
let wrote = 0;

for (const s of S.filter((x) => x.page)) {
  const top = s.who.slice().sort((a, b) => b.s.pts - a.s.pts).slice(0, 10), face = top[0].hs, moved = all.filter((t) => t.schools.slice(1).includes(s.name) && t.g >= 82).sort((a, b) => b.s.pts - a.s.pts).slice(0, 14), cur = s.now.slice().sort((a, b) => b.now.stats.ppg - a.now.stats.ppg || a.name.localeCompare(b.name));
  const board = [["reb", "Rebounds"], ["ast", "Assists"]].map(([k, name]) => `<h3>${name}</h3>${table("Player", "NBA seasons", "Career", s.who.slice().sort((a, b) => b.s[k] - a.s[k]).slice(0, 3).map((t) => tr(esc(t.name), run(t), num(t.s[k]))).join(""))}`).join("");
  const near = A.filter((x) => x.page && x !== s).sort((a, b) => Math.abs(a.allR - s.allR) - Math.abs(b.allR - s.allR) || a.allR - b.allR).slice(0, 8);
  const say = [`<b>${s.all}</b> players from ${esc(s.name)} have played in the NBA since ${lab(FIRST)}, ${place(s, "all")}.`, s.n ? `${cap(w(s.n))} of them ${s.n === 1 ? "was" : "were"} on the floor in ${NOW}, ${s.allR === 1 && s.nR === 1 && !s.nT ? "again the most" : place(s, "n")}. ${s.n > 1 ? `Top scorer of the group: ${esc(cur[0].name)}, ${cur[0].now.stats.ppg.toFixed(1)} points a game.` : ""}` : `None of them played in ${NOW}.`, NOTE[s.name] || ""].filter(Boolean);
  wrote += page(`nba/colleges/${s.slug}`, `${s.name} Players in the NBA: All ${s.all} Since ${lab(FIRST)} | EBK`, `${s.all} players from ${s.name} have played in the NBA since ${lab(FIRST)}${s.n ? `, ${s.n} of them in ${NOW}` : ""}. Every name with his seasons, points and team, led by ${top[0].name}. Can you name the top ten scorers?`,
    [["Colleges", "nba/colleges"], [s.name, "nba/colleges/" + s.slug]], `  <main data-ld="${esc(JSON.stringify({ what: `The top scorers from ${s.name} in the NBA` }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nba/colleges">All colleges</a>
      <h1 id="gb-h">${esc(s.name)} players in the NBA</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ld-first">
        ${face ? `<img data-spoil src="${esc(face)}" alt="${esc(top[0].name)}" width="180" height="180" onerror="this.remove()">` : ""}<div><p class="ld-big">${s.all}</p>${say.map((t) => `<p class="ga-n">${t}</p>`).join("")}</div>
      </section>
      <section class="ga-sheet" id="top"><h2>The top ten scorers</h2><p class="ga-n">Career points in the regular season, for players active since ${lab(FIRST)}.</p>
        <div class="ld-game" id="ld-game"><p class="ga-n">Think you know them? Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list" id="ld-top">${top.map((t) => { const i = top.findIndex((x) => x.s.pts === t.s.pts) + 1; return li(t.id, i, t.name, run(t), t.s.pts, top[0].s.pts); }).join("")}</ol></section>
${s.n ? `      <section class="ga-sheet" data-spoil><h2>In the NBA in ${NOW}</h2>${table("Player", "Team", "Points a game", cur.map((t) => tr(esc(t.name), esc(clubs(t.now).join(", ")), t.now.stats.ppg.toFixed(1))).join(""))}</section>\n` : ""}      <section class="ga-sheet" data-spoil><h2>Rebounds and assists</h2>${board}</section>
      <section class="ga-sheet" data-spoil><h2>Everybody since ${lab(FIRST)}</h2>${GROUP.map(([name, g]) => [name, s.who.filter((t) => t.grp === g).sort((a, b) => b.s.pts - a.s.pts || b.g - a.g || a.name.localeCompare(b.name))]).filter((x) => x[1].length).map(([name, a]) => `<h3>${name}</h3>${table("Player", "NBA seasons", "Points", a.map((t) => tr(esc(t.name), run(t), num(t.s.pts))).join(""))}`).join("")}</section>
      <section class="ga-sheet"><h2>More colleges</h2><ul class="gb-pairs">${near.map((x) => `<li><a href="/nba/colleges/${x.slug}">${esc(x.name)}, ${x.all}</a></li>`).join("")}</ul>
${moved.length ? `        <p class="ga-n" data-spoil>Also at ${esc(s.name)} before finishing at another school: ${esc(list(moved.map((t) => `${t.name} (${t.schools[0]})`)))}.</p>\n` : ""}        <p class="ga-n">${esc(HOW)}</p>
        ${play}</section>
    </div>
  </main>
`, `  <script src="/js/leaders.js"></script>\n`);
}

/* ---------- which college has the most ---------- */
{
  const ten = N.filter((s) => s.nR <= 10), hi = N.filter((s) => s.nR === 1), next = N.filter((s) => s.nR > 1), solo = N.filter((s) => s.n === 1).length, hiAll = A[0], small = N.filter((s) => !s.page), top5 = N.slice(0, 5).reduce((t, s) => t + s.n, 0);
  const pos = GROUP.map(([name, g]) => { const a = S.map((s) => [s.name, s.now.filter((t) => t.grp === g).length]).sort((x, y) => y[1] - x[1]), t = a.filter((x) => x[1] === a[0][1]); return tr(name, t.map((x) => link(x[0])).join("<br>"), a[0][1]); }).join("");
  const tiers = [...new Set(small.map((s) => s.n))].map((n) => `<h3>${cap(w(n))} ${n === 1 ? "player" : "players"}</h3><p class="ga-n">${esc(small.filter((s) => s.n === n).map((s) => s.name).join(", "))}</p>`).join("");
  wrote += page("nba/colleges", `Which College Has the Most NBA Players? ${NOW} and Since ${lab(FIRST)} | EBK`, `${list(hi.map((s) => s.name))} had the most players in the ${NOW} NBA season with ${hi[0].n}, ahead of ${next[0].name} with ${next[0].n}. All ${N.length} colleges, the most since ${lab(FIRST)} and the schools with the most NBA points.`,
    [["Colleges", "nba/colleges"]], `  <main data-ld="${esc(JSON.stringify({ what: `The colleges with the most NBA players, ${NOW}` }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nba">NBA</a>
      <h1 id="gb-h">Which college has the most NBA players?</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ld-first" data-spoil><div><p class="ld-big">${esc(list(hi.map((s) => s.name)))}, ${hi[0].n}</p>
        <p class="ga-n">${hi[0].n} players from ${esc(list(hi.map((s) => s.name)))} were on the floor in the ${NOW} season. Next: ${esc([...new Set(next.map((s) => s.n))].slice(0, 2).map((n) => { const t = next.filter((s) => s.n === n); return `${list(t.map((s) => s.name))} with ${n}${t.length > 1 ? " each" : ""}`; }).join(", then "))}.</p>
        <p class="ga-n">Since ${lab(FIRST)} it is ${esc(hiAll.name)} with ${hiAll.all}${A[1].all === hiAll.all ? `, level with ${esc(A[1].name)}` : `, ahead of ${esc(A[1].name)} with ${A[1].all}`}.</p>
        <p class="ga-n">${num(now.length)} men played in ${NOW}. ${num(now.length - none.length)} of them came from ${N.length} colleges, the first five sent ${top5}, and ${w(solo)} colleges had just one. The other ${none.length} came without college ball.</p></div></section>
      <section class="ga-sheet" id="top"><h2>The top ${ten.length === 10 ? "ten" : w(ten.length)} of ${NOW}</h2>
        <div class="ld-game" id="ld-game" data-ask="Name a college"><p class="ga-n">Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list" id="ld-top">${ten.map((s) => li(s.slug, (s.nT ? "T" : "") + s.nR, s.name, `${s.all} since ${lab(FIRST)}`, s.n, N[0].n)).join("")}</ol></section>
      <section class="ga-sheet" data-spoil><h2>The most since ${lab(FIRST)}</h2><p class="ga-n">Every college with ${MIN} or more. Open one for every name.</p>${table("College", "Top scorer", "Players", A.filter((s) => s.page).map((s) => tr(link(s.name), esc(s.who.slice().sort((a, b) => b.s.pts - a.s.pts)[0].name), s.all)).join(""))}</section>
      <section class="ga-sheet" data-spoil><h2>The most NBA points</h2><p class="ga-n">Career points of everybody from the school who has played since ${lab(FIRST)}.</p>${table("College", "Top scorer", "Points", P.slice(0, 10).map((s) => { const t = s.who.slice().sort((a, b) => b.s.pts - a.s.pts)[0]; return tr(link(s.name), `${esc(t.name)} <span>${num(t.s.pts)}</span>`, num(s.pts)); }).join(""))}</section>
      <section class="ga-sheet" data-spoil><h2>Guards, forwards, centers</h2><p class="ga-n">The most at each spot in ${NOW}.</p>${table("Position", "College", "Players", pos)}</section>
      <section class="ga-sheet" data-spoil><h2>All the others in ${NOW}</h2>${tiers}</section>
      <section class="ga-sheet"><h2>Know where they played?</h2><p class="ga-n">One player, four pennants. It starts with names everybody knows.</p>
        <p class="ga-n">${esc(HOW)}</p>
        <p class="ga-n">The other league: <a href="/nfl/colleges">which college has the most NFL players</a>.</p>
        ${play}</section>
    </div>
  </main>
`, `  <script src="/js/leaders.js"></script>\n`);
  console.log(`${NOW}: ${now.length} players, ${none.length} without college, ${N.length} schools, ${one.length} by one list only: ${one.map((t) => t.name).join(", ")}\nTop: ${ten.map((s) => `${s.nR} ${s.name} ${s.n}`).join(", ")}\nSince: ${A.slice(0, 12).map((s) => `${s.name} ${s.all}`).join(", ")}\nPoints: ${P.slice(0, 5).map((s) => `${s.name} ${num(s.pts)}`).join(", ")}`);
}

/* ---------- the game ---------- */
{
  const teams = J("data/colleges/cbb_teams.json"), color = {}, conf = {}; for (const [n, a, b, c] of teams) { const k = school(n); if (!color[k]) { color[k] = [a, b]; conf[k] = c; } }
  const fame = Q.fameOf(D.players, [["ppg", 22], ["pts", 1700], ["rpg", 10.5], ["apg", 8]]), star = [...fame.keys()].sort((a, b) => fame.get(a) - fame.get(b)).map((i) => String(i).replace(/\.0$/, "")), rest = all.filter((t) => !star.includes(t.id)).sort((a, b) => b.s.pts - a.s.pts).map((t) => t.id), order = star.concat(rest), names = [], men = [], noColor = new Set();
  const cut = (a) => a.length > 6 ? a.slice(0, 5).join(", ") + ` and ${a.length - 5} more` : a.join(", ");      // a long list would push the pennants off a small phone
  for (const id of order) {
    const t = T.get(id); if (!t || !t.hs || !t.both || t.g < 164 || t.schools[0] === "Kentucky" && /Sharpe|Kanter|Freedom/.test(t.name) || men.length >= 480) continue; if (!color[t.schools[0]]) { noColor.add(t.schools[0]); continue; }
    const at = t.schools.map((n) => { if (!names.includes(n)) names.push(n); return names.indexOf(n); }), stays = ERA.stays("nba", L, [...t.years.keys()].sort((a, b) => a - b), t.years);
    men.push([t.name, t.hs.replace("https://", ""), t.grp, lab(t.from), lab(t.to), cut([...new Set(stays.map((x) => x.name))]), at]);
  }
  const main = new Set(men.map((x) => x[6][0]));
  if (!DRY) {
    fs.writeFileSync(path.join(PUB, "data/college/nba.json"), JSON.stringify({ made: D.generated, to: YEAR, schools: names.map((n, i) => [n, color[n] ? color[n][0] : "", color[n] ? color[n][1] : "", conf[n] || "", main.has(i) ? men.filter((x) => x[6][0] === i).length : 0, get.get(n) && get.get(n).page ? get.get(n).slug : 0]), who: men }));
    // the page is the football one with the league's own words: same markup, same script
    const src = fs.readFileSync(path.join(PUB, "nfl/guess-the-college/index.html"), "utf8").replace(/\r\n/g, "\n"), body = src.slice(src.indexOf('    <section class="cg"'), src.indexOf("  </main>"));
    const flag = (n) => { const lum = (h) => { const c = [0, 2, 4].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, gap = (x, y) => (Math.max(lum(x), lum(y)) + .05) / (Math.min(lum(x), lum(y)) + .05), [a, b] = color[n]; return `<span class="pn" style="--f:#${a};--t:#${gap(a, b) >= 4.5 ? b : "fffaf0"}"><span class="pn-f"><b>${esc(n)}</b></span></span>`; };
    const main2 = body.replace("/data/college/nfl.json", "/data/college/nba.json").replace("One NFL player, four pennants.", "One NBA player, four pennants.").replace(/(<p class="cg-hello">).*?(<\/p>)/, (_, a, b) => `${a}${men.length} players, from ${esc(men[0][0])} to names only scouts know.${b}`).replace(/(<div class="cg-show" aria-hidden="true">)[\s\S]*?(<\/div>)/, (_, a, b) => a + ["Duke", "Kentucky", "UCLA"].map(flag).join("") + b);
    if (/NFL|nfl/.test(main2)) throw new Error("football words left in the game page");
    wrote += shell("nba", { name: "NBA", art: "nba-guess-the-college", artAlt: "Guess the College" }, ["study", "answers", "leaders", "college"])("nba/guess-the-college", "Guess the College: NBA Players Quiz | EBK", `Where did he play college ball? One NBA player, four colleges, three misses. ${men.length} players and a link to challenge a friend. Free, no account.`, [["Guess the College", "nba/guess-the-college"]], `  <main>\n${main2}  </main>\n`, `  <script src="/js/quiz-core.js"></script>\n  <script src="/js/college.js"></script>\n`);
  }
  console.log(`Game: ${men.length} players, ${main.size} schools, no colour: ${[...noColor].join(", ")}\nFirst: ${men.slice(0, 40).map((x) => x[0]).join(", ")}`);
}
console.log(`${S.filter((s) => s.page).length} school pages, ${known.length} players with a college since ${lab(FIRST)}, ${known.filter((t) => t.both).length} on both lists; ${wrote} pages written`); console.log("one man, two ESPN records:", twice.join("; ")); for (const k in open) console.log(k + ":", open[k].join("; "));
