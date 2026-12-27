#!/usr/bin/env node
/* EBK · Teammate chain: /teammate-chain (a pair a day) and /<nfl|nba|mlb|nhl>/teammate-chain (as many as you like), with public/js/chain.js, from data/chain_days.json
 * (picked once by tools/chain_pairs.cjs) and our own rows (tools/chain_graph.cjs).   node tools/build_chain.cjs   # after EVERY data build; then page_meta, gen_sitemap, stamp_assets
 * Walks every pair again: stops when a way we show is broken, or when a shorter one has turned up (then correct "best" and "way" of that pair in the file). */
"use strict";
const fs = require("fs"), path = require("path"), { shell, esc, PUB } = require("./page_shell.cjs"), { graph, LG, NAME } = require("./chain_graph.cjs"), SRC = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "chain_days.json"), "utf8"));
const WEEK = SRC.days.slice(0, 7).map((d) => d.l), SHOW = [4, 9, 14, 19], PICS = 1300, G = {}, V = {}, bad = [];
SRC.days.forEach((d, i) => { if (d.l !== WEEK[i % 7]) bad.push(`day ${i}: league out of turn`); });
const lab = (l, y) => l === "nba" || l === "nhl" ? y - 1 + "-" + String(y).slice(2) : String(y), span = (l, ys) => { const a = Math.min(...ys), b = Math.max(...ys); return a === b ? lab(l, a) : ys.length === b - a + 1 ? `${lab(l, a)} to ${lab(l, b)}` : ys.map((y) => lab(l, y)).join(", "); };
// MLB shows a home plate for the players of today: ESPN's photo instead (tools/mlb_faces.cjs)
const FACES = JSON.parse(fs.readFileSync(path.join(PUB, "data/mlb/faces.json"), "utf8")), real = (u) => { const m = /mlbstatic.*people\/(\d+)\//.exec(u), e = m && FACES[m[1]]; return e ? `https://a.espncdn.com/i/headshots/mlb/players/full/${e}.png` : u; };
const hide = (o) => Buffer.from(JSON.stringify(o), "utf8").toString("base64");
for (const l of LG) {
  const g = G[l] = graph(l), keys = [...new Set([...g.by.keys()].map((q) => q.slice(0, -4)))].sort(), K = new Map(keys.map((k, i) => [k, i]));
  const names = (k) => { const ys = [...g.by.keys()].filter((q) => q.slice(0, -4) === k).map((q) => +q.slice(-4)).sort((a, b) => a - b), now = g.club(k, 9999), was = []; let run = ""; for (const y of ys) { const n = g.club(k, y); if (n !== run && run) was.push([y - 1, run]); run = n; } return was.length ? [now, was] : now; };
  // stays: club, first season, last season, one after the other
  const stays = (m) => { const o = []; for (const y of [...m.y.keys()].sort((a, b) => a - b)) for (const k of m.y.get(y)) { const c = K.get(k), e = o.find((s) => s[0] === c && s[2] === y - 1); if (e) e[2] = y; else o.push([c, y, y]); } return o.flatMap(([c, a, b]) => [c, a - 1900, b - a]); };
  const heads = new Map(), pic = (u) => { const cut = l === "nba" || /espncdn/.test(u) ? u.lastIndexOf("/") + 1 : l === "nhl" ? u.indexOf("/nhl/") + 5 : l === "mlb" ? u.indexOf("/people/") + 8 : u.lastIndexOf("/") + 1, h = u.slice(0, cut); if (!heads.has(h)) heads.set(h, heads.size); return heads.get(h) + ":" + u.slice(cut); };
  const at = (id) => { const m = g.byId.get(id); if (!m) throw new Error(`${l}: ${id} is gone`); return m; };
  const walk = (p) => {
    const men = [p.a, ...p.way, p.b].map(at), far = g.reach(men[0], false, 3).get(men[men.length - 1]);
    men.slice(1).forEach((m, i) => { if (!g.firm(men[i], m)) bad.push(`${l}: ${men[i].name} and ${m.name} share no season any more`); }); if (far !== p.best || p.way.length !== p.best - 1) bad.push(`${l}: ${p.who}: best is ${far}, not ${p.best}`);
    return { men, best: p.best, row: [men[0].i, men[men.length - 1].i, p.best, ...men.slice(1, -1).map((m) => m.i)] };
  };
  g.days = {}; SRC.days.forEach((d, i) => { if (d.l === l) g.days[i] = walk(d); }); g.free = SRC.free[l].map(walk);
  const need = new Set([...Object.values(g.days), ...g.free].flatMap((w) => w.men)), j = JSON.stringify({ c: keys.map(names), m: g.men.map((m) => { const r = [m.name, stays(m)]; if (m.hs && !/generic|nohead|silhouette/.test(m.hs.replace(/d_people:generic:headshot[^/]*\//, "")) && (m.i < PICS || need.has(m))) r.push(pic(real(m.hs))); return r; }), h: [...heads.keys()], d: Object.fromEntries(Object.entries(g.days).map(([i, w]) => [i, w.row])), f: g.free.map((w, i) => SHOW.includes(i) ? 0 : w.row) });
  fs.mkdirSync(path.join(PUB, "data/teammate-chain"), { recursive: true }); fs.writeFileSync(path.join(PUB, "data/teammate-chain", l + ".json"), j); V[l] = require("crypto").createHash("md5").update(j).digest("hex").slice(0, 8);
  console.log(l, g.men.length, "men,", Math.round(j.length / 1024), "KB,", Math.round(require("zlib").gzipSync(j).length / 1024), "KB packed,", heads.size, "picture places");
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
const SHEETS = ["study", "answers", "leaders", "college", "numbers", "curve", "chain"], ART = { art: "teammate-chain", artAlt: "Teammate chain: link two players through men who shared a club and a season" };
const FIRST = { nfl: "1999", nba: "2001-02", mlb: "1990", nhl: "1979-80" }, title = (w) => [w.men[0].name, w.men[w.men.length - 1].name];
const LINK = '<svg class="tc-link" viewBox="0 0 26 66" aria-hidden="true"><rect class="r" x="5" y="1.5" width="16" height="26" rx="8"/><rect class="r" x="5" y="38.5" width="16" height="26" rx="8"/><rect class="s" x="10.5" y="20" width="5" height="26" rx="2.5"/></svg>';
// the same markup chain.js draws, so nothing moves when it takes over
const board = (a, b) => `<ol class="tc-run"><li class="tc-man"><i class="tc-pic"></i><p><b>${esc(a)}</b><span>Start here</span></p></li><li class="tc-gap">${LINK}<p>Who was his teammate?</p></li><li class="tc-man is-goal"><i class="tc-pic"></i><p><b>${esc(b)}</b><span>Get to him</span></p></li></ol>`;
const game = (conf, h1, lead, a, b) => `<section class="cg tc" id="tc" aria-labelledby="tc-h">
      <div class="cg-top"><h1 id="tc-h">${esc(h1)}</h1></div>
      <p class="tc-lead">${esc(lead)}</p>
      <div class="tc-case">
        <p class="tc-top"><b>${conf.free ? NAME[conf.free] : "Today’s pair"}</b><span>&nbsp;</span></p>
        ${board(a, b)}
        <p class="tc-say" role="status"></p>
        <div class="tc-bar"><button type="button" class="ga-go" id="start-btn">${conf.free ? "Start this pair" : "Start the chain"}</button></div>
        <div class="tc-end" hidden></div>
      </div>
      <script type="application/json" id="tc-conf">${JSON.stringify(conf).replace(/</g, "\\u003c")}</script>
    </section>`;
const script = '  <script src="/js/chain.js"></script>\n', RULE = "Two men are linked when they played for the same club in the same season in our data. For a man who was traded, each of his clubs of that season counts, so two men may share a club and a season without sharing a day. The chain we show at the end never leans on that.";
const DATA = (l) => l ? `Our ${NAME[l]} list holds ${G[l].men.length.toLocaleString("en-US")} men who played in ${FIRST[l]} or later, with their whole careers.${l === "nfl" ? " Offensive linemen, kickers and punters are not in it." : ""} A man who was done before ${FIRST[l]} is not in it.` : "Our lists hold everybody who has played since 1999 in the NFL, 2001-02 in the NBA, 1990 in MLB and 1979-80 in the NHL, with their whole careers. NFL offensive linemen, kickers and punters are not in them.";
const links = (but) => LG.filter((l) => l !== but).map((l) => `<a href="/${l}/teammate-chain">${NAME[l]} teammate chains</a>`).join("");
const day = SRC.days.map((d, i) => hide([...title(G[d.l].days[i]), d.best]));
let wrote = shell("nfl", { name: "Teammate chain", loose: true, ...ART }, SHEETS)("teammate-chain", "Teammate Chain | EBK", "Teammate chain", [["Teammate chain", "teammate-chain"]], `  <main>
    ${game({ base: SRC.base, week: WEEK, v: V, n: day }, "Teammate chain", "Two players from different years. Link them through teammates, in as few links as you can.", "Yesterday’s man", "Today’s man")}
    <div class="ga-main">
      <section class="ga-sheet"><h2>How it works</h2><p class="ga-n">Name a man who was a teammate of the first player, then a teammate of that man, and so on until you reach the second player. The chain closes by itself when you name one of his teammates. A new pair every day, the same for everybody: NFL on Sunday, Tuesday and Thursday, the NBA on Monday and Saturday, the NHL on Wednesday, MLB on Friday. Fewest links wins. Send the pair to a friend and see who gets there shorter.</p><p class="ga-n">${RULE}</p><p class="ga-n">${DATA()}</p></section>
      <section class="ga-sheet"><h2>One league, more pairs</h2><p class="gb-end">${links()}</p><p class="gb-end"><a class="ga-go" href="/name-the-year">Name the year</a><a href="/blind-resume">Blind resume</a><a href="/four-in-common">Four in Common</a><a href="/name-them-all">Name them all</a><a href="/top-ten">Top Ten</a></p></section>
    </div>
  </main>
`, script);
for (const l of LG) {
  const g = G[l], N = NAME[l], first = title(g.free[0]), n = g.free.length - SHOW.length;
  const most = g.men.filter((m) => m.from >= g.first).map((m) => [m, g.mates(m).size]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const solved = SHOW.map((i) => { const w = g.free[i], t = title(w); return `<h3 class="lt-lh">${esc(t[0])} to ${esc(t[1])}</h3>
        <ol class="tc-way">${w.men.slice(1).map((m, k) => { const e = g.shared(w.men[k], m).filter((x) => x[2]).sort((a, b) => b[1].length - a[1].length)[0]; return `<li><b>${esc(w.men[k].name)}</b> and <b>${esc(m.name)}</b>: ${esc(g.club(e[0], e[1][0]))}, ${span(l, e[1])}</li>`; }).join("")}</ol>`; });
  wrote += shell(l, { name: N, ...ART }, SHEETS)(`${l}/teammate-chain`, `${N} Teammate Chain | EBK`, `${N} teammate chain`, [["Teammate chain", l + "/teammate-chain"]], `  <main>
    ${game({ free: l, v: V, n: g.free.map((w, i) => SHOW.includes(i) ? 0 : hide([...title(w), w.best])) }, `${N} teammate chain`, `Link two ${N} players from different years through men who were teammates.`, ...first)}
    <div class="ga-main">
      <section class="ga-sheet"><h2>${solved.length} chains, solved</h2><p class="ga-n">Each is as short as it can be, but there may be other ways of the same length.</p>
        ${solved.join("\n        ")}</section>
      <section class="ga-sheet"><h2>Who has had the most ${N} teammates?</h2><p class="ga-n">Good men to know when you are stuck. Men with a first season in ${FIRST[l]} or later, by how many players in our data they shared a club and a season with, through ${lab(l, g.last)}.${l === "nfl" ? " Offensive linemen, kickers and punters are not counted." : ""}</p>
        <table class="tc-most"><thead><tr><th scope="col">Player</th><th scope="col">Clubs</th><th scope="col">Teammates</th></tr></thead><tbody>${most.map(([m, x]) => `<tr><th scope="row">${esc(m.name)}<small>${lab(l, m.from)} to ${lab(l, m.to)}</small></th><td>${new Set([...m.y.values()].flatMap((c) => [...c])).size}</td><td>${x}</td></tr>`).join("")}</tbody></table></section>
      <section class="ga-sheet"><h2>The rules</h2><p class="ga-n">${RULE} ${n} ${N} pairs are in the game, on top of the daily one.</p><p class="ga-n">${DATA(l)}</p>
        <p class="gb-end"><a class="ga-go" href="/teammate-chain">Today’s pair</a>${links(l)}<a href="/${l}/career-path">${N} career path</a><a href="/${l}/trivia">${N} trivia</a></p></section>
    </div>
  </main>
`, script);
  console.log(l, "most teammates:", most.slice(0, 3).map(([m, x]) => m.name + " " + x).join(", "));
}
console.log("pages written", wrote, "days", day.length, "through", new Date(Date.parse(SRC.base) + (day.length - 1) * 864e5).toISOString().slice(0, 10));
