/* The five pages /<sport>/player-grid/unlimited, made from the daily grid page (header, menu, stage) and the footer of the answers page.
   Run after a change to either, after a new roster (the numbers in the text), or after a change to LEVELS in grid-engine.js:
     node tools/build_grid_unlimited.cjs && python tools/page_meta.py && python tools/gen_sitemap.py && python tools/stamp_assets.py */
const fs = require("fs"), path = require("path"), vm = require("vm"), PUB = path.join(__dirname, "..", "public");
const NAMES = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "Premier League" };
const read = (f) => fs.readFileSync(path.join(PUB, f), "utf8").replace(/\r\n/g, "\n"), num = (n) => n.toLocaleString("en-US");
const swap = (s, a, b) => { if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) throw new Error("not in the template: " + a); return s.replace(a, () => b); };

for (const sp of Object.keys(NAMES)) {
  const n = NAMES[sp], home = `/${sp}/player-grid`, club = sp === "soccer" ? "club" : "team";
  const w = {}, ctx = vm.createContext({ window: w, console, Intl, document: {}, localStorage: { getItem() {} } });
  [sp === "nfl" ? "teams" : sp + "-teams", "grid-engine"].forEach((f) => vm.runInContext(read("js/" + f + ".js"), ctx));
  const L = w.EBKGrid(sp, w[sp.toUpperCase()]).LEVELS;
  const P = JSON.parse(read(`data/${sp === "nfl" ? "" : sp + "/"}grid-roster.json`)).players, last = P.reduce((a, p) => Math.max(a, p[8]), 0), first = P.reduce((a, p) => Math.min(a, p[8]), 9999);
  const yr = (y) => (sp === "nfl" || sp === "mlb" ? String(y) : y - 1 + "-" + String(y % 100).padStart(2, "0")), least = sp === "soccer" ? "aims for at least" : "means at least";

  const more = `    <section class="gf" aria-label="Past boards and how it works">
      <div>
        <h2>Past ${n} grids</h2>
        <p>The daily boards you missed, each one to play or to look up. They keep their own score, so your streak stays as it is.</p>
        <ul class="gf-days" id="gf-days"></ul>
        <button type="button" class="gf-more" id="gf-more" hidden></button>
        <noscript><p>The list of past boards needs JavaScript.</p></noscript>
      </div>
      <div class="gf-how">
        <h2>How ${n} grid unlimited works</h2>
        <p>Three rows, three columns, nine squares. In each one, name a player who fits both the row and the column. You get nine guesses, and a player can be used once.</p>
        <h3>How many boards are there?</h3>
        <p>As many as you like. Every board has its own number and link, so a friend who opens yours gets the same nine squares.</p>
        <h3>Can I pick a ${club}?</h3>
        <p>Yes. Choose one before you start and it is on every board you deal, until you change it.</p>
        <h3>What do the levels mean?</h3>
        <p>They go by the hardest square on the board. Easy ${least} ${L.e[0]} right names for it, normal at least ${L.m[0]}, hard at least ${L.h[0]}.${sp === "nhl" ? " The youngest clubs have had fewer players, so their boards can run harder." : sp === "soccer" ? " Clubs with few seasons in the league can run harder." : ""} The page always tells you the real number.</p>
        <h3>Is there a clock?</h3>
        <p>Only if you switch it on. The <a href="${home}">daily grid</a> gives you twenty seconds a guess.</p>
        <h3>Which players count?</h3>
        <p>${num(P.length)} of them: everyone in our ${n} records with a season from ${yr(first)} to ${yr(last)}. If someone started before that, their earlier seasons count too.</p>
        <h3>Where are the answers?</h3>
        <p>Finish a board and every right name opens up. Past daily boards are on the <a href="${home}/answers">${n} grid answers</a> page.</p>
        <h3>Can I put a grid on my own site?</h3>
        <p>Yes, free. <a href="/embed">Copy two lines of code</a> and your readers get a new ${n} board every day, for one ${club} if you like.</p>
      </div>
    </section>
`;
  let s = read(sp + "/player-grid/index.html");
  s = swap(s, `<body class="home depth g2 g2-pg" data-sport="${sp}">`, `<body class="home depth g2 g2-pg g2-free" data-sport="${sp}" data-free>`);
  s = swap(s, /<h1>[^<]*<\/h1><p>One board a day[^<]*<\/p>/, `<h1>${n} grid unlimited</h1><p>Boards without end. Marking out the squares</p>`);
  s = swap(s, `<h1>${n} grid</h1>`, `<h1>${n} grid unlimited</h1>`);
  s = swap(s, /<a href="[^"]*\/answers">[^<]*<\/a> <a href="[^"]*\/unlimited">[^<]*<\/a><\/p>/, `<a href="${home}">Today&rsquo;s grid</a></p>`);
  s = swap(s, /(?=  <link rel="stylesheet" href="\/css\/signin\.css)/, '  <link rel="stylesheet" href="/css/foot.css" />\n  <link rel="stylesheet" href="/css/grid-free.css" />\n');
  s = swap(s, /(?=  <script src="\/js\/player-grid\.js)/, '  <script src="/js/grid-free.js"></script>\n');
  s = swap(s, "  </main>\n", more + "  </main>\n\n" + /  <footer class="foot">[\s\S]*?<\/footer>\n/.exec(read(sp + "/player-grid/answers/index.html"))[0]);
  const dir = path.join(PUB, sp, "player-grid", "unlimited"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "index.html"), s);
  console.log(sp, num(P.length), yr(first), yr(last), JSON.stringify(L));
}
