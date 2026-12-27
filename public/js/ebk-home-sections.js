/* EBK · home: the live words in the sections under the film.
 *
 *  Head-to-Head  the signed-in player's name and best rating on the tunnel wall.
 *  Deep Cut      today's question and guesses left, from /data/deep-cuts.json + localStorage.
 *  Stat Lab      true counts, and a team + player search that opens profile pop-ups.
 *                /data/stat-lab/index.json (names) loads on first focus, /data/stat-lab/<sport>.json
 *                (seasons) when a profile opens. Both are built by tools/build_stat_lab.py.
 *  Deep Bag      the latest three studies and posts, as programmes on the table.
 *
 *  How the places look and move: /css/home-places.css and /js/home-places.js.
 */
(function () {
  "use strict";

  var SPORTS = ["nfl", "cfb", "nba", "mlb", "nhl", "soccer"];
  var SHORT = { nfl: "NFL", cfb: "CFB", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "SOC" };
  var HELPER = { nfl: "NFL", cfb: "CFB", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "SOCCER" };
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function accent(k) { var s = window.EBK && EBK.sport ? EBK.sport(k) : null; return (s && s.accent) || "#3ddc97"; }
  function helper(k) { return window[HELPER[k]] || null; }
  // stat-lab files are rebuilt from players.json: keep ?v=N in step with DATA_URL in the game scripts
  var DATA_V = "?v=20";
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function etDate() { return window.EBKDaily ? EBKDaily.etDate() : new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()); }
  function whenFirebase(cb, n) { if (window.EBKF && EBKF.ready) EBKF.ready.then(cb).catch(function () {}); else if ((n || 0) < 150) setTimeout(function () { whenFirebase(cb, (n || 0) + 1); }, 120); }
  function near(el, cb) {
    if (!("IntersectionObserver" in window)) { setTimeout(cb, 1200); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); cb(); } }, { rootMargin: "500px 0px" });
    io.observe(el);
  }

  /* ---------- Head-to-Head: your best rating ---------- */
  function h2h() {
    var card = $("[data-h2h]");
    if (!card) return;
    whenFirebase(function () {
      if (!EBKF.onChange) return;
      EBKF.onChange(function (u) {
        var elo = $("[data-h2h-elo]", card), nm = $("[data-h2h-name]", card);
        if (!u) { elo.textContent = "Unranked"; nm.textContent = "You"; return; }
        nm.textContent = EBKF.profileName || u.displayName || "You";
        EBKF.db.collection("elo").doc(u.uid).get().then(function (d) {
          var best = null, data = d.exists ? d.data() : {};
          Object.keys(data).forEach(function (k) { if (k.indexOf("e_") === 0 && typeof data[k] === "number" && (best === null || data[k] > best)) best = data[k]; });
          elo.textContent = best === null ? "Unranked" : String(Math.round(best));
        }).catch(function () {});
      });
    });
  }

  /* ---------- Deep Cut: today's number, question and guesses ---------- */
  function deepCut() {
    var card = $("[data-dc]");
    if (!card) return;
    near(card, function () {
      getJSON("/data/deep-cuts.json").then(function (data) {
        var date = etDate(), a = data.start.split("-"), b = date.split("-");
        var i = Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 864e5);
        var n = data.days.length; if (!n) return;
        var day = data.days[((i % n) + n) % n];
        $("[data-dc-q]", card).textContent = String(day.q);
        var saved = ls("ebk_dcut_" + date), used = 0, done = false, win = false;
        if (saved && saved.id === day.id) { used = (saved.g || []).length; done = !!saved.done; win = !!saved.win; }
        var left = Math.max(0, 3 - used), W = ["no guesses", "one guess", "two guesses", "three guesses"];
        $("[data-dc-tries]", card).textContent = done ? (win ? "You got it in " + (used === 1 ? "one." : used === 2 ? "two." : "three.") : "It got you today. A new one is cut at midnight Eastern.") : used ? "You have " + W[left] + " left." : "You get three guesses.";
        if (done) { var cta = $("[data-dc-cta]", card); ($(".lb", cta) || cta).textContent = "See the answer"; }
        card.dispatchEvent(new CustomEvent("ebk:cut", { bubbles: true }));
      }).catch(function () {});
    });
  }

  /* ---------- Deep Bag: the latest three, newest on top of the pile ---------- */
  function deepBag() {
    var list = $("[data-bag-list]");
    if (!list) return;
    /* two sources, newest first, top 3: published static studies from
       /data/deep-bag.json (tools/build_deep_bag.py, live at /deep-bag/<slug>)
       and Firestore posts. Each source re-renders the list as it lands, so a
       slow or blocked Firestore never hides the studies. */
    var src = { studies: null, posts: null }, got = {}, waited = false;
    function show() {
      var taken = {}, items = [];
      (src.studies || []).forEach(function (a) {
        if (!a || !a.slug || taken[a.slug]) return;
        taken[a.slug] = true;
        items.push({ title: a.title, date: a.date || "", dek: a.dek, c: a.accent, href: "/deep-bag/" + encodeURIComponent(a.slug) });
      });
      (src.posts || []).forEach(function (p) {
        if (!p || !p.slug || taken[p.slug]) return; // a static study owns its URL
        var iso = ""; try { iso = p.publishedAt.toDate().toISOString(); } catch (e) {}
        items.push({ title: p.title, date: iso, href: "/deep-bag/post/?s=" + encodeURIComponent(p.slug) });
      });
      items.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
      items = items.slice(0, 3);
      if (!items.length) {
        if (!got.studies || !(got.posts || waited)) return; // a source may still bring something
        list.innerHTML = src.studies === false && src.posts === false
          ? '<li class="bag-none">The Bag is closed right now. <a href="/deep-bag">Open it</a>.</li>'
          : '<li class="bag-none">New research drops soon.</li>';
        return;
      }
      list.innerHTML = items.map(function (it) {
        var d = it.date ? new Date(it.date.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) : "";
        return '<li><a href="' + esc(it.href) + '" style="--paper:' + stock(it.c) + '"><b>' + esc(it.title) + "</b><span>" + esc(d) + "</span></a></li>";
      }).join("");
    }
    // cover stock: the article's own colour if ink reads on it, else cream
    function stock(c) {
      if (!/^#[0-9a-f]{6}$/i.test(c || "")) return "#f0e5cb";
      var n = parseInt(c.slice(1), 16), l = 0.2126 * Math.pow((n >> 16) / 255, 2.2) + 0.7152 * Math.pow(((n >> 8) & 255) / 255, 2.2) + 0.0722 * Math.pow((n & 255) / 255, 2.2);
      return l > 0.30 ? c : "#f0e5cb";
    }
    function done(key, val) { if (got[key]) return; got[key] = true; src[key] = val; show(); }
    getJSON("/data/deep-bag.json").then(function (d) { done("studies", (d && d.articles) || []); }, function () { done("studies", false); });
    whenFirebase(function () {
      if (!EBKF.listPublishedPosts) { done("posts", []); return; }
      EBKF.listPublishedPosts().then(function (posts) { done("posts", posts || []); }, function () { done("posts", false); });
    });
    // Firebase slow or blocked: settle the empty state anyway (late posts still render)
    setTimeout(function () { waited = true; show(); }, 8000);
  }

  /* ---------- Stat Lab: counts ---------- */
  function meta() {
    var box = $("[data-meta]");
    if (!box) return;
    getJSON("/data/stat-lab/meta.json" + DATA_V).then(function (m) {
      $('[data-m="playerSeasons"]', box).textContent = m.playerSeasons.toLocaleString("en-US");
      $('[data-m="first"]', box).textContent = m.first;
    }).catch(function () {});
  }

  /* ---------- teams ---------- */
  function franchises(k) { var h = helper(k); return h && h.franchises ? h.franchises : []; }
  function canon(k, code) { var h = helper(k); try { return h && h.keyOf ? h.keyOf(code) : code; } catch (e) { return code; } }
  function tname(k, code) { var h = helper(k); try { return h ? h.name(code) : String(code); } catch (e) { return String(code); } }
  function tlogo(k, key) {
    var h = helper(k), f = franchises(k).filter(function (x) { return String(x.key) === String(key); })[0];
    try { return (f && f.logo) || (h && h.logo ? h.logo(key) : ""); } catch (e) { return ""; }
  }
  function abbr(k, key) {
    if (k === "nfl" || k === "nba" || k === "mlb" || k === "nhl") return String(key);
    var w = tname(k, key).replace(/[^A-Za-z ]/g, "").split(/\s+/).filter(Boolean);
    return (w.length > 1 ? w.map(function (x) { return x[0]; }).join("") : w.join("")).slice(0, 3).toUpperCase();
  }
  function badge(k, key, big) {
    var src = tlogo(k, key);
    return '<span class="tb' + (big ? " big" : "") + '" style="--c:' + accent(k) + '">' +
      (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" onerror="this.outerHTML=\'<b>' + esc(abbr(k, key)) + '</b>\'">' : "<b>" + esc(abbr(k, key)) + "</b>") + "</span>";
  }
  /* ---------- search ---------- */
  var INDEX = null, LOADING = null, SPORTDATA = {};
  function loadIndex() { if (!LOADING) LOADING = getJSON("/data/stat-lab/index.json" + DATA_V).then(function (d) { INDEX = d.map(function (e) { e.push(fold(e[0])); return e; }); return INDEX; }).catch(function (e) { LOADING = null; throw e; }); return LOADING; }
  function loadSport(k) { if (!SPORTDATA[k]) SPORTDATA[k] = getJSON("/data/stat-lab/" + k + ".json" + DATA_V).catch(function (e) { delete SPORTDATA[k]; throw e; }); return SPORTDATA[k]; }
  function slabel(k, s) { return (k === "nba" || k === "nhl" || k === "soccer") ? (s - 1) + "–" + String(s).slice(2) : String(s); }
  function initials(n) { var w = String(n).replace(/[^A-Za-z .'-]/g, "").split(/\s+/).filter(Boolean); return ((w[0] || "?")[0] + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase(); }
  function fmt(v) { return typeof v === "number" ? (Math.round(v) === v ? v.toLocaleString("en-US") : v.toFixed(1)) : (v == null ? "—" : v); }

  // search key: lowercase, accents and punctuation folded, so "odegaard" finds
  // Ødegaard, "jose ramirez" José Ramírez and "tj watt" T.J. Watt
  function fold(s) {
    s = String(s).toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s.replace(/ø/g, "o").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/ß/g, "ss").replace(/[łđ]/g, function (c) { return c === "ł" ? "l" : "d"; })
      .replace(/[.'’`]/g, "").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  }

  function search(q) {
    q = fold(q);
    if (q.length < 2) return null;
    var teams = [];
    SPORTS.forEach(function (k) { franchises(k).forEach(function (f) { var n = fold(f.name || tname(k, f.key)); var i = n.indexOf(q); if (i > -1 || String(f.key).toLowerCase() === q) teams.push([k, f.key, i === 0 ? 0 : 1]); }); });
    teams.sort(function (a, b) { return a[2] - b[2]; });
    var pl = [];
    (INDEX || []).forEach(function (e) { var n = e[8], i = n.indexOf(q); if (i < 0) return; pl.push([e, (i === 0 || n[i - 1] === " ") ? 0 : 1]); });
    pl.sort(function (a, b) { return a[1] - b[1] || b[0][7] - a[0][7]; });
    return { teams: teams.slice(0, 6), players: pl.slice(0, 12).map(function (x) { return x[0]; }), more: Math.max(0, pl.length - 12) };
  }
  function renderResults(inp, res, rollEl) {
    var r = search(inp.value);
    if (!r) { res.hidden = true; rollEl.hidden = false; return; }
    rollEl.hidden = true; res.hidden = false;
    var h = "";
    if (r.teams.length) {
      h += '<div class="dgrp">Teams</div><div class="dlist">' + r.teams.map(function (x) {
        return '<button type="button" class="drow" data-team="' + x[0] + "|" + esc(String(x[1])) + '">' + badge(x[0], x[1]) + '<span class="dn"><b>' + esc(tname(x[0], x[1])) + "</b><small>" + SHORT[x[0]] + " · team</small></span>" + CHEV + "</button>";
      }).join("") + "</div>";
    }
    if (r.players.length) {
      h += '<div class="dgrp">Players</div><div class="dlist">' + r.players.map(function (e) {
        return '<button type="button" class="drow" data-player="' + e[1] + "|" + e[2] + '"><span class="av" style="--c:' + accent(e[1]) + '">' + esc(initials(e[0])) + '</span><span class="dn"><b>' + esc(e[0]) + "</b><small>" + SHORT[e[1]] + " · " + esc(e[3]) + " · " + slabel(e[1], e[4]) + "–" + String(slabel(e[1], e[5])).slice(-2) + " · " + esc(abbr(e[1], canon(e[1], e[6]))) + "</small></span>" + CHEV + "</button>";
      }).join("") + "</div>";
    }
    if (!INDEX) h += '<p class="dnote">Loading players…</p>';
    else if (!r.teams.length && !r.players.length) h = '<p class="dnote">Nothing called “' + esc(inp.value.trim()) + '” in the data yet.</p>';
    if (r.more) h += '<p class="dnote">+' + r.more + " more players. Keep typing to narrow it down.</p>";
    res.innerHTML = h;
  }

  /* ---------- profiles ---------- */
  function playerProfile(k, i, D) {
    var p = D.players[i], se = p[3], pref = D.pref, keys = pref[p[2]] || pref["*"] || pref[Object.keys(pref)[0]];
    var lab = function (key) { return D.labels[key] || key; };
    var tot = [0, 0, 0], teams = [], last = null;
    se.forEach(function (r) {
      for (var j = 0; j < 3; j++) tot[j] += +r[3 + j] || 0;
      var c = canon(k, r[1]);
      if (c !== last) { teams.push([c, r[0], r[0]]); last = c; } else teams[teams.length - 1][2] = r[0];
    });
    var peak = se.reduce(function (a, r) { return (+r[3]) > (+a[3]) ? r : a; }, se[0]);
    var max = Math.max.apply(null, se.map(function (r) { return +r[3] || 0; })) || 1;
    var h = '<div class="pf" style="--c:' + accent(k) + '"><div class="pf-head"><span class="av big">' + esc(initials(p[0])) + '</span><div><span class="pf-k">' + SHORT[k] + " · " + esc(p[1]) + '</span><h3 id="pf-h">' + esc(p[0]) + '</h3><span class="pf-sub">' + slabel(k, se[0][0]) + " to " + slabel(k, se[se.length - 1][0]) + " · " + se.length + " seasons · " + teams.length + " team" + (teams.length > 1 ? "s" : "") + "</span></div></div>";
    h += '<div class="pf-tot">' + keys.map(function (key, j) { return '<div><span>Career ' + esc(lab(key)) + '</span><b>' + Math.round(tot[j]).toLocaleString("en-US") + "</b></div>"; }).join("") + "</div>";
    h += '<div class="pf-sec"><div class="pf-sk">Team journey</div><div class="pf-teams">' + teams.map(function (t) {
      return '<button type="button" class="drow" data-team="' + k + "|" + esc(String(t[0])) + '">' + badge(k, t[0]) + '<span class="dn"><b>' + esc(tname(k, t[0])) + "</b><small>" + slabel(k, t[1]) + (t[2] !== t[1] ? "–" + slabel(k, t[2]) : "") + "</small></span></button>";
    }).join("") + "</div></div>";
    h += '<div class="pf-sec"><div class="pf-sk">' + esc(lab(keys[0])) + " by season <span>peak " + slabel(k, peak[0]) + ": " + fmt(peak[3]) + '</span></div><div class="bars" role="img" aria-label="' + esc(lab(keys[0])) + ' by season">' +
      se.map(function (r) { var v = +r[3] || 0; return '<span class="bar' + (r === peak ? " pk" : "") + '" style="--h:' + Math.max(3, Math.round(v / max * 100)) + '%" title="' + slabel(k, r[0]) + ": " + fmt(v) + '"><i></i><em>' + String(r[0]).slice(2) + "</em></span>"; }).join("") + "</div></div>";
    h += '<div class="pf-sec"><div class="pf-sk">Season by season</div><div class="tbl-wrap"><table class="pft"><thead><tr><th>Season</th><th>Team</th><th>G</th>' + keys.map(function (key) { return "<th>" + esc(lab(key)) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      se.slice().reverse().map(function (r) { return "<tr" + (r === peak ? ' class="pk"' : "") + "><td>" + slabel(k, r[0]) + "</td><td>" + esc(abbr(k, canon(k, r[1]))) + "</td><td>" + (r[2] || "—") + "</td><td>" + fmt(r[3]) + "</td><td>" + fmt(r[4]) + "</td><td>" + fmt(r[5]) + "</td></tr>"; }).join("") + "</tbody></table></div></div>";
    var games = (window.EBK && EBK.live && EBK.live[k]) || [];
    h += '<div class="pf-cta">' + [["career-path", "Career Path"], ["higher-lower", "Higher / Lower"], ["stat-line", "Stat Line"]].filter(function (g) { return games.indexOf(g[0]) > -1; }).map(function (g) { return '<a href="/' + k + "/" + g[0] + '">' + g[1] + " " + ARROW + "</a>"; }).join("") + "</div></div>";
    return h;
  }
  function teamProfile(k, key, D) {
    var rows = [], seasons = {};
    D.players.forEach(function (p, i) {
      var n = 0, v = 0, y0 = null, y1 = null;
      p[3].forEach(function (r) { if (String(canon(k, r[1])) === String(key)) { n++; v += +r[3] || 0; seasons[r[0]] = 1; if (y0 === null) y0 = r[0]; y1 = r[0]; } });
      if (n) rows.push([i, n, v, y0, y1]);
    });
    rows.sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; });
    var ys = Object.keys(seasons).map(Number).sort(function (a, b) { return a - b; });
    var h = '<div class="pf" style="--c:' + accent(k) + '"><div class="pf-head">' + badge(k, key, true) + '<div><span class="pf-k">' + SHORT[k] + ' · team</span><h3 id="pf-h">' + esc(tname(k, key)) + '</h3><span class="pf-sub">' + (ys.length ? slabel(k, ys[0]) + " to " + slabel(k, ys[ys.length - 1]) + " · " : "") + rows.length + " players in the data</span></div></div>";
    h += '<div class="pf-sec"><div class="pf-sk">Longest-serving players <span>seasons with the team</span></div><div class="dlist">' + rows.slice(0, 10).map(function (r) {
      var p = D.players[r[0]], pk = (D.pref[p[2]] || D.pref["*"] || D.pref[Object.keys(D.pref)[0]])[0];
      return '<button type="button" class="drow" data-player="' + k + "|" + r[0] + '"><span class="av" style="--c:' + accent(k) + '">' + esc(initials(p[0])) + '</span><span class="dn"><b>' + esc(p[0]) + "</b><small>" + esc(p[1]) + " · " + slabel(k, r[3]) + (r[4] !== r[3] ? "–" + slabel(k, r[4]) : "") + " · " + fmt(Math.round(r[2])) + " " + esc(String(D.labels[pk] || pk).toLowerCase()) + '</small></span><span class="mled">' + r[1] + "</span></button>";
    }).join("") + "</div></div>";
    h += '<div class="pf-cta"><a href="/' + k + "/team?t=" + encodeURIComponent(key) + '">Open Team Study ' + ARROW + "</a>" + ((window.EBK && EBK.isLive && EBK.isLive(k, "player-grid")) ? '<a href="/' + k + '/player-grid">Player Grid ' + ARROW + "</a>" : "") + "</div></div>";
    return h;
  }
  function dialog() {
    var d = $("#pfdlg");
    if (d) return d;
    d = document.createElement("dialog"); d.id = "pfdlg"; d.setAttribute("aria-labelledby", "pf-h");
    d.innerHTML = '<button type="button" class="pfx" aria-label="Close">×</button><div class="pfbody"></div>';
    document.body.appendChild(d);
    $(".pfx", d).addEventListener("click", function () { d.close(); });
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); else openFrom(e); });
    return d;
  }
  function show(promise) {
    var d = dialog(), body = $(".pfbody", d);
    body.innerHTML = '<div class="pf"><p class="dnote">Loading…</p></div>';
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
    promise.then(function (html) { body.innerHTML = html; body.scrollTop = 0; })
      .catch(function () { body.innerHTML = '<div class="pf"><p class="dnote">Couldn’t load that profile. Try again in a moment.</p></div>'; });
  }
  function openFrom(e) {
    var b = e.target.closest && e.target.closest("[data-player],[data-team]");
    if (!b) return;
    e.preventDefault();
    if (b.dataset.player) { var x = b.dataset.player.split("|"); show(loadSport(x[0]).then(function (D) { return playerProfile(x[0], +x[1], D); })); }
    else { var y = b.dataset.team.split("|"); show(loadSport(y[0]).then(function (D) { return teamProfile(y[0], y[1], D); })); }
  }
  function statLab() {
    var panel = $(".dpanel");
    if (!panel) return;
    var inp = $("[data-dsearch]", panel), res = $("[data-dres]", panel), rollEl = $("[data-roll]", panel);
    rollEl.addEventListener("click", function (e) { var b = e.target.closest("[data-try]"); if (!b) return; inp.value = b.getAttribute("data-try"); inp.focus(); inp.dispatchEvent(new Event("input", { bubbles: true })); });
    inp.addEventListener("focus", function () { loadIndex().then(function () { if (inp.value) renderResults(inp, res, rollEl); }).catch(function () {}); }, { once: true });
    inp.addEventListener("input", function () { if (!INDEX) loadIndex().then(function () { renderResults(inp, res, rollEl); }).catch(function () {}); renderResults(inp, res, rollEl); });
    panel.addEventListener("click", openFrom);
  }

  function init() {
    try { h2h(); } catch (e) {}
    try { deepCut(); } catch (e) {}
    try { deepBag(); } catch (e) {}
    try { meta(); } catch (e) {}
    try { statLab(); } catch (e) {}
  }
  window.EBKLab = { team: tname, abbr: function (k, code) { return abbr(k, canon(k, code)); } };      // for the scorer's board in home-places.js
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
