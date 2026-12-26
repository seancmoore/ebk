/* Recomputes every answer in public/data/quiz-bank.json and every clue in public/data/mystery.json from the data
 * the site serves. Shares no code with tools/build_quiz_bank.py: it reads the files through the site's own
 * EBKD.inflate and *-teams.js helpers and re-derives values, rankings, fairness rules and levels itself.
 * (Fame tiers are taken from the bank; what a tier may do to a level is checked.)
 *
 *   node tools/verify_quiz_bank.cjs [--bank file] [--mystery file] [--sport nfl]
 * Prints one line per sport and every mismatch; exit code 1 if there is any. One sport is in memory at a time. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const PUB = path.join(__dirname, "..", "public");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
const bank = JSON.parse(fs.readFileSync(arg("bank", path.join(PUB, "data/quiz-bank.json")), "utf8"));
const mys = JSON.parse(fs.readFileSync(arg("mystery", path.join(PUB, "data/mystery.json")), "utf8"));
const only = arg("sport", null);

// the site's own loader and team helpers
const noop = () => {};
const el = { classList: { add: noop }, appendChild: noop, hasAttribute: () => true, style: {} };
const win = { matchMedia: () => ({ matches: false }), addEventListener: noop };
const ctx = vm.createContext({ window: win, location: { search: "", href: "" }, setTimeout: noop, setInterval: noop,
  sessionStorage: { getItem: () => "1", setItem: noop }, localStorage: { getItem: () => null },
  document: { documentElement: el, head: el, body: null, addEventListener: noop, createElement: () => ({ style: {} }) } });
vm.runInContext(fs.readFileSync(path.join(PUB, "js/ebk-loader.js"), "utf8"), ctx);
for (const f of ["teams", "nba-teams", "mlb-teams", "nhl-teams", "cfb-teams", "soccer-teams"])
  vm.runInContext(fs.readFileSync(path.join(PUB, "js", f + ".js"), "utf8"), ctx);
const LEAGUE = { nfl: win.NFL, nba: win.NBA, mlb: win.MLB, nhl: win.NHL, cfb: win.CFB, soccer: win.SOCCER };
const served = (url) => win.EBKD.inflate(JSON.parse(fs.readFileSync(path.join(PUB, url.split("?")[0]), "utf8"))).players;

const RATE = { ppg: 55, rpg: 55, apg: 55, avg: 130 };     // minimum games for a per-game or average stat
const PITCH = ["w", "k", "sv", "era"], KEEPER = { soccer: ["saves", "cs"] };
const SHORT = { mlb: [1994, 1995, 2020], nhl: [1995, 2013, 2020, 2021], nba: [2012, 2020, 2021], cfb: [2020] };
// seasons a franchise played under another name: no team is shown and no team question asked
const OLD_NAME = {
  nfl: (c, y) => /^(WAS|WSH)$/.test(c) && y <= 2021,
  nba: (c, y) => /^(SEA|NOH|NOK)$/.test(c) || (c === "NO" && y <= 2013) || (c === "CHA" && y >= 2005 && y <= 2014),
  mlb: (c, y) => (c === "WSN" && y <= 2004) || (c === "TBD" && y <= 2007) || (c === "CLE" && y <= 2021),
  nhl: (c, y) => /^(WIN|ATL|AFM|HFD|QUE|MNS|CLR|KCS)$/.test(c) || (c === "UTA" && y <= 2025),
};
const label = (sp, y) => /nba|nhl|soccer/.test(sp) ? `${y - 1}-${String(y).slice(2)}` : String(y);
// what each question has to say for its stat: the words a reader takes the claim from
const WORDS = {
  passing_yards: /passing yards|quarterback/, passing_tds: /passing touchdowns/, rushing_yards: /rushing yards|running back/,
  rushing_tds: /rushing touchdowns/, receiving_yards: /receiving yards|receiver|tight end/, receptions: /catches/, receiving_tds: /receiving touchdowns/,
  def_sacks: /sacks/, ppg: /points per game/, rpg: /rebounds per game/, apg: /assists per game/, tpm: /threes/, blk: /blocks/, stl: /steals/,
  reb: /rebounds/, ast: /assists/, hr: /home runs|hitter/, rbi: /RBI|drove in the most runs/, hits: /hits/, runs: /runs scored/, sb: /stolen bases|stole the most bases/,
  avg: /batting average/, k: /strikeouts|pitcher/, sv: /saves/, g: /goals/, a: /assists/, so: /shutouts/, pyd: /passing yards|threw for the most yards|quarterback/,
  ptd: /passing touchdowns|touchdown passes/, ryd: /rushing yards|ran for the most yards|running back/, rtd: /rushing touchdowns|ran for the most touchdowns/,
  recyd: /receiving yards|receiver/, rec: /catches/, rectd: /receiving touchdowns/, goals: /goals|forward|midfielder/, saves: /saves|goalkeeper/, cs: /clean sheets/,
};
const WORDS_SPORT = { nba: { pts: /total points|guard|forward|center/ }, nhl: { pts: /points|forward|defenseman/, w: /goalie/ },
  mlb: { w: /pitching wins/ }, soccer: { pts: /FPL points/ } };
const GROUP = { quarterback: "QB", "running back": "RB", receiver: "WR", "tight end": "TE", guard: "G", center: "C", hitter: "H", pitcher: "P",
  defenseman: "D", goalie: "G", midfielder: "MID", goalkeeper: "GK" };

let bad = 0, checks = 0;
const fail = (id, msg) => { bad++; console.log(`  MISMATCH ${id}: ${msg}`); };
const ok = (cond, id, msg) => { checks++; if (!cond) fail(id, msg); };

function questions(sp, rows, qs) {
  const L = LEAGUE[sp], at = new Map(), seasons = new Map(), sameName = new Map();
  let last = 0;
  for (const r of rows) {
    at.set(r.id + "@" + r.season, r);
    if (!seasons.has(r.season)) seasons.set(r.season, []);
    seasons.get(r.season).push(r);
    const k = r.season + r.name; sameName.set(k, (sameName.get(k) || 0) + 1);
    if (r.season > last) last = r.season;
  }
  ok(bank.last[sp] === last, sp, "latest season");
  const people = bank.people[sp], ids = new Map();
  for (const r of rows) if (people[r.id]) { if (!ids.has(r.id)) ids.set(r.id, []); ids.get(r.id).push(r); }
  for (const id in people) names(sp, "person " + id, people[id][0], ids.get(id) || []);
  const teamOf = (r) => r.teams || (OLD_NAME[sp] && OLD_NAME[sp](r.team, r.season)) ? 0 : L.keyOf(r.team);
  const better = (r, stat, pool) => pool.filter((x) => (x.stats[stat] || 0) > r.stats[stat]).length;

  for (const q of qs) {
    const id = q.id, text = q.prompt;
    ok(!/all.?time|history|\bever\b|record|career/i.test(text), id, "claims more than the data: " + text);
    ok(!(sp === "soccer" && (/assist/i.test(text) || q.stat === "assists")), id, "soccer assists");
    ok(!(sp === "cfb" && /games/i.test(text)), id, "college games count");
    ok(q.ans >= 0 && q.ans < q.opts.length && q.opts.length === (q.type === "hl" ? 2 : 4), id, "options");
    let shown, old, extra = 0;

    if (q.type === "team") {
      const [pid, y] = q.player, r = at.get(pid + "@" + y);
      if (!r) { fail(id, "no such row"); continue; }
      shown = [pid]; old = y;
      ok(q.src === pid + "@" + y, id, "src");
      ok(text.includes(people[pid][0]) && text.includes(" " + label(sp, y) + "?"), id, "prompt names the player and season");
      ok(teamOf(r) && q.opts[q.ans] === teamOf(r), id, `answer ${q.opts[q.ans]}, data says ${r.teams || r.team}`);
      ok(new Set(q.opts).size === 4 && q.opts.every((k) => bank.teams[sp][k] === L.name(k)), id, "team names");
      ok(sameName.get(y + r.name) === 1, id, "two players of that name that season");
      const mine = ids.get(pid);
      if (sp === "soccer") {
        const near = mine.filter((x) => Math.abs(x.season - y) === 1);
        ok(near.length && near.every((x) => x.team === r.team), id, "possible mid-season transfer");
      }
      const been = new Set(mine.flatMap((x) => x.teams || [x.team]).map((c) => L.keyOf(c)));
      extra = q.opts.some((k, i) => i !== q.ans && been.has(k)) ? 1 : 0;
      const there = new Set(seasons.get(y).filter(teamOf).map(teamOf));
      ok(q.opts.every((k) => there.has(k)), id, "a wrong option did not play that season under that name");
    } else {
      const rs = q.opts.map((o) => at.get(o[0] + "@" + o[1]));
      if (rs.some((r) => !r)) { fail(id, "no such row"); continue; }
      shown = q.opts.map((o) => o[0]); old = Math.min(...q.opts.map((o) => o[1]));
      const stat = q.stat, v = rs.map((r) => r.stats[stat]), a = q.ans, w = v[a];
      ok(((WORDS_SPORT[sp] || {})[stat] || WORDS[stat] || /^$/).test(text), id, `prompt does not name ${stat}: ${text}`);
      ok(new Set(shown).size === shown.length, id, "one player twice");
      ok(q.src === shown[a] + "@" + q.opts[a][1], id, "src");
      q.opts.forEach((o, i) => {
        ok(o[3] === v[i], id, `value ${o[3]}, data says ${v[i]}`);
        ok(o[2] === teamOf(rs[i]), id, `team ${o[2]}, data says ${rs[i].teams || rs[i].team}`);
        ok(!o[2] || bank.teams[sp][o[2]] === L.name(o[2]), id, "team name");
      });
      const pool = (r, stat) => seasons.get(r.season).filter((x) =>
        (sp !== "mlb" || (x.grp === "P") === (r.grp === "P")) && (x.games || 0) >= (q.type === "hl" ? RATE[stat] || 0 : 0) &&
        (!(KEEPER[sp] || []).includes(stat) || x.grp === "GK") && (q.type !== "line" || x.grp === r.grp));
      rs.forEach((r) => ok(better(r, stat, pool(r, stat)) < 25, id, `${r.name} ${r.season} is outside the top 25`));
      if (sp === "mlb") rs.forEach((r) => ok(q.type === "line" || r.grp === "P" === PITCH.includes(stat) || (q.type === "leader"), id, "hitter/pitcher stat"));

      if (q.type === "hl") {
        const gap = Math.abs(v[0] - v[1]), rel = gap / Math.max(...v);
        ok(w === Math.max(...v) && v[0] !== v[1], id, `answer is not the higher one: ${v}`);
        ok(stat === "avg" ? gap >= .012 : rel >= .08 && gap >= (/sacks|ppg|rpg|apg/.test(stat) ? 1 : 2), id, `too close: ${v}`);
        ok(!q.opts.some((o) => (SHORT[sp] || []).includes(o[1])), id, "shortened season");
        if (RATE[stat]) ok(rs.every((r) => r.games >= RATE[stat]), id, "too few games");
        extra = stat === "avg" ? (gap >= .04 ? 0 : gap >= .02 ? 1 : 2) : rel >= .35 ? 0 : rel >= .2 ? 1 : 2;
      } else {
        const y = q.opts[a][1];
        ok(q.opts.every((o) => o[1] === y) && text.includes(label(sp, y)), id, "all options and the prompt share one season");
        if (q.type === "leader") {
          const rest = v.filter((_, i) => i !== a), top = Math.max(...rest);
          ok(w > top, id, `answer ${w} does not lead ${rest}`);
          let next = top;
          if (!/^Of these four/.test(text)) {         // a claim about the whole league: check the whole league
            const all = seasons.get(y).filter((x) => x.id !== shown[a] && (x.stats[stat] || 0) > 0 && (sp !== "mlb" || PITCH.includes(stat) || x.grp === "H"));
            next = Math.max(...all.map((x) => x.stats[stat]));
            ok(w > next, id, `${rs[a].name} ${w} did not lead: ${next}`);
          } else ok(sp === "cfb" || sp === "soccer", id, "of these four");
          ok(!(sp === "cfb" && !/^Of these four/.test(text)), id, "college claims a national leader");
          ok(w - next >= Math.max(.03 * w, stat === "def_sacks" ? 1 : 2), id, `lead too small: ${w} v ${next}`);
          extra = 1 + ((w - top) / w < .15 ? 1 : 0);
        } else {
          const word = /^Which (.+?) had this/.exec(text)[1];
          const grp = sp === "nfl" || sp === "cfb" || word !== "forward" ? GROUP[word] : null;
          const want = sp === "soccer" && word === "forward" ? "FWD" : word === "forward" ? "F" : grp;
          ok(rs.every((r) => r.grp === want), id, "position in the prompt");
          const fits = rs.map((r) => q.line.every(([k, x]) => r.stats[k] === x));
          ok(fits[a] && fits.filter(Boolean).length === 1, id, `the line fits options ${fits}`);
          ok(v.every((x, i) => i === a || Math.abs(x - w) >= Math.max(.05 * w, 1)), id, "an option is too close to the line");
          extra = 1;
        }
      }
    }
    const tiers = shown.map((p) => people[p][1]);
    ok(tiers.every((t) => t >= 0 && t <= 3), id, "fame tier");
    const d = Math.min(5, 1 + Math.max(...tiers) + (old < last - 12 ? 1 : 0) + extra);
    ok(q.d === d, id, `level ${q.d}, rule says ${d}`);
    ok(q.d > 2 || Math.max(...tiers) <= 1, id, "little-known name in an easy level");
  }
}

// a display name may only use words from the names the site serves for that player
function names(sp, id, shown, rows) {
  const words = new Set(rows.flatMap((r) => [r.name, r.aka || ""]).join(" ").split(/\s+/));
  ok(rows.length && shown.split(" ").every((w) => words.has(w)) && (sp === "soccer" || rows.some((r) => r.name === shown)), id, "name " + shown);
}

const PEAK = { nfl: { QB: "passing_yards", RB: "rushing_yards", WR: "receiving_yards", TE: "receiving_yards", DL: "def_sacks", LB: "def_sacks", DB: "def_interceptions" },
  nba: { G: "pts", F: "pts", C: "pts" }, nhl: { C: "pts", L: "pts", R: "pts", D: "pts", G: "w" },
  cfb: { QB: "pyd", RB: "ryd", WR: "recyd", TE: "recyd", DL: "sk", LB: "sk", DB: "sk", ATH: "ryd" }, soccer: { FWD: "goals", MID: "goals", DEF: "goals", GK: "cs" } };
function mystery(sp, rows, bio) {
  const L = LEAGUE[sp], cols = mys.cols[sp], list = mys.players[sp].map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
  const by = new Map(list.map((p) => [p.id, []]));
  for (const r of rows) if (by.has(r.id)) by.get(r.id).push(r);
  const main = new Map([...by].map(([k, v]) => [k, v.slice()]));
  for (const r of served(mys.sources[sp][1])) if (by.has(r.id)) by.get(r.id).push(r);
  ok(new Set(list.map((p) => p.n)).size === list.length, sp + " mystery", "two players share a name");
  for (const p of list) {
    const id = `mystery ${sp} ${p.n}`, rs = by.get(p.id), ys = rs.map((r) => r.season);
    names(sp, id, p.n, main.get(p.id));
    const first = Math.min(...ys), last = Math.max(...ys), end = rs.find((r) => r.season === last);
    ok(p.first === first && p.last === last, id, `seasons ${p.first}-${p.last}, data says ${first}-${last}`);
    const stat = sp === "mlb" ? (p.pos === "P" ? "k" : "hr") : PEAK[sp][p.pos];
    ok(p.stat === stat, id, "stat " + p.stat);
    const best = Math.max(...rs.map((r) => r.stats[stat] || 0));
    ok(p.val === best, id, `best ${p.val}, data says ${best}`);
    ok(best ? p.peak === Math.min(...rs.filter((r) => r.stats[stat] === best).map((r) => r.season)) : p.peak === 0, id, "best season " + p.peak);
    const split = end.teams || (OLD_NAME[sp] && OLD_NAME[sp](end.team, last));
    ok(p.team === (split ? 0 : L.keyOf(end.team)), id, `team ${p.team}, data says ${end.teams || end.team}`);
    const clubs = [...new Set(rs.flatMap((r) => r.teams || [r.team]).map((c) => L.keyOf(c)))].filter((k) => L.franchises.some((f) => f.key === k)).sort();
    ok(JSON.stringify([...p.clubs].sort()) === JSON.stringify(clubs), id, `clubs ${p.clubs}, data says ${clubs}`);
    ok(p.clubs.every((k) => mys.teams[sp][k] === L.name(k)), id, "club name");
    const share = rs.filter((r) => (sp === "mlb" ? r.pos : sp === "nhl" ? r.pos : r.grp) === p.pos).length;
    ok(share > 0 && rs.every((r) => { const k = sp === "mlb" || sp === "nhl" ? "pos" : "grp"; return r[k] === p.pos || (sp === "mlb" && (r.grp === "P") !== (p.pos === "P")) || rs.filter((x) => x[k] === r[k]).length <= share; }), id, "position " + p.pos);
    if (sp === "nfl") {
      const b = bio[p.id] || {};
      ok(p.draft === (b.draftYear || 0), id, "draft year");
      ok(p.college === (b.college || "").split(/\s*;\s*/).filter(Boolean).join("; "), id, "college");
    }
    if (sp === "cfb") ok(p.conf === end.conf, id, "conference");
    if (p.ok) ok(p.team && p.val > 0 && p.tier <= 1 && rs.length > 1, id, "an answer without every clue");
  }
  return list.length;
}

const t0 = Date.now();
for (const sp of ["nfl", "nba", "mlb", "nhl", "cfb", "soccer"]) {
  if (only && only !== sp) continue;
  const qs = bank.questions.filter((q) => q.sport === sp), b0 = bad, c0 = checks;
  if (win.EBKD.dataUrl(sp).split("?")[0] !== bank.sources[sp]) fail(sp, "source file is not the one the site loads");
  let rows = served(bank.sources[sp]);
  const bio = sp === "nfl" ? JSON.parse(fs.readFileSync(path.join(PUB, "data/players.json"), "utf8")).people : null;
  questions(sp, rows, qs);
  const n = mystery(sp, rows, bio);
  rows = null;
  console.log(`${sp.padEnd(6)} ${qs.length} questions, ${n} mystery players, ${checks - c0} checks, ${bad - b0} mismatches`);
}
if (new Set(bank.questions.map((q) => q.id)).size !== bank.questions.length) fail("bank", "duplicate ids");
console.log(`${bank.questions.length} questions in the bank, ${checks} checks, ${bad} mismatches, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = bad ? 1 : 0;
