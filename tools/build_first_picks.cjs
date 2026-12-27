#!/usr/bin/env node
/* EBK · who was picked first in every draft: /nfl, /nba, /mlb and /nhl/number-one-picks.
 *   node tools/build_first_picks.cjs   # after data/first_picks.json changed (tools/draft_data.cjs), then build_names.cjs, page_meta, gen_sitemap, stamp_assets
 * The picks since 1980 are a list to name against the clock (/<league>/name-them-all/first-picks): build_names.cjs takes them from PICKS here.
 * Picks, Hall of Fame and MVP years: data/first_picks.json, each on two sources. Nothing is typed in here but club names of the past. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), D = require("../data/first_picks.json");
const AS_OF = "December 26, 2026", SINCE = 1980, list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], cap = (s) => s[0].toUpperCase() + s.slice(1);
const WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], w = (n) => WORDS[n] || String(n);
/* the club of today for a club of the past; a club that folded keeps its own name */
const MOVED = { nfl: { "Washington Redskins": "Commanders", "Houston Oilers": "Titans" }, nba: { "Chicago Packers": "Wizards", "Chicago Zephyrs": "Wizards", "Cincinnati Royals": "Kings", "Rochester Royals": "Kings", "New Orleans Hornets": "Pelicans" }, mlb: { "Washington Senators": "Rangers", "Cleveland Indians": "Guardians", "Tampa Bay Devil Rays": "Rays" }, nhl: { "Quebec Nordiques": "Avalanche", "Colorado Rockies": "Devils", "Minnesota North Stars": "Stars", "Atlanta Thrashers": "Jets", "Winnipeg Jets|1981": "Coyotes" } };
const GONE = ["Boston Yanks", "Pittsburgh Ironmen", "Providence Steamrollers", "Baltimore Bullets"];
const nick = (c) => (/ (Trail Blazers|Red Sox|White Sox|Blue Jays|Maple Leafs|Red Wings|Golden Knights|Blue Jackets)$/.exec(c) || [])[1] || c.split(" ").pop();
/* the first Baltimore Bullets folded in 1954; the Wizards were the second */
const today = (l, r) => MOVED[l][r.club + "|" + r.y] || MOVED[l][r.club] || (GONE.includes(r.club) ? (r.club === "Baltimore Bullets" && r.y > 1954 ? "Wizards" : r.club) : nick(r.club));
const POS = { "Right-handed pitcher": "RHP", "Left-handed pitcher": "LHP", Shortstop: "SS", Outfielder: "OF", Catcher: "C", "First baseman": "1B", "Second baseman": "2B", "Third baseman": "3B", Center: "C", center: "C", Forward: "F", forward: "F", Guard: "G", guard: "G", Defenceman: "D", Goaltender: "G", T: "OT" };
const pos = (r) => r.pos.split(/\/|, /).map((p) => POS[p] || p).join("/");
const lab = (l, y) => l === "nba" || l === "nhl" ? `${y - 1}-${String(y).slice(2)}` : String(y), who = (r) => r.now || r.name, shown = (r) => r.now ? `${r.name}, later ${r.now}` : r.name;
const became = (l, r) => [r.hof ? "Hall of Fame" : "", r.mvp ? `MVP ${list(r.mvp.map((y) => lab(l, y)))}` : ""].filter(Boolean).join(", ");
const P = {
  nfl: { name: "NFL", school: "Colleges with the most No. 1 picks", least: 3, src: "Picks are checked on ESPN’s list and Wikipedia’s, and on nflverse from 1980. Drafts of the AFL (1960 to 1966) are not in this list. The Hall of Fame is the Pro Football Hall’s own list; MVP is the award of the Associated Press." },
  nba: { name: "NBA", school: "Colleges with the most No. 1 picks", least: 2, src: "Picks are checked on NBA.com and Wikipedia, the Hall of Fame on Basketball Reference and Wikipedia. The 1947 to 1949 drafts were held by the league under its first name, the BAA." },
  mlb: { name: "MLB", src: "This is the main draft in June or July; the January and secondary drafts of 1966 to 1986 are not in this list. Picks, schools and debuts are MLB’s own record, checked against Wikipedia. The Hall of Fame is MLB’s list." },
  nhl: { name: "NHL", src: "Picks are checked on Wikipedia and on the NHL’s draft record since 1979, Hockey Reference before that. The Hall of Fame is checked on Hockey Reference and Wikipedia. MVP is the Hart Trophy." } };
const men = (rows) => { const m = new Map(); for (const r of rows) { const k = who(r); m.set(k, [...(m.get(k) || []), r]); } return m; };
const PICKS = Object.fromEntries(Object.entries(P).map(([l, C]) => { const rows = D[l].filter((r) => r.y >= SINCE); return [l, { slug: "first-picks", label: "No. 1 draft picks", since: String(SINCE), to: String(rows[rows.length - 1].y), route: `${l}/name-them-all/first-picks`, page: `${l}/number-one-picks`, name: C.name, lists: { ALL: [...men(rows)].map(([n, rs]) => [n, rs.map((r) => r.y).join(", "), "", list([...new Set(rs.map(nickNow(l)))])]) } }]; }));
function nickNow(l) { return (r) => nick(r.club); }
module.exports = { PICKS };
if (require.main === module) {
  const table = (heads, rows) => `<div class="ld-t"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  let wrote = 0; const out = [];
  for (const [l, C] of Object.entries(P)) {
    const R = D[l], N = R.length, L = R[N - 1], route = `${l}/number-one-picks`, game = `${l}/name-them-all/first-picks`;
    const win = {}; new Function("window", fs.readFileSync(path.join(PUB, `js/${l === "nfl" ? "" : l + "-"}teams.js`), "utf8"))(win); const known = win[l.toUpperCase()].franchises.map((f) => f.name);
    const by = (f) => { const m = new Map(); for (const r of R) { const k = f(r); m.set(k, [...(m.get(k) || []), r]); } return [...m.entries()].sort((a, b) => b[1].length - a[1].length || b[1][b[1].length - 1].y - a[1][a[1].length - 1].y); };
    const teams = by((r) => today(l, r)); for (const [k] of teams) if (!known.includes(k) && !GONE.includes(k)) throw new Error(l + ": no club of today: " + k);
    const never = known.filter((n) => !teams.some(([k]) => k === n) && n !== "Coyotes").sort(), most = teams.filter((t) => t[1].length === teams[0][1].length), hall = R.filter((r) => r.hof), mvp = R.filter((r) => r.mvp), P1 = (r, x) => pos(r).split("/").includes(x);
    const facts = [["In the Hall of Fame", `${hall.length} of ${N}`, `The latest pick who is in: ${who(hall[hall.length - 1])}, ${hall[hall.length - 1].y}.`]];
    if (l === "nfl") { const q = R.filter((r) => P1(r, "QB")), x = R.filter((r) => !P1(r, "QB")).pop(); facts.push(["Quarterbacks", `${q.length} of ${N}`, `The last first pick who was not one: ${x.name}, ${x.y}.`]); }
    if (l === "nba") { const f = R.filter((r) => pos(r) === "C"); facts.push(["Centers", `${f.length} of ${N}`, `The last was ${f[f.length - 1].name}, ${f[f.length - 1].y}. Players listed at two positions are not counted.`]); }
    if (l === "mlb") { const hs = R.filter((r) => /\bHS\b|High School/.test(r.from)), no = R.filter((r) => !r.debut && r.y < 2020); facts.push(["Out of high school", `${hs.length} of ${N}`, `The last was ${hs[hs.length - 1].name}, ${hs[hs.length - 1].y}.`], ["Never played in the majors", w(no.length), `${list(no.map((r) => `${r.name} (${r.y})`))}. The picks of ${R.filter((r) => !r.debut && r.y >= 2020).map((r) => r.y).join(" and ")} are still on their way.`]); }
    if (l === "nhl") { const g = R.filter((r) => P1(r, "G")), d = R.filter((r) => P1(r, "D")); facts.push(["Goalies", w(g.length), `${list(g.map((r) => `${r.name} (${r.y})`))}.`], ["Defensemen", `${d.length} of ${N}`, `The last was ${d[d.length - 1].name}, ${d[d.length - 1].y}.`]); }
    const twice = [...men(R)].filter((x) => x[1].length > 1), hold = most.map((t) => t[0]), topSay = `The ${list(hold)} ${hold.length > 1 ? "have each" : "have"} had the first pick ${w(most[0][1].length)} times${hold.length > 1 ? "" : ", more than any other club"}.`;
    const cell = (r) => `<b>${esc(shown(r))}</b><br><span>${esc(r.club)}<br>${esc(r.from)}${became(l, r) ? `<br><em class="fp-won">${esc(became(l, r))}</em>` : ""}</span>`;
    const decades = [...new Set(R.map((r) => Math.floor(r.y / 10) * 10))].reverse(), schools = C.school ? by((r) => r.from).filter((x) => x[1].length >= C.least) : [];
    const desc = `${L.name} went first in the ${L.y} ${C.name} draft, to the ${L.club}. Every No. 1 pick back to ${R[0].y}, who became an MVP or a Hall of Famer, and the count by team.`;
    const page = shell(l, { name: C.name, art: "name-them-all", artAlt: "Name them all: a hand-worked scoreboard with a slot for every name" }, ["study", "answers", "leaders", "wait", "born", "first-picks"]);
    out.push(`${l}: ${desc.length} ${desc}\n   ${topSay} never: ${never.join(", ")}; twice: ${twice.map((x) => x[0])}\n   ${facts.map((f) => f.join(" | ")).join("\n   ")}\n   mvps ${mvp.length}; schools ${schools.map((x) => x[0] + " " + x[1].length).join(", ")}`);
    const card = (r) => `<p class="fp-when">With the first pick of the <b>${r.y}</b> draft</p><p class="fp-club">the ${esc(r.club)} select</p><p class="fp-name">${esc(r.name)}</p><p class="fp-from">${esc(pos(r))}, ${esc(r.from)}</p><p class="fp-after">${esc(became(l, r))}</p>`;
    wrote += page(route, `${C.name} No. 1 Draft Picks by Year: Every First Pick Since ${R[0].y} | EBK`, desc, [["No. 1 draft picks", route]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${l}">${esc(C.name)}</a>
      <h1 id="gb-h">Every No. 1 pick in the ${C.name} draft</h1>
      <p class="br-now">${N} drafts, newest first, back to ${esc(R[0].name)} in ${R[0].y}.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet fp-top" aria-label="Pull a card">
        <div class="fp-desk" id="fp" data-p="${esc(JSON.stringify(R.map((r) => [r.y, r.club, r.name, `${pos(r)}, ${r.from}`, became(l, r)])))}"><div class="fp-slot"><div class="fp-card" aria-live="polite">${card(L)}</div></div><div class="fp-env" aria-hidden="true"><b>1</b></div></div>
        <div class="fp-side"><h2>Who went first the year you were born?</h2><p class="ga-n">Pick a year and pull the card out of the envelope.</p>
          <div class="fp-pick"><button type="button" id="fp-old" aria-label="One year earlier">&#8592;</button><select id="fp-year" aria-label="Draft year">${R.slice().reverse().map((r) => `<option>${r.y}</option>`).join("")}</select><button type="button" id="fp-new" aria-label="One year later" disabled>&#8594;</button></div>
          <p class="gb-end"><a class="ga-go" href="/${game}">Name them all since ${SINCE}</a></p></div>
        <nav class="ch-jump" aria-label="Jump to a decade">${decades.map((d) => `<a href="#y${d}">${d}s</a>`).join("")}</nav></section>
      <section class="ga-sheet"><h2>Which first picks became MVP?</h2><p class="ga-n">${cap(String(mvp.length))} of ${N} became MVP, and ${hall.length} are in the Hall of Fame.</p>${table(["Player", "MVP", "Draft"], mvp.slice().reverse().map((r) => [esc(who(r)), esc(list(r.mvp.map((y) => lab(l, y)))), r.y]))}
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(cap(v))}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl></section>
${decades.map((d) => `      <section class="ga-sheet ch-ten" id="y${d}"><h2>${d}s</h2>${table(["Draft", "Picked first", "Position"], R.filter((r) => Math.floor(r.y / 10) * 10 === d).reverse().map((r) => [r.y, cell(r), esc(pos(r))]))}</section>`).join("\n")}
      <section class="ga-sheet"><h2>Which team has had the most No. 1 picks?</h2><p class="ga-n">${esc(topSay)}</p>${table(["Team", "Last one", "Picks"], teams.map(([k, rs]) => { const x = rs[rs.length - 1]; return [esc(k), `${esc(x.name)}<br><span>${x.y}</span>`, rs.length]; }))}
        ${never.length ? `<p class="ga-n">The ${esc(list(never))} ${never.length > 1 ? "have" : "has"} never picked first.</p>` : ""}<p class="ga-n">Picks made in an old city or under an old name count for the club it is now.${l === "nba" ? " The Baltimore Bullets, Providence Steamrollers and Pittsburgh Ironmen in this table folded long ago; today’s Wizards are another club." : ""}${l === "nfl" ? " The Boston Yanks folded in 1948." : ""}${l === "nhl" ? " The Winnipeg Jets of 1981 became the Coyotes." : ""}${l === "mlb" ? " Danny Goodwin went first twice: he did not sign in 1971 and was picked again in 1975." : ""}</p></section>
${schools.length ? `      <section class="ga-sheet"><h2>${C.school}</h2>${table(["College", "First picks", "Count"], schools.map(([k, rs]) => [esc(k), rs.slice().reverse().map((r) => `${esc(r.name)} <span>${r.y}</span>`).join("<br>"), rs.length]))}</section>\n` : ""}      <section class="ga-sheet"><h2>More lists</h2><p class="ga-n">Checked ${AS_OF}. ${C.src}</p>
        <p class="gb-end"><a class="ga-go" href="/${game}">Name them all since ${SINCE}</a><a href="/${l === "nhl" ? "nhl/hart-trophy-winners" : l + "/mvp-winners"}">${l === "nhl" ? "Hart Trophy" : C.name + " MVP"} winners by year</a>${Object.entries(P).filter(([k]) => k !== l).map(([k, x]) => `<a href="/${k}/number-one-picks">Every No. 1 pick in the ${x.name} draft</a>`).join("")}</p></section>
    </div>
  </main>
`, '  <script src="/js/first-picks.js"></script>\n');
  }
  console.log(wrote + " of 4 pages written"); if (process.argv.includes("-v")) console.log(out.join("\n"));
}
