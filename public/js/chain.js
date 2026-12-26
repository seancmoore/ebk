/* EBK · Teammate chain (/teammate-chain and /<sport>/teammate-chain): two men from different years, and a gold chain to close between them. Name a teammate of the last man
   and his medal is hung on with a link; name somebody who never shared a club and a season with him and the link opens and he drops off. When the last man was a teammate of
   the goal the chain closes by itself. Conf (#tc-conf) and the league files (/data/teammate-chain/<league>.json) come from tools/build_chain.cjs.
   ?d=<day>&vs=<code> (or ?p=<pair>&vs=) opens a friend's pair. Saved: ebk_chain { d: { key: [links, misses, helps] }, x: { key: 1 } seen the answer, r: a run half done } */
(function () {
  "use strict";
  var root = document.getElementById("tc"), conf = document.getElementById("tc-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_chain", MAX = 9, motion = document.documentElement.classList.contains("motion-on"), $ = function (s) { return root.querySelector(s); };
  var run = $(".tc-run"), head = $(".tc-top"), say = $(".tc-say"), bar = $(".tc-bar"), endBox = $(".tc-end"), LINK = $(".tc-link").outerHTML;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function many(n, w) { return n + " " + w + (n === 1 ? "" : w === "miss" ? "es" : "s"); }
  function flat(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").replace(/ø/g, "o").replace(/[^a-z0-9]+/g, " ").trim(); }
  function last(n) { return n.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").split(" ").slice(1).join(" ") || n; }

  /* ---------- which pair ---------- */
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(0, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5)); }
  var ask = new URLSearchParams(location.search), N = C.n.length, NOW = C.free ? 0 : today(), want = ask.get(C.free ? "p" : "d"), asked = /^\d{1,4}$/.test(want || "") ? +want : -1, at, lg, key, vs = null;
  if (C.free ? !(asked < N && C.n[asked]) : asked > NOW) asked = -1;
  function open(n) { at = n; lg = C.free || C.week[(n % N) % 7]; key = (C.free || "d") + n; }
  // the first pair of this league not done yet, best known first; when all are done, the next one round
  function fresh(not) { var st = load(), i, k; for (i = 1; i <= N; i++) { k = ((not === undefined ? -1 : not) + i) % N; if (C.n[k] && !(st.d || {})[C.free + k] && !(st.x || {})[C.free + k]) return k; } for (i = 1; i < N; i++) if (C.n[(not + i) % N]) return (not + i) % N; return 0; }
  open(asked >= 0 ? asked : C.free ? fresh() : NOW);
  function pair(n) { return JSON.parse(decodeURIComponent(escape(atob(C.n[n % N])))); }   // [from, to, fewest links]
  // links, misses and helps as a short code tied to its pair
  function sum(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return ("0" + h.toString(36)).slice(-2); }
  function pack(k, r) { var v = ((r[0] * 8 + Math.min(r[2], 7)) * 32 + Math.min(r[1], 31)).toString(36); return v + sum(k + "-" + v); }
  function unpack(k, c) { c = String(c || ""); var v = c.slice(0, -2), n = parseInt(v, 36); if (!/^[a-z0-9]{4,5}$/.test(c) || sum(k + "-" + v) !== c.slice(-2)) return null; var r = [n >> 8, n & 31, (n >> 5) & 7]; return r[0] >= 2 && r[0] <= MAX ? r : null; }
  if (asked >= 0) vs = unpack(key, ask.get("vs"));

  /* ---------- the men ---------- */
  var D = null, got = {}, chain = [], goal = 0, best = 0, way = [], miss = 0, help = 0, live = false, busy = false, by = null, far = null, sure = false;
  function get() { var l = lg; return got[l] = got[l] || fetch("/data/teammate-chain/" + l + ".json?v=" + C.v[l]).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { got[l] = null; throw e; }); }
  function lab(y) { return lg === "nba" || lg === "nhl" ? y - 1 + "-" + String(y).slice(2) : String(y); }
  function span(a, b) { return '<span class="tc-nb">' + lab(a) + (a === b ? "" : " to " + lab(b)) + "</span>"; }
  function club(c, y) { var k = D.c[c]; if (typeof k === "string") return k; for (var i = 0; i < k[1].length; i++) if (y <= k[1][i][0]) return k[1][i][1]; return k[0]; }
  function stays(i) { var s = D.m[i][1], o = []; for (var k = 0; k < s.length; k += 3) o.push([s[k], s[k + 1] + 1900, s[k + 1] + 1900 + s[k + 2]]); return o; }
  function years(i) { var s = stays(i), a = 9999, b = 0; s.forEach(function (x) { a = Math.min(a, x[1]); b = Math.max(b, x[2]); }); return span(a, b); }
  function clubs(i) { var o = [], w = {}; stays(i).forEach(function (s) { var n = club(s[0], s[2]); if (!w[n]) { w[n] = 1; o.push(n); } }); return o.length > 4 ? o.slice(0, 3).join(", ") + " and " + (o.length - 3) + " more" : o.join(", "); }
  function alone(i, y) { return stays(i).filter(function (s) { return s[1] <= y && y <= s[2]; }).length < 2; }
  // what two men shared: [club, first season, last season, sure to have met], the longest first
  function shared(a, b) {
    var o = [], B = stays(b);
    stays(a).forEach(function (s) { B.forEach(function (t) { var f = Math.max(s[1], t[1]), e = Math.min(s[2], t[2]), y, ok = false; if (s[0] !== t[0] || f > e) return; for (y = f; y <= e; y++) if (alone(a, y) || alone(b, y)) ok = true; o.push([s[0], f, e, ok]); }); });
    return o.sort(function (p, q) { return q[3] - p[3] || q[2] - q[1] - (p[2] - p[1]); });
  }
  function firm(a, b) { return shared(a, b).some(function (s) { return s[3]; }); }
  function mates(i) {
    if (!by) { by = {}; D.m.forEach(function (m, n) { stays(n).forEach(function (s) { for (var y = s[1]; y <= s[2]; y++) (by[s[0] + "-" + y] = by[s[0] + "-" + y] || []).push(n); }); }); }
    var w = {}, o = []; stays(i).forEach(function (s) { for (var y = s[1]; y <= s[2]; y++) by[s[0] + "-" + y].forEach(function (n) { if (n !== i && !w[n]) { w[n] = 1; o.push(n); } }); }); return o;
  }
  // a man on a shortest way from here to the goal, the best known one; walked once from the goal
  function guide(from) {
    var q, d, near; if (!far) { far = {}; far[goal] = 0; q = [goal]; for (d = 1; q.length && far[from] === undefined; d++) { var next = []; q.forEach(function (a) { mates(a).forEach(function (b) { if (far[b] === undefined && firm(a, b)) { far[b] = d; next.push(b); } }); }); q = next; } }
    near = mates(from).filter(function (n) { return far[n] !== undefined && n !== goal && chain.indexOf(n) < 0 && firm(from, n); }); d = Math.min.apply(null, near.map(function (n) { return far[n]; }));
    return near.filter(function (n) { return far[n] === d; }).sort(function (a, b) { return a - b; })[0];
  }

  /* ---------- the chain ---------- */
  function pic(i) { return '<i class="tc-pic">' + (i >= 0 && D && D.m[i][2] ? '<img alt="" decoding="async" src="' + esc(D.h[+D.m[i][2].split(":")[0]] + D.m[i][2].split(":").slice(1).join(":")) + '">' : "") + "</i>"; }
  function man(i, cls) { return '<li class="tc-man' + (cls ? " " + cls : "") + '">' + pic(i) + "<p><b>" + esc(D.m[i][0]) + "</b><span>" + esc(clubs(i)) + ", " + years(i) + "</span></p></li>"; }
  function link(a, b, cls) { var s = shared(a, b)[0]; return '<li class="tc-tie' + (cls ? " " + cls : "") + '">' + LINK + "<p>" + esc(club(s[0], s[1])) + ", " + span(s[1], s[2]) + "</p></li>"; }
  function hung(list, shut, fresh) { return list.map(function (i, n) { var c = fresh === n ? "is-new" : ""; return (n ? link(list[n - 1], i, c) : "") + man(i, (c + (shut && n === list.length - 1 ? " is-goal is-shut" : "")).trim()); }).join(""); }
  function img() { run.querySelectorAll("img").forEach(function (m) { m.onerror = function () { m.remove(); }; }); }
  function top() { var l = pair(at); head.innerHTML = "<b>" + (C.free ? lg.toUpperCase() : (at === NOW ? "Today: " : "Pair " + (at + 1) + ": ") + lg.toUpperCase()) + "</b><span>" + (live ? many(chain.length - 1, "link") + ", " + many(miss, "miss") + ". " : "") + "Can be done in " + l[2] + "</span>"; }
  function draw(fresh) {
    run.innerHTML = hung(chain, false, fresh) + '<li class="tc-gap">' + LINK + '<form class="cc-form" autocomplete="off"><label for="tc-in">A teammate of ' + esc(D.m[chain[chain.length - 1]][0]) + '</label><div class="cc-box"><input id="tc-in" type="text" role="combobox" aria-expanded="false" aria-controls="tc-list" aria-autocomplete="list" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="Type a name"><ul id="tc-list" role="listbox" aria-label="Players" hidden></ul></div></form></li>' + man(goal, "is-goal");
    img(); field(); top(); sure = false;
    bar.innerHTML = '<button type="button" class="tc-b tc-undo"' + (chain.length < 2 ? " disabled" : "") + '>Take off the last man</button><button type="button" class="tc-b tc-help">Show me one man</button><button type="button" class="tc-b tc-stop">Give up</button>';
  }
  function field() {
    var box = $("#tc-in"), list = $("#tc-list"), found = [], on = -1;
    function close() { list.hidden = true; box.setAttribute("aria-expanded", "false"); box.removeAttribute("aria-activedescendant"); on = -1; }
    function mark() { list.querySelectorAll("[data-i]").forEach(function (o, i) { o.setAttribute("aria-selected", i === on ? "true" : "false"); }); if (on >= 0) box.setAttribute("aria-activedescendant", "tc-o" + on); }
    box.oninput = function () {
      var q = flat(box.value).split(" ").filter(Boolean), i; if (q.join("").length < 2) { close(); return; }
      if (!D.low) D.low = D.m.map(function (m) { return " " + flat(m[0]); });
      for (found = [], i = 0; i < D.m.length && found.length < 5; i++) if (q.every(function (s) { return D.low[i].indexOf(" " + s) >= 0; })) found.push(i);
      list.innerHTML = found.map(function (o, n) { return '<li role="option" id="tc-o' + n + '" data-i="' + o + '" aria-selected="false"><b>' + esc(D.m[o][0]) + "</b><span>" + esc(clubs(o)) + ", " + years(o) + "</span></li>"; }).join("") || '<li class="is-none">Nobody by that name in our data. It costs nothing.</li>';
      list.hidden = false; box.setAttribute("aria-expanded", "true"); on = found.length ? 0 : -1; mark();
    };
    box.onkeydown = function (e) { if (list.hidden) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (found.length) { on = (on + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length; mark(); } } else if (e.key === "Escape") close(); };
    box.onfocus = function () { if (innerWidth < 900) setTimeout(see, 60); };
    box.onblur = close; list.onmousedown = function (e) { e.preventDefault(); }; list.onclick = function (e) { var o = e.target.closest("[data-i]"); if (o) add(+o.dataset.i); };
    $(".tc-gap form").onsubmit = function (e) { e.preventDefault(); if (!list.hidden && found[on] !== undefined) add(found[on]); else if (box.value) say.textContent = "Pick a name from the list."; };
  }
  // on a phone the last man goes to the top of the screen, so the field and its list stay above the keyboard
  function see() { var m = run.querySelectorAll(".tc-man")[chain.length - 1]; if (!m) return; var r = m.getBoundingClientRect(), g = $(".tc-gap").getBoundingClientRect(); if (innerWidth < 900 ? Math.abs(r.top - 10) > 60 : g.bottom + 200 > innerHeight || g.top < 60) scrollTo({ top: Math.max(0, r.top + scrollY - (innerWidth < 900 ? 10 : 110)), behavior: motion ? "smooth" : "auto" }); }
  function keep() { var st = load(); st.r = { k: key, v: C.v[lg], c: chain, m: miss, h: help }; save(st); }

  function add(i, given) {
    if (!live || busy) return; var from = chain[chain.length - 1], box = $("#tc-in");
    if (i === goal && !shared(from, goal).length) { box.value = ""; box.oninput(); say.textContent = last(D.m[from][0]) + " and " + last(D.m[i][0]) + " were never teammates in our data. You need somebody in between."; return; }
    if (chain.indexOf(i) >= 0) { box.value = ""; box.oninput(); say.textContent = D.m[i][0] + " is already on the chain."; return; }
    if (!shared(from, i).length) { drop(i, from); return; }
    chain.push(i); if (shared(i, goal).length) { shut(); return; }
    if (chain.length >= MAX) { chain.pop(); say.textContent = "That chain is long enough. Take a man off and try another way."; return; }
    keep(); draw(chain.length - 1); sound("thunk"); say.innerHTML = (given ? "Here is one: " : "") + "<b>" + esc(D.m[i][0]) + "</b> is on the chain. Who played with him?"; $("#tc-in").focus({ preventScroll: true }); see();
  }
  // no shared season: his medal hangs for a moment, the link opens and he falls off
  function drop(i, from) {
    miss++; keep(); draw(); sound("rim"); say.innerHTML = "<b>No shared season.</b> " + esc(D.m[i][0]) + ": " + stays(i).slice(0, 5).map(function (s) { return esc(club(s[0], s[1])) + " " + span(s[1], s[2]); }).join(", ") + (stays(i).length > 5 ? " and more" : "") + ".";
    if (motion) { var g = document.createElement("div"); g.className = "tc-fall"; g.setAttribute("aria-hidden", "true"); g.innerHTML = pic(i) + "<b>" + esc(D.m[i][0]) + "</b>"; $(".tc-gap").appendChild(g); var m = g.querySelector("img"); if (m) m.onerror = function () { m.remove(); }; setTimeout(function () { g.remove(); }, 900); }
    $("#tc-in").focus({ preventScroll: true });
  }

  /* ---------- the end ---------- */
  function days(st) { var n = 0, k = at; if (C.free || at !== NOW) return 0; while (k >= 0 && (st.d || {})["d" + k] && st.d["d" + k][0]) { n++; k--; } return n; }
  function less(a, b) { return a[0] - b[0] || a[2] - b[2] || a[1] - b[1]; }   // fewer links, then fewer helps, then fewer misses
  function words(r) { return many(r[0], "link") + (r[1] ? ", " + many(r[1], "miss") : ", no misses") + (r[2] ? ", " + many(r[2], "man").replace("mans", "men") + " shown" : ""); }
  function shut() {
    var L = chain.length, r = [L, miss, help], st = load(), old = (st.d || {})[key]; live = false; root.classList.remove("is-live"); chain.push(goal);
    if (!(st.x || {})[key] && (!old || !old[0] || less(r, old) < 0)) (st.d = st.d || {})[key] = r; delete st.r; save(st);
    run.innerHTML = hung(chain, true, L - 1); img(); run.classList.add("is-shut"); run.querySelectorAll("li").forEach(function (e, i) { e.style.setProperty("--i", i); }); top(); say.textContent = ""; bar.innerHTML = ""; send("finish"); sound(L === best ? "best" : "swish");
    var h = '<h2 tabindex="-1">' + (L === best ? "Linked in " + L + ", as short as it gets" : '<span class="tc-nb">Linked in ' + L + ".</span> It can be done in " + best) + "</h2><p>" + words(r) + ".</p>";
    if (vs) { var c = less(r, vs); h += "<p><b>Your friend: " + words(vs) + ".</b> " + (c < 0 ? "You win." : c > 0 ? "This one goes to your friend." : "Dead level.") + "</p>"; }
    var row = days(st); if (row > 1) h += "<p>" + row + " days in a row.</p>";
    tail(h, r);
  }
  function tail(h, r) {
    h += '<p class="tc-acts">' + (r ? '<button type="button" class="ga-go tc-send">' + (vs ? "Send yours back" : "Send this pair to a friend") + "</button>" : "") + (r && (r[0] > best || r[2]) ? '<button type="button" class="ga-go jn-second tc-again">' + (r[0] > best ? "Try for " + best : "Try without help") + "</button>" : "") + (C.free ? '<button type="button" class="ga-go ' + (r ? "jn-second " : "") + 'tc-next">Next pair</button>' : at !== NOW ? '<a class="ga-go jn-second" href="/teammate-chain">Today’s pair</a>' : "") + (r && r[0] > best ? '<button type="button" class="tc-b tc-way-b">Show a chain of ' + best + "</button>" : "") + '</p><p class="cg-said" role="status"></p>';
    h += '<p class="tc-more">' + (C.free ? '<a href="/teammate-chain">Today’s pair</a>' : "More pairs: " + ["nfl", "nba", "mlb", "nhl"].map(function (l) { return '<a href="/' + l + '/teammate-chain">' + l.toUpperCase() + "</a>"; }).join("")) + "</p>";
    endBox.innerHTML = h; endBox.hidden = false; endBox.R = r; endBox.querySelector("h2").focus({ preventScroll: true }); var b = endBox.getBoundingClientRect(); if (b.bottom > innerHeight || b.top < 0) scrollTo({ top: Math.max(0, Math.min(b.top + scrollY - 80, b.bottom + scrollY - innerHeight + 16)), behavior: motion ? "smooth" : "auto" });
  }
  function seen() { var st = load(); (st.x = st.x || {})[key] = 1; delete st.r; save(st); }
  function show() { run.innerHTML = hung([chain[0]].concat(way, goal), true); img(); run.classList.add("is-shut"); }
  function quit() { live = false; root.classList.remove("is-live"); seen(); show(); chain = [chain[0]]; top(); say.textContent = ""; bar.innerHTML = ""; send("finish"); sound("whistle"); tail('<h2 tabindex="-1">Here is a chain of ' + best + "</h2><p>" + (C.free ? "Better luck with the next pair." : "A new pair tomorrow.") + "</p>", null); }
  function share() {
    var said = endBox.querySelector(".cg-said"), p = pair(at), r = endBox.R, ball = { nfl: "🏈", nba: "🏀", mlb: "⚾", nhl: "🏒" }[lg]; send("share");
    var text = "Teammate chain: " + p[0] + " to " + p[1] + ". I linked them in " + words(r) + (r[0] === best ? ". It cannot be done shorter." : " (it can be done in " + best + ").") + "\n" + ball + Array(r[0] + 1).join("🔗") + ball + "\nYour turn: " + location.origin + (C.free ? "/" + lg : "") + "/teammate-chain?" + (C.free ? "p=" : "d=") + at + "&vs=" + pack(key, r) + "&utm_source=challenge";
    function no() { said.textContent = "Copying did not work here."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }

  /* ---------- the start ---------- */
  function begin(again) {
    if (busy) return; busy = true; var b = $("#start-btn"); if (b) b.disabled = true;
    get().then(function (j) {
      var x, st = load(), r = st.r; busy = false; D = j; by = far = null; x = C.free ? j.f[at] : j.d[at % N]; goal = x[1]; best = x[2]; way = x.slice(3); chain = [x[0]]; miss = help = 0; live = true;
      if (!again && r && r.k === key && r.v === C.v[lg]) { chain = r.c; miss = r.m; help = r.h; } else send("start");
      root.classList.add("is-live"); run.classList.remove("is-shut"); endBox.hidden = true; draw(); say.textContent = "Name somebody who was his teammate, in any season."; $("#tc-in").focus({ preventScroll: true }); see();
    }, function () { busy = false; if (b) b.disabled = false; say.textContent = "The players did not load. Check your connection and try again."; });
  }
  // before the start: the two names, and what is known about this pair already
  function wait() {
    var p = pair(at), st = load(), r = (st.d || {})[key], m = run.querySelectorAll(".tc-man b"), b; run.classList.remove("is-shut"); m[0].textContent = p[0]; m[m.length - 1].textContent = p[1]; $(".tc-gap p").textContent = "Who links them?"; top();
    b = $("#start-btn"); if (st.r && st.r.k === key && st.r.v === C.v[lg] && st.r.c.length > 1) { b.textContent = "Carry on"; say.textContent = "Your chain has " + many(st.r.c.length - 1, "link") + " so far."; } else if (vs) say.textContent = "Your friend linked them in " + words(vs) + ". Your turn."; else if (r && r[0]) { say.textContent = "You linked these two in " + words(r) + "." + (C.free ? "" : " A new pair tomorrow."); b.textContent = "Go again"; }
    b.addEventListener("pointerover", function () { get().catch(function () {}); }, { once: true });
  }
  root.addEventListener("click", function (e) {
    var t = e.target.closest("button"), i; if (!t) return; var c = t.classList;
    if (t.id === "start-btn") begin(); else if (c.contains("tc-again")) begin(true); else if (c.contains("tc-send")) share();
    else if (c.contains("tc-next")) { vs = null; open(fresh(at)); begin(true); }
    else if (c.contains("tc-way-b")) { seen(); show(); t.remove(); endBox.querySelector(".cg-said").textContent = "This is a chain of " + best + "."; var a = $(".tc-again"); if (a) a.remove(); a = run.getBoundingClientRect(); if (a.top < 0) scrollTo({ top: a.top + scrollY - 70, behavior: motion ? "smooth" : "auto" }); }
    else if (c.contains("tc-undo")) { chain.pop(); keep(); draw(); sound("click"); say.textContent = "Off he comes. Another way?"; $("#tc-in").focus({ preventScroll: true }); see(); }
    else if (c.contains("tc-help")) { i = guide(chain[chain.length - 1]); if (i === undefined || chain.length >= MAX - 1) { say.textContent = "No way on from here. Take the last man off."; return; } help++; add(i, true); }
    else if (c.contains("tc-stop")) { if (sure) quit(); else { sure = true; t.textContent = "Sure? Show a chain"; } }
  });
  wait();
})();
