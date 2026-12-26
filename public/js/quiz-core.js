/* EBK · quiz core: the logic behind Ball Knowledge Rating, the Daily Slate and Mystery Player.
 *
 * No DOM and no page imports: works in the browser (window.EBKQuiz) and in node (require). Data comes from
 * /data/quiz-bank.json and /data/mystery.json (tools/build_quiz_bank.py); hand them over once with
 * EBKQuiz.useBank(json) and EBKQuiz.useMystery(json), then every call below is synchronous.
 * The same seed or date always gives the same questions while the data files stay the same.
 *
 * localStorage: only ebk_rate, ebk_slate_<date> and ebk_mystery_<date>. (ebk_daily_* belongs to the grids and
 * is pruned by ebk-daily.js.) Tests: node tools/quiz-core.test.cjs, node tools/verify_quiz_bank.cjs.
 */
(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory(typeof globalThis !== "undefined" ? globalThis : root);
  else root.EBKQuiz = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SPORTS = ["nfl", "nba", "mlb", "nhl", "cfb", "soccer"];
  var SPORT_NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Premier League" };
  var LABELED = { nba: 1, nhl: 1, soccer: 1 };            // seasons written 2018-19, stored as the end year
  var SECONDS = 12;
  var bank = null, mystery = null;

  /* ---- seeded random -------------------------------------------------- */

  // xmur3 hash into mulberry32: small, fast, the same in every browser
  function rng(seed) {
    var s = String(seed), h = 1779033703 ^ s.length;
    for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h = (h ^ (h >>> 16)) >>> 0;
    return function () {
      h = (h + 0x6d2b79f5) | 0;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, rnd) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  // a short seed for a fresh rating run; put it in a link to let a friend play the same ten
  function newSeed() { return Math.floor(Math.random() * 2176782336).toString(36); }

  /* ---- Eastern time ---------------------------------------------------- */

  // Same rule as EBKDaily.etDate: the New York calendar date, shifted on the calendar, so it never drifts at DST.
  var FD = null, FT = null;
  function etDate(offsetDays, now) {
    FD = FD || new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
    return addDays(FD.format(now == null ? new Date() : new Date(now)), offsetDays || 0);
  }
  function utc(date) { var p = date.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function addDays(date, n) { return n ? new Date(utc(date) + n * 864e5).toISOString().slice(0, 10) : date; }
  function dayNumber(date) { return Math.round((utc(date) - Date.UTC(2026, 0, 1)) / 864e5); }
  // the instant an ET date begins: 05:00 UTC in winter, 04:00 UTC in summer
  function etMidnight(date) {
    FT = FT || new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", hour: "2-digit" });
    var winter = utc(date) + 5 * 36e5;
    return winter - (parseInt(FT.format(new Date(winter)), 10) % 24) * 36e5;
  }
  function msToReset(now) { var n = now == null ? Date.now() : +new Date(now); return etMidnight(etDate(1, n)) - n; }
  function resetText(now) { var m = Math.ceil(msToReset(now) / 6e4); return Math.floor(m / 60) + "h " + (m % 60) + "m"; }
  function mod(a, n) { return ((a % n) + n) % n; }

  /* ---- reading the bank ------------------------------------------------ */

  function useBank(json) {
    bank = { raw: json, byId: {}, decks: {} };
    json.questions.forEach(function (q) {
      bank.byId[q.id] = q;
      var k = q.sport + "|" + q.d;
      (bank.decks[k] = bank.decks[k] || []).push(q);
    });
    return api;
  }
  function needBank() { if (!bank) throw new Error("EBKQuiz: call useBank(json) first"); return bank; }
  function question(id) { return needBank().byId[id] || null; }
  function seasonLabel(sport, y) { return LABELED[sport] ? (y - 1) + "-" + ("0" + (y % 100)).slice(-2) : String(y); }
  function fmt(stat, v, decimals) {
    var d = (decimals || {})[stat] || 0, s = Number(v).toFixed(d);
    if (stat === "avg") return s.replace(/^0/, "");
    if (d) return s;
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function headshot(list, code) {
    if (!code) return null;
    var i = code.indexOf("|");
    return list[+code.slice(0, i)].replace("*", code.slice(i + 1));
  }

  /* Everything a page needs to draw one question, already as words. `value` is the number to keep hidden until
     the answer is in. `counts` says what a college total counts (the other sports' totals are regular season). `team` is null when he was traded that year or the team had another name then. */
  function view(q) {
    var raw = needBank().raw, sp = q.sport, people = raw.people[sp], labels = raw.labels[sp], names = raw.teams[sp];
    var who = function (id) { var p = people[id]; return { id: id, name: p[0], pos: p[2], headshot: headshot(raw.hs[sp], p[3]) }; };
    var out = {
      id: q.id, sport: sp, sportName: SPORT_NAME[sp], type: q.type, difficulty: q.d, prompt: q.prompt, answer: q.ans,
      stat: q.stat ? { key: q.stat, label: labels[q.stat] } : null, line: null, player: null, counts: sp === "cfb" && q.type !== "team" ? "bowl games included" : null,
      source: { file: raw.sources[sp], id: q.src.slice(0, q.src.lastIndexOf("@")), season: +q.src.slice(q.src.lastIndexOf("@") + 1) },
    };
    if (q.type === "team") {
      out.player = who(q.player[0]);
      out.player.season = seasonLabel(sp, q.player[1]);
      out.options = q.opts.map(function (k) { return { label: names[k], teamKey: k }; });
    } else {
      out.options = q.opts.map(function (o) {
        var p = who(o[0]);
        p.label = p.name; p.season = seasonLabel(sp, o[1]); p.teamKey = o[2] || null; p.team = o[2] ? names[o[2]] : null;
        p.value = fmt(q.stat, o[3], raw.decimals); p.raw = o[3];
        return p;
      });
    }
    if (q.line) out.line = q.line.map(function (x) { return { key: x[0], label: labels[x[0]], value: fmt(x[0], x[1], raw.decimals) }; });
    return out;
  }
  // a two-option question as Higher/Lower: the first season's number is shown, is the second one higher?
  function asHigherLower(q) {
    var v = view(q);
    return { id: q.id, sport: q.sport, stat: v.stat, anchor: v.options[0], challenger: v.options[1], answer: q.ans === 1 ? "higher" : "lower" };
  }
  // pick = option index, or null when the clock ran out
  function grade(q, pick, ms) {
    var late = pick == null || pick < 0 || (ms != null && ms > SECONDS * 1000);
    return { id: q.id, sport: q.sport, d: q.d, n: q.opts.length, ok: !late && pick === q.ans, late: late };
  }

  /* ---- Ball Knowledge Rating ------------------------------------------- */

  var LADDER = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  var TIERS = [{ name: "Rookie", min: 0 }, { name: "Starter", min: 40 }, { name: "All-Star", min: 60 },
               { name: "Elite", min: 80 }, { name: "Ball Knower", min: 95 }];

  function playersOf(q) { return q.type === "team" ? [q.sport + q.player[0]] : q.opts.map(function (o) { return q.sport + o[0]; }); }

  /* Ten questions, two at each level from easy to hard, every sport at least once and at most twice, four
     higher/lower and two of each other type, nobody appearing twice. */
  function buildRating(seed) {
    var b = needBank(), rnd = rng("rate|" + b.raw.v + "|" + seed);
    var sports = shuffle(SPORTS, rnd);
    sports = shuffle(sports.concat(shuffle(SPORTS, rnd).slice(0, 4)), rnd);
    // level 1 only has higher/lower and team questions, so those two open the test
    var types = shuffle(["hl", "team"], rnd).concat(shuffle(["hl", "hl", "hl", "leader", "leader", "line", "line", "team"], rnd));
    var seen = {};
    var fresh = function (q) { return playersOf(q).every(function (p) { return !seen[p]; }); };
    var qs = LADDER.map(function (d, i) {
      var deck = b.decks[sports[i] + "|" + d].filter(fresh);
      var typed = deck.filter(function (q) { return q.type === types[i]; });
      var from = typed.length ? typed : deck;
      var q = from[Math.floor(rnd() * from.length)];
      playersOf(q).forEach(function (p) { seen[p] = 1; });
      return q;
    });
    return { seed: String(seed), seconds: SECONDS, questions: qs };
  }

  function tierOf(rating) {
    var i = 0;
    TIERS.forEach(function (t, k) { if (rating >= t.min) i = k; });
    var next = TIERS[i + 1] || null;
    return { name: TIERS[i].name, index: i, min: TIERS[i].min, next: next ? next.name : null, toNext: next ? next.min - rating : 0 };
  }

  /* answers = grade() results. A right answer is worth its level (1 to 5), so the ten are worth 30. What pure
     guessing would win on average (level / number of options, summed) counts as 25; below it the rating runs
     0 to 25, above it 25 to 100. So every right answer lifts the rating, only ten misses make 0, a perfect run is
     100. Speed is not scored: same answers, same rating. */
  var GUESS_MARK = 25;
  function scoreRating(answers) {
    var won = 0, asked = 0, guess = 0, right = 0, by = {};
    answers.forEach(function (a) {
      var s = by[a.sport] = by[a.sport] || { sport: a.sport, name: SPORT_NAME[a.sport], won: 0, asked: 0, right: 0, of: 0 };
      asked += a.d; guess += a.d / (a.n || 2); s.asked += a.d; s.of++;
      if (a.ok) { won += a.d; s.won += a.d; right++; s.right++; }
    });
    var rating = !asked ? 0 : Math.round(won < guess ? GUESS_MARK * won / guess
      : GUESS_MARK + (100 - GUESS_MARK) * (won - guess) / (asked - guess));
    // weakest: lowest share won, then most points dropped, then the fixed sport order; null after a perfect run
    var weak = null;
    var sports = SPORTS.filter(function (k) { return by[k]; }).map(function (k) { return by[k]; });
    sports.forEach(function (s) {
      if (s.won === s.asked) return;
      var c = weak ? s.won * weak.asked - weak.won * s.asked : -1;
      if (c < 0 || (c === 0 && s.asked - s.won > weak.asked - weak.won)) weak = s;
    });
    return { rating: rating, tier: tierOf(rating), right: right, of: answers.length, won: won, asked: asked,
             weakest: weak ? { sport: weak.sport, name: weak.name, right: weak.right, of: weak.of } : null, bySport: sports };
  }

  /* A finished test as a short code for a link: the seed, which of the ten were right, and a print of the
     questions, so a link made before the bank changed is caught ("stale") instead of comparing two different tests.
     The rating is worked out again from the marks; nothing in the link is taken at its word or shown as text. */
  function printOf(test) { return Math.floor(rng(test.questions.map(function (q) { return q.id + q.ans; }).join())() * 1679616).toString(36); }
  function challengeCode(seed, list, clock) {
    var bits = list.reduce(function (n, ok, i) { return n + (ok ? 1 << i : 0); }, 0);
    return [seed, bits.toString(36), printOf(buildRating(seed))].join("-") + (clock === false ? "-s" : "");
  }
  function readChallenge(code) {
    var m = /^([0-9a-z]{1,10})-([0-9a-z]{1,2})-([0-9a-z]{1,4})(-s)?$/.exec(code || ""), bits = m ? parseInt(m[2], 36) : 1024;
    if (bits > 1023) return null;
    var test = buildRating(m[1]);
    if (printOf(test) !== m[3]) return { stale: true };
    var list = test.questions.map(function (q, i) { return !!(bits >> i & 1); });
    return { seed: m[1], list: list, clock: !m[4], result: scoreRating(test.questions.map(function (q, i) { return grade(q, list[i] ? q.ans : null); })) };
  }

  /* Higher or Lower as a run two people can share: the seed deals the player-seasons, always the same ones in the
     same order from the same pool, never two level numbers in a row. next() gives the first player, then each caller.
     It starts with names people know, in seasons that were normal for them, and numbers far apart; then the names get
     rarer and the numbers closer. A step = [up to this call, best known names (0 = all), smallest and largest gap,
     how far a season may be from that player's average (0 = any season)].
     Known = the most of this stat over the seasons in the pool, older seasons counting less. A gap is the distance in
     rank among the seasons of that step, 0 to 1, so it means the same for yards and for batting average. */
  var HL_STEPS = [[1, 100, .5, 1, .3], [3, 120, .3, 1, .35], [6, 180, .2, .9, .5], [10, 320, .1, .8, 0], [15, 640, .05, .55, 0], [Infinity, 0, .02, .4, 0]];
  var hlDecks = typeof WeakMap === "function" ? new WeakMap() : null;
  function hlDeck(pool, key) {
    var kept = hlDecks && hlDecks.get(pool);
    if (kept && kept.key === key) return kept;
    var last = pool.reduce(function (y, p) { return Math.max(y, p.season); }, 0), fame = new Map(), sum = new Map(), who = function (p) { return p.id == null ? p.name : p.id; };
    pool.forEach(function (p) {
      var w = who(p), v = p.stats[key], old = last - p.season, t = sum.get(w) || [0, 0];
      fame.set(w, (fame.get(w) || 0) + v * (old < 12 ? 1 : old < 24 ? .5 : .25)); sum.set(w, [t[0] + v, t[1] + 1]);
    });
    var place = new Map();
    Array.from(fame.keys()).map(function (w, i) { return [w, i]; }).sort(function (a, b) { return fame.get(b[0]) - fame.get(a[0]) || a[1] - b[1]; })
      .forEach(function (x, i) { place.set(x[0], i); });
    var up = pool.map(function (p) { return p.stats[key]; }).sort(function (a, b) { return a - b; }), low = up[Math.floor(up.length * .4)];
    var usual = function (p, d) { var t = sum.get(who(p)), avg = t[0] / t[1]; return !d || Math.abs(p.stats[key] - avg) <= avg * d; };
    var steps = HL_STEPS.map(function (s) {
      var rows = pool.filter(function (p) { return !s[1] || (place.get(who(p)) < s[1] && p.stats[key] >= low && usual(p, s[4])); });
      return { till: s[0], min: s[2], max: s[3], rows: rows, vals: rows.map(function (p) { return p.stats[key]; }).sort(function (a, b) { return a - b; }) };
    });
    kept = { key: key, who: who, steps: steps };
    if (hlDecks) hlDecks.set(pool, kept);
    return kept;
  }
  // the share of a sorted list that lies below v, level ones counting half
  function hlRank(vals, v) {
    var cut = function (over) { var a = 0, b = vals.length; while (a < b) { var m = (a + b) >> 1; if (over ? vals[m] <= v : vals[m] < v) a = m + 1; else b = m; } return a; };
    return (cut(false) + cut(true)) / 2 / (vals.length || 1);
  }
  function hlRun(pool, key, seed) {
    var rnd = rng("hl|" + key + "|" + seed), deck = hlDeck(pool, key), at = null, call = 0, met = new Set();
    return { next: function () {
      var step = deck.steps.filter(function (s) { return call <= s.till; })[0], from = step.rows;
      if (at) {
        var v = at.stats[key], r = hlRank(step.vals, v), other = function (p) { return p !== at && p.stats[key] !== v; };
        var fresh = function (p) { return other(p) && !met.has(deck.who(p)); };
        from = step.rows.filter(function (p) { if (!fresh(p)) return false; var g = Math.abs(hlRank(step.vals, p.stats[key]) - r); return g >= step.min && g <= step.max; });
        // a thin pool: first the gap goes, then the known names, then the rule that nobody comes twice
        if (!from.length) from = step.rows.filter(fresh);
        if (!from.length) from = pool.filter(fresh);
        if (!from.length) from = pool.filter(other);
      }
      if (!from.length) from = pool;
      call++; at = from[Math.floor(rnd() * from.length)] || at; if (at) met.add(deck.who(at));
      return at;
    } };
  }
  function hlFirst(pool, key, seed, n) { var run = hlRun(pool, key, seed), out = []; while (out.length < n) out.push(run.next()); return out; }
  // the print covers the players the friend met, so changed data is caught and not played as if it were the same run
  function hlPrint(list, key) { return Math.floor(rng(list.map(function (p) { return p.name + p.season + p.stats[key]; }).join())() * 1679616).toString(36); }
  function hlCode(pool, key, seed, streak) { return [seed, key, streak.toString(36), hlPrint(hlFirst(pool, key, seed, streak + 2), key)].join("-"); }
  // poolOf(key) = the players of that stat, or null when there is no such stat. fell = the two they went out on.
  function readHl(code, poolOf) {
    var m = /^([0-9a-z]{1,10})-([a-z_]{1,30})-([0-9a-z]{1,2})-([0-9a-z]{1,4})$/.exec(code || ""), pool = m && poolOf(m[2]);
    if (!pool || !pool.length) return null;
    var n = parseInt(m[3], 36), list = hlFirst(pool, m[2], m[1], n + 2);
    if (hlPrint(list, m[2]) !== m[4]) return { stale: true };
    return { seed: m[1], key: m[2], streak: n, fell: list.slice(-2) };
  }

  /* Career Path and Guess the Stat Line as a run two people can share: the seed deals the players, known ones first.
     Known = the good seasons of a player added up, each worth how many times over it clears the game's own bar
     (bars = [[stat, bar]]), older seasons counting less as above. A step = [up to this round, best known names, 0 = all]. */
  var CLIMB = [[2, 50], [5, 120], [9, 260], [14, 560], [Infinity, 0]];
  function fameOf(rows, bars) {
    var last = rows.reduce(function (y, p) { return Math.max(y, p.season); }, 0), fame = new Map(), place = new Map();
    rows.forEach(function (p) {
      var top = bars.reduce(function (t, b) { return Math.max(t, (p.stats[b[0]] || 0) / b[1]); }, 0), hits = top >= 1, old = last - p.season;
      if (p.conf && !/^(SEC|ACC|Big Ten|Big 12|Pac-1[02]|FBS Independents)$/.test(p.conf)) top *= .5;      // college: fewer people saw the smaller leagues
      if (p.id && hits) fame.set(p.id, (fame.get(p.id) || 0) + top * (old < 12 ? 1 : old < 24 ? .5 : .25));
    });
    Array.from(fame.keys()).map(function (w, i) { return [w, i]; }).sort(function (a, b) { return fame.get(b[0]) - fame.get(a[0]) || a[1] - b[1]; })
      .forEach(function (x, i) { place.set(x[0], i); });
    return place;
  }
  // next() = { at: who it is, rnd: the round's own dice, near(id): known well enough to stand beside them as a wrong answer }
  function climb(pool, place, seed, kind, good) {
    var met = new Set(), n = 0;
    return { next: function () {
      var top = CLIMB.filter(function (s) { return n < s[0]; })[0][1], rnd = rng(kind + "|" + seed + "|" + n);
      var fresh = pool.filter(function (p) { return !met.has(p.id); }); if (!fresh.length) fresh = pool;
      var from = top ? fresh.filter(function (p) { return place.get(p.id) < top && (!good || good(p)); }) : fresh; if (!from.length) from = fresh;
      var at = from[Math.floor(rnd() * from.length)]; met.add(at.id); n++;
      return { at: at, rnd: rnd, near: function (id) { return top ? place.get(id) < top * 3 : place.has(id); } };
    } };
  }
  // signs = one string per round dealt, up to and with the one they went out on: a link whose players changed since is caught
  function runPrint(signs) { return Math.floor(rng(signs.join())() * 1679616).toString(36); }
  function runCode(seed, streak, signs) { return [seed, streak.toString(36), runPrint(signs)].join("-"); }
  function readRun(code, signsOf) {
    var m = /^([0-9a-z]{1,10})-([0-9a-z]{1,2})-([0-9a-z]{1,4})$/.exec(code || ""); if (!m) return null;
    var n = parseInt(m[2], 36);
    return runPrint(signsOf(m[1], n + 1)) === m[3] ? { seed: m[1], streak: n } : { stale: true };
  }

  /* A finished daily grid for a link: the day and which squares were filled. No names, so no spoiler. The rarity
     score stays out: it depends on how many people had played by then, so it cannot settle anything between two. */
  function gridCode(date, cells) {
    var bits = cells.reduce(function (n, ok, i) { return n + (ok ? 1 << i : 0); }, 0);
    return date.replace(/-/g, "") + "-" + bits.toString(36);
  }
  // the same for a board that belongs to no day: the squares and a print of what the board asked, so a roster that has
  // changed since cannot set two different boards against each other
  function freeCode(cells, keys) { return gridCode("", cells).slice(1) + "-" + runPrint(keys); }
  function readFree(code, keys) { var m = /^([0-9a-z]{1,2})-([0-9a-z]{1,4})$/.exec(code || ""), g = m && readGrid("20000101-" + m[1]); return !g ? null : runPrint(keys) === m[2] ? { cells: g.cells, score: g.score } : { stale: true }; }
  function readGrid(code) {
    var m = /^(\d{4})(\d\d)(\d\d)-([0-9a-z]{1,2})$/.exec(code || ""), bits = m ? parseInt(m[4], 36) : 512, cells = [];
    if (bits > 511) return null;
    for (var i = 0; i < 9; i++) cells.push(!!(bits >> i & 1));
    return { date: m[1] + "-" + m[2] + "-" + m[3], cells: cells, score: cells.filter(Boolean).length };
  }

  /* ---- Daily Slate ------------------------------------------------------ */

  var SLATE = { hlEach: 8, hl: 40, deepCut: 30, grid: 30, deepCutBy: [30, 20, 10], total: 100 };
  var FALLBACK_ROTATION = ["nfl", "nba", "nhl", "mlb", "nfl", "soccer", "soccer"];       // same as ebk-daily.js

  function rotationSport(date, daily) {
    var d = daily || root.EBKDaily;
    return d && d.sportOn ? d.sportOn(date) : FALLBACK_ROTATION[new Date(utc(date)).getUTCDay()];
  }

  /* Five higher/lower questions, one at each level, five different sports. Every six days each sport visits each
     level once, and each deck is dealt in full before it starts again, so a question rests for 55 days or more. */
  function buildSlate(date, daily) {
    var b = needBank(), n = dayNumber(date), block = Math.floor(n / 6), r = mod(n, 6);
    var order = shuffle(SPORTS, rng("slate-order|" + block));
    var qs = [1, 2, 3, 4, 5].map(function (level, k) {
      var sp = order[(r + k) % 6];
      var deck = b.decks[sp + "|" + level].filter(function (q) { return q.type === "hl"; });
      return shuffle(deck, rng("slate-deck|" + sp + "|" + level))[mod(block, deck.length)];
    });
    var g = rotationSport(date, daily);
    return { date: date, questions: qs, points: SLATE,
             deepCut: { href: "/deep-cut" }, grid: { sport: g, sportName: SPORT_NAME[g], href: "/" + g + "/player-grid" } };
  }

  function deepCutPoints(win, guesses) { return win ? SLATE.deepCutBy[guesses - 1] || 0 : 0; }
  function gridPoints(squares) { return Math.round(SLATE.grid * Math.max(0, Math.min(9, squares || 0)) / 9); }

  /* Today's Deep Cut and rotation grid as EBKDaily sees them. EBKDaily only knows today, so for any other date
     both legs come back null and slateScore falls back to what was saved that day. */
  function readLegs(date, daily) {
    var d = daily || root.EBKDaily;
    if (!d || d.etDate() !== date) return null;
    var t = d.today(), dc = t["deep-cut"] || { state: "none" }, sp = rotationSport(date, d), g = t[sp] || { state: "none" };
    return {
      deepCut: { state: dc.state, win: !!dc.win, guesses: dc.n || 0, points: dc.state === "done" ? deepCutPoints(dc.win, dc.n) : 0 },
      grid: { sport: sp, state: g.state, squares: g.score || 0, points: gridPoints(g.score) },
    };
  }
  function readStreak(daily) { var d = daily || root.EBKDaily; return d ? d.streak() : null; }

  // picks = one option index (or null) per higher/lower question answered so far; legs = readLegs() or a saved copy
  function slateScore(slate, picks, legs) {
    var right = 0;
    slate.questions.forEach(function (q, i) { if (picks && picks[i] != null && picks[i] === q.ans) right++; });
    var hlDone = !!picks && picks.length >= slate.questions.length;
    var dc = legs ? legs.deepCut : null, g = legs ? legs.grid : null;
    var s = { hl: right * SLATE.hlEach, hlRight: right, deepCut: dc ? dc.points : 0, grid: g ? g.points : 0, of: SLATE.total };
    s.total = s.hl + s.deepCut + s.grid;
    s.legs = { hl: hlDone, deepCut: !!dc && dc.state === "done", grid: !!g && g.state === "done" };
    s.done = s.legs.hl && s.legs.deepCut && s.legs.grid;
    return s;
  }

  /* ---- Mystery Player --------------------------------------------------- */

  var MYSTERY_GUESSES = 8, CLOSE_YEARS = 2, CLOSE_SHARE = .1;
  var MYSTERY_ORDER = ["nfl", "nba", "soccer", "mlb", "cfb", "nhl"];
  var FAMILY = {
    nfl: { QB: "o", RB: "o", WR: "o", TE: "o", DL: "d", LB: "d", DB: "d" }, cfb: { QB: "o", RB: "o", WR: "o", TE: "o", DL: "d", LB: "d", DB: "d" },
    mlb: { "1B": "i", "2B": "i", "3B": "i", SS: "i" }, nhl: { C: "f", L: "f", R: "f" }, nba: {}, soccer: {},
  };

  function useMystery(json) {
    mystery = { raw: json, list: {}, byId: {} };
    SPORTS.forEach(function (sp) {
      var cols = json.cols[sp], by = mystery.byId[sp] = {};
      mystery.list[sp] = json.players[sp].map(function (row) {
        var p = { sport: sp };
        cols.forEach(function (c, i) { p[c] = row[i]; });
        p.name = p.n; p.headshot = headshot(json.hs[sp], p.hs);
        by[p.id] = p;
        return p;
      });
    });
    return api;
  }
  function needMystery() { if (!mystery) throw new Error("EBKQuiz: call useMystery(json) first"); return mystery; }
  function mysterySport(date) { return MYSTERY_ORDER[mod(dayNumber(date), 6)]; }
  /* One player a day per sport; without a sport, the day's featured sport (each sport every sixth day). The index
     moves one step per six-day block plus a sixth of the list per day, so neither following the featured sport nor
     playing one sport daily meets the same player again until nearly the whole list has been used. */
  function pickMystery(date, sport) {
    var sp = sport || mysterySport(date);
    var c = shuffle(needMystery().list[sp].filter(function (p) { return p.ok; }), rng("mystery|" + sp));
    var n = dayNumber(date);
    return c[mod(Math.floor(n / 6) + mod(n, 6) * Math.ceil(c.length / 6), c.length)];
  }
  function mysteryPlayer(sport, id) { return needMystery().byId[sport][id] || null; }
  function plain(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/đ/g, "d")
      .replace(/ø/g, "o").replace(/[^a-z0-9 ]+/g, "").trim();
  }
  // names to offer while typing: starts-with first, then the more famous
  function searchMystery(sport, text, max) {
    var t = plain(text);
    if (!t) return [];
    return needMystery().list[sport].map(function (p, i) {
      var n = plain(p.n), at = n.indexOf(t);
      return at < 0 ? null : { p: p, k: (at === 0 || n.charAt(at - 1) === " " ? 0 : 1) * 1e4 + i };
    }).filter(Boolean).sort(function (a, b) { return a.k - b.k; }).slice(0, max || 8).map(function (x) { return x.p; });
  }

  var POS_WORD = { nba: { G: "Guard", F: "Forward", C: "Center" }, nhl: { C: "Center", L: "Left wing", R: "Right wing", D: "Defense", G: "Goalie" },
    mlb: { P: "Pitcher", C: "Catcher", "1B": "First base", "2B": "Second base", "3B": "Third base", SS: "Shortstop", OF: "Outfield", DH: "Designated hitter" },
    soccer: { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" } };
  // a number the way fans say it: "41 HR", "4,107 pass yards", "12 INTs", "1 goal"
  function unitOf(sport, stat, v) {
    var l = needMystery().raw.labels[sport][stat], u = { INT: "INTs", "Total points": "points" }[l] || l.replace(/\byds$/, "yards").replace(/\bTD$/, "TDs").replace(/\b[A-Z](?=[a-z])/g, function (c) { return c.toLowerCase(); });
    return v === 1 ? u.replace(/s$/, "") : u;
  }
  function clueText(p, key) {
    if (key === "pos" && POS_WORD[p.sport]) return POS_WORD[p.sport][p.pos] || p.pos;
    var raw = needMystery().raw, v = p[key];
    if (key === "team") return v ? raw.teams[p.sport][v] : "Several that year";
    if (key === "college") return v ? v.split("; ")[0] : "None listed";
    if (key === "draft") return v ? String(v) : "Undrafted";
    if (key === "first" || key === "last" || key === "peak") return v ? seasonLabel(p.sport, v) : "None";
    if (key === "val") return fmt(p.stat, v, raw.decimals) + " " + unitOf(p.sport, p.stat, v);
    return String(v || "None");
  }
  /* One clue per field: match "hit", "near" or "miss"; dir "up" / "down" says where the answer lies (later year,
     bigger number). near = same side of the ball or line, any team or college both played for, within 2 years,
     within 10 %. Best totals only compare when both players are measured in the same stat. */
  function compareMystery(guess, target) {
    var sp = target.sport, raw = needMystery().raw;
    var clues = raw.fields[sp].map(function (f) {
      var key = f[0], a = guess[key], b = target[key], m = a === b ? "hit" : "miss", dir = null;
      if (key === "pos") { var fam = FAMILY[sp]; if (m === "miss" && fam[a] && fam[a] === fam[b]) m = "near"; }
      else if (key === "team") { if (m === "miss" && guess.clubs.some(function (c) { return target.clubs.indexOf(c) >= 0; })) m = "near"; }
      else if (key === "college") {
        var x = a ? a.split("; ") : [], y = b ? b.split("; ") : [];
        m = x[0] && x[0] === y[0] ? "hit" : x.some(function (c) { return y.indexOf(c) >= 0; }) ? "near" : "miss";
      } else if (key === "val") {
        if (guess.stat !== target.stat) m = "miss";
        else if (a !== b) { dir = b > a ? "up" : "down"; if (Math.abs(a - b) <= CLOSE_SHARE * b) m = "near"; }
      } else if (key !== "conf" && m === "miss" && a && b) {
        dir = b > a ? "up" : "down";
        if (Math.abs(a - b) <= CLOSE_YEARS) m = "near";
      }
      return { key: key, label: f[1], text: clueText(guess, key), match: m, dir: dir };
    });
    return { id: guess.id, name: guess.n, correct: guess.id === target.id, clues: clues };
  }
  /* What all the guesses together prove, one row per field, worked out only from the clues the player has already
     been given. state: "open" nothing yet, "not" some values ruled out, "near" something shared, "range" boxed in,
     "hit" known. Years and totals also carry lo / hi (what is still possible) and min / max (the whole list), so a
     page can draw them closing in. */
  var SIDE = { o: "Offense", d: "Defense", i: "Infield", f: "Forward" }, YEAR_KEYS = { draft: 1, first: 1, last: 1, peak: 1 };
  function span(sport, key, stat) {
    var a = needMystery().list[sport].filter(function (p) { return p[key] && (!stat || p.stat === stat); }).map(function (p) { return p[key]; });
    return [Math.min.apply(null, a), Math.max.apply(null, a)];
  }
  function mysteryBoard(target, guessIds) {
    var sp = target.sport, raw = needMystery().raw, gs = guessIds.map(function (id) { return mysteryPlayer(sp, id); });
    var cs = gs.map(function (g) { return compareMystery(g, target).clues; });
    return raw.fields[sp].map(function (f, i) {
      var key = f[0], o = { key: key, label: f[1], state: "open", text: "Not known yet", lo: null, hi: null, min: null, max: null };
      var year = YEAR_KEYS[key], val = key === "val", ax = null, unit = "", other = [], ruled = [], none = false, some = false;
      if (year) { ax = span(sp, key); o.min = o.lo = ax[0]; o.max = o.hi = ax[1]; }
      for (var j = 0; j < gs.length; j++) {
        var g = gs[j], c = cs[j][i], a = g[key], n = c.match === "near", up = c.dir === "up";
        if (c.match === "hit" && (!val || g.stat === target.stat)) { o.state = "hit"; o.text = c.text; if (ax || val) o.lo = o.hi = a; if (val && !ax) { ax = span(sp, key, g.stat); o.min = ax[0]; o.max = ax[1]; } return o; }
        if (year) {
          if (!c.dir) { if (a) none = true; else some = true; continue; }
          o.state = "range";
          if (up) { o.lo = Math.max(o.lo, a + (n ? 1 : CLOSE_YEARS + 1)); if (n) o.hi = Math.min(o.hi, a + CLOSE_YEARS); }
          else { o.hi = Math.min(o.hi, a - (n ? 1 : CLOSE_YEARS + 1)); if (n) o.lo = Math.max(o.lo, a - CLOSE_YEARS); }
        } else if (val) {
          if (!c.dir) { var l = unitOf(sp, g.stat); if (other.indexOf(l) < 0) other.push(l); continue; }
          if (!ax) { ax = span(sp, key, g.stat); o.min = o.lo = ax[0]; o.max = o.hi = ax[1]; unit = g.stat; }
          o.state = "range";
          var m = Math.pow(10, (raw.decimals || {})[g.stat] || 0), rim = up ? a / (1 - CLOSE_SHARE) : a / (1 + CLOSE_SHARE);
          var dn = Math.floor(rim * m) / m, upv = Math.ceil(rim * m) / m;
          if (up) { o.lo = Math.max(o.lo, n ? a : dn); if (n) o.hi = Math.min(o.hi, upv); }
          else { o.hi = Math.min(o.hi, n ? a : upv); if (n) o.lo = Math.max(o.lo, dn); }
        } else {
          if (n) {
            o.state = "near";
            o.text = key === "pos" ? SIDE[FAMILY[sp][a]] + ", not " + clueText(g, key).toLowerCase().replace(/^(qb|rb|wr|te|dl|lb|db|ath)$/, function (s) { return s.toUpperCase(); }) : "Shared a " + (key === "college" || sp === "cfb" ? "school" : "club") + " with " + g.n;
          } else if (o.state !== "near") {
            if (!a) continue;                                  // traded that season: no one club to rule out
            var fam = key === "pos" && FAMILY[sp][a], w = fam ? SIDE[fam].toLowerCase() : c.text;
            if (ruled.indexOf(w) < 0) ruled.push(w);
          }
        }
      }
      if (none) { o.state = "hit"; o.text = clueText({ sport: sp }, key); o.lo = o.hi = null; return o; }
      if (o.state === "range") {
        var t = function (v) { return year ? (key === "draft" ? String(v) : seasonLabel(sp, v)) : fmt(unit, v, raw.decimals); };
        var u = val ? " " + unitOf(sp, unit, o.lo === o.hi ? o.lo : 2) : "";
        o.text = o.lo === o.hi ? t(o.lo) + u : o.lo > o.min && o.hi < o.max ? t(o.lo) + " to " + t(o.hi) + u : o.lo > o.min ? t(o.lo) + u + (val ? " or more" : " or later") : t(o.hi) + u + (val ? " or fewer" : " or earlier");
        if (o.lo === o.hi) o.state = "hit";
      } else if (o.state === "open") {
        if (some) { o.state = "not"; o.text = "Was drafted"; }
        else if (other.length) { o.state = "not"; o.text = "Not in " + other.slice(-2).join(" or "); }
        else if (ruled.length) { o.state = "not"; o.text = "Not " + ruled.slice(-2).join(" or "); }
      }
      return o;
    });
  }
  function mysteryState(target, guessIds) {
    var win = guessIds.indexOf(target.id) >= 0;
    return { win: win, done: win || guessIds.length >= MYSTERY_GUESSES, used: guessIds.length, left: Math.max(0, MYSTERY_GUESSES - guessIds.length) };
  }

  /* ---- storage ---------------------------------------------------------- */

  var OWN = /^ebk_(rate|(slate|mystery)_\d{4}-\d{2}-\d{2})$/, KEEP_DAYS = 60, KEEP_RUNS = 20;
  function box(store) { if (store) return store; try { return root.localStorage || null; } catch (e) { return null; } }
  function read(key, store) {
    if (!OWN.test(key)) throw new Error("EBKQuiz: not our key: " + key);
    try { var s = box(store); return s ? JSON.parse(s.getItem(key)) : null; } catch (e) { return null; }
  }
  function write(key, value, store) {
    if (!OWN.test(key)) throw new Error("EBKQuiz: not our key: " + key);
    try { box(store).setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function prune(today, store) {
    var s = box(store), cut = addDays(today || etDate(), -KEEP_DAYS), old = [];
    if (!s) return 0;
    for (var i = 0; i < s.length; i++) {
      var k = s.key(i), m = k && /^ebk_(?:slate|mystery)_(\d{4}-\d{2}-\d{2})$/.exec(k);
      if (m && m[1] < cut) old.push(k);
    }
    old.forEach(function (k) { try { s.removeItem(k); } catch (e) {} });
    return old.length;
  }

  function loadRate(store) {
    var r = read("ebk_rate", store);
    return r && Array.isArray(r.runs) ? r : { v: 1, best: null, n: 0, runs: [] };
  }
  // result = scoreRating(); keeps the best rating, how many runs and the last 20
  function saveRate(result, seed, date, store) {
    var r = loadRate(store), run = { r: result.rating, date: date || etDate(), seed: String(seed), right: result.right,
                                     weak: result.weakest ? result.weakest.sport : null };
    var better = r.best == null || run.r > r.best;
    if (better) r.best = run.r;
    r.n++; r.runs.push(run); r.runs = r.runs.slice(-KEEP_RUNS);
    write("ebk_rate", r, store);
    return { best: r.best, isBest: better, n: r.n, runs: r.runs };
  }
  function loadSlate(date, store) { return read("ebk_slate_" + date, store) || { picks: [], legs: null }; }
  /* Save after each answer and whenever the page opens: legs = readLegs(date). A missing legs value never wipes
     the saved one, so a Slate finished before midnight keeps its score afterwards. */
  function saveSlate(slate, picks, legs, store) {
    var old = loadSlate(slate.date, store), rec = { v: 1, picks: picks, legs: legs || old.legs, seen: old.seen };
    var s = slateScore(slate, picks, rec.legs);
    rec.total = s.total; rec.done = s.done; rec.hl = s.legs.hl ? s.hl : -1;
    write("ebk_slate_" + slate.date, rec, store);
    prune(null, store);
    return s;
  }
  // the result screen has been shown for this day: next time it is just there
  function seeSlate(date, store) { var r = loadSlate(date, store); r.seen = true; write("ebk_slate_" + date, r, store); }
  function bestSlate(date, store) {                       // best total on any other day still kept
    var s = box(store), best = 0; if (!s) return 0;
    for (var i = 0; i < s.length; i++) { var m = /^ebk_slate_(\d{4}-\d{2}-\d{2})$/.exec(s.key(i) || ""); if (m && m[1] !== date) best = Math.max(best, loadSlate(m[1], store).total || 0); }
    return best;
  }
  function loadMystery(date, store) { return read("ebk_mystery_" + date, store) || { games: {} }; }
  function saveMystery(date, target, guessIds, store) {
    var rec = loadMystery(date, store), st = mysteryState(target, guessIds);
    rec.v = 1; rec.games = rec.games || {};
    rec.games[target.sport] = { id: target.id, g: guessIds, done: st.done, win: st.win };
    write("ebk_mystery_" + date, rec, store);
    return st;
  }

  var api = {
    SPORTS: SPORTS, SPORT_NAME: SPORT_NAME, SECONDS: SECONDS, TIERS: TIERS, SLATE: SLATE, MYSTERY_GUESSES: MYSTERY_GUESSES,
    rng: rng, shuffle: shuffle, newSeed: newSeed,
    etDate: etDate, addDays: addDays, dayNumber: dayNumber, etMidnight: etMidnight, msToReset: msToReset, resetText: resetText,
    useBank: useBank, question: question, view: view, asHigherLower: asHigherLower, grade: grade, seasonLabel: seasonLabel,
    buildRating: buildRating, scoreRating: scoreRating, tierOf: tierOf,
    buildSlate: buildSlate, slateScore: slateScore, readLegs: readLegs, readStreak: readStreak, deepCutPoints: deepCutPoints, gridPoints: gridPoints,
    useMystery: useMystery, mysterySport: mysterySport, pickMystery: pickMystery, mysteryPlayer: mysteryPlayer,
    searchMystery: searchMystery, compareMystery: compareMystery, clueText: clueText, mysteryBoard: mysteryBoard, mysteryState: mysteryState,
    challengeCode: challengeCode, readChallenge: readChallenge, fameOf: fameOf, climb: climb, runCode: runCode, readRun: readRun, hlRun: hlRun, hlCode: hlCode, readHl: readHl, gridCode: gridCode, readGrid: readGrid, freeCode: freeCode, readFree: readFree, loadRate: loadRate, saveRate: saveRate, loadSlate: loadSlate, saveSlate: saveSlate, seeSlate: seeSlate, bestSlate: bestSlate, loadMystery: loadMystery, saveMystery: saveMystery, prune: prune,
  };
  return api;
});
