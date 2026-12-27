#!/usr/bin/env node
/* EBK · who won the MVP, by year: /nfl/mvp-winners, /nba/mvp-winners, /mlb/mvp-winners, /nhl/hart-trophy-winners and /cfb/heisman-winners.
 *   node tools/build_mvps.cjs   # after data/mvps.json changed (tools/mvp_data.cjs), then build_names.cjs, page_meta, gen_sitemap, stamp_assets
 * The same winners are a list to name against the clock (/<league>/name-them-all/mvp, /cfb/name-them-all/heisman): build_names.cjs takes them from
 * AWARDS here. Winners and season lines: data/mvps.json, each on two sources. Nothing is typed in here but club names of the past. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), D = require("../data/mvps.json");
const AS_OF = "December 26, 2026", split = (l) => l === "nba" || l === "nhl", lab = (l, y) => split(l) ? `${y - 1}-${String(y).slice(2)}` : String(y), num = (n) => n.toLocaleString("en-US"), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], cap = (s) => s[0].toUpperCase() + s.slice(1);
const WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], w = (n) => WORDS[n] || String(n), times = (n) => n === 1 ? "once" : n === 2 ? "twice" : w(n) + " times";
/* the club of today for a club of the past (its nickname then: its nickname now); by city where the nickname alone would be wrong */
const MOVED = { nfl: { Redskins: "Commanders", Oilers: "Titans" }, nba: { "Baltimore Bullets": "Wizards", "Cincinnati Royals": "Kings", "Buffalo Braves": "Clippers" }, mlb: { Indians: "Guardians" }, nhl: { "Black Hawks": "Blackhawks", "Ottawa Senators|1924": "Original Senators", "Hamilton Tigers": "Hamilton Tigers", "Montreal Maroons": "Montreal Maroons", "New York Americans": "New York Americans", "Brooklyn Americans": "New York Americans" }, cfb: {} };
const nick = (l, c) => l === "cfb" ? c : (/ (Trail Blazers|Red Sox|White Sox|Blue Jays|Maple Leafs|Red Wings|Black Hawks|Golden Knights|Blue Jackets)$/.exec(c) || [])[1] || c.split(" ").pop();
const today = (l, r, c) => MOVED[l][c + "|" + r.y] || MOVED[l][c] || MOVED[l][nick(l, c)] || nick(l, c);
const who = (r) => (r.name === "Lew Alcindor" ? r.now : r.now || r.name).replace(/^([A-Z])\. ([A-Z])\. /, "$1.$2. "), shown = (r) => r.name === "Lew Alcindor" ? "Lew Alcindor, later Kareem Abdul-Jabbar" : who(r);
const POS = { Quarterback: "QB", "Running back": "RB", Fullback: "FB", "Defensive tackle": "DT", Placekicker: "K", Linebacker: "LB", "Power forward": "PF", "Small forward": "SF", "Point guard": "PG", "Shooting guard": "SG", Centre: "C", Center: "C", Defenceman: "D", Goaltender: "G", "Left wing": "LW", "Right wing": "RW" };
const one = (x) => (Math.round(x * 10 + 1e-9) / 10).toFixed(1), LINE = {
  QB: ([y, t, i]) => `${num(y)} yards, ${t} touchdowns, ${i} interceptions`, RB: ([y, t]) => `${num(y)} rushing yards, ${t} rushing touchdowns`,
  NBA: ([g, p, r, a]) => `${one(p / g)} points, ${one(r / g)} rebounds, ${one(a / g)} assists`,
  BAT: ([ab, h, hr, rbi, sb]) => `${(h / ab).toFixed(3).replace(/^0/, "")}, ${hr} HR, ${rbi} RBI${sb >= 30 ? `, ${sb} SB` : ""}`, PIT: ([W, L, ip, er, k, sv]) => `${W}-${L}, ${(er * 27 / ip).toFixed(2)} ERA, ${sv >= 20 ? sv + " saves" : k + " K"}`,
  FWD: ([g, a, p]) => `${g} goals, ${a} assists, ${p} points`, GOL: ([W, , so]) => `${W} wins, ${so} shutouts` };
const line = (r) => r.v ? LINE[r.job](r.v) : r.cls || "";
/* 2003, 2004 and 2008 to 2010 */
const runs = (l, ys) => { const a = []; for (const y of ys.slice().sort((p, q) => p - q)) { const e = a[a.length - 1]; if (e && y - e[1] === 1 || e && y === e[1]) e[1] = y; else a.push([y, y]); } return list(a.flatMap(([p, q]) => p === q ? [lab(l, p)] : q - p === 1 ? [lab(l, p), lab(l, q)] : [lab(l, p) + " to " + lab(l, q)])); };
const P = {
  nfl: { name: "NFL", route: "nfl/mvp-winners", game: "nfl/name-them-all/mvp", slug: "mvp", short: "MVPs", a: "NFL MVP", h: "NFL MVP winners by year", title: "NFL MVP Winners by Year: Every Winner Since 1957 | EBK", crumb: "MVP winners", more: ["/nfl/super-bowl-winners", "Super Bowl winners by year"],
    src: "This is the award of the Associated Press, from 1957 on. Winners are checked on Wikipedia’s list and ESPN’s awards record, with Sports Illustrated and Fox Sports where ESPN has none. Season lines agree in two of ESPN, Stats Crew, NFL.com and Wikipedia. The award for a season is given the February after it." },
  nba: { name: "NBA", route: "nba/mvp-winners", game: "nba/name-them-all/mvp", slug: "mvp", short: "MVPs", a: "NBA MVP", h: "NBA MVP winners by year", title: "NBA MVP Winners by Year: Every Winner Since 1956 | EBK", crumb: "MVP winners", more: ["/nba/champions", "NBA champions by year"],
    src: "Winners are checked on Wikipedia’s list and ESPN’s awards record. Season lines agree in two of ESPN, Basketball Reference and Wikipedia. The league calls the award the Michael Jordan Trophy. MVPs of the ABA are not in this list." },
  mlb: { name: "MLB", route: "mlb/mvp-winners", game: "mlb/name-them-all/mvp", slug: "mvp", short: "MVPs", a: "MVP", h: "MLB MVP winners by year", title: "MLB MVP Winners by Year: AL and NL Since 1931 | EBK", crumb: "MVP winners", more: ["/mlb/world-series-winners", "World Series winners by year"],
    src: "This is the writers’ award, one in each league since 1931. The leagues’ own awards before that are not in this list. Winners are checked on Wikipedia’s list and ESPN’s awards record; season lines agree in two of ESPN, MLB, Baseball Reference and Wikipedia. Roger Maris has 141 RBI for 1961: the record was corrected from 142." },
  nhl: { name: "NHL", route: "nhl/hart-trophy-winners", game: "nhl/name-them-all/mvp", slug: "mvp", short: "MVPs", a: "Hart Trophy", h: "Hart Trophy winners by year", title: "Hart Trophy Winners by Year: Every NHL MVP Since 1924 | EBK", crumb: "Hart Trophy winners", more: ["/nhl/stanley-cup-winners", "Stanley Cup winners by year"],
    src: "The Hart Memorial Trophy is the NHL’s MVP award. Winners are checked on Wikipedia’s list and ESPN’s awards record. Season lines are the NHL’s own, checked against ESPN or Wikipedia. The 2004-05 season was lost to a lockout." },
  cfb: { name: "College football", route: "cfb/heisman-winners", game: "cfb/name-them-all/heisman", slug: "heisman", short: "Heisman winners", a: "Heisman", h: "Heisman Trophy winners by year", title: "Heisman Trophy Winners by Year: Everyone Since 1935 | EBK", crumb: "Heisman winners", more: ["/cfb/national-champions", "College football champions by year"],
    src: "Winners are checked on Wikipedia’s list and ESPN’s awards record. Reggie Bush gave his 2005 trophy back in 2010; the Heisman Trust returned it to him in 2024, so he is in this list." } };
/* on a slot of the board there is room for two stretches of years */
const short = (l, ys) => { const t = runs(l, ys), a = ys.slice().sort((p, q) => p - q); return t.split(/, | and /).length < 3 ? t : `${ys.length} times, ${lab(l, a[0])} to ${lab(l, a[a.length - 1])}`; };
/* what build_names.cjs makes a board of: { league: { slug, label, unit, since, lists: { ALL or AL and NL: [[name, years, club]] } } } */
const men = (l, rows) => { const m = new Map(); for (const r of rows) { const k = who(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const clubs = (l, r) => r.club.split(" / ");
const AWARDS = Object.fromEntries(Object.entries(P).map(([l, C]) => { const cut = l === "mlb" ? { AL: D.mlb.filter((r) => r.lg === "AL"), NL: D.mlb.filter((r) => r.lg === "NL") } : { ALL: D[l] };
  return [l, { slug: C.slug, label: C.short, since: lab(l, D[l][0].y), to: lab(l, D[l][D[l].length - 1].y), route: C.game, page: C.route, a: C.a, name: C.name, lists: Object.fromEntries(Object.entries(cut).map(([k, rows]) => [k, [...men(l, rows)].map(([n, rs]) => { const c = [...new Set(rs.flatMap((r) => clubs(l, r).map((x) => nick(l, x))))]; return [n, short(l, rs.map((r) => r.y)), "", list(c)]; })])) }]; }));
module.exports = { AWARDS };
if (require.main === module) {
  const table = (heads, rows, pair) => `<div class="ld-t${pair ? " is-pair" : ""}"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  let wrote = 0; const out = [];
  for (const [l, C] of Object.entries(P)) {
    const R = D[l], last = R.filter((r) => r.y === R[R.length - 1].y), Y = last[0].y, by = men(l, R), names = [...by.entries()].sort((a, b) => b[1].length - a[1].length || b[1][b[1].length - 1].y - a[1][a[1].length - 1].y), top = names.filter((x) => x[1].length === names[0][1].length), again = names.filter((x) => x[1].length > 1);
    const data = JSON.parse(fs.readFileSync(path.join(PUB, "data", l === "nfl" ? "" : l, "players.json"), "utf8")).players, face = (r) => { const p = data.filter((x) => x.name === who(r) && x.headshot).sort((a, b) => b.season - a.season)[0]; return p ? p.headshot : ""; };
    const win = {}; new Function("window", fs.readFileSync(path.join(PUB, `js/${l === "nfl" ? "" : l + "-"}teams.js`), "utf8"))(win);
    const team = new Map(); for (const r of R) for (const c of clubs(l, r)) { const k = today(l, r, c); team.set(k, [...(team.get(k) || []), r]); } const teams = [...team.entries()].sort((a, b) => b[1].length - a[1].length || b[1][b[1].length - 1].y - a[1][a[1].length - 1].y);
    const known = win[l.toUpperCase()].franchises.map((f) => f.name), never = l === "cfb" ? [] : known.filter((n) => !team.has(n) && n !== "Coyotes").sort(); if (l !== "cfb") for (const k of team.keys()) if (!known.includes(k) && !/^(Original Senators|Hamilton Tigers|Montreal Maroons|New York Americans)$/.test(k)) throw new Error(l + ": no club of today: " + k);
    // won it in a row
    const row = names.flatMap(([n, rs]) => { const ys = [...new Set(rs.map((r) => r.y))].sort((a, b) => a - b), a = []; for (const y of ys) { const e = a[a.length - 1]; if (e && y - e[1] === 1) e[1] = y; else a.push([y, y]); } return a.filter(([p, q]) => q > p).map(([p, q]) => [n, p, q]); }).sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]) || b[1] - a[1]), run = row.filter((x) => x[2] - x[1] === row[0][2] - row[0][1]);
    const pos = new Map(); for (const r of R) { const k = POS[r.pos] || r.pos; r.p = k; pos.set(k, (pos.get(k) || 0) + 1); }
    const facts = [[run.length > 1 && run.length < 4 || run.length === 1 ? "Most in a row" : "In a row", String(row[0][2] - row[0][1] + 1), run.length < 5 ? `${list(run.map((x) => `${x[0]} (${lab(l, x[1])} to ${lab(l, x[2])})`))}.` : `${run.length} players have done it, the last of them ${run[0][0]}.`]];
    if (l === "nfl") { const n = R.filter((r) => r.p === "QB").length, x = R.filter((r) => r.p !== "QB").pop(), d = R.filter((r) => /^(DT|LB)$/.test(r.p)); facts.push(["Quarterbacks", `${n} of ${R.length}`, `The last winner who was not one: ${who(x)}, ${x.y}.`], ["Defenders", String(d.length), `${list(d.map((r) => `${who(r)} (${r.y})`))}.`]); }
    if (l === "nba") { const n = R.filter((r) => r.p === "C").length, g = R.filter((r) => r.p === "SG").pop(); facts.push(["Centers", `${n} of ${R.length}`, `The last was ${who(R.filter((r) => r.p === "C").pop())}, ${lab(l, R.filter((r) => r.p === "C").pop().y)}.`], ["Last shooting guard", lab(l, g.y), `${who(g)}, ${g.club}.`]); }
    if (l === "mlb") { const p = R.filter((r) => r.job === "PIT"), x = p[p.length - 1]; const both = [...by.entries()].filter(([, rs]) => new Set(rs.map((r) => r.lg)).size > 1); facts.push(["Pitchers", `${p.length} of ${R.length}`, `The last was ${who(x)}, ${x.y}. Shohei Ohtani’s awards are counted with the hitters.`], ["In both leagues", String(both.length), `${list(both.map((x) => x[0]))}.`]); }
    if (l === "nhl") { const g = R.filter((r) => r.p === "G"), d = R.filter((r) => r.p === "D"); facts.push(["Goalies", `${g.length} of ${R.length}`, `The last was ${who(g[g.length - 1])}, ${lab(l, g[g.length - 1].y)}.`], ["Defensemen", String(d.length), `The last was ${who(d[d.length - 1])}, ${lab(l, d[d.length - 1].y)}.`]); }
    if (l === "cfb") { const f = R.filter((r) => r.cls === "Freshman"), q = R.filter((r) => /QB/.test(r.p)); facts.push(["Freshmen", String(f.length), `${list(f.map((r) => `${who(r)} (${r.y})`))}.`], ["Quarterbacks since 2000", `${q.filter((r) => r.y >= 2000).length} of ${R.filter((r) => r.y >= 2000).length}`, `The last winner who was not one: ${who(R.filter((r) => !/QB/.test(r.p)).pop())}, ${R.filter((r) => !/QB/.test(r.p)).pop().y}.`]); }
    const decades = [...new Set(R.map((r) => Math.floor(r.y / 10) * 10))].reverse(), cell = (r) => `<b>${esc(shown(r))}</b><br><span>${esc(r.club.replace(" / ", " and "))}${line(r) ? `<br>${esc(line(r)).replace(/(\d) (?=[A-Za-z])/g, "$1&nbsp;")}` : ""}</span>`, yrs = (d) => [...new Set(R.filter((r) => Math.floor(r.y / 10) * 10 === d).map((r) => r.y))].sort((a, b) => b - a), of = (y, g) => R.filter((r) => r.y === y && (!g || r.lg === g));
    const ten = (d) => l === "mlb" ? table(["Year", "American League", "National League"], yrs(d).map((y) => [y, ...["AL", "NL"].map((g) => of(y, g).map(cell).join("<br>"))]), true) : table([split(l) ? "Season" : "Year", "Winner", "Position"], yrs(d).map((y) => [lab(l, y), of(y).map(cell).join("<br>"), of(y).map((r) => r.p).join(", ")]));
    const topSay = top.length < 4 ? `${list(top.map((x) => x[0]))} ${top.length > 1 ? "have" : "has"} won ${top.length > 1 ? "it " + times(top[0][1].length) + " each" : `it ${times(top[0][1].length)}, more than anybody`}` : `${top.length} players have won it ${times(top[0][1].length)}`;
    const now = last.length === 1 ? `${who(last[0])} of ${l === "cfb" ? "" : "the "}${last[0].club} won the ${lab(l, Y)} ${C.a}` : `${list(last.map((r) => `${who(r)} (${r.lg}, ${r.club})`))} are the ${Y} MVPs`, pic = last.map(face);
    const desc = `${now}. Every winner back to ${lab(l, R[0].y)}${l === "cfb" ? ", with school and class" : ", with his season"}, who won it most and the count by ${l === "cfb" ? "school" : "team"}.`;
    const page = shell(l, { name: C.name, art: "name-them-all", artAlt: "Name them all: a hand-worked scoreboard with a slot for every name" }, ["study", "answers", "leaders", "wait", "born"]);
    out.push(`${l}: ${desc.length} ${desc}\n   ${topSay}. never: ${never.join(", ")}\n   ${facts.map((f) => f.join(" | ")).join("\n   ")}\n   faces ${pic.filter(Boolean).length}/${last.length}`);
    wrote += page(C.route, C.title, desc, [[C.crumb, C.route]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${l}">${esc(C.name)}</a>
      <h1 id="gb-h">${C.h}</h1>
      <p class="br-now">${R.length} awards, ${by.size} winners, newest first, back to ${esc(who(R[0]))} in ${lab(l, R[0].y)}.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet">${last.map((r, i) => `<div class="ld-first mv-first">${pic[i] ? `<img src="${esc(pic[i])}" alt="" width="180" height="180" onerror="this.remove()">` : ""}<div><p class="ld-big">${esc(who(r))}</p><p class="ga-n">The ${lab(l, Y)} ${r.lg ? (r.lg === "AL" ? "American League MVP" : "National League MVP") : C.a + (l === "cfb" || l === "nhl" ? " winner" : "")}, ${esc(r.club)}. ${esc(cap(line(r)))}.</p></div></div>`).join("")}
        <p class="gb-end"><a class="ga-go" href="/${C.game}">Name them all from memory</a><a href="${C.more[0]}">${C.more[1]}</a></p>
        <nav class="ch-jump" aria-label="Jump to a decade">${decades.map((d) => `<a href="#y${d}">${d}s</a>`).join("")}</nav></section>
      <section class="ga-sheet"><h2>Who has won the most?</h2><p class="ga-n">${esc(topSay)}. ${cap(again.length > 9 ? String(again.length) : w(again.length))} ${again.length === 1 ? "player has" : "players have"} won it more than once.</p>${table(["Player", "Years", "Won"], again.map(([n, rs]) => [esc(n), esc(runs(l, rs.map((r) => r.y))), rs.length]))}
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${esc(k)}</dt><dd><b>${esc(v)}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl></section>
${decades.map((d) => `      <section class="ga-sheet ch-ten" id="y${d}"><h2>${d}s</h2>${ten(d)}</section>`).join("\n")}
      <section class="ga-sheet"><h2>${l === "cfb" ? "Winners by school" : "Winners by team"}</h2>${table([l === "cfb" ? "School" : "Team", "Last one", "Won"], teams.map(([k, rs]) => { const x = rs[rs.length - 1]; return [esc(k), `${esc(who(x))}<br><span>${lab(l, x.y)}</span>`, rs.length]; }))}
        ${never.length ? `<p class="ga-n">Nobody has won it with ${l === "nhl" ? "today’s " : "the "}${esc(list(never))}.</p>` : ""}${l === "cfb" ? "" : `<p class="ga-n">A club’s winners in an old city or under an old name count for the club it is now.${l === "nhl" ? " Joe Thornton was traded during 2005-06 and counts for both the Bruins and the Sharks." : ""}</p>`}
        <p class="ga-n">Checked ${AS_OF}. ${C.src}</p>
        <p class="gb-end"><a class="ga-go" href="/${C.game}">Name them all from memory</a><a href="/${l}/trivia">${esc(C.name)} trivia</a>${l === "cfb" ? "" : `<a href="/${l}/number-one-picks">Every No. 1 pick in the ${C.name} draft</a>`}${Object.entries(P).filter(([k]) => k !== l).map(([, x]) => `<a href="/${x.route}">${x.h}</a>`).join("")}</p></section>
    </div>
  </main>
`);
  }
  console.log(wrote + " of 5 pages written"); if (process.argv.includes("-v")) console.log(out.join("\n"));
}
