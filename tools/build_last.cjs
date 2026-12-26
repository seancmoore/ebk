#!/usr/bin/env node
/* EBK · /last-time (public/js/last-time.js), its data (public/data/last-time.json) and a page per milestone, /<sport>/last/<slug>: the last 1,000-yard rusher for every NFL team, and so on.
 *   node tools/build_last.cjs   # after every data build; then page_meta, gen_sitemap, stamp_assets
 * Seasons come from public/data/<sport>/players.json and only count for a club when the player spent the whole season there. Where no season in our window
 * qualifies, BEFORE has the older one (or a checked "never"), each with its two sources. Everything else says "nobody since <first season>". */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { ball, years } = require("../public/js/last-time.js");
const TEAM_FILE = { nfl: "teams.js", nba: "nba-teams.js", mlb: "mlb-teams.js", nhl: "nhl-teams.js" };
// an NBA average only counts over half a season: 41 games of 82, 33 of 66 in 2011-12, 36 in the two short seasons after it
const half = (p) => p.games >= (p.season === 2012 ? 33 : p.season === 2020 || p.season === 2021 ? 36 : 41);
// [key, at least, slug, one of them, what is counted, leaders page, qualifier]
const S = {
  nfl: { name: "NFL", since: "1999", full: (n) => n, L: [["rushing_yards", 1000, "1000-yard-rusher", "1,000-yard rusher", "yards", "rushing-yards"], ["receiving_yards", 1000, "1000-yard-receiver", "1,000-yard receiver", "yards", "receiving-yards"], ["passing_yards", 4000, "4000-yard-passer", "4,000-yard passer", "yards", "passing-yards"], ["passing_tds", 30, "30-touchdown-passer", "30-touchdown passer", "touchdowns", "passing-touchdowns"], ["def_sacks", 10, "10-sack-player", "10-sack player", "sacks", "sacks"]] },
  nba: { name: "NBA", since: "2001-02", L: [["ppg", 25, "25-point-scorer", "25-point scorer", "points a game", "points-per-game", half], ["rpg", 10, "10-rebound-player", "10-rebound player", "rebounds a game", "rebounds-per-game", half], ["tpm", 200, "200-threes-shooter", "200-threes shooter", "threes", "three-pointers"]] },
  mlb: { name: "MLB", since: "1990", L: [["hr", 40, "40-homer-hitter", "40-homer hitter", "home runs", "home-runs"], ["rbi", 100, "100-rbi-hitter", "100-RBI hitter", "RBI", "rbi"], ["hits", 200, "200-hit-batter", "200-hit batter", "hits", "hits"], ["w", 20, "20-game-winner", "20-game winner", "wins", "wins"], ["k", 200, "200-strikeout-pitcher", "200-strikeout pitcher", "strikeouts", "strikeouts"]] },
  nhl: { name: "NHL", since: "1979-80", L: [["g", 50, "50-goal-scorer", "50-goal scorer", "goals", "goals"], ["g", 40, "40-goal-scorer", "40-goal scorer", "goals", "goals"], ["pts", 100, "100-point-player", "100-point player", "points", "points"], ["w", 40, "40-win-goalie", "40-win goalie", "wins", "goalie-wins"]] },
};
// seasons before our window; checked 26 Dec 2026. [who, season, number] or "never"
const BEFORE = {
  "nfl passing_yards CHI": "never",                               // nbcsports.com, "Caleb Williams ends the 2025 season with Bears record 3,942 passing yards"; espn.com story 47464487 (first 4,000-yard passer still missing)
  "nfl passing_yards CLE": ["Brian Sipe", 1980, 4132],            // en.wikipedia.org/wiki/Brian_Sipe; profootballhof.com/news/4000-yard-seasons-by-quarterback
  "nfl passing_yards NYJ": ["Joe Namath", 1967, 4007],            // en.wikipedia.org/wiki/Joe_Namath; profootballhof.com, same page
  "nfl passing_yards TEN": ["Warren Moon", 1991, 4690],           // en.wikipedia.org/wiki/Warren_Moon; profootballhof.com, same page
  "nfl passing_tds CLE": ["Brian Sipe", 1980, 30],                // en.wikipedia.org/wiki/Brian_Sipe; pro-football-reference.com/pfr-blog/?p=895 (club record)
  "nfl passing_tds MIA": ["Dan Marino", 1994, 30],                // en.wikipedia.org/wiki/Dan_Marino; ESPN season list 1994
  "nfl passing_tds WAS": ["Sonny Jurgensen", 1967, 31],           // the-hogs.net franchise records; sports.betmgm.com, "Last time Washington had 30 touchdown passes"
  "mlb hr PIT": ["Willie Stargell", 1973, 44],                    // the MLB rows: Lahman, and the MLB Stats API season lists of the club for every year up to 1990
  "mlb hits CIN": ["Pete Rose", 1977, 204], "mlb w BAL": ["Mike Boddicker", 1984, 20], "mlb w KCR": ["Bret Saberhagen", 1989, 23], "mlb w MIL": ["Teddy Higuera", 1986, 20], "mlb w SDP": ["Gaylord Perry", 1978, 21],
};
// one figure our file has differently from the league: statsapi.mlb.com season list 2026 and ESPN both say 112. Goes when the MLB data is built again
const FIX = { "mlb rbi 2026 Sal Stewart": 112 };
const num = (n, one) => n.toLocaleString("en-US", one ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : {}), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], word = (n) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
const an = (s) => (/^(8|11|18)/.test(s) ? "an " : "a ") + s, many = (s) => s.replace(/(rusher|receiver|passer|player|scorer|hitter|batter|winner|pitcher|shooter|goalie)$/, "$1s"), title = (s) => s.replace(/(^|[ -])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const J = {}, P = [], pools = [];
for (const l in S) {
  const C = S[l], w = {}; for (const f of [TEAM_FILE[l], "club-eras.js"]) new Function("window", fs.readFileSync(path.join(PUB, "js", f), "utf8"))(w);
  const T = w[l.toUpperCase()], data = JSON.parse(fs.readFileSync(path.join(PUB, "data", l === "nfl" ? "" : l, "players.json"), "utf8")).players, now = Math.max(...data.map((p) => p.season)), first = Math.min(...data.map((p) => p.season));
  const lab = (y) => l === "nba" || l === "nhl" ? y - 1 + "-" + String(y).slice(2) : String(y), of = (p) => p.teams && p.teams.length ? [...new Set(p.teams.map(T.keyOf))] : [T.keyOf(p.team)];
  if (lab(first) !== C.since) throw new Error(l + ": the data no longer starts in " + C.since);
  const began = {}, end = {}; for (const p of data) for (const t of of(p)) { began[t] = Math.min(began[t] || 9999, p.season); end[t] = Math.max(end[t] || 0, p.season); }
  const clubs = T.franchises.filter((f) => end[f.key] === now).map((f) => ({ k: f.key, n: T.name(f.key) })).sort((a, b) => a.n.localeCompare(b.n)); if (clubs.length !== { nfl: 32, nba: 30, mlb: 30, nhl: 32 }[l]) throw new Error(l + " clubs: " + clubs.length);
  const rows = C.L.map(([key, min, slug, one, unit, lead, q]) => {
    const dec = key === "ppg" || key === "rpg", v = (p) => FIX[`${l} ${key} ${p.season} ${p.name}`] || p.stats[key], all = data.filter((p) => p.stats && v(p) >= min && (!q || q(p))).sort((a, b) => b.season - a.season || v(b) - v(a) || a.name.localeCompare(b.name));
    const cells = {}, notes = {};
    for (const c of clubs) {
      const mine = all.filter((p) => { const t = of(p); return t.length === 1 && t[0] === c.k; }), b = BEFORE[`${l} ${key} ${c.k}`], y = mine.length && mine[0].season;
      if (mine.length && b) throw new Error("BEFORE is out of date: " + l + " " + key + " " + c.k);
      const was = (s) => { const n = w.EBKEras.name(l, T, c.k, s); return n === c.n || n === "Washington" ? "" : n; };
      if (mine.length) { const s = mine.filter((p) => p.season === y); cells[c.k] = [1, s[0].name, lab(y), now - y, num(v(s[0]), dec) + " " + unit, was(y)]; notes[c.k] = { n: mine.length, also: s.slice(1).map((p) => p.name) }; }
      else if (Array.isArray(b)) { cells[c.k] = [1, b[0], lab(b[1]), now - b[1], num(b[2]) + " " + unit, was(b[1])]; notes[c.k] = { n: 0, also: [] }; }
      else { cells[c.k] = b === "never" || began[c.k] > first ? [0, "", "", 0, ""] : [2, "", C.since, 0, ""]; notes[c.k] = { n: 0, also: [], began: began[c.k] > first ? lab(began[c.k]) : "" }; }
    }
    const moved = all.filter((p) => of(p).length > 1);
    return { l, C, key, min, slug, one, unit, lead, q, dec, v, all, cells, notes, moved, route: `${l}/last/${slug}`, clubs, now, lab, T, w, of };
  });
  J[l] = { m: rows.map((r) => [r.one[0].toUpperCase() + r.one.slice(1), r.slug, r.lead]), t: Object.fromEntries(clubs.map((c) => {
    const cs = rows.map((r) => r.cells[c.k]), old = rows.map((r, i) => [r, cs[i]]), dry = old.filter((x) => x[1][0] !== 1), far = old.filter((x) => x[1][0] === 1 && x[1][3] > 4).sort((a, b) => b[1][3] - a[1][3])[0], fresh = old.filter((x) => x[1][0] === 1 && !x[1][3]).length;
    const say = dry.length ? dry[0][1][0] ? `Nobody has been ${an(dry[0][0].one)} for the <b>${esc(c.n)}</b> since at least ${C.since}.` : `The <b>${esc(c.n)}</b> have never had ${an(dry[0][0].one)}.` : far ? `The longest wait of the <b>${esc(c.n)}</b>: ${years(far[1][3])} without ${an(far[0].one)}.` : fresh === cs.length ? `No dust at all: the <b>${esc(c.n)}</b> had every one of them last season.` : `Not much dust on the <b>${esc(c.n)}</b>.`;
    return [c.k, [c.n, cs, say]];
  })) };
  pools.push(...rows);
}
const json = JSON.stringify(J), ver = require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8); fs.writeFileSync(path.join(PUB, "data/last-time.json"), json);
const SHEETS = ["study", "answers", "leaders", "college", "numbers", "last-time"], ART = { art: "last-time", artAlt: "When did your team last have one?" }, script = '  <script src="/js/last-time.js"></script>\n';
const THRU = { nfl: "The 2026 season joins when it is complete.", nba: "The 2026-27 season joins when it is complete.", mlb: "", nhl: "The 2026-27 season joins when it is complete." }; for (const l in THRU) { const y = pools.find((r) => r.l === l).now; if (y !== { nfl: 2025, nba: 2026, mlb: 2026, nhl: 2026 }[l]) throw new Error("new " + l + " season: update THRU"); }
const SRC = "Regular season, complete seasons only. NFL seasons from 1999 to 2025, NBA from 2001-02 to 2025-26, MLB from 1990 to 2026, NHL from 1979-80 to 2025-26; older ones are looked up where a club has none since. A season counts for a club when the player spent all of it there.";
const D0 = "CHI", nfl = pools.filter((r) => r.l === "nfl"), LGS = ["nfl", "nba", "mlb", "nhl"], more = (l, but) => `<ul class="lt-more">${pools.filter((r) => r.l === l && r !== but).map((r) => `<li><a href="/${r.route}">Last ${esc(r.one)}</a></li>`).join("")}</ul>`;
let wrote = shell("nfl", { name: "Last time", loose: true, ...ART }, SHEETS)("last-time", "Last Time | EBK", "When did your team last have one?", [["Last time", "last-time"]], `  <main>
    <section class="cg lt" id="lt" data-v="${ver}" data-t="nfl-${D0}" aria-labelledby="lt-h">
      <div class="cg-top"><h1 id="lt-h">When did your team last have one?</h1></div>
      <div class="lt-pick"><div class="lt-lg" role="group" aria-label="League">${LGS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === "nfl"}">${S[l].name}</button>`).join("")}</div><select id="lt-t" aria-label="Team">${nfl[0].clubs.map((c) => `<option value="nfl-${c.k}"${c.k === D0 ? " selected" : ""}>${esc(c.n)}</option>`).join("")}</select></div>
      <p class="lt-say" id="lt-say" role="status">Say the name out loud, then tap the ball.</p>
      <div class="lt-shelf" id="lt-shelf" data-n="5" data-end="${esc(J.nfl.t[D0][2])}">${J.nfl.t[D0][1].map((c, i) => ball(c, i, "nfl", J.nfl.m[i][0])).join("")}</div>
      <div class="jn-acts"><button type="button" class="ga-go" id="lt-send">Send it to a friend</button><button type="button" class="ga-go jn-second" id="lt-all">Blow off all the dust</button><p class="cg-said" role="status"></p></div>
      <p class="jn-src">The more dust, the longer ago. ${SRC}</p>
    </section>
    <div class="ga-main">
      <section class="ga-sheet"><h2>Every team, one milestone at a time</h2>
        ${LGS.map((l) => `<h3 class="lt-lh">${S[l].name}</h3>${more(l)}`).join("")}
        <p class="gb-end"><a class="ga-go" href="/nfl/longer-wait">Which team has waited longer?</a><a href="/jersey-number">Who wore your number best?</a><a href="/birth-year">Who won the year you were born?</a></p></section>
    </div>
  </main>
`, script);
for (const r of pools) {
  const { l, C, cells, clubs, notes, all, lab, v, dec } = r, N = C.name, nm = (k) => clubs.find((c) => c.k === k).n;
  const rank = (c) => { const x = cells[c.k]; return x[0] === 0 ? 1e4 : x[0] === 2 ? 5e3 : x[3]; }, order = clubs.slice().sort((a, b) => rank(b) - rank(a) || a.n.localeCompare(b.n)), none = order.filter((c) => cells[c.k][0] !== 1), had = order.filter((c) => cells[c.k][0] === 1), fresh = had.filter((c) => !cells[c.k][3]);
  const top = had[0], tc = cells[top.k], never = none.filter((c) => !cells[c.k][0]), lost = none.filter((c) => cells[c.k][0]), some = (a) => a.length > 6 ? `${a.length} clubs` : list(a.map((c) => "the " + esc(c.n)));
  const lead = [never.length ? `${cap(some(never))} ${never.length > 1 ? "have" : "have"} never had ${an(r.one)}.` : "", lost.length ? `${cap(some(lost))} have had none since at least ${C.since}.` : "", `${none.length ? "Of the others, the" : "The"} ${esc(top.n)} have waited longest: ${esc(tc[1])}, ${tc[2]}, ${tc[4]}.`, fresh.length ? `${cap(word(fresh.length))} ${fresh.length > 1 ? "clubs" : "club"} had one in ${lab(r.now)}.` : ""].filter(Boolean).join(" ");
  const count = clubs.map((c) => [c, notes[c.k].n]).sort((a, b) => b[1] - a[1]), most = count.filter((x) => x[1] === count[0][1]).map((x) => x[0]);
  const by = [...new Set(all.map((p) => p.season))], seasons = []; for (let y = r.now; y >= Math.min(...by); y--) if (!(l === "nhl" && y === 2005)) seasons.push(y);
  const short = (p) => list(r.of(p).map((k) => r.w.EBKEras.name(l, r.T, k, p.season)));
  const per = r.q ? ` An average counts here when he played at least half the season: 41 games, or 33 to 36 in the shortened seasons.` : "";
  const row = (c) => { const x = cells[c.k], n = notes[c.k]; return `<tr><th scope="row">${esc(c.n)}</th><td>${x[0] === 1 ? `<b>${esc(x[1])}</b><small>${esc(x[2] + (x[5] ? " with the " + x[5] : "") + ", " + x[4])}${n.also.length ? `. Also ${esc(list(n.also))}` : ""}</small>` : x[0] ? `Nobody since ${x[2]}` : `Never${n.began ? `<small>First season ${n.began}</small>` : ""}`}</td><td>${x[0] === 1 ? x[3] || "0" : "-"}</td><td>${n.n}</td></tr>`; };
  const h = `The last ${r.one} for every ${N} team`, t = [`Last ${title(r.one)} for Every ${N} Team | EBK`, `Last ${title(r.one)}, Every ${N} Team | EBK`].find((x) => x.length <= 60) || `Last ${title(r.one)} by ${N} Team | EBK`;
  const desc = `When every ${N} team last had ${an(r.one)}, who it was and how many each club has had since ${C.since}. ${never.length && never.length < 3 ? `The ${list(never.map((c) => c.n))} never had one.` : `Longest wait: the ${top.n}, ${tc[2]}.`}`;
  wrote += shell(l, { name: N, ...ART }, SHEETS)(r.route, t, desc, [["Last time", "last-time"], ["Last " + r.one, r.route]], `  <main data-ld="${esc(JSON.stringify({ what: `The last ${r.one} for every ${N} team` }))}">
    <section class="cg lt lt-page" aria-labelledby="lt-h">
      <div class="cg-top"><h1 id="lt-h">${esc(h)}</h1></div>
      <p class="lt-say">The four longest waits. The more dust, the longer ago.</p>
      <div class="lt-shelf">${had.slice(0, 4).map((c, i) => ball(cells[c.k], i, l, c.n, true)).join("")}</div>
      <div class="jn-acts"><a class="ga-go" href="/last-time?t=${l}-${top.k}">Try your own team</a></div>
    </section>
    <div class="ga-main">
      <section class="ga-sheet"><h2>Every team, longest wait first</h2><p class="ga-n">${lead}</p>
        <div class="ld-t lt-tb"><table><thead><tr><th scope="col">Team</th><th scope="col">The last one</th><th scope="col">Years without</th><th scope="col">Since ${C.since}</th></tr></thead><tbody>${order.map(row).join("")}</tbody></table></div>
        <p class="ga-n">Regular season, through ${lab(r.now)}. ${THRU[l]} The last column counts seasons, so two players in one year make two.${per}</p></section>
      <section class="ga-sheet"><h2>All ${all.length} seasons since ${C.since}</h2><p class="ga-n">${most.length < 4 ? `The ${esc(list(most.map((c) => c.n)))} had the most: ${count[0][1]}${most.length > 1 ? " each" : ""}.` : ""}${r.moved.length ? ` ${r.moved.length === 1 ? "One player" : cap(word(r.moved.length)) + " times a player"} got there with two clubs in one season, which counts for neither: ${r.moved.length > 6 ? "they are marked with both clubs below" : esc(list(r.moved.map((p) => `${p.name} in ${lab(p.season)}`)))}.` : ""}</p>
        <ul class="lt-yr">${seasons.map((y) => { const s = all.filter((p) => p.season === y); return `<li><b>${lab(y)}</b><span>${s.length ? s.map((p) => `${esc(p.name)} (${esc(short(p))}) ${num(v(p), dec)}`).join(", ") : "Nobody"}</span></li>`; }).join("")}</ul></section>
      <section class="ga-sheet"><h2>More last times</h2>${more(l, r)}
        <p class="gb-end"><a class="ga-go" href="/last-time">When did your team last have one?</a><a href="/${l}/leaders/${r.lead}">The best single seasons</a><a href="/${l}/trivia">${N} trivia</a></p></section>
    </div>
  </main>
`, script);
}
console.log(`${wrote} of ${pools.length + 1} pages written; data ${json.length} bytes`); if (process.argv.includes("-v")) for (const r of pools) console.log(r.route, r.all.length, "|", r.clubs.filter((c) => r.cells[c.k][0] !== 1).map((c) => c.k + r.cells[c.k][0]).join(" "));
