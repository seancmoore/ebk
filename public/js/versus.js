/* EBK · two players side by side: /<sport>/compare/<a>-vs-<b> and /<sport>/compare. tools/build_versus.cjs draws the pages with view(); in the browser the same view()
 * draws any other two (/<sport>/compare?a=&b=, figures from /data/versus/<sport>.json). Then: the race, "who would you take?" and the link that carries your pick (?take=1|2). */
(function (root) {
  "use strict";
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var slug = function (s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.'’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  var LG = { nfl: ["NFL", "Super Bowls won"], nba: ["NBA", "Championships"], mlb: ["MLB", "World Series won"], nhl: ["NHL", "Stanley Cups"] };
  var WHO = { QB: "quarterback", RB: "running back", WR: "wide receiver", TE: "tight end", NBA: "player", BAT: "hitter", PIT: "pitcher", CLO: "closer", FWD: "forward", DEF: "defenseman", GOL: "goalie" };
  // sums of a man's columns over his first n seasons
  function sum(m, n) { var o = {}; m.cols.forEach(function (k, i) { o[k] = m.y.slice(0, n || 99).reduce(function (a, r) { var v = r[i + 1]; return a === null || v === null || v === undefined ? null : a + v; }, 0); }); return o; }
  var per = function (a, b) { return function (o) { return o[b] ? o[a] / o[b] : null; }; }, col = function (k) { return function (o) { return o[k]; }; };
  // how a figure is written: 0 whole, 1 or 2 decimals, 3 = .300, 4 = a percentage from a share, 5 = innings from outs
  function show(v, how) {
    if (v === null || v === undefined) return "-"; if (how === 5) return Math.floor(v / 3).toLocaleString("en-US") + (v % 3 ? "." + v % 3 : "");
    if (how === 4) return (Math.round(v * 1000 + 1e-7) / 10).toFixed(1) + "%"; if (how === 3) return (Math.round(v * 1000 + 1e-7) / 1000).toFixed(3).replace(/^0/, "");
    if (how) return (Math.round(v * Math.pow(10, how) + 1e-7) / Math.pow(10, how)).toFixed(how); return v.toLocaleString("en-US");
  }
  // rows of the big table: label, figure, format, 1 more is better / -1 less is better / 0 no mark, the words for the sentence
  var NOMARK = { QB: "Games and interceptions carry no mark.", PIT: "Games and losses carry no mark.", CLO: "Games and losses carry no mark." }; ["RB", "WR", "TE", "NBA", "BAT", "FWD", "DEF", "GOL"].forEach(function (j) { NOMARK[j] = "Games carry no mark."; });
  var AW = { nfl: ["NFL MVP awards", "Super Bowl MVP awards"], nba: ["MVP awards", "Finals MVP awards"], mlb: ["MVP awards", "Cy Young awards"], nhl: ["Hart Trophies (MVP)", "Norris Trophies", "Vezina Trophies"] };
  var G = ["Games", col("g"), 0, 0], recv = [G, ["Catches", col("rec"), 0, 1, "catches"], ["Receiving yards", col("yds"), 0, 1, "receiving yards"], ["Yards a game", per("yds", "g"), 1, 1, "yards a game"], ["Yards a catch", per("yds", "rec"), 1, 1, "yards a catch"], ["Touchdown catches", col("td"), 0, 1, "touchdown catches"]];
  var skate = [G, ["Goals", col("go"), 0, 1, "goals"], ["Assists", col("a"), 0, 1, "assists"], ["Points", col("pts"), 0, 1, "points"], ["Points a game", per("pts", "g"), 2, 1, "points a game"], ["Goals a game", per("go", "g"), 2, 1, "goals a game"]];
  var pit = [G, ["Wins", col("w"), 0, 1, "wins"], ["Losses", col("l"), 0, 0], ["ERA", function (o, m) { return m.o ? m.o[0] : o.er * 27 / o.ip; }, 2, -1, "ERA"], ["Innings", col("ip"), 5, 1, "innings"], ["Strikeouts", col("k"), 0, 1, "strikeouts"], ["Strikeouts per nine innings", function (o) { return o.k * 27 / o.ip; }, 1, 1, "strikeouts per nine innings"], ["Walks and hits an inning", function (o, m) { return m.o ? m.o[1] : (o.bb + o.h) * 3 / o.ip; }, 2, -1, "walks and hits an inning"]];
  var ROWS = {
    QB: [G, ["Passing yards", col("yds"), 0, 1, "passing yards"], ["Passing yards a game", per("yds", "g"), 1, 1, "yards a game"], ["Touchdown passes", col("td"), 0, 1, "touchdown passes"], ["Interceptions", col("int"), 0, 0], ["Touchdowns per interception", per("td", "int"), 2, 1, "touchdowns per interception"], ["Passes completed", per("cmp", "att"), 4, 1, "completion percentage"], ["Rushing yards", col("ry"), 0, 1, "rushing yards"], ["Rushing touchdowns", col("rtd"), 0, 1, "rushing touchdowns"]],
    RB: [G, ["Rushing yards", col("yds"), 0, 1, "rushing yards"], ["Rushing yards a game", per("yds", "g"), 1, 1, "rushing yards a game"], ["Yards a carry", per("yds", "car"), 1, 1, "yards a carry"], ["Rushing touchdowns", col("td"), 0, 1, "rushing touchdowns"], ["Catches", col("rec"), 0, 1, "catches"], ["Receiving yards", col("ry"), 0, 1, "receiving yards"], ["Rushing and receiving yards", function (o) { return o.yds + o.ry; }, 0, 1, "rushing and receiving yards together"]],
    WR: recv, TE: recv,
    NBA: [G, ["Points", col("pts"), 0, 1, "points"], ["Points a game", per("pts", "g"), 1, 1, "points a game"], ["Rebounds a game", per("reb", "g"), 1, 1, "rebounds a game"], ["Assists a game", per("ast", "g"), 1, 1, "assists a game"], ["Field goal percentage", per("fgm", "fga"), 4, 1, "field goal percentage"], ["Threes made", col("tpm"), 0, 1, "threes made"]],
    BAT: [G, ["Hits", col("h"), 0, 1, "hits"], ["Batting average", per("h", "ab"), 3, 1, "batting average"], ["Home runs", col("hr"), 0, 1, "home runs"], ["RBI", col("rbi"), 0, 1, "RBI"], ["Runs", col("r"), 0, 1, "runs"], ["Stolen bases", col("sb"), 0, 1, "stolen bases"], ["On-base plus slugging", function (o, m) { return m.o; }, 3, 1, "on-base plus slugging"]],
    PIT: pit, CLO: pit.slice(0, 1).concat([["Saves", col("sv"), 0, 1, "saves"]], pit.slice(1)), FWD: skate, DEF: skate,
    GOL: [G, ["Wins", col("w"), 0, 1, "wins"], ["Save percentage", function (o) { return 1 - o.ga / o.sa; }, 3, 1, "save percentage"], ["Goals against a game", function (o) { return o.ga * 3600 / o.min; }, 2, -1, "goals against a game"], ["Shutouts", col("so"), 0, 1, "shutouts"]]
  };
  // what the race can count, the first one also ranks the best seasons
  var RACE = { QB: [["yds", "Passing yards"], ["td", "Touchdown passes"]], RB: [["yds", "Rushing yards"], ["td", "Rushing touchdowns"]], WR: [["yds", "Receiving yards"], ["rec", "Catches"], ["td", "Touchdowns"]], NBA: [["pts", "Points"], ["reb", "Rebounds"], ["ast", "Assists"]], BAT: [["hr", "Home runs"], ["h", "Hits"], ["rbi", "RBI"]], PIT: [["k", "Strikeouts"], ["w", "Wins"]], CLO: [["sv", "Saves"], ["k", "Strikeouts"]], FWD: [["pts", "Points"], ["go", "Goals"]], GOL: [["w", "Wins"], ["so", "Shutouts"]] };
  RACE.TE = RACE.WR; RACE.DEF = RACE.FWD;
  // a season in the year by year table: short head, full name, figure, format, 1/-1, fewest to count as his best
  var S = { QB: [["Yds", "Passing yards", col("yds"), 0, 1], ["TD", "Touchdown passes", col("td"), 0, 1], ["Int", "Interceptions", col("int"), 0, 0]], RB: [["Yds", "Rushing yards", col("yds"), 0, 1], ["TD", "Rushing touchdowns", col("td"), 0, 1], ["Rec", "Catches", col("rec"), 0, 1]], WR: [["Rec", "Catches", col("rec"), 0, 1], ["Yds", "Receiving yards", col("yds"), 0, 1], ["TD", "Touchdowns", col("td"), 0, 1]],
    NBA: [["Pts", "Points a game", per("pts", "g"), 1, 1], ["Reb", "Rebounds a game", per("reb", "g"), 1, 1], ["Ast", "Assists a game", per("ast", "g"), 1, 1]], BAT: [["Avg", "Batting average", per("h", "ab"), 3, 0], ["HR", "Home runs", col("hr"), 0, 1], ["RBI", "Runs batted in", col("rbi"), 0, 1]], PIT: [["W", "Wins", col("w"), 0, 1], ["ERA", "Earned run average", function (o) { return o.ip ? o.er * 27 / o.ip : null; }, 2, 0], ["K", "Strikeouts", col("k"), 0, 1]],
    CLO: [["Sv", "Saves", col("sv"), 0, 1], ["ERA", "Earned run average", function (o) { return o.ip ? o.er * 27 / o.ip : null; }, 2, 0], ["K", "Strikeouts", col("k"), 0, 1]], FWD: [["G", "Goals", col("go"), 0, 1], ["A", "Assists", col("a"), 0, 1], ["Pts", "Points", col("pts"), 0, 1]], GOL: [["W", "Wins", col("w"), 0, 1], ["Sv%", "Save percentage", function (o) { return o.sa ? 1 - o.ga / o.sa : null; }, 3, 0], ["SO", "Shutouts", col("so"), 0, 1]] };
  S.TE = S.WR; S.DEF = S.FWD;
  // what a reader could dispute about one man
  var NOTE = { "Shohei Ohtani": "Ohtani also pitches: this page counts his hitting only.", "Frank Thomas": "Thomas played 34 games for the 2005 White Sox but was hurt before the playoffs, so that title is not counted.", "Clayton Kershaw": "Kershaw’s three titles include 2024, when he was hurt for the playoffs: the league counts it.", "Larry Bird": "ESPN has no page for Bird: his career totals were held against Wikipedia." };
  ["Gordie Howe", "Bobby Hull", "Bobby Orr"].forEach(function (n) { NOTE[n] = "ESPN has no page for " + n.split(" ")[1] + ": his career totals were held against Wikipedia."; });
  var split = function (l) { return l === "nba" || l === "nhl"; }, lab = function (l, y) { return split(l) ? y - 1 + "-" + String(y).slice(2) : String(y); }, tiny = function (l, y) { return split(l) ? String(y - 1).slice(2) + "-" + String(y).slice(2) : String(y); };
  var last = function (n) { return n.replace(/^\S+\s+/, ""); }, first = function (n) { return n.split(" ")[0]; }, poss = function (n) { return n + (/s$/.test(n) ? "’" : "’s"); };
  function man(D, name) { var m = D.men[name]; return { name: name, last: last(name), j: m.j, p: m.p, y: m.y, h: m.h, o: m.o, cols: D.cols[m.j] }; }
  // the rows both men can be measured on
  function table(l, A, B) {
    var a = sum(A), b = sum(B), rows = ROWS[A.j].filter(function (r) { return r[0] !== "Threes made" || (A.y[0][0] >= 1980 && B.y[0][0] >= 1980); }).map(function (r) { return { t: r[0], a: r[1](a, A), b: r[1](b, B), how: r[2], up: r[3], say: r[4] }; }).filter(function (r) { return r.a !== null && r.b !== null; });
    [LG[l][1]].concat(AW[l]).forEach(function (t, i) { if (i && !A.h[i] && !B.h[i]) return; if (/Cy Young/.test(t) && A.j === "BAT") return; rows.push({ t: t, a: A.h[i], b: B.h[i], how: 0, up: 1, say: t.replace(/ \(MVP\)/, "").replace(/ won$/, "").replace("Champ", "champ"), won: 1 }); });
    // what is printed decides: two figures that read the same are level
    rows.forEach(function (r) { r.A = show(r.a, r.how); r.B = show(r.b, r.how); r.w = !r.up || r.A === r.B ? 0 : (r.a > r.b ? 1 : 2); if (r.w && r.up < 0) r.w = 3 - r.w; }); return rows;
  }
  var low = function (t) { return t.replace(/^[A-Z](?![A-Z])/, function (c) { return c.toLowerCase(); }); };
  function told(l, A, B, rows) {
    var out = [], n = Math.min(A.y.length, B.y.length), R = RACE[A.j][0], what = low(R[1]), marks = [5, 10, 15].filter(function (x) { return x <= n; }); if (!marks.length) marks = [n];
    marks.forEach(function (at, i) { var a = sum(A, at)[R[0]], b = sum(B, at)[R[0]], w = (at === 1 ? "After one season" : "After " + at + " seasons") + (i ? ", " : " each, "); out.push(w + (a === b ? "the two were level" + (i ? "" : " on " + what) + ", " + show(a, 0) + " apiece" : (a > b ? A : B).last + (i ? " led, " : " was ahead in " + what + ", ") + show(Math.max(a, b), 0) + " to " + show(Math.min(a, b), 0)) + "."); });
    var d = A.y.length - B.y.length; if (d) out.push((d > 0 ? A : B).last + " played " + Math.abs(d) + (Math.abs(d) === 1 ? " season" : " seasons") + " more.");
    return [out.join(" ")];
  }
  var pic = function (m, cls) { return '<span class="' + cls + '">' + (m.p ? '<img src="' + esc(m.p) + '" alt=""' + (/mlbstatic/.test(m.p) ? ' class="is-photo" ' : " ") + (cls === "vs-pic" ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async" onerror="this.remove()" />' : "") + "</span>"; };
  var span = function (l, m) { return "<span>" + lab(l, m.y[0][0]) + " to</span> <span>" + lab(l, m.y[m.y.length - 1][0]) + "</span>"; };
  function view(l, D, na, nb) {
    var A = man(D, na), B = man(D, nb), rows = table(l, A, B), M = [A, B], SS = S[A.j], n = [1, 2].map(function (w) { return rows.filter(function (r) { return r.w === w; }).length; });
    var over = M.filter(function (m) { return m.y[m.y.length - 1][0] === D.last[l]; }), R = RACE[A.j], long = Math.max(A.y.length, B.y.length);
    // two men with one last name go by their first (the Mannings, the Tkachuks, the Guerreros by the whole name)
    var same = A.last.replace(/ Jr\.$/, "") === B.last.replace(/ Jr\.$/, ""); M.forEach(function (m) { m.short = !same ? m.last : first(A.name) === first(B.name) ? m.last : first(m.name); });
    var h = '<section class="vs" id="vs" data-a="' + esc(A.short) + '" data-b="' + esc(B.short) + '"><p class="vs-friend" hidden></p><div class="vs-two">' + M.map(function (m, i) {
      return '<div class="vs-man" data-w="' + (i + 1) + '">' + pic(m, "vs-pic") + '<p class="vs-name"><small>' + esc(first(m.name)) + "</small><b" + (last(m.name).length > 10 ? ' class="is-long"' : "") + ">" + esc(last(m.name)) + '</b></p><p class="vs-span">' + span(l, m) + '</p><button type="button" class="ga-go vs-take" data-w="' + (i + 1) + '">Take ' + esc(m.short) + "</button></div>"; }).join('<i class="vs-v" aria-hidden="true">vs</i>') +
      '</div><p class="vs-said" role="status">Who would you take? Pick one and send it to a friend.</p><p class="vs-acts" hidden><button type="button" class="ga-go vs-send">Send it to a friend</button><button type="button" class="vs-undo">Change my pick</button></p></section>';
    h += '<div class="ga-main"><section class="ga-sheet"><h2>Career, side by side</h2><table class="vs-t"><thead><tr><th scope="col">' + esc(A.short) + '</th><td></td><th scope="col">' + esc(B.short) + "</th></tr></thead><tbody>" + rows.map(function (r) {
      var c = function (w) { return '<td' + (r.w === w ? ' class="is-up"' : "") + "><b>" + r[w === 1 ? "A" : "B"] + "</b>" + (r.w === w ? '<i class="vs-hid"> better</i>' : "") + "</td>"; }; return "<tr>" + c(1) + '<th scope="row">' + esc(r.t) + "</th>" + c(2) + "</tr>"; }).join("") +
      '</tbody></table><p class="vs-key"><span>Better figure</span> ' + (n[0] === n[1] ? "Level: each leads " + n[0] + (n[0] === 1 ? " line." : " lines.") : esc(M[n[0] > n[1] ? 0 : 1].short) + " leads " + Math.max(n[0], n[1]) + " lines, " + esc(M[n[0] > n[1] ? 1 : 0].short) + " " + Math.min(n[0], n[1]) + ".") + " " + NOMARK[A.j] + "</p>" + told(l, A, B, rows).map(function (t) { return '<p class="ga-n">' + esc(t) + "</p>"; }).join("") + "</section>";
    var data = { s: R.map(function (r) { var i = A.cols.indexOf(r[0]) + 1, add = function (m) { var t = 0; return m.y.map(function (y) { return (t += y[i] || 0); }); }; return [r[1], add(A), add(B)]; }), y: M.map(function (m) { return m.y.map(function (y) { return lab(l, y[0]); }); }) }, top = Math.max(data.s[0][1][A.y.length - 1], data.s[0][2][B.y.length - 1]) || 1;
    h += '<section class="ga-sheet vs-race"><h2>The race, season by season</h2><p class="ga-n">Both start on the same line. Every step is one season, whatever the year.</p><div class="vs-tabs" role="group" aria-label="What to count">' + R.map(function (r, i) { return '<button type="button" data-r="' + i + '" aria-pressed="' + !i + '">' + r[1] + "</button>"; }).join("") + '</div><div class="vs-lanes">' + M.map(function (m, i) { var t = data.s[0][i + 1][m.y.length - 1];
      return '<div class="vs-lane" style="--x:' + (t / top).toFixed(4) + '"><p><b>' + esc(m.short) + '</b> <span class="vs-yr">' + m.y.length + (m.y.length === 1 ? " season" : " seasons") + '</span><output>' + show(t, 0) + '</output></p><div class="vs-road"><i></i>' + pic(m, "vs-head") + "</div></div>"; }).join("") + '</div><div class="vs-run"><button type="button" class="ga-go vs-go">Run the race</button><label>After season <output class="vs-n">' + long + '</output><input type="range" min="1" max="' + long + '" value="' + long + '" aria-label="Season number" /></label></div><script type="application/json" class="vs-d">' + JSON.stringify(data) + "</scr" + "ipt></section>";
    var key = R[0][0], at = A.cols.indexOf(key) + 1;
    h += '<section class="ga-sheet"><h2>Best seasons by ' + low(R[0][1]) + '</h2><div class="vs-pair">' + M.map(function (m) { var best = m.y.slice().sort(function (x, y) { return y[at] - x[at]; }).slice(0, 3);
      return "<div><h3>" + esc(m.name) + "</h3><ol>" + best.map(function (y) { var o = {}; m.cols.forEach(function (k, i) { o[k] = y[i + 1]; }); return "<li><b>" + show(y[at], 0) + "</b><span>" + lab(l, y[0]) + "<small>" + o.g + (o.g === 1 ? " game" : " games") + "</small></span></li>"; }).join("") + "</ol></div>"; }).join("") + '</div></section>';
    h += '<section class="ga-sheet"><h2>Year by year</h2><p class="ga-n">First season next to first season. Gold marks a career high in ' + SS.filter(function (x) { return x[4]; }).map(function (x) { return low(x[1]); }).join(", ").replace(/, ([^,]*)$/, " or $1") + '. ' + SS.map(function (s) { return s[0] + ": " + s[1].toLowerCase().replace("rbi", "RBI"); }).join(", ") + '.</p><div class="vs-pair vs-years">' + M.map(function (m) {
      var cells = m.y.map(function (y) { var o = {}; m.cols.forEach(function (k, i) { o[k] = y[i + 1]; }); return SS.map(function (s) { return s[2](o, {}); }); }), hi = SS.map(function (s, i) { return s[4] ? Math.max.apply(null, cells.map(function (c, r) { return SS[0][3] === 1 && m.y[r][1] < 20 ? 0 : c[i] || 0; })) : null; });
      return '<table><caption>' + esc(m.short) + '</caption><thead><tr><th scope="col">Year</th>' + SS.map(function (s) { return '<th scope="col"><abbr title="' + s[1] + '">' + s[0] + "</abbr></th>"; }).join("") + "</tr></thead><tbody>" + m.y.map(function (y, r) { return '<tr><th scope="row">' + tiny(l, y[0]) + "</th>" + cells[r].map(function (c, i) { return "<td" + (hi[i] && c === hi[i] ? ' class="is-up"><b>' + show(c, SS[i][3]) + "</b>" : ">" + show(c, SS[i][3])) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; }).join("") + "</div>";
    var own = M.map(function (m) { return NOTE[m.name] ? " " + NOTE[m.name] : ""; }).join(""), old = l === "nba" && rows.every(function (r) { return r.t !== "Threes made"; }) ? " The NBA had no three-point line before 1979-80, so threes are left out." : "", fm = l === "nba" && M.some(function (m) { return m.y[0][0] < 1969; }) ? " The Finals MVP award began in 1969." : "";
    h += '<p class="ga-n">Regular season only' + (over.length ? ", through " + lab(l, D.last[l]) : "") + ". Titles and awards count the whole career." + (split(l) ? " 07-08 is the 2007-08 season." : "") + own + old + fm + "</p></section></div>";
    return h;
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { view: view, table: table, told: told, man: man, slug: slug, sum: sum, show: show, lab: lab, LG: LG, WHO: WHO, ROWS: ROWS, RACE: RACE, esc: esc }; return; }

  // ---------- in the browser ----------
  var d = document, main = d.querySelector("main"), lg = d.body.dataset.sport, send = function (e) { try { root.EBKA && EBKA.send(e); } catch (x) {} }, KEY = "ebk_versus", moving = function () { return d.documentElement.classList.contains("motion-on"); };
  var store = function (k, v) { try { var o = JSON.parse(localStorage.getItem(KEY) || "{}"); if (v === undefined) return o[k]; if (v) o[k] = v; else delete o[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  function wire(box, id, link) {
    var vs = box.querySelector(".vs"), names = [0, vs.dataset.a, vs.dataset.b], said = vs.querySelector(".vs-said"), acts = vs.querySelector(".vs-acts"), fr = vs.querySelector(".vs-friend"), q = +new URLSearchParams(location.search).get("take"), pal = q === 1 || q === 2 ? q : 0, pick = 0;
    if (pal) { fr.hidden = false; fr.textContent = "Your friend takes " + names[pal] + ". Who do you take?"; said.textContent = "Pick one, then send your answer back."; }
    function set(w, quiet) {
      pick = w; vs.classList.toggle("is-done", !!w); vs.querySelectorAll(".vs-man").forEach(function (m) { var on = +m.dataset.w === w, b = m.querySelector(".vs-take"); m.classList.toggle("is-mine", on); m.classList.toggle("is-left", !!w && !on); b.setAttribute("aria-pressed", on); b.textContent = on ? "Your pick" : "Take " + names[+m.dataset.w]; });
      acts.hidden = !w; vs.querySelector(".vs-send").textContent = pal ? "Send my answer" : "Send it to a friend"; said.textContent = !w ? (pal ? "Pick one, then send your answer back." : "Who would you take? Pick one and send it to a friend.") : !pal ? "You take " + names[w] + ". Does your friend agree?" : pal === w ? "You both take " + names[w] + ". Try it on someone else." : "You take " + names[w] + ", your friend takes " + names[pal] + ". Send your answer back."; if (pal) fr.textContent = "Your friend takes " + names[pal] + (w ? "." : ". Who do you take?"); store(id, w); if (!quiet && w) send("versus_pick");
    }
    vs.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t) return; if (t.classList.contains("vs-take")) set(+t.dataset.w); else if (t.classList.contains("vs-undo")) { set(0); vs.querySelector(".vs-take").focus(); }
      else if (t.classList.contains("vs-send")) {
        send("share"); var u = location.origin + link + (link.indexOf("?") < 0 ? "?" : "&") + "take=" + pick, text = names[1] + " or " + names[2] + "? I take " + names[pick] + ". Who do you take?\n" + u, no = function () { said.textContent = "Copying is blocked here. The link: " + u; }, copy = function () { try { navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, no); } catch (x) { no(); } };
        if (navigator.share) navigator.share({ text: text }).catch(function (x) { if (!x || x.name !== "AbortError") copy(); }); else copy();
      }
    });
    var was = store(id); if (was === 1 || was === 2) set(was, true);
    // the race
    var D = JSON.parse(box.querySelector(".vs-d").textContent), r = 0, lanes = box.querySelectorAll(".vs-lane"), range = box.querySelector(".vs-run input"), out = box.querySelector(".vs-n"), go = box.querySelector(".vs-go"), max = +range.max, timer = 0;
    function put(n) { var row = D.s[r], end = Math.max(row[1][row[1].length - 1], row[2][row[2].length - 1]) || 1; out.textContent = n; range.value = n; if (!timer) go.textContent = moving() ? "Run the race" : n >= max ? "Start from season 1" : "Next season"; lanes.forEach(function (el, i) { var x = row[i + 1], at = Math.min(n, x.length), v = n ? x[at - 1] : 0; el.style.setProperty("--x", (v / end).toFixed(4)); el.querySelector("output").textContent = v.toLocaleString("en-US"); el.querySelector(".vs-yr").textContent = !n ? "" : n > x.length || n === max ? x.length + (x.length === 1 ? " season" : " seasons") : D.y[i][at - 1]; }); }
    function halt() { clearTimeout(timer); timer = 0; go.textContent = moving() ? "Run the race" : "Start from season 1"; box.querySelector(".vs-lanes").classList.remove("is-run"); }
    if (!moving()) go.textContent = "Start from season 1";
    go.addEventListener("click", function () { if (timer) { halt(); put(max); return; } send("versus_race"); if (!moving()) { var n = +range.value; put(n >= max ? 1 : n + 1); return; } put(0); box.querySelector(".vs-lanes").classList.add("is-run"); go.textContent = "Skip to the end"; var k = 0, step = function () { put(++k); if (k >= max) return halt(); timer = setTimeout(step, 380); }; timer = setTimeout(step, 500); });
    range.addEventListener("input", function () { if (timer) halt(); put(+range.value); });
    box.querySelector(".vs-tabs").addEventListener("click", function (e) { var t = e.target.closest("button"); if (!t) return; if (timer) halt(); r = +t.dataset.r; box.querySelectorAll(".vs-tabs button").forEach(function (b) { b.setAttribute("aria-pressed", b === t); }); put(+range.value); });
  }
  var here = d.getElementById("vs-page"); if (here) wire(here, here.dataset.id, location.pathname);
  // the hub: any two men of one job
  var form = d.getElementById("vs-form"); if (!form) return;
  var a = form.elements.a, b = form.elements.b, made = d.getElementById("vs-made"), have = {}; d.querySelectorAll("[data-pair]").forEach(function (x) { have[x.dataset.pair] = x.getAttribute("href"); });
  function second(keep) { var j = a.selectedOptions[0].parentNode.dataset.j, old = keep || b.value; b.innerHTML = ""; [].forEach.call(a.querySelector('optgroup[data-j="' + j + '"]').children, function (o) { if (o.value !== a.value) b.appendChild(o.cloneNode(true)); }); b.value = old; if (b.selectedIndex < 0) b.selectedIndex = 0; }
  function draw(x, y, push) {
    var url = have[x + "|" + y] || have[y + "|" + x], q = new URLSearchParams(location.search).get("take"); if (url && push) { location.href = url; return; }
    fetch("/data/versus/" + lg + ".json?v=" + form.dataset.v).then(function (r) { return r.json(); }).then(function (D) {
      var by = {}; Object.keys(D.men).forEach(function (n) { by[slug(n)] = n; }); if (!by[x] || !by[y] || x === y || D.men[by[x]].j !== D.men[by[y]].j) return;
      var link = location.pathname + "?a=" + x + "&b=" + y; made.innerHTML = '<h2 class="vs-title">' + esc(by[x]) + " vs " + esc(by[y]) + "</h2>" + view(lg, D, by[x], by[y]); made.hidden = false; if (push) history.pushState(null, "", link); d.title = by[x] + " vs " + by[y] + " | EBK"; wire(made, lg + "/" + x + "|" + y, link); if (push || q) made.scrollIntoView({ block: "start", behavior: moving() ? "smooth" : "auto" });
    }).catch(function () { made.hidden = false; made.innerHTML = '<p class="vs-said">The figures did not load. Check your connection and try again.</p>'; });
  }
  a.addEventListener("change", function () { second(); }); form.addEventListener("submit", function (e) { e.preventDefault(); send("versus_open"); draw(a.value, b.value, true); });
  function read() { var p = new URLSearchParams(location.search), x = p.get("a"), y = p.get("b"); if (x) { a.value = x; if (a.selectedIndex < 0) a.selectedIndex = 0; } second(y); if (x && y) draw(x, y, false); else { made.hidden = true; made.innerHTML = ""; } }
  root.addEventListener("popstate", read); read();
})(typeof window === "undefined" ? globalThis : window);
