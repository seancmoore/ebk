"""
build_nba.py — NBA player-season dataset for EBK.

Source: sportsdataverse ESPN NBA player box scores (parquet, one file per
season, 2002-present). Aggregated to player-season totals + per-game rates.
Requires pandas + pyarrow (local build tool only; the shipped site stays static).

Usage:  python fill_nba_gaps.py        # FIRST: patch games the source is missing or has hollow (see that file)
        python build_nba.py            # full range
        python build_nba.py 2020 2026  # custom
Then: node tools/build_grid_roster.cjs nba, python tools/build_stat_lab.py, node tools/solvable.cjs,
and bump the ?v=N data version in public/js (game scripts + ebk-home-sections + ebk-rack + h2h).
"""
import math
import os, sys, json, urllib.request
from datetime import date
import pandas as pd


FIRST, LAST = 2002, 2026
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "nba")
OUT = os.path.normpath(os.path.join(HERE, "..", "public", "data", "nba", "players.json"))
# hoopR-data/raw/main stopped at 2023; the same files now publish as releases.
URL = ("https://github.com/sportsdataverse/sportsdataverse-data/releases/download/"
       "espn_nba_player_boxscores/player_box_{y}.parquet")

CATEGORIES = [
    ("pts", "Points",            0, "\U0001F3C0"),
    ("ppg", "Points / Game",     1, "\U0001F4C8"),
    ("reb", "Rebounds",          0, "\U0001F501"),
    ("rpg", "Rebounds / Game",   1, "\U0001F4C8"),
    ("ast", "Assists",           0, "\U0001F91D"),
    ("apg", "Assists / Game",    1, "\U0001F4C8"),
    ("stl", "Steals",            0, "✋"),
    ("blk", "Blocks",            0, "\U0001F6AB"),
    ("tpm", "3-Pointers Made",   0, "\U0001F3AF"),
]


# Every real franchise code seen in this window, incl. relocated/renamed
# historical ones (SEA->OKC, NJ->BKN, NOH/NOK->NO's hurricane-relocation
# seasons) — mirrors public/js/nba-teams.js's alias lists. Anything outside
# this set is an exhibition-game artifact (All-Star, Rising Stars), not a
# real team a player was traded to.
VALID_TEAMS = {
    "ATL", "BOS", "BKN", "NJ", "CHA", "CHI", "CLE", "DAL", "DEN", "DET",
    "GS", "HOU", "IND", "LAC", "LAL", "MEM", "MIA", "MIL", "MIN",
    "NO", "NOH", "NOK", "NY", "OKC", "SEA", "ORL", "PHI", "PHX", "POR",
    "SA", "SAC", "TOR", "UTAH", "WSH",
}


# (athlete id, season end year) -> official season totals where the box-score files fall short. Averages follow from them.
OFFICIAL_FIXES = {
    # one assist added after the game; season total 551
    ("3468", 2023): {"assists": 551},        # Westbrook: https://www.espn.com/nba/player/stats/_/id/3468
    # his rows in 22 Bulls games have no name or id in the source file
    ("5107156", 2026): {"games": 37, "points": 89, "rebounds": 112, "assists": 42, "steals": 12, "blocks": 8,
                        "three_point_field_goals_made": 2},  # Olbrich: https://www.espn.com/nba/player/stats/_/id/5107156
    # ESPN has 190; the NBA and Basketball Reference both have 191
    ("4011", 2014): {"steals": 191},         # Rubio: https://www.basketball-reference.com/teams/MIN/leaders_season.html
}

GROUPS = {"PG": "G", "SG": "G", "G": "G", "SF": "F", "PF": "F", "F": "F", "C": "C"}
# Corrected positions, one sourced row per ESPN athlete id (shared with build_nba_career.py).
with open(os.path.join(HERE, "nba_position_overrides.json"), encoding="utf-8") as _f:
    POSITIONS = json.load(_f)["players"]

# The rest of the drift between the box files and ESPN's season table, [box files, official] a stat with the source in the
# file: games (seconds-long appearances missing from the 2006-2012 files) and single rebounds, assists, steals, blocks.
with open(os.path.join(HERE, "nba_official_totals.json"), encoding="utf-8") as _f:
    for _k, _v in json.load(_f)["fixes"].items():
        _i, _y = _k.split("|")
        OFFICIAL_FIXES[(_i, int(_y))] = {**{c: x[1] for c, x in _v.items() if c != "name"}, **OFFICIAL_FIXES.get((_i, int(_y)), {})}


def avg1(total, games):
    """One decimal, a last 5 goes up, as the NBA prints it (820 / 80 = 10.3; round() gives 10.2)."""
    return math.floor((total * 100 / games + 5) / 10 + 1e-9) / 10


def grp_of(pos):
    """G, F or C. None for a label we don't know ("NA", "GF"): never guess a group."""
    return GROUPS.get((pos or "").upper())


def fix_position(rec):
    """Apply the sourced position (pos, grp) to a player-season. Returns his override row, or None."""
    o = POSITIONS.get(str(rec["id"]).removesuffix(".0"))
    if o and "pos" in o:
        rec["pos"], rec["grp"] = o["pos"], grp_of(o["pos"])
    return o


def drop_cup_final(df):
    """The NBA Cup final (since 2023-24) is typed as a regular-season game but
    doesn't count in the standings or player stats. It is the only game that
    gives two teams an 83rd game, and nothing else is played that day."""
    per_team = df.groupby("team_abbreviation")["game_id"].nunique()
    over = frozenset(per_team[per_team > 82].index)
    if not over:
        return df
    games = df.groupby("game_id").agg(
        teams=("team_abbreviation", frozenset), day=("game_date", "first"))
    solo_days = games["day"].value_counts()
    solo_days = set(solo_days[solo_days == 1].index)
    final = games[(games["teams"] == over) & games["day"].isin(solo_days)].index
    return df[~df["game_id"].isin(final)]


def fetch(y):
    os.makedirs(RAW, exist_ok=True)
    cache = os.path.join(RAW, f"player_box_{y}.parquet")
    if not (os.path.exists(cache) and os.path.getsize(cache) > 0):
        req = urllib.request.Request(URL.format(y=y), headers={"User-Agent": "ebk/1.0"})
        with urllib.request.urlopen(req, timeout=120) as r, open(cache, "wb") as f:
            f.write(r.read())
    df = pd.read_parquet(cache)
    # Games the source file is missing, fetched from ESPN by fill_nba_gaps.py (e.g. 55 games of 2022-23).
    patch = os.path.join(RAW, f"player_box_{y}_patch.parquet")
    if os.path.exists(patch):
        p = pd.read_parquet(patch)
        df = df[~df["game_id"].isin(p["game_id"])]   # the patch replaces missing AND hollow games
        df = pd.concat([df, p.astype({c: df[c].dtype for c in p.columns if c in df.columns and c != "game_date"})],
                       ignore_index=True)
        df["game_date"] = df["game_date"].astype(str)
    return df


def build():
    start, end = FIRST, LAST
    if len(sys.argv) == 3:
        start, end = int(sys.argv[1]), int(sys.argv[2])

    frames = []
    for y in range(start, end + 1):
        try:
            df = fetch(y)
        except Exception as exc:  # noqa: BLE001
            print(f"  ! {y} failed: {exc}")
            continue
        df = df[df["season_type"] == 2]                      # regular season
        df = df[df["did_not_play"] != True]                  # noqa: E712 — actually played
        # 2002-2012 files also list inactive/injured players as rows with no
        # minutes and no points (did_not_play is False). Those aren't games
        # played: they inflated G and deflated PPG (McGrady 2009: 82 G, ESPN 35).
        df = df[df["minutes"].notna() | df["points"].notna()]
        # season_type == 2 still includes All-Star/Rising Stars exhibition
        # games, logged under fictional "teams" (draft captains, conferences)
        # rather than real franchises — e.g. Joel Embiid's 2018 box scores
        # include a "STE"/"WORLD" Rising Stars game alongside PHI. These
        # would otherwise fabricate extra "teams played for" for every
        # All-Star. Filter by real franchise code instead of a name guess.
        df = df[df["team_abbreviation"].isin(VALID_TEAMS)]
        df = drop_cup_final(df)
        frames.append(df)
        print(f"  {y}: {len(df):,} player-games")
    allg = pd.concat(frames, ignore_index=True)
    # ESPN occasionally logs one player's game under two athlete ids (Corey
    # Brewer 2019, Isaiah Canaan 2019, Daryl Macon 2020). Keep the row of the
    # id with more games that season, so the phantom id doesn't double-count.
    n_games = allg.groupby(["season", "athlete_id"])["game_id"].transform("size")
    allg = (allg.assign(_n=n_games)
                .sort_values("_n", ascending=False, kind="stable")
                .drop_duplicates(["game_id", "team_abbreviation", "athlete_display_name"])
                .sort_index()
                .drop(columns="_n"))

    num = ["points", "rebounds", "assists", "steals", "blocks",
           "three_point_field_goals_made"]
    for c in num:
        allg[c] = pd.to_numeric(allg[c], errors="coerce").fillna(0)

    players = []
    unknown = {}
    grouped = allg.groupby(["athlete_id", "season"], sort=False)
    for (aid, season), g in grouped:
        games = len(g)
        if games == 0:
            continue
        pts = float(g["points"].sum()); reb = float(g["rebounds"].sum())
        ast = float(g["assists"].sum()); stl = float(g["steals"].sum())
        blk = float(g["blocks"].sum()); tpm = float(g["three_point_field_goals_made"].sum())
        fix = OFFICIAL_FIXES.get((str(aid).removesuffix(".0"), int(season)), {})
        games, pts, reb = fix.get("games", games), fix.get("points", pts), fix.get("rebounds", reb)
        ast, stl, blk = fix.get("assists", ast), fix.get("steals", stl), fix.get("blocks", blk)
        tpm = fix.get("three_point_field_goals_made", tpm)
        # Every team a player suited up for that season, in the order they
        # first appeared for it — not just the most-common one, so a
        # mid-season trade still registers on both teams' grids. The box files
        # are newest-first, so sort by date to make this order chronological.
        teams = list(dict.fromkeys(g.sort_values("game_date", kind="stable")["team_abbreviation"]))
        team = g["team_abbreviation"].mode()
        team = team.iloc[0] if len(team) else (g["team_abbreviation"].iloc[-1] or "")
        pos = g["athlete_position_abbreviation"].mode()
        pos = pos.iloc[0] if len(pos) else "G"
        # Capture ALL unique positions played, not just the mode, so mid-season
        # position changes (e.g., DJJ as G and F) are both available for grid criteria
        all_pos = list(dict.fromkeys(g["athlete_position_abbreviation"].dropna().unique()))
        all_grps = sorted({grp_of(p) for p in all_pos} - {None}) if all_pos else [grp_of(pos)]
        head = g["athlete_headshot_href"].dropna()
        rec = {
            "id": str(aid),
            "name": g["athlete_display_name"].iloc[-1],
            "pos": pos,
            "grp": grp_of(pos),
            "season": int(season),
            "seasonLabel": f"{int(season)-1}-{str(int(season))[2:]}",
            "team": team,
            "games": int(games),
            "stats": {
                "pts": int(round(pts)), "reb": int(round(reb)), "ast": int(round(ast)),
                "stl": int(round(stl)), "blk": int(round(blk)), "tpm": int(round(tpm)),
                "ppg": avg1(pts, games), "rpg": avg1(reb, games), "apg": avg1(ast, games),
            },
        }
        if len(head):
            rec["headshot"] = head.iloc[-1]
        if len(teams) > 1:
            rec["teams"] = teams
        o = fix_position(rec)
        if o:
            all_grps = sorted(o["grid"])
        if rec["grp"] is None:
            unknown.setdefault((rec["id"], rec["name"], pos), []).append(int(season))
        if len(all_grps) > 1:
            rec["grps"] = all_grps
        players.append(rec)

    if unknown:
        raise SystemExit("Unknown position labels; add a sourced row to nba_position_overrides.json:\n" + "\n".join(
            f"  {i} {n}: '{p}' in {ys}" for (i, n, p), ys in sorted(unknown.items())))

    # Load and append manually-added entries for data gaps
    MANUAL_FILE = os.path.join(HERE, "nba_manual_entries.json")
    if os.path.exists(MANUAL_FILE):
        try:
            with open(MANUAL_FILE, "r", encoding="utf-8") as f:
                manual_data = json.load(f)
                if "entries" in manual_data and isinstance(manual_data["entries"], list):
                    players.extend(manual_data["entries"])
                    print(f"  + Added {len(manual_data['entries'])} manual entries for data gaps")
        except Exception as e:
            print(f"  ! Failed to load manual entries: {e}")

    players.sort(key=lambda r: (r["season"], r["name"]))
    out = {
        "generated": date.today().isoformat(),
        "source": "sportsdataverse ESPN NBA player box scores",
        "sport": "nba",
        "seasons": [start, end],
        "categories": [{"key": k, "label": l, "decimals": d, "icon": i} for k, l, d, i in CATEGORIES],
        "players": players,
        "people": {},
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    mb = os.path.getsize(OUT) / 1e6
    print(f"\nWrote {len(players):,} player-seasons -> {OUT} ({mb:.1f} MB)")


if __name__ == "__main__":
    build()
