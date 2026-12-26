#!/usr/bin/env node
/* EBK · "when did they last win a playoff game?": /nfl/playoffs, one page a club, and the game /nfl/longer-wait (public/js/wait.js).
 *   node tools/playoffs_data.cjs --new     # after each playoff round: the games that were played
 *   node tools/build_playoffs.cjs          # then page_meta.py, gen_sitemap.py, stamp_assets.py
 * Games since the 1999 season: data/nfl_playoffs.json (nflverse, every one held against ESPN). Super Bowls: data/super_bowls.json
 * (Wikipedia and ESPN). A wait is counted in seasons: the newest season in the file minus the season of the last one. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), win = {};
new Function("window", fs.readFileSync(path.join(PUB, "js/teams.js"), "utf8"))(win); const L = win.NFL, ROOT = path.join(__dirname, "..");
const D = JSON.parse(fs.readFileSync(path.join(ROOT, "data/nfl_playoffs.json"), "utf8")), S = JSON.parse(fs.readFileSync(path.join(ROOT, "data/super_bowls.json"), "utf8")), NOW = D.games[D.games.length - 1][0], FIRST = D.games[0][0];
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1), many = (n, s) => `${w(n)} ${s}${n === 1 ? "" : "s"}`;
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], day = (d) => `${M[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`, month = (d) => `${M[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const ROUND = { WC: "wild card round", DIV: "divisional round", CON: "conference championship", SB: "Super Bowl" }, CELL = { WC: "Wild card", DIV: "Divisional", CON: "Conference final", SB: "Super Bowl" };
// a club's Super Bowls under every name it has had
const byName = (n) => n === "Washington" ? "WAS" : (L.franchises.find((f) => n.endsWith(" " + f.name)) || {}).key;
const bowls = S.games.map((g) => { const a = byName(g.win), b = byName(g.lose); if (!a || !b) throw new Error("no club for Super Bowl " + g.sb); return { n: g.n, sb: g.sb, date: g.date, season: +g.date.slice(0, 4) - 1, win: a, lose: b, ws: g.ws, ls: g.ls }; });
if (Math.max(...bowls.map((b) => b.season)) < Math.max(...D.games.filter((g) => g[1] === "SB").map((g) => g[0]))) throw new Error("data/super_bowls.json lacks the last Super Bowl");
for (const g of D.games.filter((g) => g[1] === "SB")) { const b = bowls.find((b) => b.date === g[2]), [x, y] = g[4] > g[6] ? [g[3], g[5]] : [g[5], g[3]]; if (!b || b.win !== x || b.lose !== y || b.ws !== Math.max(g[4], g[6]) || b.ls !== Math.min(g[4], g[6])) throw new Error("the two files differ on the Super Bowl of " + g[2]); }

const T = L.franchises.map(({ key, name }) => {
  const games = D.games.filter((g) => g[3] === key || g[5] === key).map(([season, round, date, a, as, h, hs, ot, neutral]) => { const home = h === key; return { season, round, date, foe: home ? a : h, us: home ? hs : as, them: home ? as : hs, ot, where: neutral ? "neutral" : home ? "home" : "away" }; }); games.forEach((g) => (g.won = g.us > g.them));
  const last = (f) => games.filter(f).pop(), won = last((g) => g.won), home = last((g) => g.won && g.where === "home"), any = games[games.length - 1], rings = bowls.filter((b) => b.win === key), lost = bowls.filter((b) => b.lose === key), seats = Object.keys(D.in).filter((y) => D.in[y].includes(key)).map(Number);
  if (!won || !any) throw new Error(name + ": no playoff game since " + FIRST); // then a sourced older one is needed
  const trip = Math.max(any.season, ...seats), sb = [...rings, ...lost].sort((a, b) => a.n - b.n).pop(), W = games.filter((g) => g.won).length;
  return { key, name, slug: slug(name), route: "nfl/playoffs/" + slug(name), games, won, home, any, trip, rings, lost, sb, W, L: games.length - W, trips: new Set(games.map((g) => g.season)).size, wait: NOW - won.season, dry: NOW - trip, ring: rings.length ? rings[rings.length - 1] : null };
});
const N = Object.fromEntries(T.map((t) => [t.key, t.name])), of = (t) => t.name.endsWith("s") ? t.name + "’" : t.name + "’s", logo = (t, px) => `<span class="po-l"><img src="${esc(L.logo(t.key))}" alt="" width="${px}" height="${px}"${px < 60 ? ` loading="lazy"` : ""} onerror="this.remove()"></span>`;
const place = (g) => g.round === "SB" ? "" : g.where === "home" ? " at home" : g.where === "away" ? " on the road" : " on neutral ground", score = (g) => `${g.us}-${g.them}${g.ot ? " in overtime" : ""}`;
const inRound = (g) => g.round === "SB" ? `Super Bowl ${bowls.find((b) => b.date === g.date).sb}` : `the ${ROUND[g.round]}`, line = (g) => `${g.won ? "beat" : "lost to"} the ${N[g.foe]} ${g.won ? score(g) : `${g.them}-${g.us}${g.ot ? " in overtime" : ""}`}${place(g)} in ${inRound(g)}`;
const gone = (n) => n === 0 ? "They won one in the latest playoffs." : n === 1 ? "One season has gone by since." : `${cap(w(n))} seasons have gone by since.`, sn = (n) => n === 1 ? "1 season" : n + " seasons";
const C = { name: "NFL", art: "nfl-longer-wait", artAlt: "Which club has waited longer? Two trophy cases, one ring of cobweb for every season." }, sheets = ["study", "answers", "leaders", "college", "wait"], page = shell("nfl", C, sheets);
const live = D.games[D.games.length - 1][1] !== "SB", through = live ? `Games through ${day(D.asOf)}; the ${NOW} season is still being played.` : `Counted through the ${NOW} season, which ended with the Super Bowl on ${day(D.asOf)}.`;
const table = (heads, rows) => `<div class="ld-t"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const link = (t) => `<a href="/${t.route}">${esc(t.name)}</a>`, src = `<p class="ga-n">${esc(through)} Results since ${FIRST} are from nflverse, checked game by game against ESPN. Older Super Bowls are from Wikipedia and ESPN. A season runs into the next year: a game in January 2026 belongs to the 2025 season. A club’s years in an old city or under an old name count.</p>`;
const byWait = T.slice().sort((a, b) => a.won.date < b.won.date ? -1 : 1), most = Math.max(...T.map((t) => t.wait)); let wrote = 0;

for (const t of T) {
  const since = T.filter((x) => x !== t).sort((a, b) => Math.abs(a.wait - t.wait) - Math.abs(b.wait - t.wait) || a.name.localeCompare(b.name)).slice(0, 8), foes = {}; t.games.forEach((g) => { const f = foes[g.foe] = foes[g.foe] || [0, 0]; f[g.won ? 0 : 1]++; });
  const met = Object.entries(foes).filter(([, f]) => f[0] + f[1] > 1).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1] || N[a[0]].localeCompare(N[b[0]])).slice(0, 6), seat = t.trip > t.any.season;
  const facts = [["Last playoff win at home", t.home ? day(t.home.date) : `None since ${FIRST}`, t.home ? `${cap(line(t.home)).replace(" at home", "")}.` : `No home playoff win in the ${FIRST} season or later.`],
    [seat ? "Last playoff game" : "Last time in the playoffs", day(t.any.date), `${cap(line(t.any))}.${seat ? ` They are in the ${t.trip} playoffs too.` : t.dry ? ` ${cap(many(t.dry, "season"))} without the playoffs since.` : ""}`],
    ["Last Super Bowl won", t.ring ? day(t.ring.date) : "Never", t.ring ? `Super Bowl ${t.ring.sb}, ${t.ring.ws}-${t.ring.ls} over the ${N[t.ring.lose]}. ${t.rings.length === 1 ? "It is their only one." : `They have won ${w(t.rings.length)}.`}` : t.lost.length ? `They have played in ${w(t.lost.length)} and lost ${t.lost.length === 1 ? "it" : t.lost.length === 2 ? "both" : "them all"}.` : "They have never played in one."],
    ...(t.sb && t.sb !== t.ring ? [["Last Super Bowl played", day(t.sb.date), `Super Bowl ${t.sb.sb}, lost ${t.sb.ws}-${t.sb.ls} to the ${N[t.sb.win]}.`]] : [])];
  const years = [...new Set(t.games.map((g) => g.season))].reverse();
  const main = `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nfl/playoffs">All 32 teams</a>
      <h1 id="gb-h">When did the ${esc(t.name)} last win a playoff game?</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet">
        <div class="ld-first po-first">${logo(t, 200)}<div><p class="ld-big">${day(t.won.date)}</p><p class="ga-n">The ${esc(t.name)} ${esc(line(t.won))}, ${t.won.season} season. ${gone(t.wait)}</p></div></div>
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${k}</dt><dd><b>${v}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl>
      </section>
      <section class="ga-sheet"><h2>${t.W}-${t.L} in the playoffs since ${FIRST}</h2><p class="ga-n">${cap(many(t.trips, "trip"))} in ${NOW - FIRST + 1} seasons. Every game, newest first.</p>
        ${table(["Season", "Game", "Result"], years.flatMap((y) => t.games.filter((g) => g.season === y).reverse().map((g, i) => [i ? `<span class="sr">${y}</span>` : y, `${g.where === "home" ? "" : g.where === "away" ? "at " : "vs "}${esc(N[g.foe])}<br><span>${CELL[g.round]}, ${day(g.date)}</span>`, `<span class="po-r${g.won ? " is-w" : ""}">${g.won ? "Won" : "Lost"}</span> <span class="po-n">${g.us}-${g.them}</span>${g.ot ? "<br><span>overtime</span>" : ""}`])))}
${met.length ? `        <h2>Who they keep meeting</h2><ul class="gb-pairs">${met.map(([k, f]) => `<li><a href="/nfl/playoffs/${slug(N[k])}">${esc(N[k])} <i>${f[0]}-${f[1]}</i></a></li>`).join("")}</ul>\n` : ""}        ${src}
      </section>
      <section class="ga-sheet"><h2>Who has waited about as long?</h2><p class="ga-n">Full seasons since the last playoff win.</p><ul class="gb-pairs">${since.map((x) => `<li><a href="/${x.route}">${esc(x.name)} <i>${x.wait}</i></a></li>`).join("")}</ul>
        <p class="gb-end"><a class="ga-go" href="/nfl/longer-wait">Play The Longer Wait</a><a href="/nfl/team?t=${t.key}">${esc(t.name)} players</a><a href="/nfl/player-grid/unlimited?team=${t.key}">${esc(t.name)} grids</a><a href="/nfl/super-bowl-trivia">Super Bowl trivia</a></p></section>
    </div>
  </main>
`;
  wrote += page(t.route, `When Did the ${t.name} Last Win a Playoff Game? | EBK`, `${day(t.won.date)}: the ${t.name} ${line(t.won)}. ${t.ring ? `Last Super Bowl win: ${month(t.ring.date)}.` : "They have never won a Super Bowl."} Every ${t.name} playoff game since ${FIRST}.`, [["Playoff waits", "nfl/playoffs"], [t.name, t.route]], main);
}

const dry = T.slice().sort((a, b) => a.trip - b.trip || (a.any.date < b.any.date ? -1 : 1)).filter((t) => t.dry > 0), never = T.filter((t) => !t.ring).sort((a, b) => b.lost.length - a.lost.length || a.name.localeCompare(b.name)), old = T.filter((t) => t.ring).sort((a, b) => a.ring.n - b.ring.n), wins = T.slice().sort((a, b) => b.W - a.W || a.L - b.L || a.name.localeCompare(b.name)), top = byWait[0];
wrote += page("nfl/playoffs", `Last Playoff Win for Every NFL Team | EBK`, `The ${top.name} have waited longest: no playoff win since ${month(top.won.date)}. The last playoff win, last trip and last Super Bowl for all 32 NFL teams, with scores.`, [["Playoff waits", "nfl/playoffs"]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nfl">NFL</a>
      <h1 id="gb-h">When did each NFL team last win a playoff game?</h1>
      <p class="br-now">All 32, longest wait first. Pick a team for every playoff game it has played since ${FIRST}.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet"><h2>The ${esc(top.name)} have waited longest</h2><p class="ga-n">Their last playoff win was on ${day(top.won.date)}. The number is full seasons since the last win; the longer the gold line, the longer the wait.</p>
        <ol class="ld-list po-list">${byWait.map((t) => `<li style="--w:${(t.wait / most * 100).toFixed(1)}%">${logo(t, 44)}<div><b>${link(t)}</b><span>${month(t.won.date)}, ${esc(score(t.won))} over the ${esc(N[t.won.foe])}</span></div><em>${t.wait}</em></li>`).join("")}</ol>
        <p class="gb-end"><a class="ga-go" href="/nfl/longer-wait">Play The Longer Wait</a><span>Two teams. Who has gone longer without?</span></p></section>
      <section class="ga-sheet"><h2>Longest without the playoffs</h2><p class="ga-n">${dry.length} teams missed the ${NOW} playoffs. The ${esc(dry[0].name)} have been out longest.</p>
        ${table(["Team", "Last playoff game", "Seasons out"], dry.map((t) => [link(t), `${month(t.any.date)}<br><span>${CELL[t.any.round]}, ${t.any.won ? "beat" : "lost to"} the ${esc(N[t.any.foe])}</span>`, t.dry]))}</section>
      <section class="ga-sheet"><h2>${cap(w(never.length))} teams have never won the Super Bowl</h2>
        ${table(["Team", "Last time they played in one", "Lost"], never.map((t) => [link(t), t.sb ? `${month(t.sb.date)}<br><span>Super Bowl ${t.sb.sb}, ${t.sb.ws}-${t.sb.ls} to the ${esc(N[t.sb.win])}</span>` : "Never", t.lost.length]))}
        <h2>Longest since a Super Bowl win</h2><p class="ga-n">The other ${old.length}, longest wait first.</p>
        ${table(["Team", "Last one won", "Seasons since"], old.map((t) => [link(t), `${month(t.ring.date)}<br><span>Super Bowl ${t.ring.sb}, ${t.ring.ws}-${t.ring.ls} over the ${esc(N[t.ring.lose])}</span>`, NOW - t.ring.season]))}</section>
      <section class="ga-sheet"><h2>Most playoff wins since ${FIRST}</h2><p class="ga-n">Not all time: this list starts with the ${FIRST} season.</p>
        ${table(["Team", "Trips", "Won-lost"], wins.map((t) => [link(t), t.trips, `${t.W}-${t.L}`]))}
        ${src}
        <p class="gb-end"><a class="ga-go" href="/nfl/player-grid">Play today’s NFL grid</a><a href="/nfl/super-bowl-winners">Super Bowl winners by year</a><a href="/nfl/super-bowl-trivia">Super Bowl trivia</a><a href="/nfl/trivia">NFL trivia</a><a href="/nfl/leaders">Season leaders</a></p></section>
    </div>
  </main>
`);

// the game: [club, name, wait for a playoff win, its line, wait for the playoffs, its line, wait for a Super Bowl win (-1 never), its line, page]
const G = { now: NOW, v: D.asOf.slice(2).replace(/-/g, ""), t: T.map((t) => [t.key, t.name, t.wait, `${month(t.won.date)}, ${score(t.won)} over the ${N[t.won.foe]}`, t.dry, t.trip > t.any.season ? `In the ${t.trip} playoffs` : `${month(t.any.date)}, ${t.any.won ? "beat" : "lost to"} the ${N[t.any.foe]}`, t.ring ? NOW - t.ring.season : -1, t.ring ? `Super Bowl ${t.ring.sb}, ${month(t.ring.date)}` : "Has never won one", t.slug]) };
wrote += page("nfl/longer-wait", "The Longer Wait | EBK", "The Longer Wait", [["The Longer Wait", "nfl/longer-wait"]], `  <main>
    <section class="cg wt" id="wt" aria-label="The Longer Wait">
      <div class="cg-top"><h1>The Longer Wait</h1><div class="cg-hud"><p class="cg-n"></p><div class="cg-pins"></div></div></div>
      <div class="cg-intro">
        <div><p>Two NFL teams, two trophy cases. Pick the one that has gone longer without a playoff win, a playoff game or a Super Bowl. Then look at the cobweb: one ring for every season.</p>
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
`, `  <script src="/js/quiz-core.js"></script>\n  <script src="/js/teams.js"></script>\n  <script src="/js/wait.js"></script>\n`);
console.log(`${T.length} clubs, ${D.games.length} games, ${wrote} pages written. Longest: ${byWait.slice(0, 3).map((t) => t.name + " " + t.wait).join(", ")}; never won it: ${never.length}; missed ${NOW}: ${dry.length}`);
