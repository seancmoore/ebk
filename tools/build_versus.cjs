#!/usr/bin/env node
/* EBK · two players side by side: /<nfl|nba|mlb|nhl>/compare (pick any two) and /<sport>/compare/<a>-vs-<b> (the pairs in data/versus_pairs.json), with public/js/versus.js, from
 * data/versus.json (tools/versus_fetch.cjs, then tools/versus_data.cjs).   node tools/build_versus.cjs [sport ...]   # then page_meta, gen_sitemap, stamp_assets */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), D = require("../data/versus.json"), PAIRS = require("../data/versus_pairs.json"), V = require("../public/js/versus.js");
const only = process.argv.slice(2), GROUP = { QB: "Quarterbacks", RB: "Running backs", WR: "Wide receivers", TE: "Tight ends", NBA: "Players", BAT: "Hitters", PIT: "Pitchers", CLO: "Closers", FWD: "Forwards", DEF: "Defensemen", GOL: "Goalies" }, LGS = Object.keys(V.LG);
let total = 0;
for (const l of LGS) {
  if (only.length && !only.includes(l)) continue;
  const N = V.LG[l][0], set = { cols: Object.fromEntries(Object.keys(PAIRS[l]).map((j) => [j, D.cols[j]])), last: D.last, men: D.men[l] }, json = JSON.stringify(set), ver = require("crypto").createHash("md5").update(json).digest("hex").slice(0, 8);
  fs.mkdirSync(path.join(PUB, "data/versus"), { recursive: true }); fs.writeFileSync(path.join(PUB, "data/versus", l + ".json"), json);
  const pairs = Object.entries(PAIRS[l]).flatMap(([j, ps]) => ps.map((p) => ({ j, m: p.split("|") }))).filter((p) => p.m.every((n) => set.men[n])).map((p) => ({ ...p, route: `${l}/compare/${V.slug(p.m[0])}-vs-${V.slug(p.m[1])}` }));
  if (new Set(pairs.flatMap((p) => [p.m.join("|"), p.m.slice().reverse().join("|")])).size !== pairs.length * 2) throw new Error(l + ": a pair twice");
  const ART = { art: "versus", artAlt: "Two players side by side: who would you take?" }, page = shell(l, { name: N, ...ART }, ["study", "answers", "leaders", "versus"]), script = '  <script src="/js/versus.js"></script>\n';
  const SRC = { nfl: "nflverse, ESPN and, before 1999, Stats Crew", nba: "ESPN and Basketball Reference", mlb: "MLB and ESPN", nhl: "the NHL and ESPN" }[l], A = (p, t) => `<a href="/${p.route}">${t || esc(p.m.join(" vs "))}</a>`;
  for (const p of pairs) {
    const [a, b] = p.m, near = pairs.filter((q) => q !== p && q.m.some((n) => p.m.includes(n))), rest = pairs.filter((q) => q !== p && q.j === p.j && !near.includes(q)), at = pairs.indexOf(p), more = [...near, ...rest.slice(at % Math.max(1, rest.length)), ...rest].filter((q, i, x) => x.indexOf(q) === i).slice(0, 12);
    const rows = V.table(l, V.man(set, a), V.man(set, b)), big = rows.filter((r) => r.up && !r.won).slice(0, 2).map((r) => `${r.say} ${r.A} to ${r.B}`).join(", "), won = rows.find((r) => r.won);
    const desc = `${a} vs ${b}: ${big}, ${won.say} ${won.A} to ${won.B}. Career stats side by side, best seasons and every year. Who would you take?`, title = [": Career Stats Side by Side | EBK", ": Stats Side by Side | EBK", ": Side by Side | EBK", " | EBK", ""].map((t) => `${a} vs ${b}${t}`).find((t, i) => t.length <= 62 || i === 4);
    total += page(p.route, title, desc, [["Compare players", l + "/compare"], [`${a} vs ${b}`, p.route]], `  <main>
    <section class="br-top" aria-labelledby="gb-h"><a class="br-back" href="/${l}/compare">Compare ${N} players</a><h1 id="gb-h" class="vs-h1">${esc(a)} vs ${esc(b)}</h1></section>
    <div id="vs-page" data-id="${p.route.replace("/compare/", "/")}">${V.view(l, set, a, b)}</div>
    <div class="ga-main"><section class="ga-sheet"><h2>More to argue about</h2><ul class="vs-list">${more.map((q) => `<li>${A(q)}</li>`).join("")}</ul>
      <p class="ga-n">Every season was held against a second source in December 2026: ${SRC}.</p>
      <p class="gb-end"><a class="ga-go" href="/${l}/compare?a=${V.slug(a)}">${esc(a)} against someone else</a><a href="/${l}/blind-resume">Blind resume</a><a href="/${l}/leaders">${N} season leaders</a><a href="/${l}">All ${N} games</a></p></section></div>
  </main>
`, script);
  }
  const jobs = Object.keys(PAIRS[l]), opts = (sel) => jobs.map((j) => `<optgroup label="${GROUP[j]}" data-j="${j}">${Object.keys(set.men).filter((n) => set.men[n].j === j).sort((x, y) => x.replace(/^\S+ /, "").localeCompare(y.replace(/^\S+ /, ""))).map((n) => `<option value="${V.slug(n)}"${n === sel ? " selected" : ""}>${esc(n)}</option>`).join("")}</optgroup>`).join(""), [f1, f2] = pairs[0].m, men = Object.keys(set.men).length;
  const any = jobs.reduce((t, j) => { const k = Object.values(set.men).filter((m) => m.j === j).length; return t + k * (k - 1) / 2; }, 0);
  const hubDesc = `Put any two of ${men} ${N} players side by side: career stats, best seasons, year by year and titles. ${pairs[0].m.join(" vs ")}, ${pairs[1].m.join(" vs ")} and more. Free, no account.`;
  total += page(l + "/compare", `Compare ${N} Players: Any Two, Side by Side | EBK`, hubDesc, [["Compare players", l + "/compare"]], `  <main>
    <section class="br-top" aria-labelledby="gb-h"><a class="br-back" href="/${l}">${N} games</a><h1 id="gb-h">Compare two ${N} players</h1></section>
    <nav class="vs-lg" aria-label="League">${LGS.map((x) => `<a href="/${x}/compare"${x === l ? ' aria-current="page"' : ""}>${V.LG[x][0]}</a>`).join("")}</nav>
    <form class="vs-form" id="vs-form" data-v="${ver}"><label>First player<select name="a">${opts(f1)}</select></label><label>Second player<select name="b">${opts(f2)}</select></label><button type="submit" class="ga-go">Side by side</button></form>
    <div id="vs-made" hidden></div>
    <div class="ga-main"><section class="ga-sheet"><h2>The ones people argue about</h2>${jobs.map((j) => (jobs.length > 1 ? `<h3>${GROUP[j]}</h3>` : "") + `<ul class="vs-list">${pairs.filter((p) => p.j === j).map((p) => `<li><a href="/${p.route}" data-pair="${p.m.map(V.slug).join("|")}">${esc(p.m.join(" vs "))}</a></li>`).join("")}</ul>`).join("")}</section>
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">Pick any two of the ${men} players above${jobs.length > 1 ? ", as long as they do the same job" : ""}: ${any.toLocaleString("en-US")} pairs. You get both careers line by line, a race season by season, their best seasons and every year. Then take one and send it to a friend: the link shows your pick.</p><p class="ga-n">Regular season only, through ${V.lab(l, D.last[l])}. Every season was held against a second source in December 2026: ${SRC}.</p>
        <p class="gb-end"><a class="ga-go" href="/${l}/blind-resume">Pick without the names</a><a href="/${l}/leaders">${N} season leaders</a></p></section></div>
  </main>
`, script);
  console.log(l, "pairs", pairs.length, "men", men, "any two", any, "KB", Math.round(json.length / 1024));
}
console.log("pages written", total);
