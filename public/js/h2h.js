/* EBK · Head-to-Head play engine (rooms model).
   - Ranked: rated 1v1, random mode + category, per-sport Elo.
   - Private room: host picks the mode, up to eight players, unrated, share a code.
   Everyone in a room generates the IDENTICAL question sequence from the room
   seed; only live streaks sync. Highest final streak wins. The per-question
   timer is deadline-based so tabbing out / lagging cannot buy extra time.

   The page is one place: the players' tunnel (js/tunnel.js) is the lobby and the wait, the locker room is the
   private room, the walk out is the countdown, the match is played on the sport's own floor (ebk-surfaces.js) and
   ends on the shared result screen (ebk-result.js). Markup hosts: #place #lobby #match. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sfx = (n) => { try { window.EBKS && EBKS.play(n); } catch (e) {} };
  const esc = (s) => String(s == null ? "" : s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]));
  const moves = () => !!(window.EBKMotion && EBKMotion.on);
  const dress = (n) => { if (window.EBKLooks) EBKLooks.dress(n); };
  const relabel = (b, t) => { if (b) (b.querySelector(".lb") || b).textContent = t; };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  (function () {
    if (!window.EBKF) { const s = document.createElement("script"); s.src = "/js/ebk-firebase.js?v=82fb812a"; document.head.appendChild(s); }
    if (!window.EBKH) { const s = document.createElement("script"); s.src = "/js/ebk-h2h.js?v=b3df5e2d"; document.head.appendChild(s); }
  })();

  function seededRng(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    let a = (h ^= h >>> 16) >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const TIME_LIMIT = 7000, LAMPS = 7;
  const SPORTS = ["nfl", "nba", "mlb", "nhl", "cfb", "soccer"];
  const SPORT = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College", soccer: "Soccer" };
  const SPORT_LONG = { cfb: "College football", soccer: "Premier League" };
  const BALL = { nfl: 3, nba: 0, mlb: 2, nhl: 1, cfb: 6, soccer: 4 };
  const SEQ_MAX = 50;

  const CP = {
    nfl: { fmt: (y) => "" + y, facts: ["position", "draft", "college", "career", "teampath"],
      posNames: { QB: "Quarterback", RB: "Running Back", FB: "Fullback", HB: "Running Back", WR: "Wide Receiver", TE: "Tight End", DE: "Defensive End", DT: "Defensive Tackle", NT: "Nose Tackle", DL: "Defensive Lineman", EDGE: "Edge Rusher", LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker", MLB: "Middle Linebacker", CB: "Cornerback", S: "Safety", FS: "Free Safety", SS: "Strong Safety", DB: "Defensive Back" },
      notable: [["fantasy_points_ppr", 60], ["passing_yards", 1200], ["rushing_yards", 450], ["receiving_yards", 450], ["def_sacks", 5], ["tackles", 75], ["def_interceptions", 3], ["def_fumbles_forced", 3], ["def_pass_defended", 12]] },
    nba: { fmt: (y) => (y - 1) + "-" + ("" + y).slice(2), facts: ["position", "career", "teampath"],
      posNames: { PG: "Guard", SG: "Guard", G: "Guard", SF: "Forward", PF: "Forward", F: "Forward", C: "Center" },
      notable: [["ppg", 10], ["pts", 500], ["rpg", 6], ["apg", 4]] },
    mlb: { fmt: (y) => "" + y, facts: ["position", "career", "teampath"],
      posNames: { P: "Pitcher", C: "Catcher", "1B": "First Base", "2B": "Second Base", "3B": "Third Base", SS: "Shortstop", OF: "Outfield", DH: "Designated Hitter" },
      notable: [["hr", 12], ["hits", 120], ["rbi", 60], ["runs", 60], ["sb", 20], ["w", 8], ["k", 100], ["sv", 10]] },
    nhl: { fmt: (y) => (y - 1) + "-" + ("" + y).slice(2), facts: ["position", "career", "teampath"],
      posNames: { C: "Center", L: "Left Wing", R: "Right Wing", D: "Defense", G: "Goalie", F: "Forward" },
      notable: [["pts", 30], ["g", 15], ["a", 20], ["w", 15], ["sv", 600], ["so", 3]] },
    cfb: { fmt: (y) => "" + y, facts: ["position", "career", "teampath"],
      posNames: { QB: "Quarterback", RB: "Running Back", FB: "Fullback", WR: "Wide Receiver", TE: "Tight End", DL: "Defensive Line", DE: "Defensive End", DT: "Defensive Tackle", LB: "Linebacker", OLB: "Outside Linebacker", ILB: "Inside Linebacker", CB: "Cornerback", S: "Safety", SS: "Strong Safety", FS: "Free Safety", DB: "Defensive Back", ATH: "Athlete" },
      notable: [["pyd", 1500], ["ptd", 12], ["ryd", 600], ["rtd", 8], ["recyd", 600], ["rec", 40], ["rectd", 6], ["tkl", 60], ["sk", 6]] },
    soccer: { fmt: (y) => (y - 1) + "-" + ("" + y).slice(2), facts: ["position", "career", "teampath"],
      posNames: { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" },
      notable: [["goals", 3], ["assists", 3], ["minutes", 1500], ["saves", 40], ["pts", 80], ["cs", 8]] },
  };

  const dataCache = {};
  async function loadData(sport) {
    if (dataCache[sport]) return dataCache[sport];
    const url = EBKD.dataUrl(sport);
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) throw new Error("data " + res.status);
    dataCache[sport] = EBKD.inflate(await res.json());
    return dataCache[sport];
  }
  // read the players while nobody is moving yet, so the walk out does not stutter
  const early = {};
  function warmData(sport) { return early[sport] || (early[sport] = loadData(sport).catch(() => { early[sport] = null; })); }
  let colleges = null;
  async function loadColleges() {
    if (colleges) return colleges;
    try { const r = await fetch("/data/colleges.json", { cache: "force-cache" }); colleges = r.ok ? await r.json() : {}; }
    catch (e) { colleges = {}; }
    return colleges;
  }
  const MODES = ["higher-lower", "career-path"];
  const MODE_LABEL = { "higher-lower": "Higher or lower", "career-path": "Career path" };
  const long = (s) => SPORT_LONG[s] || SPORT[s] || String(s).toUpperCase();
  const cleanCat = (s) => String(s || "").replace(/^[^A-Za-z0-9]+/, "");            // rooms made by an older page carry an emoji here
  // "Passing Yards" -> "passing yards", "Points / Game" -> "points per game", "RBI" stays
  const phrase = (s) => cleanCat(s).replace(/ \/ Game/i, " per game").replace(/\b[A-Z](?=[a-z])/g, (c) => c.toLowerCase());
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13l6 6L21 5"/></svg>', CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';

  const M = {
    id: null, role: null, unsub: null, room: null,
    sport: null, mode: null, cat: null, league: null,
    data: null, seq: [], idx: 0, streak: 0, done: false, locked: false,
    started: false, ended: false, eloApplied: false, deadline: 0, _cat: null, _pool: null,
  };
  const V = { view: "", pick: "nfl", user: undefined, tunnel: null, floor: null, busy: false, seen: {}, away: false, tick: null, since: 0, result: null };

  function authReady(cb) { const tick = () => { (window.EBKF && EBKF.onChange) ? EBKF.onChange(cb) : setTimeout(tick, 60); }; tick(); }
  const uid = () => (window.EBKH && EBKH.uid && EBKH.uid()) || (window.EBKF && EBKF.user && EBKF.user.uid);
  const nameOf = (p) => (p && p.name) || "Player";
  // what fits across a back: the last name, or as much of a long handle as stays readable (KarlMaloneFan99 plays as Karl; the plate has it all)
  function backName(n) {
    const ws = n.trim().split(/\s+/), w = ws[ws.length - 1].length > 2 ? ws[ws.length - 1] : ws[0]; if (w.length <= 9) return w;
    let s = ""; for (const p of w.split(/(?<=[a-z])(?=[A-Z0-9])|[_.\-]+/)) { if ((s + p).length > 9) break; s += p; } return s.length > 2 ? s : w.slice(0, 8) + ".";
  }
  function playerList(room) { const ps = room.players || {}; return Object.keys(ps).filter((u) => !(M.ghosts && M.ghosts[u])).map((u) => Object.assign({ uid: u }, ps[u])); }
  const others = (room) => playerList(room).filter((p) => p.uid !== uid());

  // ===================== THE TUNNEL =====================
  const place = $("#place"), lobby = $("#lobby"), match = $("#match");
  function tunnel() { if (!V.tunnel && window.EBKTunnel) V.tunnel = EBKTunnel.mount($(".hh-tunnel", place)); return V.tunnel; }
  function dropTunnel() { if (V.tunnel) { V.tunnel.destroy(); V.tunnel = null; } }
  // what is painted on the two walls
  function wall(side, name, sub, fresh) {
    const el = $(side === "you" ? ".tn-you" : ".tn-them"); if (!el) return; const b = $("b", el), s = $("span", el);
    if (b.textContent !== name) { b.textContent = name; b.style.setProperty("--fit", Math.min(1, 8 / Math.max(...name.split(/\s+/).map((w) => w.length), name.length / 2)).toFixed(2)); }
    s.textContent = sub; el.hidden = false; el.classList.remove("wet"); if (fresh && moves()) { void el.offsetWidth; el.classList.add("wet"); }
  }

  // ===================== LOBBY =====================
  const LINE = "Same questions, same clock. One miss ends your run, and the longer run wins.";
  function balls() {
    return '<fieldset class="hh-balls" id="rk-sport"><legend class="sr">Sport</legend>' + SPORTS.map((s) =>
      `<label class="hh-ball" data-sport="${s}"><input type="radio" name="sport" value="${s}"${s === V.pick ? " checked" : ""}><i style="background-image:url(/img/home/rack-ball-${BALL[s]}.webp)"></i><span>${SPORT[s]}</span></label>`).join("") + "</fieldset>";
  }
  function renderLobby() {
    V.view = "lobby"; stopTick(); document.documentElement.classList.remove("hh-in"); match.hidden = true; lobby.hidden = false; place.hidden = false; place.className = "hh-place";
    lobby.className = "hh-lobby"; lobby.innerHTML = balls() +
      '<div class="hh-band"><div class="hh-say"><h1>Head-to-Head</h1><p class="hh-line">' + LINE + "</p></div>" +
      '<div class="hh-act"><p class="hh-elo" id="rk-elo"></p>' +
      '<div id="signgate" hidden><button type="button" class="btn-main" id="h2h-signin" data-stub="Players">Sign in to play</button></div>' +
      '<div id="setup"><button type="button" class="btn-main" id="btn-ranked" data-stub="Live game">Find a match</button></div>' +
      '<p class="hh-msg" id="lobby-msg" role="status"></p></div>' +
      '<div class="hh-private" id="private"><h2>Play a friend</h2><p>Open a private room for up to eight. It doesn&rsquo;t touch your rating.</p><button type="button" class="btn-second" id="private-sign" hidden>Sign in to open a room</button>' +
      '<div class="hh-room"><button type="button" class="btn-second" id="btn-create">Open a room</button><form class="hh-join" id="join-form"><label class="field"><span>Room code</span><input id="join-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" /></label><button class="btn-second" id="btn-join">Join</button></form></div></div></div>';
    dress(lobby); window.EBKLooks && EBKLooks.ball && EBKLooks.ball(V.pick); wall("you", "You", "Unranked"); $("#mu-elo") || $(".tn-you span").setAttribute("id", "mu-elo"); wall("them", "Next opponent", "Waiting");
    const t = tunnel(); if (t) { t.man(null); t.walk(0.7, 0); t.light(0.4, 0); t.lamps("on", { bang: true }); }
    ["#h2h-signin", "#private-sign"].forEach((b) => $(b).addEventListener("click", () => window.EBKopenAuth && EBKopenAuth()));
    $("#btn-ranked").addEventListener("click", () => act("ranked"));
    $("#btn-create").addEventListener("click", () => act("create"));
    $("#join-form").addEventListener("submit", (e) => { e.preventDefault(); act("join"); });
    $("#join-code").addEventListener("input", (e) => { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (v !== e.target.value) e.target.value = v; });
    $("#rk-sport").addEventListener("change", (e) => { V.pick = e.target.value; window.EBKLooks && EBKLooks.ball && EBKLooks.ball(V.pick); const i = $("i", e.target.parentNode); if (moves() && i.animate) { i.animate([{ transform: "none" }, { transform: "translateY(-46px) rotate(-40deg)", easing: "cubic-bezier(.5,0,.9,.5)" }, { transform: "translateY(0) scale(1.1,.86)", offset: 0.62 }, { transform: "translateY(-10px)", offset: 0.8 }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.1,.6,.4,1)" }); setTimeout(() => sfx(V.pick === "nhl" ? "thunk" : "bounce"), 340); } showElo(); });
    gate();
  }
  // who is here: nobody yet, somebody signed out, or a player
  function gate() {
    if (V.view !== "lobby") return; const on = !!V.user, known = V.user !== undefined;
    $("#signgate").hidden = !known || on; $("#private-sign").hidden = !known || on; $("#setup").hidden = known && !on; $("#private").classList.toggle("off", known && !on); $$("#btn-create, #btn-join, #join-code").forEach((e) => { e.disabled = !on; });
    const b = $("#btn-ranked"); if (known) b.removeAttribute("aria-busy"); else b.setAttribute("aria-busy", "true");
    if (known && !on) { $("#rk-elo").textContent = "Your name goes on the wall. Your rating starts at 1,000."; $(".tn-you span").textContent = "Not signed in"; }
    if (on) showElo();
  }
  async function showElo() {
    const el = $("#rk-elo"), s = V.pick; if (!el || !V.user || !window.EBKH) return;
    try {
      const e = await EBKH.myEloFor(s); if (s !== V.pick || !$("#rk-elo")) return;
      $("#rk-elo").textContent = "Your " + long(s) + " rating is " + Number(e).toLocaleString("en-US") + ".";
      const w = $(".tn-you span"), t = Number(e).toLocaleString("en-US") + " " + SPORT[s]; if (w.textContent !== t) wall("you", "You", t, V.view === "lobby" && /\d/.test(w.textContent));
    }
    catch (e) { el.textContent = ""; }
  }
  function lobbyMsg(t, bad, near) { const el = $("#lobby-msg"), home = $(near === "join" ? ".hh-private" : ".hh-act"); if (el && home && el.parentNode !== home) home.appendChild(el); if (el) { el.textContent = t || ""; el.classList.toggle("bad", !!bad); if (t && bad) el.scrollIntoView({ block: "nearest" }); } }

  async function randomConfig(sport) {
    const data = await loadData(sport);
    const mode = Math.random() < 0.5 ? "higher-lower" : "career-path";
    if (mode === "higher-lower") {
      const cats = data.categories || [];
      const c = cats[(Math.random() * cats.length) | 0] || { key: "", label: "" };
      return { mode, sport, cat: c.key, catLabel: c.label };
    }
    return { mode, sport, cat: "", catLabel: "" };
  }

  async function act(kind) {
    if (V.busy) return; const btn = $(kind === "ranked" ? "#btn-ranked" : kind === "create" ? "#btn-create" : "#btn-join");
    if (kind === "join" && !$("#join-code").value) { lobbyMsg("Type the room code first.", true, kind); $("#join-code").focus(); return; }
    V.busy = true; V.how = kind; lobbyMsg("", false, kind); btn.setAttribute("aria-busy", "true");
    const slow = setTimeout(() => lobbyMsg("Still trying. The connection is slow.", false, kind), 6000);
    try {
      let res; const sport = V.pick;
      if (kind === "ranked") {
        warmData(sport);
        res = await EBKH.findRanked(sport, V.skip);
        if (!res) { await warmData(sport); const cfg = await randomConfig(sport); res = await EBKH.createRoom(Object.assign({ rated: true, cap: 2 }, cfg)); }
      } else if (kind === "create") {
        res = await EBKH.createRoom({ mode: "higher-lower", sport, cat: "", catLabel: "", rated: false, cap: 8 });
      } else res = await EBKH.joinByCode($("#join-code").value);
      enterRoom(res.id, res.role);
    } catch (e) { const t = e && e.message; lobbyMsg(t && /[.]$/.test(t) && !/firebase|permission/i.test(t) ? t : "That didn’t work. Check your connection and try again.", true, kind); }
    clearTimeout(slow); V.busy = false; btn.removeAttribute("aria-busy");
  }

  // ===================== ROOM CONTROL =====================
  function enterRoom(id, role) {
    if (M.unsub) M.unsub(); clearTimeout(V.dead); V.dead = 0; Object.assign(M, { ghosts: {}, falling: false, id, role, room: null, started: false, ended: false, done: false, locked: true, eloApplied: false, streak: 0, idx: 0, seq: [] }); V.seen = {}; V.away = false;
    M.unsub = EBKH.listen(id, onRoom, connLost, roomGone);
  }
  function leaveRoom(words) {
    if (M.unsub) M.unsub(); M.unsub = null; M.room = null; M.started = false; clearTimeout(V.dead); V.dead = 0; stopTick(); timerStop();
    renderLobby(); if (words) lobbyMsg(words, true); const h = $("h1", lobby); h.tabIndex = -1; h.focus({ preventScroll: true });
  }
  function roomGone() { if (M.started || !M.unsub) return; leaveRoom(M.role === "host" ? "Your search stopped. Start it again when you’re ready." : "The host closed the room."); }
  // a ranked room nobody is minding: remember it, leave it, look for the next one
  function seekAgain() {
    const id = M.id, host = M.role === "host", since = V.since; V.skip = V.skip || {}; V.skip[id] = 1;
    if (V.how !== "ranked") { leaveRoom("That player isn’t there any more."); quit(id, host); return; }
    leaveRoom(); quit(id, host); V.again = since; act("ranked");
  }
  // out of a room that has not started: the host takes it down, a guest gives the seat back
  function quit(id, host) { if (!id) return; if (host) EBKH.cancel(id); else EBKH.progress(id, { streak: 0, done: true }); }
  addEventListener("pagehide", () => { if (M.unsub && M.role === "host" && !M.started && M.room && M.room.rated && M.room.status === "lobby") EBKH.cancel(M.id); });

  function connLost() {
    if (!M.started) { leaveRoom("Connection lost. Check your internet and try again."); return; }
    say("Connection lost. Your run still counts here, but the other side can’t see it.", true);
  }
  addEventListener("offline", () => { if (M.started && !M.ended) say("You’re offline. The clock keeps running, and your score goes through when you’re back.", true); else if (V.view !== "lobby") $(".hh-line") && ($(".hh-line").textContent = "You’re offline. Nobody can find you until you’re back."); else lobbyMsg("You’re offline.", true); });
  addEventListener("online", () => { if (M.started && !M.ended) { say(""); live(); } else if (V.view === "lobby") lobbyMsg(""); });

  function onRoom(room) {
    if (!SPORTS.includes(room.sport)) { leaveRoom("That room can’t be opened here."); return; }
    M.room = room;
    if (room.status === "lobby") {
      if (room.rated) searching(room); else lockerRoom(room);
      // ranked auto-starts once two players are in
      const inn = playerList(room), cap = room.cap || 2;
      if (room.rated && inn.length >= cap) {
        if (inn.some((p) => p.done)) { if (M.role === "host") seekAgain(); }          // they left before it began
        else if (M.role === "host") EBKH.start(M.id);
        else if (!V.dead) V.dead = setTimeout(() => { V.dead = 0; if (M.room && M.room.status === "lobby" && !M.started) seekAgain(); }, 8000);
      }
      return;
    }
    if (!M.started) { M.started = true; beginMatch(room).catch((e) => { const w = "Couldn’t start the match. " + (e && e.message && !/^data/.test(e.message) ? e.message : "The questions didn’t load."); try { EBKH.progress(M.id, { streak: 0, done: true }); } catch (x) {} leaveRoom(w); }); return; }
    if (V.playing) { standings(); live(); maybeResult(); }
  }

  function stopTick() { clearInterval(V.tick); V.tick = null; }
  const clock = (s) => Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);

  /* ---------- waiting in the dark: one lamp, your ball, and a long tunnel ---------- */
  function searching(room, re) {
    if (V.view === "search" && V.roomId === M.id) return; V.roomId = M.id;
    const from = V.view; V.view = "search"; V.since = V.again || Date.now(); V.again = 0; V.opened = Date.now(); place.hidden = false; lobby.hidden = false; match.hidden = true; lobby.className = "hh-lobby hh-search";
    const sport = room.sport, code = room.code;
    lobby.innerHTML = '<div class="hh-dribble hh-' + sport + '" aria-hidden="true"><i style="background-image:url(/img/home/rack-ball-' + BALL[sport] + '.webp)"></i></div>' +
      '<div class="hh-band"><div class="hh-say"><h1 tabindex="-1">' + (re ? "Waiting for " + esc(re) : "Looking for an opponent") + '</h1><p class="hh-line">' + (re ? "It’s a rematch, so no rating is at stake. The room opens when " + esc(re) + " says yes." : long(sport) + ", ranked. The game is drawn at random. You start as soon as somebody walks in.") + "</p></div>" +
      '<div class="hh-act"><p class="hh-elo"><span id="waited">You have waited 0:00.</span></p><button type="button" class="btn-second" id="btn-leave">Stop looking</button></div>' +
      '<div class="hh-private"><p class="hh-more" id="more">' + (re || !code ? "" : "A friend can take this spot with the code <b>" + esc(code) + "</b>.") + "</p></div></div>";
    dress(lobby); wall("them", re || "Next opponent", re ? "Rematch" : "Waiting"); $(".tn-them").classList.add("dim"); if (V.user) showElo();
    const t = tunnel(); if (t) { t.man(null); t.walk(0.9, 700); t.light(0.10, 900); t.lamps("one", { bang: true, gap: 0.11 }); }
    $("#btn-leave").addEventListener("click", () => { const id = M.id, host = M.role === "host" && !re; V.stopRematch = true; leaveRoom(); if (!re) quit(id, host); });
    if (from) $("h1", lobby).focus({ preventScroll: true });
    stopTick(); V.tick = setInterval(() => { const s = Math.floor((Date.now() - V.since) / 1000), w = $("#waited"); if (!w) return; if (!re && M.role === "host" && Date.now() - V.opened > 540000 && navigator.onLine) { seekAgain(); return; }          // a fresh room before others take this one for an abandoned one
      w.textContent = "You have waited " + clock(s) + "."; if (s === 45 && !re && code) $("#more").innerHTML = "It’s quiet right now. Keep this open, or send a friend the code <b>" + esc(code) + "</b>."; }, 1000);
  }

  /* ---------- the locker room ---------- */
  const CIRCLE = '<svg class="mk" viewBox="0 0 120 50" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" d="M3 29C-3 9 36 1 66 2c34 1 55 11 52 26-3 15-42 21-68 19C22 45-3 38 2 21 7 8 28 3 48 2"/></svg>';
  function lockerRoom(room) {
    if (V.warmed !== room.sport) { V.warmed = room.sport; setTimeout(() => warmData(room.sport), 900); }
    const host = M.role === "host", ps = playerList(room).filter((p) => !p.done).sort((a, b) => (b.uid === room.hostUid) - (a.uid === room.hostUid)), n = Math.max(room.cap || 8, ps.length);
    if (V.view !== "locker" || V.roomId !== M.id) {
      V.view = "locker"; V.roomId = M.id; stopTick(); V.seats = []; place.hidden = false; place.className = "hh-place hh-off"; match.hidden = true; lobby.hidden = false; lobby.className = "hh-locker"; dropTunnel();
      const field = (id, word, body) => '<div class="wb-row" id="' + id + '-row"><span class="wb-k" id="' + id + '-k">' + word + "</span>" + body + "</div>";
      const radios = (id, list, words) => '<div class="wb-set" id="' + id + '" role="radiogroup" aria-labelledby="' + id + '-k">' + list.map((v) => `<label><input type="radio" name="${id}" value="${v}"${host ? "" : " disabled"}><span>${words[v]}</span>${CIRCLE}</label>`).join("") + "</div>";
      lobby.innerHTML = '<div class="lk-wall"><div class="lk-say"><h1 tabindex="-1">Private room</h1><p id="lk-line"></p></div><div class="lk-code"><p><span>Room code</span><b class="h2h-code">' + esc(room.code) + '</b></p><button type="button" class="btn-second" id="btn-copy">Send the code</button><p class="sr" role="status" id="lk-said"></p></div></div>' +
        '<ol class="lk-stalls n' + n + '" id="lk-stalls" aria-label="Players">' + Array.from({ length: n }, () => '<li class="stall"><i class="stall-lit"></i><span class="plate"></span></li>').join("") + "</ol>" +
        '<div class="lk-floor"><section class="wb" aria-label="Match setup">' + field("seg-mode", "Game", radios("seg-mode", MODES, MODE_LABEL)) + field("cfg-sport", "Sport", radios("cfg-sport", SPORTS, SPORT)) +
        field("cfg-cat", "Stat", host ? '<select id="cfg-cat" aria-labelledby="cfg-cat-k"></select>' : '<b id="cfg-cat"></b>') + '<i class="wb-pen" aria-hidden="true"></i></section>' +
        '<div class="lk-go"><p class="hh-msg" id="lobby-msg" role="status"></p>' + (host ? '<button type="button" class="btn-main" id="btn-start" data-stub="Tip-off">Start the match</button>' : "") + '<button type="button" class="link-quiet" id="btn-leave">' + (host ? "Close the room" : "Leave the room") + "</button></div></div>";
      dress(lobby); scrollTo(0, 0); $("h1", lobby).focus({ preventScroll: true });
      $("#btn-leave").addEventListener("click", () => { const id = M.id; leaveRoom(); quit(id, host); });
      $("#btn-copy").addEventListener("click", sendCode);
      if (host) {
        $("#seg-mode").addEventListener("change", (e) => EBKH.setConfig(M.id, { mode: e.target.value }));
        $("#cfg-sport").addEventListener("change", (e) => EBKH.setConfig(M.id, { sport: e.target.value, cat: "", catLabel: "" }));
        $("#cfg-cat").addEventListener("change", (e) => { const o = e.target.selectedOptions[0]; EBKH.setConfig(M.id, { cat: e.target.value, catLabel: o ? o.textContent.trim() : e.target.value }); });
        $("#btn-start").addEventListener("click", () => { if (playerList(M.room).filter((p) => !p.done).length >= 2 && (M.room.mode !== "higher-lower" || M.room.cat)) { $("#btn-start").setAttribute("aria-busy", "true"); EBKH.start(M.id); } });
      }
    }
    // the stalls: whoever is new gets a light and a shirt on the hanger, whoever left takes it along
    const seats = V.seats; seats.forEach((u, i) => { if (u && !ps.some((p) => p.uid === u)) seats[i] = null; }); ps.forEach((p) => { if (!seats.includes(p.uid)) { const f = seats.findIndex((u) => !u); if (f >= 0) seats[f] = p.uid; else seats.push(p.uid); } });
    $$(".stall", lobby).forEach((li, i) => {
      const p = seats[i] && ps.find((x) => x.uid === seats[i]), was = li.dataset.u || ""; if ((p ? p.uid : "") === was && li.dataset.on) return; li.dataset.on = 1; li.dataset.u = p ? p.uid : "";
      const me = p && p.uid === uid(), j = $(".jersey", li); if (j) j.remove(); li.className = "stall" + (p ? " on" : "") + (me ? " me" : ""); li.style.setProperty("--d", (V.lit ? 0 : i * 0.14).toFixed(2) + "s");
      $(".plate", li).innerHTML = p ? "<b>" + esc(nameOf(p)) + "</b>" + (p.uid === room.hostUid ? "<span>Host</span>" : me ? "<span>You</span>" : "") : '<span class="sr">Open</span>';
      if (p) { const w = backName(nameOf(p)); li.insertAdjacentHTML("beforeend", '<span class="jersey ' + (me ? "mine" : "") + '" aria-hidden="true"><b style="--k:' + Math.min(1, 6.5 / Math.max(4, w.length)).toFixed(2) + '">' + esc(w) + '</b><i class="lk-num">' + (i + 1) + "</i></span>"); if (moves()) setTimeout(() => sfx("thunk"), V.lit ? 0 : i * 140); }
    }); V.lit = true;
    // the whiteboard
    $$("#seg-mode input", lobby).forEach((r) => { r.checked = r.value === room.mode; }); $$("#cfg-sport input", lobby).forEach((r) => { r.checked = r.value === room.sport; });
    $("#cfg-cat-row").hidden = room.mode !== "higher-lower"; if (host) fillCats(room); else $("#cfg-cat").textContent = cleanCat(room.catLabel) || "Not picked yet";
    const few = ps.length < 2, noStat = room.mode === "higher-lower" && !room.cat; if (host) { const b = $("#btn-start"); const no = few || noStat; if (no) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); b.disabled = no; }
    $("#lk-line").textContent = few ? "Send the code to a friend. Every stall is a seat." : ps.length + " players are in. " + (host ? "Start when everybody is here." : "The host starts the match.");
    lobbyMsg(host ? (few ? "You need one more player." : noStat ? "The stats are loading." : "") : "Waiting for " + nameOf(ps.find((p) => p.uid === room.hostUid) || { name: room.hostName }) + " to start.");
  }
  async function fillCats(room) {
    const sel = $("#cfg-cat"); if (!sel || room.mode !== "higher-lower") return;
    if (sel.dataset.sport !== room.sport) {
      sel.dataset.sport = room.sport; sel.innerHTML = "<option>Loading</option>"; sel.disabled = true;
      try { const d = await loadData(room.sport); if (sel.dataset.sport !== room.sport) return; sel.innerHTML = (d.categories || []).map((c) => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join(""); sel.disabled = false; }
      catch (e) { sel.dataset.sport = ""; sel.innerHTML = "<option>Didn’t load</option>"; lobbyMsg("The stats didn’t load. Pick the sport again.", true); return; }
    }
    if (sel.disabled) return;          // still loading: the menu only holds a placeholder
    // the first stat on the list is a real choice, not just what the menu happens to show
    const cur = M.room && M.room.id === room.id ? M.room : room;
    if (!cur.cat && sel.options.length && cur.sport === sel.dataset.sport) EBKH.setConfig(M.id, { cat: sel.options[0].value, catLabel: sel.options[0].textContent }); else if (cur.cat) sel.value = cur.cat;
  }
  async function sendCode() {
    const code = M.room && M.room.code, b = $("#btn-copy"), text = "Play me Head-to-Head on Elite Ball Knowledge. Room code " + code + "\nhttps://eliteballknowledge.web.app/h2h";
    const told = (t) => { relabel(b, t); $("#lk-said").textContent = t; clearTimeout(V.tc); V.tc = setTimeout(() => relabel(b, "Send the code"), 2600); };
    try { if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(text); told("Copied"); } catch (e) { told("Read them " + code); }
  }

  /* ---------- somebody is here: lamps on, they walk in, you walk out together ---------- */
  function walkOut(room) {
    const opp = others(room), one = opp.length === 1, who = one ? nameOf(opp[0]) : opp.length + " players", from = V.view; stopTick(); V.view = "walk"; V.lit = false; lobby.hidden = false; place.hidden = false; place.className = "hh-place"; lobby.className = "hh-lobby hh-walk"; scrollTo(0, 0);
    document.documentElement.classList.add("hh-in"); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const what = (room.mode === "higher-lower" ? "Higher or lower" + (room.catLabel ? ", " + phrase(room.catLabel) : "") : "Career path") + ". " + long(room.sport) + (room.rated ? ", ranked." : ", unrated.");
    lobby.innerHTML = '<div class="hh-count" aria-hidden="true"></div><div class="hh-band"><div class="hh-say"><h1>' + (one ? esc(who) + " is here" : "Everybody is here") + '</h1><p class="hh-line">' + esc(what) + '</p></div><p class="sr" role="status" id="hh-told"></p></div><i class="hh-white"></i>';
    const t = tunnel(), on = moves(), fast = from === "search"; $(".tn-them").classList.remove("dim"); $(".tn-them").hidden = true; wall("you", "You", room.rated ? Number((room.players[uid()] || {}).elo || 1000).toLocaleString("en-US") + " " + SPORT[room.sport] : "");
    if (t) { if (!fast) { t.walk(0.7, 0); t.light(0.1, 0); } t.lamps("on", { bang: true, gap: 0.09 }); t.light(0.62, 900); t.man(12.5, 3000, 27); t.walk(5.4, 3700); }
    const box = $(".hh-count"), told = $("#hh-told"); told.textContent = (one ? who + " is here. " : "") + "Starting in three.";
    return (async () => {
      await wait(on ? 620 : 200); if (V.view !== "walk") return; wall("them", who, one ? (room.rated ? Number(opp[0].elo || 1000).toLocaleString("en-US") + " " + SPORT[room.sport] : "In your room") : opp.map(nameOf).join(", ").slice(0, 60), true); await wait(on ? 380 : 200);
      for (const k of [3, 2, 1]) { box.innerHTML = '<b class="lk-num">' + k + "</b>"; sfx(k === 1 ? "whistle" : "click"); await wait(on ? 720 : 700); if (V.view !== "walk") return; }
      box.innerHTML = ""; if (on) { if (t) t.light(1.4, 420); $(".hh-white").classList.add("go"); await wait(430); }
    })();
  }

  // ===================== MATCH =====================
  async function beginMatch(room) {
    try { window.EBKA && EBKA.send("start"); } catch (e) {}
    M.sport = room.sport; M.mode = room.mode; M.cat = room.cat; V.playing = false;
    // seats given back in the lobby are not players of this match
    if (V.view === "locker" || V.view === "search") { const gone = playerList(room).filter((p) => p.done); if (gone.length && playerList(room).length - gone.length >= 2) gone.forEach((p) => { M.ghosts[p.uid] = 1; }); }
    // the ground is laid while you are still in the tunnel
    match.innerHTML = '<div class="dp hh-game" id="hh-game"><div class="dp-ground" aria-hidden="true"></div><div class="sb" id="sb"><div id="standings"></div><div class="sb-lamps" aria-hidden="true">' + "<i></i>".repeat(LAMPS) + '</div><p class="sb-say" id="h2h-sub" role="status"></p></div><div class="dp-band dp-q" id="stage"></div></div><div id="result" hidden></div>';
    match.hidden = false; const walk = walkOut(room); V.floor = window.EBKDepth ? EBKDepth.ground($(".dp-ground", match)) : null; if (V.floor) { V.floor.set(room.sport, { under: true }); const bl = ground().ball; if (room.sport === "nba" && innerWidth / innerHeight >= 0.85 && bl && bl.home) bl.home(3.45); }
    M.league = window[room.sport.toUpperCase()];
    if (!M.league) throw new Error("Unknown sport \"" + room.sport + "\". Try refreshing.");
    await early[room.sport]; M.data = await loadData(room.sport);
    if (room.mode === "career-path" && CP[room.sport].facts.includes("college")) await loadColleges();
    M.seq = room.mode === "higher-lower" ? genHL(room) : genCP(room);
    M.done = false; M.ended = false; M.eloApplied = false;
    // back in a match you had already begun: the run goes on where it stood
    const mine = (room.players || {})[uid()] || {}; M.streak = mine.streak || 0; M.idx = M.streak;
    try { window.__H2H = M; } catch (e) {}
    await walk; if (!M.started || V.view !== "walk") return;
    V.view = "match"; V.playing = true; lobby.hidden = true; lobby.innerHTML = ""; place.hidden = true; dropTunnel(); match.classList.add("in"); setTimeout(() => match.classList.remove("in"), 700);
    standings(); live(); V.stall = setInterval(stalled, 1000);
    if (mine.done) { M.done = true; over(); maybeResult(); } else nextRound();
  }
  const ground = () => (V.floor && V.floor.floor()) || { play() {}, heat() {}, light() {}, text() {} };

  /* ---------- the scoreboard: you on the left, them on the right, the lamps between ---------- */
  function standings() {
    const el = $("#standings"); if (!el || !M.room) return; const all = playerList(M.room), arr = all.filter((p) => p.uid === uid()).concat(all.filter((p) => p.uid !== uid()).sort((a, b) => (b.streak || 0) - (a.streak || 0) || (a.uid < b.uid ? -1 : 1)));
    el.className = all.length > 2 ? "many" : ""; $("#sb").classList.toggle("sb-many", all.length > 2);
    arr.forEach((p, i) => {
      const me = p.uid === uid(), s = me ? Math.max(M.streak, p.streak || 0) : p.streak || 0, done = me ? M.done || p.done : p.done; let row = $('.stand[data-u="' + CSS.escape(p.uid) + '"]', el);
      if (!row) { row = document.createElement("div"); row.className = "stand" + (me ? " me" : ""); row.dataset.u = p.uid; row.innerHTML = '<span class="st-name">' + (me ? "You" : esc(nameOf(p))) + '</span><b class="st-streak lk-num">' + s + '</b><span class="st-flag"></span>'; row.dataset.s = s; el.appendChild(row); }
      if (el.children[i] !== row) el.insertBefore(row, el.children[i]);
      if (+row.dataset.s !== s) { row.dataset.s = s; const b = $(".st-streak", row); b.textContent = s; if (moves() && b.animate) b.animate([{ transform: "perspective(300px) rotateX(-88deg)" }, { transform: "perspective(300px) rotateX(18deg)", offset: 0.6 }, { transform: "none" }], { duration: 300, easing: "ease-out" }); if (!me) sfx("click"); }
      if (row.classList.contains("done") !== !!done) { row.classList.toggle("done", !!done); $(".st-flag", row).textContent = done ? "Out" : ""; if (done && !me && V.playing) sfx("thunk"); }
      const k = V.seen[p.uid] = V.seen[p.uid] || { s: -1, at: Date.now() }; if (k.s !== s || k.d !== done) { k.s = s; k.d = done; k.at = Date.now(); k.away = false; }
    });
  }
  function say(t, bad) { const e = $("#h2h-sub"); if (e && e.textContent !== t) { e.textContent = t; e.classList.toggle("bad", !!bad); } }
  // what the numbers mean right now
  function live() {
    if (!M.room || M.ended || !navigator.onLine) return; const opp = others(M.room), best = opp.reduce((a, p) => (p.streak || 0) > (a.streak || 0) || !a.uid ? p : a, {}), n = nameOf(best), s = best.streak || 0, out = opp.length && opp.every((p) => p.done), two = opp.length === 1;
    if (!M.done) say(!out ? (two ? (s > M.streak ? n + " is " + (s - M.streak) + " ahead." : s < M.streak ? "You are " + (M.streak - s) + " ahead." : M.streak ? "All square." : "First miss ends your run.") : s + M.streak === 0 ? "First miss ends your run." : s > M.streak ? n + " leads on " + s + "." : s < M.streak ? "You lead the room." : "You share the lead.") : M.streak > s ? "You have won. See how far you can go." : (two ? n + " is out at " + s : "Everybody else is out. " + n + " got " + s) + ". " + (M.streak === s ? "One more wins it." : "Get to " + (s + 1) + " and you win."));
    else { say(""); const w = $("#hh-wait"); if (w) w.textContent = waitWords(opp.filter((p) => !p.done), best); }
  }
  function waitWords(left, best) {
    if (!left.length) return "That’s everybody."; const p = left.reduce((a, b) => ((b.streak || 0) > (a.streak || 0) ? b : a)), s = p.streak || 0, d = M.streak - s, n = nameOf(p);
    if (V.away) return n + " hasn’t moved for a while and may have left. You can wait, or go."; if (left.length > 1) return left.length + " players are still going. The best of them is on " + s + ".";
    return n + " is on " + s + " and still going. " + (d > 0 ? (d === 1 ? "One more to catch you." : d + " more to catch you.") : d === 0 ? "The next one passes you." : "You can’t catch that any more.");
  }
  // nobody answers slower than the clock: no movement for 20 s means that side is probably gone
  function stalled() {
    if (M.ended || !M.room) { clearInterval(V.stall); return; } if (!M.done) return; const left = others(M.room).filter((p) => !p.done), gone = left.length && left.every((p) => V.seen[p.uid] && Date.now() - Math.max(V.seen[p.uid].at, V.doneAt || 0) > 20000);
    if (gone !== V.away) { V.away = !!gone; live(); const b = $("#btn-go"); if (b) b.hidden = !gone; }
  }

  // ---- hardened timer (deadline-based: tabbing out can't pause it) ----
  let tTO = null, tTick = null;
  function lamps(k) { const box = $(".sb-lamps"); if (!box || +box.dataset.k === k) return; box.dataset.k = k; $$("i", box).forEach((l, i) => { l.className = i < k ? "" : "out"; }); box.classList.toggle("low", k <= 2 && k > 0); if (k <= 2 && k > 0 && !M.locked) sfx("click"); }
  function timerStart() {
    M.deadline = Date.now() + TIME_LIMIT; lamps(LAMPS);
    clearTimeout(tTO); clearInterval(tTick);
    tTO = setTimeout(() => onAnswer(null), TIME_LIMIT + 40);
    tTick = setInterval(() => { if (M.locked) return; lamps(Math.max(0, Math.ceil((M.deadline - Date.now()) / 1000))); if (Date.now() >= M.deadline) onAnswer(null); }, 100);
  }
  function timerStop() { clearTimeout(tTO); clearInterval(tTick); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !M.locked && M.deadline && Date.now() >= M.deadline) onAnswer(null); });

  function nextRound() {
    if (M.done) return;
    if (M.idx >= M.seq.length - (M.mode === "higher-lower" ? 1 : 0)) { bust(true); return; }
    M.locked = false;
    (M.mode === "higher-lower" ? renderHL() : renderCP());
    timerStart();
  }

  function onAnswer(choice) {
    if (M.locked) return;
    M.locked = true;
    timerStop();
    const late = choice == null || Date.now() > M.deadline + 250;
    if (choice != null && Date.now() > M.deadline + 250) choice = null; // late click = timeout
    const correct = (M.mode === "higher-lower") ? checkHL(choice) : checkCP(choice);
    ground().play(correct ? "right" : "wrong"); if (window.EBKFX) EBKFX[correct ? "right" : "wrong"](null); else sfx(correct ? "correct" : "wrong");
    if (correct) {
      M.streak++; ground().heat(Math.min(5, Math.floor(M.streak / 2)));
      EBKH.progress(M.id, { streak: M.streak });
      reveal(true, choice); standings(); live(); M.idx++;
      setTimeout(() => { if (!M.done && V.playing) nextRound(); }, 900);
    } else { M.falling = true; EBKH.progress(M.id, { streak: M.streak, done: true });          // told at once: closing the tab during the reveal must not leave them waiting
      if (late) lamps(0); reveal(false, choice, late); setTimeout(() => bust(false), 1100); }
  }

  function bust(completed) {
    if (M.done || !V.playing) return;
    M.done = true; timerStop();
    sfx(completed ? "best" : "over");
    if (!M.falling) EBKH.progress(M.id, { streak: M.streak, done: true }); M.falling = false;
    over(completed); standings(); live(); maybeResult();
  }
  // your run is over, theirs is not: the house lights go down and you watch their number
  function over(completed) {
    V.doneAt = Date.now(); V.away = false; const st = $("#stage"); if (!st) return; ground().heat(0); ground().light(0.34); ground().text([]); $("#hh-game").classList.add("hh-down"); lamps(0);
    st.className = "dp-band hh-over"; st.innerHTML = '<div class="dp-say"><h2 tabindex="-1">' + (completed ? "You cleared every question. " + M.streak + " in a row." : M.streak ? "Your run ended at " + M.streak + "." : "Out on the first one.") + '</h2><p id="hh-wait" role="status"></p></div><div class="dp-do"><button type="button" class="btn-second" id="btn-go" hidden>Leave the match</button></div>';
    dress(st); $("#btn-go").addEventListener("click", () => leaveRoom()); $("h2", st).focus({ preventScroll: true });
  }

  // a match moves the rating once, also when its room is opened again later
  function counted(id, add) { let l = []; try { l = JSON.parse(localStorage.getItem("ebk_h2h_rated") || "[]"); if (add) localStorage.setItem("ebk_h2h_rated", JSON.stringify(l.concat(id).slice(-60))); } catch (e) {} return l.indexOf(id) >= 0; }

  function maybeResult() {
    if (!M.room) return;
    const ps = M.room.players || {};
    const meEntry = ps[uid()];
    const iDone = (meEntry && meEntry.done && !M.falling) || M.done;
    const r = $("#result"); if (!r) return;
    if (!iDone) return;
    const arr = playerList(M.room);
    const allDone = arr.length >= 2 && arr.every((p) => p.done);
    if (!allDone) return;
    if (M.ended) return; M.ended = true; clearInterval(V.stall);
    arr.sort((a, b) => (b.streak || 0) - (a.streak || 0));
    const top = arr[0].streak || 0;
    const mine = meEntry ? (meEntry.streak || 0) : M.streak;
    const winners = arr.filter((p) => (p.streak || 0) === top);
    const cls = mine === top && winners.length === 1 ? "win" : mine === top ? "tie" : "lose";

    const rated = M.room.rated && arr.length === 2 && !M.eloApplied && !counted(M.id) && EBKH.age(M.room) < 36e5, opp = arr.find((p) => p.uid !== uid());
    if (rated) {
      M.eloApplied = true; counted(M.id, true);
      const myPre = (meEntry && meEntry.elo) || 1000, oppPre = (opp && opp.elo) || 1000;
      const result = mine > (opp ? opp.streak : 0) ? 1 : mine < (opp ? opp.streak : 0) ? 0 : 0.5;
      EBKH.applyElo(M.sport, myPre, oppPre, result).then((nw) => {
        if (nw != null) eloLine(myPre, nw);
      }).catch(() => { const e = $("#elo-line"); if (e) e.textContent = "Your rating didn’t update. It will not change for this match."; });
    }
    if (M.role === "host") EBKH.finishRoom(M.id);
    setTimeout(() => finalScreen(arr, mine, cls, rated, opp), moves() ? 650 : 0);
  }
  function eloLine(was, now) {
    const e = $("#elo-line"); if (!e) { V.elo = [was, now]; return; } const d = now - was, f = (n) => Number(n).toLocaleString("en-US"), words = (n) => "Your " + long(M.sport) + " rating " + (d ? "went " + (d > 0 ? "up " : "down ") + Math.abs(d) + ", to <b>" + f(n) + "</b>." : "stays at <b>" + f(n) + "</b>.");
    if (!moves() || !d) { e.innerHTML = words(now); return; } let i = 0; const n = 14, t = setInterval(() => { i++; e.innerHTML = words(Math.round(was + d * i / n)); if (i >= n) clearInterval(t); }, 45);
  }
  function finalScreen(arr, mine, cls, rated, opp) {
    if (!M.ended || !$("#result")) return; const r = $("#result"), two = arr.length === 2, on = nameOf(opp), them = opp ? opp.streak || 0 : 0; V.view = "final"; V.playing = false;
    if (V.floor) { ground().destroy && ground().destroy(); V.floor = null; } const board = $("#sb"); $("#hh-game").remove(); r.hidden = false; r.className = "dp dp-over"; scrollTo(0, 0);
    const line = cls === "win" ? "You win." : cls === "tie" ? (two ? "A tie." : "Tied at the top.") : "You lost.", place_ = arr.findIndex((p) => p.uid === uid()) + 1;
    V.result = EBKResult.show({
      host: r, game: "h2h", gameName: "Head-to-Head", sport: M.sport, score: mine, max: null, unit: "in a row", kind: cls === "win" ? "great" : cls === "tie" ? "fair" : mine ? "miss" : "zero", line,
      note: two ? "You got " + mine + ", " + on + " got " + them + "." : cls === "win" ? "Nobody in the room got further." : "You finished " + ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"][place_ - 1] + " of " + arr.length + ".",
      shareText: (cls === "win" ? "I won a Head-to-Head on EBK" : cls === "tie" ? "We tied a Head-to-Head on EBK" : "I lost a Head-to-Head on EBK") + (two ? ", " + Math.max(mine, them) + " to " + Math.min(mine, them) : ", " + mine + " in a row") + ". " + long(M.sport) + ", " + MODE_LABEL[M.mode].toLowerCase() + ".\n\nhttps://eliteballknowledge.web.app/h2h?utm_source=share",
      onReplay: rematch, next: { href: "/h2h?sport=" + M.sport, title: M.room.rated ? "New opponent" : "New match", why: "" },
    });
    relabel($(".rz-replay", r), "Rematch"); const note = $(".rz-note", r);
    if (rated) { note.insertAdjacentHTML("beforeend", ' <span class="hh-elo2" id="elo-line">Working out your rating.</span>'); if (V.elo) { eloLine(V.elo[0], V.elo[1]); V.elo = null; } }
    // the same scoreboard comes back down over the result with the final score on it
    const rz = $(".rz", r), top = arr[0].streak || 0; if (!board || !rz) return; board.classList.add("sb-end"); $(".sb-lamps", board).remove(); $$(".stand", board).forEach((row) => { const p = arr.find((x) => x.uid === row.dataset.u); row.classList.remove("done"); $(".st-flag", row).textContent = ""; row.classList.toggle("lost", !!p && (p.streak || 0) < top); });
    const last = $("#h2h-sub", board); last.removeAttribute("id"); last.removeAttribute("role"); last.className = "sb-say"; last.textContent = "Final"; rz.appendChild(board);
  }

  /* ---------- rematch: both sides work out the same new code from the old room, the old host opens it ---------- */
  function rematchCode(seed) { const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", r = seededRng(seed + "|rematch"); let s = ""; for (let i = 0; i < 5; i++) s += A[(r() * A.length) | 0]; return s; }
  async function rematch() {
    const old = M.room, host = M.role === "host", code = rematchCode(old.seed), opp = others(old), who = host ? (opp.length === 1 ? nameOf(opp[0]) : "the others") : old.hostName || nameOf(old.players[old.hostUid]);
    if (M.unsub) M.unsub(); M.unsub = null; M.started = false; match.hidden = true; match.innerHTML = ""; V.stopRematch = false; document.documentElement.classList.remove("hh-in"); V.roomId = null; M.id = null;
    try {
      if (host) { const res = await EBKH.createRoom({ mode: old.mode, sport: old.sport, cat: old.cat, catLabel: old.catLabel, rated: false, cap: 8, code }); enterRoom(res.id, res.role); return; }
      V.view = "final"; searching({ sport: old.sport }, who); const end = Date.now() + 60000;
      while (Date.now() < end) {
        try { const res = await EBKH.joinByCode(code); if (V.stopRematch) return; enterRoom(res.id, res.role); return; } catch (e) {}
        await wait(3000); if (V.stopRematch) return;
      }
      leaveRoom(who + " didn’t come back. Find another match, or open a room.");
    } catch (e) { leaveRoom("The rematch didn’t open. Check your connection and try again."); }
  }

  // ===================== HIGHER / LOWER =====================
  function genHL(room) {
    const rng = seededRng(room.seed + "|hl|" + room.cat);
    M._cat = (M.data.categories || []).find((c) => c.key === room.cat) || { key: room.cat, label: room.cat, decimals: 0 };
    // same eligibility rule as solo play; deterministic given identical data,
    // so both clients still generate the identical sequence from the seed
    const pool = M.data.players.filter((p) => EBKD.hlEligible(p, room.cat, M._cat.label, room.sport || M.sport));
    const chain = []; let prev = null, prevVal = null;
    for (let i = 0; i < SEQ_MAX + 1 && pool.length; i++) {
      // ties are unanswerable (higher/lower only): bounded retries, then a
      // deterministic forward scan that guarantees a non-tying pick
      let pick = null;
      for (let t = 0; t < 80; t++) { const c = pool[(rng() * pool.length) | 0]; if (c !== prev && c.stats[room.cat] !== prevVal) { pick = c; break; } }
      if (!pick) {
        const start = (rng() * pool.length) | 0;
        for (let t = 0; t < pool.length; t++) {
          const c = pool[(start + t) % pool.length];
          if (c !== prev && c.stats[room.cat] !== prevVal) { pick = c; break; }
        }
      }
      if (!pick) break; // every remaining value ties — end the sequence early
      chain.push(pick); prev = pick; prevVal = pick.stats[room.cat];
    }
    return chain;
  }
  const NF = {};      // cached Intl formatter per decimal count
  const fmtN = (v, d) => (NF[d || 0] || (NF[d || 0] = new Intl.NumberFormat("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }))).format(Number(v));
  const seasonOf = (p) => p.seasonLabel || (p.season ? CP[M.sport].fmt(p.season) : "");
  const teamName = (t) => (M.league ? M.league.name(t) : t) || t || "";
  const when = (p) => [seasonOf(p), teamName(p.team)].filter(Boolean).join(" ");
  const whenH = (p) => esc(when(p)).replace(/\d{4}-\d{2}/, '<span class="nb">$&</span>');   // a season never breaks over two lines
  // the number on the ground is what you have to beat
  // and the ball never sits on it: the lettering stops short of the ball, on the wide court the ball waits beside it
  const CUT = { nba: [0, 1.15], nhl: [0.4, 0.4], nfl: [0.5, 0.45], cfb: [0.5, 0.45], soccer: [0.5, 0.5], mlb: [0, 0] };
  // on a phone the scoreboard hangs over the far end, and with a full room it is taller still: the lettering starts below it
  const LOW = { mlb: [[-1.75, -13.1, 3.5, 2.6], [-1.75, -12.2, 3.5, 2]], nba: [null, [-1.65, -11.45, 3.3, 2.65]] };
  function paint(v, c) { const low = innerWidth / innerHeight < 0.85 && LOW[M.sport]; ground().text([{ text: v, size: 1, color: c }], { cut: CUT[M.sport], comma: true, rect: low ? low[others(M.room).length > 1 ? 1 : 0] : null }); }
  // a career has five lines of clues, so on a phone there is no ground left to paint on
  function mark(v, c) { if (innerWidth > 820) paint(v, c); else ground().text([]); }
  function renderHL() {
    const a = M.seq[M.idx], c = M.seq[M.idx + 1], cat = M._cat, st = $("#stage"), v = fmtN(a.stats[cat.key], cat.decimals), what = phrase(cat.label);
    st.className = "dp-band dp-q dp-call dp-two";
    st.innerHTML = '<div class="dp-say"><h2 tabindex="-1"><span class="dp-given">' + esc(a.name) + ", " + whenH(a) + ': <b class="dp-n">' + v + "</b> " + esc(what) + (M.sport === "cfb" ? ", bowl games included" : "") + ".</span> Was " + esc(c.name) + ", " + whenH(c) + ', higher or lower?</h2><div class="dp-foot"><p class="dp-hint"><span class="fine">Left arrow for lower, right arrow for higher.</span></p><p class="dp-told" role="status"></p></div></div>' +
      '<div class="dp-picks" role="group" aria-label="Answers"><button type="button" class="answer answer--lo" data-dir="lower"><span class="lb">Lower</span></button><button type="button" class="answer answer--hi" data-dir="higher"><span class="lb">Higher</span></button></div>';
    dress(st); paint(v); $$("[data-dir]", st).forEach((b) => b.addEventListener("click", () => onAnswer(b.dataset.dir))); $("h2", st).focus({ preventScroll: true });
  }
  function checkHL(choice) {
    if (choice == null) return false;
    const a = M.seq[M.idx], c = M.seq[M.idx + 1], k = M._cat.key;
    return (choice === "higher") === (c.stats[k] > a.stats[k]);
  }
  // right or wrong, in words and on the ground
  function reveal(ok, choice, late) {
    const st = $("#stage"), told = $(".dp-told", st), hint = $(".dp-hint", st); if (!told) return; let fact;
    if (M.mode === "higher-lower") {
      const c = M.seq[M.idx + 1], a = M.seq[M.idx], k = M._cat.key, v = fmtN(c.stats[k], M._cat.decimals), right = c.stats[k] > a.stats[k] ? "higher" : "lower"; fact = c.name + ", " + v + " " + (v === "1" ? phrase(M._cat.label).replace(/([a-z])s$/, "$1") : phrase(M._cat.label)) + "."; paint(v, ok ? null : "#ff929b");
      $$("[data-dir]", st).forEach((b) => { b.setAttribute("aria-disabled", "true"); b.tabIndex = -1; b.classList.toggle("is-right", b.dataset.dir === right); b.classList.toggle("is-wrong", b.dataset.dir === choice && !ok); });
    } else { const n = M.seq[M.idx].m.name; fact = n + "."; markCP(choice); mark(n.replace(/,? (Jr|Sr|II|III|IV|V)\.?$/i, "").split(" ").slice(1).join(" ") || n, ok ? null : "#ff929b"); }
    told.innerHTML = '<b class="' + (ok ? "ok" : "no") + '">' + (ok ? TICK + "Right." : CROSS + (late ? "Out of time." : "No.")) + "</b> " + esc(fact); if (hint) hint.hidden = true;
  }

  // ===================== CAREER PATH =====================
  function buildCareers() {
    const cfg = CP[M.sport], people = M.data.people || {}, L = M.league;
    const careers = new Map();
    for (const p of M.data.players) {
      if (!p.id) continue;
      let c = careers.get(p.id);
      if (!c) { const bio = people[p.id] || {}; c = { id: p.id, name: p.name, pos: p.pos, headshot: p.headshot, college: bio.college || "", dy: bio.draftYear, dr: bio.draftRound, dp: bio.draftPick, dt: bio.draftTeam || "", years: new Map(), notable: false }; careers.set(p.id, c); }
      c.years.set(p.season, p.teams ? (p.teams.includes(p.team) ? p.teams : p.teams.concat(p.team)) : [p.team]);
      if (p.headshot && !c.headshot) c.headshot = p.headshot;
      if (cfg.notable.some(([k, thr]) => (p.stats[k] || 0) >= thr)) c.nSeasons = (c.nSeasons || 0) + 1;
      if (cfg.notable.some(([k, thr]) => (p.stats[k] || 0) >= thr * 2)) c.star = true;
    }
    const pool = [];
    for (const c of careers.values()) {
      // same household-name rule as solo career path (deterministic, so both
      // clients build the identical pool): a star season or 3+ notable ones
      if (!(c.star || (c.nSeasons || 0) >= 3)) continue;
      const yrs = [...c.years.keys()].sort((a, b) => a - b);
      c.min = yrs[0]; c.max = yrs[yrs.length - 1]; c.count = yrs.length;
      // every club incl. traded stints; same ordering as solo career-path.js
      const path = [];
      for (const y of yrs)
        for (const k of c.years.get(y).map((t) => L.keyOf(t))) if (path[path.length - 1] !== k) path.push(k);
      c.path = path; pool.push(c);
    }
    pool.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return pool;
  }
  function genCP(room) {
    const rng = seededRng(room.seed + "|cp");
    const pool = buildCareers(); M._pool = pool;
    const cfg = CP[room.sport];
    const take = (arr) => arr.splice((rng() * arr.length) | 0, 1)[0];
    const shuf = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    const seq = []; const used = new Set();
    for (let i = 0; i < SEQ_MAX && pool.length; i++) {
      let m = null;
      for (let t = 0; t < 60; t++) { const c = pool[(rng() * pool.length) | 0]; if (!used.has(c.id)) { m = c; break; } }
      if (!m) m = pool[(rng() * pool.length) | 0];
      used.add(m.id);
      let cand = pool.filter((o) => o.id !== m.id && o.max >= m.min - 8 && o.min <= m.max + 8);
      if (cand.length < 6) cand = pool.filter((o) => o.id !== m.id);
      const byPos = {}; cand.forEach((o) => { (byPos[o.pos] = byPos[o.pos] || []).push(o); });
      const picks = [];
      if (byPos[m.pos] && byPos[m.pos].length) picks.push(take(byPos[m.pos]));
      for (const pk of shuf(Object.keys(byPos).filter((p) => p !== m.pos))) { if (picks.length >= 3) break; if (byPos[pk].length) picks.push(take(byPos[pk])); }
      const rest = cand.filter((o) => !picks.includes(o));
      while (picks.length < 3 && rest.length) picks.push(take(rest));
      seq.push({ m: m, hiddenIdx: (rng() * cfg.facts.length) | 0, opts: shuf(picks.concat([m]).map((o) => ({ id: o.id, name: o.name }))) });
    }
    return seq;
  }
  function cpFacts(c) {
    const cfg = CP[M.sport], E = window.EBKEras;      // clubs under the names they had in the years played (club-eras.js)
    const draft = c.dy ? `${c.dy}, round ${c.dr || "?"}, pick ${c.dp || "?"}${c.dt ? ", " + (E ? E.name(M.sport, M.league, c.dt, c.dy) : teamName(c.dt)) : ""}` : "Undrafted";
    const all = {
      position: ["Position", cfg.posNames[c.pos] || c.pos],
      draft: ["Draft", draft],
      college: ["College", c.college || "Unknown"],
      career: ["Career", `${cfg.fmt(c.min)} to ${cfg.fmt(c.max)}, ${c.count} season${c.count > 1 ? "s" : ""}`],
      teampath: ["Teams", E ? E.stays(M.sport, M.league, [...c.years.keys()].sort((a, b) => a - b), c.years).map((s) => s.name.replace(/, then /g, " then ")).join(", ") : c.path.map(teamName).join(", ")],
    };
    return cfg.facts.map((key) => all[key]);
  }
  function renderCP() {
    const q = M.seq[M.idx], fs = cpFacts(q.m), st = $("#stage");
    st.className = "dp-band dp-q dp-four hh-cp";
    st.innerHTML = '<div class="dp-say"><h2 tabindex="-1">Whose career is this?</h2><dl class="hh-clues">' + fs.map((f, i) => { const hid = i === q.hiddenIdx; return "<div" + (hid ? ' class="hid"' : "") + "><dt>" + f[0] + "</dt><dd>" + (hid ? "Hidden" : esc(f[1])) + "</dd></div>"; }).join("") + '</dl><div class="dp-foot"><p class="dp-hint"><span class="fine">Press 1 to 4.</span></p><p class="dp-told" role="status"></p></div></div>' +
      '<div class="dp-picks" role="group" aria-label="Answers">' + q.opts.map((o) => `<button type="button" class="answer pick opt" data-id="${esc(o.id)}"><span class="lb"><b>${esc(o.name)}</b></span><span class="pk-v"></span><span class="pk-m"></span></button>`).join("") + "</div>";
    dress(st); mark(CP[M.sport].facts[q.hiddenIdx] === "position" ? String(CP[M.sport].fmt(q.m.min)) : q.m.pos); $$(".opt", st).forEach((b) => b.addEventListener("click", () => onAnswer(b.dataset.id))); $("h2", st).focus({ preventScroll: true });
  }
  function checkCP(choice) { return choice != null && choice === M.seq[M.idx].m.id; }
  function markCP(choice) {
    const q = M.seq[M.idx];
    $$("#stage .opt").forEach((b) => { const ok = b.dataset.id === q.m.id, my = b.dataset.id === choice; b.setAttribute("aria-disabled", "true"); b.tabIndex = -1; b.classList.toggle("is-right", ok); b.classList.toggle("is-wrong", my && !ok); if (ok || my) $(".pk-m", b).innerHTML = (ok ? TICK : CROSS) + "<span>" + (ok ? (my ? "Right" : "Answer") : "Your pick") + "</span>"; });
    const cl = $$("#stage .hh-clues > div")[q.hiddenIdx]; if (cl) { cl.classList.remove("hid"); $("dd", cl).textContent = cpFacts(q.m)[q.hiddenIdx][1]; }
  }
  document.addEventListener("keydown", (e) => {
    if (M.locked || !V.playing || e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.documentElement.classList.contains("menu-open") || (e.target.closest && e.target.closest("input, select, textarea, dialog, [role=dialog]"))) return;
    if (M.mode === "higher-lower") { const d = { ArrowLeft: "lower", ArrowDown: "lower", ArrowRight: "higher", ArrowUp: "higher" }[e.key]; if (d) { e.preventDefault(); onAnswer(d); } }
    else if (/^[1-4]$/.test(e.key)) { const b = $$("#stage .opt")[+e.key - 1]; if (b) { e.preventDefault(); onAnswer(b.dataset.id); } }
  });

  // ===================== BOOT =====================
  const asked = new URLSearchParams(location.search).get("sport"); if (SPORTS.includes(asked)) V.pick = asked;
  renderLobby();
  authReady((user) => { const was = V.user; V.user = user || null; if (V.view === "lobby") gate(); else if (was && !user && !M.started) leaveRoom("You signed out."); });
  // signed out and unreachable are not the same thing
  setTimeout(() => { if (V.user === undefined) { lobbyMsg("The match server isn’t answering. Check your connection, then reload the page.", true); } else if (!V.user && !navigator.onLine) lobbyMsg("You’re offline.", true); }, 8000);
})();
