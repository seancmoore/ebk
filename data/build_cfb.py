"""
build_cfb.py — College Football player-season dataset for EBK.
Source: CollegeFootballData API (free key, read from raw/cfbd.key; build-time only).
Writes public/data/cfb/players.json AND a generated public/js/cfb-teams.js (131 FBS schools).

Usage: python build_cfb.py [start end]
"""
import os, sys, json, time, urllib.request
from collections import defaultdict
from datetime import date

FIRST, LAST = 2014, 2025
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "cfb")
OUT = os.path.normpath(os.path.join(HERE, "..", "public", "data", "cfb", "players.json"))
TEAMS_JS = os.path.normpath(os.path.join(HERE, "..", "public", "js", "cfb-teams.js"))
KEYFILE = os.path.join(HERE, "raw", "cfbd.key")
API = "https://api.collegefootballdata.com"

# statType -> our stat key, per category
MAP = {
    "passing":   {"YDS": "pyd", "TD": "ptd", "INT": "pint"},
    "rushing":   {"YDS": "ryd", "TD": "rtd", "CAR": "car"},
    "receiving": {"YDS": "recyd", "TD": "rectd", "REC": "rec"},
    "defensive": {"TOT": "tkl", "SACKS": "sk", "TFL": "tfl"},
}
CATEGORIES = [
    ("pyd", "Passing Yards", 0, "\U0001F3AF"), ("ptd", "Passing TDs", 0, "\U0001F680"),
    ("ryd", "Rushing Yards", 0, "\U0001F3C3"), ("rtd", "Rushing TDs", 0, "\U0001F4A8"),
    ("recyd", "Receiving Yards", 0, "\U0001F64C"), ("rec", "Receptions", 0, "\U0001F9E4"),
    ("rectd", "Receiving TDs", 0, "\U0001F525"), ("tkl", "Tackles", 0, "\U0001F6D1"),
    ("sk", "Sacks", 1, "\U0001F4A5"),
]
# Owner-approved pins to the official figure (audit 2026-10-10, docs/data-audit-20261010.md).
# Keyed by (CFBD/ESPN playerId, season). Cite the source next to each entry.
OFFICIAL_FIXES = {
    # Max Duggan 2020 TCU: 1,795 pass yds, 10 TD, 116 car, 526 rush yds (CFBD 1,764 / 9 / 114 / 547).
    # ESPN athlete stats + https://en.wikipedia.org/wiki/Max_Duggan
    ("4427105", 2020): {"pyd": 1795, "ptd": 10, "car": 116, "ryd": 526},
    # --- 2026-10-12: every wrong cell of the 82-career verification (docs/data-audit-20261010.md, ninth pass).
    # A value of None means "drop this cell": the sources disagree or give no exact figure, so nothing is shipped.
    # Window rows (CFBD):
    # Kyler Murray 2018 OU: 4,361 pass yds (CFBD 4,364). https://en.wikipedia.org/wiki/Kyler_Murray
    ("3917315", 2018): {"pyd": 4361},
    # Joe Burrow 2018 LSU: 2,894 pass yds (CFBD 2,893); 2019 LSU: 368 rush yds (CFBD 369). https://en.wikipedia.org/wiki/Joe_Burrow
    ("3915511", 2018): {"pyd": 2894},
    ("3915511", 2019): {"ryd": 368},
    # Dwayne Haskins 2018 OSU: 4,831 pass yds, 50 TD (CFBD 4,751 / 49). https://cfbstats.com/2018/player/518/1080293/index.html and https://en.wikipedia.org/wiki/Dwayne_Haskins
    ("4040616", 2018): {"pyd": 4831, "ptd": 50},
    # Aidan Hutchinson Michigan: 2018 15 tackles (CFBD 12); 2020 dropped (Wikipedia 13 in 3 games, Lions bio 15, CFBD 6).
    # https://en.wikipedia.org/wiki/Aidan_Hutchinson
    ("4372099", 2018): {"tkl": 15},
    ("4372099", 2020): {"tkl": None},
    # Chase Young 2018 OSU: 10.5 sacks, 34 tackles (CFBD 9.5 / 33). https://en.wikipedia.org/wiki/Chase_Young
    ("4241986", 2018): {"sk": 10.5, "tkl": 34},
    # Richard Moore 2018 SMU: 92 tackles (CFBD 80). https://smumustangs.com/roster.aspx?rp_id=9738
    ("3895858", 2018): {"tkl": 92},
    # Added (ESPN-derived) rows, applied by build_cfb_career.py:
    # Myles Garrett 2014 and 2015 Texas A&M: 53 and 59 tackles (ESPN 52 / 58). https://en.wikipedia.org/wiki/Myles_Garrett
    ("3122132", 2014): {"tkl": 53},
    ("3122132", 2015): {"tkl": 59},
    # T.J. Neal Illinois: 98 tackles 2014, 109 tackles and 2 sacks 2015 (ESPN 7 / 46 / 1). Illinois roster bio https://fightingillini.com/roster.aspx?rp_id=2218
    ("530682", 2014): {"tkl": 98},
    ("530682", 2015): {"tkl": 109, "sk": 2.0},
    # Malik McDowell 2014 Michigan State: 15 tackles (ESPN 13). https://msuspartans.com/roster.aspx?rp_id=1875
    ("3134681", 2014): {"tkl": 15},
    # Mason Gentry 2014 SMU: 38 tackles (ESPN 34). https://smumustangs.com/sports/football/roster/mason-gentry/1249
    ("545340", 2014): {"tkl": 38},
    # Justin Abston Southern Miss: 2013 tackles dropped (source says "at least 2", no exact figure); 2015 9 tackles (ESPN 8).
    # https://southernmiss.com/sports/football/roster/justin-abston/1631
    ("557879", 2013): {"tkl": None},
    ("557879", 2015): {"tkl": 9},
    # --- 2026-12-24: college figures shown in the question bank that CFBD has wrong. Bowl games included.
    # Checked on ESPN's athlete season stats (sports.core.api.espn.com/.../seasons/<year>/types/3/athletes/<id>/statistics/0)
    # and the second source named here. "Wikipedia" is the college statistics table on the player's own page.
    ("550629", 2015): {"pyd": 4561},                                # Luke Falk (CFBD 4,566). Wikipedia
    ("4242335", 2017): {"ryd": 1977, "rtd": 13, "car": 299},        # Jonathan Taylor (CFBD 1,794 / 12 / 270). Wikipedia
    ("4047646", 2018): {"recyd": 1320},                             # A.J. Brown (CFBD 1,355). Wikipedia
    ("4241389", 2018): {"recyd": 1158, "rec": 65},                  # CeeDee Lamb (CFBD 1,155 / 64). Wikipedia
    ("4241424", 2018): {"recyd": 1491, "rec": 86},                  # Tylan Wallace (CFBD 1,458 / 85). https://cfbstats.com/2018/player/521/1088418/index.html
    ("4039034", 2019): {"pyd": 3929},                               # Shane Buechele (CFBD 3,930). Wikipedia
    ("4039034", 2020): {"ryd": 105},                                # Shane Buechele (CFBD 106). Wikipedia
    ("4427366", 2020): {"ryd": 1572},                               # Breece Hall (CFBD 1,573). Wikipedia
    ("4241464", 2020): {"ryd": 14},                                 # Mac Jones (CFBD 16). Wikipedia
    ("4241820", 2020): {"ryd": 377},                                # Sam Ehlinger (CFBD 378). Wikipedia
    ("4373626", 2020): {"ryd": 1130},                               # Tyler Allgeier (CFBD 1,131). Wikipedia
    ("4430807", 2022): {"ryd": 1580},                               # Bijan Robinson (CFBD 1,578). Wikipedia
    ("4426338", 2022): {"pyd": 3593, "ryd": 510, "car": 89},        # Bo Nix (CFBD 3,594 / 514 / 88). Wikipedia
    ("4431611", 2022): {"pyd": 4537},                               # Caleb Williams (CFBD 4,535). Wikipedia
    # Caleb Williams 2023: 97 car, 142 yds (CFBD 99 / 115, ESPN 97 / 136). Wikipedia + https://cfbstats.com/2023/player/657/1122439/rushing/split.html
    ("4431611", 2023): {"ryd": 142, "car": 97},
    ("4688380", 2022): {"pyd": 3231, "ryd": 58, "car": 107},        # Cam Ward (CFBD 3,218 / 70 / 106). Wikipedia
    ("4688380", 2023): {"pyd": 3735, "ryd": 144},                   # Cam Ward (CFBD 3,732 / 122). Wikipedia
    ("4360175", 2022): {"ryd": 546},                                # Clayton Tune (CFBD 547). Wikipedia
    ("4361994", 2022): {"ryd": 129, "car": 102},                    # Sam Hartman (CFBD 130 / 101). Wikipedia
    # Austin Reed 2023 WKU: 3,340 pass yds (CFBD 3,324). https://cfbstats.com/2023/player/772/1100637/index.html
    ("4368343", 2023): {"pyd": 3340},
    ("4696981", 2024): {"ryd": 1711},                               # Cam Skattebo (CFBD 1,715). Wikipedia
    ("4360890", 2024): {"pyd": 3227},                               # Jordan McCloud (CFBD 3,222). Wikipedia
    ("4429299", 2024): {"recyd": 199, "rec": 28},                   # Tahj Brooks (CFBD 185 / 27). Wikipedia
    ("5219834", 2025): {"pyd": 4379},                               # Drew Mestemaker (CFBD 4,369). Wikipedia
}
# The rest of what CFBD has wrong in the seasons the quizzes use, [CFBD, official] a stat with the sources in the file.
with open(os.path.join(HERE, "cfb_official_totals.json"), encoding="utf-8") as _f:
    _T = json.load(_f)
    # whole player-seasons CFBD does not have at all, and rows that are a second, split-off part of the same man's season
    ADDED, DROPPED = _T.get("added", {}), _T.get("dropped", {})
    # one man under two ids: his seasons under the first go to the second, so a career is one career
    SAME_MAN = {k: v["id"] for k, v in _T.get("same_man", {}).items()}
    for _k, _v in _T["fixes"].items():
        _i, _y = _k.split("|")
        _fix = {c: x[1] for c, x in _v.items() if c not in ("name", "page", "cfbstats")}
        OFFICIAL_FIXES[(_i, int(_y))] = {**_fix, **OFFICIAL_FIXES.get((_i, int(_y)), {})}
INT_KEYS = {"pyd", "ptd", "pint", "ryd", "rtd", "car", "recyd", "rectd", "rec", "tkl", "tfl"}


def grp_of(pos):
    p = (pos or "").upper()
    if p == "QB": return "QB"
    if p in ("RB", "FB", "HB", "TB"): return "RB"
    if p == "WR": return "WR"
    if p == "TE": return "TE"
    if p in ("DL", "DE", "DT", "NT", "EDGE"): return "DL"
    if p in ("LB", "OLB", "ILB", "MLB"): return "LB"
    if p in ("CB", "S", "SS", "FS", "DB", "SAF"): return "DB"
    return "ATH"


def api_get(path, key):
    req = urllib.request.Request(API + path, headers={
        "Authorization": "Bearer " + key, "User-Agent": "ebk/1.0"})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode("utf-8"))


def cached(name, fn):
    os.makedirs(RAW, exist_ok=True)
    p = os.path.join(RAW, name)
    if os.path.exists(p) and os.path.getsize(p) > 0:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    data = fn()
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return data


def build():
    start, end = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) == 3 else (FIRST, LAST)
    key = open(KEYFILE, encoding="utf-8").read().strip()

    # FBS schools + logos (union across years)
    schools = {}
    for y in range(start, end + 1):
        for t in cached(f"teams_{y}.json", lambda y=y: api_get(f"/teams/fbs?year={y}", key)):
            # CFBD's own logo URLs moved to its CDN in 2026; its team ids are ESPN's,
            # so keep serving the ESPN logos the rest of the site uses.
            logo = f"https://a.espncdn.com/combiner/i?img=/i/teamlogos/ncaa/500/{t['id']}.png&w=128"
            schools[t["school"]] = {"name": t["school"], "logo": logo, "conf": t.get("conference")}

    # pivot stats
    rec = defaultdict(lambda: {"stats": {}})
    for y in range(start, end + 1):
        for cat in MAP:
            rows = cached(f"{cat}_{y}.json",
                          lambda y=y, cat=cat: api_get(f"/stats/player/season?year={y}&category={cat}", key))
            for r in rows:
                school = r["team"]
                if school not in schools:
                    continue
                stmap = MAP[cat]
                if r["statType"] not in stmap:
                    continue
                k = (r["playerId"], y)
                e = rec[k]
                e["name"] = r["player"]; e["pos"] = r["position"] or "ATH"
                e["team"] = school; e["conf"] = schools[school]["conf"]; e["season"] = y
                e["pid"] = r["playerId"]
                val = float(r["stat"] or 0)
                key2 = stmap[r["statType"]]
                e["stats"][key2] = int(round(val)) if key2 in INT_KEYS else round(val, 1)
        print(f"  {y}: cumulative players {len(rec)}")

    for k, v in DROPPED.items():
        pid, y = k.split("|")
        rec.pop((pid, int(y)), None)
    for k, v in ADDED.items():
        pid, y = k.split("|")
        if (pid, int(y)) in rec or not start <= int(y) <= end:
            continue
        rec[(pid, int(y))] = {"name": v["name"], "pos": v["pos"], "team": v["team"],
                              "conf": schools[v["team"]]["conf"], "season": int(y), "pid": pid, "stats": dict(v["stats"])}

    players = []
    cat_counts = defaultdict(int)
    for (pid, y), e in rec.items():
        if not e["stats"]:
            continue
        fix = OFFICIAL_FIXES.get((str(pid), y))
        if fix:
            for k, v in fix.items():
                if v is None:
                    e["stats"].pop(k, None)          # dropped cell (no confirmable figure)
                else:
                    e["stats"][k] = v
        for k in e["stats"]:
            cat_counts[k] += 1
        own, pid = str(pid), SAME_MAN.get(str(pid), str(pid))
        if own != pid and (pid, y) in rec:
            raise SystemExit(f"{own} and {pid} both have {y}: not one man, or a split row for 'dropped'")
        players.append({
            "id": str(pid), "name": e["name"], "pos": e["pos"], "grp": grp_of(e["pos"]),
            "season": y, "team": e["team"], "conf": e.get("conf"), "games": 0,
            "headshot": f"https://a.espncdn.com/i/headshots/college-football/players/full/{pid}.png",
            "stats": e["stats"],
        })

    players.sort(key=lambda r: (r["season"], r["name"] or ""))
    out = {
        "generated": date.today().isoformat(), "source": "CollegeFootballData API",
        "sport": "cfb", "seasons": [start, end],
        "categories": [{"key": k, "label": l, "decimals": d, "icon": i} for k, l, d, i in CATEGORIES],
        "players": players, "people": {},
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    # generate cfb-teams.js
    F = sorted(schools.values(), key=lambda s: s["name"])
    arr = ",\n".join('    {key:%s,name:%s,logo:%s}' % (json.dumps(s["name"]), json.dumps(s["name"]), json.dumps(s["logo"])) for s in F)
    js = ("/* generated by build_cfb.py — CFB schools + ESPN logos */\n"
          "window.CFB=(function(){\n  var F=[\n" + arr + "\n  ];\n"
          "  var byKey={};F.forEach(function(f){byKey[f.key]=f;});\n"
          "  return {franchises:F, keyOf:function(a){return a;},\n"
          "    name:function(a){return byKey[a]?byKey[a].name:a;},\n"
          "    logo:function(a){return byKey[a]?byKey[a].logo:'';}};\n})();\n")
    with open(TEAMS_JS, "w", encoding="utf-8") as f:
        f.write(js)

    print(f"\nWrote {len(players):,} player-seasons -> {OUT} ({os.path.getsize(OUT)/1e6:.1f} MB)")
    print(f"Generated {TEAMS_JS} ({len(F)} schools)")
    for k, l, *_ in CATEGORIES:
        print(f"  {l:<16} {cat_counts[k]:>7,}")


if __name__ == "__main__":
    build()
