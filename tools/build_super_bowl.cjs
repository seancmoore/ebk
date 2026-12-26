#!/usr/bin/env node
/* EBK · Super Bowl trivia (/nfl/super-bowl-trivia): forty questions, every winner, every MVP.
 *   node tools/build_super_bowl.cjs      then page_meta.py, gen_sitemap.py and stamp_assets.py last
 * Games and MVPs: data/super_bowls.json (two sources each, named in the file). Records and events in the questions were read
 * in two sources too. Every answer the table can give is worked out from it here, and the build stops when one does not fit.
 * After the next Super Bowl: add its row, change the questions the build stops on, look at the records again.
 * The game, the TV show and the print sheet are public/js/super-bowl.js. The first option below is the right one. */
"use strict";
const { shell, esc } = require("./page_shell.cjs"), D = require("../data/super_bowls.json"), G = D.games, by = (sb) => G.find((g) => g.sb === sb);
const nick = (t) => t === "Washington" ? t : t.split(" ").pop(), count = (f) => { const m = new Map(); G.forEach((g) => { for (const k of [f(g)].flat()) m.set(k, (m.get(k) || 0) + 1); }); return m; };
const top = (m) => { const hi = Math.max(...m.values()); return [[...m].filter((x) => x[1] === hi).map((x) => x[0]).sort(), hi]; };
const home = { "Los Angeles Raiders": "Las Vegas Raiders", "St. Louis Rams": "Los Angeles Rams", "Baltimore Colts": "Indianapolis Colts", "San Diego Chargers": "Los Angeles Chargers", "Oakland Raiders": "Las Vegas Raiders", Washington: "Washington Commanders" }, now = (t) => home[t] || t;
const won = count((g) => now(g.win)), lost = count((g) => now(g.lose)), mvps = count((g) => g.mvp.map((m) => m[0])), hosts = count((g) => g.area);
const game = (sb, w, ws, l, ls) => { const g = by(sb); return nick(g.win) === w && g.ws === ws && nick(g.lose) === l && g.ls === ls; }, mvp = (sb, n) => by(sb).mvp.some((m) => m[0] === n), rec = (t) => [won.get(t) || 0, lost.get(t) || 0].join("-");
const last = G[G.length - 1], margin = (g) => g.ws - g.ls;

const Q = [["Easy", [
  ["Who won the first Super Bowl?", ["Green Bay Packers", "Kansas City Chiefs", "New York Jets", "Dallas Cowboys"], "They beat the Chiefs 35 to 10 in Los Angeles on January 15, 1967.", () => game("I", "Packers", 35, "Chiefs", 10) && by("I").date === "1967-01-15"],
  ["Two teams share the lead with six Super Bowl wins each. Which two?", ["Patriots and Steelers", "Cowboys and 49ers", "Packers and Patriots", "Steelers and Cowboys"], "The Cowboys and the 49ers come next with five each.", () => { const t = top(won); return t[1] === 6 && t[0].join() === "New England Patriots,Pittsburgh Steelers" && [...won].filter((x) => x[1] === 5).map((x) => x[0]).sort().join() === "Dallas Cowboys,San Francisco 49ers"; }],
  ["Which quarterback has won the most Super Bowls?", ["Tom Brady", "Joe Montana", "Terry Bradshaw", "Patrick Mahomes"], "Seven: six with the Patriots and one with the Buccaneers.", () => won.get("New England Patriots") === 6 && top(mvps)[0][0] === "Tom Brady"],
  ["Who won Super Bowl LX in February 2026?", ["Seattle Seahawks", "New England Patriots", "Philadelphia Eagles", "Kansas City Chiefs"], "They beat the Patriots 29 to 13 in Santa Clara. Running back Kenneth Walker III was the MVP.", () => last.sb === "LX" && game("LX", "Seahawks", 29, "Patriots", 13) && mvp("LX", "Kenneth Walker III")],
  ["What is the trophy for the winning team called?", ["Vince Lombardi Trophy", "Lamar Hunt Trophy", "George Halas Trophy", "Pete Rozelle Trophy"], "The Hunt and Halas trophies go to the two conference champions, and the Rozelle to the MVP of the game."],
  ["Which team lost four Super Bowls in a row?", ["Buffalo Bills", "Minnesota Vikings", "Denver Broncos", "Cincinnati Bengals"], "Super Bowls XXV to XXVIII. The first was lost by one point, the other three by 13 or more.", () => ["XXV", "XXVI", "XXVII", "XXVIII"].every((s, i) => nick(by(s).lose) === "Bills" && (i ? margin(by(s)) >= 13 : margin(by(s)) === 1))],
  ["Which team led a Super Bowl 28 to 3 and still lost?", ["Atlanta Falcons", "Carolina Panthers", "Los Angeles Rams", "Seattle Seahawks"], "The Patriots came back to win Super Bowl LI 34 to 28, the first one to need overtime.", () => game("LI", "Patriots", 34, "Falcons", 28)],
  ["Which team won every game of its season, Super Bowl included?", ["1972 Miami Dolphins", "1985 Chicago Bears", "2007 New England Patriots", "1962 Green Bay Packers"], "They finished it by beating Washington 14 to 7 in Super Bowl VII.", () => game("VII", "Dolphins", 14, "Washington", 7)],
  ["Who was the MVP two years running, in Super Bowls LVII and LVIII?", ["Patrick Mahomes", "Travis Kelce", "Tom Brady", "Jalen Hurts"], "The Chiefs beat the Eagles 38 to 35, then the 49ers 25 to 22 in overtime.", () => mvp("LVII", "Patrick Mahomes") && mvp("LVIII", "Patrick Mahomes") && game("LVII", "Chiefs", 38, "Eagles", 35) && game("LVIII", "Chiefs", 25, "49ers", 22)],
  ["Who has won the most Super Bowls as a head coach?", ["Bill Belichick", "Chuck Noll", "Andy Reid", "Vince Lombardi"], "Six, all with the Patriots. He also took them to three they lost."]]],
["Medium", [
  ["Joe Namath promised a win in Super Bowl III and got it. Which team did his Jets beat?", ["Baltimore Colts", "Green Bay Packers", "Kansas City Chiefs", "Oakland Raiders"], "Jets 16, Colts 7, in Miami. Namath was the MVP.", () => game("III", "Jets", 16, "Colts", 7) && mvp("III", "Joe Namath")],
  ["Who has scored the most touchdowns in Super Bowls?", ["Jerry Rice", "Emmitt Smith", "Rob Gronkowski", "Franco Harris"], "Eight. He also has the most receiving yards, 589."],
  ["Which quarterback caught a touchdown pass and was the MVP of Super Bowl LII?", ["Nick Foles", "Tom Brady", "Carson Wentz", "Eli Manning"], "He threw three as well. The Eagles beat the Patriots 41 to 33, on a night Tom Brady threw for a record 505 yards.", () => mvp("LII", "Nick Foles") && game("LII", "Eagles", 41, "Patriots", 33)],
  ["The Saints have been to one Super Bowl and won it. Which team did they beat?", ["Indianapolis Colts", "Chicago Bears", "Minnesota Vikings", "Pittsburgh Steelers"], "Saints 31, Colts 17 in Super Bowl XLIV. Drew Brees was the MVP.", () => rec("New Orleans Saints") === "1-0" && game("XLIV", "Saints", 31, "Colts", 17) && mvp("XLIV", "Drew Brees")],
  ["The 2007 Patriots came to the Super Bowl unbeaten. Which team beat them?", ["New York Giants", "Green Bay Packers", "Philadelphia Eagles", "Baltimore Ravens"], "Giants 17, Patriots 14 in Super Bowl XLII. Eli Manning was the MVP.", () => game("XLII", "Giants", 17, "Patriots", 14) && mvp("XLII", "Eli Manning")],
  ["Which was the first team to win a Super Bowl in its own stadium?", ["Tampa Bay Buccaneers", "Los Angeles Rams", "Miami Dolphins", "San Francisco 49ers"], "Super Bowl LV was at Raymond James Stadium. One year later the Rams did it too, at SoFi Stadium.", () => nick(by("LV").win) === "Buccaneers" && by("LV").stadium === "Raymond James Stadium" && nick(by("LVI").win) === "Rams" && by("LVI").stadium === "SoFi Stadium"],
  ["Two brothers were the head coaches in Super Bowl XLVII. What is their last name?", ["Harbaugh", "Gruden", "Ryan", "Mora"], "John and the Ravens beat Jim and the 49ers 34 to 31. A power cut stopped the game for 34 minutes.", () => game("XLVII", "Ravens", 34, "49ers", 31)],
  ["Who caught the ball at the goal line that won Super Bowl XLIX for the Patriots?", ["Malcolm Butler", "Darrelle Revis", "Devin McCourty", "Brandon Browner"], "He was an undrafted rookie. The Patriots beat the Seahawks 28 to 24.", () => game("XLIX", "Patriots", 28, "Seahawks", 24)],
  ["Who was the MVP of Super Bowl 50?", ["Von Miller", "Peyton Manning", "DeMarcus Ware", "Cam Newton"], "A linebacker on the Broncos, who beat the Panthers 24 to 10.", () => mvp("50", "Von Miller") && by("50").mvp[0][1] === "LB" && game("50", "Broncos", 24, "Panthers", 10)],
  ["Who is the only player to run back the opening kickoff of a Super Bowl for a touchdown?", ["Devin Hester", "Percy Harvin", "Ted Ginn Jr.", "Tyreek Hill"], "Super Bowl XLI, 92 yards. His Bears still lost 29 to 17 to the Colts.", () => game("XLI", "Colts", 29, "Bears", 17)]]],
["Hard", [
  ["What is the biggest win in Super Bowl history?", ["49ers 55, Broncos 10", "Bears 46, Patriots 10", "Cowboys 52, Bills 17", "Seahawks 43, Broncos 8"], "By 45 points, in Super Bowl XXIV. Joe Montana was the MVP.", () => { const m = Math.max(...G.map(margin)); return m === 45 && G.filter((g) => margin(g) === m).length === 1 && game("XXIV", "49ers", 55, "Broncos", 10) && mvp("XXIV", "Joe Montana") && game("XX", "Bears", 46, "Patriots", 10) && game("XXVII", "Cowboys", 52, "Bills", 17) && game("XLVIII", "Seahawks", 43, "Broncos", 8); }],
  ["Two host areas are level with 11 Super Bowls each. Which two?", ["Miami and New Orleans", "Miami and Los Angeles", "New Orleans and Tampa", "Los Angeles and Phoenix"], "The Los Angeles area is third with eight, and it has the next one: Super Bowl LXI, February 14, 2027.", () => { const t = top(hosts); return t[1] === 11 && t[0].join() === "Miami,New Orleans" && hosts.get("Los Angeles") === 8 && [...hosts.values()].filter((v) => v >= 8).length === 3; }],
  ["Who is the only MVP from a team that lost the Super Bowl?", ["Chuck Howley", "Fran Tarkenton", "Dan Marino", "Jim Kelly"], "A linebacker on the Cowboys, who lost Super Bowl V 16 to 13 to the Colts.", () => mvp("V", "Chuck Howley") && by("V").mvp[0][1] === "LB" && game("V", "Colts", 16, "Cowboys", 13)],
  ["The Bills have played in four Super Bowls and lost all four. Which other team has too?", ["Minnesota Vikings", "Cincinnati Bengals", "Atlanta Falcons", "Carolina Panthers"], "Super Bowls IV, VIII, IX and XI. The Bengals are next with three losses and no win.", () => rec("Minnesota Vikings") === "0-4" && rec("Buffalo Bills") === "0-4" && rec("Cincinnati Bengals") === "0-3" && G.filter((g) => nick(g.lose) === "Vikings").map((g) => g.sb).join() === "IV,VIII,IX,XI" && [...lost].filter(([t, n]) => n >= 3 && !won.get(t)).length === 3],
  ["Who threw six touchdown passes in one Super Bowl?", ["Steve Young", "Joe Montana", "Doug Williams", "Troy Aikman"], "The 49ers beat the Chargers 49 to 26 in Super Bowl XXIX, and he was the MVP.", () => mvp("XXIX", "Steve Young") && game("XXIX", "49ers", 49, "Chargers", 26)],
  ["Who ran for 204 yards in one Super Bowl, the most ever?", ["Timmy Smith", "John Riggins", "Marcus Allen", "Terrell Davis"], "For Washington in Super Bowl XXII, 42 to 10 over the Broncos. The MVP was his quarterback, Doug Williams.", () => game("XXII", "Washington", 42, "Broncos", 10) && mvp("XXII", "Doug Williams")],
  ["Who kicked five field goals in one Super Bowl, the most ever?", ["Jason Myers", "Adam Vinatieri", "Harrison Butker", "Stephen Gostkowski"], "For the Seahawks in Super Bowl LX. He scored 17 points that night.", () => nick(by("LX").win) === "Seahawks"],
  ["Scott Norwood of the Bills missed from 47 yards at the end of Super Bowl XXV. Which team won?", ["New York Giants", "Dallas Cowboys", "Washington", "San Francisco 49ers"], "Giants 20, Bills 19. The kick went wide right.", () => game("XXV", "Giants", 20, "Bills", 19)],
  ["Who ran a kickoff back 108 yards, the longest return in a Super Bowl?", ["Jacoby Jones", "Andre Coleman", "Percy Harvin", "Chad Morton"], "It opened the second half of Super Bowl XLVII for the Ravens.", () => nick(by("XLVII").win) === "Ravens"],
  ["Which of these teams has never lost a Super Bowl?", ["Baltimore Ravens", "Green Bay Packers", "Seattle Seahawks", "New York Giants"], "Two played, two won. The Buccaneers are 2 and 0 as well.", () => rec("Baltimore Ravens") === "2-0" && rec("Tampa Bay Buccaneers") === "2-0" && ["Green Bay Packers", "Seattle Seahawks", "New York Giants"].every((t) => lost.get(t))]]],
["Impossible", [
  ["Which final score has the fewest points of any Super Bowl?", ["Patriots 13, Rams 3", "Dolphins 14, Washington 7", "Steelers 16, Vikings 6", "Jets 16, Colts 7"], "Sixteen points in all, in Super Bowl LIII. Julian Edelman was the MVP.", () => Math.min(...G.map((g) => g.ws + g.ls)) === 16 && G.filter((g) => g.ws + g.ls === 16).length === 1 && game("LIII", "Patriots", 13, "Rams", 3) && game("IX", "Steelers", 16, "Vikings", 6) && mvp("LIII", "Julian Edelman")],
  ["Who caught 14 passes in one Super Bowl, the most ever?", ["James White", "Julian Edelman", "Travis Kelce", "Jerry Rice"], "A running back, for the Patriots in Super Bowl LI.", () => nick(by("LI").win) === "Patriots"],
  ["Who is the only Super Bowl MVP picked for his kick returns?", ["Desmond Howard", "Devin Hester", "Jacoby Jones", "Percy Harvin"], "He ran a kickoff back 99 yards for the Packers in Super Bowl XXXI.", () => mvp("XXXI", "Desmond Howard") && nick(by("XXXI").win) === "Packers" && G.filter((g) => g.mvp[0][1] === "KR").length === 1],
  ["James Harrison ran an interception back 100 yards in Super Bowl XLIII. Who threw the ball?", ["Kurt Warner", "Matt Leinart", "Matt Hasselbeck", "Donovan McNabb"], "It was the last play of the first half. The Steelers beat the Cardinals 27 to 23.", () => game("XLIII", "Steelers", 27, "Cardinals", 23)],
  ["Three of these head coaches lost four Super Bowls. Which one did not?", ["Tom Landry", "Bud Grant", "Don Shula", "Marv Levy"], "He lost three with the Cowboys and won two. Dan Reeves is the fourth coach with four losses.", () => ["V", "X", "XIII"].every((s) => nick(by(s).lose) === "Cowboys") && ["VI", "XII"].every((s) => nick(by(s).win) === "Cowboys")],
  ["Who ran back two interceptions for touchdowns in Super Bowl XXXVII?", ["Dwight Smith", "Dexter Jackson", "Derrick Brooks", "Ronde Barber"], "The Buccaneers beat the Raiders 48 to 21. The MVP was another defender, Dexter Jackson.", () => game("XXXVII", "Buccaneers", 48, "Raiders", 21) && mvp("XXXVII", "Dexter Jackson")],
  ["How many rushing yards did the Patriots have against the 1985 Bears?", ["7", "27", "47", "67"], "The fewest by any team in a Super Bowl. The Bears won 46 to 10.", () => game("XX", "Bears", 46, "Patriots", 10)],
  ["Only once have two players shared the MVP. Randy White was one. Who was the other?", ["Harvey Martin", "Ed Jones", "Roger Staubach", "Tony Dorsett"], "Two linemen of the Cowboys defense, in the 27 to 10 win over the Broncos in Super Bowl XII.", () => by("XII").mvp.map((m) => m[0]).join() === "Harvey Martin,Randy White" && G.filter((g) => g.mvp.length > 1).length === 1 && game("XII", "Cowboys", 27, "Broncos", 10)],
  ["A blocked kick, a kicker trying to pass, a Washington touchdown. Who was the kicker?", ["Garo Yepremian", "Jan Stenerud", "Jim Turner", "Jim O’Brien"], "Mike Bass ran it back 49 yards in Super Bowl VII. The Dolphins won anyway, 14 to 7.", () => game("VII", "Dolphins", 14, "Washington", 7)],
  ["Who caught three interceptions in one Super Bowl, the most ever?", ["Rod Martin", "Ted Hendricks", "Lester Hayes", "Matt Millen"], "A linebacker, for the Raiders in Super Bowl XV, 27 to 10 over the Eagles.", () => game("XV", "Raiders", 27, "Eagles", 10)]]]];

const bad = [], flat = Q.flatMap(([, qs]) => qs);
if (G.length !== last.n || G.some((g, i) => g.n !== i + 1 || g.ws <= g.ls)) bad.push("the table skips a game or has a wrong score");
if (flat.length !== 40 || new Set(flat.map((q) => q[0])).size !== 40) bad.push("not forty different questions");
flat.forEach(([q, a, n, ok]) => { if (a.length !== 4 || new Set(a).size !== 4 || !n) bad.push("options: " + q); if (ok && !ok()) bad.push("the table says otherwise: " + q); });
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
// where the right answer stands: each place ten times, never three in a row, the same on every build
let seed = 61; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let at; do at = mix([...Array(40)].map((_, i) => i % 4)); while (at.some((x, i) => i > 1 && x === at[i - 1] && x === at[i - 2]));
const data = flat.map(([q, a, n], i) => { const w = mix(a.slice(1)); if (a.every((x) => /^\d+$/.test(x))) { const s = [...a].sort((x, y) => x - y); return { q, a: s, r: s.indexOf(a[0]), n }; } w.splice(at[i], 0, a[0]); return { q, a: w, r: at[i], n }; });

const MON = ["January", "February"], day = (d) => { const [y, m, n] = d.split("-").map(Number); return `${MON[m - 1]} ${n}, ${y}`; };
const table = (cls, head, rows) => `<div class="ld-t ${cls}"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const games = [...G].reverse().map((g) => `<tr><th scope="row">${g.sb}<span>${day(g.date)}</span></th><td><b>${esc(g.win)} ${g.ws}</b><span>${esc(g.lose)} ${g.ls}</span></td><td>${esc(g.stadium)}<span>${esc(g.city)}, ${esc(g.state)}</span></td><td>${g.mvp.map((m) => `${esc(m[0])} <span>${m[1]}</span>`).join("<br>")}</td></tr>`);
const NFL = ["Arizona Cardinals", "Atlanta Falcons", "Baltimore Ravens", "Buffalo Bills", "Carolina Panthers", "Chicago Bears", "Cincinnati Bengals", "Cleveland Browns", "Dallas Cowboys", "Denver Broncos", "Detroit Lions", "Green Bay Packers", "Houston Texans", "Indianapolis Colts", "Jacksonville Jaguars", "Kansas City Chiefs", "Las Vegas Raiders", "Los Angeles Chargers", "Los Angeles Rams", "Miami Dolphins", "Minnesota Vikings", "New England Patriots", "New Orleans Saints", "New York Giants", "New York Jets", "Philadelphia Eagles", "Pittsburgh Steelers", "San Francisco 49ers", "Seattle Seahawks", "Tampa Bay Buccaneers", "Tennessee Titans", "Washington Commanders"];
for (const t of [...won.keys(), ...lost.keys()]) if (!NFL.includes(t)) throw new Error("unknown team " + t);
const W = (t) => won.get(t) || 0, L = (t) => lost.get(t) || 0, seen = NFL.filter((t) => W(t) + L(t)).sort((a, b) => W(b) - W(a) || L(a) - L(b) || a.localeCompare(b)), none = NFL.filter((t) => !W(t)), never = none.filter((t) => !L(t));
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1], word = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen"];
const ball = `<svg viewBox="0 0 60 38" aria-hidden="true"><path d="M2 19C10 6 20 2 30 2s20 4 28 17C50 32 40 36 30 36S10 32 2 19z" fill="#8a4a22"/><path d="M4 16.500C12 6.500 21 4 30 4s18 2.500 26 12.500C46 11 38 10 30 10S14 11 4 16.500z" fill="#a9622f"/><path d="M12.500 8.500q5 10.500 0 21M47.500 8.500q-5 10.500 0 21" fill="none" stroke="#f3ead6" stroke-width="3"/><path d="M21 19h18M24 15.500v7M28 15.500v7M32 15.500v7M36 15.500v7" stroke="#f3ead6" stroke-width="2" stroke-linecap="round"/></svg>`;
const marks = [10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => `<i style="left:${((10 + (i + 1) * 10) / 1.2).toFixed(3)}%">${n}</i>`).join("");
const quarters = ["First", "Second", "Third", "Fourth"];

const main = `  <main class="sb-main">
    <section class="br-top" aria-labelledby="gb-h">
      <a class="br-back" href="/nfl">NFL</a>
      <h1 id="gb-h">Super Bowl trivia</h1>
      <p class="br-now">Forty questions from easy to impossible. Play them yourself, put them on the TV for the whole room, or print them.</p>
    </section>
    <div class="gb-room ga-room-in">
      <section class="sb-stage" id="sb" aria-label="The game">
        <div class="sb-field"><div class="sb-turf"></div>${marks}<div class="sb-lanes"><div class="sb-lane"><span class="sb-ball" style="left:8.333%">${ball}</span></div></div></div>
        <div class="sb-card">
          <h2>A right answer moves the ball two and a half yards.</h2>
          <p>All forty is a touchdown. Four quarters, no clock, and you can stop after any of them.</p>
          <p class="sb-acts"><button type="button" class="ga-go" id="start-btn">Play it yourself</button><button type="button" class="sb-dark" id="sb-room">Put it on the TV</button><button type="button" class="sb-dark" id="sb-paper">Print it</button></p>
          <p class="sb-note" role="status"></p>
        </div>
      </section>
      <section class="ga-sheet"><h2>All 40 questions with answers</h2><p class="ga-n">Playing first? Leave these closed.</p>
${Q.map(([name, qs], i) => `        <h3>${quarters[i]} quarter: ${name.toLowerCase()}</h3>\n${qs.map(([q, a, n]) => `        <details><summary>${esc(q)}</summary><p><b>${esc(a[0])}.</b> ${esc(n)}</p></details>`).join("\n")}`).join("\n")}</section>
      <section class="ga-sheet"><h2>Every Super Bowl winner, score and MVP</h2><p class="ga-n">Through Super Bowl ${last.sb}, played ${day(last.date)}. Super Bowl LXI is on February 14, 2027 at SoFi Stadium in Inglewood, California.</p>
        ${table("sb-games", ["Game", "Score", "Stadium", "MVP"], games)}</section>
      <section class="ga-sheet"><h2>Super Bowl record of every team</h2><p class="ga-n">${esc(`${none.length === 12 ? "Twelve" : none.length} teams have never won one. ${list(never)} have never played in one.`)} Wins from before a team moved count for the team.</p>
        ${table("sb-teams", ["Team", "Won", "Lost"], seen.map((t) => `<tr><th scope="row">${esc(t)}</th><td>${W(t)}</td><td>${L(t)}</td></tr>`))}
        <p class="gb-end"><a class="ga-go" href="/slate">Play today’s Daily Slate</a><a href="/nfl/player-grid">Today’s NFL grid</a><a href="/nfl/leaders">NFL season leaders</a></p></section>
    </div>
    <script type="application/json" id="sb-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
  </main>
`;
// title, description and share picture are page_meta.py's
const page = shell("nfl", { name: "NFL", art: "super-bowl-trivia", artAlt: "Super Bowl trivia" }, ["study", "answers", "leaders", "super-bowl"]);
page("nfl/super-bowl-trivia", "Super Bowl Trivia | EBK", "Super Bowl trivia", [["Super Bowl Trivia", "nfl/super-bowl-trivia"]], main, `  <script src="/js/super-bowl.js"></script>\n`);
console.log(`40 questions, ${flat.filter((q) => q[3]).length} checked against the table; ${G.length} games, ${seen.length} teams, ${none.length} without a win`);
