#!/usr/bin/env node
/* EBK · who was picked first in every draft (NFL, NBA, MLB, NHL), for the No. 1 pick pages: data/first_picks.json
 *   node tools/draft_data.cjs            # from the kept copies in data/raw/draft; what is missing there is fetched
 *   node tools/draft_data.cjs --fresh    # after a new draft (NFL April, NBA and NHL June, MLB July)
 * Player and club must be the same on Wikipedia's list and on a second source: NFL ESPN's list (and nflverse since 1980), NBA nba.com, MLB
 * MLB's own draft record, NHL the league's draft record since 1979 and Hockey Reference before that. Hall of Fame: Wikipedia's marks against
 * the Hall's own list (NFL), Basketball Reference, MLB's award record and Hockey Reference. MVP years come from data/mvps.json.
 * It stops when two sources disagree and it is not a known case (KNOWN, with the reason). */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), RAW = path.join(ROOT, "data/raw/draft"), fresh = process.argv.includes("--fresh"), NOW = new Date().getFullYear();
fs.mkdirSync(RAW, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(file, url, again) { const f = path.join(RAW, file); if (!again && fs.existsSync(f)) return fs.readFileSync(f, "utf8"); for (let i = 0; ; i++) { try { const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (data check)" } }); if (!r.ok) throw Error(r.status); const t = await r.text(); fs.writeFileSync(f, t); return t; } catch (e) { if (i > 2) throw Error(url + " " + e.message); await wait(1500 * (i + 1)); } } }
const pool = async (list, n, fn) => { const q = list.slice(); await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ENT = { amp: "&", nbsp: " ", quot: '"', "#39": "'", "#x27": "'", ndash: "–", mdash: "—", rsquo: "’" };
const plain = (t) => t.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<br ?\/?>|<\/(tr|p|li|div|h\d)>/g, "\n").replace(/<\/t[dh]>/g, " | ").replace(/<[^>]+>/g, "").replace(/&([#\w]+);/g, (m, k) => ENT[k] || (k[0] === "#" ? String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : +k.slice(1)) : m)).replace(/[ \t\u00a0]+/g, " ");
const flat = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z]/g, "");
const nick = (c) => c.trim().split(" ").pop().toLowerCase();
/* Wikipedia markup to words */
const wiki = (s) => s.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, "").replace(/\{\{#tag:ref[\s\S]*$/, "").replace(/\{\{efn[^{}]*(\{\{[^{}]*\}\}[^{}]*)*\}\}/g, "").replace(/\{\{small\|([^{}]*)\}\}/g, "$1").replace(/\{\{sort\|[^|{}]*\|((?:\{\{[^{}]*\}\}|\[\[[^\]]*\]\]|[^{}])*)\}\}/g, "$1").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\{\{[^{}]*\}\}/g, "").replace(/<br ?\/?>/g, " ").replace(/<[^>]+>/g, "").replace(/'{2,}/g, "").replace(/\s+/g, " ").trim();
const sortname = (s) => { const m = /\{\{sortname\|([^{}]*)\}\}/.exec(s); if (!m) return wiki(s); const a = m[1].split("|"); return (a[0] + " " + a[1]).replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); };
/* one table row to its cells (attributes in front of a cell are dropped) */
const cells = (r) => { const out = []; let d = 0, cur = ""; const t = r.replace(/\n[|!]/g, "\u0001").replace(/\|\|/g, "\u0002"); for (let i = 0; i < t.length; i++) { const c = t[i]; if (t.startsWith("{{", i) || t.startsWith("[[", i)) d++; if (t.startsWith("}}", i) || t.startsWith("]]", i)) d--; if ((c === "\u0001" || c === "\u0002") && d <= 0) { out.push(cur); cur = ""; d = 0; } else cur += c === "\u0001" ? "\n|" : c === "\u0002" ? "||" : c; } out.push(cur); return out.slice(1).map((c) => c.replace(/^\s*(?:(?:style|scope|align|bgcolor|class|width|data-[\w-]+)\s*=\s*(?:"[^"|]*"?|[\w#]+)\s*)+\|/, "")); };
const PAGE = { nfl: ["List_of_first_overall_NFL_draft_picks", 1936], nba: ["List_of_first_overall_NBA_draft_picks", 1947], mlb: ["List_of_first_overall_Major_League_Baseball_draft_picks", 1965], nhl: ["List_of_first_overall_NHL_draft_picks", 1963] };
/* known disagreements: "league year": [what the second source says, why ours stands] */
const KNOWN = require("../data/first_picks_known.json");
(async () => {
  const D = {}, bad = [], sec = { nfl: new Map(), nba: new Map(), mlb: new Map(), nhl: new Map() }, hall = { nfl: new Set(), nba: new Set(), mlb: new Set(), nhl: new Set() }, extra = new Map();
  const list = {}, W = async (l) => { list[l] = await get(`wiki_${l}.txt`, `https://en.wikipedia.org/w/index.php?title=${PAGE[l][0]}&action=raw`, fresh); };
  await Promise.all([...Object.keys(PAGE).map(W),
    (async () => { for (const x of plain(await get("espn_nfl.html", "https://global.espn.com/nfl/story/_/id/39958676/no-1-nfl-draft-picks-history-know", fresh)).split("\n")) { const m = /^\s*(\d{4}): (\S+) (.+?), (.+) \(([^()]+)\)\s*$/.exec(x); if (m) sec.nfl.set(+m[1], [m[3], m[5], m[2], m[4]]); } })(),
    (async () => { const [h, ...r] = (await get("nflverse.csv", "https://github.com/nflverse/nflverse-data/releases/download/draft_picks/draft_picks.csv", fresh)).split("\n"), k = h.trim().split(","); for (const x of r) { const c = x.split(","); if (c[2] === "1") extra.set("nfl " + c[0], { name: c[k.indexOf("pfr_player_name")], hof: c[k.indexOf("hof")] === "TRUE", games: +c[k.indexOf("games")] || 0 }); } })(),
    (async () => { for (const x of plain(await get("nba.html", "https://www.nba.com/history/draft", fresh)).split("\n")) { const m = /^\s*(\d{4}) \| No\. 1 pick \S+ (.+) \(([^()]+)\)/.exec(x); if (m) sec.nba.set(+m[1], [m[2], m[3]]); } })(),
    (async () => { for (const r of (await get("bbr_hof.html", "https://www.basketball-reference.com/awards/hof.html", fresh)).split("<tr")) { const n = (/data-stat="name_full"[^>]*>([\s\S]*?)<(?:\/td|span)/.exec(r) || [])[1]; if (n && /data-stat="category"[^>]*>Player/.test(r)) hall.nba.add(flat(plain(n).replace(/\b(Player|Coach|Int'l|CBB player|WNBA)\b.*$/, ""))); } })(),
    (async () => { for (const r of JSON.parse(await get("mlb_hof.json", "https://statsapi.mlb.com/api/v1/awards/MLBHOF/recipients", fresh)).awards) hall.mlb.add(flat(r.player.nameFirstLast || r.player.fullName)); })(),
    (async () => { for (const r of (await get("hr_hof.html", "https://www.hockey-reference.com/awards/hhof.html", fresh)).split("<tr")) { const n = (/data-stat="(?:player|name_full|name)"[^>]*>([\s\S]*?)<\/t/.exec(r) || [])[1]; if (n) hall.nhl.add(flat(plain(n))); } })(),
    pool(range(1965, NOW), 6, async (y) => { const d = JSON.parse(await get(`mlb_${y}.json`, `https://statsapi.mlb.com/api/v1/draft/${y}?round=1`, fresh && y === NOW)); const p = (d.drafts.rounds || []).flatMap((r) => r.picks).find((x) => x.pickNumber === 1 && x.person); if (p) { sec.mlb.set(y, [p.person.fullName, p.team.name, p.person.primaryPosition.abbreviation, p.school && p.school.name]); extra.set("mlb " + y, { debut: p.person.mlbDebutDate || "", id: p.person.id }); } }),
    pool(range(1979, NOW), 6, async (y) => { const p = JSON.parse(await get(`nhl_${y}.json`, `https://api-web.nhle.com/v1/draft/picks/${y}/1`, fresh && y === NOW)).picks.find((x) => x.overallPick === 1); if (p) sec.nhl.set(y, [p.firstName.default + " " + p.lastName.default, p.teamName.default, p.positionCode, p.amateurClubName]); }),
    (async () => { for (const y of range(1963, 1978)) { const f = `hr_${y}.html`, had = fs.existsSync(path.join(RAW, f)), t = await get(f, `https://www.hockey-reference.com/draft/NHL_${y}_amateur.html`); if (!had) await wait(3000); const r = (t.match(/data-stat="pick_overall"\s*>1<\/th>[\s\S]*?<\/tr>/) || [""])[0], c = (k) => plain((new RegExp(`data-stat="${k}"[^>]*>([\\s\\S]*?)</td>`).exec(r) || ["", ""])[1]).trim(); sec.nhl.set(y, [c("player"), c("team_name"), c("pos"), c("amateur_team")]); extra.set("nhl " + y, { games: +c("games_played") || 0 }); } })()]);
  for (const n of Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "data/raw/numbers/hof.json"), "utf8")))) hall.nfl.add(flat(n));
  const M = require("../data/mvps.json");
  for (const [l, [, from]] of Object.entries(PAGE)) {
    const R = D[l] = [], seen = new Set();
    for (const raw of list[l].split(/\n\|-/)) {
      const c = cells(raw), y = +((/^\s*\[\[(\d{4}) [^\]|]*draft/.exec(c[0] || "") || [])[1] || 0); if (!y || seen.has(y)) continue; seen.add(y);
      const at = { nfl: [1, 4, 2, 3], nba: [2, 1, 4, 5], mlb: [1, 2, 3, 4], nhl: [2, 1, 4, 5] }[l], [n, t, p, f] = at.map((i) => c[i] || "");
      R.push({ y, raw, name: sortname(n), club: wiki(t).replace(/[§‡*]+$/, "").trim(), pos: wiki(p).replace(/^\|\s*|\d+$/g, ""), from: wiki(f).replace(/[†‡#]/g, "").trim(), hw: { nfl: /‡|FFD700/i, nba: /FFE6BD/i, mlb: /double-dagger|ffffbb/i, nhl: /FFE6BD|ddcef2/i }[l].test(raw.split("\n|").slice(0, 4).join(" ") + raw.slice(0, 60)) });
    }
    R.sort((a, b) => a.y - b.y); const miss = range(from, R[R.length - 1].y).filter((y) => !seen.has(y)); if (miss.length) bad.push(`${l}: no row for ${miss}`);
    for (const r of R) {
      const s = sec[l].get(r.y), k = `${l} ${r.y}`, x = extra.get(k) || {}, say = (w) => { if (KNOWN[k + " " + w[0]]) return; bad.push(`${k} ${w[0]}: ours ${w[1]} | second ${w[2]}`); };
      if (!s) { say(["row", r.name, "nothing"]); continue; }
      if (flat(s[0]) !== flat(r.name)) say(["name", r.name, s[0]]); if (nick(s[1]) !== nick(r.club)) say(["club", r.club, s[1]]);
      if (l === "nfl" && x.name && flat(x.name) !== flat(r.name)) say(["nflverse", r.name, x.name]);
      if (r.name === "Lew Alcindor") r.now = "Kareem Abdul-Jabbar";
      const h = hall[l].has(flat(r.now || r.name)); if (h !== r.hw) say(["hall", r.hw, h]);
      if (l === "mlb" && s[3] && s[3] !== "No School") r.from = s[3] === "Louisiana State" ? "LSU" : s[3].replace("Puerto Rico BB Academy", "Puerto Rico Baseball Academy and HS"); if (r.hw) r.hof = 1; delete r.hw; if (l === "mlb") { r.debut = +String(x.debut).slice(0, 4) || 0; if (/CFECEC/.test(r.raw) !== (!r.debut && r.y < NOW - 9)) say(["majors", !r.debut, "Wikipedia's mark differs"]); } delete r.raw;
      const m = M[l].filter((q) => flat(q.name) === flat(r.name) || q.now && flat(q.now) === flat(r.name)).map((q) => q.y); if (m.length) r.mvp = [...new Set(m)];
    }
  }
  if (process.argv.includes("-v")) for (const l in D) for (const r of D[l]) console.log(l, JSON.stringify(r));
  if (bad.length) { console.log(bad.length + " open:\n" + bad.join("\n")); process.exitCode = 1; return; }
  fs.writeFileSync(path.join(ROOT, "data/first_picks.json"), "{\n" + Object.entries(D).map(([l, R]) => ` "${l}": [\n` + R.map((r) => "  " + JSON.stringify(r)).join(",\n") + "\n ]").join(",\n") + "\n}\n");
  console.log(Object.entries(D).map(([l, R]) => `${l} ${R.length} (${R[0].y} to ${R[R.length - 1].y})`).join(", ") + " written");
})().catch((e) => { console.error(e.message); process.exit(1); });
