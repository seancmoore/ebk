/* EBK · the milestone seasons (1,000-yard rusher, 40-homer hitter ...) that tools/build_last.cjs and tools/build_names.cjs both count. */
"use strict";
const TEAM_FILE = { nfl: "teams.js", nba: "nba-teams.js", mlb: "mlb-teams.js", nhl: "nhl-teams.js" };
// an NBA average only counts over half a season: 41 games of 82, 33 of 66 in 2011-12, 36 in the two short seasons after it
const half = (p) => p.games >= (p.season === 2012 ? 33 : p.season === 2020 || p.season === 2021 ? 36 : 41);
// [key, at least, slug, one of them, what is counted, leaders page, qualifier]
const S = {
  nfl: { name: "NFL", since: "1999", full: (n) => n, L: [["rushing_yards", 1000, "1000-yard-rusher", "1,000-yard rusher", "yards", "rushing-yards"], ["receiving_yards", 1000, "1000-yard-receiver", "1,000-yard receiver", "yards", "receiving-yards"], ["passing_yards", 4000, "4000-yard-passer", "4,000-yard passer", "yards", "passing-yards"], ["passing_tds", 30, "30-touchdown-passer", "30-touchdown passer", "touchdowns", "passing-touchdowns"], ["def_sacks", 10, "10-sack-player", "10-sack player", "sacks", "sacks"]] },
  nba: { name: "NBA", since: "2001-02", L: [["ppg", 25, "25-point-scorer", "25-point scorer", "points a game", "points-per-game", half], ["rpg", 10, "10-rebound-player", "10-rebound player", "rebounds a game", "rebounds-per-game", half], ["tpm", 200, "200-threes-shooter", "200-threes shooter", "threes", "three-pointers"]] },
  mlb: { name: "MLB", since: "1990", L: [["hr", 40, "40-homer-hitter", "40-homer hitter", "home runs", "home-runs"], ["rbi", 100, "100-rbi-hitter", "100-RBI hitter", "RBI", "rbi"], ["hits", 200, "200-hit-batter", "200-hit batter", "hits", "hits"], ["w", 20, "20-game-winner", "20-game winner", "wins", "wins"], ["k", 200, "200-strikeout-pitcher", "200-strikeout pitcher", "strikeouts", "strikeouts"]] },
  nhl: { name: "NHL", since: "1979-80", L: [["g", 50, "50-goal-scorer", "50-goal scorer", "goals", "goals"], ["g", 40, "40-goal-scorer", "40-goal scorer", "goals", "goals"], ["pts", 100, "100-point-player", "100-point player", "points", "points"], ["w", 40, "40-win-goalie", "40-win goalie", "wins", "goalie-wins"]] },
};
// one figure our file has differently from the league: statsapi.mlb.com season list 2026 and ESPN both say 112. Goes when the MLB data is built again
const FIX = { "mlb rbi 2026 Sal Stewart": 112 };
module.exports = { TEAM_FILE, S, FIX };
