/* EBK · one page per season, /<nfl|nba|mlb|nhl>/leaders/<year>: who led every stat, the top five behind them, the champion and what stood out.
 * Called by build_leaders.cjs with the rows it already worked out; the champions come from data/super_bowls.json and data/<league>_titles.json.
 * Sentences are worked out from the rows, and only from stats whose leader held up against a second source in every year (STATS of
 * year_days.cjs). The others (tackles, fantasy points, NHL shots, plus/minus and saves, NBA season totals) are listed, but no sentence rests on them. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc } = require("./page_shell.cjs"), rd = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", f), "utf8"));
const { LEAGUES } = require("./build_titles.cjs"), { STATS } = require("./year_days.cjs");
// seasons that were not the usual length; the figures agree with the most games anybody played in our data
const ODD = {
  nfl: { 2021: "This was the first season of 17 games; before it there were 16." },
  nba: { 2012: "A lockout cut the season to 66 games.", 2020: "The season stopped in March and went on in July with 22 teams, so clubs did not all play the same number of games.", 2021: "The season was cut to 72 games." },
  mlb: { 1994: "A strike ended the season in August and there was no World Series.", 1995: "The strike cut the season to 144 games.", 2020: "The season was cut to 60 games." },
  nhl: { 1993: "The season was 84 games long, up from 80.", 1994: "The season was 84 games long.", 1995: "A lockout cut the season to 48 games.", 2006: "This was the first season after the lockout that wiped out 2004-05.", 2013: "A lockout cut the season to 48 games.", 2020: "The regular season stopped in March, with 68 to 71 games played.", 2021: "The season was cut to 56 games." },
};
const WON = { nba: "the Finals", mlb: "the World Series", nhl: "the Stanley Cup" }, CHAMPS = { nfl: ["/nfl/super-bowl-winners", "Super Bowl winners by year"], nba: ["/nba/champions", "NBA champions by year"], mlb: ["/mlb/world-series-winners", "World Series winners by year"], nhl: ["/nhl/stanley-cup-winners", "Stanley Cup winners by year"] };
const ART = { nfl: "Passing, Rushing, Receiving and Sacks", nba: "Points, Rebounds, Assists and More", mlb: "Home Runs, RBI, Hits, Strikeouts", nhl: "Points, Goals, Assists and Wins" };
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], day = (d) => `${M[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;
const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];

const has = (sport) => sport in CHAMPS;
const shelf = (sport, years, here) => `<nav class="ls-shelf" data-l="${sport}" aria-label="Every season">${years.slice().sort((a, b) => a.y - b.y).map((x) => `<a href="/${sport}/leaders/${x.label}"${x.y === here ? ' aria-current="page"' : ""} aria-label="${x.label}">${x.label.length > 4 ? x.label.slice(2) : x.label}</a>`).join("")}</nav>`;

// { sport, C, L, S, club, clubs, eras, list, words, cap } of build_leaders.cjs; returns how many pages changed
function build({ sport, C, L, S, club, clubs, list, words, cap }) {
  const page = shell(sport, C, ["study", "answers", "leaders", "season"]), nick = Object.fromEntries(L.franchises.map((f) => [f.key, f.name])), win = {}, T = LEAGUES[sport], key = (n) => (L.franchises.find((f) => n.endsWith(" " + f.name)) || {}).key;
  if (sport === "nfl") rd("super_bowls.json").games.forEach((g) => { win[+g.date.slice(0, 4) - 1] = { W: key(g.win), X: key(g.lose), win: g.win, lose: g.lose, score: `${g.ws}-${g.ls}`, date: g.date, what: "Super Bowl " + g.sb }; });
  else rd(sport + "_titles.json").series.filter((s) => s[1] === T.top).forEach(([y, , d, W, X, a, b, wn, ln]) => { win[y] = { W, X, win: wn || `${T.city[W]} ${nick[W]}`, lose: ln || `${T.city[X]} ${nick[X]}`, score: `${a}-${b}`, date: d, what: WON[sport] }; });
  const years = S[0].seasons, sure = new Set(STATS[sport].map((x) => x[0])), the = sport === "mlb" ? "MLB" : "the " + C.name, all = new Map(S.map((s) => [s, new Map(s.seasons.map((x) => [x.y, x]))]));
  let wrote = 0;
  years.forEach((Y, at) => {
    const y = Y.y, lab = Y.label, w = win[y]; if (!w && at && !(sport === "mlb" && y === 1994)) throw new Error(`${sport} ${lab}: no champion`);
    const R = S.map((s) => { const x = all.get(s).get(y); return x && { s, x, rows: s.all.filter((p) => p.season === y) }; }).filter(Boolean), firm = R.filter((r) => sure.has(r.s.slug));
    const say = [];
    if (w) { const names = new Set(R.flatMap((r) => r.rows).flatMap((p) => clubs(p).map((t) => L.keyOf(t)))); if (!names.has(w.W) || !names.has(w.X)) throw new Error(`${sport} ${lab}: ${w.win} or ${w.lose} is no club of that season`);
      say.push(`The <b>${esc(w.win)}</b> beat the ${esc(w.lose)} ${w.score} to win ${w.what} on ${day(w.date)}.`); }
    else if (!at) say.push(`${cap(WON[sport] || "the Super Bowl")} had not been played when this page was made.`); // the newest season, before its last game
    if (ODD[sport][y]) say.push(ODD[sport][y]);
    // led in more than one thing
    const men = new Map(); for (const r of firm) for (const p of r.x.hi) men.set(p.id, [...(men.get(p.id) || []), [r, p]]);
    const many = [...men.values()].filter((a) => a.length > 1).sort((a, b) => b.length - a.length);
    for (const a of many.slice(0, 2)) say.push(`${esc(a[0][1].name)} ${a.some(([r]) => r.x.hi.length > 1) ? "led or shared the lead" : C.lead} in ${list(a.map(([r]) => r.s.noun))}.`);
    // the best of the whole window
    const big = firm.filter((r) => r.x.hi.length === 1).map((r) => [+String(r.s.rank(r.x.hi[0])).replace("T", ""), r]).filter(([k, r]) => k <= 3 && !String(r.s.rank(r.x.hi[0])).startsWith("T")).sort((a, b) => a[0] - b[0]);
    for (const [k, r] of big.slice(0, 3)) say.push(`${r.s.show(r.s.v(r.x.hi[0]))} ${r.s.noun} for ${esc(r.x.hi[0].name)}: the ${k > 1 ? ORD[k] + " " : ""}most in a season since ${r.s.since}.`);
    // the same leader as the year before
    const again = new Map(); for (const r of firm) { if (r.x.hi.length > 1) continue; const p = r.x.hi[0], m = all.get(r.s); let n = 1; while (m.has(y - n) && m.get(y - n).hi.some((q) => q.id === p.id)) n++; if (n < 2) continue;
      const k = [p.id, n, m.has(y - n)].join(); again.set(k, [n, m.has(y - n), p, [...(again.has(k) ? again.get(k)[3] : []), r.s.noun]]); }
    // a run that reaches back to our first season may be longer than we can see
    for (const [n, whole, p, what] of [...again.values()].sort((a, b) => b[0] - a[0]).slice(0, 2)) say.push(`${esc(p.name)} was on top in ${list(what)} ${whole && ORD[n] ? `for the ${ORD[n]} year in a row` : "again, as in the season before"}.`);
    const race = firm.filter((r) => r.x.hi.length === 1 && r.x.next).map((r) => [(r.s.v(r.x.hi[0]) - r.s.v(r.x.next)) / r.s.v(r.x.hi[0]), r]).sort((a, b) => a[0] - b[0]);
    if (race.length > 1) { const c = race[0][1], f = race[race.length - 1][1], line = (r) => `${esc(r.x.hi[0].name)} had ${r.s.show(r.s.v(r.x.hi[0]))}, the next best ${r.s.show(r.s.v(r.x.next))}`; say.push(`The closest race was for ${c.s.noun}: ${line(c)}. The clearest was for ${f.s.noun}: ${line(f)}.`); }
    if (w) { const on = new Map(); let open = false; for (const r of R) for (const p of r.x.hi) { const at = clubs(p).map((t) => L.keyOf(t)); if (!at.includes(w.W)) continue; if (at.length > 1) open = true; else on.set(p.id, p.name); }
      if (on.size) say.push(`Of the leaders above, ${on.size === 1 && !open ? "only " : ""}${esc(list([...on.values()]))} played for the champions.`); else if (!open) say.push("None of the leaders above played for the champions."); }

    const lead = R.filter((r) => r.x.hi.length <= 4), names = new Set(lead.flatMap((r) => r.x.hi.map((p) => p.id))).size, top = (s) => s.v(s.all[0]);
    const li = (r, p) => `<li data-p="${esc(p.id)}" style="--w:${Math.max(2, 100 * r.s.v(p) / top(r.s)).toFixed(1)}%"><div><i>${esc(cap(r.s.name))}</i><b>${esc(p.name)}</b><span>${esc(club(p))}</span></div><em>${r.s.show(r.s.v(p))}</em></li>`;
    const five = (r) => { const v = r.s.v, a = r.rows, e = v(a[Math.min(4, a.length - 1)]), inn = a.filter((p) => v(p) >= e), cut = inn.length > 7 ? a.filter((p) => v(p) > e) : inn, rk = (p) => a.findIndex((q) => v(q) === v(p)) + 1, tie = inn.length - cut.length;
      return `<div><h3><a href="/${r.s.route}">${esc(cap(r.s.name))}</a></h3><ol>${cut.map((p) => `<li><i>${rk(p)}</i><span><b>${esc(p.name)}</b> ${esc(club(p))}</span><em>${r.s.show(v(p))}</em></li>`).join("")}${tie ? `<li><i>${cut.length + 1}</i><span>${words(tie)[0].toUpperCase() + words(tie).slice(1)} players level</span><em>${r.s.show(e)}</em></li>` : ""}</ol></div>`; };
    const older = years[at + 1], newer = years[at - 1], h = `${lab} ${C.name} season leaders`, told = new Set(), first = lead.filter((r) => sure.has(r.s.slug) && r.x.hi.length < 3 && r.x.hi.every((p) => !told.has(p.id)) && r.x.hi.forEach((p) => told.add(p.id)) === undefined).slice(0, 3).map((r) => `${r.x.hi.map((p) => p.name).join(" and ")} (${r.s.show(r.s.v(r.x.hi[0]))} ${r.s.noun})`);
    const notes = [C.note.replace(/ 2004-05 is missing.*$/, ""), ...new Set(R.map((r) => r.s.o.note).filter(Boolean).filter((n) => !/NBA's own line/.test(n) && !(y >= 1990 && /1980s/.test(n))))]; if (sport === "nba") notes.push("Per-game leaders had to meet the NBA’s own line for games played or totals.");
    if (sport === "mlb") notes.push("A leader here is the best of both leagues together, so the name can differ from the American or National League leader.");
    wrote += page(`${sport}/leaders/${lab}`, `${lab} ${C.name} Leaders: ${ART[sport]} | EBK`, `Who led ${the} in ${lab}: ${list(first)}.${w ? ` Champions: ${w.win}.` : ""} Top fives and a quiz.`, [["Season leaders", `${sport}/leaders`], [lab, `${sport}/leaders/${lab}`]], `  <main data-ld="${esc(JSON.stringify({ what: h }))}">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}/leaders">${C.name} season leaders</a>
      <h1 id="gb-h">${h}</h1>
      <p class="ls-step">${older ? `<a href="/${sport}/leaders/${older.label}" rel="prev">${older.label}</a>` : ""}${newer ? `<a href="/${sport}/leaders/${newer.label}" rel="next">${newer.label}</a>` : ""}</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet" id="top"><h2>Who led ${the} in ${lab}</h2>
        <div class="ld-game" id="ld-game" data-names="${names}"><p class="ga-n">How well do you remember ${lab}? Hide the names and call them out. Three misses and it is over.</p><button type="button" class="ga-go" id="start-btn">Hide the names</button></div>
        <ol class="ld-list ls-lead" id="ld-top">${lead.map((r) => r.x.hi.map((p) => li(r, p)).join("")).join("")}</ol>
        <p class="ga-n">The longer the gold line, the closer that total is to the best season since ${C.since}.</p></section>
      <section class="ga-sheet ls-first" data-spoil><div class="ls-book" data-l="${sport}"><p>${C.name}</p><b>${lab}</b><span>${w ? esc(w.win) : at ? "No champion" : "Champion to come"}</span></div>
        <div><h2>The season in short</h2>${say.filter(Boolean).map((t) => `<p class="ga-n">${t}</p>`).join("")}</div></section>
      <section class="ga-sheet" data-spoil><h2>The top five in every stat</h2><div class="ls-five">${R.map(five).join("")}</div>
        <p class="ga-n">${esc(notes.join(" "))}</p></section>
      <section class="ga-sheet"><h2>Take another season off the shelf</h2>${shelf(sport, years, y)}
        <p class="gb-end"><a class="ga-go" href="/${sport}/name-the-year">Name the ${C.name} year</a><a href="/${sport}/compare">Compare two players</a><a href="${CHAMPS[sport][0]}">${CHAMPS[sport][1]}</a><a href="/${sport}/leaders">The biggest seasons since ${C.since}</a><a href="/${sport}">All ${C.name} games</a></p></section>
    </div>
  </main>
`, `  <script src="/js/leaders.js"></script>\n`);
  });
  return [wrote, years.length];
}
module.exports = { build, has, shelf };
