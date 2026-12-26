/* EBK · name the top ten (/<sport>/leaders/<stat>). The list on the page is the answer sheet: Start hides the names, the
   years, clubs and numbers stay as clues, a right name fills every season that player has. Three misses end it.
   ?play in the address (the link people share) hides the names before anything is pressed. */
(function () {
  "use strict";
  var main = document.querySelector("main[data-ld]"), game = document.getElementById("ld-game"); if (!main || !game) return;
  var SPORT = document.body.dataset.sport, ASK = game.dataset.ask, WHAT = JSON.parse(main.dataset.ld).what, OUTS = 3;
  var rows = [].map.call(document.querySelectorAll("#ld-top li"), function (li) { var b = li.querySelector("b"); return { li: li, b: b, id: li.dataset.p, name: b.textContent, got: false }; });
  var who = rows.filter(function (r, i) { return rows.findIndex(function (q) { return q.id === r.id; }) === i; });      // one per player, however many lines he fills
  var outs = 0, on = false, said = {}, box, say, count;
  function send(e) { try { window.EBKA && EBKA.send(e); } catch (x) {} }
  function fold(s) { return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/ð/g, "d").replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function words(n) { return fold(n).replace(/ (jr|sr|ii|iii|iv)$/, "").split(" "); }
  // the whole name, or the last name with or without the start of the first ("j allen"); soccer also takes the one name a player goes by
  function fits(guess, name) {
    var g = words(guess), w = words(name), last = w.slice(1).join(" "), q = g.join(" ");
    if (ASK) return q === fold(name) || q === fold(name).replace(/ state$/, " st");      // colleges: the whole name
    if (q === w.join(" ") || q === last) return true;
    if (SPORT === "soccer" && g.length < w.length && g.join("").length > 2) return g.every(function (x) { return w.indexOf(x) >= 0; });
    return g.length > 1 && g.slice(1).join(" ") === last && w[0].indexOf(g[0]) === 0;
  }
  function hide(yes) {
    document.documentElement.classList.toggle("ld-hush", yes);
    rows.forEach(function (r) { r.b.textContent = yes && !r.got ? "Who?" : r.name; r.li.classList.toggle("is-blank", yes && !r.got); });
  }
  function found() { return who.filter(function (r) { return r.got; }).length; }
  function tally() { count.textContent = found() + " of " + who.length + " names, " + (OUTS - outs) + (OUTS - outs === 1 ? " miss" : " misses") + " left"; }
  function start() {
    outs = 0; on = true; said = {}; rows.forEach(function (r) { r.got = false; r.li.classList.remove("is-got", "is-lost"); }); hide(true); send("start");
    game.innerHTML = '<form class="ld-ask"><label for="ld-in">' + (ASK || "Name a player") + '</label><div><input id="ld-in" type="text" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="go"><button class="ga-go" type="submit">Guess</button></div></form><p class="ld-count"></p><p class="ga-say" role="status"></p><button type="button" class="ld-quit">Show me the names</button>';
    box = game.querySelector("input"); say = game.querySelector(".ga-say"); count = game.querySelector(".ld-count"); tally();
    game.querySelector("form").onsubmit = function (e) { e.preventDefault(); if (on) guess(box.value); };
    game.querySelector(".ld-quit").onclick = function () { end(); };
    box.focus({ preventScroll: true }); document.getElementById("top").scrollIntoView({ block: "start" });
  }
  function guess(text) {
    var q = fold(text); if (q.length < 2) return;
    var hit = who.filter(function (r) { return fits(text, r.name); });
    if (hit.length > 1) { say.textContent = "More than one player here goes by that. Add the first name."; return; }
    box.value = ""; box.focus({ preventScroll: true });
    if (hit.length) {
      var mine = rows.filter(function (r) { return r.id === hit[0].id; });
      if (mine[0].got) { say.textContent = hit[0].name + " is already up."; return; }
      mine.forEach(function (r) { r.got = true; r.b.textContent = r.name; r.li.classList.remove("is-blank"); r.li.classList.add("is-got"); });
      say.textContent = "Yes. " + hit[0].name + (mine.length > 1 ? ", and that fills " + mine.length + " lines." : "."); tally();
      if (found() === who.length) end();
      return;
    }
    if (said[q]) { say.textContent = "You tried that one."; return; }
    said[q] = 1; outs++; tally(); say.textContent = text.trim().slice(0, 40) + " is not in this list.";
    if (outs >= OUTS) end();
  }
  function end() {
    if (!on) return; on = false; var n = found(), all = n === who.length;
    rows.forEach(function (r) { if (!r.got) r.li.classList.add("is-lost"); }); hide(false); send("finish");
    var url = location.origin + location.pathname + "?play&utm_source=challenge", text = WHAT + ": I named " + (all ? "all " + n : n + " of " + who.length) + ". Your turn.\n" + url;
    game.innerHTML = '<p class="ld-big"></p><p class="ga-n"></p><div class="ld-acts"><button type="button" class="ga-go ld-send">Send it to a friend</button><button type="button" class="ld-quit">Go again</button><a href="/' + SPORT + '/leaders">Try another list</a></div><p class="ga-say" role="status"></p>';
    game.querySelector(".ld-big").textContent = n + " of " + who.length; game.querySelector(".ga-n").textContent = all ? "Every name. Nobody was hiding from you." : n ? "The ones that got away are marked below." : "None this time. The names are all below.";
    say = game.querySelector(".ga-say"); game.querySelector(".ld-quit").onclick = start;
    game.querySelector(".ld-send").onclick = function () {
      send("share"); var no = function () { say.textContent = "Copying is blocked here. The address of this page works too."; }, copy = function () { try { navigator.clipboard.writeText(text).then(function () { say.textContent = "Copied. Paste it anywhere."; }, no); } catch (e) { no(); } };
      if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); else copy();
    };
    game.scrollIntoView({ block: "center" });
  }
  document.getElementById("start-btn").onclick = start;
  if (/[?&]play\b/.test(location.search)) { hide(true); game.querySelector("p").textContent = "A friend sent you this one. Name as many as you can. Three misses and it is over."; document.getElementById("start-btn").textContent = "Start"; }
})();
