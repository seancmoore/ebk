// Draws the share pictures (1200 x 630) in public/img/share/: the site's own result floor with the number painted on it.
//   node tools/share_cards.cjs              the missing ones
//   node tools/share_cards.cjs all          every one
//   node tools/share_cards.cjs home nba-grid
// The list and the words come from tools/page_meta.py. On Sean's PC run it through the browser lock.
"use strict";
let chromium, opts = {};
try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require("playwright-core")); opts = { channel: "msedge" }; }
const http = require("http"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), PUB = path.join(ROOT, "public"), OUT = path.join(PUB, "img", "share");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png" };
const cards = JSON.parse(execFileSync("python", [path.join(__dirname, "page_meta.py"), "--cards"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1e8 }));
const asked = process.argv.slice(2), all = asked[0] === "all";
const names = Object.keys(cards).filter((n) => all || (asked.length ? asked.includes(n) : !fs.existsSync(path.join(OUT, n + ".jpg"))));
const CSS = `body > *:not(#card) { display: none !important; } html, body { margin: 0; overflow: hidden; background: #0c0a08; }
  #card { position: fixed; inset: 0; z-index: 99; } #card .rz { height: 630px; min-height: 0; }
  #card .rz-act, #card .rz-banner, #card .rz-said { display: none; }
  #card .rz-band { display: block; flex: none; height: 176px; padding: 34px 64px 0; }
  #card .rz-say { max-width: none; margin: 0; padding: 0; text-align: left; } #card h2 { margin: 0; font-size: 56px; line-height: 1.05; white-space: nowrap; max-width: none; text-wrap: nowrap; }
  #card .rz-note { margin: 12px 0 0; font-size: 30px; line-height: 1.2; max-width: none; } #card .rz-note span { display: none; }
  #card .mark { position: absolute; right: 60px; bottom: 34px; z-index: 5; transform: scale(2.3); transform-origin: 100% 100%; }`;
(async () => {
  if (!names.length) return console.log("nothing to draw");
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, s) => {
    let p = path.join(PUB, decodeURIComponent(q.url.split("?")[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
    if (!p.startsWith(PUB) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(s);
  }).listen(0, "127.0.0.1");
  await new Promise((r) => srv.on("listening", r));
  const b = await chromium.launch(opts);
  try {
    const left = names.slice(), one = async () => {
      const g = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
      await g.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());   // no counters, no sign-in
      await g.goto("http://127.0.0.1:" + srv.address().port + "/rate/", { waitUntil: "load" });
      await g.waitForFunction(() => window.EBKResult); await g.addStyleTag({ content: CSS });
      await g.evaluate(() => { const d = document.createElement("div"); d.id = "card"; d.innerHTML = '<div class="mark">' + document.querySelector(".site-header .wordmark").outerHTML + '</div><div class="floor"></div>'; document.body.appendChild(d); return document.fonts.ready; });
      for (let n; (n = left.shift()); ) {
        const c = cards[n];
        const wide = await g.evaluate(async (c) => {
          const r = EBKResult.show({ host: document.querySelector("#card .floor"), game: "rate", sport: c.sport, score: c.score, max: c.max, unit: c.unit, kind: c.kind, restored: true, line: c.head, note: c.note, next: { href: "#", title: "x", why: "" } });
          r.finish(); await document.fonts.ready; const plate = new Image(); plate.src = "/img/result/" + c.sport + ".webp"; await plate.decode(); await new Promise((ok) => setTimeout(ok, 350));
          const h = document.querySelector("#card h2"), width = () => { const b = [...h.querySelectorAll(".rz-line")].map((l) => l.getBoundingClientRect()); return Math.max(...b.map((x) => x.right)) - b[0].left; };
          const w = width(); if (w > 1072) { h.style.fontSize = Math.floor(56 * 1072 / w) + "px"; await new Promise((ok) => setTimeout(ok, 200)); } return width() > 1072;
        }, c);
        await g.screenshot({ path: path.join(OUT, n + ".jpg"), type: "jpeg", quality: 64 });
        if (wide) console.log("words too wide:", n);
      }
      await g.close();
    };
    await Promise.all([one(), one(), one()]);
    console.log(names.length + " drawn, " + Math.round(names.reduce((a, n) => a + fs.statSync(path.join(OUT, n + ".jpg")).size, 0) / names.length / 1024) + " KB each");
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
