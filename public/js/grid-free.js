/* EBK · boards without end (/<sport>/player-grid/unlimited): what the page adds to player-grid.js, which plays the game.
   The choices on the start card (club, level, clock), the one saved slot ebk_free_<sport>, the friend behind ?vs=, and the
   list of past daily boards under the game. Nothing in here reaches the streak, the best, the leaderboard or rarity counts.
     ?b=4821-m-DAL  that board (E.deal)    ?team=DAL  a fresh board with that club on it    &vs=  a friend's squares on it */
window.EBKGridFree = function (E, SPORT, LEAGUE) {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), HOME = "/" + SPORT + "/player-grid", NAME = HOME + "/unlimited", KEY = "ebk_free_" + SPORT;
  const LV = { e: "Easy", m: "Normal", h: "Hard" }, q = new URLSearchParams(location.search), asked = q.get("vs");
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} };
  const opts = Object.assign({ team: "", level: "m", clock: false }, read().o), fresh = () => 1 + Math.floor(Math.random() * 99999);
  const club = (key) => (LEAGUE.franchises.find((f) => String(f.key) === key) || {}).name;
  let now = "", card = null, friend = null;
  if (!LV[opts.level]) opts.level = "m";

  const names = (o) => [o.team ? club(o.team) : "", LV[o.level].toLowerCase()].filter(Boolean).join(", ");
  const keys = (code) => { const cur = read().cur, b = (cur && cur.code === code && E.fromKeys(cur.board)) || E.deal(code);      // a board you began stays as it was dealt, whatever the rosters do
    return b.rows.concat(b.cols).map((c) => c.type + ":" + c.key); };
  const again = (o) => E.codeOf({ n: fresh(), level: o.level, team: o.team });

  function code() {
    if (now) return now;
    const cur = read().cur, b = q.get("b"), t = q.get("team");
    if (E.readCode(b)) return now = b;
    if (cur && !cur.done && !t && E.readCode(cur.code)) return now = cur.code;
    if (t && E.readCode("1-m-" + t)) opts.team = t;
    if (opts.team && !E.readCode("1-m-" + opts.team)) opts.team = "";
    return now = again(opts);
  }

  function dress(resumed) {
    if (card) card.remove();
    if (resumed) {
      card = document.createElement("p"); card.className = "gf-pick"; card.innerHTML = '<button type="button" class="link-quiet">Drop it and pick a new board</button>'; $(".pg-info").appendChild(card);
      card.firstChild.onclick = () => { const s = read(); delete s.cur; write(s); location.href = NAME; };
      return;
    }
    const o = E.readCode(code()), list = LEAGUE.franchises.filter((f) => E.S.teams.some((t) => t.key === f.key)).sort((a, b) => a.name.localeCompare(b.name));
    card = document.createElement("div"); card.className = "gf-pick";
    card.innerHTML = (friend ? "" : `<label class="gf-club"><span>Team on the board</span><select id="gf-club"><option value="">Any team</option>${list.map((f) => `<option value="${f.key}">${f.name}</option>`).join("")}</select></label>
      <fieldset class="gf-seg"><legend>Level</legend>${Object.keys(LV).map((k) => `<label><input type="radio" name="gf-level" value="${k}"><span>${LV[k]}</span></label>`).join("")}</fieldset>
      <p class="gf-thin" id="gf-thin" role="status"></p>`) + `<label class="gf-clock"><input type="checkbox" id="gf-clock"><span>Twenty seconds a guess</span></label>`;
    $(".pg-info").appendChild(card);
    const c = $("#gf-clock"); c.checked = opts.clock; c.onchange = () => { opts.clock = c.checked; keep(); };
    if (friend) return;
    const s = $("#gf-club"), r = [...card.querySelectorAll("[name=gf-level]")], tell = () => { const n = E.deal(now).thin; $("#gf-thin").textContent = `At least ${n} ${n === 1 ? "name fits" : "names fit"} every square.`; };
    s.value = o.team; r.forEach((x) => { x.checked = x.value === o.level; });
    s.onchange = card.querySelector(".gf-seg").onchange = () => { opts.team = s.value; opts.level = r.find((x) => x.checked).value; now = E.codeOf({ n: o.n, level: opts.level, team: opts.team }); keep(); tell(); };
    tell();
  }
  const keep = () => write(Object.assign(read(), { o: opts }));

  // "Deal the next board" was the press: the next page starts by itself, once
  const GO = "ebk_free_go";
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("#over .rz-next a"); if (a) try { sessionStorage.setItem(GO, new URL(a.href).searchParams.get("b")); } catch (x) {} });
  const pressed = () => { try { const g = sessionStorage.getItem(GO); sessionStorage.removeItem(GO); return !!g && g === code(); } catch (e) { return false; } };

  return {
    opts, code, title: (c) => { const o = E.readCode(c); return "Board " + o.n + " (" + names(o) + ")"; },
    open: () => read().top || 0,
    // their squares, if the board still asks what it asked them
    friend(c) { const f = asked ? EBKQuiz.readFree(asked, keys(c)) : null; if (f && !f.stale) { f.date = c; friend = f; } return f; },
    rule: (F, stale) => (F ? `Your friend filled ${F.score} of 9 on this board. ${F.score === 9 ? "Match" : "Beat"} it: ` : stale ? "The rosters have changed since that link was sent, so this is a fresh board. " : "Boards without end. ") +
      (F ? "one" : "One") + " player per square who fits its row and its column, nine guesses. Your streak and your best stay as they are.",
    dress(resumed) { dress(resumed); if (!resumed && pressed()) setTimeout(() => { const b = $("#start-btn"); if (b) b.click(); }, 260); },
    begin() { if (card) card.remove(); card = null; if (scrollY < innerHeight) scrollTo(0, 0); history.replaceState(null, "", NAME + "?b=" + now + (friend ? "&vs=" + asked : "")); },
    line: (S) => { const o = E.readCode(now), n = Math.min(...S.rows.map((r) => Math.min(...S.cols.map((c) => E.answers(r, c).length)))); return `Board ${o.n}, ${names(o)}. At least ${n} ${n === 1 ? "name fits" : "names fit"} every square. ${opts.clock ? "Twenty seconds a guess." : "No clock, take your time."}`; },
    saved: (c) => { const cur = read().cur; return cur && cur.code === c ? cur : null; },
    save(c, play) {
      const s = read(), was = s.cur && s.cur.code === c && s.cur.done; s.cur = Object.assign({ code: c }, play); s.o = opts;
      if (play.done && !was) { s.n = (s.n || 0) + 1; s.sum = (s.sum || 0) + play.score; s.top = Math.max(s.top || 0, play.score); }
      write(s);
    },
    tally() { const s = read(); return s.n > 1 ? `${s.n} boards finished here, ${(s.sum / s.n).toFixed(1)} squares on average.` : ""; },
    next() { const o = E.readCode(now); const c = again(o); return { href: NAME + "?b=" + c, title: "Next board", cta: "Deal the next board", why: `Board ${E.readCode(c).n}, ${names(o)}` }; },
    other() { const a = document.createElement("a"); a.className = "link-quiet pg-past"; a.href = NAME; a.textContent = "Pick another team or level"; return a; },
  };
};

/* the past daily boards under the game: a small board each, with the squares you filled */
(() => {
  "use strict";
  const ul = document.getElementById("gf-days"); if (!ul) return;
  const SPORT = document.body.dataset.sport, E = EBKGrid(SPORT, window[SPORT.toUpperCase()]), HOME = "/" + SPORT + "/player-grid", today = E.etDate(), more = document.getElementById("gf-more");
  const days = [today]; for (let d = E.stepDay(today, -1); d >= E.BOARDS_FROM && days.length < 400; d = E.stepDay(d, -1)) days.push(d);
  const row = (d) => {
    const s = E.finished(d), t = d === today, got = (i) => s && s.cells && s.cells[i] && s.cells[i] !== "dead";
    return `<li${s ? ' class="is-done"' : ""}><i class="gf-mini" aria-hidden="true">${[...Array(9)].map((_, i) => `<b${got(i) ? ' class="on"' : ""}></b>`).join("")}</i><div><h3>${t ? "Today" : E.longDay(d)}</h3><p>${s ? "You filled " + s.score + " of 9" : t ? "Counts for your streak" : "Not played yet"}</p></div>` +
      `<p class="gf-do">${s ? "" : `<a class="gf-play" href="${HOME}${t ? "" : "?day=" + d}">Play<span class="g2-sr"> the board of ${E.longDay(d)}</span></a>`}${t ? (s ? `<a href="${HOME}">Your result</a>` : "") : `<a href="${HOME}/answers?date=${d}">Answers<span class="g2-sr"> of ${E.longDay(d)}</span></a>`}</p></li>`;
  };
  const put = (n) => { ul.innerHTML = days.slice(0, n).map(row).join(""); more.hidden = days.length <= n; more.textContent = "Show all " + days.length; };
  more.onclick = () => put(1e9); put(12);
})();
