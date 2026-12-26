#!/usr/bin/env node
/* EBK · Teammate chain: picks the pairs once, data/chain_days.json (tools/build_chain.cjs builds files and pages from it). Never reshuffle it: past days and friend links
 * would change. To add days, raise DAYS, write to another file and append only the new days.   node tools/chain_pairs.cjs [--write]
 * A pair: two well-known men, the first out of the league (or in his last season) before the second came in. Fewest links the same with and without the traded seasons,
 * enough ways through men people know, and every link of the way we show is in a second source too (club rosters of other sites). */
"use strict";
const fs = require("fs"), path = require("path"), { graph, second, LG, ROOT } = require("./chain_graph.cjs");
const DAYS = 77, FREE = 60, BASE = "2026-12-27", WEEK = ["nfl", "nba", "nfl", "nhl", "nfl", "mlb", "nba"], BEST = [2, 3, 2, 3, 3, 2, 3];   // from Sunday
const POOL = { nfl: 230, nba: 150, mlb: 170, nhl: 150 }, MID = { nfl: 650, nba: 420, mlb: 650, nhl: 480 }, OUT = path.join(ROOT, "data", "chain_days.json");
let h = 33; const rnd = () => (h = (h * 48271) % 2147483647) / 2147483647, need = {}, out = { base: BASE, week: WEEK, days: [], free: {} };
for (let d = 0; d < DAYS; d++) { const k = WEEK[d % 7]; (need[k] = need[k] || []).push(BEST[(d + Math.floor(d / 7)) % 7]); }
const chosen = {};
for (const l of LG) {
  const G = graph(l), ok = second(l), top = G.men.slice(0, POOL[l]), mid = new Set(G.men.slice(0, MID[l])), pairs = [], sure = (a, b) => G.firm(a, b) && G.shared(a, b).some((e) => e[2] && ok(a.name, b.name, e[1]));
  const near = new Map(), known = (m) => { if (!near.has(m)) near.set(m, new Set([...G.solid(m)].filter((o) => mid.has(o) && sure(m, o)).sort((a, b) => a.i - b.i))); return near.get(m); };
  for (const a of top) {
    const D = G.reach(a, false, 3), S = G.reach(a, true, 3), A = known(a);
    for (const b of top) {
      if (a.to > b.from || a === b) continue; const best = D.get(b); if (best !== S.get(b) || (best !== 2 && best !== 3)) continue; const B = known(b);
      let n = 0, way = null, low = 1e9; const see = (w) => { n++; const x = Math.max(...w.map((m) => m.i)); if (x < low) { low = x; way = w; } };
      if (best === 2) { for (const m of A) if (B.has(m)) see([m]); } else for (const m of A) for (const o of known(m)) if (B.has(o)) see([m, o]);
      if (n < (best === 2 ? 2 : 4)) continue;
      pairs.push({ a, b, best, n, way, ord: (a.i + b.i) / POOL[l] + rnd() * 1.6 + low / MID[l] });
    }
  }
  pairs.sort((p, q) => p.ord - q.ord); console.log(l, "pairs", pairs.length, "best 2:", pairs.filter((p) => p.best === 2).length);
  const used = new Map(), take = (best, cap) => { const i = pairs.findIndex((p) => p.best === best && (used.get(p.a) || 0) < cap && (used.get(p.b) || 0) < cap); if (i < 0) throw new Error(l + ": out of pairs for " + best); const p = pairs.splice(i, 1)[0]; for (const m of [p.a, p.b]) used.set(m, (used.get(m) || 0) + 1); return p; };
  const pack = (p) => ({ a: p.a.id, b: p.b.id, best: p.best, way: p.way.map((m) => m.id), who: [p.a, ...p.way, p.b].map((m) => m.name).join(" > "), n: p.n });
  chosen[l] = need[l].map((b) => pack(take(b, 1 + (l === "nfl"))));
  out.free[l] = []; for (let i = 0; i < FREE; i++) out.free[l].push(pack(take(i % 2 ? 3 : 2, 3)));
  console.log(chosen[l].slice(0, 14).map((p) => `  ${p.best} (${p.n}) ${p.who}`).join("\n"));
}
for (let d = 0; d < DAYS; d++) { const l = WEEK[d % 7]; out.days.push({ l, ...chosen[l].shift() }); }
if (process.argv.includes("--write")) { if (fs.existsSync(OUT)) throw new Error("data/chain_days.json is there already: append, never reshuffle"); fs.writeFileSync(OUT, "{\n \"base\": " + JSON.stringify(out.base) + ",\n \"days\": [\n  " + out.days.map((x) => JSON.stringify(x)).join(",\n  ") + "\n ],\n \"free\": {\n" + LG.map((l) => `  "${l}": [\n   ` + out.free[l].map((x) => JSON.stringify(x)).join(",\n   ") + "\n  ]").join(",\n") + "\n }\n}\n"); console.log("written"); }
