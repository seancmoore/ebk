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
  return flat.map(([q, a, n, s], i) => { const w = mix(a.slice(1)); if (a.every((x) => /^[\d,]+$/.test(x))) { const o = [...a].sort((x, y) => num(x) - num(y)); return { q, a: o, r: o.indexOf(a[0]), n, s }; } w.splice(at[i], 0, a[0]); return { q, a: w, r: at[i], n, s }; });
}

// the pro ball has no stripes; the college ball has a white one on each side of the laces, on the top half only
const ball = (stripes) => `<svg viewBox="0 0 60 38" aria-hidden="true"><path d="M2 19C10 6 20 2 30 2s20 4 28 17C50 32 40 36 30 36S10 32 2 19z" fill="#8a4a22"/><path d="M4 16.500C12 6.500 21 4 30 4s18 2.500 26 12.500C46 11 38 10 30 10S14 11 4 16.500z" fill="#a9622f"/>${stripes ? `<path d="M13.500 6.500q3 6 3 12.500M46.500 6.500q-3 6-3 12.500" fill="none" stroke="#f3ead6" stroke-width="4"/>` : ""}<path d="M21 19h18M24 15.500v7M28 15.500v7M32 15.500v7M36 15.500v7" stroke="#f3ead6" stroke-width="2" stroke-linecap="round"/></svg>`;
const football = ball(false), college = ball(true);
const yards = [10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => `<i style="left:${((10 + (i + 1) * 10) / 1.2).toFixed(3)}%">${n}</i>`).join("");
const basketball = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28.500" fill="#b9501a"/><path d="M30 1.500A28.500 28.500 0 0 0 4.500 17.500C13 9.500 24 6 34 7.500S51 13 55.500 17.500A28.500 28.500 0 0 0 30 1.500z" fill="#dd7a35"/><path d="M1.500 30h57M30 1.500v57M10.500 9.500C21 19 21 41 10.500 50.500M49.500 9.500C39 19 39 41 49.500 50.500" fill="none" stroke="#27130a" stroke-width="2.600"/><circle cx="30" cy="30" r="28.500" fill="none" stroke="#27130a" stroke-width="2.200"/></svg>`;
// a real court from above, ten units to the foot; only the rims are drawn bigger, as the ball is
const end = `<path d="M0 170H190V330H0z" fill="#14573a"/><path d="M0 170H190V330H0M190 190A60 60 0 0 1 190 310M0 30H142A237.500 237.500 0 0 1 142 470H0M52 210A40 40 0 0 1 52 290" fill="none"/><path d="M190 190A60 60 0 0 0 190 310" fill="none" stroke-dasharray="16 13"/><path d="M30 218V282" stroke-width="7"/><circle cx="52.500" cy="250" r="24" fill="#0e3a27" stroke="#e8622a" stroke-width="6"/>`;
const court = `<svg viewBox="0 0 940 500" aria-hidden="true"><g stroke="#f8efdc" stroke-width="3.500"><g>${end}</g><g transform="matrix(-1 0 0 1 940 0)">${end}</g><path d="M470 0V500"/><circle cx="470" cy="250" r="60" fill="#14573a"/><circle cx="470" cy="250" r="20" fill="none"/><path d="M2 0V500M938 0V500"/></g></svg>`;
// a rink from above, ten units to the foot, only the nets and the puck drawn bigger. The stick is there for the moment it hits the puck
const puck = `<svg viewBox="0 0 60 60" aria-hidden="true"><g class="pk"><circle cx="30" cy="30" r="27" fill="#15181b"/><circle cx="30" cy="30" r="20.500" fill="#23282d" stroke="#3d454c" stroke-width="1.500"/><path d="M19 24h22M19 30h14M19 36h22" fill="none" stroke="#e9b949" stroke-width="3" stroke-linecap="round"/></g><g class="stk"><path d="M-7 52L-66 118" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/><path d="M-3 6Q-10 30-7 54" fill="none" stroke="#1b1612" stroke-width="9" stroke-linecap="round"/><path d="M-6.500 14l5 1M-8.500 24l6 .5M-9 34l6-.5M-8.500 44l6-1" stroke="#cfc7b4" stroke-width="1.500"/></g></svg>`;
const net = `<path d="M110 340A92 92 0 0 1 110 510z" fill="#a9d3ea" stroke="#c0392b" stroke-width="5"/><path d="M110 362H70Q34 362 34 398V452Q34 488 70 488H110" fill="#f4f7f8" stroke="#c0392b" stroke-width="11"/><path d="M52 372V478M72 364V486M92 364V486M36 398H108M34 425H108M36 452H108" stroke="#8fa0a9" stroke-width="2.500"/><path d="M110 60V790" stroke="#c0392b" stroke-width="5"/>`;
const spots = [205, 645].map((y) => `<circle cx="310" cy="${y}" r="150" fill="none" stroke="#c0392b" stroke-width="5"/><circle cx="310" cy="${y}" r="11" fill="#c0392b"/><circle cx="800" cy="${y}" r="11" fill="#c0392b"/>`).join("");
const rinkEnd = `${net}${spots}<path d="M750 0V850" stroke="#2358a6" stroke-width="13"/>`;
const rink = `<svg viewBox="0 0 2000 850" aria-hidden="true"><path d="M420 330q190 60 420-20M1180 520q160-70 380 10M620 560q120 40 260 0M1290 330q120 50 250 20M900 250q90 60 60 190" fill="none" stroke="#b9cbd3" stroke-width="3"/><circle cx="1000" cy="425" r="150" fill="none" stroke="#2358a6" stroke-width="5"/><path d="M1000 0V850" stroke="#c0392b" stroke-width="13"/><path d="M1000 0V850" stroke="#f4f7f8" stroke-width="6" stroke-dasharray="16 22"/><circle cx="1000" cy="425" r="11" fill="#2358a6"/><g>${rinkEnd}</g><g transform="matrix(-1 0 0 1 2000 0)">${rinkEnd}</g><rect x="5" y="5" width="1990" height="840" rx="280" fill="none" stroke="#e9b949" stroke-width="10"/></svg>`;
// a soccer field from above, ten units to the meter, with six meters of grass behind each line; only the goals and the ball are drawn bigger
const soccer = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle class="so" cx="30" cy="30" r="28" fill="#f7f5ee"/><path d="M30 19.5L40 26.800 36.200 38.5H23.800L20 26.800z" fill="#1c1a1a"/><path d="M30 19.5V9M40 26.800l10-3.300M36.200 38.5l6.300 8.600M23.800 38.5l-6.300 8.600M20 26.800l-10-3.300" stroke="#1c1a1a" stroke-width="2"/><path d="M22 3.200h16L30 9zM56.5 21L58 37.5 50 23.5zM47.800 51.600L33 57.900 42.5 47.100zM12.200 51.600L27 57.900 17.5 47.100zM3.5 21L2 37.5 10 23.5z" fill="#1c1a1a"/><circle cx="30" cy="30" r="28" fill="none" stroke="#1c1a1a" stroke-width="2"/></svg>`;
const goal = `<g class="gn"><path d="M60 285H16V395H60" fill="rgba(255,255,255,.16)" stroke="#dfe7dc" stroke-width="3"/><path d="M27 285V395M38 285V395M49 285V395M16 307H60M16 329H60M16 351H60M16 373H60" stroke="#dfe7dc" stroke-width="1.5"/></g><path d="M60 281V399" stroke="#fff" stroke-width="8"/>`;
const box = `${goal}<path d="M60 138.5H225V541.5H60M60 248.5H115V431.5H60M225 266.900A91.5 91.5 0 0 1 225 413.100" fill="none"/><circle cx="170" cy="340" r="5" fill="#f4f6ec" stroke="none"/>`;
const pitch = `<svg viewBox="0 0 1170 680" aria-hidden="true"><g stroke="#f4f6ec" stroke-width="4"><path d="M60 0V680M1110 0V680M585 0V680"/><circle cx="585" cy="340" r="91.5" fill="none"/><circle cx="585" cy="340" r="6" fill="#f4f6ec" stroke="none"/><g>${box}</g><g transform="matrix(-1 0 0 1 1170 0)">${box}</g></g></svg>`;
// the base path laid out in one line, home to home, 90 feet between bases (22 units to 9 feet). The infield is up, so the chalk is on the lower edge of the
// first and the last stretch and nowhere else, and the runner's lane is there for the last half of the way to first. Bases and runner are drawn bigger
const limb = (c, at, len, w, col, end) => `<g class="${c}"><path d="M${at[0]} ${at[1]}v${len}" stroke="${col}" stroke-width="${w}"/><g class="lo"><path d="M${at[0]} ${at[1] + len}v${len - 1}" stroke="${end[0]}" stroke-width="${w - 1.5}"/>${end[1]}</g></g>`;
const leg = (c, col) => limb("lg " + c, [29, 35], 11, 8, col, ["var(--kit, #14573a)", `<path d="M28 57.5h6" stroke="#1c1512" stroke-width="5"/>`]), arm = (c, col) => limb("ar " + c, [34, 20], 8, 6, col, ["#b57a4e", ""]);
const runner = `<svg viewBox="0 0 64 64" aria-hidden="true"><g class="du" fill="#e8cda6"><circle cx="16" cy="56" r="7"/><circle cx="6" cy="58" r="5"/><circle cx="26" cy="59" r="5"/></g><g class="rn" fill="none" stroke-linecap="round" stroke-linejoin="round">${arm("a2", "#d3c7ab")}${leg("l2", "#cdc1a6")}<path d="M29.5 33L33.5 21" stroke="#f8f1e0" stroke-width="13"/><path d="M23.5 35.5l11 2" stroke="#1c1512" stroke-width="2.5" stroke-linecap="butt"/>${leg("l1", "#f1e8d3")}<circle cx="37.5" cy="10.5" r="6" fill="#b57a4e"/><path d="M30 11.5a7.3 7.3 0 0 1 14.300-2.5l4.5 1.200q1.200 1.900-1.300 2L38.5 11.5q-.5 3.5-3.5 5Q30.5 15.5 30 11.5z" fill="var(--kit, #14573a)"/>${arm("a1", "#f1e8d3")}</g></svg>`;
const baseball = `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="#f8f3e6"/><path d="M12 9Q24 30 12 51M48 9Q36 30 48 51" fill="none" stroke="#c0392b" stroke-width="2.200"/><path d="M12.5 15l6-2M16 21.5l6-1M17 30h6M16 38.5l6 1M12.5 45l6 2M47.5 15l-6-2M44 21.5l-6-1M43 30h-6M44 38.5l-6 1M47.5 45l-6 2" stroke="#c0392b" stroke-width="2"/><circle cx="30" cy="30" r="28" fill="none" stroke="#8d8068" stroke-width="1.5"/></svg>`;
const bag = (x) => `<path d="M${x - 12} 239h24v24h-24z" fill="#fffdf5"/><path d="M${x - 12} 259h24v4h-24z" fill="#cbbfa5"/>`, plate = (x) => `<path d="M${x - 11} 240h22v11L${x} 263l-11-12z" fill="#fffdf5"/><path d="M${x - 40} 222h22v52h-22zM${x + 18} 222h22v52h-22z" fill="none"/>`;
const path90 = `<svg viewBox="0 0 1000 500" aria-hidden="true"><path d="M130 236q40 5 90 1M330 268q60-6 120 1M560 233q50 7 110 0M780 243q40-6 90 1M350 225q30 4 70 0M600 279q40-4 80 1M150 287q30-4 60 0" fill="none" stroke="#a8703f" stroke-width="1.5"/><g stroke="#fffdf5" stroke-width="3"><path d="M102 263H268M732 263H898" /><path d="M170 277H268M170 263V277" stroke-width="2"/>${plate(60)}${plate(940)}</g>${[280, 500, 720].map(bag).join("")}</svg>`;
const cup = `<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M20 16H8q0 26 18 30M60 16h12q0 26-18 30" fill="none" stroke="#c8931f" stroke-width="6"/><path d="M16 8h48q0 44-19 50v12h-10V58Q16 52 16 8z" fill="#e9b949"/><path d="M22 13h9q0 28 7 40Q23 48 22 13z" fill="#f8dd8c"/><ellipse cx="40" cy="8" rx="24" ry="5" fill="#8f6512"/><path d="M27 70h26l4 10H23z" fill="#c8931f"/><path d="M18 80h44v14H18z" fill="#3a2412"/><path d="M28 87h24" stroke="#e9b949" stroke-width="3"/></svg>`;
// the year 2026 laid out by its days: a column is a week (Sunday on top), so every day stands where it was. Four columns' worth of last year on the
// left, midnight on the right. The bright days are the title games (y2026 in build_trivia.cjs); the ball is the one that drops on New Year's Eve
const YEAR = { left: 4, wide: 87, weeks: 53, first: 4 };                                                      // January 1, 2026 is a Thursday
const dayAt = (d) => YEAR.left + (d + YEAR.first + .5) / (YEAR.weeks * 7) * YEAR.wide;
const crystal = (() => {
  const rnd = ((s) => () => (s = (s * 48271) % 2147483647) / 2147483647)(2026), c = ["", "", "", ""], h = 9.5, w = 11, n = (x) => +x.toFixed(1);
  for (let r = 0; r < 6; r++) for (let k = -1; k < 12; k++) { const y = 6.5 + r * h, x = 30 + (k - 5.5) * w / 2, up = (r + k) % 2 === 0; if ([[x, up ? y + h : y], [x + w, up ? y + h : y], [x + w / 2, up ? y : y + h]].some(([a, b]) => Math.hypot(a - 30, b - 35) > 27)) continue; c[Math.floor(rnd() * 4)] += up ? `M${n(x)} ${n(y + h)}h${w}l${-w / 2} ${-h}z` : `M${n(x)} ${n(y)}h${w}l${-w / 2} ${h}z`; }
  return `<svg viewBox="0 0 60 64" aria-hidden="true"><path d="M30 0v8" stroke="#d9c9a0" stroke-width="3"/><path d="M23 5h14v5H23z" fill="#c8931f"/><circle cx="30" cy="35" r="27" fill="#b98a2c"/><g stroke="#fff8e2" stroke-width=".7" stroke-linejoin="round">${c.map((d, i) => `<path class="fc f${i}" d="${d}" fill="${["#ffe9ae", "#f3c75c", "#fffaf0", "#cfe4f5"][i]}"/>`).join("")}</g><path d="M30 8A27 27 0 0 1 30 62 34 34 0 0 0 30 8z" fill="rgba(70,40,10,.3)"/><circle cx="30" cy="35" r="27" fill="none" stroke="#fff3cf" stroke-width="1.500"/></svg>`;
})();
const burst = (x, y, r, col) => `<g transform="translate(${x} ${y})"><g class="fw" stroke="${col}" stroke-width="2.600" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, c = Math.cos(a), s = Math.sin(a), n = (v) => +v.toFixed(1); return `<path d="M${n(c * r * .45)} ${n(s * r * .45)}L${n(c * r)} ${n(s * r)}"/>`; }).join("")}</g></g>`;
const almanac = (wins) => {
  const L = YEAR, cell = (d) => { const i = d + L.first; return `left:${(Math.floor(i / 7) * 100 / L.weeks).toFixed(3)}%;top:${(i % 7 * 100 / 7).toFixed(3)}%`; }, jan1 = Date.UTC(2026, 0, 1), day = (iso) => (Date.parse(iso + "T00:00:00Z") - jan1) / 864e5;
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, k) => { const a = (Date.UTC(2026, k, 1) - jan1) / 864e5, b = (Date.UTC(2026, k + 1, 1) - jan1) / 864e5; return `<span class="yr-m" style="left:${(dayAt(a - .5)).toFixed(3)}%;width:${((b - a) / (L.weeks * 7) * L.wide).toFixed(3)}%">${m[0]}<span>${m.slice(1, 3)}</span></span>`; }).join("");
  return `<div class="sb-turf">${months}<div class="yr-w">${wins.map((d) => `<span class="yr-d" style="${cell(day(d))}"></span>`).join("")}<span class="yr-x"></span><span class="yr-x is-end"></span></div><div class="yr-n"><svg viewBox="0 0 100 160" aria-hidden="true">${burst(24, 30, 20, "#f3c75c")}${burst(76, 52, 15, "#f08a6b")}${burst(20, 100, 14, "#9cc3ee")}${burst(80, 104, 17, "#f8efdc")}</svg><b>2027</b></div></div>`;
};
const SCENES = {
  field: { ball: football, ground: `<div class="sb-turf"></div>${yards}`, at: 100 / 12, h: "A right answer moves the ball two and a half yards.", p: "All forty is a touchdown." },
  court: { ball: basketball, ground: `<div class="sb-turf">${court}</div>`, at: 5.25 / .94, h: "A right answer takes the ball two feet up the court.", p: "All forty is a basket at the far end." },
  campus: { ball: college, ground: `<div class="sb-turf"></div>${yards}`, at: 100 / 12, h: "A right answer moves the ball two and a half yards.", p: "All forty is a touchdown." },
  rink: { ball: puck, ground: `<div class="sb-turf">${rink}<span class="sb-lamp"></span></div>`, at: 7, h: "A right answer slides the puck four feet up the ice.", p: "All forty is a goal.", parts: "Three periods and overtime", heads: ["First period", "Second period", "Third period", "Overtime"] },
  pitch: { ball: soccer, ground: `<div class="sb-turf">${pitch}</div>`, at: 115 / 11.7, h: "A right answer passes the ball two and a half yards up the field.", p: "All forty is a goal.", parts: "Two halves, extra time and penalties", heads: ["First half", "Second half", "Extra time", "Penalties"] },
  diamond: { ball: runner, mixBall: baseball, ground: `<div class="sb-turf">${path90}</div>`, at: 6, h: "A right answer gets the runner nine feet closer to home.", p: "Ten right is first base, and all forty is a run.", parts: "Early, middle and late innings, then extras", heads: ["Early innings", "Middle innings", "Late innings", "Extra innings"] },
};
// every ground in a row, each with its own ball, and a cup at the end (trivia.js, SCENES.mix has the same sums)
const mix = (zones) => {
  const edge = (k) => k === zones.length ? 92 : k ? 2.9 + 88 * k / zones.length : 0;
  SCENES.mix = { ball: zones.map((z) => SCENES[z].mixBall || SCENES[z].ball).join(""), ground: zones.map((z, k) => `<div class="mx mx-${z}" style="left:${edge(k).toFixed(2)}%;width:${(edge(k + 1) - edge(k)).toFixed(2)}%"></div>`).join("") + `<div class="mx mx-cup">${cup}</div>`, at: 4, h: "A right answer moves you on, ground by ground, to the cup.", p: "All forty and it is yours." };
};
// the year page only: the days somebody won it all, "2026-02-08"
const year = (wins) => { SCENES.year = { ball: crystal, ground: almanac(wins), at: dayAt(0), h: "A right answer moves the ball nine days through 2026.", p: "The bright days are title games. All forty and it drops at midnight." }; };
// a strip of one ground with its ball on it, for a list of the pages
const strip = (scene) => `<span class="tl-pic is-${scene}" aria-hidden="true"><span class="sb-field">${SCENES[scene].ground.replace(/<(\/?)div/g, "<$1span").replace(/<i .*?<\/i>/g, "")}<span class="sb-ball">${SCENES[scene].ball}</span></span></span>`;

const stage = (scene) => { const s = SCENES[scene]; return `<section class="sb-stage is-${scene}" id="sb" aria-label="The game">
        <div class="sb-field">${s.ground}<div class="sb-lanes"><div class="sb-lane"><span class="sb-ball"${scene === "mix" ? ` data-z="0"` : ""} style="left:${s.at.toFixed(3)}%">${s.ball}</span></div></div></div>
        <div class="sb-card">
          <h2>${s.h}</h2>
          <p>${s.p} ${s.parts || "Four quarters"}, no clock, and you can stop after any of them.</p>
          <p class="sb-acts"><button type="button" class="ga-go" id="start-btn">Play it yourself</button><button type="button" class="sb-dark" id="sb-room">Put it on the TV</button><button type="button" class="sb-dark" id="sb-paper">Print it</button></p>
          <p class="sb-note" role="status"></p>
        </div>
      </section>`; };
// Q: [[level, [[question, options, note], ...]], ...]
const answers = (Q, scene) => `<section class="ga-sheet"><h2>All 40 questions with answers</h2><p class="ga-n">Playing first? Leave these closed.</p>
${Q.map(([name, qs], i) => `        <h3>${SCENES[scene].heads ? SCENES[scene].heads[i] : quarters[i] + " quarter"}: ${name.toLowerCase()}</h3>\n${qs.map(([q, a, n, s]) => `        <details><summary>${s ? `<span>${esc(s)}: ` : ""}${esc(q)}${s ? "</span>" : ""}</summary><p><b>${esc(a[0])}.</b> ${esc(n)}</p></details>`).join("\n")}`).join("\n")}</section>`;
const json = (id, x) => `<script type="application/json" id="${id}">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`;
const data = (conf, dealt) => json("sb-conf", conf) + "\n    " + json("sb-data", dealt);

module.exports = { deal, stage, answers, data, mix, year, strip };
