#!/usr/bin/env node
/* EBK · /jersey-number (public/js/numbers.js), its data (public/data/jersey-numbers.json) and a page for each number, 0 to 99 and 00.
 *   node tools/build_numbers.cjs   # after numbers_data.cjs; then page_meta, gen_sitemap, stamp_assets
 * No player is typed in here. Who is listed, and the two sources of each, is said in numbers_data.cjs. Typed in: OUT (numbers a whole league retired) and OLD (cloth colours of clubs that are gone, a drawing, not a fact). */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { hang, FOLD, route, LG } = require("../public/js/numbers.js"), D = require("../data/numbers.json"), COL = require("../data/club_colors.json");
const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL" }, num = (n) => n.toLocaleString("en-US"), two = (n) => String(n).padStart(2, "0"), list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], NUMS = [...Array.from({ length: 100 }, (_, i) => String(i)), "00"];
const OUT = {   // checked 26 Dec 2026
  42: "Every MLB club retired 42 on April 15, 1997, for Jackie Robinson. Players who already wore it could keep it.",          // mlb.com/news/every-mlb-team-s-retired-numbers-c300753386; en.wikipedia.org/wiki/Retired_number
  99: "The whole NHL retired 99 in 2000 for Wayne Gretzky.",                                                                  // en.wikipedia.org/wiki/Retired_number
  6: "The whole NBA retired 6 in August 2022 for Bill Russell. Players who already wore it could keep it.",                   // nbcsportsboston.com, Bill Russell and the future of league-wide jersey retirements; en.wikipedia.org/wiki/List_of_NBA_retired_numbers
};
const OLD = { nba: { SuperSonics: ["#00653a", "#ffc200"], Bullets: ["#002b5c", "#e31837"], Bobcats: ["#1a2e5b", "#f26532"] }, mlb: { Expos: ["#003087", "#ffffff"], Indians: ["#0c2340", "#e31937"], Browns: ["#4e2a04", "#ef6a00"] }, nfl: { Oilers: ["#418fde", "#ffffff"], Washington: ["#5a1414", "#ffb612"] }, nhl: { Nordiques: ["#0075b6", "#ffffff"], Whalers: ["#00843d", "#ffffff"], "North Stars": ["#007a33", "#ffd100"], Thrashers: ["#041e42", "#5c88da"], Coyotes: ["#8c2633", "#e2d6b5"] } };
const TWO = /(Trail Blazers|Red Sox|White Sox|Blue Jays|Maple Leafs|Red Wings|Golden Knights|Blue Jackets|North Stars|Golden Seals|Devil Rays|Red Stockings|Mighty Ducks)( of Anaheim)?$/, nick = (l, t) => l === "nfl" ? t : (TWO.exec(t) || [])[1] || t.replace(/ of Anaheim$/, "").split(" ").pop();
const lum = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, far = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const cloth = (l, t) => { const c = COL[l][t] || OLD[l][t] || ["#33475b", "#f3ead6"]; return [c[0], [c[1], "#ffffff", "#14110c"].find((x) => far(c[0], x) >= 3.4)]; };
const last = (s) => { const w = s.replace(/,? (Jr|Sr|II|III|IV|V)\.?$/, "").trim().split(" "); return w.length > 1 ? w.slice(1).join(" ") : w[0]; };
const clubs = (l, p) => [...new Set(p.clubs.map((c) => nick(l, c[0])))], years = (l, p) => { const a = p.from - (l === "nba" || l === "nhl" ? 1 : 0); return a === p.to ? String(a) : `${a} to ${p.to}`; }, some = (a, n) => a.length > n ? a.slice(0, n - 1).join(", ") + ` and ${a.length - n + 1} more` : list(a);
const main = (l, p) => { const by = new Map(); for (const c of p.clubs) by.set(nick(l, c[0]), (by.get(nick(l, c[0])) || 0) + c[3]); return [...by].sort((a, b) => b[1] - a[1])[0][0]; };
const card = (l, p) => p ? [p.name, last(p.name), some(clubs(l, p), 3), p.part ? -p.n : p.n, ...cloth(l, main(l, p))] : 0;
const all = NUMS.map((n) => ({ n, x: D.n[n], r: route(n), s: LG.map((l) => card(l, D.n[n][l].top[0])), best: LG.map((l) => [l, D.n[n][l].top[0]]).filter((a) => a[1]).sort((a, b) => b[1].s - a[1].s) })), empty = all.filter((a) => !a.best.length); if (empty.length) throw new Error("no player at all in " + empty.map((a) => a.n));
const json = JSON.stringify(Object.fromEntries(all.map((a) => [a.n, { s: a.s }]))), v = require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8); fs.writeFileSync(path.join(PUB, "data/jersey-numbers.json"), json);
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], asOf = `${M[+D.asOf.slice(5, 7) - 1]} ${+D.asOf.slice(8)}, ${D.asOf.slice(0, 4)}`;
const SRC = `A player is only listed in a number when two sources put them in it: nflverse rosters or the Pro Football Hall of Fame, and Wikipedia or Wikidata (NFL), Basketball Reference, and Wikipedia or Wikidata (NBA), Baseball Reference, and MLB or Wikidata (MLB), Hockey Reference and the NHL (NHL). As of ${asOf}. Best known is our own order: Hall of Fame, big seasons and awards, and in how many languages Wikipedia has a page on the player, less for a number worn only briefly. Only complete seasons count. The jerseys are drawings in the club's colors of today.`;
const OLDNFL = "NFL careers that ended before 1999 are only checked for members of the Pro Football Hall of Fame. A + or a dash: the old rosters lack the number for some or all of those seasons.";
const page = shell("nfl", { name: "Jersey numbers", art: "jersey-number", artAlt: "Who wore your number best?", loose: true }, ["study", "answers", "leaders", "college", "born", "numbers"]), script = '  <script src="/js/numbers.js"></script>\n';
const send = '<button type="button" class="ga-go" id="jn-send">Send it to a friend</button>', opt = (n) => `<option${n === "23" ? " selected" : ""}>${n}</option>`, A = Object.fromEntries(all.map((a) => [a.n, a])), ask = (n) => `Who wore <b>${n}</b> best? Tap a jersey.`;
const table = (l, rows) => `<div class="ld-t jn-t"><table><thead><tr><th scope="col">Player</th><th scope="col">Years</th><th scope="col">Seasons</th><th scope="col">Also wore</th></tr></thead><tbody>${rows.map((p) => `<tr><th scope="row">${esc(p.name)}<small>${esc(some(clubs(l, p), 5))}</small></th><td>${p.n ? years(l, p) : "-"}</td><td>${p.n ? p.n + (p.part ? "+" : "") : "-"}</td><td>${p.also.map((n) => `<a href="${route(n)}">${n}</a>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>`;
let wrote = page("jersey-number", "Jersey Numbers | EBK", "Who wore your number best?", [["Jersey numbers", "jersey-number"]], `  <main>
    <section class="cg jn" id="jn" data-v="${v}" data-n="23" aria-labelledby="jn-h">${FOLD}
      <div class="cg-top"><h1 id="jn-h">Who wore your number best?</h1></div>
      <div class="jn-pick" role="group" aria-label="Jersey number"><button type="button" class="bn-step" data-d="-1" aria-label="One number lower">&minus;</button><select id="jn-n" aria-label="Number">${NUMS.map(opt).join("")}</select><button type="button" class="bn-step" data-d="1" aria-label="One number higher">+</button></div>
      <p class="jn-say" id="jn-say" role="status">${ask(23)}</p>
      <div class="jn-rail" id="jn-rail">${A[23].s.map((m, i) => hang(m, i, "23")).join("")}</div>
      <div class="jn-acts">${send}<a class="ga-go jn-second" id="jn-all" href="${route(23)}">See everyone who wore 23</a><p class="cg-said" role="status"></p></div>
      <p class="jn-src">${SRC}</p>
    </section>
    <div class="ga-main">
      <section class="ga-sheet" id="all"><h2>Every number</h2><p class="ga-n">The best known player who wore each number, of all four leagues.</p>
        <ul class="jn-all">${all.map((a) => `<li><a href="${a.r}"><b>${a.n}</b><span>${esc(a.best[0][1].name)}</span></a></li>`).join("")}</ul>
        <p class="gb-end"><a class="ga-go" href="/birthday">Who shares your birthday?</a><a href="/last-time">When did your team last have one?</a><a href="/birth-year">Who won the year you were born?</a><a href="/trivia">Sports trivia</a></p></section>
    </div>
  </main>
`, script);
all.forEach((a, i) => {
  const prev = all[(i + 100) % 101], next = all[(i + 1) % 101], b = a.best.map((x) => x[1].name), has = LG.filter((l) => a.x[l].n), say = [];
  if (OUT[a.n]) say.push(OUT[a.n]);
  for (const l of has) { const L = a.x[l].long; if (L.length && L.length < 4) say.push(`${NAME[l]}: ${list(L.map((x) => esc(x[0])))} wore it for ${L[0][1]} seasons${L.length > 1 ? " each" : ""}, the longest of the players we checked.`); }
  const title = [`Who Wore Number ${a.n}? ${b.slice(0, 2).join(", ")} | EBK`, `Who Wore Number ${a.n}? ${b[0]} | EBK`, `Who Wore Number ${a.n}? | EBK`].find((t) => t.length <= 60);
  wrote += page(a.r.slice(1), title, `The best known NFL, NBA, MLB and NHL players who wore number ${a.n}: ${list(b.slice(0, 4))}. Clubs and seasons, every number checked on two sources.`, [["Jersey numbers", "jersey-number"], ["Number " + a.n, a.r.slice(1)]], `  <main data-ld="${esc(JSON.stringify({ what: `Players who wore number ${a.n}` }))}">
    <section class="cg jn" id="jn" data-n="${a.n}" aria-labelledby="jn-h">${FOLD}
      <div class="cg-top"><h1 id="jn-h">Who wore number ${a.n} best?</h1></div>
      <p class="jn-say" id="jn-say" role="status" data-ask="${esc(ask(a.n))}">${ask(a.n)}</p>
      <div class="jn-rail" id="jn-rail">${a.s.map((m, k) => hang(m, k, a.n)).join("")}</div>
      <div class="jn-acts">${send}<a class="ga-go jn-second" href="/jersey-number">Pick your number</a><p class="cg-said" role="status"></p></div>
    </section>
    <div class="ga-main">
${say.length ? `      <section class="ga-sheet jn-side"><h2>Longest in ${a.n}</h2><ul>${say.map((s) => `<li>${s}</li>`).join("")}</ul></section>\n` : ""}${has.map((l) => `      <section class="ga-sheet"><h2>${NAME[l]} players who wore number ${a.n}</h2>${a.x[l].n > a.x[l].top.length ? `<p class="ga-n">The ${a.x[l].top.length} best known.</p>` : ""}
        ${table(l, a.x[l].top)}</section>`).join("\n")}
      <section class="ga-sheet"><h2>The numbers beside it</h2><p class="gb-end"><a href="${prev.r}">Number ${prev.n}</a><a href="${next.r}">Number ${next.n}</a><a href="/jersey-number#all">Every number</a></p>
        <p class="gb-end"><a class="ga-go" href="/birthday">Who shares your birthday?</a>${LG.map((l) => `<a href="/${l}/trivia">${NAME[l]} trivia</a>`).join("")}</p><p class="ga-n">${SRC} ${OLDNFL} NBA seasons do not count the ABA. Years are first and last season in the number.</p></section>
    </div>
  </main>
`, script);
});
console.log(`${wrote} of 102 pages written; clubs in neutral cloth: ${[...new Set(LG.flatMap((l) => NUMS.flatMap((n) => D.n[n][l].top.slice(0, 1).map((p) => main(l, p)).filter((t) => !COL[l][t] && !OLD[l][t]).map((t) => l + " " + t))))].join(", ")}; data ${json.length} bytes`);
