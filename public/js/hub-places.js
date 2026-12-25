/* EBK · the six grounds of /js/hub.js: where the camera is, what is painted, what the ball does.
   Metres; x to the right, z away from you is negative. at[game] = { hit: [x0,z0,x1,z1], end: [x,z], path } */
(function () {
  "use strict";
  var CREAM = "#f3ead6", INK = "#0c1613", GREEN = "#3ddc97", NAVY = "#0c2238", P = window.EBKHubPlaces = {};
  var NAMES = { "higher-lower": "Higher or Lower", "stat-line": "Stat Line", "career-path": "Career Path", "player-grid": "Player Grid" };
  function each(o, f) { for (var k in o) f(k, o[k]); }
  // the underline: laid down after the line has arrived, as long as the word
  function under(k, d, v, w, col) { if (!d.ext) return; var y = d.w[1] + (d.uy || 0.28); k.ribbon([[d.ext[0], y], [d.ext[1], y]], w, Math.max(0, v * 2 - 1), col); }
  // a name with your best under it: the two move up together to make room, and the underline goes under both
  function lift(d, dz) { d.w0 = d.w0 || d.w; d.w = dz ? [d.w0[0], d.w0[1] + dz] : d.w0; d.uy = 0; }
  function tuck(p, d, s, x, off, cap, o, gap) { var e = p.word(s, x, d.w[1] + off, cap, o); d.ext = [Math.min(d.ext[0], e[0]), Math.max(d.ext[1], e[1])]; d.uy = off + gap; }
  function fly(f, segs) { var b = f._b; b.vis = true; b.goTo = null; b.box = null; b.catchY = 0; b.mode = "fly"; b.path = segs; b.i = 0; b.t = 0; b.from = b.p.slice(); }

  /* NFL: a play drawn on the turf. Four receivers, four games; you are the quarterback. */
  P.nfl = {
    cam: [[[0, 17, 5], [0, 0, -8.6], 0.85], [[0, 20, 6.4], [0, 0, -7.4], 0.95]],
    // the turf's own yard numbers go (names stand there); the 20 is painted back where nothing is
    def: function (def) { var s = def.setup; def.setup = function (F, S) { s(F, S); F.paint("hero", function () {}, 2048, 1024); }; },
    wide: {
      rect: [-13, -21.6, 26, 21.4], ball: [0, -1.7], h1: [-6, -21, 6, -15],
      at: {
        "higher-lower": { hit: [-9.6, -13.9, -0.9, -10.6], w: [-5.3, -11.8], max: 8.8, end: [-3.3, -11.2], path: [[-3.3, -3.1], [-3.3, -10.8]] },
        "stat-line": { hit: [0.9, -13.9, 9.6, -10.6], w: [5.1, -11.8], end: [3.3, -11.2], path: [[3.3, -3.1], [3.3, -10.8]] },
        "career-path": { hit: [-11.2, -9.9, -3.7, -6.5], w: [-7.4, -7.9], end: [-7.4, -7], path: [[-10, -3.2], [-10, -5.2], [-8, -6.9]] },
        "player-grid": { hit: [3.7, -9.9, 11.2, -6.5], w: [7.4, -7.9], end: [7.4, -7], path: [[10, -3.2], [10, -5.2], [8, -6.9]] }
      }, cap: 1.08, sub: 0.6, max: 6.5
    },
    tall: {
      rect: [-6, -21.6, 12, 24.6], ball: [-3.4, 1.6], h1: [-4.2, -21, 4.2, -15], cap: 0.86, sub: 0.5,
      at: {
        "higher-lower": { hit: [-5.6, -14, 5.6, -10.5], w: [-2.5, -11.9], end: [-2.9, -12.2], path: [[-3.6, 0.8], [-3.6, -11.4], [-3, -12.3]] },
        "stat-line": { hit: [-5.6, -10.3, 5.6, -6.5], w: [-2.5, -8], end: [-2.9, -8.4], path: [[-3.6, 0.8], [-3.6, -7.6], [-3, -8.5]] },
        "career-path": { hit: [-5.6, -6.3, 5.6, -2.3], w: [-2.5, -3.9], end: [-2.9, -4.3], path: [[-3.6, 0.8], [-3.6, -3.5], [-3, -4.4]] },
        "player-grid": { hit: [-5.6, -2.1, 5.6, 1.9], w: [-2.5, 0.3], end: [-2.9, -0.1], path: [[-3.6, 0.8], [-3.6, 0.5], [-3, -0.2]] }
      }
    },
    paint: function (p, D, best) {
      p.word("NFL", 0, p.tall ? -15.9 : -15.6, p.tall ? 4 : 4.8, { fit: p.tall ? 8.2 : 13, coat: [[12, INK]] });
      if (!p.tall) {
        for (var i = -2; i <= 2; i++) p.ring(i * 1.05, -3.2, 0.34, 0.11);
        [-3.3, 3.3, -10, 10].forEach(function (x) { p.ring(x, -2.75, 0.34, 0.11); });
        [[-8.6, -4.4], [8.6, -4.4], [-4.5, -5.4], [4.5, -5.4], [-1, -4.5], [1.1, -4.5], [0, -7], [-1.7, -9.6], [1.7, -9.6]].forEach(function (x) { p.cross(x[0], x[1], 0.27, 0.11); });
      }
      each(D.at, function (g, d) {
        p.line(d.path, 0.13, CREAM, { arrow: 0.42 }); var n = best(g, 1); lift(d, n && !p.tall ? -0.5 : 0);
        p.word(NAMES[g], d.w[0], d.w[1], D.cap, { align: p.tall ? "left" : "center", max: d.max || D.max || 8.4, keep: d }); if (n) tuck(p, d, n, d.w[0], p.tall ? 0.95 : 0.86, D.sub, { align: p.tall ? "left" : "center" }, 0.24);
      });
    },
    mark: function (k, d, v) { k.ribbon(d.path, 0.24, v, GREEN); under(k, d, v, 0.17, GREEN); },
    point: function (f, d) { f.ball.hop(0.5); },
    act: function (f, d, D, g, snd) { snd("scrape"); fly(f, [{ to: [d.end[0], 0.5, d.end[1]], apex: 3.6, T: 0.52, spin: [0, 0, 16], cb: function () { f.F.burst("grass", d.end[0], 0.1, d.end[1], 26, 1.1); f.F.burst("chalk", d.end[0], 0.1, d.end[1], 14, 0.8); f.F.ring(d.end[0], d.end[1], 0.5); snd("thunk"); } }]); return 820; }
  };

  /* NHL: the end zone from the rafters. A face-off circle each, the slot and the point. */
  P.nhl = {
    cam: [[[0, 19, 1.6], [0, 0, -7.6], 0.8], [[0, 22, 2.6], [0, 0, -5.8], 0.9]],
    wide: {
      rect: [-12, -12, 24, 13], ball: [0, -8.6], h1: [-2.4, -4, 2.4, -0.6], cap: 0.86, sub: 0.52,
      at: {
        "higher-lower": { hit: [-10.6, -11.4, -2.6, -4], w: [-6.7, -9], max: 7.6, end: [-6.6, -7.7], path: [[-0.9, -8.6], [-5.9, -7.8]] },
        "stat-line": { hit: [2.6, -11.4, 10.6, -4], w: [6.7, -9], end: [6.6, -7.7], path: [[0.9, -8.6], [5.9, -7.8]] },
        "career-path": { hit: [-10.6, -3.4, -2.6, -0.6], w: [-6.6, -1.7], end: [-6.6, -2.9], path: [[-0.8, -8.1], [-5.4, -3.2]] },
        "player-grid": { hit: [2.6, -3.4, 10.6, -0.6], w: [6.6, -1.7], end: [6.6, -2.9], path: [[0.8, -8.1], [5.4, -3.2]] }
      }
    },
    tall: {
      rect: [-6, -12, 12, 17], ball: [0, -10], h1: [-2.8, 2.3, 2.8, 4.6], cap: 0.86, sub: 0.5,
      at: {
        "higher-lower": { hit: [-5.8, -8.7, 5.8, -6.4], w: [-4.5, -7.2], al: "left", end: [-3, -8.1], path: [[-0.5, -9.8], [-2.8, -8.4]] },
        "stat-line": { hit: [-5.8, -6.3, 5.8, -4], w: [4.5, -4.8], al: "right", end: [2.7, -5.7], path: [[0.5, -9.8], [3.4, -7.8], [2.8, -6]] },
        "career-path": { hit: [-5.8, -3.9, 5.8, -1.6], w: [-4.5, -2.4], al: "left", end: [-2.7, -3.3], path: [[1.1, -4.4], [-2.4, -3.6]] },
        "player-grid": { hit: [-5.8, -1.5, 5.8, 0.9], w: [4.5, 0], al: "right", end: [2.7, -0.9], path: [[-1.1, -2], [2.4, -1.2]] }
      }
    },
    paint: function (p, D, best) {
      p.word("NHL", 0, p.tall ? 3.95 : -0.9, p.tall ? 1.6 : 2.7, { fit: p.tall ? 5 : 5.2, coat: [], color: NAVY });
      each(D.at, function (g, d) {
        p.line(d.path, 0.1, NAVY, { dash: [0.42, 0.3], arrow: 0.42 }); var n = best(g, 1);
        p.word(NAMES[g], d.w[0], d.w[1], D.cap, { coat: [[46, "#c3d5de"]], color: NAVY, max: d.max || 7, align: d.al, keep: d }); if (!n) return;
        var o = { coat: [], color: NAVY, align: d.al, max: p.tall ? 4 : 0 };
        // up high the best sits in the circle; on a phone it stands beside the name, where no pass runs through it
        if (!p.tall && d.w[1] < -5) p.word(n, d.w[0], d.w[1] + 3.4, D.sub, o);
        else if (!p.tall || g === "higher-lower" || g === "player-grid") tuck(p, d, n, d.w[0], 0.75, D.sub, o, 0.2);
        else { var L = d.al === "left"; o.max = 5.3 - (L ? d.ext[1] : -d.ext[0]); p.word(n.replace("Your best", "Best"), L ? d.ext[1] + 0.3 : d.ext[0] - 0.3, d.w[1], D.sub, o); }
      });
    },
    mark: function (k, d, v) { k.ribbon(d.path, 0.2, v, "#0b7f52"); under(k, d, v, 0.16, "#0b7f52"); },
    point: function (f, d, D) { if (d) f.ball.to(d.path[0][0] * 1.1, d.path[0][1]); else f.ball.to(D.ball[0], D.ball[1]); },
    act: function (f, d, D, g, snd) { snd("scrape"); fly(f, [{ to: [d.end[0], 0.108, d.end[1]], T: 0.34, spin: [0, 22, 0], cb: function () { f.F.burst("snow", d.end[0], 0.08, d.end[1], 60, 1.2); f.F.ring(d.end[0], d.end[1], 0.6); snd("thunk"); } }]); return 700; }
  };

  /* NBA: a shot chart. Four zones, four games; the makes marked in a zone are your best there, one ring each. */
  var RIM = [0, -13.1], R3 = 8.95;
  function arc(a0, a1, r, n) { var o = [], i; for (i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([RIM[0] + Math.cos(a) * r, RIM[1] + Math.sin(a) * r]); } return o; }
  var IN_L = [[-1.95, -14.1], [-8.8, -14.1]].concat(arc(3.05, 1.5708, R3, 16), [[0, -6.4], [-1.95, -8.4]]), IN_R = IN_L.map(function (p) { return [-p[0], p[1]]; });
  var OUT_L = [[-13.4, -14.1], [-8.95, -14.1]].concat(arc(3.05, 1.76, R3, 14), [[-2.5, -1.2], [-13.4, -1.2]]), OUT_R = OUT_L.map(function (p) { return [-p[0], p[1]]; });
  P.nba = {
    // house lights for reading the whole half: one wide spot on each corner, the third one is yours and goes where you point
    def: function (def) { var s = def.setup; def.beams = false; def.setup = function (F, S) { s(F, S); S.bank = [0.82, 0.82, 0.84, 0.8]; S.spot[0] = [-6.6, -7.4, 9.6, 0.62]; S.spot[1] = [6.6, -7.4, 9.6, 0.62]; S.spotC[0] = S.spotC[1] = [1, 0.84, 0.62]; }; },
    frame: function (S) { var a = P.at = P.at || [0, -8.5, 0], b = P.to; a[2] += ((b ? 1 : 0) - a[2]) * 0.12; if (b) { a[0] += (b[0] - a[0]) * 0.14; a[1] += (b[1] - a[1]) * 0.14; } if (a[2] > 0.01) { S.spot[2] = [a[0], a[1], 4.2, 1.5 * a[2]]; S.spotC[2] = [1, 0.9, 0.7]; } },
    cam: [[[0, 16.4, -1.2], [0, 0, -8.1], 0.85], [[0, 20.5, -1.4], [0, 0, -7.2], 0.96]],
    wide: {
      rect: [-13.6, -14.6, 27.2, 13.8], ball: [0, -7.9], h1: [-3, -3.9, 3, -1.7], cap: 1.12, sub: 0.62, max: 5.7, dy: 1.52,
      at: {
        "higher-lower": { hit: [-8.8, -14, -2, -6.2], w: [-5.2, -10.7], two: 1, end: [-5.2, -8.2], zone: IN_L, dots: [-8, -13.6, 8, 24] },
        "stat-line": { hit: [2, -14, 8.8, -6.2], w: [5.2, -10.7], two: 1, end: [5.2, -8.2], zone: IN_R, dots: [2.96, -13.6, 8, 24] },
        "career-path": { hit: [-13.2, -5.4, -4.4, -1.4], w: [-8.1, -3.5], two: 1, end: [-8.1, -5.5], zone: OUT_L, dots: [-12.6, -9.4, 3, 15] },
        "player-grid": { hit: [4.4, -5.4, 13.2, -1.4], w: [8.1, -3.5], two: 1, end: [8.1, -5.5], zone: OUT_R, dots: [10.7, -9.4, 3, 9] }
      }
    },
    tall: {
      rect: [-5.8, -14.6, 11.6, 16.6], ball: [0, -7.9], h1: [-1.7, -12.3, 1.7, -10.9], cap: 0.72, sub: 0.46, max: 3.1, dy: 1.02,
      at: {
        "higher-lower": { hit: [-5.8, -14, -2, -5.4], w: [-3.8, -10.3], two: 1, end: [-3.6, -8.4], zone: IN_L, dots: [-4.9, -7.6, 5, 20] },
        "stat-line": { hit: [2, -14, 5.8, -5.4], w: [3.8, -10.3], two: 1, end: [3.6, -8.4], zone: IN_R, dots: [2.8, -7.6, 5, 20] },
        "career-path": { hit: [-5.6, -3.9, -0.2, 1.6], w: [-2.5, -1.5], two: 1, end: [-2.6, -3], zone: [[-5.6, -5.8]].concat(arc(2.18, 1.62, R3, 8), [[-0.5, 1.7], [-5.6, 1.7]]), dots: [-4.6, 0.98, 8, 16] },
        "player-grid": { hit: [0.2, -3.9, 5.6, 1.6], w: [2.5, -1.5], two: 1, end: [2.6, -3], zone: [[5.6, -5.8]].concat(arc(0.9616, 1.5216, R3, 8), [[0.5, 1.7], [5.6, 1.7]]), dots: [1.5, 0.98, 5, 9] }
      }
    },
    paint: function (p, D, best) {
      var W = "#f7efdc", T = "#170d08", K = [];                                    // like a real floor: one solid coat of dark stain on the wood, cream only on the painted lane
      if (p.tall) { p.word("NBA", 0, -10.9, 1.35, { fit: 3.1, coat: [], color: W }); p.line([[0, -4], [0, 1.9]], 0.09, W); }
      else { p.word("NBA", 0, -1.7, 2.1, { fit: 5.4, coat: K, color: T }); p.line([[-3, -4.6], [-4.4, -1]], 0.1, W); p.line([[3, -4.6], [4.4, -1]], 0.1, W); }
      each(D.at, function (g, d) {
        var w = NAMES[g], n = best(g), s = best(g, 1), i, o = d.dots, st = p.tall ? 0.52 : 0.72, sz = p.tall ? 0.52 : 0.64;
        // the makes first, clear of the words: as many as the best, up to a full zone; a word with a best under it moves up to make room
        for (n = Math.min(n, o[3]), i = 0; i < n; i++) p.ring(o[0] + (i % o[2]) * st + (P.r(i) - 0.5) * 0.2, o[1] + (i / o[2] | 0) * sz + (P.r(i + 40) - 0.5) * 0.16, 0.17, 0.07, "#3ddc97");
        lift(d, s && !p.tall ? -0.24 : 0);
        if (d.two) { var q = w === "Higher or Lower" ? ["Higher", "or Lower"] : w.split(" "); p.word(q[0], d.w[0], d.w[1], D.cap, { mate: q[1], coat: K, color: T, max: D.max }); p.word(q[1], d.w[0], d.w[1] + D.dy, D.cap, { mate: q[0], coat: K, color: T, max: D.max, keep: d }); d.uy = D.dy + 0.27; }
        else p.word(w, d.w[0], d.w[1], D.cap, { coat: K, color: T, max: D.max, keep: d });
        if (s) p.word(s, d.w[0], d.w[1] + D.dy + (p.tall ? 0.98 : 1.16), D.sub, { coat: K, color: T, max: D.max });
      });
    },
    // the zone lights like the floor under a follow spot
    mark: function (k, d, v) { k.poly(d.zone, "#ffcf86", (k.live ? 0.10 : 0.2) * v); under(k, d, v, 0.17, GREEN); var z = d.zone, i, n = Math.floor(z.length * v); if (n > 1) for (i = 1; i < n; i++) k.ribbon([z[i - 1], z[i]], 0.13, 1, "#fff3d2", 0.9); if (v > 0.99) k.ribbon([z[z.length - 1], z[0]], 0.13, 1, "#fff3d2", 0.9); },
    point: function (f, d, D) { P.to = d ? [(d.hit[0] + d.hit[2]) / 2, (d.hit[1] + d.hit[3]) / 2] : null; if (d) f.ball.to(d.end[0], d.end[1]); else f.ball.to(D.ball[0], D.ball[1]); },
    act: function (f, d, D, g, snd) {
      var b = f._b, F = f.F, R = F.RIM; b.vis = true; b.p = [b.p[0], 0.4, b.p[2]]; snd("bounce"); var far = Math.hypot(b.p[0] - R.x, b.p[2] - R.z), T = 0.62 + far * 0.018;
      fly(f, [{ to: [R.x, R.y + 0.12, R.z], apex: R.y + 2.6, T: T, spin: [-9, 0, 0], cb: function () { F.netHit(0, -9, 0); snd("swish"); } }, { to: [R.x, 0.34, R.z + 0.2], T: 0.34, lift: 0.7, spin: [-4, 0, 0] }]); return T * 1000 + 420;
    },
    near: function (d, i) { return i ? [[0, 8.6, -5.2], [0, 1.6, -13], 0.8] : [[0, 7.4, -4.6], [0, 1.6, -13], 0.72]; }
  };
  P.r = function (n) { var s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

  /* MLB: round the bases. First, second, third and home; you run as far as the game you pick. A base with a best on it is taken. */
  var HB = [0, -7.4], B1 = [10.3, -17.7], B2 = [0, -28], B3 = [-10.3, -17.7];
  P.mlb = {
    cam: [[[0, 23, 3.6], [0, 0, -16.2], 0.85], [[0, 34, -1], [0, 0, -16.8], 0.93]],
    wide: {
      rect: [-14, -33.5, 28, 32], ball: HB, h1: [-3.6, -15, 3.6, -12.2], cap: 1.2, sub: 0.76, max: 7,
      at: {
        "higher-lower": { hit: [2.6, -20.8, 13, -14.8], w: [5.9, -18.3], two: 1, max: 5.2, end: B1, path: [HB, B1] },
        "stat-line": { hit: [-6, -32.8, 6, -26.4], w: [0, -30], end: B2, path: [HB, B1, B2] },
        "career-path": { hit: [-13, -20.8, -2.6, -14.8], w: [-5.9, -18.3], two: 1, max: 5.2, end: B3, path: [HB, B1, B2, B3] },
        "player-grid": { hit: [-5, -8.6, 5, -2], w: [0, -3.8], end: HB, path: [HB, B1, B2, B3, HB] }
      }
    },
    tall: {
      rect: [-12.5, -33.5, 25, 36], ball: HB, h1: [-3.4, -15, 3.4, -12.2], cap: 1.22, sub: 0.82, max: 7.4,
      at: {
        "higher-lower": { hit: [2.9, -20.6, 12.4, -14.4], w: [5.9, -18.1], two: 1, max: 5, end: B1, path: [HB, B1] },
        "stat-line": { hit: [-6.5, -33.5, 6.5, -25.6], w: [0, -29.9], end: B2, path: [HB, B1, B2] },
        "career-path": { hit: [-12.4, -20.6, -2.9, -14.4], w: [-5.9, -18.1], two: 1, max: 5, end: B3, path: [HB, B1, B2, B3] },
        "player-grid": { hit: [-6.5, -8.4, 6.5, 0.6], w: [0, -3], end: HB, path: [HB, B1, B2, B3, HB] }
      }
    },
    paint: function (p, D, best) {
      var c = p.c, W = "#fffaf0", K = [[24, "#10231a"]]; p.word("MLB", 0, -12.3, 2, { fit: p.tall ? 6 : 6.2, coat: K, color: W });
      [[B1, "higher-lower"], [B2, "stat-line"], [B3, "career-path"]].forEach(function (b) { c.save(); c.translate(p.X(b[0][0]), p.Z(b[0][1])); c.rotate(0.7854); var s = p.q * (p.tall ? 0.72 : 0.56); c.fillStyle = "rgba(30,18,8,.5)"; c.fillRect(-s, -s + p.q * 0.16, s * 2, s * 2); c.fillStyle = best(b[1]) ? GREEN : "#fdf8ec"; c.fillRect(-s, -s, s * 2, s * 2); c.strokeStyle = "#b9ac90"; c.lineWidth = p.q * 0.07; c.strokeRect(-s, -s, s * 2, s * 2); c.restore(); });
      each(D.at, function (g, d) {
        var w = NAMES[g], s = best(g, 1), home = g === "player-grid", cap = s && home && !p.tall ? 0.94 : D.cap; lift(d, !s || d.two ? 0 : home ? (p.tall ? 0 : -0.75) : p.tall ? -1 : -0.7);
        if (d.two) { var q = w === "Higher or Lower" ? ["Higher", "or Lower"] : w.split(" "); p.word(q[0], d.w[0], d.w[1], D.cap, { mate: q[1], coat: K, color: W, max: d.max }); p.word(q[1], d.w[0], d.w[1] + 1.7, D.cap, { mate: q[0], coat: K, color: W, max: d.max, keep: d }); d.uy = 2.05; }
        else p.word(w, d.w[0], d.w[1], cap, { coat: K, color: W, max: D.max, keep: d });
        // beside a base there is room for a short line only, inside the foul line
        if (s && d.two) tuck(p, d, p.tall ? s.replace("Your best", "Best") : s, (d.w[0] < 0 ? -1 : 1) * (p.tall ? 4.6 : 4.9), p.tall ? 3.05 : 2.85, D.sub, { coat: K, color: W, max: p.tall ? 4.1 : 4.7 }, 0.34);
        else if (s) tuck(p, d, s, d.w[0], cap < D.cap ? 0.92 : 1.24, cap < D.cap ? 0.6 : D.sub, { coat: K, color: W }, 0.28);
      });
    },
    mark: function (k, d, v, g) { var L = d.path.length - 1, i; for (i = 0; i < L; i++) { var t = v * L - i; if (t > 0) k.ribbon([d.path[i], d.path[i + 1]], k.tall ? 0.42 : 0.3, Math.min(1, t), GREEN); } under(k, d, v, k.tall ? 0.3 : 0.2, GREEN); },
    point: function (f, d) { if (d) f.ball.hop(0.9); },
    act: function (f, d, D, g, snd) {
      snd("thunk"); var F = f.F, hr = g === "player-grid", e = hr ? [4, 3, -46] : [d.end[0], 0.3, d.end[1]]; F.burst("clay", HB[0], 0.1, HB[1], 24, 1);
      fly(f, [{ to: e, apex: hr ? 15 : 6.5, T: hr ? 0.95 : 0.6, spin: [-20, 0, 0], cb: function () { if (!hr) { F.burst("clay", e[0], 0.1, e[2], 34, 1.2); snd("thunk"); } } }]); return hr ? 1050 : 860;
    }, push: [8, 8]
  };

  /* College football: the marching band. It spells CFB; each game has its own formation. */
  var BAND = null, SHAPE = {
    rest: function (c, w, h, big) { c.font = '900 ' + h * 1.3 + 'px "EBK Gothic Wide","Arial Black",Arial'; c.textAlign = "center"; c.textBaseline = "alphabetic"; var m = c.measureText("CFB").width; c.translate(w / 2, h * 0.97); c.scale(w * 0.98 / m, 1); c.fillText("CFB", 0, 0); },
    "higher-lower": function (c, w, h) { [[0.27, 1], [0.73, -1]].forEach(function (a) { c.save(); c.translate(w * a[0], h / 2); c.scale(1, a[1]); c.beginPath(); c.moveTo(0, -h * 0.5); c.lineTo(w * 0.17, 0); c.lineTo(w * 0.075, 0); c.lineTo(w * 0.075, h * 0.5); c.lineTo(-w * 0.075, h * 0.5); c.lineTo(-w * 0.075, 0); c.lineTo(-w * 0.17, 0); c.fill(); c.restore(); }); },
    "stat-line": function (c, w, h) { [0.35, 0.62, 0.48, 0.8, 1].forEach(function (v, i) { c.fillRect(w * (0.05 + i * 0.19), h * (1 - v), w * 0.12, h * v); }); },
    "career-path": function (c, w, h) { c.lineWidth = h * 0.17; c.lineJoin = "round"; c.beginPath(); c.moveTo(w * 0.04, h * 0.86); c.bezierCurveTo(w * 0.42, h * 1.05, w * 0.22, h * 0.12, w * 0.5, h * 0.3); c.bezierCurveTo(w * 0.7, h * 0.44, w * 0.56, h * 0.95, w * 0.84, h * 0.42); c.stroke(); c.beginPath(); c.moveTo(w * 0.99, h * 0.02); c.lineTo(w * 0.95, h * 0.62); c.lineTo(w * 0.7, h * 0.3); c.fill(); }
  };
  // on a phone the letters are one person wide: a 5 by 7 letter each, so they still read
  var DOT = ["01110 11111 11110", "10001 10000 10001", "10000 10000 10001", "10000 11110 11110", "10000 10000 10001", "10001 10000 10001", "01110 10000 11110"];
  function dots(R) { var o = []; DOT.forEach(function (r, j) { for (var i = 0; i < 17; i++) if (r[i] === "1") o.push([R[0] + (i + 0.5) / 17 * R[2], R[1] + (j + 0.5) / 7 * R[3]]); }); return o; }
  function places(name, n, R) { if (name === "rest" && n < 60) return dots(R);
                                          // n people stand evenly inside a shape: the grid gets finer until they fit
    var w = 400, h = Math.round(400 * R[3] / R[2]), c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d", { willReadFrequently: true }); SHAPE[name](x, w, h); var D = x.getImageData(0, 0, w, h).data, st = 40, o;
    for (; st > 5; st *= 0.97) { o = []; for (var j = 0; j * st < h; j++) for (var i = 0; i * st < w; i++) { var px = Math.min(w - 1, (i + 0.5) * st | 0), py = Math.min(h - 1, (j + 0.5) * st | 0); if (D[(py * w + px) * 4 + 3] > 120) o.push([R[0] + (i + 0.5) * st / w * R[2], R[1] + (j + 0.5) * st / h * R[3]]); } if (o.length >= n) break; }
    while (o.length > n) o.splice(Math.floor(P.r(o.length) * o.length), 1); while (o.length < n) o.push(o[o.length % Math.max(1, o.length)] || [R[0], R[1]]); return o;
  }
  P.cfb = {
    ball: false, cam: [[[0, 16.6, 5.6], [0, 0, -8.2], 0.85], [[0, 20, 6.4], [0, 0, -7.2], 0.95]],
    def: function (def) { var s = def.setup; def.setup = function (F, S) { s(F, S); F.paint("hero", function () {}, 2048, 1024); }; },
    wide: {
      rect: [-12.4, -21.8, 24.8, 22], h1: [-10, -20.4, 10, -16], band: [-10.6, -14.2, 21.2, 9.4], n: 168, cap: 1.06, sub: 0.62, max: 6.5,
      at: { "higher-lower": { hit: [-11.4, -4.6, -3.9, -1.1], w: [-7.7, -2.5], max: 7.2, end: [-6, -8] }, "stat-line": { hit: [-3.7, -4.6, 3.7, -1.1], w: [0, -2.5], end: [0, -8] }, "career-path": { hit: [3.9, -4.6, 11.4, -1.1], w: [7.6, -2.5], end: [6, -8] } }
    },
    tall: {
      rect: [-6, -21.8, 12, 25.6], h1: [-5, -20.4, 5, -15.6], band: [-5.2, -13.6, 10.4, 7.2], n: 47, cap: 0.95, sub: 0.55, max: 7.2,
      at: { "higher-lower": { hit: [-5.4, -6.1, 5.4, -3], w: [-4.3, -3.9], al: "left", end: [-1, -9] }, "stat-line": { hit: [-5.4, -2.9, 5.4, 0.1], w: [4.2, -1.1], al: "right", end: [1, -9] }, "career-path": { hit: [-5.4, 0.2, 5.4, 3.2], w: [-4.1, 2], al: "left", end: [0, -9] } }
    },
    boot: function (k) { var im = new Image(); im.onload = function () { BAND = BAND || {}; BAND.im = im; k.wake(); }; im.src = "/img/hub/band.webp"; },
    paint: function (p, D, best) {
      var W = "#fffaf0", K = [[24, "#1f2a08"]]; if (p.tall) { p.word("College", 0, -18.2, 1.7, { fit: 7.4, coat: K, color: W }); p.word("football", 0, -15.3, 1.7, { fit: 7.4, coat: K, color: W }); } else p.word("College football", 0, -16.6, 2.7, { fit: 19.5, coat: K, color: W });
      each(D.at, function (g, d) { lift(d, 0); p.word(NAMES[g], d.w[0], d.w[1], D.cap, { coat: K, color: W, max: d.max || D.max, align: d.al, keep: d }); var s = best(g, 1); if (s) tuck(p, d, s, d.w[0], 0.95, D.sub, { coat: K, color: W, align: d.al, max: p.tall ? 0 : 5.6 }, 0.25); });
    },
    mark: function (k, d, v) { under(k, d, v, 0.18, GREEN); },
    // everybody walks to a new mark by the nearest free way, eight steps, and keeps time where they stand
    alive: function (k, D, dt, now, t) {
      if (!BAND || !BAND.im) return false; var key = (k.tall ? "t" : "w"), want = k.now || "rest", B = BAND;
      if (B.key !== key) { B.key = key; B.at = {}; B.ppl = places("rest", D.n, D.band).map(function (p, i) { return { x: p[0], z: p[1], a: p, b: p, k: 1, i: i, o: i % 11 === 5 ? 2 : i % 6 === 2 ? 1 : 0, d: 0 }; }); B.now = "rest"; }
      if (B.now !== want) {
        B.now = want; var pl = (B.at[want] = B.at[want] || places(want, D.n, D.band)).slice(), who = B.ppl.slice().sort(function (a, b) { return P.r(a.i) - P.r(b.i); });
        who.forEach(function (m) { var bi = 0, bd = 1e9; for (var i = 0; i < pl.length; i++) { var d = (pl[i][0] - m.x) * (pl[i][0] - m.x) + (pl[i][1] - m.z) * (pl[i][1] - m.z); if (d < bd) { bd = d; bi = i; } } m.a = [m.x, m.z]; m.b = pl.splice(bi, 1)[0]; m.k = 0; m.d = 0.5 + Math.min(0.55, Math.sqrt(bd) * 0.09); });
      }
      var go = false; B.ppl.forEach(function (m) { if (m.k < 1) { m.k = Math.min(1, m.k + dt / m.d); var e = m.k * m.k * (3 - 2 * m.k); m.x = m.a[0] + (m.b[0] - m.a[0]) * e; m.z = m.a[1] + (m.b[1] - m.a[1]) * e; if (m.k < 1) go = true; } });
      if (dt < 1 && !go && !B.tm) B.tm = setTimeout(function () { B.tm = 0; if (window.pageYOffset < k.H && !document.hidden) k.wake(); else B.sleep = true; }, 250);
      if (!B.ev) { B.ev = true; addEventListener("scroll", function () { if (B.sleep && window.pageYOffset < k.H) { B.sleep = false; k.wake(); } }, { passive: true }); document.addEventListener("visibilitychange", function () { if (B.sleep) { B.sleep = false; k.wake(); } }); }
      return go;
    },
    under: function (k, D, S, t) {
      if (!BAND || !BAND.im || !BAND.ppl) return; var c = k.c, L = BAND.ppl.slice().sort(function (a, b) { return a.z - b.z; }), still = !(window.EBKMotion && EBKMotion.on), size = k.tall ? 0.8 : 0.92;
      c.fillStyle = "rgba(22,28,4,.34)"; c.beginPath(); L.forEach(function (m) { var a = k.gp(m.x - 0.13, m.z), b = k.gp(m.x + 0.13, m.z), e = k.gp(m.x - 0.72 * size, m.z + 1.15 * size), f = k.gp(m.x - 1.02 * size, m.z + 1.02 * size); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(e.x, e.y); c.lineTo(f.x, f.y); }); c.fill();
      L.forEach(function (m) {
        var p = k.gp(m.x, m.z), q = k.gp(m.x + 1, m.z), u = (q.x - p.x) * 0.92 * size, w = 1.76 * u, h = w * 160 / 140, ph = still ? 0 : [0, 1, 0, 2][(t * (m.k < 1 ? 9 : 4) + (m.k < 1 ? m.i % 2 * 2 : 0)) & 3], hop = BAND.hop ? Math.abs(Math.sin(Math.min(1, (t - BAND.hop) / 0.42) * 3.1416)) * u * 0.7 : 0; c.drawImage(BAND.im, (m.o * 3 + ph) * 140, 0, 140, 160, p.x - w / 2, p.y - h * 0.79 - hop, w, h);
      });
    },
    go: function (k, d, D, g, snd, f) { snd("fill"); if (BAND) BAND.hop = performance.now() / 1000; k.hold = true; var F = f && f.F, n = 0; if (F) for (; n < 5; n++) F.burst("chalk", D.band[0] + D.band[2] * (n + 0.5) / 5, 0.6, D.band[1] + D.band[3] * 0.6, 12, 1.3); var e = performance.now() + 460; (function r() { k.wake(); if (performance.now() < e) requestAnimationFrame(r); })(); return 760; },
    back: function () { if (BAND) BAND.hop = 0; }, push: [7, 7]
  };

  /* Premier League: a target sheet laced into the goal, a hole in each corner. The ball waits; it bends to the one you pick. */
  var BALL = null, SHOT = null, HOLE = 0.34;
  function hole(x, y) { return [x, -y]; }
  P.soccer = {
    wall: -18.97, ball: false, cam: [[[0, 2.15, -7.2], [0, 0.92, -19], 0.56], [[0, 3.3, -2.4], [0, 0.1, -19], 0.75]],
    wide: {
      rect: [-3.6, -2.38, 7.2, 2.33], turf: [-8, -17.6, 16, 4.4], h1: [-6, -17, 6, -14.4], kick: [0, -12.7], cap: 0.24, sub: 0.13,
      at: { "higher-lower": { hit: [-3.6, -2.38, -0.05, -1.24], end: hole(-3.02, 1.86), w: [-2.5, -1.66], al: "left" }, "stat-line": { hit: [0.05, -2.38, 3.6, -1.24], end: hole(3.02, 1.86), w: [2.5, -1.66], al: "right" }, "career-path": { hit: [-3.6, -1.16, -0.05, -0.04], end: hole(-3.02, 0.56), w: [-2.5, -0.5], al: "left" }, "player-grid": { hit: [0.05, -1.16, 3.6, -0.04], end: hole(3.02, 0.56), w: [2.5, -0.5], al: "right" } }
    },
    tall: {
      rect: [-3.6, -2.38, 7.2, 2.33], turf: [-4.5, -17.6, 9, 6], h1: [-3.4, -17, 3.4, -12.4], kick: [0, -8.6], cap: 0.27, sub: 0.18, two: 1,
      at: { "higher-lower": { hit: [-3.6, -2.38, -0.05, -1.24], end: hole(-3.02, 1.8), w: [-2.45, -1.86], al: "left" }, "stat-line": { hit: [0.05, -2.38, 3.6, -1.24], end: hole(3.02, 1.8), w: [2.45, -1.86], al: "right" }, "career-path": { hit: [-3.6, -1.16, -0.05, -0.04], end: hole(-3.02, 0.6), w: [-2.45, -0.68], al: "left" }, "player-grid": { hit: [0.05, -1.16, 3.6, -0.04], end: hole(3.02, 0.6), w: [2.45, -0.68], al: "right" } }
    },
    boot: function (k) { var im = new Image(); im.onload = function () { BALL = im; k.wake(); }; im.src = "/img/balls/spin/soccer.webp"; },
    turf: function (p, D) { if (p.tall) { p.word("Premier", 0, -15.6, 1.2, { fit: 4.7, coat: [[14, INK]] }); p.word("League", 0, -13.1, 1.2, { fit: 4.3, coat: [[14, INK]] }); } else p.word("Premier League", 0, -15.2, 1.5, { fit: 6.7, coat: [[14, INK]] }); },
    paint: function (p, D, best) {
      var c = p.c, X = p.X, Z = p.Z, q = p.q, x0 = X(-3.6), x1 = X(3.6), y0 = Z(-2.38), y1 = Z(-0.05), g = c.createLinearGradient(0, y0, 0, y1), i;
      g.addColorStop(0, "#efe7d4"); g.addColorStop(0.5, "#e3dac4"); g.addColorStop(1, "#c4bba5"); c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); for (i = 0; i <= 24; i++) c.lineTo(x0 + (x1 - x0) * i / 24, y0 + Math.sin(i / 24 * 6 * Math.PI) * q * 0.018 + q * 0.02); for (i = 24; i >= 0; i--) c.lineTo(x0 + (x1 - x0) * i / 24, y1 - Math.abs(Math.sin(i * 1.3)) * q * 0.02); c.closePath(); c.fill();
      c.save(); c.clip(); for (i = 0; i < 9; i++) { var fx = x0 + (x1 - x0) * (i + 0.5) / 9, l = c.createLinearGradient(fx - q * 0.34, 0, fx + q * 0.34, 0); l.addColorStop(0, "rgba(60,48,28,0)"); l.addColorStop(0.5, "rgba(60,48,28," + (0.05 + 0.10 * P.r(i)) + ")"); l.addColorStop(0.62, "rgba(255,252,240,.20)"); l.addColorStop(1, "rgba(255,252,240,0)"); c.fillStyle = l; c.fillRect(fx - q * 0.34, y0, q * 0.68, y1 - y0); }
      c.fillStyle = "rgba(80,66,40,.10)"; for (i = 0; i < 260; i++) c.fillRect(x0 + (x1 - x0) * P.r(i), y0 + (y1 - y0) * P.r(i + 500), q * 0.05 * P.r(i + 90), 1); c.restore();
      // a bound edge with eyelets, laced to the frame
      c.strokeStyle = "#0e6a43"; c.lineWidth = q * 0.055; c.strokeRect(x0 + q * 0.05, y0 + q * 0.075, x1 - x0 - q * 0.10, y1 - y0 - q * 0.13); for (i = 0; i <= 16; i++) { var ex = x0 + q * 0.12 + (x1 - x0 - q * 0.24) * i / 16; c.strokeStyle = "#f7f2e6"; c.lineWidth = q * 0.018; c.beginPath(); c.moveTo(ex - q * 0.03, y0 + q * 0.09); c.lineTo(ex + q * 0.05, y0 - q * 0.02); c.stroke(); c.fillStyle = "#26302b"; c.beginPath(); c.arc(ex, y0 + q * 0.09, q * 0.022, 0, 7); c.fill(); }
      c.strokeStyle = "rgba(14,106,67,.9)"; c.lineWidth = q * 0.022; c.beginPath(); c.moveTo(X(0), y0 + q * 0.12); c.lineTo(X(0), y1 - q * 0.1); c.moveTo(x0 + q * 0.1, Z(-1.2)); c.lineTo(x1 - q * 0.1, Z(-1.2)); c.stroke();
      each(D.at, function (g, d) {
        var hx = X(d.end[0]), hy = Z(d.end[1]), r = HOLE * q, n = NAMES[g], s = best(g, 1); c.save(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(hx, hy, r, 0, 7); c.fill(); c.restore();
        c.strokeStyle = "#0e6a43"; c.lineWidth = q * 0.07; c.beginPath(); c.arc(hx, hy, r + q * 0.03, 0, 7); c.stroke(); c.strokeStyle = "rgba(20,26,18,.45)"; c.lineWidth = q * 0.03; c.beginPath(); c.arc(hx, hy, r - q * 0.005, 3.4, 6); c.stroke(); c.strokeStyle = "#f7f2e6"; c.lineWidth = q * 0.012; c.setLineDash([q * 0.05, q * 0.035]); c.beginPath(); c.arc(hx, hy, r + q * 0.03, 0, 7); c.stroke(); c.setLineDash([]);
        var o = { coat: [], color: "#13211a", align: d.al, keep: d, max: 2.35 }; if (D.two) { var w = n === "Higher or Lower" ? ["Higher", "or Lower"] : n.split(" "); lift(d, s ? -0.12 : 0); var cap = s ? 0.23 : D.cap, dy = s ? 0.3 : 0.37; p.word(w[0], d.w[0], d.w[1], cap, o); p.word(w[1], d.w[0], d.w[1] + dy, cap, o); d.uy = 0.45; } else { p.word(n, d.w[0], d.w[1], D.cap, o); d.uy = 0.09; }
        var so = { coat: [], color: "#0b5a39", align: d.al }; if (s && D.two) tuck(p, d, s, d.w[0], 0.55, 0.165, so, 0.07); else if (s) p.word(s, d.w[0], d.w[1] + 0.28, D.sub, so);
      });
    },
    mark: function (k, d, v) { under(k, d, v, 0.05, "#0e6a43"); if (SHOT) return; var c = k.c, a = d.end, r = HOLE + 0.03, i, n = 40; c.strokeStyle = GREEN; c.lineWidth = Math.max(4, (k.pt(1, -1).x - k.pt(0, -1).x) * 0.075); c.beginPath(); for (i = 0; i <= n * v; i++) { var t = -1.57 + i / n * 6.2832, p = k.pt(a[0] + Math.cos(t) * r, a[1] + Math.sin(t) * r); c[i ? "lineTo" : "moveTo"](p.x, p.y); } c.stroke(); },
    // the ball: on the grass, rolling a little toward the side you point at; then the bend
    alive: function (k, D, dt, now) { var to = now && D.at[now] ? D.at[now].end[0] * 0.06 : 0; P.sx = P.sx || 0; if (dt > 1) { P.sx = to; return false; } P.sx += (to - P.sx) * (1 - Math.exp(-dt * 9)); return Math.abs(to - P.sx) > 0.002; },
    over: function (k, D, S, t) {
      if (!BALL) return; var c = k.c, b = D.kick, x = b[0] + (P.sx || 0), y = 0.3, z = b[1], fr = Math.round((P.sx || 0) * 26), s = 0, a = 1; if (SHOT) { var u = Math.min(1, (performance.now() / 1000 - SHOT.t) / SHOT.T), e = SHOT.d.end; s = u; x = x + (e[0] - x) * u + Math.sin(u * 3.1416) * SHOT.bend; z = z + (-19.4 - z) * u; y = 0.3 + (-e[1] - 0.3) * u + Math.sin(u * 3.1416) * 0.75; fr = Math.round(u * 30); if (u >= 1) a = 0; }
      var g = k.gp(x, z, 0), p = k.gp(x, z, y), r = Math.abs(k.gp(x + 0.3 - 0.13 * s, z, y).x - p.x); c.globalAlpha = 0.5 * (1 - s); c.fillStyle = "#04120a"; c.beginPath(); c.ellipse(g.x, g.y, r * 1.02, r * 0.26, 0, 0, 7); c.fill(); c.globalAlpha = a; if (a) c.drawImage(BALL, ((fr % 24) + 24) % 24 * 160, 0, 160, 160, p.x - r, p.y - r, r * 2, r * 2); c.globalAlpha = 1;
    },
    go: function (k, d, D, g, snd) { snd("thunk"); SHOT = { t: performance.now() / 1000, T: 0.56, d: d, bend: (d.end[0] > 0 ? 1 : -1) * 0.9 }; var e = performance.now() + 700; (function r() { k.wake(); if (performance.now() < e) requestAnimationFrame(r); })(); setTimeout(function () { snd("swish"); k.pc.parentNode.classList.add("is-hit"); }, 540); return 900; },
    back: function (k) { SHOT = null; k.pc.parentNode.classList.remove("is-hit"); },
    near: function (d, i) { return [[d.end[0] * 0.7, 1.5, i ? -11 : -13], [d.end[0], -d.end[1], -19], 0.5]; }
  };
})();
