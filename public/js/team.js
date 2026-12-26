/* EBK · Team Study: the open book. Every player-season for a team, to filter, sort and read.
   Sport-aware via <body data-sport>; the team list, colours and shelf come from #shelf in the page (built by
   the generator from /data/team-index.json). Filtering, sorting and the columns are as they were. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  // cached Intl formatter per decimal count (toLocaleString(opts) builds a new
  // one per call, which made big table renders take seconds on phones)
  const NF = {};
  const fmt = (v, d = 0) => (v == null ? "—" : (NF[d] || (NF[d] = new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }))).format(Number(v)));

  const SPORT = document.body.dataset.sport || "nfl";
  const LEAGUE = window[SPORT.toUpperCase()] || window.NFL;
  const DATA_URL = EBKD.dataUrl(SPORT);

  const CFG = {
    nfl: {
      seasons: "1999–2025",
      groups: ["all", "QB", "RB", "WR", "TE", "DL", "LB", "DB"],
      labels: {
        games: "G", passing_yards: "Pass Yds", passing_tds: "Pass TD",
        rushing_yards: "Rush Yds", rushing_tds: "Rush TD", receptions: "Rec",
        receiving_yards: "Rec Yds", receiving_tds: "Rec TD",
        fantasy_points: "Std", fantasy_points_ppr: "PPR",
        def_sacks: "Sacks", tackles: "Tack", def_interceptions: "INT",
        def_pass_defended: "PD", def_fumbles_forced: "FF",
      },
      dec: { def_sacks: 1, fantasy_points: 1, fantasy_points_ppr: 1 },
      colsets: {
        all: ["games", "fantasy_points_ppr"],
        QB: ["games", "passing_yards", "passing_tds", "rushing_yards", "rushing_tds", "fantasy_points_ppr"],
        RB: ["games", "rushing_yards", "rushing_tds", "receptions", "receiving_yards", "receiving_tds", "fantasy_points_ppr"],
        WR: ["games", "receptions", "receiving_yards", "receiving_tds", "rushing_yards", "fantasy_points_ppr"],
        TE: ["games", "receptions", "receiving_yards", "receiving_tds", "fantasy_points_ppr"],
        DL: ["games", "def_sacks", "tackles", "def_interceptions", "def_pass_defended", "def_fumbles_forced"],
        LB: ["games", "tackles", "def_sacks", "def_interceptions", "def_pass_defended", "def_fumbles_forced"],
        DB: ["games", "def_interceptions", "def_pass_defended", "tackles", "def_sacks", "def_fumbles_forced"],
      },
    },
    nba: {
      seasons: "2002–2026",
      groups: ["all", "G", "F", "C"],
      labels: {
        games: "G", pts: "PTS", ppg: "PPG", reb: "REB", rpg: "RPG",
        ast: "AST", apg: "APG", stl: "STL", blk: "BLK", tpm: "3PM",
      },
      dec: { ppg: 1, rpg: 1, apg: 1 },
      colsets: {
        all: ["games", "pts", "ppg", "reb", "ast"],
        G: ["games", "pts", "ppg", "ast", "apg", "stl", "tpm"],
        F: ["games", "pts", "ppg", "reb", "rpg", "ast", "tpm"],
        C: ["games", "pts", "ppg", "reb", "rpg", "blk", "stl"],
      },
    },
    mlb: {
      seasons: "2000–2026",
      groups: ["all", "H", "P"],
      labels: { games: "G", hr: "HR", rbi: "RBI", hits: "H", runs: "R", sb: "SB", avg: "AVG",
                w: "W", k: "K", sv: "SV", era: "ERA" },
      dec: { avg: 3, era: 2 },
      colsets: {
        all: ["games", "hr", "rbi", "avg"],
        H: ["games", "hr", "rbi", "hits", "runs", "sb", "avg"],
        P: ["games", "w", "k", "sv", "era"],
      },
    },
    nhl: {
      seasons: "2000–2026",
      groups: ["all", "F", "D", "G"],
      labels: { games: "GP", g: "G", a: "A", pts: "P", plus: "+/-", shots: "S",
                ppg_g: "PPG", ppg: "P/G", w: "W", sv: "SV", svpct: "SV%", gaa: "GAA", so: "SO" },
      dec: { ppg: 2, svpct: 3, gaa: 2 },
      colsets: {
        all: ["games", "g", "a", "pts"],
        F: ["games", "g", "a", "pts", "plus", "shots", "ppg_g"],
        D: ["games", "g", "a", "pts", "plus", "shots"],
        G: ["games", "w", "sv", "svpct", "gaa", "so"],
      },
    },
    cfb: {
      seasons: "2014–2025",
      groups: ["all", "QB", "RB", "WR", "TE", "DL", "LB", "DB"],
      labels: { pyd: "PsYd", ptd: "PsTD", pint: "INT", ryd: "RuYd", rtd: "RuTD", car: "Car",
                recyd: "RcYd", rec: "Rec", rectd: "RcTD", tkl: "Tkl", sk: "Sk", tfl: "TFL" },
      dec: { sk: 1 },
      colsets: {
        all: ["pyd", "ryd", "recyd", "tkl"],
        QB: ["pyd", "ptd", "pint", "ryd", "rtd"],
        RB: ["ryd", "rtd", "car", "rec", "recyd"],
        WR: ["rec", "recyd", "rectd", "ryd"],
        TE: ["rec", "recyd", "rectd"],
        DL: ["tkl", "sk", "tfl"],
        LB: ["tkl", "sk", "tfl"],
        DB: ["tkl", "tfl", "sk"],
      },
    },
    soccer: {
      seasons: "2016–2026",
      groups: ["all", "GK", "DEF", "MID", "FWD"],
      labels: { goals: "G", assists: "FPL A", minutes: "Min", cs: "CS", saves: "Sv",
                gc: "GC", bonus: "Bns", pts: "Pts" },
      dec: {},
      colsets: {
        all: ["goals", "assists", "pts"],
        GK: ["cs", "saves", "gc", "pts"],
        DEF: ["goals", "assists", "cs", "pts"],
        MID: ["goals", "assists", "minutes", "pts"],
        FWD: ["goals", "assists", "minutes", "pts"],
      },
    },
  }[SPORT];

  // whole words, for the left page and for anyone who does not know the heading
  const WORDS = {
    nfl: { games: "Games", passing_yards: "Passing yards", passing_tds: "Passing touchdowns", rushing_yards: "Rushing yards", rushing_tds: "Rushing touchdowns", receptions: "Receptions", receiving_yards: "Receiving yards", receiving_tds: "Receiving touchdowns", fantasy_points: "Fantasy points", fantasy_points_ppr: "PPR fantasy points", def_sacks: "Sacks", tackles: "Tackles", def_interceptions: "Interceptions", def_pass_defended: "Passes defended", def_fumbles_forced: "Fumbles forced" },
    nba: { games: "Games", pts: "Points", ppg: "Points per game", reb: "Rebounds", rpg: "Rebounds per game", ast: "Assists", apg: "Assists per game", stl: "Steals", blk: "Blocks", tpm: "Threes made" },
    mlb: { games: "Games", hr: "Home runs", rbi: "Runs batted in", hits: "Hits", runs: "Runs", sb: "Stolen bases", avg: "Batting average", w: "Wins", k: "Strikeouts", sv: "Saves", era: "Earned run average" },
    nhl: { games: "Games", g: "Goals", a: "Assists", pts: "Points", plus: "Plus-minus", shots: "Shots", ppg_g: "Power-play goals", ppg: "Points per game", w: "Wins", sv: "Saves", svpct: "Save percentage", gaa: "Goals-against average", so: "Shutouts" },
    cfb: { pyd: "Passing yards", ptd: "Passing touchdowns", pint: "Interceptions thrown", ryd: "Rushing yards", rtd: "Rushing touchdowns", car: "Carries", recyd: "Receiving yards", rec: "Receptions", rectd: "Receiving touchdowns", tkl: "Tackles", sk: "Sacks", tfl: "Tackles for loss" },
    soccer: { goals: "Goals", assists: "Assists (FPL count)", minutes: "Minutes", cs: "Clean sheets", saves: "Saves", gc: "Goals conceded", bonus: "Bonus points", pts: "FPL points" },
  }[SPORT];
  // the best of the book when no position is picked. Never a rate (no minimum games in the data) and never a stat where less is better
  const BEST_ALL = { nfl: ["passing_yards", "rushing_yards", "receiving_yards", "def_sacks", "def_interceptions", "fantasy_points_ppr"], nba: ["pts", "reb", "ast", "stl", "blk", "tpm"], mlb: ["hr", "rbi", "hits", "sb", "w", "k"], nhl: ["g", "a", "pts", "w", "so"], cfb: ["pyd", "ryd", "recyd", "tkl", "sk"], soccer: ["goals", "assists", "cs", "saves", "pts"] }[SPORT];
  const NOT_BEST = /^(games|pint|gc|gaa|era|avg|svpct|ppg|rpg|apg|minutes)$/;
  const TAB = { nba: { G: "Guards", F: "Forwards", C: "Centers" }, mlb: { H: "Hitters", P: "Pitchers" }, nhl: { F: "Forwards", D: "Defense", G: "Goalies" }, soccer: { GK: "Keepers", DEF: "Defenders", MID: "Midfield", FWD: "Forwards" } }[SPORT] || {};
  const LEAGUE_LABEL = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "college football", soccer: "Premier League" };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const MOVE = !!(window.EBKMotion && EBKMotion.on), snd = (n) => { try { EBKS.play(n); } catch (e) {} };
  const SHELF = JSON.parse($("#shelf").textContent), BOOK = $("#book");

  const S = { rows: [], teamKey: "", group: "all", from: 0, to: 9999, q: "",
              sortKey: "", sortDir: -1 };
  // each tab opens on its headline stat, best first. (It used to open on the newest season, in file order.) Every column still sorts as it did
  const HEAD = { nfl: { all: "fantasy_points_ppr", QB: "passing_yards", RB: "rushing_yards", WR: "receiving_yards", TE: "receiving_yards", DL: "def_sacks", LB: "tackles", DB: "def_interceptions" }, nba: { all: "pts", G: "pts", F: "pts", C: "pts" }, mlb: { all: "hr", H: "hr", P: "k" }, nhl: { all: "pts", F: "pts", D: "pts", G: "w" }, cfb: { all: "pyd", QB: "pyd", RB: "ryd", WR: "recyd", TE: "recyd", DL: "sk", LB: "tkl", DB: "tkl" }, soccer: { all: "goals", GK: "cs", DEF: "pts", MID: "goals", FWD: "goals" } }[SPORT];
  S.sortKey = HEAD.all;
  let Y0 = 0, Y1 = 0, LABEL = {};
  const yl = (y) => LABEL[y] || String(y);

  const posOf = (r) => (SPORT === "nba" && { G: "Guard", F: "Forward", C: "Center" }[r.grp]) || r.pos;     // the NBA source only knows three positions for sure
  function val(r, key) {
    if (key === "season") return r.season;
    if (key === "name") return r.name;
    if (key === "pos") return posOf(r);
    if (key === "games") return r.games;
    return r.stats[key];
  }

  // the closed book: whose it is, before a single row has arrived
  const headLogo = (u) => u.replace("&w=128", "&w=192").replace(/(\/badges\/100\/t\d+)\.png$/, "$1@x2.png");
  function cloth(el, t) { ["--c", "--i", "--d", "--p"].forEach((k, n) => { if (t && t[n]) el.style.setProperty(k, "#" + t[n]); }); }
  function shut() {
    S.teamKey = new URLSearchParams(location.search).get("t") || "";
    const t = SHELF.t[S.teamKey]; if (!t) return;
    cloth(document.body, t); const nm = (t[7] ? t[7] + " " : "") + LEAGUE.name(S.teamKey);
    document.querySelectorAll("[data-full]").forEach((e) => { e.innerHTML = (t[7] ? `<span>${esc(t[7])}</span> ` : "") + esc(LEAGUE.name(S.teamKey)); });
    document.querySelectorAll("img[data-logo]").forEach((i) => { i.onerror = () => i.remove(); i.src = headLogo(LEAGUE.logo(S.teamKey)); i.hidden = false; });
    $("#loading").textContent = `Getting ${fmt(t[4])} player-seasons`;
    document.title = nm + " | Team Study | EBK";
    if (window.EBK && EBK.isLive && EBK.isLive(SPORT, "player-grid") && !$("#own-grid")) $(".bo-on").insertAdjacentHTML("afterbegin", `<a class="btn-second" id="own-grid" href="/${SPORT}/player-grid/unlimited?team=${encodeURIComponent(S.teamKey)}">Play a grid with ${SPORT === "soccer" ? "" : "the "}${esc(LEAGUE.name(S.teamKey))}</a> `);
    const waits = { nfl: ["playoffs", "Last playoff win"], mlb: ["world-series", "Last World Series win"], nhl: ["stanley-cup", "Last Stanley Cup"], nba: ["finals", "Last NBA title"] }[SPORT]; // the Coyotes are gone and have no page
    if (waits && !(SPORT === "nhl" && S.teamKey === "ARI") && !$("#own-playoffs")) $(".bo-on").insertAdjacentHTML("beforeend", ` <a class="btn-second" id="own-playoffs" href="/${SPORT}/${waits[0]}/${LEAGUE.name(S.teamKey).toLowerCase().replace(/ /g, "-")}">${waits[1]}</a>`);
    neighbours();
  }

  // a long name gets smaller before it ever breaks inside a word
  function fitName() {
    document.querySelectorAll("[data-full]").forEach((e) => {
      e.style.fontSize = ""; const cs = getComputedStyle(e), box = getComputedStyle(e.parentNode); if (!e.offsetWidth) return;
      const max = e.tagName === "H1" ? e.clientWidth : e.parentNode.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight), c = fitName.c || (fitName.c = document.createElement("canvas").getContext("2d")), px = parseFloat(cs.fontSize);
      c.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`; const w = Math.max(...e.textContent.split(" ").map((x) => c.measureText(x).width));
      if (w > max - 2) e.style.fontSize = Math.floor(px * (max - 2) / w * 10) / 10 + "px";
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitName);
  let fitTO = 0; addEventListener("resize", () => { clearTimeout(fitTO); fitTO = setTimeout(fitName, 120); });

  function stop(title, text, link, label) {
    const el = $("#loading"); BOOK.classList.add("is-stuck");
    el.innerHTML = `<b>${title}</b><span>${text}</span><a class="btn-main" href="${link}">${label}</a>`;
    if (window.EBKLooks) EBKLooks.dress(el);
  }

  // this team's own small file (tools/build_team_index.cjs); the whole league's only when that one is missing
  async function pages() {
    const slug = S.teamKey.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").toLowerCase(), one = await fetch(`/data/team/${SPORT}/${slug}.json?${DATA_URL.split("?")[1]}`);
    if (one.ok) { const { f, s, r } = await one.json(); return r.map((a) => { const p = { stats: {} }; a.forEach((v, i) => { if (v !== null) { if (i < f.length) p[f[i]] = v; else p.stats[s[i - f.length]] = v; } }); return p; }); }
    const res = await fetch(DATA_URL); if (!res.ok) throw new Error("HTTP " + res.status);
    return EBKD.inflate(await res.json()).players.filter((p) => LEAGUE.keyOf(p.team) === S.teamKey);
  }
  async function load() {
    try {
      S.rows = SHELF.t[S.teamKey] ? await pages() : [];
      if (!S.rows.length) { stop("Unknown team", "There is no book by that code. Pick one off the shelf.", `/${SPORT}/teams`, "All " + ({ cfb: "schools", soccer: "clubs" }[SPORT] || "teams")); return; }
      S.rows.forEach((r) => { if (r.seasonLabel) LABEL[r.season] = r.seasonLabel; });
      const seasons = S.rows.map((r) => r.season);
      Y0 = S.from = Math.min(...seasons); Y1 = S.to = Math.max(...seasons);
      buildHead();
      buildControls(Y0, Y1);
      $("#content").hidden = false; $("#team-head").hidden = false; $("#tops").hidden = false; fitName();
      render(); open();
    } catch (e) {
      stop("Couldn't load the pages", esc(e.message), location.href, "Try again");
    }
  }
  function open() {
    const lid = $("#lid"), done = () => { lid.hidden = true; BOOK.classList.remove("is-shut", "is-opening"); BOOK.classList.add("is-open"); hl(); };
    if (!MOVE) return done();
    BOOK.classList.add("is-opening"); snd("scrape"); setTimeout(done, 720);
  }

  function buildHead() {
    const players = new Set(S.rows.map((r) => r.id || r.name));
    $("#sum").textContent = `${fmt(S.rows.length)} player-seasons by ${fmt(players.size)} players, ` + (Y0 === Y1 ? yl(Y0) : `${yl(Y0)} to ${yl(Y1)}`) + ".";
  }

  function pick(g) {
    if (g === S.group) return; S.group = g; S.sortKey = HEAD[g]; S.sortDir = -1;
    [...$("#pos-chips").children].forEach((c) => { const on = c.dataset.g === g; c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on)); if (on && c.scrollIntoView) { const p = $("#pos-chips"); p.scrollLeft = c.offsetLeft - 40; } });
    render(); turn();
  }
  function turn() { if (!MOVE || !BOOK.classList.contains("is-open")) return; const l = $("#leaf"); l.classList.remove("is-turning"); void l.offsetWidth; l.classList.add("is-turning"); snd("swish"); }
  $("#leaf").addEventListener("animationend", (e) => e.currentTarget.classList.remove("is-turning"));

  let qTO = null;   // a full re-render per keystroke froze phones for 1-2s
  function seek(name) { const s = $("#search"); s.value = name; S.q = name.trim().toLowerCase(); render(); }
  function years(a, b) { S.from = a; S.to = b; $("#from").value = a; $("#to").value = b; render(); }

  function buildControls(minY, maxY) {
    const chips = $("#pos-chips");
    chips.innerHTML = "";
    CFG.groups.forEach((g) => {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.g = g;
      b.className = "tab" + (g === S.group ? " active" : "");
      b.setAttribute("aria-pressed", String(g === S.group));
      b.textContent = g === "all" ? "All" : TAB[g] || g;
      b.addEventListener("click", () => pick(g));
      chips.appendChild(b);
    });

    const from = $("#from"), to = $("#to");
    for (let y = maxY; y >= minY; y--) { from.add(new Option(yl(y), y)); to.add(new Option(yl(y), y)); }
    from.value = minY; to.value = maxY;
    from.addEventListener("change", () => { S.from = +from.value; if (S.from > S.to) { to.value = from.value; S.to = S.from; } render(); });
    to.addEventListener("change", () => { S.to = +to.value; if (S.to < S.from) { from.value = to.value; S.from = S.to; } render(); });
    $("#search").addEventListener("input", (e) => {
      clearTimeout(qTO);
      qTO = setTimeout(() => { S.q = e.target.value.trim().toLowerCase(); render(); }, 150);
    });
    $("#clear").addEventListener("click", () => { $("#search").value = ""; S.q = ""; years(Y0, Y1); $("#search").focus({ preventScroll: true }); });
    // rows are painted in batches; fill in more as the table scrolls
    const wrap = $(".table-wrap");
    wrap.addEventListener("scroll", () => {
      if (!SLIM.matches && wrap.scrollTop + wrap.clientHeight > wrap.scrollHeight - 600) more();
      wrap.classList.toggle("is-x", wrap.scrollLeft > 4); side();
    }, { passive: true });
    $("#tb-more button").addEventListener("click", () => wrap.scrollBy({ left: Math.max(120, (wrap.clientWidth - $("#thead th").offsetWidth) * 0.8), behavior: MOVE ? "smooth" : "auto" }));
    // phones: the page itself scrolls; fifteen rows, then as many as you ask for
    wrap.insertAdjacentHTML("afterend", '<div class="tb-foot" id="tb-foot" hidden><button type="button" class="link-quiet"></button><span></span></div>');
    $("#tb-foot button").addEventListener("click", () => { const at = S.shown; more(25); const b = $("#tbody").rows[at]; if (b) b.querySelector("button").focus({ preventScroll: true }); snd("click"); });
    if (SLIM.addEventListener) SLIM.addEventListener("change", () => { if (S.list) render(); });
    $("#tbody").addEventListener("click", (e) => { const b = e.target.closest(".pname"); if (b) { seek(b.textContent); snd("click"); } });
    $("#top-list").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k; if (CFG.colsets[S.group].includes(k)) { S.sortKey = k; S.sortDir = -1; render(); } else seek(b.dataset.n); snd("click"); });
    scrub();
    if ("ResizeObserver" in window) new ResizeObserver(() => hl()).observe(wrap);
  }

  function columns() {
    const cols = [{ key: "name", label: "Player", type: "text", word: "Player" }];
    if (S.group === "all") cols.push({ key: "pos", label: "Pos", type: "text", word: "Position" });
    cols.push({ key: "season", label: "Season", type: "num", word: "Season" });
    for (const k of CFG.colsets[S.group]) cols.push({ key: k, label: CFG.labels[k], type: "num", dec: CFG.dec[k] || 0, word: WORDS[k] });
    return cols;
  }

  function filtered() {
    return S.rows.filter((r) =>
      r.season >= S.from && r.season <= S.to &&
      (S.group === "all" || r.grp === S.group) &&
      (!S.q || r.name.toLowerCase().includes(S.q)));
  }

  function sortRows(rows) {
    const k = S.sortKey, dir = S.sortDir;
    return rows.sort((a, b) => {
      let va = val(a, k), vb = val(b, k);
      if (typeof va === "string" || typeof vb === "string") {
        return dir * String(va ?? "").localeCompare(String(vb ?? ""));
      }
      va = va == null ? -Infinity : va; vb = vb == null ? -Infinity : vb;
      if (va === vb) return a.season - b.season;
      return dir * (va - vb);
    });
  }

  function render() {
    const cols = columns();
    const thead = $("#thead");
    thead.innerHTML = "<tr>" + cols.map((c) => {
      const cls = c.key === S.sortKey ? (S.sortDir > 0 ? "sort-asc" : "sort-desc") : "";
      const aria = cls ? ` aria-sort="${S.sortDir > 0 ? "ascending" : "descending"}"` : "";
      return `<th scope="col" class="${cls}${c.type === "text" ? " tx" : ""}" data-k="${c.key}"${aria}><button type="button" title="${c.word}">${c.label}${c.word !== c.label ? `<span class="sr">, ${c.word}</span>` : ""}</button></th>`;
    }).join("") + "</tr>";
    [...thead.querySelectorAll("th")].forEach((th) => {
      th.firstChild.addEventListener("click", () => {
        const k = th.dataset.k;
        if (S.sortKey === k) S.sortDir = -S.sortDir;
        else { S.sortKey = k; S.sortDir = (k === "name") ? 1 : -1; }
        snd("click"); render();
        const again = $(`#thead th[data-k="${k}"] button`); if (again) again.focus({ preventScroll: true });
      });
    });

    const rows = sortRows(filtered());
    $("#count").innerHTML = `<b>${rows.length.toLocaleString()}</b> player-season${rows.length === 1 ? "" : "s"}`;
    $("#clear").hidden = !S.q && S.from === Y0 && S.to === Y1;
    const tbody = $("#tbody");
    S.list = rows; S.cols = cols; S.shown = 0;
    marks(); tops(rows);
    if (!rows.length) { tbody.innerHTML = `<tr><td class="empty" colspan="${cols.length}">No players match these filters.</td></tr>`; $("#tb-foot").hidden = true; hl(); return; }
    tbody.innerHTML = "";
    $(".table-wrap").scrollTop = 0;   // new order or filter starts at its top
    more(); inView();
  }

  // more columns behind the right edge: the page fades there and an arrow walks you across
  function side() { const w = $(".table-wrap"), m = $("#tb-more"); m.hidden = w.scrollWidth - w.clientWidth - w.scrollLeft < 6; if (!m.hidden) { m.style.top = w.offsetTop + "px"; m.style.height = w.clientHeight + "px"; m.style.left = w.offsetLeft + w.clientWidth - m.offsetWidth + "px"; } }
  // on a phone the column you sorted by slides out from behind the edge
  function inView() { const w = $(".table-wrap"), th = $("#thead .sort-asc, #thead .sort-desc"); if (!th || w.scrollWidth <= w.clientWidth + 1) return; const f = $("#thead th").offsetWidth, l = th.offsetLeft, r = l + th.offsetWidth; if (r > w.scrollLeft + w.clientWidth) w.scrollLeft = r - w.clientWidth; else if (l < w.scrollLeft + f && l > 0) w.scrollLeft = Math.max(0, l - f); }

  // Append the next batch of rows. Laying out all 400-1,200 rows on every
  // sort, filter or keystroke cost 1-4s on phones; the first batch fills the
  // table box and the scroll handler adds the rest as it is reached.
  const BATCH = 100, SLIM = matchMedia("(max-width: 1000px)");
  function lit(n) { if (!S.q) return esc(n); const i = n.toLowerCase().indexOf(S.q); return i < 0 ? esc(n) : esc(n.slice(0, i)) + "<mark>" + esc(n.slice(i, i + S.q.length)) + "</mark>" + esc(n.slice(i + S.q.length)); }
  function more(n) {
    if (!S.list || S.shown >= S.list.length) return;
    const cols = S.cols, part = S.list.slice(S.shown, S.shown + (n || (SLIM.matches ? 15 : BATCH)));
    S.shown += part.length;
    const left = S.list.length - S.shown, foot = $("#tb-foot"); foot.hidden = !SLIM.matches || !left;
    foot.children[0].textContent = `Show ${Math.min(25, left)} more`; foot.children[1].textContent = `${S.shown.toLocaleString()} of ${S.list.length.toLocaleString()}`;
    $("#tbody").insertAdjacentHTML("beforeend", part.map((r) =>
      "<tr>" + cols.map((c) => {
        if (c.key === "name") return `<td class="tx"><button type="button" class="pname">${lit(r.name)}</button></td>`;
        if (c.key === "pos") return `<td class="tx ppos">${posOf(r)}</td>`;
        if (c.key === "season") return `<td>${r.seasonLabel || r.season}</td>`;
        return `<td>${fmt(val(r, c.key), c.dec)}</td>`;
      }).join("") + "</tr>"
    ).join(""));
    hl();
  }

  // the highlighter: one stroke down the column you sorted by
  let hlKey = "";
  function hl() {
    side();
    const th = $("#thead th.sort-asc, #thead th.sort-desc"), h = $("#hl"); if (!th) return; const t = $(".tbl"); h.style.left = th.offsetLeft + "px"; h.style.width = th.offsetWidth + "px"; h.style.height = t.offsetHeight + "px";
    const k = S.group + S.sortKey; if (k !== hlKey) { hlKey = k; if (MOVE) { h.classList.remove("is-new"); void h.offsetWidth; h.classList.add("is-new"); } }
  }

  /* ---------- the left page ---------- */
  // the best mark of each season, for the column being read
  let bars = [], barKey = "";
  function marks() {
    const k = S.sortKey !== "season" && S.sortKey !== "name" && S.sortKey !== "pos" ? S.sortKey : S.group === "all" ? BEST_ALL[0] : CFG.colsets[S.group].find((x) => !NOT_BEST.test(x)); barKey = k;
    const low = /^(era|gaa)$/.test(k), by = {}; S.rows.forEach((r) => { if ((S.group !== "all" && r.grp !== S.group) || (S.q && !r.name.toLowerCase().includes(S.q))) return; const v = val(r, k); if (v == null) return; const b = by[r.season]; if (!b || v > val(b, k)) by[r.season] = r; });
    const box = $("#bars"), n = Y1 - Y0 + 1; if (box.children.length !== n) { box.innerHTML = ""; for (let y = Y0; y <= Y1; y++) box.appendChild(document.createElement("i")); }
    let top = 0; bars = []; for (let y = Y0; y <= Y1; y++) { const r = by[y] || null; bars.push(r); if (r) top = Math.max(top, val(r, k)); }
    let hi = null; bars.forEach((r, i) => { const v = r ? Math.max(0, val(r, k)) : 0, e = box.children[i]; e.style.setProperty("--v", top > 0 ? (v / top).toFixed(3) : 0); e.className = (Y0 + i < S.from || Y0 + i > S.to ? "off" : "") + (r && v === top && top > 0 ? " hi" : ""); if (r && v === top && !hi) hi = r; });
    $("#years-h").textContent = low ? "Highest " + WORDS[k].toLowerCase() + " each season" : "Best " + (/^[A-Z]{2}/.test(WORDS[k]) ? WORDS[k] : WORDS[k].toLowerCase()) + " each season"; S.hi = hi; say(S.from === S.to ? bars[S.from - Y0] : hi, S.from === S.to ? S.from : 0);
  }
  function say(r, y) { $("#years-say").innerHTML = r ? `<b>${fmt(val(r, barKey), CFG.dec[barKey] || 0)}</b> ${esc(r.name)}, ${r.seasonLabel || r.season}` : y ? `Nobody in ${yl(y)}` : "Nothing to show"; }
  function scrub() {
    const box = $("#bars"), at = (e) => { const b = box.getBoundingClientRect(); return Math.max(0, Math.min(Y1 - Y0, Math.floor((e.clientX - b.left) / b.width * (Y1 - Y0 + 1)))); }; let last = -1;
    const show = (i) => { if (i === last) return; if (last >= 0 && box.children[last]) box.children[last].classList.remove("at"); last = i; if (i >= 0) { box.children[i].classList.add("at"); say(bars[i], Y0 + i); } else say(S.from === S.to ? bars[S.from - Y0] : S.hi, S.from === S.to ? S.from : 0); };
    box.addEventListener("pointermove", (e) => show(at(e))); box.addEventListener("pointerdown", (e) => show(at(e))); box.addEventListener("pointerleave", () => show(-1)); box.addEventListener("pointercancel", () => show(-1));
    box.addEventListener("click", (e) => { const y = Y0 + at(e); last = -1; if (S.from === y && S.to === y) years(Y0, Y1); else years(y, y); snd("click"); });
  }
  function tops(rows) {
    const keys = S.group === "all" ? BEST_ALL : CFG.colsets[S.group].filter((k) => !NOT_BEST.test(k));
    $("#top-list").innerHTML = keys.map((k) => { let b = null; rows.forEach((r) => { if (k === "cs" && S.group === "all" && r.grp !== "GK") return; const v = val(r, k); if (v > 0 && (!b || v > val(b, k))) b = r; }); return b ? `<li><button type="button" data-k="${k}" data-n="${esc(b.name)}"><span>${WORDS[k]}</span><b>${fmt(val(b, k), CFG.dec[k] || 0)}</b><em>${esc(b.name)}, ${b.seasonLabel || b.season}</em></button></li>` : ""; }).join("");
    $("#tops").classList.toggle("is-empty", !$("#top-list").children.length);
  }

  /* ---------- the gap on the shelf, and the books either side of it ---------- */
  function neighbours() {
    const g = SHELF.g.find((x) => x[1].includes(S.teamKey)); if (!g) return; const lo = Math.min(...Object.values(SHELF.t).map((t) => t[4])), hi = Math.max(...Object.values(SHELF.t).map((t) => t[4]));
    $("#near-h").textContent = g[0]; $("#near").innerHTML = g[1].map((k) => { const t = SHELF.t[k], w = Math.round(56 + 22 * (hi > lo ? (t[4] - lo) / (hi - lo) : 0.5)), h = 84 + [...k].reduce((a, b) => (a * 31 + b.charCodeAt(0)) >>> 0, 7) % 9, n = t[6] ? esc(t[6][0]) + " <br>" + esc(t[6][1]) : esc(LEAGUE.name(k)), f = t[5];
      return k === S.teamKey ? `<li class="gap" style="--w:${w}px" aria-hidden="true"></li>` : `<li style="--w:${w}px;--h:${h}%;--c:#${t[0]};--i:#${t[1]};--d:#${t[2] || t[1]};--f:${f[0]};--g:${f[1]};--e:${f[2]}"><a class="bk" href="/${SPORT}/team?t=${encodeURIComponent(k)}"><img src="${esc(LEAGUE.logo(k))}" alt="" width="64" height="64" loading="lazy"><b>${n}</b></a></li>`; }).join("") + '<li class="end" aria-hidden="true"></li>';
    $("#near").addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
    $("#shelf-sec").hidden = false;
  }
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest(".bk"); if (!a || !MOVE || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; e.preventDefault(); a.classList.add("is-out"); document.body.classList.add("is-going"); snd("scrape"); setTimeout(() => { location.href = a.href; }, 380); });
  window.addEventListener("pageshow", () => { document.body.classList.remove("is-going"); document.querySelectorAll(".is-out").forEach((a) => a.classList.remove("is-out")); });

  shut(); load();
})();
