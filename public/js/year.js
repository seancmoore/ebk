/* EBK · Name the year (/name-the-year and /<sport>/name-the-year): a bookcase with one yearbook for every season, and a blank page beside it. The leaders of one hidden
   season are written on the page one at a time. Take a book: too early or too late, and the books on the wrong side go back into the shadow and the next clue is written.
   The right book comes off the shelf and shows its cover. Six clues at most (four in college football and the Premier League, which have few seasons); the last one is the champion. Conf (#ny-conf) and the league files
   (/data/name-the-year/<league>.json, packed so nobody reads them by accident) come from tools/build_year.cjs. ?d=<day>&vs=<code> opens a friend's four, ?p=<code> on a league page the one year a friend
   just played there, with the same clues.
   Saved: ebk_year { d: { day: { league: guesses } }, f: { league: [years, clues used, missed] } } */
(function () {
  "use strict";
  var root = document.getElementById("ny"), conf = document.getElementById("ny-conf"); if (!root || !conf) return;
  var C = JSON.parse(conf.textContent), KEY = "ebk_year", MAX = C.max || 6, motion = document.documentElement.classList.contains("motion-on"), $ = function (s) { return root.querySelector(s); };
  var page = $(".ny-page"), say = $(".ny-say"), bar = $(".ny-bar"), shelf = $(".ny-shelf"), cover = $(".ny-cover"), box = $(".ny-case"), tabs = [].slice.call(root.querySelectorAll(".ny-tabs button"));
  var LG = C.free ? [C.free] : ["nfl", "nba", "mlb", "nhl"], NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Premier League" };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function sound(n) { try { window.EBKS && EBKS.play(n); } catch (x) {} }
  function lower() { return NAME[l].replace("College f", "college f"); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function today() { var d = window.EBKDaily ? EBKDaily.etDate() : new Date().toISOString().slice(0, 10); return Math.max(0, Math.round((Date.parse(d) - Date.parse(C.base)) / 864e5)); }
  // the four results (0 not played, 1 to 6 clues, 7 missed) as a short code tied to its day
  function sum(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1296; return ("0" + h.toString(36)).slice(-2); }
  function pack(d, r) { var v = parseInt("1" + r.join(""), 8).toString(36); return v + sum(d + "-" + v); }
  function unpack(d, c) { var v = String(c || "").slice(0, -2), b = /^[a-z0-9]{5}$/.test(c || "") && sum(d + "-" + v) === c.slice(-2) ? parseInt(v, 36).toString(8) : ""; return /^1[0-7]{4}$/.test(b) && b !== "10000" ? b.slice(1).split("").map(Number) : null; }

  var ask = new URLSearchParams(location.search), NOW = today(), asked = /^\d{1,4}$/.test(ask.get("d") || "") ? +ask.get("d") : -1, DAY = !C.free && asked >= 0 && asked <= NOW ? asked : NOW, vs = !C.free && DAY === asked ? unpack(DAY, ask.get("vs")) : null;
  // free play: one year with its clues and the result as a short code: place on the shelf, which clues, clues used
  function packOne(j, z, r) { var m = 0; z.i.forEach(function (i) { m += Math.pow(2, i); }); var v = ((Object.keys(j.c).sort().indexOf(z.y) * 512 + m) * 8 + r).toString(36); return v + sum(C.free + "-" + v); }
  function unpackOne(c) { var v = String(c || "").slice(0, -2); if (!/^[a-z0-9]{3,7}$/.test(c || "") || sum(C.free + "-" + v) !== c.slice(-2)) return null; v = parseInt(v, 36); var r = v % 8, m = Math.floor(v / 8) % 512, i = [], k; for (k = 0; k < 9; k++) if (m >> k & 1) i.push(k); return r && i.length === MAX - 1 && (r === 7 || r <= MAX) ? { y: Math.floor(v / 4096), i: i, r: r } : null; }
  var pal = C.free ? unpackOne(ask.get("p")) : null, sent = pal;
  function theirs(j) { var p = sent, y = Object.keys(j.c).sort()[p.y]; sent = null; if (!y || p.i[p.i.length - 1] >= j.c[y].length) { pal = null; return null; } went = pal.year = y; return { y: y, i: p.i, c: p.i.map(function (i) { return j.c[y][i]; }).concat([j.w[y]]) }; }
  var got = {}, l = LG[0], live = false, free = null, queue = [], turn = 0, puz = null, went = null;
  function file(k) { return got[k] = got[k] || fetch("/data/name-the-year/" + k + ".json?v=" + C.v[k]).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { return JSON.parse(decodeURIComponent(escape(atob(j.p)))); }).catch(function (e) { delete got[k]; throw e; }); }
  // every day's puzzle: [year, [which clues]]; the champion closes it
  function daily(j) { var d = j.d[DAY % j.d.length]; return { y: d[0], c: d[1].map(function (i) { return j.c[d[0]][i]; }).concat([j.w[d[0]]]) }; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[k]; a[k] = t; } return a; }
  // free play: any year but the one of today's four, five of its clues, still hardest first
  function deal(j) { if (!queue.length) { var no = j.d.length ? j.d[NOW % j.d.length][0] : ""; queue = shuffle(Object.keys(j.c).filter(function (y) { return y !== no && (!went || y !== went); })); } var y = went = queue.pop(), n = j.c[y].map(function (x, i) { return i; }), men = {}, all = shuffle(n), five = all.filter(function (i) { var m = j.c[y][i][0], old = men[m]; men[m] = 1; return !old; }), five = five.concat(all.filter(function (i) { return five.indexOf(i) < 0; })).slice(0, MAX - 1).sort(function (a, b) { return a - b; }); return { y: y, i: five, c: five.map(function (i) { return j.c[y][i]; }).concat([j.w[y]]) }; }

  function mine(k) { return C.free ? free || [] : ((load().d || {})[DAY] || {})[k] || []; }
  // a run of guesses [years] against the year: 0 = still open, 1 to 6 = clues used, 7 = missed. The year itself is stored last, as "=2007" or "x2007"
  function result(g) { var z = g[g.length - 1] || ""; return z[0] === "=" ? g.length : z[0] === "x" ? 7 : 0; }
  function results() { return LG.map(function (k) { return result(mine(k)); }); }
  function key(y) { return parseInt(y, 10); }
  function words(r) { return r === 7 ? "missed it" : "in " + r; }

  /* ---------- the page and the shelf ---------- */
  function line(c, fresh) { return '<li class="is-on' + (fresh ? " is-new" : "") + '"><b>' + esc(c[1]) + "</b><p><strong" + (c[0].length > 23 ? ' class="is-long"' : "") + ">" + esc(c[0]) + "</strong><span>" + esc(c[2]) + "</span></p></li>"; }
  function draw(fresh) {
    var g = mine(l), r = result(g), shown = !puz ? 0 : r ? MAX : g.length + 1, h = "";
    for (var i = 0; i < MAX; i++) h += i < shown ? line(puz.c[i], fresh === true && (r ? i >= g.length : i === shown - 1)) : "<li></li>";
    page.innerHTML = h; tabs.forEach(function (t) { var s = result(mine(t.dataset.l)); t.setAttribute("aria-pressed", t.dataset.l === l ? "true" : "false"); t.innerHTML = "<b>" + NAME[t.dataset.l] + "</b><span>" + (s === 7 ? "missed" : s ? words(s) : "open") + "</span>"; t.classList.toggle("is-done", s > 0); });
  }
  function books(list) { return list.map(function (y) { return '<button type="button" data-y="' + y + '" aria-label="' + y + '">' + (y.length > 4 ? y.slice(2) : y) + "</button>"; }).join(""); }
  function shade() {
    var g = mine(l), r = result(g), lo = -1, hi = 9999, y = puz && key(puz.y); g.forEach(function (x) { var k = key(x.replace(/^[=x]/, "")); if (!puz) return; if (k < y) lo = Math.max(lo, k); else if (k > y) hi = Math.min(hi, k); });
    [].forEach.call(shelf.children, function (b) { var k = key(b.dataset.y), out = k <= lo || k >= hi, miss = g.indexOf(b.dataset.y) >= 0; b.classList.toggle("is-out", out && !miss); b.classList.toggle("is-miss", miss); b.setAttribute("aria-disabled", out || !live || r ? "true" : "false"); b.setAttribute("aria-label", b.dataset.y + (miss ? ", you tried it" : out ? ", ruled out" : "")); });
    root.classList.toggle("is-live", live && !r); root.classList.toggle("is-over", !!r); return shelf.querySelectorAll('[aria-disabled="false"]').length;
  }
  function shut() { cover.hidden = true; cover.innerHTML = ""; shelf.hidden = false; }
  function open(r) { cover.innerHTML = '<div class="ny-book" data-l="' + l + '"><p>' + NAME[l] + "</p><b>" + esc(puz.y) + "</b><span>" + (r === 7 ? "Got away" : r === 1 ? "Named on the first clue" : "Named in " + r) + '</span></div><p class="ny-see"><a href="/' + l + '/leaders">Every ' + lower() + " leader by year</a></p>"; shelf.hidden = true; cover.hidden = false; }
  function btn(c, t, two) { return '<button type="button" class="ga-go ' + c + (two ? " jn-second" : "") + '">' + t + "</button>"; }

  function status(first) {
    var g = mine(l), r = result(g), i = LG.indexOf(l), f = C.free ? (pal && puz && pal.year === puz.y ? pal.r : 0) : vs ? vs[i] : 0, h = "", b = "";
    if (r) {
      h = "<b>" + (r === 7 ? "It was " + esc(puz.y) + ". That one got away." : r === 1 ? esc(puz.y) + " on the first clue. Show-off." : esc(puz.y) + ", named in " + r + ".") + "</b> " + (f ? "Your friend " + (f === 7 ? "missed it" : "needed " + f) + (f === r ? ", same as you." : f > r ? ", so this one is yours." : ", so this one is theirs.") : "");
      if (C.free) { var s = (load().f || {})[l] || [1, r, 0]; if (s[0] > 1) h += (f ? " " : "") + s[0] + " years so far, " + (s[1] / s[0]).toFixed(1) + " clues on average."; b = btn("ny-next", "Another year") + btn("ny-send", f ? "Send yours back" : "Send this one to a friend", true) + '<a class="ga-go jn-second" href="/name-the-year">Today’s four</a>'; }
      else { var all = results(), left = LG.filter(function (k, n) { return !all[n]; }); if (!left.length) { var t = all.reduce(function (a, x) { return a + x; }, 0), v = vs && vs.indexOf(0) < 0 ? vs.reduce(function (a, x) { return a + x; }, 0) : 0; h += "All four: " + t + " clues." + (v ? " Your friend: " + v + "." : ""); } b = (left.length ? btn("ny-next", "Next: the " + NAME[left[0]] + (left[0] === "mlb" ? " year" : "")) : "") + btn("ny-send", vs ? "Send yours back" : "Send it to a friend", left.length > 0) + (DAY !== NOW && !left.length ? '<a class="ga-go jn-second" href="/name-the-year">Today’s four</a>' : ""); }
    } else if (!live) { h = g.length ? "You have used " + g.length + (g.length === 1 ? " clue" : " clues") + " on this one." : vs && vs.some(Boolean) ? "Your friend: " + LG.map(function (k, n) { return vs[n] ? NAME[k] + " " + words(vs[n]) : ""; }).filter(Boolean).join(", ") + "." : C.free ? (pal ? "Your friend " + (pal.r === 7 ? "missed this one" : "named this one in " + pal.r) + ". Same clues for you." : "One hidden year. Fewer clues is better.") : "One hidden year in each league. Play all four, or only yours."; b = '<button type="button" class="ga-go" id="start-btn">' + (g.length ? "Go on" : "Show the first clue") + "</button>"; }
    else if (!g.length) h = "Which year was it? Take its book.";
    else { var n = first, y = g[g.length - 1], late = key(y) > key(puz.y); h = "<b>Not " + esc(y) + ". It was " + (late ? "earlier" : "later") + ".</b> " + (n === 1 ? "One book is left." : g.length === MAX - 1 ? "Last clue: who won it all." : n + " books left, here is another clue."); }
    say.innerHTML = h; bar.innerHTML = b;
  }
  function show(fresh) { var r; draw(fresh); if (r = result(mine(l))) { if (puz) open(r); } else shut(); status(shade()); }

  function top() { var r = box.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) scrollTo({ top: Math.max(0, r.top + scrollY - 8), behavior: motion ? "smooth" : "auto" }); }
  // league k is on the desk; go = the visitor asked for its first clue
  function pick(k, go) {
    l = k; if (go) live = true; var had = mine(k).length, want = k;
    return file(k).then(function (j) { if (l !== want) return; shelf.dataset.l = k; shelf.innerHTML = books(Object.keys(j.c).sort()); puz = C.free ? (free && puz) || (sent && theirs(j)) || deal(j) : daily(j); if (C.free && !free) free = []; var r = result(mine(k)); if (!live && !r) { var p = puz; puz = null; show(); puz = p; } else { show(go && !had && !r); if (go && !r && !had) send("start"); } }, function () { if (l === want) say.textContent = "The books did not load. Check your connection and try again."; });
  }
  function put(g) { if (C.free) { free = g; return; } var s = load(); s.d = s.d || {}; (s.d[DAY] = s.d[DAY] || {})[l] = g; save(s); }
  function take(b) {
    if (!live || !puz || b.getAttribute("aria-disabled") === "true") return; var y = b.dataset.y, g = mine(l).slice(), hit = y === puz.y; g.push(hit ? "=" + y : y);
    if (!hit && g.length === MAX) g[MAX - 1] = "x" + puz.y; put(g); var r = result(g);
    if (!r) { sound("thunk"); show(true); near(b); return; }
    send("finish"); sound(hit ? "correct" : "whistle"); if (C.free) { var s = load(), f = (s.f = s.f || {})[l] || [0, 0, 0]; s.f[l] = [f[0] + 1, f[1] + Math.min(r, MAX + 1), f[2] + (r === 7 ? 1 : 0)]; save(s); }
    var it = shelf.querySelector('[data-y="' + puz.y + '"]'), was = l; draw(true); shade(); it.classList.add("is-hit"); say.innerHTML = ""; setTimeout(function () { if (l !== was || !result(mine(l))) return; open(r); status(); var n = bar.querySelector("button"); if (n) n.focus({ preventScroll: true }); if (innerWidth < 900) top(); }, motion ? 620 : 0);
  }
  // the keyboard stays on the shelf: the nearest book that is still in play
  function near(b) { var a = [].slice.call(shelf.children), i = a.indexOf(b), n = a.filter(function (x) { return x.getAttribute("aria-disabled") === "false"; }).sort(function (x, y) { return Math.abs(a.indexOf(x) - i) - Math.abs(a.indexOf(y) - i); })[0]; if (n) n.focus({ preventScroll: true }); }
  function next() { if (C.free) { free = null; puz = null; pick(l, true).then(top); return; } var all = results(), k = LG.filter(function (x, n) { return !all[n]; })[0]; if (k) pick(k, true).then(top); }
  function share() {
    if (C.free) { file(l).then(function (j) { var r = result(free || []); if (!r) return; send("share"); give("One hidden " + lower() + " season, named by its leaders. " + (r === 7 ? "It got away from me." : "I needed " + r + (r === 1 ? " clue." : " clues.")) + "\n" + marks(r) + "\nSame clues for you: " + location.origin + "/" + l + "/name-the-year?p=" + packOne(j, puz, r) + "&utm_source=challenge"); }); return; }
    var all = results(), n = all.filter(Boolean).length; send("share");
    var text = "Name the year: one hidden season in each league, fewest clues wins.\n" + LG.map(function (k, i) { return all[i] ? NAME[k] + " " + marks(all[i]) + "\n" : ""; }).join("") + (n > 1 ? "Can you name them faster? " : "Can you name it faster? ") + location.origin + "/name-the-year?d=" + DAY + "&vs=" + pack(DAY, all) + "&utm_source=challenge";
    give(text);
  }
  function marks(r) { return r === 7 ? new Array(MAX + 1).join("⬜") : new Array(r).join("⬜") + "🟨"; }
  function give(text) {
    function said(t) { say.insertAdjacentHTML("beforeend", ' <span class="ny-said"></span>'); say.lastChild.textContent = t; }
    function copy() { try { navigator.clipboard.writeText(text).then(function () { said("Copied. Paste it in the group chat."); }, function () { said("Copying did not work here."); }); } catch (e) { said("Copying did not work here."); } }
    var old = say.querySelector(".ny-said"); if (old) old.remove(); if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
  }

  root.addEventListener("click", function (e) {
    var t = e.target.closest("button"); if (!t) return;
    if (t.dataset.y) { if (live) take(t); else if (!result(mine(l))) { var b = $("#start-btn"); if (b) b.focus({ preventScroll: true }); } } else if (t.dataset.l) pick(t.dataset.l, live); else if (t.id === "start-btn") { t.disabled = true; pick(l, true).then(function () { t.disabled = false; if (innerWidth < 900) top(); }); } else if (t.classList.contains("ny-next")) next(); else if (t.classList.contains("ny-send")) share();
  });
  shelf.addEventListener("keydown", function (e) {
    var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); var a = [].slice.call(shelf.children), i = a.indexOf(document.activeElement);
    if (Math.abs(d) === 9) { var at = a[i], x = at.offsetLeft, y = at.offsetTop, s = d > 0 ? 1 : -1, row = a.filter(function (b) { return Math.abs(b.offsetLeft - x) < 6 && (b.offsetTop - y) * s > 20; }), n = s > 0 ? row[0] : row[row.length - 1]; if (n) n.focus(); } else if (a[i + d]) a[i + d].focus();
  });
  // before the start: what is done, a friend's four; a league that is finished shows its page
  if (C.free) status(); else { var all0 = results(), first = LG.filter(function (k, n) { return !all0[n]; })[0]; if (all0.some(Boolean)) { if (first) { l = first; if (first === LG[0]) { draw(); status(); } else pick(first, false); } else pick(LG[0], false); } else { draw(); status(); } }
  box.addEventListener("pointerover", function () { file(l).catch(function () {}); }, { once: true });
})();
