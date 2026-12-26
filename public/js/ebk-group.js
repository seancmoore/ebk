/* EBK · group tables, the part every page can need: which tables this browser sits at, and sending today's Daily Slate
   points to them. The page itself is group.js (/group). No account and no sign-in: plain Firestore REST, and the random
   id in the link is the key (rules: firestore.rules, /groups).

   localStorage ebk_groups = { me: last name used, t: [{ g: table id, n: table name, m: my id at it, me: my name, s: last row
   sent }] }. ebk-ui.js loads this file only when that exists. A row is one day of one person: { d, m, n, hl, dc, gr, ot, x },
   points of the three stops, -1 = not played. Only finished stops are sent, and a sent score never changes. ot = overtime
   (EBKDay in ebk-daily.js, 0 to 20): it only goes up. */
(function () {
  "use strict";
  if (window.EBKGroup) return;
  var KEY = "ebk_groups", GID = /^[a-z0-9]{10}$/, MID = /^[a-z0-9]{12}$/, DAY = 864e5, MOST = 12;

  function load() {
    var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    return { me: s && typeof s.me === "string" ? s.me : "", t: s && Array.isArray(s.t) ? s.t.filter(function (t) { return t && GID.test(t.g) && MID.test(t.m) && t.me; }) : [] };
  }
  function save(s) { try { if (s.t.length) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); return true; } catch (e) { return false; } }
  function seat(g) { return load().t.filter(function (t) { return t.g === g; })[0] || null; }
  function change(g, f) { var s = load(); s.t.forEach(function (t) { if (t.g === g) f(t); }); save(s); }
  function id(n) {
    var out = "", a = new Uint8Array(32);
    while (out.length < n) { crypto.getRandomValues(a); for (var i = 0; i < a.length && out.length < n; i++) if (a[i] < 252) out += "0123456789abcdefghijklmnopqrstuvwxyz"[a[i] % 36]; }
    return out;
  }

  /* ---- the database ---- */
  var cfgP = null;
  function call(path, body, method, last) {
    cfgP = cfgP || fetch("/__/firebase/init.json").then(function (r) { if (!r.ok) throw new Error("no config"); return r.json(); });
    cfgP.catch(function () { cfgP = null; });
    return cfgP.then(function (c) {
      return fetch("https://firestore.googleapis.com/v1/projects/" + c.projectId + "/databases/(default)/documents/groups/" + path + "?key=" + c.apiKey,
        { method: method || "GET", keepalive: !!last, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    });
  }
  function good(r) { if (!r.ok) { var e = new Error("answer " + r.status); e.status = r.status; throw e; } return r.json(); }
  function int(n) { return { integerValue: String(n) }; }
  function str(v) { return { stringValue: v }; }

  // the table's name, or null when there is no such table
  function open(g) { return call(g).then(function (r) { return r.status === 404 ? null : good(r).then(function (j) { return { n: j.fields.n.stringValue }; }); }); }
  function rows(g, since) {
    return call(g + ":runQuery", { structuredQuery: { from: [{ collectionId: "days" }], limit: 600, where: { fieldFilter: { field: { fieldPath: "d" }, op: "GREATER_THAN_OR_EQUAL", value: str(since) } } } }, "POST").then(good).then(function (j) {
      return j.filter(function (x) { return x.document; }).map(function (x) {
        var f = x.document.fields, n = function (k) { return parseInt(f[k] && f[k].integerValue, 10); };
        return { d: f.d.stringValue, m: f.m.stringValue, n: f.n.stringValue, hl: n("hl"), dc: n("dc"), gr: n("gr"), ot: f.ot ? n("ot") : -1 };
      });
    });
  }
  function send(t, p, last) {
    return call(t.g + "/days/" + p.d + "_" + t.m, { fields: { d: str(p.d), m: str(t.m), n: str(t.me), hl: int(p.hl), dc: int(p.dc), gr: int(p.gr), ot: int(p.ot), x: { timestampValue: new Date(Date.now() + 30 * DAY).toISOString() } } }, "PATCH", last).then(good);
  }

  function join(g, name, me) {
    var s = load(), t = { g: g, n: name, m: id(12), me: me };
    return ready().then(function () { var p = points(); return send(t, p).then(function () {
      t.s = sig(p); s = load(); s.me = me; s.t = s.t.filter(function (o) { return o.g !== g; }); s.t.unshift(t); s.t = s.t.slice(0, MOST); t.kept = save(s); return t; }); });
  }
  function make(name, me) { var g = id(10); return call(g, { fields: { n: str(name), t: int(Date.now()) } }, "PATCH").then(good).then(function () { return join(g, name, me); }); }
  function leave(g) { var s = load(); s.t = s.t.filter(function (t) { return t.g !== g; }); save(s); }

  /* ---- today's points ---- */
  function script(src) { return new Promise(function (yes, no) { var s = document.createElement("script"); s.src = src; s.onload = yes; s.onerror = no; document.head.appendChild(s); }); }
  var readyP = null;
  function ready() {
    if (!readyP) { readyP = Promise.all([window.EBKDaily || script("/js/ebk-daily.js?v=01db8f8b"), window.EBKQuiz || script("/js/quiz-core.js?v=4246f5ab")]); readyP.catch(function () { readyP = null; }); }
    return readyP;
  }
  function points() {
    var d = EBKQuiz.etDate(), L = EBKQuiz.readLegs(d), r = EBKQuiz.loadSlate(d);
    return { d: d, hl: r.picks.length >= 5 && r.hl >= 0 ? r.hl : -1, dc: L && L.deepCut.state === "done" ? L.deepCut.points : -1, gr: L && L.grid.state === "done" ? L.grid.points : -1, ot: window.EBKDay ? EBKDay.points() : -1, sport: EBKQuiz.rotationSport ? EBKQuiz.rotationSport(d) : L && L.grid.sport };
  }
  function sig(p) { return [p.d, p.hl, p.dc, p.gr, p.ot].join("|"); }

  var busy = false, wait = 0, said = [];
  // sends what is new to every table; tells the page when something went in
  function sync(last) {
    if (busy || Date.now() < wait || !load().t.length) return Promise.resolve(false);
    busy = true;
    return ready().then(function () {
      var p = points(), s = sig(p); if (p.hl < 0 && p.dc < 0 && p.gr < 0 && p.ot < 0) return false;
      return Promise.all(load().t.filter(function (t) { return t.s !== s; }).map(function (t) {
        return send(t, p, last).then(function () { change(t.g, function (x) { x.s = s; }); return true; }, function (e) {
          if (e.status === 400 || e.status === 403) change(t.g, function (x) { x.s = s; }); else wait = Date.now() + 6e4;   // refused: not again; no connection: in a minute
          return false; });
      })).then(function (r) { return r.indexOf(true) > -1; });
    }).then(function (sent) { busy = false; if (sent) said.forEach(function (f) { f(); }); return sent; }, function () { busy = false; wait = Date.now() + 6e4; return false; });
  }

  // the way back to the table from an end card that counts for it
  function link() {
    var box = document.querySelector(".rz .rz-more, .day7"), t = load().t[0]; if (!t || !box || box.querySelector(".rz-table") || !/^\/(deep-cut|slate|mystery|top-ten|four-in-common|[a-z]+\/(player-grid|career-curve|15-dollar-team))\/?$/.test(location.pathname) || /[?&]day=/.test(location.search)) return;
    var a = document.createElement("a"); a.className = "link-quiet rz-table"; a.href = "/group?g=" + t.g; a.textContent = "See your table"; box.appendChild(a);
  }

  window.EBKGroup = { GID: GID, load: load, seat: seat, open: open, rows: rows, join: join, make: make, leave: leave, ready: ready, points: points, sync: sync, onSent: function (f) { said.push(f); } };
  sync(); setInterval(function () { if (!document.hidden) { sync(); link(); } }, 3000);
  document.addEventListener("visibilitychange", function () { sync(document.hidden); });
})();
