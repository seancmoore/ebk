/* EBK · the daily grid other sites put on their own page (/embed/<sport>, in an iframe; tools/build_embed.cjs makes the pages).
   Its board is not the site's board of the day: it is the endless board numbered with today's date (E.deal("261226-e-DAL")),
   the same for everybody, easy, no clock. ?team=DAL puts a club on it every day. So a reader who comes over still has
   the real daily grid to play, and a friend's link is an ordinary /player-grid/unlimited link.
   Nothing loads but this page until Start is pressed. Saved under ebk_embed_<sport>[_<club>] only: never the site's streak,
   best, leaderboard or rarity counts. Works with storage blocked. No cookies, no visitor id: one anonymous count per start, finish and share. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), SPORT = document.body.dataset.sport, NAME = document.body.dataset.name, HOME = "/" + SPORT + "/player-grid";
  const LEAGUE = window[SPORT.toUpperCase()], E = EBKGrid(SPORT, LEAGUE), S = E.S, today = E.etDate(), want = new URLSearchParams(location.search).get("team") || "";
  E.buildCriteria();                                   // no names yet, but the clubs and labels are there: enough to draw a saved board
  const club = S.teams.find((t) => String(t.key) === want), CODE = E.codeOf({ n: +today.slice(2).replace(/-/g, ""), level: "e", team: club ? String(club.key) : "" });
  const KEY = "ebk_embed_" + SPORT + (club ? "_" + club.key : ""), title = club ? club.label + " grid" : NAME + " grid", out = (path) => path + (path.includes("?") ? "&" : "?") + "utm_source=embed";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let G = null, cells = Array(9).fill(null), ready = false, at = null, items = [], mark = 0, fresh = null, run = 1;     // cells: null | { id, name, hs } | { x: 1, ex: name }

  const pair = (i) => [G.rows[(i / 3) | 0], G.cols[i % 3]], got = () => cells.map((c) => !!c && !c.x), score = () => got().filter(Boolean).length, left = () => cells.filter((c) => !c).length;
  const keys = () => G.rows.concat(G.cols).map((c) => c.type + ":" + c.key), say = (t, how) => { const p = $("#em-say"); p.textContent = t; p.dataset.how = how || ""; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ code: CODE, day: today, keys: keys(), cells, run, done: !left() })); } catch (e) {} };

  /* one count, no person: the page, the site it sits on, what happened */
  function count(what) {
    try {
      if (localStorage.getItem("ebk_optout")) return;
    } catch (e) {}
    let host = ""; try { host = document.referrer ? new URL(document.referrer).hostname.slice(0, 40) : ""; } catch (e) {}
    fetch("/__/firebase/init.json").then((r) => { if (!r.ok) throw 0; return r.json(); }).then((c) => fetch("https://firestore.googleapis.com/v1/projects/" + c.projectId + "/databases/(default)/documents/hits?key=" + c.apiKey, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: { p: { stringValue: "/embed/" + SPORT }, s: { stringValue: "embed" }, v: { stringValue: "" }, r: { stringValue: host }, e: { stringValue: what }, t: { integerValue: String(Date.now()) }, x: { timestampValue: new Date(Date.now() + 15552000000).toISOString() } } }),
    })).catch(() => {});
  }

  // ---- the board ----
  function head(c) {
    if (!c) return '<span class="em-cov" aria-hidden="true">?</span>';
    if (c.type === "team") return `<img src="${LEAGUE.logo(c.key)}" alt="" onerror="this.remove()" /><b>${esc(c.label)}</b>`;
    const m = /^(.*?) \((.*)\)$/.exec(c.label); return m ? `<b>${esc(m[1])}</b><i>${esc(m[2])}</i>` : `<b>${esc(c.label)}</b>`;
  }
  let shown = "";
  function draw() {
    const g = $("#em-grid"), H = (c, k) => `<div class="em-h ${k}">${head(c)}</div>`;
    let h = "<div></div>"; for (let i = 0; i < 3; i++) h += H(G && G.cols[i], "is-col");
    for (let i = 0; i < 9; i++) {
      const c = cells[i]; if (i % 3 === 0) h += H(G && G.rows[i / 3], "is-row");
      const say = G && pair(i).map((x) => x.label).join(" and "), cls = i === fresh ? " just" : "";
      if (!c) h += ready ? `<button type="button" class="em-c" data-i="${i}" aria-label="Name a player for ${esc(say)}"></button>` : '<div class="em-c is-shut"></div>';
      else if (c.x) h += `<div class="em-c is-miss${cls}" role="img" aria-label="${esc(say)}: missed${c.ex && !left() ? ", " + esc(c.ex) + " fits" : ""}"><s></s>${c.ex && !left() ? `<em>${esc(c.ex)}</em>` : ""}</div>`;
      else h += `<div class="em-c is-hit${cls}" role="img" aria-label="${esc(say)}: ${esc(c.name)}"><img class="em-ph" alt="" data-hs="${esc(c.hs || "")}" /><em>${esc(c.name)}</em>${cls ? '<u aria-hidden="true"></u>' : ""}</div>`;
    }
    g.innerHTML = h; fresh = null; if (shown !== document.body.dataset.at) { shown = document.body.dataset.at; $("#em-box").style.removeProperty("--sq"); } fit(g); requestAnimationFrame(() => fit(g));   // once more when the words under it are in
    g.querySelectorAll(".em-ph").forEach((im) => { if (window.EBKG) EBKG.face(im, EBKG.photo(im.dataset.hs, 128)); else { im.onerror = () => im.remove(); if (im.dataset.hs) im.src = window.EBKD ? EBKD.img(im.dataset.hs, 128) : im.dataset.hs; else im.remove(); } });
  }
  // a long name gets smaller, never cut; then a player goes by his last name and a club breaks where its name does
  const JOIN = /(backs|wolves|brough|mouth|ampton|field|hawks|land|manders|caneers|castle|canes)$/;
  // Okwueg-bunam: a hyphen allowed at the syllable nearest the middle
  function split(w) {
    const v = (c) => /[aeiouy\u00c0-\u017f]/i.test(c); let best = 0;
    for (let i = 3; i < w.length - 2; i++) if (!v(w[i]) && v(w[i + 1]) && Math.abs(i - w.length / 2) < Math.abs(best - w.length / 2)) best = i;
    return best ? w.slice(0, best) + "\u00ad" + w.slice(best) : w;
  }
  function fit(g) {
    room();
    g.querySelectorAll(".em-h b, .em-c em").forEach((b) => {
      const full = b.dataset.full || (b.dataset.full = b.textContent), wide = () => b.scrollWidth > b.clientWidth + 1;
      const down = () => { b.style.fontSize = ""; let f = parseFloat(getComputedStyle(b).fontSize); while (wide() && f > 12) b.style.fontSize = (f -= .5) + "px"; };
      b.textContent = full; down();
      if (wide()) { b.textContent = b.tagName === "EM" ? full.replace(/^\S+ /, "") : full.replace(JOIN, "\u00ad$1"); down(); }
      if (wide()) { b.textContent = b.textContent.replace(/[^\s-]{8,}/g, split); down(); }
      if (wide()) b.style.overflowWrap = "anywhere";
    });
  }
  // the squares give way when the words under the board need more room than was kept for them
  function room() {
    const box = $("#em-box"), c = $(".em-c"); if (!c) return;
    const over = document.documentElement.scrollHeight - innerHeight; if (over > 0) box.style.setProperty("--sq", Math.max(44, Math.floor(c.offsetHeight - over / 3)) + "px");
    document.body.classList.toggle("is-low", c.offsetHeight < 84);
  }

  // ---- start ----
  const js = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  function card(saved) {
    const half = saved && saved.cells && saved.code === CODE;
    say(half ? "Your board, as you left it. " + plural(left()) + " to go." : "Fill each square with a player who fits its row and its column. Nine guesses, no clock.");
    $("#em-do").innerHTML = `<button type="button" class="em-go" id="start-btn">${half ? "Carry on" : "Start"}</button>`;
    $("#start-btn").onclick = () => start(half);
  }
  const plural = (n) => n + (n === 1 ? " square" : " squares");
  async function start(half) {
    const b = $("#start-btn"); b.disabled = true; b.textContent = "Loading the names";
    try {
      await Promise.all([E.load(), window.EBKG || js("/js/games-v2.js?v=9ee95f36"), window.EBKQuiz || js("/js/quiz-core.js?v=4246f5ab")]);
      if (!S.R.length) throw 0;
    } catch (e) { b.disabled = false; b.textContent = "Try again"; say("The names did not load. Check the connection."); return; }
    G = (half && E.fromKeys(read().keys)) || E.deal(CODE); ready = true; document.body.dataset.at = "play";
    $("#em-do").innerHTML = ""; draw(); tell(); if (!half) count("start");
    const c = $("button.em-c"); if (c) c.focus({ preventScroll: true });
  }
  const tell = () => { $("#em-do").innerHTML = `<p class="em-n"><b>${score()}</b> filled <b>${left()}</b> to go</p>`; if (left() === 9) say("Tap a square and name a player."); };

  // ---- naming a player ----
  function open(i) {
    at = i; const [r, c] = pair(i); $("#em-pair").innerHTML = `<b>${esc(r.label)}</b> and <b>${esc(c.label)}</b>`; $("#em-msg").textContent = ""; $("#em-in").value = ""; shut(); $("#em-ask").hidden = false; $("#em-box").inert = true; $("#em-in").focus({ preventScroll: true });
  }
  function close(to) { $("#em-ask").hidden = true; $("#em-box").inert = false; const i = at; at = null; const b = document.querySelector(`button.em-c[data-i="${i}"]`) || (to && document.querySelector("button.em-c")); if (b) b.focus({ preventScroll: true }); }
  function shut() { const l = $("#em-list"), a = $("#em-in"); l.hidden = true; l.innerHTML = ""; items = []; a.setAttribute("aria-expanded", "false"); a.removeAttribute("aria-activedescendant"); }
  function light(i) { const l = [...$("#em-list").querySelectorAll("[role=option]")]; if (!l.length) return; mark = (i + l.length) % l.length; l.forEach((e, k) => e.setAttribute("aria-selected", String(k === mark))); $("#em-in").setAttribute("aria-activedescendant", "em-o" + mark); l[mark].scrollIntoView({ block: "nearest" }); }
  function search(q) {                                 // the same order as the site's grid: the name starts with it, a word starts with it, it is in there
    const w = E.foldW(q), c = E.foldC(w), tiers = [[], [], []], list = $("#em-list"); $("#em-msg").textContent = ""; if (c.length < 2) return shut();
    const tier = (nw, nc) => (nw.startsWith(w) || nc.startsWith(c) ? 0 : nw.includes(" " + w) ? 1 : nw.includes(w) || (c.length > 3 && nc.includes(c)) ? 2 : 3);
    for (const p of S.R) { let t = tier(p.nameW, p.nameC); for (let i = 0; t && i < p.altW.length; i++) t = Math.min(t, tier(p.altW[i], p.altC[i])); if (t < 3) tiers[t].push(p); if (tiers[0].length > 7) break; }
    items = tiers[0].concat(tiers[1], tiers[2]).slice(0, 8); list.hidden = false; $("#em-in").setAttribute("aria-expanded", "true"); const on = used();
    list.innerHTML = items.length ? items.map((p, i) => `<div role="option" id="em-o${i}" data-i="${i}" aria-selected="false"><b>${esc(p.name)}</b><span>${on.has(p.id) ? "On the grid" : (p.pos && p.pos !== "NA" ? p.pos + ", " : "") + (p.min === p.max ? p.min : p.min + " to " + p.max)}</span></div>`).join("") : "<p>Nobody by that name on the list. Try the last name.</p>";
    list.scrollTop = 0; if (items.length) light(0);
  }
  const used = () => new Set(cells.filter((c) => c && !c.x).map((c) => c.id));
  function guess(p) {
    if (at == null || !p) return; if (used().has(p.id)) { $("#em-msg").textContent = p.name + " is already on the grid. Pick another."; return; }
    const i = at, [r, c] = pair(i), ok = E.fits(p, r, c), all = E.answers(r, c), n = all.length;
    cells[i] = ok ? { id: p.id, name: p.name, hs: p.headshot || "" } : { x: 1, ex: "" };
    fresh = i; close(true); const next = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : null;
    if (!left()) return end(ok ? p.name + " fits. " : p.name + " doesn’t fit. ");
    draw(); tell(); save(); say(ok ? `${p.name} fits. ${n === 1 ? "Nobody else does." : n - 1 + (n === 2 ? " other name does too." : " other names do too.")}` : `${p.name} doesn’t fit that square. ${n === 1 ? "One name does." : n + " names do."}`, ok ? "good" : "bad");
    const b = (next != null && next !== String(i) && $(`button.em-c[data-i="${next}"]`)) || [...document.querySelectorAll("button.em-c")].find((x) => +x.dataset.i > i) || $("button.em-c"); if (b) b.focus({ preventScroll: true });
  }

  // ---- the end ----
  function end(first) {
    const on = used();                                 // a missed square shows the name most people would have thought of
    cells.forEach((c, i) => { if (c.x) { const [r, k] = pair(i), l = E.answers(r, k).filter((p) => !on.has(p.id)); const best = l.map((p) => [E.guess(p, r, k), p]).sort((a, b) => b[0] - a[0])[0]; if (best) { c.ex = best[1].name; on.add(best[1].id); } } });
    save(); document.body.dataset.at = "over"; draw(); over(first); count("finish"); const m = $("#em-main"); if (m) m.focus({ preventScroll: true });
  }
  function over(first) {
    const n = score(), miss = 9 - n;
    say((first || "") + (n === 9 ? "Every square filled." : miss === 1 ? "The missed square shows a name that fits." : "The missed squares show names that fit.") + (run > 1 ? ` ${run} days in a row.` : "") + " New board tomorrow.");
    $("#em-do").innerHTML = `<p class="em-score"><b>${n}</b> of 9</p><a class="em-go" id="em-main" target="_blank" rel="noopener" href="${out(HOME)}">Play today’s main ${esc(NAME)} grid</a>
      <p class="em-more"><button type="button" id="em-send">Copy for a friend</button><a target="_blank" rel="noopener" href="${out(HOME + "/answers?b=" + CODE)}#${Math.max(0, cells.findIndex((c) => c.x)) + 1}">Every name that fits</a></p>`;
    $("#em-send").onclick = send;
  }
  async function send() {
    const b = $("#em-send"); try { if (!window.EBKQuiz) await js("/js/quiz-core.js?v=4246f5ab"); } catch (e) { return say("That did not load. Try once more."); }
    const g = got(), rows = [0, 3, 6].map((i) => g.slice(i, i + 3).map((x) => (x ? "\u{1F7E9}" : "⬜")).join("")).join("\n"), link = location.origin + HOME + "/unlimited?b=" + CODE + "&vs=" + EBKQuiz.freeCode(g, keys()) + "&utm_source=embed";
    const text = `EBK ${title}, ${E.longDay(today)}\n${score()}/9\n\n${rows}\n\nSame board for you. ${score() === 9 ? "Match" : "Beat"} it:\n${link}`;
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
    if (!ok) { const t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.className = "em-off"; document.body.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch (e) {} t.remove(); }
    if (ok) { b.textContent = "Copied"; setTimeout(() => { b.textContent = "Copy for a friend"; }, 2200); count("share"); } else window.open(link, "_blank", "noopener");
  }

  // ---- wiring ----
  $("#em-t").textContent = title; $("#em-day").textContent = E.longDay(today).replace(/^\w+, /, ""); document.title = title + ", daily | EBK";
  $("#em-grid").addEventListener("click", (e) => { const b = e.target.closest("button.em-c"); if (b) open(+b.dataset.i); });
  $("#em-grid").addEventListener("keydown", (e) => {
    const b = e.target.closest("button.em-c"), step = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!b) return;
    if (step) { e.preventDefault(); for (let k = +b.dataset.i + step; k >= 0 && k < 9; k += step) { const o = $(`button.em-c[data-i="${k}"]`); if (o) { o.focus(); break; } } }
    else if (/^[a-z]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(+b.dataset.i); $("#em-in").value = e.key; }
  });
  $("#em-in").addEventListener("input", (e) => search(e.target.value));
  $("#em-in").addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); light(mark + (e.key === "ArrowDown" ? 1 : -1)); } else if (e.key === "Enter") { e.preventDefault(); guess(items[mark]); } });
  $("#em-ask").addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); close(); } else if (e.key === "Tab") { e.preventDefault(); ($("#em-in") === document.activeElement ? $("#em-x") : $("#em-in")).focus(); } });
  $("#em-list").addEventListener("click", (e) => { const o = e.target.closest("[role=option]"); if (o) guess(items[+o.dataset.i]); });
  $("#em-x").onclick = () => close();
  addEventListener("resize", () => { $("#em-box").style.removeProperty("--sq"); fit($("#em-grid")); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && E.etDate() !== today && (!ready || !left())) location.reload(); });      // left open overnight: tomorrow's board

  const s = read();
  if (s.code === CODE && s.cells && (G = E.fromKeys(s.keys))) { cells = s.cells; run = s.run || 1; }
  else if (s.done && s.day === E.stepDay(today, -1)) run = (s.run || 1) + 1;
  document.body.dataset.at = G && s.done ? "over" : "start"; draw(); if (G && s.done) over(); else card(G && s);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit($("#em-grid")));
})();
