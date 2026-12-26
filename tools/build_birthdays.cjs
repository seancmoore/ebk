#!/usr/bin/env node
/* EBK · /birthday (public/js/birthday.js), its data (public/data/birthdays/<month>.json) and a page for each of the 366 days.
 *   node tools/build_birthdays.cjs   # after birthdays_data.cjs and birthdays_photos.cjs; then page_meta, gen_sitemap, stamp_assets
 * Nothing about a player is typed in here. Which dates are shown, and the two sources of each, is said in birthdays_data.cjs. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { slice, route, MONTHS, DAYS } = require("../public/js/birthday.js"), D = require("../data/birthdays.json"), PHOTO = require("../data/birthday_photos.json");
const LG = ["nfl", "nba", "mlb", "nhl"], NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" }, WHERE = { nfl: "/nfl/trivia", nba: "/nba/trivia", mlb: "/mlb/trivia", nhl: "/nhl/trivia" }, num = (n) => n.toLocaleString("en-US"), two = (n) => String(n).padStart(2, "0"), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const POS = { nhl: { C: "center", L: "left wing", R: "right wing", D: "defense", G: "goalie", LW: "left wing", RW: "right wing" }, mlb: { P: "pitcher", SP: "pitcher", RP: "pitcher", C: "catcher", "1B": "first base", "2B": "second base", "3B": "third base", SS: "shortstop", LF: "left field", CF: "center field", RF: "right field", OF: "outfield", DH: "designated hitter", TWP: "pitcher and hitter" }, nba: { PG: "point guard", SG: "shooting guard", SF: "small forward", PF: "power forward", C: "center", G: "guard", F: "forward" }, nfl: { QB: "quarterback", RB: "running back", FB: "fullback", HB: "running back", WR: "wide receiver", TE: "tight end", K: "kicker", P: "punter", LB: "linebacker", OLB: "linebacker", ILB: "linebacker", MLB: "linebacker", CB: "cornerback", DB: "defensive back", S: "safety", SS: "safety", FS: "safety", SAF: "safety", DE: "defensive end", DT: "defensive tackle", NT: "nose tackle", DL: "defensive line", T: "tackle", OT: "tackle", G: "guard", C: "center", OL: "offensive line", LS: "long snapper" } }, odd = {};
const pos = (l, p) => { const s = POS[l][p]; if (!s && p) odd[l + " " + p] = (odd[l + " " + p] || 0) + 1; return s || p || ""; }, cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : "";
const span = (l, a, b) => { const x = l === "nba" || l === "nhl" ? a - 1 : a; return x === b ? String(b) : `${x} to ${b}`; };
const star = (l, m) => m ? [m[0], cap(pos(l, m[1])), m[8], m[2], PHOTO[m[6]] || ""] : 0;
const all = MONTHS.flatMap((m, i) => Array.from({ length: DAYS[i] }, (_, d) => ({ m: i + 1, d: d + 1, name: `${m} ${d + 1}`, x: D.days[`${two(i + 1)}-${two(d + 1)}`], r: route(i + 1, d + 1) }))); if (all.length !== 366 || all.some((a) => !a.x)) throw new Error("a day is missing");
for (const a of all) { a.n = LG.reduce((n, l) => n + a.x.n[l], 0); a.s = LG.map((l) => star(l, a.x[l][0])); }
const total = all.reduce((n, a) => n + a.n, 0), order = all.filter((a) => a.name !== "February 29").sort((a, b) => b.n - a.n), v = require("crypto").createHash("md5").update(JSON.stringify(all.map((a) => [a.n, a.s]))).digest("hex").slice(0, 8);
const asOf = `${MONTHS[+D.asOf.slice(5, 7) - 1]} ${+D.asOf.slice(8)}, ${D.asOf.slice(0, 4)}`, dir = path.join(PUB, "data/birthdays"); fs.mkdirSync(dir, { recursive: true });
for (let m = 1; m <= 12; m++) fs.writeFileSync(path.join(dir, m + ".json"), JSON.stringify(Object.fromEntries(all.filter((a) => a.m === m).map((a) => [a.d, { n: a.n, s: a.s }]))));
const C = D.leagues, nba = (y) => `${y - 1}-${two(y % 100)}`, WHO = `players with a season in the NFL since ${C.nfl.first}, the NBA since ${nba(C.nba.first)}, MLB since ${C.mlb.first} or the NHL since ${nba(C.nhl.first)}`;
const SRC = `Our lists hold ${WHO}. A birthday is only shown when two sources give the same full date: nflverse and Wikidata (NFL), ESPN and Basketball Reference (NBA), MLB, Wikidata and the Lahman database (MLB), the NHL and Wikidata (NHL). As of ${asOf}. Best known is our own order: big seasons and awards first.`;
const page = shell("nfl", { name: "Birthdays", art: "birthday", artAlt: "Which athletes share your birthday?", loose: true }, ["study", "answers", "leaders", "college", "born", "birthday"]), script = '  <script src="/js/birthday.js"></script>\n';
const send = '<button type="button" class="ga-go" id="bd-send">Send it to a friend</button>', table = (h, rows) => `<div class="ld-t bd-t"><table><thead><tr>${h.map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
let wrote = page("birthday", "Athletes Who Share Your Birthday | EBK", "Which athletes share your birthday?", [["Birthdays", "birthday"]], `  <main>
    <section class="cg bd" id="bd" data-v="${v}" aria-labelledby="bd-h">
      <div class="cg-top"><h1 id="bd-h">Which athletes share your birthday?</h1></div>
      <div class="bd-pick" role="group" aria-label="Your birthday"><button type="button" class="bn-step" data-d="-1" aria-label="One day earlier">&minus;</button><select id="bd-m" aria-label="Month">${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("")}</select><select id="bd-d" aria-label="Day"></select><button type="button" class="bn-step" data-d="1" aria-label="One day later">+</button></div>
      <p class="bd-say" id="bd-say" role="status"></p>
      <div class="bd-cake is-wait" id="bd-cake"></div>
      <div class="cg-acts bd-acts">${send}<a class="ga-go bd-second" id="bd-all" href="#days">See every day</a><p class="cg-said" role="status"></p></div>
      <p class="bd-src">${SRC}</p>
    </section>
    <div class="ga-main">
      <section class="ga-sheet" id="most"><h2>The busiest birthdays</h2><p class="ga-n">Of the ${num(total)} players in our lists with a checked date, ${order[0].n} were born on ${order[0].name}, the most of any day. ${order[order.length - 1].name} has the fewest outside of leap days: ${order[order.length - 1].n}.</p>
        ${table(["Day", "Best known", "Players"], [...order.slice(0, 5), ...order.slice(-5)].map((a) => [`<a href="${a.r}">${a.name}</a>`, esc(best(a)[0]), a.n]))}</section>
      <section class="ga-sheet" id="days"><h2>Every day of the year</h2>
        <div class="bd-year">${MONTHS.map((m, i) => `<div><h3>${m}</h3><div class="bd-days">${all.filter((a) => a.m === i + 1).map((a) => `<a href="${a.r}" aria-label="${a.name}">${a.d}</a>`).join("")}</div></div>`).join("")}</div>
        <p class="gb-end"><a class="ga-go" href="/birth-year">Who won the year you were born?</a><a href="/jersey-number">Who wore your number best?</a><a href="/trivia">Sports trivia</a></p></section>
    </div>
  </main>
`, script);
function best(a) { const l = LG.filter((k) => a.x[k][0]).sort((x, y) => a.x[y][0][7] - a.x[x][0][7])[0]; return a.x[l][0]; }
all.forEach((a, i) => {
  const prev = all[(i + 365) % 366], next = all[(i + 1) % 366], b = best(a), who = (x) => x.map((p) => `${esc(p.name)} (${NAME[p.l]})`), say = [], names = LG.map((l) => a.x[l][0] && a.x[l][0][0]).filter(Boolean);
  if (a.x.old.length < 3) say.push(`The oldest: ${list(who(a.x.old))}, born in ${a.x.old[0].y}.`); if (a.x.young.length < 3) say.push(`The youngest: ${list(who(a.x.young))}, born in ${a.x.young[0].y}.`);
  for (const s of a.x.same) { const one = new Set(s.map((p) => p.name)).size === 1, lg = new Set(s.map((p) => p.l)); if (one && lg.size > 1) say.push(`${esc(s[0].name)} stands in two lists: the ${list(s.map((p) => NAME[p.l]))}.`); else if (!one && lg.size === 1) say.push(`${list(s.map((p) => esc(p.name)))} share the last name, the day and the year: ${s[0].y}.`); }
  const title = [`Athletes Born on ${a.name}: ${b[0]} and More | EBK`, `Born on ${a.name}: ${b[0]} and More | EBK`, `Athletes Born on ${a.name} | EBK`].find((t) => t.length <= 60) || `Athletes Born on ${a.name} | EBK`;
  wrote += page(a.r.slice(1), title, `${a.n} NFL, NBA, MLB and NHL players in our lists were born on ${a.name}, among them ${list(names.slice(0, 4))}. Every date checked on two sources.`, [["Birthdays", "birthday"], [a.name, a.r.slice(1)]], `  <main data-ld="${esc(JSON.stringify({ what: `Athletes born on ${a.name}` }))}">
    <section class="cg bd" id="bd" data-day="${a.m}-${a.d}" aria-labelledby="bd-h">
      <div class="cg-top"><h1 id="bd-h">Athletes born on ${a.name}</h1></div>
      <p class="bd-say"><b>${a.n}</b> players: ${list(LG.filter((l) => a.x.n[l]).map((l) => `${a.x.n[l]} ${NAME[l]}`))}. The best known of each league:</p>
      <div class="bd-cake" id="bd-cake">${a.s.map(slice).join("")}</div>
      <div class="cg-acts bd-acts">${send}<a class="ga-go bd-second" href="/birthday">Pick your birthday</a><p class="cg-said" role="status"></p></div>
    </section>
    <div class="ga-main">
${say.length ? `      <section class="ga-sheet bd-side"><h2>Oldest and youngest</h2><ul>${say.map((s) => `<li>${s}</li>`).join("")}</ul></section>\n` : ""}${LG.filter((l) => a.x[l].length).map((l) => `      <section class="ga-sheet"><h2>${NAME[l]} players born on ${a.name}</h2>${a.x.n[l] > a.x[l].length ? `<p class="ga-n">The ${a.x[l].length} best known of ${a.x.n[l]}.</p>` : ""}
        ${table(["Player", "Played", "Born"], a.x[l].map((m) => [`${esc(m[0])}<small>${esc([cap(pos(l, m[1])), m[5].length > 4 ? m[5].slice(0, 3).join(", ") + ` and ${m[5].length - 3} more teams` : m[5].join(", ")].filter(Boolean).join(": "))}</small>`, span(l, m[3], m[4]), m[2]]))}</section>`).join("\n")}
      <section class="ga-sheet"><h2>The days beside it</h2><p class="gb-end"><a href="${prev.r}">${prev.name}</a><a href="${next.r}">${next.name}</a><a href="/birthday#days">Every day</a></p>
        <p class="gb-end"><a class="ga-go" href="/birth-year">Who won the year you were born?</a><a href="/jersey-number">Who wore your number best?</a>${LG.map((l) => `<a href="${WHERE[l]}">${NAME[l]} trivia</a>`).join("")}</p><p class="ga-n">${SRC} Seasons and teams from our own data, through the ${C.nfl.last} NFL season, the ${nba(C.nba.last)} NBA and NHL seasons and the ${C.mlb.last} MLB season.</p></section>
    </div>
  </main>
`, script);
});
console.log(`${num(total)} players, ${wrote} of 367 pages written; most ${order[0].name} ${order[0].n}, fewest ${order[order.length - 1].name} ${order[order.length - 1].n}; positions as they come: ${JSON.stringify(odd)}`);
