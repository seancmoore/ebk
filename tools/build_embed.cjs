/* The daily grid for other people's sites: the five frames /embed/<sport> (js/embed.js, css/embed.css) and the page /embed where
   somebody picks a league and a club and copies the snippet (js/embed-kit.js). Header, menu and footer come from the leaders page.
   A club is on the list only if its next 60 boards all have four or more right names for every square (small Premier League clubs do not).
   Run after a change to those, after a new roster or a header change:
     node tools/build_embed.cjs && python tools/page_meta.py && python tools/gen_sitemap.py && python tools/stamp_assets.py
   The snippet people paste points at /embed/<sport>: keep that address working, also after a change of domain (redirect it). */
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto"), { Worker, isMainThread, parentPort, workerData } = require("worker_threads"), PUB = path.join(__dirname, "..", "public"), HEIGHT = 620;
const NAMES = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "Premier League" }, read = (f) => fs.readFileSync(path.join(PUB, f), "utf8").replace(/\r\n/g, "\n");
const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(PUB, f)), { recursive: true }); fs.writeFileSync(path.join(PUB, f), s); };
const attr = (o) => JSON.stringify(o).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Dealing 60 boards for every club takes a while for the Premier League, so four threads share it and the answer is kept in
// data/embed_clubs.json until the roster or the engine changes.
const KEEP = path.join(__dirname, "..", "data", "embed_clubs.json"), DAYS = 60, lib = (sp) => (sp === "nfl" ? "teams" : sp + "-teams"), rosterOf = (sp) => `data/${sp === "nfl" ? "" : sp + "/"}grid-roster.json`;
function engine(sp) {
  const w = {}, ctx = vm.createContext({ window: w, console, Intl, document: {}, localStorage: { getItem() {} } });
  [lib(sp), "grid-engine"].forEach((f) => vm.runInContext(read("js/" + f + ".js"), ctx));
  const E = w.EBKGrid(sp, w[sp.toUpperCase()]); E.hydrateRoster(JSON.parse(read(rosterOf(sp)))); E.buildCriteria(); return E;
}
if (!isMainThread) {
  const E = engine(workerData.sp), fair = (key) => { for (let d = E.etDate(), i = 0; i < DAYS; i++, d = E.stepDay(d, 1)) if (E.deal(E.codeOf({ n: +d.slice(2).replace(/-/g, ""), level: "e", team: key })).thin < 4) return false; return true; };
  parentPort.on("message", (key) => parentPort.postMessage([key, fair(key)])); return;
}
const pool = (sp, keys) => new Promise((ok, no) => {
  const res = {}, todo = keys.slice(); let busy = 0;
  for (let i = 0; i < Math.min(4, keys.length); i++) { const t = new Worker(__filename, { workerData: { sp }, resourceLimits: { maxOldGenerationSizeMb: 300 } }); busy++; const next = () => { if (todo.length) t.postMessage(todo.shift()); else { t.terminate(); if (!--busy) ok(res); } }; t.on("message", ([k, v]) => { res[k] = v; next(); }); t.on("error", no); next(); }
});

(async () => {
const clubs = {}, kept = fs.existsSync(KEEP) ? JSON.parse(fs.readFileSync(KEEP, "utf8")) : {};
for (const sp of Object.keys(NAMES)) {
  const print = crypto.createHash("sha1").update(read(rosterOf(sp)) + read("js/grid-engine.js") + DAYS).digest("hex").slice(0, 12), all = engine(sp).S.teams.filter((t) => t.set.size);
  if (!kept[sp] || kept[sp].print !== print) { const r = await pool(sp, all.map((t) => String(t.key))); kept[sp] = { print, fair: all.map((t) => String(t.key)).filter((k) => r[k]) }; fs.writeFileSync(KEEP, JSON.stringify(kept, null, 1) + "\n"); }
  const ok = all.filter((t) => kept[sp].fair.includes(String(t.key))); clubs[sp] = ok.map((t) => [String(t.key), t.label]).sort((a, b) => a[1].localeCompare(b[1]));
  console.log(sp, ok.length, "of", all.length, "clubs", ok.length < all.length ? "without " + all.filter((t) => !ok.includes(t)).map((t) => t.label).join(", ") : "");

  put(`embed/${sp}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="/js/ebk-loader.js"></script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <title>${NAMES[sp]} grid, daily | EBK</title>
  <link rel="icon" type="image/svg+xml" href="/img/icon.svg" />
  <link rel="stylesheet" href="/css/embed.css" />
</head>
<body data-sport="${sp}" data-name="${NAMES[sp]}" style="--ball:url(/img/result/ball-${sp}.webp)">
  <main class="em-box" id="em-box">
    <section class="em-floor">
      <div class="em-top"><h1 id="em-t">${NAMES[sp]} grid</h1><p id="em-day"></p></div>
      <div class="em-grid" id="em-grid"></div>
    </section>
    <section class="em-side"><p id="em-say" role="status"></p><div id="em-do"></div><noscript><p>This grid needs JavaScript. <a href="/${sp}/player-grid" target="_blank" rel="noopener">Open it on EBK</a></p></noscript></section>
    <footer class="em-foot"><a href="/?utm_source=embed" target="_blank" rel="noopener">Elite Ball Knowledge</a><a href="/embed?utm_source=embed" target="_blank" rel="noopener">Get this grid<span>&nbsp;for your site</span></a></footer>
  </main>
  <div class="em-ask" id="em-ask" role="dialog" aria-modal="true" aria-labelledby="em-ask-h" aria-describedby="em-pair" hidden>
    <div class="em-ask-top"><h2 id="em-ask-h">Name a player</h2><button type="button" id="em-x">Back to the grid</button></div>
    <p id="em-pair"></p>
    <input id="em-in" type="text" role="combobox" aria-label="Player name" aria-expanded="false" aria-controls="em-list" aria-autocomplete="list" placeholder="Start typing a name" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" />
    <p id="em-msg" role="alert"></p>
    <div id="em-list" role="listbox" aria-label="Players" hidden></div>
  </div>
  <script src="/js/${lib(sp)}.js"></script>
  <script src="/js/grid-engine.js"></script>
  <script src="/js/embed.js"></script>
</body>
</html>
`);
}

const main = `  <main>
    <section class="br-top" aria-labelledby="ek-h">
      <a class="br-back" href="/nfl/player-grid">Player Grid</a>
      <h1 id="ek-h">Put a daily grid on your site</h1>
    </section>
    <div class="gb-room ga-room-in">
      <section class="ga-sheet ek" id="ek" data-height="${HEIGHT}" data-clubs="${attr(clubs)}">
        <div class="ek-pick">
          <h2>Pick your board</h2>
          <p class="ga-n">A new grid every day, right inside your page. Nothing for you to update.</p>
          <fieldset class="ek-seg"><legend>League</legend>${Object.keys(NAMES).map((k, i) => `<label><input type="radio" name="ek-sport" value="${k}"${i ? "" : " checked"} /><span>${NAMES[k]}</span></label>`).join("")}</fieldset>
          <label class="ek-club"><span id="ek-club-l">Team on the board every day</span><select id="ek-club"><option value="">Any team</option></select></label>
          <h2>Copy the code</h2>
          <label class="ek-code"><span class="g2-sr">The code to paste</span><textarea id="ek-code" rows="7" readonly spellcheck="false"></textarea></label>
          <p class="ek-do"><button type="button" class="ga-go" id="ek-copy">Copy the code</button><span id="ek-said" role="status"></span></p>
          <noscript><p class="ga-n">Building the code needs JavaScript.</p></noscript>
        </div>
        <div class="ek-show"><iframe id="ek-frame" title="Preview of the daily grid" height="${HEIGHT}" allow="clipboard-write"></iframe></div>
      </section>
      <section class="ga-sheet">
        <h2>Where to paste it</h2>
        <h3>WordPress</h3><p class="ga-n">Add a Custom HTML block to the post or page and paste the code. On the free wordpress.com plan, code like this may be removed.</p>
        <h3>Blogger, Squarespace, Wix and Ghost</h3><p class="ga-n">Use the HTML view, or the code or embed block.</p>
        <h3>Substack</h3><p class="ga-n">It does not take code from other sites. Link to <a href="/nfl/player-grid">the grid page</a> instead.</p>
        <h3>Your own HTML</h3><p class="ga-n">Paste it where the grid should be. It fills the width it gets, from 300 pixels up to 760.</p>
      </section>
      <section class="ga-sheet">
        <h2>Good to know</h2>
        <h3>What does it cost?</h3><p class="ga-n">Nothing, and you need no account.</p>
        <h3>Will it slow my page down?</h3><p class="ga-n">The frame waits until a reader scrolls near it, and the player list loads only when somebody presses Start.</p>
        <h3>Does it track my readers?</h3><p class="ga-n">It sets no cookies and gives nobody an id. We count how often a grid is started, finished and shared, and on which site. The reader&rsquo;s own board is kept in their browser. Club logos and player photos come from ESPN, MLB, the NHL and the Premier League, which see a request for the picture. More in our <a href="/privacy">privacy page</a>.</p>
        <h3>Is it the same board as on EBK?</h3><p class="ga-n">No. Your readers get their own board, easier and without a clock, the same for everyone that day. The <a href="/nfl/player-grid">daily grid on EBK</a> is a second one to play.</p>
        <h3>Which players count?</h3><p class="ga-n">The same lists as our own grids. A name counts if he ever hit that mark or ever played for that team.</p>
        <h3>Can I take the credit line out?</h3><p class="ga-n">Yes. We would be glad if you kept it.</p>
      </section>
    </div>
  </main>
`;
let s = read("nfl/colleges/index.html"); const cut = (a, b, by) => { const i = s.indexOf(a), k = s.indexOf(b, i); if (i < 0 || k < 0) throw new Error("not in the template: " + a); s = s.slice(0, i) + by + s.slice(k + b.length); };
cut("  <main", "</main>\n", main); s = s.replace(/  <script src="\/js\/leaders\.js[^\n]*\n/, '  <script src="/js/embed-kit.js"></script>\n').replace(/  <link rel="stylesheet" href="\/css\/college\.css[^\n]*\n/, "").replace(/(?=  <link rel="stylesheet" href="\/css\/signin\.css)/, '  <link rel="stylesheet" href="/css/embed-kit.css" />\n');
if (!s.includes("embed-kit.js") || !s.includes("embed-kit.css")) throw new Error("the template changed");
put("embed/index.html", s);
})();
