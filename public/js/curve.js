/* EBK · Career Curve (/<sport>/career-curve): one career drawn as a line, season by season; name the player in six guesses.
   A guess draws that player's own line beside it and opens the next clue. Conf: #cc-conf (tools/build_curve.cjs). Data:
   /data/curve/<sport>.json (tools/build_curve_boards.cjs): rows [name, position, first season, { line: "7.6,15.4,..." }], an
   empty place is a year without a game; more[row] = [photo, clubs [[name, from]]] for the players of a day.
   ?b=12 is an older day, ?b=p7 an extra career, &vs=<code> how a friend did on it. Saved: ebk_curve_<sport>. */
(function () {
  "use strict";
  var root = document.getElementById("cc"), conf = document.getElementById("cc-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_curve_" + C.sport, PATH = "/" + C.sport + "/career-curve", HERE = location.origin + PATH, motion = document.documentElement.classList.contains("motion-on");
  var ground = root.querySelector(".cc-ground"), svg = root.querySelector(".cc-svg"), ball = root.querySelector(".cc-ball"), tip = root.querySelector(".cc-tip"), play = root.querySelector(".cc-play"), TRIES = 6, OPEN = ["the years", "his position, and where he changed clubs", "his first club", "all his clubs", "his initials"];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function num(v) { return C.lines[line].dec ? v.toFixed(1).replace(/\.0$/, C.lines[line].dec > 1 ? "" : ".0") : v.toLocaleString("en-US"); }
  function season(y) { return C.split ? (y - 1) + "-" + String(y).slice(2) : String(y); }

  /* ---------- which career ---------- */
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(1, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5) + 1); }
  function day(n) { return new Date(Date.parse(C.base) + (n - 1) * 864e5).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
  // a result as a short code, tied to the career: 1 to 6 guesses, 7 is a miss
  function pack(b, r) { var s = C.sport + "cc" + b + ":" + r, h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return (h * 8 + r).toString(36); }
  function unpack(b, s) { for (var r = 1; r < 8; r++) if (pack(b, r) === s) return r; return 0; }
  var NOW = today(), ask = new URLSearchParams(location.search), id = ask.get("b") || "", extra = /^p\d+$/.test(id) && +id.slice(1) >= 1 && +id.slice(1) <= C.spare;
  if (!extra) id = /^\d+$/.test(id) && +id >= 1 && +id <= NOW ? String(+id) : String(NOW);
  var isToday = !extra && +id === NOW, vs = ask.get("b") === id ? unpack(id, ask.get("vs")) : 0, title = extra ? "Extra career " + id.slice(1) : isToday ? "Today’s career" : "Career No. " + id + ", " + day(+id);
  function took(r) { return r > TRIES ? "did not get it" : "got it in " + r; }

  var D = null, wait = null, line = C.main, who = -1, M = null, names = [], guesses = [], done = 0, live = false;       // done: 1 to 7
  function get() {
    return wait = wait || fetch("/data/curve/" + C.sport + ".json?v=" + C.v).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) {
      var at = extra ? x.extra[+id.slice(1) - 1] : x.days[(+id - 1) % x.days.length]; D = x; who = at[0]; line = at[1]; M = man(who); M.photo = x.more[who][0] && (/^https/.test(x.more[who][0]) ? x.more[who][0] : x.photo + x.more[who][0]); M.clubs = x.more[who][1];
      x.rows.forEach(function (r, i) { if (r[3][line]) names.push({ i: i, t: flat(r[0]), max: Math.max.apply(0, r[3][line].split(",").map(Number)) }); });
    }).catch(function (e) { wait = null; throw e; });
  }
  function man(i) { var r = D.rows[i], v = r[3][line].split(",").map(function (x) { return x === "" ? null : +x; }); return { i: i, name: r[0], pos: r[1], first: r[2], v: v, top: Math.max.apply(0, v), last: r[2] + v.length - 1, n: v.filter(function (x) { return x !== null; }).length }; }
  function flat(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/ø/g, "o").replace(/ð|đ/g, "d").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, " ").trim(); }
  function tag(i) { return D.rows[i][0] + "|" + D.rows[i][2]; }

  /* ---------- the drawing ---------- */
  var B = null;
  function nice(top) { var p = Math.pow(10, Math.floor(Math.log(top) / Math.LN10)), s = [.1, .2, .25, .5, 1, 2, 2.5, 5].map(function (k) { return k * p; }).filter(function (s) { return top / s <= 4.3 && (C.lines[line].dec || s >= 1 && s % 1 === 0); })[0]; return s || Math.ceil(top / 4); }
  // a smooth line through every point that never swings past one (monotone cubic); gaps are bridged with a straight dash
  function shape(v, x, y) {
    var P = []; v.forEach(function (n, i) { if (n !== null) P.push([x(i), y(n), i]); });
    var n = P.length, d = [], m = [], i; for (i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    for (i = 0; i < n; i++) m.push(n < 2 ? 0 : i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
    var on = "", gap = "", open = false;
    for (i = 0; i < n - 1; i++) { var a = P[i], b = P[i + 1], h = (b[0] - a[0]) / 3, f = function (q) { return q.toFixed(1); }; if (b[2] - a[2] > 1) { gap += "M" + f(a[0]) + " " + f(a[1]) + "L" + f(b[0]) + " " + f(b[1]); m[i + 1] = i + 1 < n - 1 ? m[i + 1] : 0; open = false; continue; } on += (open ? "" : "M" + f(a[0]) + " " + f(a[1])) + "C" + f(a[0] + h) + " " + f(a[1] + m[i] * h) + " " + f(b[0] - h) + " " + f(b[1] - m[i + 1] * h) + " " + f(b[0]) + " " + f(b[1]); open = true; }
    function at(px) { if (px <= P[0][0]) return P[0][1]; for (var k = 0; k < n - 1; k++) if (px <= P[k + 1][0]) { var a = P[k], b = P[k + 1], w = b[0] - a[0], t = (px - a[0]) / w; if (b[2] - a[2] > 1) return a[1] + (b[1] - a[1]) * t; return (2 * t * t * t - 3 * t * t + 1) * a[1] + (t * t * t - 2 * t * t + t) * w * m[k] + (3 * t * t - 2 * t * t * t) * b[1] + (t * t * t - t * t) * w * m[k + 1]; } return P[n - 1][1]; }
    return { on: on, gap: gap, P: P, at: at };
  }
  function draw() {
    var W = ground.clientWidth, H = ground.clientHeight, small = W < 520, L = M && live ? M : null, G = guesses.filter(function (g) { return g >= 0 && g !== who; }).map(man);
    var n = L ? L.v.length : 16, top = L ? Math.max.apply(0, [L.top].concat(G.map(function (g) { return Math.max.apply(0, g.v.slice(0, n)); }))) : 40, step = L ? nice(top) : 10, max = top * 1.04, l = L ? (top >= 1000 ? 62 : top >= 100 ? 48 : 40) : 28, r = small ? 16 : 26, t = done || guesses.length > 1 ? 52 : 38, b = 36;
    function x(i) { return n === 1 ? l + (W - l - r) / 2 : l + 8 + (W - l - r - 16) * i / (n - 1); } function y(v) { return H - b - (H - b - t) * Math.max(0, v) / max; }
    var know = done ? 5 : guesses.length, s = "", i;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); B = { x: x, y: y, W: W, H: H, n: n };
    // the ground's own lines are the scale
    for (i = 0; i <= max; i += step) s += '<path class="g" d="M' + l + " " + y(i) + "H" + (W - r) + '"/>' + (L && (i || C.sport !== "mlb") ? '<text class="k" x="' + (l - 8) + '" y="' + (y(i) + 5.5) + '" text-anchor="end">' + (step % 1 ? i.toFixed(1) : i.toLocaleString("en-US")) + "</text>" : "");
    if (L) {
      var each = Math.max(1, Math.ceil((know ? (C.split ? 66 : 54) : 34) / (x(1) - x(0) || 99))); if (!know && n > 6 && each < 5 && each > 1) each = 5; else if (know && each === 3) each = 4;
      for (i = know ? 0 : each - 1; i < n; i += each) s += '<text class="k" x="' + Math.min(W - (C.split && know ? 26 : 18), Math.max(C.split && know ? 26 : 20, x(i))) + '" y="' + (H - 11) + '" text-anchor="middle">' + (know ? (C.split ? String(L.first + i - 1).slice(2) + "-" + String(L.first + i).slice(2) : L.first + i) : i + 1) + "</text>"; if (!know && n >= 5 && each === 5) s += '<text class="k" x="' + x(0) + '" y="' + (H - 11) + '" text-anchor="middle">1</text>';
      var S = shape(L.v, x, y); B.S = S; s += '<g clip-path="url(#cc-clip)">';
      // the clubs: every second stay on a mown strip, a chalk line where he moved
      if (know > 1) L.clubs.forEach(function (c, i) { var a = i ? x(c[1]) : 0, z = L.clubs[i + 1] ? x(L.clubs[i + 1][1]) : W, w = z - a, say = know > 3 || know > 2 && !i ? c[0] : ""; if (i % 2) s += '<path class="b" d="M' + a + " 0H" + z + "V" + (H - b) + "H" + a + 'z"/>'; if (i) s += '<path class="m" d="M' + a + " 0V" + (H - b) + '"/>'; if (say && w > say.length * 8.4 + 12) s += '<text class="c" x="' + (Math.max(a, 4) + 8) + '" y="24">' + esc(say) + "</text>"; });
      G.forEach(function (g, k) { var q = shape(g.v.slice(0, n), x, y); s += '<g class="h' + (k === G.length - 1 && !done ? " is-new" : "") + '" data-g="' + g.i + '"' + (k === G.length - 1 && fresh ? ' clip-path="url(#cc-clip2)"' : "") + '><path d="' + q.on + '"/><path class="gap" d="' + q.gap + '"/>' + (q.P.length === 1 ? '<circle cx="' + q.P[0][0] + '" cy="' + q.P[0][1] + '" r="5"/>' : "") + "</g>"; });
      s += '<path class="u" d="' + S.on + '"/><path class="l" d="' + S.on + '"/><path class="l gap" d="' + S.gap + '"/>'; S.P.forEach(function (p) { s += '<circle class="d" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (small && n > 14 ? 3.6 : 5) + '"/>'; });
      var pk = S.P[L.v.filter(function (q) { return q !== null; }).indexOf(L.top)], tw = num(L.top).length * 11 + 16; s += '<g class="p"><rect x="' + (px(pk[0], tw) - tw / 2) + '" y="' + (pk[1] - 38) + '" width="' + tw + '" height="27" rx="13.5"/><text x="' + px(pk[0], tw) + '" y="' + (pk[1] - 18.5) + '" text-anchor="middle">' + num(L.top) + "</text></g></g>";
      function px(a, w) { return Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, a)); }
      s = '<defs><clipPath id="cc-clip"><rect x="0" y="-10" width="' + W + '" height="' + (H + 20) + '"/></clipPath><clipPath id="cc-clip2"><rect x="0" y="-10" width="' + W + '" height="' + (H + 20) + '"/></clipPath></defs>' + s;
      place(S.P[S.P.length - 1][0]);
    } else { ball.style.transform = "translate(" + (x(0) - 16) + "px," + (H - b - 30) + "px)"; }
    svg.innerHTML = s;
  }
  function place(px) { var w = ball.offsetWidth || 32, h = ball.offsetHeight || w; ball.style.transform = "translate(" + (px - w / 2).toFixed(1) + "px," + (B.S.at(px) - h / 2).toFixed(1) + "px) rotate(" + Math.round(px * (C.sport === "nhl" ? .5 : 2.4)) + "deg)"; }
  // the ball rolls over the ground and leaves the line behind it
  var going = 0, fresh = false;
  function roll(ms, clip, withBall, then) {
    var r = svg.querySelector(clip + " rect"), mark = ++going, over = false; function end() { if (over) return; over = true; if (r) r.setAttribute("width", B.W); if (withBall && mark === going) { place(B.S.P[B.S.P.length - 1][0]); root.classList.remove("is-rolling"); } if (then) then(); }
    if (!motion || document.hidden || !r) { end(); return; } var a = B.x(0), z = B.x(B.n - 1), t0 = 0, S = B.S; r.setAttribute("width", 0); if (withBall) root.classList.add("is-rolling");
    function tick(t) { if (over || mark !== going) { end(); return; } t0 = t0 || t; var k = Math.min(1, (t - t0) / ms); k = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; var p = a + (z - a) * k; r.setAttribute("width", p + (withBall ? 0 : 6)); if (withBall) { B.S = S; place(p); } if (k < 1) requestAnimationFrame(tick); else end(); }
    requestAnimationFrame(tick); setTimeout(end, ms + 600);
  }
  // touch or hover a season to read it
  function read(e) {
    if (!B || !B.S || !live || root.classList.contains("is-rolling")) return; var r = ground.getBoundingClientRect(), px = e.clientX - r.left, best = null; B.S.P.forEach(function (p) { if (!best || Math.abs(p[0] - px) < Math.abs(best[0] - px)) best = p; });
    var i = best[2]; tip.textContent = (guesses.length || done ? season(M.first + i) : "Season " + (i + 1)) + ": " + num(M.v[i]); tip.hidden = false; var w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(B.W - w - 6, best[0] - w / 2)) + "px"; tip.style.top = (best[1] > 90 ? best[1] - 52 : best[1] + 18) + "px";
    svg.querySelectorAll(".d").forEach(function (d, k) { d.classList.toggle("is-on", B.S.P[k] === best); });
  }
  function hush() { tip.hidden = true; svg.querySelectorAll(".d.is-on").forEach(function (d) { d.classList.remove("is-on"); }); }

  /* ---------- the game ---------- */
  function unit(v) { return num(v) + " " + C.lines[line].unit; }
  function clues() {
    var k = guesses.length, out = ["<b>" + cap(C.lines[line].unit) + ", " + M.n + " season" + (M.n > 1 ? "s" : "") + "</b>, best " + num(M.top) + (M.v.length > M.n ? C.sport === "soccer" ? ". Dotted line: not in the league" : ". Dotted line: no games" : "")];
    if (k > 0) out.push(season(M.first) + " to " + season(M.last) + (M.last === D.last ? ", the latest season we have" : "")); if (k > 1) out.push(esc(M.pos) + ", " + (M.clubs.length === 1 ? "one club all the way" : (M.clubs.length === 2 ? "one move" : M.clubs.length - 1 + " moves")));
    if (k > 3 && M.clubs.length > 1) out.push(esc(M.clubs.map(function (c) { return c[0]; }).join(", "))); else if (k > 2) out.push((M.clubs.length > 1 ? "First with " : "All with ") + "the " + esc(M.clubs[0][0]));
    if (k > 4) out.push("Initials " + initials(M.name)); return out;
  }
  function initials(n) { return n.replace(/\b(Jr|Sr|II|III|IV)\.?$/, "").trim().split(/[\s-]+/).filter(function (w) { return w !== w.toLowerCase(); }).map(function (w) { return /^[A-Z]\.[A-Z]/.test(w) ? w : w[0].toUpperCase() + "."; }).join(" "); }
  function badge(s) { s = s.replace(/[. ]/g, ""); return s.length > 3 ? s.slice(0, 2) : s; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function opens() { var k = guesses.length; return k === 3 && M.clubs.length === 1 ? "his initials" : OPEN[k]; }
  function rows() {
    return guesses.map(function (g, k) {
      if (g < 0) return '<li><b>Took a clue</b></li>'; if (g === who) return '<li class="is-right"><b>' + esc(M.name) + "</b></li>"; var x = man(g), a = x.top - M.top, f = x.first - M.first;
      return '<li data-g="' + g + '"><b>' + esc(x.name) + '</b><span>Best ' + num(x.top) + (a ? a > 0 ? ", too high" : ", too low" : ", the same") + "</span><span>" + (f ? "Started " + season(x.first) + (f > 0 ? ", too late" : ", too early") : "Started the same year") + "</span></li>";
    }).reverse().join("");
  }
  function panel() {
    var left = TRIES - guesses.length;
    play.innerHTML = '<form class="cc-form" autocomplete="off"><label for="cc-in">Whose career is this?</label><div class="cc-box"><input id="cc-in" type="text" role="combobox" aria-expanded="false" aria-controls="cc-list" aria-autocomplete="list" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="Type a name"><ul id="cc-list" role="listbox" aria-label="Players" hidden></ul></div></form>'
      + '<div class="cc-left"><span class="cc-pips" aria-hidden="true">' + Array(TRIES + 1).join("<i></i>") + '</span><span class="cc-count"></span></div><p class="cc-say" role="status"></p><ul class="cc-clues"></ul><button type="button" class="cc-dark cc-skip"></button><ol class="cc-rows" reversed aria-label="Your guesses"></ol>';
    var box = play.querySelector("#cc-in"), list = play.querySelector("#cc-list"), found = [], at = -1;
    function close() { list.hidden = true; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); at = -1; }
    function mark() { [].forEach.call(list.children, function (o, i) { o.setAttribute("aria-selected", String(i === at)); }); if (at >= 0) { box.setAttribute("aria-activedescendant", "cc-o" + at); list.children[at].scrollIntoView({ block: "nearest" }); } }
    box.oninput = function () {
      var q = flat(box.value).split(" ").filter(Boolean); if (q.join("").length < 2) { close(); return; }
      found = names.filter(function (o) { var w = o.t.split(" "); return guesses.indexOf(o.i) < 0 && q.every(function (s) { return w.some(function (x) { return x.indexOf(s) === 0; }); }); }).sort(function (a, b) { return b.max - a.max; }).slice(0, 6);
      list.innerHTML = found.map(function (o, i) { var m = man(o.i); return '<li role="option" id="cc-o' + i + '" data-i="' + o.i + '" aria-selected="false"><b>' + esc(m.name) + "</b><span>" + season(m.first) + (m.last > m.first ? " to " + season(m.last) : "") + "</span></li>"; }).join("") || '<li class="is-none">Nobody by that name with ' + esc(C.lines[line].unit) + " in our data.</li>";
      list.hidden = false; box.setAttribute("aria-expanded", "true"); at = found.length ? 0 : -1; mark();
    };
    box.onkeydown = function (e) { if (list.hidden) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (found.length) { at = (at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length; mark(); } } else if (e.key === "Escape") close(); };
    box.onfocus = function () { if (innerWidth < 900) setTimeout(top, 60); };
    play.querySelector("form").onsubmit = function (e) { e.preventDefault(); if (!list.hidden && found[at]) guess(found[at].i); else if (box.value) say("Pick a name from the list."); };
    list.onmousedown = function (e) { e.preventDefault(); }; list.onclick = function (e) { var o = e.target.closest("[data-i]"); if (o) guess(+o.dataset.i); };
    box.onblur = close; play.querySelector(".cc-skip").onclick = function () { guess(-1); }; panel.close = close; tell();
  }
  function tell() {
    var k = guesses.length, left = TRIES - k; play.querySelectorAll(".cc-pips i").forEach(function (p, i) { p.className = i < k ? "is-out" : ""; });
    play.querySelector(".cc-count").textContent = left === 1 ? "Last guess" : left + " guesses left"; play.querySelector(".cc-clues").innerHTML = clues().map(function (c, i) { return "<li" + (i && i === clues().length - 1 && fresh ? ' class="is-new"' : "") + ">" + c + "</li>"; }).join("");
    var s = play.querySelector(".cc-skip"); s.hidden = left < 2; s.textContent = "Use a guess to see " + (opens() || ""); play.querySelector(".cc-rows").innerHTML = rows();
  }
  function say(t) { var p = play.querySelector(".cc-say"); if (p) p.textContent = t; }
  function keep() { var st = load(); st.p = st.p || {}; if (done) delete st.p[id]; else { st.p[id] = guesses.map(function (g) { return g < 0 ? "-" : tag(g); }); Object.keys(st.p).slice(0, -6).forEach(function (k) { delete st.p[k]; }); } save(st); }
  function open(list) { return (list || []).map(function (t) { if (t === "-") return -1; for (var i = 0; i < D.rows.length; i++) if (tag(i) === t && D.rows[i][3][line]) return i; return -1; }); }
  function guess(i) {
    if (done || !live || root.classList.contains("is-rolling")) return; guesses.push(i); fresh = true; hush(); panel.close();
    if (i === who || guesses.length >= TRIES) { finish(i === who ? guesses.length : TRIES + 1); return; }
    keep(); play.querySelector("#cc-in").value = ""; draw(); tell(); sound(i < 0 ? "click" : "rim"); if (i >= 0) { roll(700, "#cc-clip2", false); var x = man(i); say("Not " + x.name + ". The " + (C.sport === "nhl" ? "red" : "gold") + " line is that career."); } else say("One clue more."); fresh = false; if (i < 0) play.querySelector("#cc-in").focus({ preventScroll: true });
  }
  function top() { var y = root.getBoundingClientRect().top - 76; if (Math.abs(y) > 8) window.scrollBy({ top: y, behavior: motion ? "smooth" : "auto" }); }
  function start() {
    var b = document.getElementById("start-btn"); if (b) b.disabled = true;
    get().then(function () {
      send("start"); guesses = open((load().p || {})[id]); live = true; root.classList.add("is-live"); draw(); panel(); top(); sound("whistle");
      roll(1900, "#cc-clip", true, function () { if (innerWidth >= 900 && matchMedia("(hover: hover)").matches) { var f = play.querySelector("#cc-in"); if (f) f.focus({ preventScroll: true }); } });
    }, function () { if (b) b.disabled = false; var p = play.querySelector(".cc-err") || play.appendChild(document.createElement("p")); p.className = "cc-err"; p.setAttribute("role", "status"); p.textContent = "The career did not load. Check your connection and try again."; });
  }
  function finish(r) {
    done = r; keep(); send("finish"); var st = load(); st.d = st.d || {}; st.d[id] = [r].concat(guesses.map(function (g) { return g < 0 ? "-" : tag(g); }));
    if (isToday) { st.c = st.c || [0, 0, 0, 0, 0, 0, 0]; st.c[r - 1]++; st.run = r <= TRIES ? (st.last === NOW - 1 ? (st.run || 0) + 1 : 1) : 0; st.last = NOW; } save(st);
    root.classList.add(r <= TRIES ? "is-right" : "is-missed"); draw(); play.innerHTML = '<p class="cc-wait" role="status">' + (r <= TRIES ? "Yes." : "Out of guesses.") + "</p>"; top(); sound(r <= TRIES ? "correct" : "wrong");
    roll(1700, "#cc-clip", true, function () { end(true); });
  }
  function end(focus) {
    live = true; root.classList.add("is-live", "is-done", done <= TRIES ? "is-right" : "is-missed"); draw(); fresh = false;
    if (isToday && window.EBKDay) EBKDay.mark("cc", C.sport, done < 3 ? 5 : 7 - done);
    var st = load(), i = M.v.indexOf(M.top), y = M.first + i, club = M.clubs.filter(function (c) { return c[1] < i + .5; }).pop(), moved = M.clubs.some(function (c) { return c[1] > i - .5 && c[1] < i + .5 && i; });
    var h = '<div class="cc-end"><div class="cc-man"><span class="cc-face">' + (M.photo ? '<img src="' + esc(window.EBKD && EBKD.img ? EBKD.img(M.photo, 320) : M.photo) + '" alt="" decoding="async" onerror="this.remove()">' : "") + "<i>" + esc(badge(initials(M.name))) + '</i></span><div><p class="cc-sum">' + esc(title) + '</p><h2 tabindex="-1"' + (M.name.split(/[\s-]/).some(function (x) { return x.length > 9; }) ? ' class="is-long"' : "") + ">" + esc(M.name) + "</h2></div></div>"
      + '<p class="cc-lead"><b>' + (done > TRIES ? "Nobody’s idea of an easy one." : done === 1 ? "From the line alone." : "You got it in " + done + ".") + "</b> His best: " + unit(M.top) + " in " + season(y) + (moved ? "" : ", with the " + esc(club[0])) + ".</p>";
    if (vs) h += '<p class="cc-lead"><b>' + (done === vs ? "Level with your friend." : done < vs ? "You beat your friend." : "Your friend wins this one.") + "</b> They " + took(vs) + ".</p>";
    h += '<p class="cc-acts"><button type="button" class="ga-go cc-share">' + (vs ? "Send yours back" : "Challenge a friend") + '</button><button type="button" class="cc-dark cc-more">Another career</button></p><p class="cc-note" role="status"></p>' + (isToday && window.EBKDay ? EBKDay.after("cc", C.sport, focus) : "");
    if (isToday && st.c) { var all = st.c.reduce(function (n, x) { return n + x; }, 0), big = Math.max.apply(0, st.c); if (all > 1) h += '<table class="cc-bars"><caption>Your ' + all + " days" + (st.run > 1 ? ", " + st.run + " right in a row" : "") + "</caption><tbody>" + st.c.map(function (n, k) { return '<tr><th scope="row">' + (k > 5 ? "Missed" : k + 1) + '</th><td><i style="width:' + (n / big * 100) + '%"' + (k === done - 1 ? ' class="is-now"' : "") + "></i>" + n + "</td></tr>"; }).join("") + "</tbody></table>"; }
    h += '<ul class="cc-clues"><li>' + esc(M.pos) + ", " + season(M.first) + " to " + season(M.last) + "</li><li>" + esc(M.clubs.map(function (c) { return c[0]; }).join(", ")) + "</li></ul>"; if (guesses.some(function (g) { return g !== who; })) h += '<ol class="cc-rows" reversed aria-label="Your guesses">' + rows() + "</ol>";
    h += '<p class="cc-links">' + (extra || !isToday ? '<a href="' + PATH + '">Today’s career</a>' : "") + (!extra && +id > 1 ? '<a href="?b=' + (+id - 1) + '#cc">' + (isToday ? "Yesterday’s career" : "The day before") + "</a>" : "") + C.other.map(function (o) { return '<a href="/' + o[0] + '/career-curve">' + o[1] + "</a>"; }).join("") + "</p></div>";
    play.innerHTML = h; play.querySelector(".cc-share").onclick = share; play.querySelector(".cc-more").onclick = function () { var d = load().d || {}, n = 1; while (n < C.spare && d["p" + n]) n++; location.href = "?b=p" + n + "#cc"; }; if (focus) play.querySelector("h2").focus({ preventScroll: true });
  }
  // the line itself in block letters: a friend can start guessing in the chat
  function blocks() { return M.v.map(function (v) { return v === null ? "·" : "▁▂▃▄▅▆▇█"[Math.min(7, Math.floor(Math.max(0, v) / M.top * 7.999))]; }).join(""); }
  function share() {
    send("share"); var note = play.querySelector(".cc-note"), text = C.name + " Career Curve" + (extra ? "" : " No. " + id) + ": " + (done > TRIES ? "X" : done) + "/6\n" + blocks() + "\n" + cap(C.lines[line].unit) + ", best " + num(M.top) + ". Whose career is it?\n" + HERE + "?b=" + id + "&vs=" + pack(id, done) + "&utm_source=challenge";
    function no() { note.textContent = "Copying is blocked here. The address of this page works too."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { note.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }

  root.addEventListener("click", function (e) { if (e.target.closest("#start-btn")) start(); });
  ground.addEventListener("pointermove", read); ground.addEventListener("pointerdown", read); ground.addEventListener("pointerleave", hush);
  root.addEventListener("pointerover", function (e) { var li = e.target.closest(".cc-rows [data-g]"); svg.querySelectorAll(".h").forEach(function (h) { h.classList.toggle("is-lit", !!li && h.dataset.g === li.dataset.g); }); });
  var W0 = 0; if (window.ResizeObserver) new ResizeObserver(function () { if (ground.clientWidth !== W0 && !root.classList.contains("is-rolling")) { W0 = ground.clientWidth; draw(); } }).observe(ground); draw();

  /* ---------- the way in ---------- */
  var st0 = load(), mine = (st0.d || {})[id], half = (st0.p || {})[id];
  if (mine) get().then(function () { done = mine[0]; guesses = open(mine.slice(1)); if (done <= TRIES) guesses[guesses.length - 1] = who; end(false); }, function () {});
  else {
    var h = play.querySelector("h2"), p = play.querySelector("p"), b = document.getElementById("start-btn");
    if (vs) { h.textContent = "Your friend sent you a career"; p.textContent = "They " + took(vs) + ". Same line, same six guesses."; b.textContent = "Draw the line"; }
    else if (half && half.length) { h.textContent = "You are halfway"; p.textContent = half.length + (half.length > 1 ? " guesses" : " guess") + " used. The clues are still there."; b.textContent = "Carry on"; }
    else if (!isToday) { h.textContent = title; p.textContent = extra ? "Not a daily one, so nothing rides on it. Same rules, another line." : "An older day. It does not touch your days in a row."; b.textContent = "Draw the line"; }
  }
  if (location.hash === "#cc" && root.scrollIntoView) root.scrollIntoView();
})();
