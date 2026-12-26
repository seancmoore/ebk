/* EBK · what the forty-question pages share (tools/build_super_bowl.cjs, tools/build_trivia.cjs): the shuffle, the ground the
 * ball crosses, the stage and the list of answers. The game itself is public/js/trivia.js, its looks public/css/trivia.css. */
"use strict";
const { esc } = require("./page_shell.cjs");
const quarters = ["First", "Second", "Third", "Fourth"];

// where the right answer stands: each place ten times, never three in a row, the same on every build. flat: [question, [right, wrong, wrong, wrong], note]
function deal(flat, seed) {
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let at; do at = mix([...Array(40)].map((_, i) => i % 4)); while (at.some((x, i) => i > 1 && x === at[i - 1] && x === at[i - 2]));
  const num = (x) => +x.replace(/,/g, "");
  return flat.map(([q, a, n], i) => { const w = mix(a.slice(1)); if (a.every((x) => /^[\d,]+$/.test(x))) { const s = [...a].sort((x, y) => num(x) - num(y)); return { q, a: s, r: s.indexOf(a[0]), n }; } w.splice(at[i], 0, a[0]); return { q, a: w, r: at[i], n }; });
}

const football = `<svg viewBox="0 0 60 38" aria-hidden="true"><path d="M2 19C10 6 20 2 30 2s20 4 28 17C50 32 40 36 30 36S10 32 2 19z" fill="#8a4a22"/><path d="M4 16.500C12 6.500 21 4 30 4s18 2.500 26 12.500C46 11 38 10 30 10S14 11 4 16.500z" fill="#a9622f"/><path d="M12.500 8.500q5 10.500 0 21M47.500 8.500q-5 10.500 0 21" fill="none" stroke="#f3ead6" stroke-width="3"/><path d="M21 19h18M24 15.500v7M28 15.500v7M32 15.500v7M36 15.500v7" stroke="#f3ead6" stroke-width="2" stroke-linecap="round"/></svg>`;
const yards = [10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => `<i style="left:${((10 + (i + 1) * 10) / 1.2).toFixed(3)}%">${n}</i>`).join("");
const basketball = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28.500" fill="#b9501a"/><path d="M30 1.500A28.500 28.500 0 0 0 4.500 17.500C13 9.500 24 6 34 7.500S51 13 55.500 17.500A28.500 28.500 0 0 0 30 1.500z" fill="#dd7a35"/><path d="M1.500 30h57M30 1.500v57M10.500 9.500C21 19 21 41 10.500 50.500M49.500 9.500C39 19 39 41 49.500 50.500" fill="none" stroke="#27130a" stroke-width="2.600"/><circle cx="30" cy="30" r="28.500" fill="none" stroke="#27130a" stroke-width="2.200"/></svg>`;
// a real court from above, ten units to the foot; only the rims are drawn bigger, as the ball is
const end = `<path d="M0 170H190V330H0z" fill="#14573a"/><path d="M0 170H190V330H0M190 190A60 60 0 0 1 190 310M0 30H142A237.500 237.500 0 0 1 142 470H0M52 210A40 40 0 0 1 52 290" fill="none"/><path d="M190 190A60 60 0 0 0 190 310" fill="none" stroke-dasharray="16 13"/><path d="M30 218V282" stroke-width="7"/><circle cx="52.500" cy="250" r="24" fill="#0e3a27" stroke="#e8622a" stroke-width="6"/>`;
const court = `<svg viewBox="0 0 940 500" aria-hidden="true"><g stroke="#f8efdc" stroke-width="3.500"><g>${end}</g><g transform="matrix(-1 0 0 1 940 0)">${end}</g><path d="M470 0V500"/><circle cx="470" cy="250" r="60" fill="#14573a"/><circle cx="470" cy="250" r="20" fill="none"/><path d="M2 0V500M938 0V500"/></g></svg>`;
const SCENES = {
  field: { ball: football, ground: `<div class="sb-turf"></div>${yards}`, at: 100 / 12, h: "A right answer moves the ball two and a half yards.", p: "All forty is a touchdown." },
  court: { ball: basketball, ground: `<div class="sb-turf">${court}</div>`, at: 5.25 / .94, h: "A right answer takes the ball two feet up the court.", p: "All forty is a basket at the far end." },
};

const stage = (scene) => { const s = SCENES[scene]; return `<section class="sb-stage is-${scene}" id="sb" aria-label="The game">
        <div class="sb-field">${s.ground}<div class="sb-lanes"><div class="sb-lane"><span class="sb-ball" style="left:${s.at.toFixed(3)}%">${s.ball}</span></div></div></div>
        <div class="sb-card">
          <h2>${s.h}</h2>
          <p>${s.p} Four quarters, no clock, and you can stop after any of them.</p>
          <p class="sb-acts"><button type="button" class="ga-go" id="start-btn">Play it yourself</button><button type="button" class="sb-dark" id="sb-room">Put it on the TV</button><button type="button" class="sb-dark" id="sb-paper">Print it</button></p>
          <p class="sb-note" role="status"></p>
        </div>
      </section>`; };
// Q: [[level, [[question, options, note], ...]], ...]
const answers = (Q) => `<section class="ga-sheet"><h2>All 40 questions with answers</h2><p class="ga-n">Playing first? Leave these closed.</p>
${Q.map(([name, qs], i) => `        <h3>${quarters[i]} quarter: ${name.toLowerCase()}</h3>\n${qs.map(([q, a, n]) => `        <details><summary>${esc(q)}</summary><p><b>${esc(a[0])}.</b> ${esc(n)}</p></details>`).join("\n")}`).join("\n")}</section>`;
const json = (id, x) => `<script type="application/json" id="${id}">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`;
const data = (conf, dealt) => json("sb-conf", conf) + "\n    " + json("sb-data", dealt);

module.exports = { deal, stage, answers, data };
