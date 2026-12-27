#!/usr/bin/env node
/* EBK · "most ... in a season": one page per stat (/<sport>/leaders/<stat>) and one page per sport that lists them.
 *
 *   node tools/build_leaders.cjs                 # all six sports
 *   node tools/build_leaders.cjs nfl nba         # named sports
 *   node tools/build_leaders.cjs --json <file>   # also write every leader by year, for checking against a second source
 *
 * Everything comes from public/data/<sport>/players.json. The window starts where that data starts, so every page says
 * "since <year>" and never "ever" (a stat that starts later than its sport carries its own year). Per-game stats need 70 % of the schedule (FLOOR). Rate stats we cannot qualify
 * properly (batting average, ERA, save percentage) have no page. Run it after a data build or a header change, then
 * gen_sitemap.py and stamp_assets.py. Every sport also gets a page per season (tools/leaders_season.cjs). The guessing game on the page is public/js/leaders.js.
 */
"use strict";
const fs = require("fs"), path = require("path");
const { shell, esc, PUB } = require("./page_shell.cjs"), SEASON = require("./leaders_season.cjs");
const TEAM_FILE = { nfl: "teams.js", nba: "nba-teams.js", mlb: "mlb-teams.js", nhl: "nhl-teams.js", soccer: "soccer-teams.js", cfb: "cfb-teams.js" };
// NBA: the league's own line for a per-game title. Since 2013-14: 70 % of the schedule (58 of 82). Up to 2012-13:
// 70 games or a season total (1,400 points, 800 rebounds, 400 assists), both cut to 66/82 in the 2011-12 lockout year.
const FLOOR = (y) => y === 2012 ? 56 : y <= 2013 ? 70 : y === 2020 || y === 2021 ? 50 : 58;
const qual = (key, total) => (p) => p.games >= FLOOR(p.season) || (p.season <= 2013 && p.stats[key] >= Math.floor(total * (p.season === 2012 ? 66 / 82 : 1)));
const FL = (t) => `A season counts here when it met the NBA's own line for the title: 58 games since 2013-14, and before that 70 games or ${t}. Shortened seasons ask for less.`;
// [key in the data, address, noun, what one row counts, { floor, only, note, one }]
const SPORTS = {
  nfl: { name: "NFL", a: "an NFL", art: "nfl", artAlt: "EBK, the NFL floor", since: "1999", lead: "led the NFL", stats: [
    ["passing_yards", "passing-yards", "passing yards"], ["passing_tds", "passing-touchdowns", "passing touchdowns"], ["rushing_yards", "rushing-yards", "rushing yards"], ["rushing_tds", "rushing-touchdowns", "rushing touchdowns"],
    ["receiving_yards", "receiving-yards", "receiving yards"], ["receptions", "receptions", "receptions"], ["receiving_tds", "receiving-touchdowns", "receiving touchdowns"], ["def_sacks", "sacks", "sacks"], ["def_interceptions", "interceptions", "interceptions", { of: "by a defender" }],
    ["tackles", "tackles", "tackles", { note: "Tackles are counted by hand and differ a little from one source to the next." }], ["fantasy_points_ppr", "fantasy-points-ppr", "PPR fantasy points", { note: "PPR scoring gives a full point per catch and four points per passing touchdown, and takes off two per interception." }]],
    note: "Regular season only." },
  nba: { name: "NBA", a: "an NBA", art: "nba", artAlt: "EBK, the NBA floor", since: "2001-02", lead: "led the NBA", stats: [
    ["ppg", "points-per-game", "points per game", { floor: qual("pts", 1400), note: FL("1,400 points") }], ["pts", "points", "points"], ["rpg", "rebounds-per-game", "rebounds per game", { floor: qual("reb", 800), note: FL("800 rebounds") }], ["reb", "rebounds", "rebounds"], ["apg", "assists-per-game", "assists per game", { floor: qual("ast", 400), note: FL("400 assists") }], ["ast", "assists", "assists"], ["stl", "steals", "steals"], ["blk", "blocks", "blocks"], ["tpm", "three-pointers", "three-pointers"]],
    note: "Regular season only." },
  mlb: { name: "MLB", a: "an MLB", art: "mlb", artAlt: "EBK, the MLB floor", since: "1990", lead: "led the majors", stats: [
    ["hr", "home-runs", "home runs"], ["rbi", "rbi", "RBI"], ["hits", "hits", "hits"], ["runs", "runs", "runs scored"], ["sb", "stolen-bases", "stolen bases"], ["w", "wins", "wins", { of: "by a pitcher" }], ["k", "strikeouts", "strikeouts", { of: "by a pitcher" }], ["sv", "saves", "saves"]],
    note: "Regular season only, both leagues together." },
  nhl: { name: "NHL", a: "an NHL", art: "nhl", artAlt: "EBK, the NHL floor", since: "1979-80", lead: "led the NHL", stats: [
    ["pts", "points", "points"], ["g", "goals", "goals"], ["a", "assists", "assists"], ["ppg_g", "power-play-goals", "power-play goals"], ["shots", "shots", "shots on goal"], ["plus", "plus-minus", "plus/minus", { title: "Best Plus/Minus", h: "The best plus/minus", plus: true, note: "These are the NHL’s own figures. For some 1980s seasons other record books differ by a few." }], ["w", "goalie-wins", "wins", { of: "by a goalie" }], ["so", "shutouts", "shutouts"], ["sv", "saves", "saves"]],
    note: "Regular season only. 2004-05 is missing because the lockout wiped it out." },
  // no sacks or tackles: checked against the NCAA lists, the leader was off in 8 of the 20 seasons (box files miss games)
  cfb: { name: "College Football", a: "a college football", art: "cfb", artAlt: "EBK, the college football floor", since: "2014", lead: "led the country", stats: [
    ["pyd", "passing-yards", "passing yards"], ["ptd", "passing-touchdowns", "passing touchdowns"], ["ryd", "rushing-yards", "rushing yards"], ["rtd", "rushing-touchdowns", "rushing touchdowns"], ["recyd", "receiving-yards", "receiving yards"], ["rec", "receptions", "receptions"], ["rectd", "receiving-touchdowns", "receiving touchdowns"]],
    note: "FBS teams, bowls and playoff games included." },
  soccer: { name: "Premier League", a: "a Premier League", art: "soccer", artAlt: "EBK, the Premier League floor", since: "2016-17", lead: "led the league", noTeams: true, stats: [
    ["goals", "goals", "goals"], ["cs", "clean-sheets", "clean sheets", { of: "by a goalkeeper", only: (p) => p.grp === "GK", full: "Most Premier League Clean Sheets in a Season", note: "Counted the Fantasy Premier League way: at least 60 minutes played without conceding." }], ["pts", "fpl-points", "FPL points", { note: "Points under each season’s own Fantasy Premier League scoring rules." }]],
    note: "League games only. A player who changed clubs in January stands under the club he finished with." },
};
// the data also holds these schools' seasons outside FBS; first and last FBS season, from the yearly CollegeFootballData /teams/fbs lists
const FBS = { Delaware: [2025], Idaho: [2014, 2017], "Jacksonville State": [2023], "James Madison": [2022], "Kennesaw State": [2024], Liberty: [2018], "Missouri State": [2025], "Sam Houston": [2023] };
const num = (n, dec) => n.toLocaleString("en-US", dec ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : {}), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const words = (n) => ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || String(n);
const cap = (s) => s[0].toUpperCase() + s.slice(1), titled = (s) => s.replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace("Per Game", "per Game").replace(" On ", " on ");
// the page of tools/build_last.cjs on the same stat: "the last 1,000-yard rusher for every team"
const LT = JSON.parse(fs.readFileSync(path.join(PUB, "data/last-time.json"), "utf8")), LAST = (l, slug) => ((LT[l] || { m: [] }).m.filter((m) => m[2] === slug)).map((m) => `<a href="/${l}/last/${m[1]}">Last ${m[0]} for every team</a><a href="/${l}/name-them-all/${m[1]}">Name every ${m[0]} your team has had</a>`).join("");
const args = process.argv.slice(2), at = args.indexOf("--json"), out = at < 0 ? "" : args.splice(at, 2)[1], check = {};
let total = 0;

for (const sport of args.length ? args : Object.keys(SPORTS)) {
  const C = SPORTS[sport], w = {}; if (!C) throw new Error("no such sport: " + sport);
  for (const f of [TEAM_FILE[sport], "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(w);
  const L = w[sport.toUpperCase()], page = shell(sport, C, ["study", "answers", "leaders"]), hub = SEASON.has(sport) ? shell(sport, C, ["study", "answers", "leaders", "season"]) : page, year = (x) => SEASON.has(sport) ? `<a href="/${sport}/leaders/${x.label}">${x.label}</a>` : x.label;
  let data = JSON.parse(fs.readFileSync(path.join(PUB, "data", sport === "nfl" ? "" : sport, "players.json"), "utf8")).players;
  const yr = (p) => p.seasonLabel || (sport === "nhl" || sport === "nba" || sport === "soccer" ? p.season - 1 + "-" + String(p.season).slice(2) : String(p.season));
  const clubs = (p) => p.teams && p.teams.length ? p.teams : [p.team], club = (p) => list(clubs(p).map((t) => w.EBKEras.name(sport, L, t, p.season)));
  if (sport === "cfb") data = data.filter((p) => { const [from, to] = FBS[p.team] || []; return !(p.season < from || p.season > to); });
  // FPL spells some names longer in some years: one player, one name, the shortest he has had, or the one he is known by
  if (sport === "soccer") { const nm = new Map(); data.forEach((p) => { const n = nm.get(p.id); if (!n || p.name.length < n.length) nm.set(p.id, p.name); }); const known = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/soccer_tables.json"), "utf8")).known; data.forEach((p) => { p.name = nm.get(p.id); p.name = known[p.name] || p.name; }); }
  // MLB has no photo of some players in the winter: ESPN's instead (tools/mlb_faces.cjs)
  if (sport === "mlb") { const faces = JSON.parse(fs.readFileSync(path.join(PUB, "data/mlb/faces.json"), "utf8")); data.forEach((p) => { const id = faces[(/people\/(\d+)\//.exec(p.headshot || "") || [])[1]]; if (id) p.headshot = `https://a.espncdn.com/combiner/i?img=/i/headshots/mlb/players/full/${id}.png&w=360`; }); }
  // an average that ends in exactly 5 goes up, as the NBA rounds it (Westbrook 2017-18: 820 assists in 80 games = 10.3); the data file has 562 of them a tenth low
  if (sport === "nba") data.forEach((p) => { for (const [t, a] of [["pts", "ppg"], ["reb", "rpg"], ["ast", "apg"]]) p.stats[a] = Math.floor((p.stats[t] * 100 / p.games + 5) / 10 + 1e-9) / 10; });
  const known = new Set(L.franchises.map((f) => f.key)), latest = Math.max(...data.map((p) => p.season)), root = `${sport}/leaders`, cards = [];
  if (yr(data.reduce((a, p) => p.season < a.season ? p : a)) !== C.since) throw new Error(sport + ": the data no longer starts in " + C.since);
  let wrote = 0;

  const S = C.stats.map(([key, slug, noun, o = {}]) => {
    const all = data.filter((p) => p.stats && p.stats[key] > 0 && (!o.only || o.only(p)) && (!o.floor || o.floor(p))).sort((a, b) => b.stats[key] - a.stats[key] || a.season - b.season || a.name.localeCompare(b.name));
    // a stat can start later than the rest of the data (college defence: 2016)
    const from = Math.min(...all.map((p) => p.season)), since = yr(all.find((p) => p.season === from));
    const v = (p) => p.stats[key], dec = /per game/.test(noun) || all.some((p) => v(p) % 1), show = (n) => (o.plus && n > 0 ? "+" : "") + num(n, dec && (n % 1 || /per game/.test(noun)));
    // the first n places; a tie on the last place goes in whole, or stays out whole when it would swamp the list
    const cut = (n, max) => { const e = v(all[n - 1]), inn = all.filter((p) => v(p) >= e); if (inn.length <= max) return inn; const o2 = all.filter((p) => v(p) > e); return o2.length >= 5 ? o2 : inn; };
    const list25 = cut(25, 32), top = cut(10, 13), rank = (p) => { const r = all.findIndex((q) => v(q) === v(p)) + 1; return (all.filter((q) => v(q) === v(p)).length > 1 ? "T" : "") + r; };
    const seasons = [...new Set(data.map((p) => p.season))].filter((y) => y >= from).sort((a, b) => b - a).map((y) => { const s = all.filter((p) => p.season === y), hi = s.filter((p) => v(p) === v(s[0])), next = s.find((p) => v(p) < v(s[0])); return { y, label: yr(s[0]), hi, next }; });
    const best = new Map(); if (!C.noTeams) for (const p of all) { const c = clubs(p); if (c.length > 1) continue; const k = L.keyOf(c[0]); if (!known.has(k)) continue; const b = best.get(k); if (!b) best.set(k, [p]); else if (v(b[0]) === v(p)) b.push(p); }
    return { since, key, slug, noun, o, all, v, show, list25, top, rank, seasons, best, route: root + "/" + slug, name: noun + (o.of ? " " + o.of : ""), title: o.title || "Most " + titled(noun), h: o.h || "The most " + noun };
  });
  const others = (s) => S.filter((x) => x !== s).map((x) => `<li><a href="/${x.route}">${esc(cap(x.name))} <i>${x.show(x.v(x.all[0]))}</i></a></li>`).join("");
  const li = (s, p, i) => `<li data-p="${esc(p.id)}" style="--w:${(100 * s.v(p) / s.v(s.all[0])).toFixed(1)}%"><i>${s.rank(p)}</i><div><b>${esc(p.name)}</b><span>${yr(p)} ${esc(club(p))}${p.games ? ` · ${p.games} games` : ""}</span></div><em>${s.show(s.v(p))}</em></li>`;

  for (const s of S) {
    const { all, v, show, noun, o, top, list25, seasons } = s, one = all.filter((p) => v(p) === v(all[0])), hi = one[0], second = all.find((p) => v(p) < v(hi));
    const inA = `in ${C.a} season`, tm = (p) => `${esc(club(p))}`, say = [];
    // what this one table shows, worked out from its own rows
    say.push(one.length > 1 ? `${esc(list(one.map((p) => `${p.name} (${yr(p)} ${club(p)})`)))} share first place with <b>${show(v(hi))}</b>.`
      : `${esc(hi.name)} is first with <b>${show(v(hi))}</b> for the ${yr(hi)} ${tm(hi)}. ${second.name === hi.name ? `Second is the same player again: ${show(v(second))} in ${yr(second)}.` : `Next is ${esc(second.name)} with ${show(v(second))} for the ${yr(second)} ${tm(second)}.`}`);
    const by = (rows) => { const m = new Map(); rows.forEach((p) => m.set(p.id, [...(m.get(p.id) || []), p])); return [...m.values()].sort((a, b) => b.length - a.length); };
    const often = by(list25), crowns = by(seasons.flatMap((x) => x.hi)), solo = (a) => a.length === 1 || a[0].length > a[1].length;
    if (often[0].length > 1 && solo(often)) say.push(`${esc(often[0][0].name)} has ${words(often[0].length)} of the top ${list25.length} seasons, more than anyone.`);
    if (crowns[0].length > 1) say.push(solo(crowns) ? `${esc(crowns[0][0].name)} ${C.lead} ${words(crowns[0].length)} times, the most since ${s.since}.` : crowns.filter((c) => c.length === crowns[0].length).length < 4 ? `${esc(list(crowns.filter((c) => c.length === crowns[0].length).map((c) => c[0].name)))} each ${C.lead} ${words(crowns[0].length)} times, the most since ${s.since}.` : "");
    const now = list25.filter((p) => p.season === latest); say.push(now.length ? `${now.length === 1 ? "One season" : cap(words(now.length)) + " seasons"} from ${yr(now[0])} made the list: ${esc(list(now.map((p) => `${p.name} (${s.rank(p)})`)))}.` : `Nobody from ${seasons[0].label} made the top ${list25.length}.`);
    const gap = (x) => v(x.hi[0]) - v(x.next), races = seasons.filter((x) => x.hi.length === 1 && x.next), wide = races.slice().sort((a, b) => gap(b) / v(b.next) - gap(a) / v(a.next))[0];
    if (wide) say.push(`The most one-sided year was ${wide.label}: ${esc(wide.hi[0].name)} had ${show(v(wide.hi[0]))}, and the next best had ${show(v(wide.next))}.`);
    (check[sport] = check[sport] || {})[s.slug] = { top: list25.map((p) => [p.name, yr(p), club(p), v(p)]), years: seasons.map((x) => [x.label, x.hi.map((p) => p.name).join(" / "), v(x.hi[0])]) };

    const rest = list25.slice(top.length), names = new Set(top.map((p) => p.id)).size, title = `${o.full || `${s.title}${o.of ? " " + titled(o.of).replace("By A", "by a") : ""} ${titled(inA).replace(/^In An? /, (m) => m.toLowerCase())}`}, Since ${s.since} | EBK`;
    const teams = [...s.best].map(([k, ps]) => ({ k, ps, n: L.name(k) })).sort((a, b) => v(b.ps[0]) - v(a.ps[0]) || a.n.localeCompare(b.n));
    const row = (t) => `<tr><th scope="row"><a href="/${sport}/team?t=${encodeURIComponent(t.k)}">${esc(t.n)}</a></th><td>${t.ps.length > 3 ? t.ps.length + " players" : esc(list(t.ps.map((p) => `${p.name}, ${yr(p)}`)))}</td><td>${show(v(t.ps[0]))}</td></tr>`;
    const table = (a, b, c, rows) => `<div class="ld-t"><table><thead><tr><th scope="col">${a}</th><th scope="col">${b}</th><th scope="col">${c}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    wrote += page(s.route, title, `${one.length > 1 ? list(one.map((p) => p.name)) + " share first" : hi.name + " is first"} with ${show(v(hi))}. The top ${list25.length} seasons since ${s.since}, the leader of every year${C.noTeams ? "" : ` and the best at every ${sport === "cfb" ? "school" : "team"}`}. Can you name the top ${top.length}?`,
      [["Season leaders", root], [s.title, s.route]], `  <main data-ld="${esc(JSON.stringify({ what: `${s.title.replace(/^The /, "")}${o.of ? " " + o.of : ""} ${inA} since ${s.since}`.replace(/^Most (.*?)( by a| in a)/, (m, a, b) => "Most " + noun + b) }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${root}">${C.name} season leaders</a>
      <h1 id="gb-h">${esc(s.h)}${o.of ? " " + o.of : ""} ${inA} since ${s.since}</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ld-first" data-spoil>
        ${hi.headshot && one.length === 1 ? `<img src="${esc(hi.headshot)}" alt="${esc(hi.name)}" width="180" height="180" onerror="this.remove()">` : ""}<div><p class="ld-big">${show(v(hi))}</p>${say.filter(Boolean).map((t) => `<p class="ga-n">${t}</p>`).join("")}</div>
      </section>
      <section class="ga-sheet" id="top"><h2>The top ${top.length === 10 ? "ten" : top.length}</h2>
        <div class="ld-game" id="ld-game" data-names="${names}"><p class="ga-n">Think you know them? Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list" id="ld-top">${top.map((p) => li(s, p)).join("")}</ol></section>
${rest.length ? `      <section class="ga-sheet" data-spoil><h2>The next ${rest.length}</h2><ol class="ld-list">${rest.map((p) => li(s, p)).join("")}</ol></section>\n` : ""}      <section class="ga-sheet" data-spoil><h2>The leader every year</h2>${table("Season", "Leader", cap(noun), seasons.map((x) => `<tr><th scope="row">${year(x)}</th><td>${x.hi.length > 4 ? x.hi.length + " players" : x.hi.map((p) => `${esc(p.name)} <span>${tm(p)}</span>`).join("<br>")}</td><td>${show(v(x.hi[0]))}</td></tr>`).join(""))}</section>
${teams.length ? `      <section class="ga-sheet" data-spoil><h2>The best at every ${sport === "cfb" ? "school" : "team"} since ${s.since}</h2><p class="ga-n">${sport === "cfb" ? "Today’s FBS schools." : `Seasons split between two teams are left out here.${sport === "mlb" || sport === "nhl" || sport === "nba" || sport === "nfl" ? " A team’s years under an old name or in an old city count for the team." : ""}`}</p>${table(sport === "cfb" ? "School" : "Team", "Player", cap(noun), teams.map(row).join(""))}</section>\n` : ""}      <section class="ga-sheet"><h2>More season leaders</h2><ul class="gb-pairs">${others(s)}</ul>
        <p class="ga-n">${esc([C.note, o.note, `Our data starts in ${s.since}, so older seasons are not here.`].filter(Boolean).join(" "))}</p>
        <p class="gb-end"><a class="ga-go" href="/${sport}/higher-lower">Play ${C.name} Higher or Lower</a>${LAST(sport, s.slug)}<a href="/${sport}/name-the-year">Name the ${sport === "cfb" ? "college football" : C.name} year</a>${["nfl", "nba", "mlb", "nhl"].includes(sport) ? `<a href="/${sport}/compare">Compare two players</a>` : ""}<a href="/${sport}">All ${C.name} games</a></p></section>
    </div>
  </main>
`, `  <script src="/js/leaders.js"></script>\n`);
    cards.push(`<li><a href="/${s.route}"><b>${esc(cap(s.name))}</b><span>${one.length > 2 ? one.length + " players" : esc(list(one.map((p) => `${p.name}, ${yr(p)}`)))}</span><em>${show(v(hi))}</em></a></li>`);
  }
  const lastRows = S.map((s) => { const x = s.seasons[0]; return `<tr><th scope="row"><a href="/${s.route}">${esc(cap(s.name))}</a></th><td>${x.hi.length > 3 ? x.hi.length + " players" : x.hi.map((p) => `${esc(p.name)} <span>${esc(club(p))}</span>`).join("<br>")}</td><td>${s.show(s.v(x.hi[0]))}</td></tr>`; }).join(""), last = S[0].seasons[0].label;
  let more = 0; if (SEASON.has(sport)) { const [n, all] = SEASON.build({ sport, C, L, S, club, clubs, list, words, cap }); wrote += n; more = all; }
  wrote += hub(root, `${C.name} Single-Season Leaders Since ${C.since} | EBK`, `The best single seasons in the ${sport === "cfb" ? "country" : C.name} since ${C.since}: ${S.slice(0, 4).map((s) => s.noun).join(", ")}${S.length > 4 ? " and more" : ""}, with the leader of every year. Hide the names and see how many you know.`,
    [["Season leaders", root]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${C.name}</a>
      <h1 id="gb-h">${C.name} season leaders</h1>
      <p class="br-now">The biggest single seasons since ${C.since}. Open one, hide the names, and see how many you can call.</p>
    </section>
    <div class="gb-room">
      <section class="ga-sheet"><h2>The biggest season in every stat</h2><ul class="ld-cards">${cards.join("")}</ul></section>
${more ? `      <section class="ga-sheet"><h2>Take a season off the shelf</h2><p class="ga-n">Every leader of one season, the top fives behind them and the champion.</p>${SEASON.shelf(sport, S[0].seasons)}</section>\n` : ""}      <section class="ga-sheet"><h2>Who led in ${last}</h2><div class="ld-t"><table><thead><tr><th scope="col">Stat</th><th scope="col">Leader</th><th scope="col">Total</th></tr></thead><tbody>${lastRows}</tbody></table></div>
        <p class="ga-n">${esc(C.note)}</p><p class="gb-end"><a class="ga-go" href="/${sport}/higher-lower">Play ${C.name} Higher or Lower</a><a href="/${sport}/name-the-year">Name the ${sport === "cfb" ? "college football" : C.name} year</a>${["nfl", "nba", "mlb", "nhl"].includes(sport) ? `<a href="/${sport}/compare">Compare two players</a>` : ""}<a href="/${sport}">All ${C.name} games</a></p></section>
    </div>
  </main>
`);
  total += S.length + 1 + more;
  console.log(`${sport}: ${S.length + 1 + more} pages, ${wrote} written, ${C.since} to ${last}`);
}
if (out) fs.writeFileSync(out, JSON.stringify(check));
console.log(total + " pages");
