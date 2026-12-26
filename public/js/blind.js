/* EBK · Blind resume (/blind-resume and /<sport>/blind-resume): two real seasons on two resume sheets, the names under black tape. Take one and the tape comes off: the
   name drops in, the photo is clipped on, your sheet gets the stamp. There is no right answer; the game counts how often you passed on the bigger name (the man with
   more seasons like it). Conf (#br-conf) and pairs (/data/blind-resume/<file>.json) come from tools/build_blind.cjs; names are packed there so nobody reads them by
   accident. ?d=<day>&vs=<code> opens a friend's five. Saved: ebk_blind { d: { day: picks }, n: seen, s: passed on } */
(function () {
  "use strict";
  var root = document.getElementById("br"), conf = document.getElementById("br-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_blind", motion = document.documentElement.classList.contains("motion-on"), $ = function (s) { return root.querySelector(s); };
  var sheets = [].slice.call(root.querySelectorAll(".br-sheet")), say = $(".br-say"), bar = $(".br-bar"), tabs = $(".br-tabs"), endBox = $(".br-end"), desk = $(".br-desk");
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(0, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5)); }
  // five picks (1 = took the bigger name) as a short code tied to its day
  function sum(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return ("0" + h.toString(36)).slice(-2); }
  function pack(d, p) { var v = parseInt("1" + p, 2).toString(36); return v + sum(d + "-" + v); }
  function unpack(d, c) { var v = String(c || "").slice(0, -2), b = parseInt(v, 36).toString(2); return /^[a-z0-9]{3,4}$/.test(c || "") && sum(d + "-" + v) === c.slice(-2) && /^1[01]{5}$/.test(b) ? b.slice(1) : null; }

  var ask = new URLSearchParams(location.search), NOW = today(), asked = /^\d{1,4}$/.test(ask.get("d") || "") ? +ask.get("d") : -1, DAY = !C.free && asked >= 0 && asked <= NOW ? asked : NOW, vs = DAY === asked ? unpack(DAY, ask.get("vs")) : null;
  var data = null, five = [], at = -1, picks = "", names = [], open = false, busy = false;
  function file(f, v) { return fetch("/data/blind-resume/" + f + ".json?v=" + v).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  // a league's free play also gets its pairs from the days that are over
  function get() { return data = data || Promise.all([file(C.file, C.v), C.free && NOW > 0 ? file("daily", C.old) : null]).then(function (a) { if (a[1]) a[1].d.slice(0, NOW).forEach(function (d) { d.forEach(function (x) { if (C.jobs[x[0]]) a[0].p.push(x); }); }); return a[0]; }).catch(function (e) { data = null; throw e; }); }
  function read(x) { return JSON.parse(decodeURIComponent(escape(atob(x[6])))); }   // [bigger name, other], each [name, season, club, photo]
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function last(n) { return n.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, "").split(" ").slice(1).join(" ") || n; }

  /* ---------- the sheets ---------- */
  function num(v, how) { return how === 3 ? v.toFixed(3).replace(/^0/, "") : how === 9 ? (v > 0 ? "+" : "") + v : how ? v.toFixed(how) : v.toLocaleString("en-US"); }
  function side(i) { return five[at][1] ? 1 - i : i; }   // which man lies on sheet i: 0 = the bigger name
  function lay() {
    var x = five[at], J = C.jobs[x[0]]; names = read(x); open = false;
    sheets.forEach(function (s, i) {
      var me = x[2 + side(i)], he = x[2 + 1 - side(i)]; s.className = "br-sheet" + (motion ? " is-dealt" : ""); s.style.setProperty("--i", i); s.querySelector(".br-job").textContent = J.job;
      s.querySelector(".br-name").innerHTML = '<i class="br-tape"></i>'; s.querySelector(".br-from").textContent = "Name withheld"; s.querySelector(".br-pic").innerHTML = "";
      s.querySelector(".br-rows").innerHTML = J.rows.map(function (r, n) { var better = r[2] && (r[2] > 0 ? me[n] > he[n] : me[n] < he[n]); return "<div" + (better ? ' class="is-up"' : "") + "><dd>" + num(me[n], r[1]) + "</dd><dt>" + esc(r[0]) + "</dt></div>"; }).join("");
      var b = s.querySelector(".br-take"); b.disabled = false; b.hidden = false; b.textContent = "Take this one"; b.setAttribute("aria-label", "Take season " + (i ? "B" : "A"));
    });
    tab(); bar.innerHTML = ""; say.textContent = "Which season would you take?";
  }
  // a long name gets smaller, and a very long one takes the narrower face, so that no name breaks inside a word
  function fit(n) {
    var b = n.querySelector("b"), z = parseFloat(getComputedStyle(n).fontSize), i, long; b.className = "br-n"; b.style.fontSize = "";
    function over() { return b.scrollWidth > n.clientWidth || b.offsetHeight > n.clientHeight + 2; }
    for (i = z; over(); i -= 1) { if (i < 16 && !long) { long = true; b.className = "br-n is-long"; i = 20; } if (i < 11) break; b.style.fontSize = i + "px"; }
  }
  function tab() { tabs.innerHTML = C.free ? "<b>" + (at + 1) + "</b> looked at" : five.map(function (x, i) { return '<i class="' + (i < picks.length ? "is-done" : i === at ? "is-now" : "") + '"></i>'; }).join("") + "<span>" + (at + 1) + " of " + five.length + "</span>"; }
  function take(i) {
    if (open || at < 0) return; open = true; var x = five[at], J = C.jobs[x[0]], big = side(i) === 0, me = names[side(i)], he = names[1 - side(i)]; picks += big ? "1" : "0"; sound("thunk");
    sheets.forEach(function (s, k) {
      var m = names[side(k)], b = s.querySelector(".br-take"), nm = s.querySelector(".br-name"); s.classList.remove("is-dealt"); s.classList.add("is-open", k === i ? "is-mine" : "is-left"); b.disabled = true; b.hidden = true;
      nm.innerHTML = '<i class="br-tape" aria-hidden="true"></i><b class="br-n">' + esc(m[0]) + "</b>"; fit(nm); s.querySelector(".br-from").textContent = m[1] + " " + m[2];
      if (m[3]) { var im = new Image(); im.alt = ""; im.decoding = "async"; im.onerror = function () { im.remove(); }; im.src = m[3]; s.querySelector(".br-pic").appendChild(im); }
    });
    var st = load(); if (C.free || !(st.d || {})[DAY]) { st.n = (st.n || 0) + 1; if (!big) st.s = (st.s || 0) + 1; } if (!C.free && picks.length === 5) (st.d = st.d || {})[DAY] = picks; save(st);
    tab(); var end = at === five.length - 1;
    say.innerHTML = "<b>" + (big ? "You took " + esc(me[0]) + " over " + esc(he[0]) + "." : "You passed on " + esc(he[0]) + " for " + esc(me[0]) + ".") + "</b> " + esc(J.say.charAt(0).toUpperCase() + J.say.slice(1)).replace(/\d{4}-\d\d/, '<span class="br-nb">$&</span>') + ": " + esc(last(names[0][0]) === last(names[1][0]) ? names[0][0] : last(names[0][0])) + " " + x[4] + ", " + esc(last(names[0][0]) === last(names[1][0]) ? names[1][0] : last(names[1][0])) + " " + x[5] + "." + (vs ? " Your friend took " + esc(last(names[vs[at] === "1" ? 0 : 1][0])) + "." : "");
    bar.innerHTML = '<button type="button" class="ga-go br-next">' + (end ? (C.free ? "See how you did" : "See your five") : "Next two") + "</button>" + (C.free && at > 1 ? '<button type="button" class="ga-go jn-second br-stop">That is enough</button>' : ""); bar.querySelector("button").focus({ preventScroll: true });
    if (innerWidth < 761) { var r = bar.getBoundingClientRect(); if (r.bottom > innerHeight - 8) scrollBy({ top: r.bottom - innerHeight + 16, behavior: motion ? "smooth" : "auto" }); }
  }
  function top() { var r = desk.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) scrollTo({ top: Math.max(0, r.top + scrollY - 10), behavior: motion ? "smooth" : "auto" }); }
  function next() { if (at === five.length - 1) { finish(); return; } at++; lay(); top(); sheets[0].querySelector(".br-take").focus({ preventScroll: true }); }

  /* ---------- the end ---------- */
  function finish() {
    var n = picks.length, k = picks.split("0").length - 1, st = load(), same = vs ? picks.split("").filter(function (c, i) { return c === vs[i]; }).length : 0; root.classList.add("is-over"); at = -1; send("finish"); sound("whistle"); sheets.forEach(function (s) { s.hidden = true; }); bar.innerHTML = ""; say.textContent = "";
    var h = '<h2 tabindex="-1">' + (k ? "You passed on the bigger name " + (k === n ? (n > 1 ? "all " + n + " times" : "") : k + (k === 1 ? " time" : " times") + " of " + n) : "You found the bigger name every time") + "</h2>";
    if (vs) h += "<p><b>You and your friend agreed on " + same + " of 5.</b> " + (same === 5 ? "Run a team together." : same > 2 ? "Close enough to argue about the rest." : "Do not run a team together.") + "</p>";
    h += '<ul class="br-list">' + picks.split("").map(function (c, i) { var m = read(five[i]), me = m[c === "1" ? 0 : 1], he = m[c === "1" ? 1 : 0]; return "<li" + (c === "1" ? "" : ' class="is-pass"') + "><b>" + esc(me[0]) + " <small>" + esc(me[1]) + "</small></b><span>over " + esc(he[0]) + " <small>" + esc(he[1]) + "</small></span></li>"; }).join("") + "</ul>";
    if (st.n > n) h += "<p>In all, you have passed on the bigger name " + st.s + " of " + st.n + " times.</p>";
    h += '<p class="br-acts">' + (C.free ? '<button type="button" class="ga-go br-again">Two more</button><a class="ga-go jn-second" href="/blind-resume">Today’s five</a>' : '<button type="button" class="ga-go br-send">' + (vs ? "Send yours back" : "Send these five to a friend") + "</button>" + (DAY !== NOW ? '<a class="ga-go jn-second" href="/blind-resume">Today’s five</a>' : "")) + '</p><p class="cg-said" role="status"></p>';
    if (!C.free) h += '<p class="br-more">No names, no limit: ' + ["nfl", "nba", "mlb", "nhl"].map(function (l) { return '<a href="/' + l + '/blind-resume">' + l.toUpperCase() + "</a>"; }).join("") + "</p>";
    endBox.innerHTML = h; endBox.hidden = false; endBox.querySelector("h2").focus({ preventScroll: true }); top();
  }
  function share() {
    var said = endBox.querySelector(".cg-said"), k = picks.split("0").length - 1; send("share");
    var text = "Blind resume: five pairs of real seasons, no names. " + (k ? "I passed on the bigger name " + k + (k === 1 ? " time" : " times") + " of 5." : "I found the bigger name every time.") + "\n" + picks.replace(/1/g, "🟨").replace(/0/g, "⬜") + "\nWho would you take? " + location.origin + "/blind-resume?d=" + DAY + "&vs=" + pack(DAY, picks) + "&utm_source=challenge";
    function no() { said.textContent = "Copying did not work here."; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { said.textContent = "Copied. Paste it in the group chat."; }, no); } catch (e) { no(); } }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }
  function begin() {
    if (busy) return; busy = true; var b = $("#start-btn"); if (b) b.disabled = true;
    get().then(function (j) {
      five = C.free ? shuffle(j.p.slice()) : j.d[DAY % j.d.length]; at = 0; picks = ""; busy = false; root.classList.remove("is-over"); root.classList.add("is-live"); endBox.hidden = true; sheets.forEach(function (s) { s.hidden = false; }); send("start"); lay(); top(); sheets[0].querySelector(".br-take").focus({ preventScroll: true });
    }, function () { busy = false; if (b) b.disabled = false; say.textContent = "The sheets did not load. Check your connection and try again."; });
  }
  root.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) return;
    if (t.id === "start-btn" || t.classList.contains("br-again")) begin(); else if (t.classList.contains("br-take")) take(sheets.indexOf(t.closest(".br-sheet"))); else if (t.classList.contains("br-next")) next(); else if (t.classList.contains("br-stop")) finish(); else if (t.classList.contains("br-send")) share();
  });
  root.addEventListener("keydown", function (e) { if (at < 0 || open || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === "ArrowLeft") { e.preventDefault(); sheets[0].querySelector(".br-take").focus(); } else if (e.key === "ArrowRight") { e.preventDefault(); sheets[1].querySelector(".br-take").focus(); } });
  // before the start: a friend's five, or today's five already done
  var done = (load().d || {})[DAY], b0 = $("#start-btn"); if (vs) say.textContent = "A friend has been through these five. See where you two agree."; else if (!C.free && done) { say.textContent = "You have done today’s five: passed on the bigger name " + (done.split("0").length - 1) + " of 5. A new five tomorrow."; if (b0) b0.textContent = "Go again"; }
  if (b0) b0.addEventListener("pointerover", function () { get().catch(function () {}); }, { once: true });
})();
