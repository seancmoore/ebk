#!/usr/bin/env node
/* EBK · college football's champions: /cfb/national-champions (every year since 1936), /cfb/national-championship (every school's last title),
 * one page a school, and the game /cfb/longer-wait (public/js/wait.js).
 *   node tools/cfb_champs_data.cjs --fresh   # after a title game (add it to data/cfb_titles.json first): the data, every finish on two sources
 *   node tools/build_cfb_champions.cjs       # then page_meta.py, gen_sitemap.py, stamp_assets.py
 * A title is a No. 1 place in the final AP poll (since 1936) or the final Coaches Poll (since 1950). A wait is counted in seasons up to the newest
 * one in the file. data/cfb_playoff.json holds the last eight of the playoff that is on; it is only shown until that season is in the data. */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), D = require("../data/cfb_champions.json"), GAMES = require("../data/cfb_titles.json").games, NEXT = require("../data/cfb_playoff.json");
const slug = (n) => n.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-"), WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], w = (n) => WORDS[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1), many = (n, s) => `${w(n)} ${s}${n === 1 ? "" : "s"}`;
const M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], day = (d) => `${M[+d.slice(5, 7) - 1]} ${+d.slice(8)}, ${d.slice(0, 4)}`, list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const table = (heads, rows) => `<div class="ld-t"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const win = {}; new Function("window", fs.readFileSync(path.join(PUB, "js/cfb-teams.js"), "utf8"))(win); const L = win.CFB, HUB = "cfb/national-championship", LIST = "cfb/national-champions", NOW = D.through, FIRST = 1936, game = Object.fromEntries(GAMES.map((g) => [g.season, g]));

const byYear = {}; D.schools.forEach((s) => s.titles.forEach((t) => (byYear[t.y] = byYear[t.y] || []).push({ s: { ...s, name: s.key }, t })));
for (let y = FIRST; y <= NOW; y++) { const a = byYear[y] || []; if (!a.length || a.length > 2 || (a.length === 2) !== a.every((x) => x.t.by !== "both") && y >= 1950 && y !== 2004) throw new Error(y + ": champions " + a.map((x) => x.s.key + " " + x.t.by)); a.sort((p, q) => (p.t.by === "Coaches") - (q.t.by === "Coaches")); }
// a champion that lost its bowl: only when the last poll was taken before the bowls (AP to 1964 and in 1966 and 1967, Coaches to 1973)
const early = (t) => t.by === "Coaches" ? t.y < 1974 : t.y < 1965 || t.y === 1966 || t.y === 1967;
D.schools.forEach((s) => s.titles.forEach((t) => { if (t.bowl && !t.bowl.won && !early(t)) throw new Error(`${t.y} ${s.key}: lost its bowl after the last poll?`); }));

const T = D.schools.map((s) => {
  if (!L.franchises.some((f) => f.key === s.key)) throw new Error("no logo for " + s.key);
  const ring = s.titles[s.titles.length - 1] || null, top = s.top[s.top.length - 1] || null, best = s.top.slice().sort((a, b) => a[1] - b[1] || b[0] - a[0])[0] || null, finals = D.finals.filter((f) => f[1] === s.key || f[2] === s.key);
  return { ...s, name: s.key, slug: slug(s.key), route: HUB + "/" + slug(s.key), ring, topLast: top, best, finals, wait: ring ? NOW - ring.y : -1, dryTop: top ? NOW - top[0] : -1, dry: NOW - s.last[0] };
}), by = Object.fromEntries(T.map((t) => [t.key, t]));
const logo = (t, px) => `<span class="po-l"><img src="${esc(L.logo(t.key))}" alt="" width="${px}" height="${px}"${px < 60 ? ` loading="lazy"` : ""} onerror="this.remove()"></span>`, link = (t) => `<a href="/${t.route}">${esc(t.name)}</a>`, who = (k) => by[k] ? link(by[k]) : esc(k);
const poll = (t) => t.by === "both" ? "both polls" : t.by === "AP" ? "the AP poll" : "the Coaches Poll", ago = (n) => n === 0 ? "No school has won it since." : `${cap(many(n, "season"))} ${n === 1 ? "has" : "have"} gone by since.`, seasons = (n) => n === 1 ? "1 season" : n + " seasons";
const bowlName = (t) => t.bowl.name === "CFP National Championship" ? "playoff final" : t.bowl.name === "BCS National Championship Game" ? "BCS title game" : t.bowl.name.replace(/ Classic$/, "") + (t.bowl.bcs ? ", the title game" : "");
const bowl = (t) => !t.bowl ? "" : `${t.bowl.won ? "beat" : "lost to"} ${t.bowl.foe} ${t.bowl.a}-${t.bowl.b} in the ${bowlName(t)}`;
const split = (t, key) => byYear[t.y].filter((x) => x.s.key !== key)[0], /* espn.com/ncf/news/story?id=6632190 */ USC04 = "USC won the BCS title game in 2004 too, but the BCS took that title back in 2011, so 2004 counts here for the AP poll only.";
const claims = "Some schools also count titles named by others or from before 1936; those are not in these numbers.", src = `<p class="ga-n">Through the ${NOW} season, which ended on ${day(D.asOf)}. A title here is first place in the final AP poll, taken since 1936, or the final Coaches Poll, since 1950. ${claims} Records are as played, also where wins were later taken away. Titles are checked on Wikipedia’s list and NCAA.com’s, finishes on <a href="https://www.collegepollarchive.com/football/ap/seasons.cfm">College Poll Archive</a> and each season’s own page.</p>`;
const page = shell("cfb", { name: "College football", art: "cfb-longer-wait", artAlt: "Which school has waited longer? Two trophy cases, one ring of cobweb for every season." }, ["study", "answers", "leaders", "college", "wait", "born"]);
const had = T.filter((t) => t.ring).sort((a, b) => b.wait - a.wait || a.name.localeCompare(b.name)), never = T.filter((t) => !t.ring).sort((a, b) => a.best && b.best ? a.best[1] - b.best[1] || b.best[0] - a.best[0] : !!b.best - !!a.best || a.name.localeCompare(b.name)), count = T.reduce((n, t) => n + t.titles.length, 0), last = byYear[NOW][0]; let wrote = 0;
const place = (f) => `No. ${f[1]} in ${f[0]}, ${f[2]}`;

for (const t of T) {
  const r = t.ring, two = r && split(r, t.key), g = r && game[r.y], lost = t.finals.filter((f) => f[2] === t.key), won = t.finals.length - lost.length;
  const story = r ? `The ${esc(t.full)}, ${r.rec} under ${esc(r.coach)}, finished No. 1 in ${poll(r)}. ${r.bowl ? `${esc(t.name)} ${esc(bowl(r))}${g ? " on " + day(g.date) : ""}.${r.bowl.won ? "" : " The last poll was taken before the bowls then."} ` : ""}${two ? `${esc(two.s.name)} was first in ${poll(two.t)}. ` : ""}${ago(t.wait)}`
    : `${esc(t.name)} has not finished first in the final AP or Coaches poll. ${t.best ? `The best finish is ${place(t.best)}.` : `${esc(t.name)} has not finished in the top ten either; the last ranked season was ${t.last[0]}, at No. ${t.last[1]}.`} ${claims.replace("in these numbers", "counted here")}`;
  const facts = [["National titles", t.titles.length ? String(t.titles.length) : "None", t.titles.length ? `${t.titles.map((x) => x.y).reverse().join(", ")}.` : t.best ? `Best finish: ${place(t.best)}.` : "No top ten finish either."],
    ["Title games since 1998", t.finals.length ? String(t.finals.length) : "None", t.finals.length ? `${t.finals.slice().reverse().map((f) => f[1] === t.key ? `${f[0]} won ${f[3]}-${f[4]} over ${f[2]}` : `${f[0]} lost ${f[3]}-${f[4]} to ${f[1]}`).join("; ")}.` : "The BCS title game began with the 1998 season, the playoff final with 2014."],
    ...(t.topLast ? [["Last top ten finish", String(t.topLast[0]), `No. ${t.topLast[1]}, ${t.topLast[2]}. One of ${t.top.length === 1 ? "one, the only one" : t.top.length} since 1936.`.replace("One of one, the only one", "The only one")]] : []),
    ["Last season ranked at the end", String(t.last[0]), `No. ${t.last[1]} in the final AP poll. ${t.ranked === 1 ? "The only ranked finish" : `One of ${t.ranked} ranked finishes`} since 1936.`]];
  const rows = t.titles.slice().reverse().map((x) => { const o = split(x, t.key); return [x.y, `<b>${x.rec}</b><br><span>${esc(x.coach)}${x.bowl ? "; " + esc(bowl(x)) : ""}</span>`, `${x.by === "both" ? "Both" : x.by}${o ? `<br><span>${esc(o.s.name)} in the other</span>` : ""}`]; });
  const tops = t.top.slice().reverse().map((f) => [f[0] >= 2014 ? `<a href="/cfb/leaders/${f[0]}">${f[0]}</a>` : f[0], f[2], `No. ${f[1]}`]), a = tops.length > 14 ? tops.slice(0, 10) : tops, b = tops.length > 14 ? tops.slice(10) : [];
  const near = (r ? had.filter((x) => x !== t).sort((p, q) => Math.abs(p.wait - t.wait) - Math.abs(q.wait - t.wait) || p.name.localeCompare(q.name)).slice(0, 8) : never.filter((x) => x !== t).slice(0, 11));
  const h = r ? `When did ${t.name} last win a national championship?` : `Has ${t.name} ever won a national championship?`;
  wrote += page(t.route, (r ? `When Did ${t.name} Last Win a National Championship? | EBK` : `Has ${t.name} Ever Won a National Championship? | EBK`), r ? `The ${r.y} season: ${r.rec} under ${r.coach}, No. 1 in ${poll(r)}. ${t.titles.length === 1 ? "Its only title." : `${cap(w(t.titles.length))} titles in all.`} Every ${t.name} title and top ten finish since 1936.` : `${t.name} has never finished No. 1 in the final AP or Coaches poll.${t.best ? ` Best finish: ${place(t.best)}.` : ""}${t.top.length ? ` Every top ten finish since 1936.` : ` Last ranked: ${t.last[0]}.`}`, [["National championships", HUB], [t.name, t.route]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${HUB}">All ${T.length} schools</a>
      <h1 id="gb-h">${esc(h)}</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet">
        <div class="ld-first po-first">${logo(t, 200)}<div><p class="ld-big">${r ? `The ${r.y} season` : "Never No. 1"}</p><p class="ga-n">${story}</p></div></div>
        <dl class="po-facts">${facts.map(([k, v, s]) => `<div><dt>${k}</dt><dd><b>${v}</b><span>${esc(s)}</span></dd></div>`).join("")}</dl>${t.key === "USC" ? `\n        <p class="ga-n">${USC04}</p>` : ""}
      </section>
      <section class="ga-sheet">${rows.length ? `<h2>${rows.length === 1 ? "The title" : `All ${w(rows.length)} titles`}</h2>${table(["Season", "Record", "Poll"], rows)}` : ""}
${tops.length ? `        <h2>${tops.length === 1 ? "The one top ten finish" : `${cap(w(tops.length))} top ten finishes`}</h2><p class="ga-n">In the final AP poll, newest first.</p>${table(["Season", "Record", "Finish"], a)}${b.length ? `<details><summary>The other ${b.length}, back to ${t.top[0][0]}</summary>${table(["Season", "Record", "Finish"], b)}</details>` : ""}\n` : ""}        ${src}
      </section>
      <section class="ga-sheet"><h2>${r ? "Who has waited about as long?" : "Others without a No. 1 finish"}</h2><p class="ga-n">${r ? "Seasons since the last title." : `${cap(w(never.length))} of these ${T.length} schools are still waiting. The number is their best finish.`}</p><ul class="gb-pairs">${near.map((x) => `<li><a href="/${x.route}">${esc(x.name)} <i>${r ? x.wait : x.best ? "No. " + x.best[1] : "none"}</i></a></li>`).join("")}</ul>
        <p class="gb-end"><a class="ga-go" href="/cfb/longer-wait">Play The Longer Wait</a><a href="/cfb/team?t=${encodeURIComponent(t.key)}">${esc(t.name)} players since 2014</a><a href="/${LIST}">Every champion by year</a><a href="/cfb/trivia">College football trivia</a></p></section>
    </div>
  </main>
`);
}

// the last eight of the playoff that is on now
const eight = NEXT.season > NOW ? NEXT.eight.map((k) => { if (!by[k]) throw new Error("no page for " + k); return by[k]; }).sort((a, b) => (a.wait < 0 ? 999 : a.wait) - (b.wait < 0 ? 999 : b.wait)) : null;
const quarter = eight ? `      <section class="ga-sheet"><h2>The last eight of the ${NEXT.season} playoff</h2><p class="ga-n">Who was left after the first round, and how long each had waited. The final is on ${day(NEXT.final)}.</p>
        ${table(["School", "Last title", "Titles"], eight.map((t) => [link(t), t.ring ? `${t.ring.y}<br><span>${seasons(t.wait)} since</span>` : `Never<br><span>${t.best ? `best finish: No. ${t.best[1]} in ${t.best[0]}` : "no top ten finish yet"}</span>`, t.titles.length]))}</section>\n` : "";
const most = had.slice().sort((a, b) => b.titles.length - a.titles.length || b.ring.y - a.ring.y), long = had[0];
wrote += page(HUB, "Last National Championship for Every College Football Team | EBK", `When did your school last win it? ${long.name} has waited since ${long.ring.y}. The last national title, best finish and top ten seasons for ${T.length} college football teams.`, [["National championships", HUB]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/cfb">College football</a>
      <h1 id="gb-h">When did each school last win a national championship?</h1>
      <p class="br-now">${T.length} schools, longest wait first. Pick one for all its titles and top ten finishes.</p>
    </section>
    <div class="gb-room ga-room-in">
${quarter}      <section class="ga-sheet"><h2>${esc(long.name)} has waited longest</h2><p class="ga-n">Its last title was the ${long.ring.y} season’s. The number is seasons since the last one; the longer the gold line, the longer the wait.</p>
        <ol class="ld-list po-list">${had.map((t) => `<li style="--w:${(t.wait / long.wait * 100).toFixed(1)}%">${logo(t, 44)}<div><b>${link(t)}</b><span>${t.ring.y}, ${t.ring.rec} under ${esc(t.ring.coach)}</span></div><em>${t.wait}</em></li>`).join("")}</ol>
        <p class="gb-end"><a class="ga-go" href="/cfb/longer-wait">Play The Longer Wait</a><a href="/${LIST}">Every champion by year</a></p></section>
      <section class="ga-sheet"><h2>${cap(w(never.length))} that never finished No. 1</h2><p class="ga-n">Schools ranked at the end of 12 seasons or more, or in the ${eight ? NEXT.season : NOW} playoff, closest first.</p>
        ${table(["School", "Best finish", "Top tens"], never.map((t) => [link(t), t.best ? `No. ${t.best[1]}<br><span>${t.best[0]}, ${t.best[2]}</span>` : `Outside the top ten`, t.top.length]))}</section>
      <section class="ga-sheet"><h2>Most national titles</h2><p class="ga-n">${count} first places since 1936; ${Object.values(byYear).filter((a) => a.length > 1).length} seasons had two champions.</p>
        ${table(["School", "Last one", "Won"], most.map((t) => [link(t), t.ring.y, t.titles.length]))}
        ${src}
        <p class="gb-end"><a class="ga-go" href="/cfb/higher-lower">College Higher or Lower</a><a href="/cfb/trivia">College football trivia</a><a href="/cfb/leaders">Season leaders</a><a href="/nfl/playoffs">Every NFL team’s last playoff win</a><a href="/nba/finals">Every team’s last NBA title</a></p></section>
    </div>
  </main>
`);

// every champion by year
const decades = [...new Set(Object.keys(byYear).map((y) => Math.floor(y / 10) * 10))].reverse(), runs = [];
T.forEach((t) => t.titles.forEach((x) => { const r = runs.find((r) => r.t === t && r.b === x.y - 1); if (r) r.b = x.y; else runs.push({ t, a: x.y, b: x.y }); })); const rows = runs.filter((r) => r.b > r.a).sort((p, q) => q.b - q.a - p.b + p.a || q.b - p.b);
const line = (y) => { const a = byYear[y], g = game[y]; return [`${y}${g ? `<br><span>${g.date.slice(0, 4) === String(y) ? "" : M[+g.date.slice(5, 7) - 1].slice(0, 3) + " " + +g.date.slice(8) + ", " + g.date.slice(0, 4)}</span>` : ""}`, a.map(({ s, t }) => `<b>${who(s.key)}</b><br><span>${esc(t.coach)}${t.bowl ? "; " + esc(bowl(t)) : ""}${a.length > 1 ? `. First in ${poll(t)}` : ""}</span>`).join("<br>"), a.map(({ t }) => t.rec).join("<br>")]; };
const wide = D.finals.slice().sort((a, b) => b[3] - b[4] - a[3] + a[4])[0], tight = D.finals.slice().sort((a, b) => a[3] - a[4] - b[3] + b[4])[0], lt = last.t, ln = last.s, coach = {}; Object.values(byYear).flat().forEach(({ t }) => (coach[t.coach] = coach[t.coach] || []).push(t.y)); const bosses = Object.entries(coach).sort((a, b) => b[1].length - a[1].length).filter((c) => c[1].length > 2);
wrote += page(LIST, "College Football National Champions by Year Since 1936 | EBK", `${ln.name} is the champion of the ${NOW} season. Every college football national champion back to ${FIRST}: record, coach, the last game, and the split years.`, [["National champions", LIST]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/cfb">College football</a>
      <h1 id="gb-h">College football champions by year</h1>
      <p class="br-now">Every No. 1 of the final polls, newest first, back to ${esc(byYear[FIRST][0].s.name)} in ${FIRST}.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet"><div class="ld-first po-first">${logo(by[ln.key], 200)}<div><p class="ld-big">${esc(ln.name)}</p><p class="ga-n">The champion of the ${NOW} season: ${lt.rec} under ${esc(lt.coach)}. ${esc(ln.name)} ${esc(bowl(lt))} on ${day(game[NOW].date)}.${eight ? ` The next champion is decided on ${day(NEXT.final)}.` : ""}</p></div></div>
        <p class="gb-end"><a class="ga-go" href="/${HUB}">When did your school last win it?</a><a href="/cfb/longer-wait">Play The Longer Wait</a></p>
        <nav class="ch-jump" aria-label="Jump to a decade">${decades.map((d) => `<a href="#y${d}">${d}s</a>`).join("")}</nav></section>
${decades.map((d) => `      <section class="ga-sheet ch-ten" id="y${d}"><h2>${d}s</h2>${table(["Season", "Champion", "Record"], Array.from({ length: 10 }, (_, i) => d + 9 - i).filter((y) => byYear[y]).map(line))}</section>`).join("\n")}
      <section class="ga-sheet">${rows[0].b - rows[0].a > 1 ? `<h2>Two or more in a row</h2>` : `<h2>Two in a row</h2><p class="ga-n">It has happened ${rows.length} times. Nobody has been first in the polls three seasons running.</p>`}${table(["Champion", "Seasons"], rows.map((r) => [link(r.t), r.b - r.a > 1 ? `${r.a} to ${r.b}` : `${r.a} and ${r.b}`]))}
        <h2>Coaches with three or more</h2>${table(["Coach", "Seasons", "Titles"], bosses.map(([c, y]) => [esc(c), y.sort().reverse().join(", "), y.length]))}</section>
      <section class="ga-sheet"><h2>Most titles</h2>${table(["School", "Last one", "Won"], most.slice(0, 10).map((t) => [link(t), t.ring.y, t.titles.length]))}
        <dl class="po-facts"><div><dt>Biggest title game win</dt><dd><b>${wide[3]}-${wide[4]}</b><span>${esc(wide[1])} over ${esc(wide[2])}, ${wide[0]} season.</span></dd></div><div><dt>Closest title game</dt><dd><b>${tight[3]}-${tight[4]}</b><span>${esc(tight[1])} over ${esc(tight[2])}, ${tight[0]} season.</span></dd></div></dl>
        <p class="ga-n">Until 1964, and in 1966 and 1967, the last AP poll was taken before the bowls; the Coaches Poll did so until 1973. That is how a champion could lose its last game. ${USC04}</p>
        ${src}
        <p class="gb-end"><a class="ga-go" href="/cfb/name-the-year">Name the college football year</a><a href="/cfb/trivia">College football trivia</a><a href="/cfb/heisman-winners">Heisman winners by year</a><a href="/nfl/super-bowl-winners">Super Bowl winners by year</a><a href="/nba/champions">NBA champions by year</a><a href="/mlb/world-series-winners">World Series winners by year</a><a href="/nhl/stanley-cup-winners">Stanley Cup winners by year</a></p></section>
    </div>
  </main>
`);

// the game: [school, name, wait for a ranked finish, its line, wait for a top ten finish, its line, wait for a title (-1 never), its line, page]
const G = { s: { key: "CFB", label: "college football", school: 1, unit: "season", ask: ["Who has gone longer without a ranked finish?", "Who has gone longer without a top ten finish?", "Who has gone longer without finishing No. 1?"], short: ["a ranked finish", "a top ten finish", "a No. 1 finish"], never: ["Never ranked", "Never in the top ten", "Never finished No. 1"], page: `/${HUB}`, all: "When did each school last win it?", again: "A season was played since, so your questions differ a little." },
  now: NOW, v: D.asOf.slice(2).replace(/-/g, ""), t: T.map((t) => [t.key, t.name, t.dry, `${t.last[0]}, No. ${t.last[1]}`, t.dryTop, t.topLast ? `${t.topLast[0]}, No. ${t.topLast[1]}` : "Still waiting for the first", t.wait, t.ring ? `${t.ring.y}, ${t.ring.rec} under ${t.ring.coach}` : "Has never finished No. 1", t.slug]) };
wrote += page("cfb/longer-wait", "The Longer Wait | EBK", "The Longer Wait", [["The Longer Wait", "cfb/longer-wait"]], `  <main>
    <section class="cg wt" id="wt" aria-label="The Longer Wait">
      <div class="cg-top"><h1>The Longer Wait</h1><div class="cg-hud"><p class="cg-n"></p><div class="cg-pins"></div></div></div>
      <div class="cg-intro">
        <div><p>Two schools, two trophy cases. Pick the one that has gone longer without ending a season ranked, in the top ten or at No. 1. Then look at the cobweb: one ring for every season.</p>
          <p class="cg-hello">Easy at first, then the gaps close. Three misses and the run is over.</p><button type="button" class="ga-go" id="start-btn">Start</button></div>
        <div class="wt-show" aria-hidden="true"></div>
      </div>
      <h2 class="wt-ask" aria-live="polite"></h2>
      <div class="wt-pair" role="group" aria-label="Which school?"></div>
      <div class="cg-foot"><p class="cg-say" role="status"></p><button type="button" class="cg-next" hidden>Next two</button></div>
      <div class="cg-end" hidden></div>
    </section>
    <script type="application/json" id="wt-data">${JSON.stringify(G).replace(/</g, "\\u003c")}</script>
  </main>
`, `  <script src="/js/quiz-core.js"></script>\n  <script src="/js/cfb-teams.js"></script>\n  <script src="/js/wait.js"></script>\n`);
console.log(`${T.length} schools, ${count} titles, ${wrote} pages written. Longest: ${had.slice(0, 4).map((t) => t.name + " " + t.wait).join(", ")}; never: ${never.length}; most: ${most.slice(0, 5).map((t) => t.name + " " + t.titles.length).join(", ")}; coaches: ${bosses.map(([c, y]) => c + " " + y.length).join(", ")}; runs: ${rows.length}, longest ${rows[0].t.name} ${rows[0].a}-${rows[0].b}`);
