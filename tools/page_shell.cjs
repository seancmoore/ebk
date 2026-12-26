/* EBK · the page around a generated page (head, header, footer, scripts): tools/build_both.cjs and tools/build_leaders.cjs.
 * shell(sport, C, sheets) gives page(route, title, desc, crumbs, main, script): writes public/<route>/index.html, returns 1
 * when it changed. C: { name, art, artAlt, loose } (the league's name, its share picture; loose = a page of no league). Header and footer are copied from the
 * sport's teams page; the ?v= tags are stamp_assets.py's. */
"use strict";
const fs = require("fs"), path = require("path");
const PUB = path.join(__dirname, "..", "public"), SITE = "https://eliteballknowledge.web.app";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function shell(sport, C, sheets) {
  const src = fs.readFileSync(path.join(PUB, sport, "teams", "index.html"), "utf8").replace(/\r\n/g, "\n");
  const chrome = src.slice(src.indexOf('  <header class="site-header">'), src.indexOf("  <main>")), foot = src.slice(src.indexOf('  <footer class="foot">'), src.indexOf("  </footer>") + 12);
  const css = ["base", "home-floor", "looks", "surface", "foot", ...sheets, "signin"], js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound"];
  return (route, title, desc, crumbs, main, script) => {
    const url = SITE + "/" + route, t = title.replace(" | EBK", "");
    const ld = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Elite Ball Knowledge", ""], ...(C.loose ? [] : [[C.name, sport]]), ...crumbs].map(([name, r], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + "/" + r })) };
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
}
module.exports = { shell, esc, PUB, SITE };
