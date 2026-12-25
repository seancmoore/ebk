/* EBK · what a club was called in the years somebody played for it (Career Path).
   The data folds every club into today's franchise on purpose; keys, answers and logos stay that way. This only gives the
   old NAME, for seasons up to and including `last` (NBA and NHL: the year the season ends in). A nickname that moved
   unchanged (Rams, Raiders, Nets, Grizzlies, Flames) needs no row.
   Each row checked on two sites, 25 Dec 2026: [sport key]: [[last season, name], ...], oldest first. */
(function () {
  "use strict";
  var WAS = {
    mlb: {
      WSN: [[2004, "Expos"]],                         // Montreal to 2004: baseball-reference.com/teams/WSN, en.wikipedia.org/wiki/Washington_Nationals
      TBD: [[2007, "Devil Rays"]],                    // to 2007: baseball-reference.com/teams/TBD, en.wikipedia.org/wiki/Tampa_Bay_Rays
      CLE: [[2021, "Indians"]],                       // to 2021: baseball-reference.com/teams/CLE, en.wikipedia.org/wiki/Cleveland_Guardians
    },
    // NHL rows: hockey-reference.com/teams and sportslogos.net (NHL teams of the past); Utah: sportslogos.net and en.wikipedia.org/wiki/Utah_Mammoth
    nhl: {
      ARI: [[1996, "Jets"]],                          // Winnipeg 1979-80 to 1995-96
      CAR: [[1997, "Whalers"]],                       // Hartford 1979-80 to 1996-97
      COL: [[1995, "Nordiques"]],                     // Quebec 1979-80 to 1994-95
      DAL: [[1993, "North Stars"]],                   // Minnesota 1967-68 to 1992-93
      NJD: [[1976, "Scouts"], [1982, "Rockies"]],     // Kansas City 1974-75 to 1975-76, Colorado 1976-77 to 1981-82
      WPG: [[2011, "Thrashers"]],                     // Atlanta 1999-00 to 2010-11
      ANA: [[2006, "Mighty Ducks"]],                  // 1993-94 to 2005-06
      UTA: [[2025, "Utah Hockey Club"]],              // 2024-25 only
    },
    // NBA rows: basketball-reference.com/teams and sportslogos.net (NBA teams of the past)
    nba: {
      OKC: [[2008, "SuperSonics"]],                   // Seattle to 2007-08
      NO: [[2013, "New Orleans Hornets"]],            // 2002-03 to 2012-13; the city, because Charlotte's Hornets can stand next to it
      CHA: [[2002, "Hornets"], [2014, "Bobcats"]],    // first Hornets to 2001-02, Bobcats 2004-05 to 2013-14
      WSH: [[1997, "Bullets"]],                       // to 1996-97
    },
    // NFL rows: sportslogos.net (NFL teams of the past) and the club's page on en.wikipedia.org
    nfl: {
      TEN: [[1998, "Oilers"]],                        // Houston to 1996, Tennessee 1997 and 1998
      WAS: [[2021, "Washington"]],                    // another nickname to 2019, "Football Team" in 2020 and 2021: the city is right for all of them
    },
  };
  function old(sport, key, season) {
    var r = (WAS[sport] || {})[key] || [];
    for (var i = 0; i < r.length; i++) if (season <= r[i][0]) return r[i][1];
    return "";
  }
  window.EBKEras = {
    /* the club's name in that season */
    name: function (sport, L, team, season) { return old(sport, L.keyOf(team), season) || L.name(team); },
    /* a career as stays, in order: [{ key, name, logo }]. years: Map(season -> [clubs]). One stay across a rename carries both
       names, and a stay that was all under an old name carries no logo: today's would be the wrong one. */
    stays: function (sport, L, yrs, years) {
      var out = [];
      yrs.forEach(function (y) { years.get(y).forEach(function (t) {
        var k = L.keyOf(t), s = out[out.length - 1], was = old(sport, k, y), n = was || L.name(k);
        if (!s || s.key !== k) out.push(s = { key: k, names: [], logo: "" });
        if (s.names[s.names.length - 1] !== n) s.names.push(n);
        if (n === L.name(k)) s.logo = L.logo(k);
      }); });
      return out.map(function (s) { return { key: s.key, name: s.names.join(", then "), logo: s.logo }; });
    },
  };
})();
