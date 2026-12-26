/* EBK · the answer room (/<sport>/player-grid/answers): a past day's board with every right name in every square.
   ?date=YYYY-MM-DD picks the day (yesterday without it), ?b=4821-m a board of /unlimited; #1 to #9 picks the square. The rules and the boards are
   grid-engine.js, so a name is here exactly when the game would have taken it. Today's board stays shut. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), SPORT = document.body.dataset.sport, LEAGUE = window[SPORT.toUpperCase()], E = EBKGrid(SPORT, LEAGUE);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), num = (n) => n.toLocaleString("en-US");
  const moves = () => (window.EBKMotion ? !!EBKMotion.on : !document.documentElement.classList.contains("motion-off")) && !document.hidden;
  const step = E.stepDay, long = E.longDay;
  const FIRST = 48;                       // names on the sheet before "Show all"
  const day = $("#ga-day"), board = $("#ga-board"), sheet = $("#ga-sheet"), older = $("#ga-older"), newer = $("#ga-newer");
  let date = "", free = "", B = null, cells = [], at = -1;

  const mark = (label) => { const m = /^(.*?) \((.*)\)$/.exec(label); return m ? "<b>" + esc(m[1]) + "</b><span>" + esc(m[2]) + "</span>" : "<b>" + esc(label) + "</b>"; };
  const head = (c, k) => `<div class="ga-h ga-${k}">` + (c.type === "team" ? `<img src="${esc(LEAGUE.logo(c.key))}" alt="" width="44" height="44" onerror="this.remove()">` : "") + mark(c.label) + "</div>";
  const years = (p) => p.min === p.max ? season(p.min) : season(p.min) + " to " + season(p.max);
  const season = (y) => SPORT === "nfl" || SPORT === "mlb" ? y : y - 1 + "-" + String(y % 100).padStart(2, "0");   // the others are kept by the year they end
  function left() {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()), g = (t) => +p.find((x) => x.type === t).value;
    const m = 1440 - ((g("hour") % 24) * 60 + g("minute")); return (m >= 60 ? Math.floor(m / 60) + "h " : "") + (m % 60) + "m";
  }

  // a board of /unlimited: yours to look at once you finished it, else the way to play it comes first
  function showFree(code) {
    let cur = null; try { cur = (JSON.parse(localStorage.getItem("ebk_free_" + SPORT)) || {}).cur; } catch (e) {}
    free = code; const mine = cur && cur.code === code && cur.done ? cur : null, o = E.readCode(code); older.hidden = newer.hidden = true;
    paint((mine && E.fromKeys(mine.board)) || E.deal(code), mine, "<b>Board " + o.n + " of the unlimited grids</b>. ");
  }

  function show(d, push) {
    const b = new URLSearchParams(location.search).get("b"); if (!push && b && E.readCode(b)) return showFree(b);
    free = ""; older.hidden = newer.hidden = false;
    const today = E.etDate(), last = step(today, -1), first = E.BOARDS_FROM;
    const early = d && d >= today; date = d && /^\d{4}-\d\d-\d\d$/.test(d) && d >= first && d <= last ? d : last;
    if (push) history.pushState(null, "", date === last ? location.pathname : "?date=" + date);
    if (last < first) { day.textContent = "The first answers open at midnight ET, " + left() + " from now."; board.hidden = sheet.hidden = older.hidden = newer.hidden = true; return; }
    const mine = E.finished(date);
    older.disabled = date <= first; newer.disabled = date >= last;
    paint((mine && E.fromKeys(mine.board)) || E.board(date), mine, (early ? "Today’s names open at midnight ET, " + left() + " from now. Until then, " : "") + "<b>" + long(date) + (date === last ? ", yesterday’s board" : "") + "</b>. ");
  }

  function paint(b, mine, say) {
    B = b; cells = [];
    B.rows.forEach((r) => B.cols.forEach((c) => { const list = E.answers(r, c); list.sort((a, b) => (b.max - b.min) - (a.max - a.min) || a.name.localeCompare(b.name)); cells.push({ r, c, list, mine: mine && mine.cells ? mine.cells[cells.length] : null }); }));
    day.innerHTML = say +
      (mine ? "You filled " + mine.score + " of 9. " : "") + num(cells.reduce((a, x) => a + x.list.length, 0)) + " right answers across nine squares.";
    board.innerHTML = '<div class="ga-h ga-corner" aria-hidden="true"></div>' + B.cols.map((c) => head(c, "col")).join("") + B.rows.map((r, i) => head(r, "row") + [0, 1, 2].map((k) => card(i * 3 + k)).join("")).join("");
    [...board.querySelectorAll(".ga-c")].forEach((el, i) => {
      el.onclick = () => { open(i, true); };
      if (moves() && el.animate) el.animate([{ transform: "perspective(700px) rotateY(-180deg)", filter: "brightness(.35)" }, { transform: "perspective(700px) rotateY(-90deg)", filter: "brightness(.35)", offset: .5 }, { transform: "none", filter: "none" }], { duration: 520, delay: 90 * i, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" });
    });
    const h = +location.hash.slice(1); if (mine || (h >= 1 && h <= 9)) open(h >= 1 && h <= 9 ? h - 1 : Math.max(0, cells.findIndex((x) => !x.mine || x.mine === "dead")), false); else invite();
  }

  // not played yet: no names until a square is tapped, and the board itself to play
  function invite() {
    at = -1;
    sheet.innerHTML = `<h2>Haven’t played this one?</h2><p class="ga-n">Try it before you look. Same nine squares, nine guesses${free ? "" : ", twenty seconds each"}. Your streak and your best stay as they are.</p><a class="ga-go" id="ga-play" href="/${SPORT}/player-grid${free ? "/unlimited?b=" + free : "?day=" + date}">Play this board</a><p class="ga-n ga-or">Or tap a square to see its names.</p>`;
  }

  function card(i) {
    const x = cells[i], got = x.mine && x.mine !== "dead", n = x.list.length;
    return `<button type="button" class="ga-c${got ? " is-got" : ""}" data-i="${i}" aria-pressed="false" aria-label="${esc(x.r.label + " and " + x.c.label)}: ${num(n)} ${n === 1 ? "answer" : "answers"}${got ? ". You named " + esc(x.mine.name) : ""}"><b>${num(n)}</b><span>${n === 1 ? "answer" : "answers"}</span>${got ? `<em>${esc(x.mine.name)}</em>` : ""}</button>`;
  }

  function open(i, tapped) {
    at = i; const x = cells[i], got = x.mine && x.mine !== "dead" ? x.mine.pid : null, n = x.list.length;
    [...board.querySelectorAll(".ga-c")].forEach((el, k) => el.setAttribute("aria-pressed", String(k === i)));
    const pair = x.r.type === "team" && x.c.type === "team" && document.body.dataset.both ? "/" + SPORT + "/both/" + [x.r.label, x.c.label].sort((a, b) => a.localeCompare(b)).map((n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-")).join("-") : "";
    sheet.innerHTML = `<h2>${esc(x.r.label)} <i>and</i> ${esc(x.c.label)}</h2><p class="ga-n">${n === 1 ? "One name fits." : num(n) + " names fit, longest careers first."}${got ? " You said " + esc(x.mine.name) + "." : ""}</p>` +
      (n > 12 ? '<label class="ga-find"><span>Would your guy have counted?</span><input id="ga-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type a name"></label><p class="ga-say" id="ga-say" role="status"></p>' : "") +
      '<ul class="ga-list" id="ga-list"></ul><button type="button" class="ga-all" id="ga-all" hidden></button>' + (pair ? `<p class="ga-more"><a href="${pair}">When each of them played for both</a></p>` : "");
    const ul = $("#ga-list"), all = $("#ga-all"), q = $("#ga-q");
    const put = (list, cap) => {
      ul.innerHTML = list.slice(0, cap).map((p) => `<li${p.id === got ? ' class="is-yours"' : ""}><b>${esc(p.name)}</b><span>${esc([...p.positions].join(", "))} · ${years(p)}</span></li>`).join("");
      all.hidden = list.length <= cap; all.textContent = "Show all " + num(list.length); all.onclick = () => put(list, 1e9);
    };
    put(x.list, FIRST);
    if (q) q.oninput = () => {
      const w = E.foldW(q.value), c = E.foldC(w), say = $("#ga-say"); if (w.length < 2) { say.textContent = ""; put(x.list, FIRST); return; }
      const hit = (p) => p.nameW.includes(w) || p.nameC.includes(c) || p.altW.some((a) => a.includes(w)), list = x.list.filter(hit); put(list, FIRST);
      if (list.length) { say.textContent = list.length === 1 ? "Yes. " + list[0].name + " counts." : num(list.length) + " names match, and they all count."; return; }
      const others = E.S.R.filter(hit); say.textContent = others.length === 1 ? "No. " + others[0].name + " doesn’t fit both." : "No name like that fits this square.";
    };
    if (moves() && sheet.animate) sheet.animate([{ transform: "translateY(14px)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.8,.3,1)" });
    if (tapped) { history.replaceState(null, "", location.pathname + location.search + "#" + (i + 1)); if (matchMedia("(max-width: 980px)").matches) sheet.scrollIntoView({ behavior: moves() ? "smooth" : "auto", block: "start" }); }
  }

  older.onclick = () => { history.replaceState(null, "", location.pathname + location.search); show(step(date, -1), true); };
  newer.onclick = () => { history.replaceState(null, "", location.pathname + location.search); show(step(date, 1), true); };
  addEventListener("popstate", () => show(new URLSearchParams(location.search).get("date")));
  (function go() {
    E.load().then(() => { document.body.classList.add("ga-ready"); show(new URLSearchParams(location.search).get("date")); }, () => {
      day.innerHTML = 'The answers didn’t load. <button type="button" class="ga-all">Try again</button>'; $("button", day).onclick = () => { day.textContent = "Loading"; go(); };
    });
  })();
})();
