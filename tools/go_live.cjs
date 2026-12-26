#!/usr/bin/env node
/* EBK · everything that has to be right on the day the site goes live, in one command. It puts nothing online itself.
 *
 *   node tools/go_live.cjs                  # going live today (Eastern)
 *   node tools/go_live.cjs 2027-01-03       # going live on that day
 *   node tools/go_live.cjs --dry            # only say what would happen
 *
 * Day 1 of the $15 team, Career Curve, Top Ten and Four in Common (BASE), the first day of the answer pages (BOARDS_FROM) and the first reminder
 * move to that day; the boards are dealt again only when BASE moves; then pages, titles, sitemap, stamps and the checks.
 * Dealing again changes past days and friend links, so it stops when the live site already has these games.
 * Run it on the day itself, with everything committed. */
"use strict";
const fs = require("fs"), path = require("path"), { spawn, spawnSync } = require("child_process"), ROOT = path.join(__dirname, ".."), dry = process.argv.includes("--dry"), LIVE = "https://eliteballknowledge.web.app";
const et = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), day = process.argv.slice(2).find((a) => !a.startsWith("--")) || et;
const stop = (m) => { console.error("STOPPED: " + m); process.exit(1); };
if (!/^\d{4}-\d\d-\d\d$/.test(day) || isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) stop("not a day: " + day);
if (day < et) stop(day + " is in the past (today is " + et + ")");
const F = { boards: path.join(__dirname, "build_15_boards.cjs"), grid: path.join(ROOT, "public/js/grid-engine.js") }, RE = { boards: /BASE = "(\d{4}-\d\d-\d\d)"/, grid: /BOARDS_FROM = "(\d{4}-\d\d-\d\d)"/ }, now = {};
for (const k in F) { const m = RE[k].exec(fs.readFileSync(F[k], "utf8")); if (!m) stop("no date found in " + F[k]); now[k] = m[1]; }
const next = new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10), deal = now.boards !== day, SPORTS = ["nba", "nfl", "mlb", "nhl"], n = (...a) => ["node", a], py = (...a) => ["python", a];
// every step is a list of commands that may run side by side (two at most: this runs on a small laptop)
const STEPS = [["the reminder starts on " + next, [py("tools/build_remind.py", next)]]];
if (deal) STEPS.push(["photos of today's MLB players", [n("tools/mlb_photos.cjs")]], ["$15 team boards", SPORTS.map((s) => n("tools/build_15_boards.cjs", s, "--again"))], ["Career Curve, Top Ten and Four in Common days", [n("tools/build_curve_boards.cjs", "--again"), n("tools/build_ten_boards.cjs", "--again"), n("tools/build_four_boards.cjs", "--again")]]);
STEPS.push(["game pages", [n("tools/build_15.cjs"), n("tools/build_curve.cjs"), n("tools/build_ten.cjs"), n("tools/build_four.cjs")]], ["titles and previews", [py("tools/page_meta.py")]], ["sitemap", [py("tools/gen_sitemap.py")]], ["version stamps", [py("tools/stamp_assets.py")]],
  ["checks", [py("tools/page_meta.py", "--check"), py("tools/stamp_assets.py", "--check"), n("tools/solvable.cjs", "--date", day), n("tools/solvable.cjs", "--date", next)]]);
const run = ([cmd, a]) => new Promise((done) => {
  const t = Date.now(), p = spawn(cmd, a, { cwd: ROOT, env: Object.assign({}, process.env, { PYTHONIOENCODING: "utf-8" }) }); let out = "";
  p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { out += d; }); p.on("error", (e) => done([1, a, e.message, 0])); p.on("close", (c) => done([c, a, out, Math.round((Date.now() - t) / 1000)]));
});
(async () => {
  console.log(`Going live on ${day}. Day 1 of the daily games: ${now.boards}${deal ? " -> " + day + ", dealt again" : ", stays"}. Answer pages from: ${now.grid}${now.grid === day ? ", stays" : " -> " + day}.`);
  if (dry) { STEPS.forEach(([t, c]) => console.log("  " + t + ": " + c.map(([x, a]) => x + " " + a.join(" ")).join(" | "))); return; }
  if (deal || now.grid !== day) {
    let live; try { live = (await fetch(LIVE + "/top-ten")).status; } catch (e) { stop("the live site did not answer, so I cannot tell if the games are out already (" + e.message + ")"); }
    if (live !== 404) stop("the live site answers " + live + " for /top-ten: the games look live, and moving the days would break them");
  }
  const dirty = spawnSync("git", ["status", "--porcelain", "-uno"], { cwd: ROOT, encoding: "utf8" }).stdout.trim(); if (dirty) stop("there are changes that are not committed:\n" + dirty.split("\n").slice(0, 8).join("\n"));
  for (const k in F) { const s = fs.readFileSync(F[k], "utf8"); fs.writeFileSync(F[k], s.replace(RE[k], (m, d) => m.replace(d, day))); }
  for (const [title, cmds] of STEPS) {
    const q = cmds.slice(), all = []; await Promise.all([0, 1].map(async () => { while (q.length) all.push(await run(q.shift())); }));
    for (const [code, a, out, s] of all) { const L = out.trim().split("\n"); console.log(`${code ? "FAILED" : "ok"}  ${title}: ${a.join(" ")} (${s} s)${code ? "\n" + L.slice(-15).join("\n") : "  " + L[L.length - 1].slice(0, 110)}`); }
    if (all.some((x) => x[0])) stop("fix that. To go back to where you were: git checkout -- .");
  }
  console.log("\nReady, and nothing is online yet. Commit, look at it once in the preview, then on Sean's yes put it online (the state file says how: hosting and the database rules together).");
})();
