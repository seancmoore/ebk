/* Unit tests for public/js/quiz-core.js: node tools/quiz-core.test.cjs
 * Runs against the shipped bank and the real public/js/ebk-daily.js (fake clock and storage, no browser). */
"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), vm = require("vm");
const PUB = path.join(__dirname, "..", "public"), Q = require("../public/js/quiz-core.js");
const bank = JSON.parse(fs.readFileSync(path.join(PUB, "data/quiz-bank.json"), "utf8"));
const myst = JSON.parse(fs.readFileSync(path.join(PUB, "data/mystery.json"), "utf8"));
Q.useBank(bank).useMystery(myst);

function store(init) {
  const m = new Map(Object.entries(init || {}));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), keys: () => [...m.keys()] };
}
// the site's own EBKDaily, at a chosen instant
function dailyAt(iso, s) {
  const now = Date.parse(iso);
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
  const w = { localStorage: s || store() };
  vm.runInNewContext(fs.readFileSync(path.join(PUB, "js/ebk-daily.js"), "utf8"),
    { window: w, Date: D, Intl, document: { readyState: "loading", addEventListener() {} } });
  return w.EBKDaily;
}
const flat = (q) => (q.type === "team" ? [q.player[0]] : q.opts.map((o) => o[0]));
const days = (from, n) => Array.from({ length: n }, (_, i) => Q.addDays(from, i));

test("bank: 600 questions, 100 a sport, ten higher/lower at each level", () => {
  assert.equal(bank.questions.length, 600);
  for (const s of Q.SPORTS) for (const d of [1, 2, 3, 4, 5])
    assert.equal(bank.questions.filter((q) => q.sport === s && q.type === "hl" && q.d === d).length, 10);
  assert.ok(fs.statSync(path.join(PUB, "data/quiz-bank.json")).size < 250000);
});

test("ET date rolls over at midnight in New York, winter and summer", () => {
  assert.equal(Q.etDate(0, "2026-12-23T04:59:59Z"), "2026-12-22");
  assert.equal(Q.etDate(0, "2026-12-23T05:00:00Z"), "2026-12-23");
  assert.equal(Q.etDate(0, "2026-07-05T03:59:59Z"), "2026-07-04");
  assert.equal(Q.etDate(0, "2026-07-05T04:00:00Z"), "2026-07-05");
  assert.equal(Q.etDate(1, "2026-12-31T12:00:00Z"), "2027-01-01");
  assert.equal(Q.etDate(-1, "2028-03-01T12:00:00Z"), "2028-02-29");
});

test("the slate changes exactly at ET midnight", () => {
  const ids = (t) => Q.buildSlate(Q.etDate(0, t)).questions.map((q) => q.id).join();
  assert.equal(ids("2026-12-22T05:00:00Z"), ids("2026-12-23T04:59:59Z"));
  assert.notEqual(ids("2026-12-23T04:59:59Z"), ids("2026-12-23T05:00:00Z"));
});

test("countdown is right on both clock-change days", () => {
  const h = (iso) => Q.msToReset(iso) / 36e5;
  assert.equal(h("2026-03-08T05:00:00Z"), 23);         // spring forward: a 23 hour day
  assert.equal(h("2026-11-01T04:00:00Z"), 25);         // fall back: a 25 hour day
  assert.equal(h("2026-06-10T04:00:00Z"), 24);
  assert.equal(h("2026-11-01T05:30:00Z"), 23.5);       // 1:30 the first time
  assert.equal(h("2026-11-01T06:30:00Z"), 22.5);       // 1:30 again
  assert.equal(Q.resetText("2026-12-23T04:30:30Z"), "0h 30m");
  for (const d of days("2026-01-01", 730)) {           // each midnight is that date, one ms earlier the day before
    assert.equal(Q.etDate(0, Q.etMidnight(d)), d);
    assert.equal(Q.etDate(0, Q.etMidnight(d) - 1), Q.addDays(d, -1));
  }
});

test("dates and the rotation sport agree with ebk-daily.js", () => {
  for (const iso of ["2026-03-08T04:30:00Z", "2026-03-08T07:30:00Z", "2026-11-01T03:59:00Z", "2026-11-01T06:30:00Z", "2026-12-23T04:59:00Z", "2027-01-01T05:00:00Z"]) {
    const E = dailyAt(iso);
    for (const o of [-14, -1, 0, 1, 7]) assert.equal(Q.etDate(o, iso), E.etDate(o));
    for (const d of days(E.etDate(), 7)) assert.equal(Q.buildSlate(d).grid.sport, E.sportOn(d));
  }
});

test("buildRating: ten questions, all six sports, rising levels, nobody twice, same seed same test", () => {
  const orders = new Set();
  for (let i = 0; i < 2000; i++) {
    const r = Q.buildRating("s" + i), qs = r.questions;
    assert.deepEqual(qs.map((q) => q.d), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    assert.equal(new Set(qs.map((q) => q.sport)).size, 6);
    assert.ok(Q.SPORTS.every((s) => qs.filter((q) => q.sport === s).length <= 2));
    assert.equal(new Set(qs.map((q) => q.id)).size, 10);
    const who = qs.flatMap((q) => flat(q).map((p) => q.sport + p));
    assert.equal(new Set(who).size, who.length);
    assert.ok(["hl", "leader", "line", "team"].every((t) => qs.some((q) => q.type === t)));
    orders.add(qs.map((q) => q.id).join());
  }
  assert.equal(orders.size, 2000);
  assert.deepEqual(Q.buildRating("abc"), Q.buildRating("abc"));
  assert.equal(Q.buildRating("abc").seconds, 12);
  // pinned: a change here changes every shared challenge link
  assert.equal(Q.rng("ebk")().toFixed(9), "0.577269835");
});

test("challenge links: the marks come back, the rating is worked out again, bad or old links are caught", () => {
  for (const mask of [0, 1, 512, 677, 1023]) for (const clock of [true, false]) {
    const seed = "k" + mask, qs = Q.buildRating(seed).questions, list = qs.map((q, i) => !!((mask >> i) & 1));
    const code = Q.challengeCode(seed, list, clock), c = Q.readChallenge(code);
    assert.match(code, /^[0-9a-z-]+$/);
    assert.deepEqual(c.list, list); assert.equal(c.seed, seed); assert.equal(c.clock, clock);
    assert.equal(c.result.rating, Q.scoreRating(qs.map((q, i) => Q.grade(q, list[i] ? q.ans : null))).rating);
  }
  const good = Q.challengeCode("abc", Array(10).fill(true), true);
  assert.deepEqual(Q.readChallenge(good.replace(/-[0-9a-z]+$/, "-0")), { stale: true });
  for (const bad of ["", null, "abc", "abc-zz-1", "<b>-1-1", "abc-1-1-x", good + "&", "A".repeat(40)]) assert.equal(Q.readChallenge(bad), null);
  for (let i = 0; i < 300; i++) assert.match(Q.newSeed(), /^[0-9a-z]{1,10}$/);
});

const run = (mask) => Q.buildRating("score").questions.map((q, i) => Q.grade(q, (mask >> i) & 1 ? q.ans : null));
test("scoreRating: weights, bounds, same answers same rating, a right answer never hurts", () => {
  assert.equal(Q.scoreRating(run(0)).rating, 0);
  assert.equal(Q.scoreRating(run(1023)).rating, 100);
  assert.equal(Q.scoreRating(run(1023)).weakest, null);
  assert.equal(Q.scoreRating([]).rating, 0);
  for (let m = 0; m < 1024; m++) {
    const a = Q.scoreRating(run(m));
    assert.deepEqual(a, Q.scoreRating(run(m)));
    assert.equal(a.rating, Q.scoreRating(run(m).reverse()).rating);
    let w = 0; for (let i = 0; i < 10; i++) if ((m >> i) & 1) w += [1, 1, 2, 2, 3, 3, 4, 4, 5, 5][i];
    const g = Q.buildRating("score").questions.reduce((s, q) => s + q.d / q.opts.length, 0);
    assert.equal(a.rating, Math.round(w < g ? (25 * w) / g : 25 + (75 * (w - g)) / (30 - g)));
    assert.equal(a.rating === 0, m === 0);
    for (let i = 0; i < 10; i++) if (!((m >> i) & 1)) {
      const up = Q.scoreRating(run(m | (1 << i))).rating;
      assert.ok(up > a.rating);
    }
  }
});

test("blind guessing averages 30 or less, well under Starter; one easy miss still makes Ball Knower", () => {
  const rnd = Q.rng("blind");
  let sum = 0;
  for (let i = 0; i < 6000; i++) {
    const qs = Q.buildRating("b" + i).questions;
    sum += Q.scoreRating(qs.map((q) => Q.grade(q, Math.floor(rnd() * q.opts.length)))).rating;
    if (i < 500) {
      assert.equal(Q.scoreRating(qs.map((q) => Q.grade(q, q.ans))).rating, 100);
      assert.equal(Q.scoreRating(qs.map((q, k) => Q.grade(q, k ? q.ans : null))).tier.name, "Ball Knower");
      assert.notEqual(Q.scoreRating(qs.map((q, k) => Q.grade(q, k === 2 ? null : q.ans))).tier.name, "Ball Knower");
    }
  }
  console.log("blind guess average " + (sum / 6000).toFixed(1));
  assert.ok(sum / 6000 <= 30);
});

test("tiers and points to the next one", () => {
  const t = (r) => [Q.tierOf(r).name, Q.tierOf(r).next, Q.tierOf(r).toNext];
  assert.deepEqual(t(0), ["Rookie", "Starter", 40]);
  assert.deepEqual(t(39), ["Rookie", "Starter", 1]);
  assert.deepEqual(t(40), ["Starter", "All-Star", 20]);
  assert.deepEqual(t(60), ["All-Star", "Elite", 20]);
  assert.deepEqual(t(80), ["Elite", "Ball Knower", 15]);
  assert.deepEqual(t(94), ["Elite", "Ball Knower", 1]);
  assert.deepEqual(t(95), ["Ball Knower", null, 0]);
  assert.deepEqual(t(100), ["Ball Knower", null, 0]);
});

test("weakest sport: lowest share, then most points dropped", () => {
  const a = (sport, d, ok) => ({ sport, d, ok });
  assert.equal(Q.scoreRating([a("nfl", 1, false), a("nba", 5, true), a("nba", 5, false)]).weakest.sport, "nfl");
  assert.equal(Q.scoreRating([a("nfl", 1, false), a("nhl", 4, false), a("nba", 5, true)]).weakest.sport, "nhl");
  assert.equal(Q.scoreRating([a("soccer", 3, false), a("mlb", 3, false)]).weakest.sport, "mlb");
});

test("the 12 second clock", () => {
  const q = Q.buildRating("clock").questions[0];
  assert.equal(Q.grade(q, q.ans, 12000).ok, true);
  assert.equal(Q.grade(q, q.ans, 12001).ok, false);
  assert.equal(Q.grade(q, null, 3000).late, true);
  assert.equal(Q.grade(q, (q.ans + 1) % q.opts.length, 10).ok, false);
});

test("buildSlate: five sports, levels 1 to 5, no question back within 55 days, any date works", () => {
  const lastSeen = {};
  let gap = 1e9;
  days("2025-12-01", 900).forEach((d, i) => {
    const s = Q.buildSlate(d);
    assert.deepEqual(s.questions.map((q) => q.d), [1, 2, 3, 4, 5]);
    assert.ok(s.questions.every((q) => q.type === "hl"));
    assert.equal(new Set(s.questions.map((q) => q.sport)).size, 5);
    for (const q of s.questions) { if (q.id in lastSeen) gap = Math.min(gap, i - lastSeen[q.id]); lastSeen[q.id] = i; }
  });
  assert.ok(gap >= 55, "gap " + gap);
  assert.equal(Object.keys(lastSeen).length, 300);
  assert.deepEqual(Q.buildSlate("2026-12-22"), Q.buildSlate("2026-12-22"));
});

test("slate score reads Deep Cut and the grid through the real EBKDaily", () => {
  const iso = "2026-12-22T17:00:00Z", day = "2026-12-22";         // a Tuesday: the rotation says NHL
  const slate = Q.buildSlate(day), right = slate.questions.map((q) => q.ans);
  const legs = (o) => Q.readLegs(day, dailyAt(iso, store(o)));
  assert.equal(slate.grid.sport, "nhl");
  const dc = (n, win) => ({ ["ebk_dcut_" + day]: JSON.stringify({ g: Array(n).fill("x"), done: true, win }) });
  assert.deepEqual([1, 2, 3].map((n) => legs(dc(n, true)).deepCut.points), [30, 20, 10]);
  assert.equal(legs(dc(3, false)).deepCut.points, 0);
  const grid = (sp, n, done) => ({ [`ebk_daily_${sp}_${day}`]: JSON.stringify({ score: n, done }) });
  assert.equal(legs(grid("nhl", 9, true)).grid.points, 30);
  assert.equal(legs(grid("nhl", 4, true)).grid.points, 13);
  assert.equal(legs(grid("nfl", 9, true)).grid.points, 0);          // not today's counted grid
  const all = Q.slateScore(slate, right, legs({ ...dc(1, true), ...grid("nhl", 9, true) }));
  assert.equal(all.total, 100); assert.equal(all.done, true);
  const none = Q.slateScore(slate, [], legs({}));
  assert.equal(none.total, 0); assert.equal(none.done, false);
  assert.equal(Q.slateScore(slate, right, null).total, 40);
  assert.equal(Q.slateScore(slate, right.map((a, i) => (i ? a : 1 - a)), null).hl, 32);
  assert.equal(Q.readLegs("2026-12-21", dailyAt(iso)), null);       // EBKDaily only knows today
  assert.equal(Q.readStreak(dailyAt(iso, store(grid("nhl", 5, true)))).days, 1);
});

test("storage: only our keys, saved legs survive midnight, old days are pruned", () => {
  const s = store({ ebk_daily_nfl_2020: "keep", "ebk_slate_2020-01-01": "{}", "ebk_mystery_2020-01-01": "{}", ebk_best: "1" });
  const slate = Q.buildSlate(Q.etDate()), right = slate.questions.map((q) => q.ans);
  const legs = { deepCut: { state: "done", points: 20 }, grid: { state: "done", points: 10 } };
  assert.equal(Q.saveSlate(slate, right, legs, s).total, 70);
  assert.equal(Q.saveSlate(slate, right, null, s).total, 70);
  assert.deepEqual(Q.loadSlate(slate.date, s).picks, right);
  const r = Q.scoreRating(run(1023)), r0 = Q.scoreRating(run(3));
  assert.equal(Q.saveRate(r0, "a", null, s).isBest, true);
  assert.equal(Q.saveRate(r, "b", null, s).best, 100);
  assert.equal(Q.saveRate(r0, "c", null, s).isBest, false);
  for (let i = 0; i < 30; i++) Q.saveRate(r0, i, null, s);
  assert.equal(Q.loadRate(s).runs.length, 20); assert.equal(Q.loadRate(s).n, 33);
  const t = Q.pickMystery(slate.date);
  Q.saveMystery(slate.date, t, [t.id], s);
  assert.equal(Q.loadMystery(slate.date, s).games[t.sport].win, true);
  assert.deepEqual(s.keys().sort(), ["ebk_best", "ebk_daily_nfl_2020", "ebk_mystery_" + slate.date, "ebk_rate", "ebk_slate_" + slate.date].sort());
  const broken = store({ ebk_rate: "{not json" });
  assert.equal(Q.loadRate(broken).n, 0);
  assert.doesNotThrow(() => Q.saveRate(r, "x", null, { getItem() { throw 1; }, setItem() { throw 1; } }));
});

test("mystery: deterministic, famous answers only, long gaps, fair clues", () => {
  assert.equal(Q.pickMystery("2026-12-22"), Q.pickMystery("2026-12-22"));
  const gapOf = (ids) => { const at = {}; let g = 1e9; ids.forEach((x, i) => { if (x in at) g = Math.min(g, i - at[x]); at[x] = i; }); return g; };
  for (const sp of Q.SPORTS) {
    const ids = days("2026-01-01", 700).map((d) => { const p = Q.pickMystery(d, sp); assert.ok(p.ok && p.tier <= 1); return p.id; });
    assert.ok(gapOf(ids) >= 60, `${sp} daily gap ${gapOf(ids)}`);
    const featured = days("2026-01-01", 1800).filter((d) => Q.mysterySport(d) === sp).map((d) => Q.pickMystery(d).id);
    assert.ok(gapOf(featured) >= 60, `${sp} featured gap ${gapOf(featured)}`);
  }
  const f = (n) => Q.searchMystery("nfl", n)[0], clue = (r, k) => r.clues.find((c) => c.key === k);
  const brady = f("tom brady"), burrow = f("burrow"), moss = f("randy moss");
  const same = Q.compareMystery(brady, brady);
  assert.ok(same.correct && same.clues.every((c) => c.match === "hit" && !c.dir));
  const r = Q.compareMystery(burrow, brady);
  assert.equal(clue(r, "pos").match, "hit"); assert.equal(clue(r, "team").match, "miss");
  assert.equal(clue(r, "val").dir, "up"); assert.equal(clue(r, "val").match, "near"); assert.equal(clue(r, "first").dir, "down");
  assert.equal(clue(r, "college").text, "LSU");
  const m = Q.compareMystery(moss, brady);
  assert.equal(clue(m, "team").match, "near"); assert.equal(clue(m, "pos").match, "near"); assert.equal(clue(m, "val").dir, null);
  assert.equal(Q.searchMystery("soccer", "odegaard")[0].n, "Martin Ødegaard");
  assert.equal(Q.mysteryState(brady, Array(8).fill("x")).done, true);
});

test("view gives every question its words, numbers and source", () => {
  for (const q of bank.questions) {
    const v = Q.view(q);
    assert.ok(v.prompt && v.sportName && v.source.file && v.source.id && v.source.season);
    assert.ok(v.options.every((o) => o.label && (q.type === "team" || (o.value && !/NaN|undefined/.test(o.value) && o.season))), q.id);
    if (q.type === "line") assert.ok(v.line.every((x) => x.label && x.value));
    if (q.type === "hl") assert.equal(Q.asHigherLower(q).answer, q.opts[1][3] > q.opts[0][3] ? "higher" : "lower");
  }
});

test("mystery board: never wrong, only tightens, and is right once a clue is a hit", () => {
  const rnd = Q.rng("board");
  for (const sp of Q.SPORTS) for (let n = 0; n < 60; n++) {
    const all = Object.keys(myst.players[sp]).map((i) => myst.players[sp][i][0]), ids = Q.shuffle(all, rnd).slice(0, 8);
    const target = Q.mysteryPlayer(sp, all[Math.floor(rnd() * all.length)]);
    let was = Q.mysteryBoard(target, []);
    assert.ok(was.every((r) => r.state === "open"));
    for (let k = 1; k <= 8; k++) {
      const row = Q.mysteryBoard(target, ids.slice(0, k));
      row.forEach((r, i) => {
        const why = `${sp} ${target.n} ${r.key} ${r.text} after ${ids.slice(0, k)}`, truth = target[r.key];
        assert.ok(!/undefined|NaN|Infinity/.test(r.text), why);
        if (r.state === "range" || (r.state === "hit" && r.lo != null)) assert.ok(r.lo <= truth && truth <= r.hi, why);
        if (r.state === "hit") assert.ok(r.lo != null || r.text === Q.clueText(target, r.key), why);
        if (r.state === "not" && truth && r.key !== "val" && r.key !== "draft") assert.ok(!r.text.slice(4).split(" or ").includes(Q.clueText(target, r.key)), why);
        if (was[i].state === "hit") assert.equal(r.state, "hit", why);
        if (was[i].state === "range" && r.state === "range") assert.ok(r.lo >= was[i].lo && r.hi <= was[i].hi, why);
      });
      was = row;
    }
    assert.ok(Q.mysteryBoard(target, [target.id]).every((r) => r.state === "hit"));
  }
});

test("mystery: totals are written the way fans say them", () => {
  const seen = new Set(), rnd = Q.rng("units");
  for (const sp of Q.SPORTS) for (let n = 0; n < 40; n++) {
    const all = Q.shuffle(myst.players[sp].map((p) => p[0]), rnd), target = Q.mysteryPlayer(sp, all[0]);
    for (const r of [Q.mysteryBoard(target, all.slice(1, 7)), Q.mysteryBoard(target, [target.id])]) seen.add(r.find((x) => x.key === "val").text.replace(/[\d,.]+/g, "#"));
  }
  const words = [...seen].join(" | ");
  assert.ok(!/\b(hr|era|ppg|rbi|int|ints|yds)\b|or less/.test(words), words);
  assert.ok(/# HR or fewer/.test(words) && /# (pass|rush|rec) yards or more/.test(words), words);
});

test("slate: the seen mark survives later saves; best total comes from other days", () => {
  const m = new Map(), store = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i], get length() { return m.size; } };
  const today = Q.etDate(), a = Q.buildSlate(today), b = Q.buildSlate(Q.addDays(today, -1));
  Q.saveSlate(b, b.questions.map((q) => q.ans), null, store); Q.saveSlate(a, [0], null, store);
  Q.seeSlate(today, store); Q.saveSlate(a, [0, 1], null, store);
  assert.equal(Q.loadSlate(today, store).seen, true); assert.equal(Q.loadSlate(today, store).picks.length, 2);
  assert.equal(Q.bestSlate(today, store), 40);
});

test("higher or lower link: the same run on both sides, changed data caught, rubbish refused", () => {
  const rnd = Q.rng("pool"), make = () => Array.from({ length: 300 }, (_, i) => ({ name: "P" + i, season: 2000 + (i % 20), stats: { pts: Math.floor(rnd() * 40) } }));
  const pool = make(), of = (k) => (k === "pts" ? pool : null), a = Q.hlRun(pool, "pts", "abc123"), b = Q.hlRun(pool, "pts", "abc123");
  let last = null;
  for (let i = 0; i < 200; i++) { const p = a.next(); assert.equal(p, b.next()); if (last) assert.notEqual(p.stats.pts, last.stats.pts); last = p; }
  for (const n of [0, 1, 9, 40]) { const r = Q.readHl(Q.hlCode(pool, "pts", "abc123", n), of); assert.equal(r.streak, n); assert.equal(r.seed, "abc123"); assert.equal(r.fell.length, 2); }
  const code = Q.hlCode(pool, "pts", "abc123", 9), met = Q.readHl(code, of).fell[0]; met.stats.pts += 100;
  assert.equal(Q.readHl(code, of).stale, true);
  for (const bad of ["", null, "abc", "abc123-nope-9-1", "abc123-pts-zzz-1", "<b>-pts-1-1", "a-constructor-1-1"]) assert.equal(Q.readHl(bad, of), null);
});

test("higher or lower opens with known names, far apart, and never the same player twice", () => {
  const d = JSON.parse(fs.readFileSync(path.join(PUB, "data/soccer/players.json"))), pool = d.players.filter((p) => p.stats.goals > 0);
  const sum = {}; pool.forEach((p) => { sum[p.id] = (sum[p.id] || 0) + p.stats.goals; });
  const place = Object.keys(sum).sort((a, b) => sum[b] - sum[a]).reduce((o, id, i) => ((o[id] = i), o), {});
  const gap = [0, 0], N = 60;
  for (let s = 0; s < N; s++) {
    const run = Q.hlRun(pool, "goals", "t" + s), l = Array.from({ length: 21 }, () => run.next());
    assert.equal(new Set(l.map((p) => p.id)).size, 21);
    l.forEach((p, i) => { if (i) assert.notEqual(p.stats.goals, l[i - 1].stats.goals); });
    // the 100 best known by recent goals sit well inside the 250 with the most goals; the pool holds many more
    l.slice(0, 4).forEach((p) => assert.ok(place[p.id] < 250, p.name));
    [1, 20].forEach((i, k) => { gap[k] += Math.abs(l[i].stats.goals - l[i - 1].stats.goals) / N; });
  }
  assert.ok(gap[0] > 1.5 * gap[1], gap.join(" then "));
});

test("grid link: day and squares come back; rubbish refused", () => {
  const cells = [1, 0, 1, 1, 0, 0, 1, 1, 0].map(Boolean), r = Q.readGrid(Q.gridCode("2026-12-26", cells));
  assert.deepEqual(r, { date: "2026-12-26", cells, score: 5 });
  assert.equal(Q.readGrid(Q.gridCode("2026-12-26", Array(9).fill(true))).score, 9);
  for (const bad of ["", null, "20261226", "20261226-zz", "20261226-1-1", "x-1-1"]) assert.equal(Q.readGrid(bad), null);
});
