#!/usr/bin/env node
/* EBK · "who played for both teams?": one page for every two teams of a sport, and a page that finds them.
 *
 *   node tools/build_both.cjs            # writes public/nfl/both/ (NFL only so far; add a sport to SPORTS)
 *
 * Names, years and marks come from the same data and rules as the daily grid (tools/solvable.cjs, grid-engine.js), and
 * the tool stops if a page would list other players than the grid accepts. Header and footer are copied from the
 * sport's teams page. Run it after a data build or a header change, then gen_sitemap.py and stamp_assets.py.
 */
"use strict";
const fs = require("fs"), path = require("path");
const { engine } = require("./solvable.cjs");
const ROOT = path.join(__dirname, ".."), PUB = path.join(ROOT, "public"), SITE = "https://eliteballknowledge.web.app";
const SPORTS = {
  nfl: { name: "NFL", who: "Everyone here has at least one NFL season since 1999 on record, and their earlier years count too. Players who were done before 1999, offensive linemen, kickers and punters are not in the data.", art: "nfl-grid", artAlt: "9 of 9 painted on the floor. Today’s NFL grid is open." },
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const num = (n) => n.toLocaleString("en-US");
const people = (n) => n === 1 ? "1 player" : num(n) + " players";
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const spans = (set) => { const y = [...set].sort((a, b) => a - b), out = []; for (const v of y) { const l = out[out.length - 1]; if (l && l[1] === v - 1) l[1] = v; else out.push([v, v]); } return out.map(([a, b]) => a === b ? a : a + "-" + (a < 2000 && b >= 2000 ? b : String(b).slice(2))).join(", "); };

for (const [sport, C] of Object.entries(SPORTS)) {
  const eng = engine(sport, "data"), L = eng.LEAGUE, years = new Map();
  for (const p of eng.input.players) {
    if (!p.id) continue;
    let t = years.get(p.id); if (!t) years.set(p.id, (t = {}));
    for (const k of p.teams && p.teams.length ? p.teams : [p.team]) if (k) (t[L.keyOf(k)] = t[L.keyOf(k)] || new Set()).add(p.season);
  }
  const MARK = {}; [...eng.CFG.ach, ...eng.CFG.careerAch].forEach(([k, l]) => (MARK[k] = l.replace(" (season)", " in a season").replace(" (career)", " in a career").replace("Pass Yds", "passing yards").replace("Rush Yds", "rushing yards").replace("Rec Yds", "receiving yards").replace("Pass TD", "passing touchdowns").replace("Rush TD", "rushing touchdowns").replace("Rec TD", "receiving touchdowns").replace("Passes Def", "passes defended").replace("Forced Fum", "forced fumbles").replace("INT", "interceptions").replace("Catches", "catches").replace("Sacks", "sacks").replace("Tackles", "tackles")));
  // a career total says more than the season mark it is made of
  const marks = (p) => [...eng.CFG.careerAch.filter((a) => p.ach.has(a[0])), ...eng.CFG.ach.filter((a) => p.ach.has(a[0]))].slice(0, 3).map((a) => MARK[a[0]]).join(", ");

  const src = fs.readFileSync(path.join(PUB, sport, "teams", "index.html"), "utf8").replace(/\r\n/g, "\n");
  const chrome = src.slice(src.indexOf('  <header class="site-header">'), src.indexOf("  <main>")), foot = src.slice(src.indexOf('  <footer class="foot">'), src.indexOf("  </footer>") + 12);
  const css = ["base", "home-floor", "looks", "surface", "foot", "study", "answers", "signin"], js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound"];
  const page = (route, title, desc, crumbs, main, script) => {
    const url = SITE + "/" + route, t = title.replace(" | EBK", "");
    const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Elite Ball Knowledge", ""], [C.name, sport], ...crumbs].map(([name, r], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + "/" + r })) };
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="/js/ebk-loader.js"></script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#0c0a08" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Elite Ball Knowledge" />
  <meta property="og:title" content="${esc(t)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${SITE}/img/share/${C.art}.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(C.artAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json" data-meta>${JSON.stringify(ld).replace(/<\//g, "<\\/")}</script>
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png" />
  <link rel="icon" type="image/svg+xml" href="/img/icon.svg" />
  <link rel="icon" type="image/x-icon" href="/favicon.ico" sizes="32x32" />
  <link rel="preload" href="/fonts/special-gothic-expanded.woff2" as="font" type="font/woff2" crossorigin />
${css.map((c) => `  <link rel="stylesheet" href="/css/${c}.css" />`).join("\n")}
  <script src="/js/looks.js"></script>
  <script src="/js/ebk-analytics.js" defer></script>
</head>
<body class="home bkroom" data-sport="${sport}">

${chrome}${main}
${foot}
${js.map((c) => `  <script src="/js/${c}.js"></script>`).join("\n")}
${script || ""}</body>
</html>
`;
    const f = path.join(PUB, route, "index.html"); fs.mkdirSync(path.dirname(f), { recursive: true });
    // the ?v= tags are stamp_assets.py's: a page that only differs by them is left alone
    const old = fs.existsSync(f) ? fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n").replace(/\?v=[\w.-]+"/g, '"') : null;
    if (old !== html.replace(/\?v=[\w.-]+"/g, '"')) { fs.writeFileSync(f, html); return 1; } return 0;
  };

  const T = L.franchises.map((f) => ({ key: f.key, name: f.name, slug: slug(f.name), set: eng.S.teams.find((c) => c.key === f.key) })).sort((a, b) => a.name.localeCompare(b.name));
  const P = []; T.forEach((a, i) => T.slice(i + 1).forEach((b) => P.push({ a, b, route: `${sport}/both/${a.slug}-${b.slug}`, who: eng.answers(a.set, b.set) })));
  const partners = (t) => P.filter((p) => p.a === t || p.b === t).sort((x, y) => y.who.length - x.who.length), other = (p, t) => p.a === t ? p.b : p.a;
  let wrote = 0;
  for (const { a, b, route, who } of P) {
    const rows = who.map((p) => { const y = years.get(p.id); if (!y || !y[a.key] || !y[b.key]) throw new Error(route + ": no years for " + p.name); return { p, A: y[a.key], B: y[b.key], n: new Set([...y[a.key], ...y[b.key]]).size }; })
      .sort((x, y) => y.n - x.n || x.p.name.localeCompare(y.p.name));
    const known = rows.slice().sort((x, y) => y.p.ach.size - x.p.ach.size || y.n - x.n || x.p.name.localeCompare(y.p.name)).filter((x) => x.p.ach.size).slice(0, 6);
    const first = (s) => Math.min(...s), ab = rows.filter((r) => first(r.A) < first(r.B)).length, ba = rows.filter((r) => first(r.B) < first(r.A)).length;
    const pos = eng.CFG.positions.map(([k, l]) => [l, rows.filter((r) => r.p.positions.has(k)).length]).filter((x) => x[1]).sort((x, y) => y[1] - x[1]);
    const names = known.slice(0, 3).map((r) => r.p.name), years2 = (r) => `${esc(a.name)} ${spans(r.A)}, ${esc(b.name)} ${spans(r.B)}`;
    const main = `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}/both">Any two teams</a>
      <h1 id="gb-h">Who played for the ${esc(a.name)} and the ${esc(b.name)}?</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet">
        <div class="gb-teams"><img src="${esc(L.logo(a.key))}" alt="" width="72" height="72" onerror="this.remove()"><img src="${esc(L.logo(b.key))}" alt="" width="72" height="72" onerror="this.remove()"></div>
        <p class="ga-n"><b>${people(rows.length)}</b> in our data played for both.${names.length ? ` ${esc(list(names))} ${names.length > 1 ? "are" : "is"} on the list.` : ""}${ab + ba > 1 ? ` ${num(ab)} played for the ${esc(a.name)} first and ${num(ba)} for the ${esc(b.name)}${rows.length > ab + ba ? `, and ${num(rows.length - ab - ba)} joined both in the same year` : ""}.` : ""}</p>
${known.length ? `        <h2>Milestones on the list</h2>\n        <ul class="ga-list">${known.map((r) => `<li><b>${esc(r.p.name)}</b><span>${years2(r)}<br>${esc(marks(r.p))}</span></li>`).join("")}</ul>\n` : ""}        <h2>${rows.length === 1 ? "The one name" : `All ${num(rows.length)}, most years with the two first`}</h2>
        <p class="ga-n">${esc(pos.map(([l, n]) => l + " " + n).join(", "))}.</p>
        <ul class="ga-list">${rows.map((r) => `<li><b>${esc(r.p.name)}</b><span>${esc([...r.p.positions].join(", "))} · ${years2(r)}</span></li>`).join("")}</ul>
        <p class="ga-n">${esc(C.who)} A team’s years under an old name or in an old city count as the same team.</p>
        <p class="gb-end"><a class="ga-go" href="/${sport}/player-grid">Play today’s ${C.name} grid</a><a href="/${sport}/player-grid/answers">Yesterday’s grid answers</a></p>
      </section>
${[a, b].map((t) => `      <section class="ga-sheet"><h2>The ${esc(t.name)} and who else?</h2><ul class="gb-pairs">${partners(t).filter((p) => p.route !== route).slice(0, 8).map((p) => `<li><a href="/${p.route}">${esc(other(p, t).name)} <i>${num(p.who.length)}</i></a></li>`).join("")}</ul></section>`).join("\n")}
    </div>
  </main>
`;
    wrote += page(route, `Players Who Played for the ${a.name} and ${b.name} | EBK`, `${people(rows.length)} played for both the ${a.name} and the ${b.name}${names.length ? ", " + list(names) + " among them" : ""}. The full list, with the years each spent with both teams.`,
      [["Played for both", sport + "/both"], [a.name + " and " + b.name, route]], main);
  }
  const top = P.slice().sort((x, y) => y.who.length - x.who.length), opts = (sel) => T.map((t, i) => `<option value="${t.slug}"${i === sel ? " selected" : ""}>${esc(t.name)}</option>`).join("");
  const row = (p) => `<li><a href="/${p.route}">${esc(p.a.name)} and ${esc(p.b.name)} <i>${num(p.who.length)}</i></a></li>`;
  wrote += page(`${sport}/both`, `Who Played for Both Teams? Any Two ${C.name} Teams | EBK`, `Pick any two ${C.name} teams and see every player who played for both, with the years. ${num(P.length)} pairs, from real rosters. Good practice for the daily grid.`,
    [["Played for both", sport + "/both"]], `  <main>
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/${sport}">${C.name}</a>
      <h1 id="gb-h">Who played for both?</h1>
      <p class="br-now">Pick any two teams. You get every name, with the years.</p>
    </section>
    <div class="gb-room">
      <section class="ga-sheet"><h2>Two teams</h2>
        <form class="ga-pick" id="gb-pick"><label>One<select id="gb-a">${opts(T.findIndex((t) => t === top[0].a))}</select></label><label>The other<select id="gb-b">${opts(T.findIndex((t) => t === top[0].b))}</select></label><button class="ga-go" type="submit">Show the names</button></form>
        <p class="ga-say" id="gb-say" role="status"></p></section>
      <section class="ga-sheet"><h2>The busiest roads in the ${C.name}</h2><p class="ga-n">The two teams that share the most players.</p><ul class="gb-pairs">${top.slice(0, 12).map(row).join("")}</ul>
        <h3>And the quietest</h3><ul class="gb-pairs">${top.slice(-12).reverse().map(row).join("")}</ul></section>
      <section class="ga-sheet"><h2>Every team</h2><p class="ga-n">${esc(C.who)}</p>${T.map((t) => `<details><summary>${esc(t.name)}</summary><ul class="gb-pairs">${partners(t).map((p) => `<li><a href="/${p.route}">${esc(other(p, t).name)} <i>${num(p.who.length)}</i></a></li>`).join("")}</ul></details>`).join("")}
        <p class="gb-end"><a class="ga-go" href="/${sport}/player-grid">Play today’s ${C.name} grid</a><a href="/${sport}/player-grid/answers">Yesterday’s grid answers</a></p></section>
    </div>
  </main>
`, `  <script>
    document.getElementById("gb-pick").addEventListener("submit", function (e) {
      e.preventDefault(); var a = document.getElementById("gb-a"), b = document.getElementById("gb-b"), two = [a, b].sort(function (x, y) { return x.selectedIndex - y.selectedIndex; });
      if (a.value === b.value) { document.getElementById("gb-say").textContent = "That is the same team twice. Pick another."; return; }
      location.href = "/${sport}/both/" + two[0].value + "-" + two[1].value;
    });
  </script>
`);
  const c = P.map((p) => p.who.length).sort((x, y) => x - y);
  console.log(`${sport}: ${P.length} pairs, ${wrote} pages written; players per pair ${c[0]} to ${c[c.length - 1]}, middle ${c[c.length >> 1]}; most: ${top[0].route} (${top[0].who.length})`);
}
