#!/usr/bin/env node
/* EBK · "when did they last win it?" for MLB, the NHL and the NBA: /mlb/world-series, /nhl/stanley-cup and /nba/finals, one page a club, and the game
 * /<sport>/longer-wait (public/js/wait.js).
 *   node tools/titles_data.cjs mlb|nhl|nba --fresh   # when a postseason is over: the data, held against a second source
 *   node tools/build_titles.cjs                  # then page_meta.py, gen_sitemap.py, stamp_assets.py
 * A wait is counted in years: the year of the newest title in the file minus the year of the last one. The NFL's are tools/build_playoffs.cjs. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), ROOT = path.join(__dirname, "..");
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1), many = (n, s) => `${w(n)} ${s}${n === 1 ? "" : "s"}`;
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], day = (d) => `${M[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`;
const table = (heads, rows) => `<div class="ld-t"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const LEAGUES = {
  mlb: { name: "MLB", top: "WS", cup: "World Series", win: "win the World Series", won: "won the World Series", years: ["mlb/world-series-winners", "World Series winners by year"], hub: "mlb/world-series", crumb: "World Series waits", last: "World Series",
    round: (r) => ({ WS: "the World Series", CS: "the League Championship Series", DS: "the Division Series", WC: "the wild card round" }[r]), cell: (r) => ({ WS: "World Series", CS: "Championship Series", DS: "Division Series", WC: "Wild card" }[r]),
    src: "Results are from MLB, checked series by series against the Lahman database through 2021 and game by game against ESPN after that. A tiebreaker game for a place in the playoffs counts as regular season, as it does in the record books.", moved: "A club’s years in an old city or under an old name count.",
    city: { ANA: "Los Angeles", ARI: "Arizona", ATL: "Atlanta", BAL: "Baltimore", BOS: "Boston", CHC: "Chicago", CHW: "Chicago", CIN: "Cincinnati", CLE: "Cleveland", COL: "Colorado", DET: "Detroit", FLA: "Miami", HOU: "Houston", KCR: "Kansas City", LAD: "Los Angeles", MIL: "Milwaukee", MIN: "Minnesota", NYM: "New York", NYY: "New York", OAK: "", PHI: "Philadelphia", PIT: "Pittsburgh", SDP: "San Diego", SEA: "Seattle", SFG: "San Francisco", STL: "St. Louis", TBD: "Tampa Bay", TEX: "Texas", TOR: "Toronto", WSN: "Washington" }, skip: [], note: {} },
  nba: { name: "NBA", top: "Finals", cup: "NBA title", cups: "NBA titles", a: "an NBA title", win: "win the NBA title", won: "won the NBA title", years: ["nba/champions", "NBA champions by year"], hub: "nba/finals", crumb: "NBA title waits", last: "NBA Finals", self: "The NBA Finals.", hubTitle: "Last NBA Championship for Every Team | EBK", first: "first season of the league that became the NBA",
    round: (r) => r === "Finals" ? "the NBA Finals" : /^(Quarter|Semi)/.test(r) ? "the " + r.toLowerCase() : "the " + r.replace(/(First Round|Semifinals|Finals)$/, (m) => m.toLowerCase()), cell: (r) => r === "Finals" ? "NBA Finals" : cap(r.replace(/^(Eastern|Western|Central) /, "").replace("Conference First Round", "First Round").toLowerCase()),
    src: "Results are from Basketball Reference, checked against Wikipedia’s lists of playoff series and champions and, game by game, against FiveThirtyEight’s log through 2015 and ESPN after that. One-game tiebreakers and the round robin of 1954 are not series, so they are not in the lists. A year is the one the season ended in.", moved: "A club’s years in an old city or under an old name count.",
    city: { ATL: "Atlanta", BOS: "Boston", BKN: "Brooklyn", CHA: "Charlotte", CHI: "Chicago", CLE: "Cleveland", DAL: "Dallas", DEN: "Denver", DET: "Detroit", GS: "Golden State", HOU: "Houston", IND: "Indiana", LAC: "Los Angeles", LAL: "Los Angeles", MEM: "Memphis", MIA: "Miami", MIL: "Milwaukee", MIN: "Minnesota", NO: "New Orleans", NY: "New York", OKC: "Oklahoma City", ORL: "Orlando", PHI: "Philadelphia", PHX: "Phoenix", POR: "Portland", SA: "San Antonio", SAC: "Sacramento", TOR: "Toronto", UTAH: "Utah", WSH: "Washington" }, skip: [],
    hubNote: "Titles won in the ABA are not counted. The Pacers won three there (1970, 1972, 1973) and the Nets two (1974, 1976).",
    note: { IND: "The Pacers also won the ABA title in 1970, 1972 and 1973, before they joined the NBA. Those are not in the count here.", BKN: "The Nets also won the ABA title in 1974 and 1976, before they joined the NBA. Those are not in the count here.", CHA: "The Hornets of 1988 to 2002 and the Bobcats count here. The club that left Charlotte in 2002 is today’s Pelicans.", NO: "Counted since the club came to New Orleans in 2002. Its years in Charlotte are with the Hornets.", OKC: "The 1979 title of the Seattle SuperSonics counts here: the club moved to Oklahoma City in 2008." } },
  nhl: { name: "NHL", top: "SCF", cup: "Stanley Cup", win: "win the Stanley Cup", won: "won the Stanley Cup", years: ["nhl/stanley-cup-winners", "Stanley Cup winners by year"], hub: "nhl/stanley-cup", crumb: "Stanley Cup waits", last: "Stanley Cup Final",
    round: (r) => "the " + ({ SCF: "Stanley Cup Final", "1st Round": "first round", "2nd Round": "second round", "Stanley Cup Qualifiers": "2020 qualifying round", "Western Conference Finals": "Western Conference Final", "Eastern Conference Finals": "Eastern Conference Final", "Conference Finals": "conference final", "Division Finals": "division final", "NHL Final": "NHL final", "NHL Semifinal": "NHL semifinal", "Stanley Cup Semifinal": "Stanley Cup semifinal", "Stanley Cup Semifinals": "Stanley Cup semifinals" }[r] || r.toLowerCase()), cell: (r) => ({ SCF: "Stanley Cup Final", "1st Round": "First round", "2nd Round": "Second round", "Stanley Cup Qualifiers": "Qualifying round" }[r] || r.replace("Finals", "Final").replace(/ ([SQP])/, (m) => m.toLowerCase())),
    src: "Results are from the NHL, checked series by series against Wikipedia’s lists of playoff series and champions. The 1919 final was stopped by the flu and has no winner, and there were no playoffs in 2005. A year is the spring the playoffs were played in.", moved: "A club’s years in an old city or under an old name count, except the first Winnipeg Jets, who moved to Arizona.",
    city: { ANA: "Anaheim", BOS: "Boston", BUF: "Buffalo", CGY: "Calgary", CAR: "Carolina", CHI: "Chicago", COL: "Colorado", CBJ: "Columbus", DAL: "Dallas", DET: "Detroit", EDM: "Edmonton", FLA: "Florida", LAK: "Los Angeles", MIN: "Minnesota", MTL: "Montreal", NSH: "Nashville", NJD: "New Jersey", NYI: "New York", NYR: "New York", OTT: "Ottawa", PHI: "Philadelphia", PIT: "Pittsburgh", SJS: "San Jose", SEA: "Seattle", STL: "St. Louis", TBL: "Tampa Bay", TOR: "Toronto", UTA: "Utah", VAN: "Vancouver", VGK: "Vegas", WSH: "Washington", WPG: "Winnipeg" }, skip: ["ARI"], // the Coyotes, gone since 2024
    note: { MTL: "The Canadiens also won the Cup in 1916, before there was an NHL. That one is not in the count here.", OTT: "The first Ottawa Senators won the Cup four times between 1920 and 1927. They were another club, so those are not counted here.", WPG: "This club came from Atlanta in 2011. The first Winnipeg Jets, who moved to Arizona in 1996, are not counted here." } },
};
module.exports = { LEAGUES };
if (require.main === module) for (const sport of process.argv[2] ? [process.argv[2]] : Object.keys(LEAGUES)) build(sport, LEAGUES[sport]);

function build(sport, C) {
  const win = {}; new Function("window", fs.readFileSync(path.join(PUB, `js/${sport}-teams.js`), "utf8"))(win); const L = win[sport.toUpperCase()], D = JSON.parse(fs.readFileSync(path.join(ROOT, `data/${sport}_titles.json`), "utf8"));
  const S = D.series.map(([year, round, date, W, X, a, b, wn, ln]) => ({ year, round, date, W, X, a, b, wn, ln })), tops = S.filter((s) => s.round === C.top), NOW = tops[tops.length - 1].year, FIRST = S[0].year, nick = Object.fromEntries(L.franchises.map((f) => [f.key, f.name]));
  if (S[S.length - 1].round !== C.top) throw new Error(sport + ": a postseason that is still being played");
  // the other club under the name it had then; the first Ottawa Senators are not today's, nor the first Baltimore Bullets the Wizards
  const foeName = (g) => g.then ? (g.foe === "" && /^(Ottawa Senators|Baltimore Bullets)$/.test(g.then) ? "first " + g.then : g.then) : nick[g.foe];
  const T = L.franchises.filter((f) => !C.skip.includes(f.key)).map(({ key, name }) => {
    const all = S.filter((s) => s.W === key || s.X === key).map((s) => { const won = s.W === key; return { year: s.year, round: s.round, date: s.date, won, foe: won ? s.X : s.W, then: won ? s.ln : s.wn, me: won ? s.wn : s.ln, hi: s.a, lo: s.b }; });
    const last = (f) => all.filter(f).pop() || null, any = all[all.length - 1]; if (!any) throw new Error(name + ": never in the playoffs?"); if (C.city[key] == null) throw new Error("no city for " + key);
    const rings = all.filter((g) => g.won && g.round === C.top), finals = all.filter((g) => g.round === C.top), ring = last((g) => g.won && g.round === C.top), won = last((g) => g.won), W = all.filter((g) => g.won).length;
    return { key, name, full: (C.city[key] + " " + name).trim(), slug: slug(name), route: C.hub + "/" + slug(name), all, any, rings, finals, ring, won, final: finals[finals.length - 1] || null, W, X: all.length - W, trips: new Set(all.map((g) => g.year).concat((D.also || {})[key] || [])).size, wait: ring ? NOW - ring.year : -1, dry: NOW - any.year, sw: won ? NOW - won.year : -1, game: D.wins ? D.wins[key] : null };
  });
  const logo = (t, px) => `<span class="po-l"><img src="${esc(L.logo(t.key))}" alt="" width="${px}" height="${px}"${px < 60 ? ` loading="lazy"` : ""} onerror="this.remove()"></span>`, link = (t) => `<a href="/${t.route}">${esc(t.name)}</a>`;
  const score = (g) => g.hi === g.lo ? `${g.hi}-${g.lo} and on total goals` : `${g.hi}-${g.lo}`, line = (g) => `${g.won ? "beat" : "lost to"} the ${foeName(g)} ${score(g)} in ${C.round(g.round)}`, years = (n) => n === 1 ? "1 year" : n + " years", ago = (n) => n === 0 ? "They are the champions." : `That is ${n === 1 ? "one year" : years(n)} ago.`, was = (g) => g.me ? ` They were the ${g.me} then.` : "";
  const src = `<p class="ga-n">Counted through the ${NOW} ${C.last}, which ended on ${day(D.asOf)}. ${C.src} ${C.moved}</p>`;
  const page = shell(sport, { name: C.name, art: sport + "-longer-wait", artAlt: "Which club has waited longer? Two trophy cases, one ring of cobweb for every year." }, ["study", "answers", "leaders", "college", "wait"]);
  const never = T.filter((t) => !t.ring).sort((a, b) => b.finals.length - a.finals.length || a.name.localeCompare(b.name)), had = T.filter((t) => t.ring).sort((a, b) => a.ring.date < b.ring.date ? -1 : 1), top = had[0]; let wrote = 0;
  const lostOnes = (t) => !t.finals.length ? C.cups ? `They have never played in the ${C.last}.` : "They have never played in one." : `They have played in ${C.cups ? `the ${C.last} ${["", "once", "twice"][t.finals.length] || w(t.finals.length) + " times"}` : w(t.finals.length)} and lost ${t.finals.length === 1 ? "it" : t.finals.length === 2 ? "both" : "them all"}, the last in ${t.final.year}, ${t.final.hi}-${t.final.lo} to the ${foeName(t.final)}.`;

  for (const t of T) {
    const near = T.filter((x) => x !== t).sort((a, b) => t.ring ? Math.abs((a.wait < 0 ? 999 : a.wait) - t.wait) - Math.abs((b.wait < 0 ? 999 : b.wait) - t.wait) || a.name.localeCompare(b.name) : a.wait - b.wait || a.name.localeCompare(b.name)).filter((x) => t.ring || !x.ring).slice(0, 11), foes = {};
    t.all.forEach((g) => { if (!g.foe) return; const f = foes[g.foe] = foes[g.foe] || [0, 0]; f[g.won ? 0 : 1]++; }); const met = Object.entries(foes).filter(([k, f]) => f[0] + f[1] > 1 && T.some((x) => x.key === k)).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1] || nick[a[0]].localeCompare(nick[b[0]])).slice(0, 6);
    const facts = [[`${C.cups || (C.cup === "Stanley Cup" ? "Stanley Cups" : "World Series")} won`, t.rings.length ? String(t.rings.length) : "None", t.rings.length ? `${t.rings.map((g) => g.year).reverse().join(", ")}.` : t.finals.length ? `${cap(many(t.finals.length, "final"))} lost: ${t.finals.map((g) => g.year).reverse().join(", ")}.` : `They have never reached the ${C.last}.`],
      ...(t.final && t.final !== t.ring && t.ring ? [[`Last ${C.last} played`, String(t.final.year), `Lost ${t.final.hi}-${t.final.lo} to the ${foeName(t.final)}.`]] : []),
      ["Last playoff series won", t.won ? day(t.won.date) : "Never", t.won ? t.won === t.ring ? C.self || `The ${C.last} itself.` : `${cap(line(t.won))}.` : `They have not won one yet.`],
      ...(t.game ? [["Last playoff game won", day(t.game[0]), `${t.game[2]}-${t.game[3]} over the ${nick[t.game[1]]}.`]] : []),
      ["Last time in the playoffs", String(t.any.year), t.any === t.ring ? `They ${C.won}.` : `${cap(line(t.any))}.${t.dry ? ` ${cap(many(t.dry, "year"))} out since.` : ""}`]];
    const row = (g, i, a) => [i && a[i - 1].year === g.year ? `<span class="sr">${g.year}</span>` : g.year, `${esc(foeName(g))}<br><span>${C.cell(g.round)}</span>`, `<span class="po-r${g.won ? " is-w" : ""}">${g.won ? "Won" : "Lost"}</span> <span class="po-n">${g.hi}-${g.lo}</span>${g.hi === g.lo ? "<br><span>total goals</span>" : ""}`], list = t.all.slice().reverse(), cut = list.length > 16 ? list.findIndex((g, i) => i >= 12 && g.year !== list[i - 1].year) : -1, a = cut > 0 ? list.slice(0, cut) : list, b = cut > 0 ? list.slice(cut) : [];
    const main = `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${C.hub}">All ${T.length} teams</a>
      <h1 id="gb-h">When did the ${esc(t.name)} last ${C.win}?</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet">
        <div class="ld-first po-first">${logo(t, 200)}<div><p class="ld-big">${t.ring ? day(t.ring.date) : "Never"}</p><p class="ga-n">${t.ring ? `The ${esc(t.full)} beat the ${esc(foeName(t.ring))} ${score(t.ring)} in the ${t.ring.year} ${C.last}.${was(t.ring)} ${ago(t.wait)}` : `The ${esc(t.full)} have never ${C.won}. ${esc(lostOnes(t))}`}</p></div></div>
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${k}</dt><dd><b>${v}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl>${C.note[t.key] ? `\n        <p class="ga-n">${C.note[t.key]}</p>` : ""}
      </section>
      <section class="ga-sheet"><h2>${t.W}-${t.X} in playoff series</h2><p class="ga-n">${cap(many(t.trips, "trip"))} to the playoffs since ${t.all[0].year}. Every series, newest first.</p>
        ${table(["Year", "Against", "Result"], a.map(row))}
${b.length ? `        <details><summary>The other ${b.length}, back to ${b[b.length - 1].year}</summary>${table(["Year", "Against", "Result"], b.map(row))}</details>\n` : ""}${met.length ? `        <h2>Who they keep meeting</h2><ul class="gb-pairs">${met.map(([k, f]) => `<li><a href="/${C.hub}/${slug(nick[k])}">${esc(nick[k])} <i>${f[0]}-${f[1]}</i></a></li>`).join("")}</ul>\n` : ""}        ${src}
      </section>
      <section class="ga-sheet"><h2>${t.ring ? "Who has waited about as long?" : `The others who never ${C.won}`}</h2><p class="ga-n">${t.ring ? `Years since the last ${C.cups ? C.cup : C.cup + " win"}.` : `${cap(w(never.length))} of the ${T.length} teams are still waiting for the first.`}</p><ul class="gb-pairs">${near.slice(0, t.ring ? 8 : 11).map((x) => `<li><a href="/${x.route}">${esc(x.name)} <i>${x.ring ? x.wait : "never"}</i></a></li>`).join("")}</ul>
        <p class="gb-end"><a class="ga-go" href="/${sport}/longer-wait">Play The Longer Wait</a><a href="/${sport}/team?t=${t.key}">${esc(t.name)} players</a><a href="/${sport}/player-grid/unlimited?team=${t.key}">${esc(t.name)} grids</a><a href="/${sport}/trivia">${C.name} trivia</a></p></section>
    </div>
  </main>
`;
    wrote += page(t.route, `When Did the ${t.name} Last ${cap(C.win).replace("title", "Title")}? | EBK`, t.ring ? `${day(t.ring.date)}: the ${t.full} beat the ${foeName(t.ring)} ${t.ring.hi}-${t.ring.lo}. ${t.rings.length === 1 ? "It is their only title." : `They have won ${w(t.rings.length)}.`} Every ${t.name} playoff series since ${t.all[0].year}.` : `Never. The ${t.full} are one of ${w(never.length)} teams that have not ${C.won}. Their finals, last series win and every playoff series since ${t.all[0].year}.`, [[C.crumb, C.hub], [t.name, t.route]], main);
  }

  const bySeries = T.slice().sort((a, b) => (a.won ? a.won.date : "0") < (b.won ? b.won.date : "0") ? -1 : 1).filter((t) => t.sw < 0 || t.sw > 4), dry = T.filter((t) => t.dry > 0).sort((a, b) => a.any.date < b.any.date ? -1 : 1), most = T.filter((t) => t.ring).sort((a, b) => b.rings.length - a.rings.length || (a.ring.date < b.ring.date ? 1 : -1)), max = top.wait;
  wrote += page(C.hub, C.hubTitle || `Last ${C.cup} Win for Every ${C.name} Team | EBK`, `The ${top.name} have waited longest since a title: ${top.ring.year}. ${cap(w(never.length))} teams have never won one. The last ${C.cup}, series win and playoffs for all ${T.length} ${C.name} teams.`, [[C.crumb, C.hub]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${C.name}</a>
      <h1 id="gb-h">When did each ${C.name} team last ${C.win}?</h1>
      <p class="br-now">All ${T.length}, longest wait first. Pick a team for every playoff series it has played.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet"><h2>The ${esc(top.name)} have waited longest</h2><p class="ga-n">Their last title came on ${day(top.ring.date)}.${was(top.ring)} The number is years since the last one; the longer the gold line, the longer the wait.</p>
        <ol class="ld-list po-list">${had.map((t) => `<li style="--w:${(t.wait / max * 100).toFixed(1)}%">${logo(t, 44)}<div><b>${link(t)}</b><span>${t.ring.year}, ${esc(score(t.ring))} over the ${esc(foeName(t.ring))}</span></div><em>${t.wait}</em></li>`).join("")}</ol>
        <p class="gb-end"><a class="ga-go" href="/${sport}/longer-wait">Play The Longer Wait</a><a href="/${C.years[0]}">${C.years[1]}</a><a href="/birth-year">Who won the year you were born?</a></p></section>
      <section class="ga-sheet"><h2>${cap(w(never.length))} teams have never won it</h2>
        ${table(["Team", "Last time they played for it", "Lost"], never.map((t) => [link(t), t.final ? `${t.final.year}<br><span>${t.final.hi}-${t.final.lo} to the ${esc(foeName(t.final))}</span>` : "Never", t.finals.length]))}</section>
      <section class="ga-sheet"><h2>Longest since a playoff series win</h2><p class="ga-n">Every team that has gone five years or more without one.</p>
        ${table(["Team", "Last series won", "Years since"], bySeries.map((t) => [link(t), t.won ? `${t.won.year}<br><span>${C.cell(t.won.round)}, ${esc(score(t.won))} over the ${esc(foeName(t.won))}</span>` : "Never", t.won ? t.sw : "never"]))}
        <h2>Longest without the playoffs</h2><p class="ga-n">${dry.length} teams missed the ${NOW} playoffs. The ${esc(dry[0].name)} have been out longest.</p>
        ${table(["Team", "Last playoff series", "Years out"], dry.map((t) => [link(t), `${t.any.year}<br><span>${C.cell(t.any.round)}, ${t.any.won ? "beat" : "lost to"} the ${esc(foeName(t.any))}</span>`, t.dry]))}</section>
      <section class="ga-sheet"><h2>Most ${C.cups || (C.cup === "Stanley Cup" ? "Stanley Cups" : "World Series wins")}</h2><p class="ga-n">Since ${tops[0].year}, the ${C.first || (sport === "nhl" ? "first season of the NHL" : "first World Series between today’s two leagues")}.</p>
        ${table(["Team", "Last one", "Won"], most.map((t) => [link(t), t.ring.year, t.rings.length]))}
${C.hubNote || C.note.MTL ? `        <p class="ga-n">${C.hubNote || C.note.MTL}</p>\n` : ""}        ${src}
        <p class="gb-end"><a class="ga-go" href="/${sport}/player-grid">Play today’s ${C.name} grid</a><a href="/${sport}/trivia">${C.name} trivia</a><a href="/${sport}/leaders">Season leaders</a>${Object.entries(LEAGUES).filter(([k]) => k !== sport).map(([, x]) => `<a href="/${x.hub}">Every team’s last ${x.cup}</a>`).join("")}<a href="/nfl/playoffs">Every NFL team’s last playoff win</a></p></section>
    </div>
  </main>
`);

  // the game: [club, name, wait for a series win, its line, wait for the playoffs, its line, wait for a title (-1 never), its line, page]
  const G = { s: { key: sport.toUpperCase(), unit: "year", ask: ["Who has gone longer without winning a playoff series?", "Who has gone longer without the playoffs?", `Who has gone longer without winning the ${C.cup}?`], short: ["a playoff series win", "the playoffs", C.a || `a ${C.cup} win`], never: ["Never won a series", "Never in the playoffs", `Never won the ${C.cup}`], page: `/${C.hub}`, all: `When did every team last ${C.win}?`, again: "The playoffs moved on since, so your questions differ a little." },
    now: NOW, v: D.asOf.slice(2).replace(/-/g, ""), t: T.map((t) => [t.key, t.name, t.sw, t.won ? `${t.won.year}, ${t.won.hi}-${t.won.lo} over the ${foeName(t.won)}` : "Still waiting for the first", t.dry, t.any.year === NOW ? `In the ${NOW} playoffs` : `${t.any.year}, ${t.any.won ? "beat" : "lost to"} the ${foeName(t.any)}`, t.wait, t.ring ? `${t.ring.year}, ${t.ring.hi}-${t.ring.lo} over the ${foeName(t.ring)}` : "Has never won one", t.slug]) };
  wrote += page(sport + "/longer-wait", "The Longer Wait | EBK", "The Longer Wait", [["The Longer Wait", sport + "/longer-wait"]], `  <main>
    <section class="cg wt" id="wt" aria-label="The Longer Wait">
      <div class="cg-top"><h1>The Longer Wait</h1><div class="cg-hud"><p class="cg-n"></p><div class="cg-pins"></div></div></div>
      <div class="cg-intro">
        <div><p>Two ${C.name} teams, two trophy cases. Pick the one that has gone longer without a playoff series win, the playoffs or ${C.a || "a " + C.cup}. Then look at the cobweb: one ring for every year.</p>
          <p class="cg-hello">Easy at first, then the gaps close. Three misses and the run is over.</p><button type="button" class="ga-go" id="start-btn">Start</button></div>
        <div class="wt-show" aria-hidden="true"></div>
      </div>
      <h2 class="wt-ask" aria-live="polite"></h2>
      <div class="wt-pair" role="group" aria-label="Which team?"></div>
      <div class="cg-foot"><p class="cg-say" role="status"></p><button type="button" class="cg-next" hidden>Next two</button></div>
      <div class="cg-end" hidden></div>
    </section>
    <script type="application/json" id="wt-data">${JSON.stringify(G).replace(/</g, "\\u003c")}</script>
  </main>
`, `  <script src="/js/quiz-core.js"></script>\n  <script src="/js/${sport}-teams.js"></script>\n  <script src="/js/wait.js"></script>\n`);
  console.log(`${sport}: ${T.length} clubs, ${S.length} series, ${wrote} pages written. Longest: ${had.slice(0, 4).map((t) => t.name + " " + t.wait).join(", ")}; never: ${never.map((t) => t.name).join(", ")}; most: ${most.slice(0, 4).map((t) => t.name + " " + t.rings.length).join(", ")}; out longest: ${dry.slice(0, 3).map((t) => t.name + " " + t.dry).join(", ")}`);
}
