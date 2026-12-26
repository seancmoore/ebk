#!/usr/bin/env node
/* EBK · every postseason series: data/mlb_titles.json (since the 1903 World Series) and data/nhl_titles.json (since 1918, the NHL's first
 * season), read by tools/build_titles.cjs.
 *   node tools/titles_data.cjs mlb|nhl [--fresh]   # --fresh asks again for the newest year and the second source
 * First source: the league itself (MLB Stats API; api-web.nhle.com). Every series is held against a second one, and nothing is written when
 * one differs: MLB against Lahman's SeriesPost through 2021 and ESPN, game by game, after that; NHL against Wikipedia's "List of NHL playoff
 * series". Replies are kept in data/raw/titles/. Run it when a postseason is over (MLB: November, NHL: late June).
 * A row: [year, round, date of the last game, winner, loser, games won, games lost, winner's name then, loser's name then]. A club is its
 * code in js/<sport>-teams.js, or "" when it is gone; the two names are "" when they are today's. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), RAW = path.join(ROOT, "data/raw/titles"), sport = process.argv[2], fresh = process.argv.includes("--fresh");
if (!["mlb", "nhl"].includes(sport)) { console.log("mlb or nhl?"); process.exit(1); }
const today = new Date().toISOString(), LAST = +today.slice(0, 4) - (today.slice(5, 7) < (sport === "mlb" ? "11" : "07") ? 1 : 0), bad = [];
async function get(file, url, again) {
  const f = path.join(RAW, file); if (!again && fs.existsSync(f) && fs.statSync(f).size > 1) return fs.readFileSync(f, "utf8");
  for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(r.status + " " + url); const t = await r.text(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return t; } catch (e) { if (i > 2) throw e; await new Promise((r) => setTimeout(r, 1500)); }
}
async function pool(list, n, f) { const out = [], it = list.entries(); await Promise.all(Array.from({ length: n }, async () => { for (const [i, x] of it) out[i] = await f(x); })); return out; }
const years = (a) => Array.from({ length: LAST - a + 1 }, (_, i) => a + i);

const MLB = { 108: "ANA", 109: "ARI", 110: "BAL", 111: "BOS", 112: "CHC", 113: "CIN", 114: "CLE", 115: "COL", 116: "DET", 117: "HOU", 118: "KCR", 119: "LAD", 120: "WSN", 121: "NYM", 133: "OAK", 134: "PIT", 135: "SDP", 136: "SEA", 137: "SFG", 138: "STL", 139: "TBD", 140: "TEX", 141: "TOR", 142: "MIN", 143: "PHI", 144: "ATL", 145: "CHW", 146: "FLA", 147: "NYY", 158: "MIL" };
const LAHMAN = { ANA: "ANA", CAL: "ANA", LAA: "ANA", ARI: "ARI", ATL: "ATL", BSN: "ATL", ML1: "ATL", BAL: "BAL", SLA: "BAL", BOS: "BOS", BRO: "LAD", LAN: "LAD", CHA: "CHW", CHN: "CHC", CIN: "CIN", CLE: "CLE", COL: "COL", DET: "DET", FLO: "FLA", MIA: "FLA", HOU: "HOU", KCA: "KCR", MIL: "MIL", ML4: "MIL", MIN: "MIN", WS1: "MIN", MON: "WSN", WAS: "WSN", NY1: "SFG", SFN: "SFG", NYA: "NYY", NYN: "NYM", OAK: "OAK", PHA: "OAK", PHI: "PHI", PIT: "PIT", SDN: "SDP", SEA: "SEA", SLN: "STL", TBA: "TBD", TEX: "TEX", TOR: "TOR" };
const ESPN = { LAA: "ANA", KC: "KCR", SD: "SDP", SF: "SFG", TB: "TBD", WSH: "WSN", CWS: "CHW", CHW: "CHW", MIA: "FLA", ATH: "OAK" };
async function mlb() {
  const rows = [], games = [], ROUND = { W: "WS", L: "CS", D: "DS", F: "WC" };
  await pool(years(1903), 8, async (y) => {
    const d = JSON.parse(await get(`mlb/${y}.json`, `https://statsapi.mlb.com/api/v1/schedule/postseason/series?season=${y}&sportId=1`, fresh && y === LAST)), by = {};
    // the API files some division series of 2003 and 2004 under each other's number: a series is a round and two clubs
    for (const s of d.series || []) for (const g of s.games) {
      if (!/^[FO]/.test(g.status.codedGameState) || !ROUND[g.gameType]) continue; // D: rained out and played later; S: a tiebreaker for a place, which counts as regular season
      const a = g.teams.away, h = g.teams.home, k = g.gameType + [a.team.id, h.team.id].sort(); for (const t of [a, h]) if (!MLB[t.team.id]) throw new Error("no club " + t.team.name);
      const S = by[k] = by[k] || { round: ROUND[g.gameType], date: "", w: {}, name: {} }; if (S[g.gamePk]) continue; S[g.gamePk] = 1;
      S.name[a.team.id] = a.team.name; S.name[h.team.id] = h.team.name; if (g.officialDate > S.date) S.date = g.officialDate; if (a.score !== h.score) { const w = a.score > h.score ? a : h; S.w[w.team.id] = (S.w[w.team.id] || 0) + 1; }
      games.push([y, S.round, g.officialDate, MLB[a.team.id], a.score, MLB[h.team.id], h.score]);
    }
    // rain stopped the last game of 2008 on October 27; it was finished on the 29th (https://en.wikipedia.org/wiki/2008_World_Series)
    if (y === 2008) for (const S of Object.values(by)) if (S.round === "WS" && S.date === "2008-10-27") S.date = "2008-10-29";
    for (const S of Object.values(by)) { const [w, l] = Object.keys(S.name).sort((a, b) => (S.w[b] || 0) - (S.w[a] || 0)); rows.push([y, S.round, S.date, MLB[w], MLB[l], S.w[w] || 0, S.w[l] || 0, S.name[w], S.name[l]]); }
  });
  // against Lahman through 2021 (same round, clubs and games)
  const id = (r) => [r[0], r[1], r[3], r[4], r[5], r[6]].join(" "), own = new Set(rows.filter((r) => r[0] <= 2021).map(id)), L = new Set();
  for (const l of (await get("SeriesPost.csv", "https://raw.githubusercontent.com/xorq-labs/baseballdatabank/master/core/SeriesPost.csv")).trim().split(/\r?\n/).slice(1)) { const [y, rd, w, , t, , a, b] = l.split(","); if (+y < 1903) continue; const r = rd === "WS" ? "WS" : /WC/.test(rd) ? "WC" : /CS/.test(rd) ? "CS" : "DS"; L.add([y, r, LAHMAN[w], LAHMAN[t], a, y + r === "2013WS" ? 2 : b].join(" ")); // Lahman says 4-3 for 2013; ESPN has six games, the last on October 30
  }
  own.forEach((x) => L.has(x) || bad.push("not in Lahman: " + x)); L.forEach((x) => own.has(x) || bad.push("only in Lahman: " + x));
  // against ESPN after that, every game
  const late = games.filter((g) => g[0] > 2021), E = {}; await pool([...new Set(late.map((g) => g[2]))], 8, async (d) => { E[d] = JSON.parse(await get(`espn/${d.replace(/-/g, "")}.json`, "https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard?dates=" + d.replace(/-/g, ""))).events.map((e) => e.competitions[0].competitors.map((c) => (ESPN[c.team.abbreviation] || c.team.abbreviation) + " " + c.score).sort().join(" ")); });
  for (const g of late) if (!E[g[2]].includes([g[3] + " " + g[4], g[5] + " " + g[6]].sort().join(" "))) bad.push("ESPN differs: " + g.join(" ") + " / " + E[g[2]].join(", "));
  console.log(`${own.size} series against Lahman, ${late.length} games against ESPN`);
  return { sources: ["MLB Stats API", "Lahman SeriesPost to 2021, ESPN scoreboard after"], rows, wins: Object.fromEntries(Object.values(MLB).map((k) => { const g = games.filter((g) => (g[3] === k && g[4] > g[6]) || (g[5] === k && g[6] > g[4])).sort((a, b) => a[2] < b[2] ? -1 : 1).pop(); return [k, g ? [g[2], g[3] === k ? g[5] : g[3], Math.max(g[4], g[6]), Math.min(g[4], g[6]), g[1]] : null]; })) };
}

// a club that moved counts with the city it plays in now; the first Winnipeg Jets went to Arizona, so they stay with the Coyotes (gone)
const NHL = { 1: "NJD", 2: "NYI", 3: "NYR", 4: "PHI", 5: "PIT", 6: "BOS", 7: "BUF", 8: "MTL", 9: "OTT", 10: "TOR", 11: "WPG", 12: "CAR", 13: "FLA", 14: "TBL", 15: "WSH", 16: "CHI", 17: "DET", 18: "NSH", 19: "STL", 20: "CGY", 21: "COL", 22: "EDM", 23: "VAN", 24: "ANA", 25: "DAL", 26: "LAK", 27: "ARI", 28: "SJS", 29: "CBJ", 30: "MIN", 31: "DAL", 32: "COL", 33: "ARI", 34: "CAR", 35: "NJD", 40: "DET", 47: "CGY", 50: "DET", 52: "WPG", 53: "ARI", 54: "VGK", 55: "SEA", 57: "TOR", 58: "TOR", 59: "UTA", 68: "UTA", 36: "", 38: "", 43: "", 44: "", 46: "", 7284: "", 7285: "", 7286: "", 7287: "", 7288: "", 7289: "" };
async function nhl() {
  const rows = []; let none = [];
  await pool(years(1918), 6, async (y) => {
    const d = JSON.parse(await get(`nhl/${y}.json`, `https://api-web.nhle.com/v1/playoff-bracket/${y}`, fresh && y === LAST)); if (!d.series) return none.push(y);
    for (const s of d.series) {
      const a = s.topSeedTeam, b = s.bottomSeedTeam; for (const t of [a, b]) if (NHL[t.id] == null) throw new Error("no club " + t.id + t.name.default);
      if (!s.winningTeamId) { none.push(y + " " + s.seriesAbbrev); continue; } const top = s.winningTeamId === a.id, W = top ? a : b, L = top ? b : a, n = (t) => t.name.default.replace("Montréal", "Montreal").replace(/ \(\d+\)/, "");
      const S = JSON.parse(await get(`nhls/${y - 1}${y}_${s.seriesLetter.toLowerCase()}.json`, `https://api-web.nhle.com/v1/schedule/playoff-series/${y - 1}${y}/${s.seriesLetter.toLowerCase()}`)), played = S.games.filter((g) => g.awayTeam.score != null && g.homeTeam.score != null);
      const last = played.map((g) => new Date(new Date(g.startTimeUTC) - -(parseInt(g.easternUTCOffset, 10) * 36e5)).toISOString().slice(0, 10)).sort().pop(); if (!last) bad.push("no date: " + y + s.seriesLetter);
      rows.push([y, s.seriesAbbrev === "SCF" ? "SCF" : s.seriesTitle, last, NHL[W.id], NHL[L.id], top ? s.topSeedWins : s.bottomSeedWins, top ? s.bottomSeedWins : s.topSeedWins, n(W), n(L)]);
    }
  });
  // against Wikipedia's list: every club's section, each opponent, each year, bold when won
  const w = await get("nhl-series.wiki", "https://en.wikipedia.org/w/index.php?title=List_of_NHL_playoff_series&action=raw", fresh), WK = {}, fold = (n) => WK[n] || n.replace("Montréal", "Montreal");
  Object.assign(WK, { "Phoenix Coyotes": "Arizona Coyotes", "Atlanta Flames": "Calgary Flames", "Hartford Whalers": "Carolina Hurricanes", "Quebec Nordiques": "Colorado Avalanche", "Minnesota North Stars": "Dallas Stars", "Colorado Rockies": "New Jersey Devils", "Atlanta Thrashers": "Winnipeg Jets", "Detroit Cougars": "Detroit Red Wings", "Detroit Falcons": "Detroit Red Wings", "Toronto Arenas": "Toronto Maple Leafs", "Toronto St. Patricks": "Toronto Maple Leafs", "Oakland Seals": "California Golden Seals", "Ottawa Senators (original)": "Ottawa Senators original", "Utah Hockey Club": "Utah Mammoth" });
  const theirs = new Set(), CLUBS = new Set(); let club = "";
  for (const part of w.split(/^(?===)/m)) { const h = part.match(/^==+\s*(.+?)\s*==+/); if (!h || !/wikitable/.test(part) || /^Most /.test(h[1])) continue; club = fold(h[1]); CLUBS.add(club);
    for (const r of part.split(/^\|-/m)) { const c = r.trim().split(/\r?\n\|/), foe = (c[0] || "").match(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/); if (!foe || c.length < 5) continue; const cell = c.find((x) => /Stanley Cup playoffs|Finals?\|/.test(x)) || "", raw = (c[0].match(/\[\[([^\]|]+)/) || [])[1];
      for (const m of cell.matchAll(/('{2,5})?\[\[[^\]|]*\|(\d{4})[^\]]*\]\]/g)) theirs.add([m[2], club, fold(/original/i.test(c[0]) ? "Ottawa Senators (original)" : foe[1].length < 5 ? raw : foe[1]), (m[1] || "").length >= 3 ? "W" : "L"].join("|")); } }
  const ours = new Set(); for (const r of rows) { const nm = (n, y) => fold(n === "Ottawa Senators" && y < 1940 ? "Ottawa Senators (original)" : n); const a = nm(r[7], r[0]), b = nm(r[8], r[0]); if (CLUBS.has(a)) ours.add([r[0], a, b, "W"].join("|")); if (CLUBS.has(b)) ours.add([r[0], b, a, "L"].join("|")); }
  // that list leaves out the Cup series of 1918 to 1926 against clubs of other leagues: those against its list of champions, both clubs in the year's row
  const champ = await get("cup-champions.wiki", "https://en.wikipedia.org/w/index.php?title=List_of_Stanley_Cup_champions&action=raw", fresh), row = {}; let out = 0;
  for (const m of champ.matchAll(/^\|\s*align="center"\s*\|\s*\{\{scfy\|(\d{4})\}\}(.*)$/gm)) if (!row[m[1]]) row[m[1]] = [...m[2].matchAll(/\[\[[^\]|]*(?:season)?(?:\|([^\]]+))?\]\]/g)].map((x) => (x[1] || x[0].slice(2, -2)).replace("Black Hawks", "Blackhawks").replace("Mighty Ducks of Anaheim", "Anaheim Ducks"));
  for (const r of rows.filter((r) => r[0] >= 1927 || r[1] === "SCF")) if (r[1] === "SCF") { const t = row[r[0]]; if (!t) { bad.push("no champions row " + r[0]); continue; } const tail = (n) => ({ "Toronto Arenas": "Toronto Hockey Club" }[n] || n).replace("Vancouver Maroons", "Vancouver Millionaires"), i = t.findIndex((x) => x === tail(r[7])), j = t.findIndex((x) => x === tail(r[8])); if (i < 0 || j < 0 || i > j) bad.push("champions list: " + r.join(" ") + " / " + t.join(", ")); else out++; }
  console.log(out + " finals against the list of champions");
  // the two semi-finals of that time for the Cup: Ottawa over Vancouver in 1923, Montreal over Vancouver in 1924
  const OUT = new Set(["1923|Ottawa Senators original|Vancouver Maroons|W", "1924|Montreal Canadiens|Vancouver Maroons|W"]), foreign = /Seattle Metropolitans|Vancouver M|Edmonton Eskimos|Victoria Cougars|Calgary Tigers/;
  ours.forEach((x) => theirs.has(x) || OUT.has(x) || (foreign.test(x) && +x.slice(0, 4) < 1927 && row[x.slice(0, 4)]) || bad.push("not at Wikipedia: " + x)); theirs.forEach((x) => ours.has(x) || bad.push("only at Wikipedia: " + x));
  console.log(`${ours.size} club lines against ${theirs.size} at Wikipedia; no winner: ${none.join(", ")}`);
  return { sources: ["api-web.nhle.com", "Wikipedia: List of NHL playoff series"], rows };
}
(async () => {
  const { rows, ...D } = await (sport === "mlb" ? mlb() : nhl()), win = {}; new Function("window", fs.readFileSync(path.join(ROOT, `public/js/${sport}-teams.js`), "utf8"))(win); const L = win[sport.toUpperCase()];
  for (const r of rows) for (const [k, n] of [[3, 7], [4, 8]]) if (r[k] && r[n].endsWith(" " + L.name(r[k])) && !/^(Brooklyn|Philadelphia A|Oakland|New York Giants|Milwaukee Braves|Boston Braves|Atlanta T|Phoenix)/.test(r[n])) r[n] = "";
  if (bad.length) { console.log(bad.length + " differ, nothing written\n" + bad.slice(0, 60).join("\n")); process.exitCode = 1; return; }
  rows.sort((a, b) => a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0);
  const head = { ...D, checked: today.slice(0, 10), asOf: rows[rows.length - 1][2] }; fs.writeFileSync(path.join(ROOT, `data/${sport}_titles.json`), JSON.stringify(head, null, 1).slice(0, -2) + ',\n "series": [\n' + rows.map((r) => "  " + JSON.stringify(r)).join(",\n") + "\n ]\n}\n");
  console.log(rows.length + " series, to " + head.asOf);
})();
