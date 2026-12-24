"""
build_soccer.py — Premier League player-season dataset for EBK (stdlib only).
Source: vaastav/Fantasy-Premier-League (FPL season data, keyless GitHub CSVs).
Writes public/data/soccer/players.json + generated public/js/soccer-teams.js.

Usage: python build_soccer.py
"""
import os, sys, csv, io, json, re, unicodedata, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import date

SEASONS = ["2016-17", "2017-18", "2018-19", "2019-20", "2020-21",
           "2021-22", "2022-23", "2023-24", "2024-25", "2025-26"]
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "soccer")
OUT = os.path.normpath(os.path.join(HERE, "..", "public", "data", "soccer", "players.json"))
TEAMS_JS = os.path.normpath(os.path.join(HERE, "..", "public", "js", "soccer-teams.js"))
BASE = "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data"

POS = {"1": "GK", "2": "DEF", "3": "MID", "4": "FWD"}
# Owner-approved pins to the official figure (audit 2026-10-10, docs/data-audit-20261010.md).
# Keyed by (FPL player code, season). FPL "pts" is left as FPL computed it.
OFFICIAL_FIXES = {
    # Harry Kane 2017-18: 30 PL goals (FPL credits 29). https://en.wikipedia.org/wiki/2017%E2%80%9318_Premier_League
    ("78830", "2017-18"): {"goals": 30},
    # --- 2026-12-24: league goals where FPL disagrees with the Premier League's own statistics
    # (https://footballapi.pulselive.com/football/stats/ranked/players/goals?comps=1&compSeasons=<id>) and the player's Wikipedia table.
    ("80607", "2017-18"): {"goals": 10},   # Christian Eriksen (FPL 11). https://en.wikipedia.org/wiki/Christian_Eriksen
    ("83314", "2018-19"): {"goals": 3},   # Jeff Hendrick (FPL 2). https://en.wikipedia.org/wiki/Jeff_Hendrick
    ("180294", "2018-19"): {"goals": 4},   # Karlan Grant (FPL 3). https://en.wikipedia.org/wiki/Karlan_Grant
    ("195851", "2019-20"): {"goals": 4},   # Scott McTominay (FPL 3). https://en.wikipedia.org/wiki/Scott_McTominay
    ("444180", "2022-23"): {"goals": 2},   # Jaidon Anthony (FPL 3). https://en.wikipedia.org/wiki/Jaidon_Anthony
    ("109345", "2022-23"): {"goals": 7},   # Solly March (FPL 6). https://en.wikipedia.org/wiki/Solly_March
    ("226597", "2023-24"): {"goals": 4},   # Gabriel dos Santos Magalhães (FPL 3). https://en.wikipedia.org/wiki/Gabriel_Magalh%C3%A3es
    ("216646", "2024-25"): {"goals": 19},   # Yoane Wissa (FPL 18). https://en.wikipedia.org/wiki/Yoane_Wissa
}
# Keeper saves the Premier League revised after FPL closed its books, almost always by one: season -> {FPL player code: official saves}.
# Source per season: https://footballapi.pulselive.com/football/stats/ranked/players/saves?comps=1&altIds=true&compSeasons=<id>
# with the id in the comment (altIds.opta "p18726" = code 18726), read 2026-12-24.
OFFICIAL_SAVES = {
    "2016-17": {"18726": 114, "9089": 116, "11974": 74, "18656": 115, "10318": 42, "1822": 19, "66797": 53, "60772": 68, "21205": 141, "12496": 80},   # 54
    "2017-18": {"9089": 100, "40383": 68, "37915": 86, "105666": 144, "15749": 53, "11554": 31, "98747": 114, "11334": 91, "60772": 76},   # 79
    "2018-19": {"18726": 41, "40349": 60, "9089": 127, "51940": 122, "40559": 16, "37915": 101, "67089": 95, "11334": 28},   # 210
    "2019-20": {"225321": 129, "51940": 96, "37915": 81, "17745": 96, "67089": 140, "38533": 91, "20480": 132, "21205": 68, "40836": 110},   # 274
    "2020-21": {"225321": 147, "51940": 60, "111234": 90, "37096": 103, "40836": 106},   # 363
    "2021-22": {"116535": 76, "51940": 128, "37915": 98, "98747": 121, "40836": 84},   # 418
    "2022-23": {"225321": 95, "116535": 108, "95463": 78, "172649": 55, "37096": 108, "20066": 9},   # 489
    "2023-24": {"85633": 38, "69752": 115, "54738": 145},   # 578
    "2024-25": {"232917": 69},   # 719
    "2025-26": {"200720": 110},   # 777
}
for _season, _rows in OFFICIAL_SAVES.items():
    for _code, _saves in _rows.items():
        OFFICIAL_FIXES.setdefault((_code, _season), {})["saves"] = _saves
CATEGORIES = [
    ("goals", "Goals", 0, "⚽"), ("assists", "FPL Assists", 0, "\U0001F170️"),
    ("minutes", "Minutes", 0, "⏱️"), ("cs", "Clean Sheets", 0, "\U0001F9E4"),
    ("saves", "Saves", 0, "\U0001F9F1"), ("gc", "Goals Conceded", 0, "\U0001F945"),
    ("bonus", "Bonus Points", 0, "⭐"), ("pts", "FPL Points", 0, "\U0001F3C6"),
]


def fetch_csv(url, cache):
    os.makedirs(RAW, exist_ok=True)
    p = os.path.join(RAW, cache)
    if not (os.path.exists(p) and os.path.getsize(p) > 0):
        req = urllib.request.Request(url, headers={"User-Agent": "ebk/1.0"})
        with urllib.request.urlopen(req, timeout=90) as r, open(p, "wb") as f:
            f.write(r.read())
    with open(p, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def num(x):
    try: return int(float(x))
    except (TypeError, ValueError): return 0


def fetch_csv_opt(url, cache):
    try:
        return fetch_csv(url, cache)
    except Exception:
        return []


# Player photos. The PL's 2025 site moved them to premierleague25/ and the
# legacy p{code} path 403s for many current players (Alisson, Wirtz); the new
# path lacks a few older ones. HEAD both once per code (cached), prefer the
# new one, else drop the field so the site avatar shows instead of a 404.
PHOTO_NEW = "https://resources.premierleague.com/premierleague25/photos/players/110x140/{}.png"
PHOTO_OLD = "https://resources.premierleague.com/premierleague/photos/players/110x140/p{}.png"
PHOTO_CACHE = os.path.join(RAW, "headshot_probe.json")


def head(url):
    """[status, content-length] for a HEAD request, or None on a network error."""
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "ebk/1.0", "Accept": "*/*"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return [r.status, int(r.headers.get("Content-Length") or 0)]
    except urllib.error.HTTPError as exc:
        return [exc.code, 0]
    except Exception:  # noqa: BLE001 — transient; leave uncached, retry next build
        return None


def photos(codes):
    """code -> best photo url (or None)."""
    cache = {}
    if os.path.exists(PHOTO_CACHE):
        with open(PHOTO_CACHE, encoding="utf-8") as f:
            cache = json.load(f)
    urls = [t.format(c) for c in codes for t in (PHOTO_NEW, PHOTO_OLD)]
    todo = sorted(u for u in set(urls) if u not in cache)
    if todo:
        print(f"  probing {len(todo):,} photo urls ...")
        with ThreadPoolExecutor(max_workers=8) as pool:
            for u, res in zip(todo, pool.map(head, todo)):
                if res is not None:
                    cache[u] = res
        with open(PHOTO_CACHE, "w", encoding="utf-8") as f:
            json.dump(cache, f, indent=0, sort_keys=True)
    out = {}
    for c in codes:
        out[c] = next((t.format(c) for t in (PHOTO_NEW, PHOTO_OLD)
                       if cache.get(t.format(c), [0])[0] == 200), None)
    return out


def fold(s):
    s = unicodedata.normalize("NFD", (s or "").replace("-", " "))
    return re.sub(r"[^a-z ]", "", "".join(c for c in s if not unicodedata.combining(c)).lower())


def aka(name, web):
    """FPL's web_name when it's a name fans search by that isn't already a
    word of the legal name (Casemiro, Fabinho, Jorginho), else None."""
    if not web or "." in web or " " in web.strip():
        return None
    w = fold(web).split()
    return web if w and not set(w) <= set(fold(name).split()) else None


def build():
    # master list covers 2016-17..2023-24; per-season teams.csv covers the rest
    mtl = {}
    for row in fetch_csv_opt(BASE + "/master_team_list.csv", "master_team_list.csv"):
        mtl.setdefault(row["season"], {})[row["team"]] = row["team_name"]

    clubs = {}     # team_code -> {name, logo}
    players = []
    cat_counts = {k: 0 for k, *_ in CATEGORIES}
    for season in SEASONS:
        endyr = int(season.split("-")[0]) + 1
        teams = mtl.get(season) or {t["id"]: t["name"] for t in fetch_csv_opt(f"{BASE}/{season}/teams.csv", f"teams_{season}.csv")}
        rows = fetch_csv(f"{BASE}/{season}/players_raw.csv", f"players_raw_{season}.csv")
        kept = 0
        for p in rows:
            if num(p.get("minutes")) <= 0:
                continue
            code = p["team_code"]
            nm = teams.get(p["team"], "")
            if not nm:
                continue
            clubs[code] = {"name": nm, "logo": f"https://resources.premierleague.com/premierleague/badges/100/t{code}.png"}
            pos = POS.get(p["element_type"], "MID")
            stats = {
                "goals": num(p["goals_scored"]), "assists": num(p["assists"]),
                "minutes": num(p["minutes"]), "cs": num(p["clean_sheets"]),
                "saves": num(p["saves"]), "gc": num(p["goals_conceded"]),
                "bonus": num(p["bonus"]), "pts": num(p["total_points"]),
            }
            fix = OFFICIAL_FIXES.get((p["code"], season))
            if fix:
                stats.update(fix)
            for k in stats:
                cat_counts[k] += 1
            name = (p.get("first_name", "") + " " + p.get("second_name", "")).strip() or p.get("web_name")
            rec = {
                "id": p["code"], "name": name, "pos": pos, "grp": pos,
                "season": endyr, "seasonLabel": season, "team": code, "games": 0,
                "stats": stats,
            }
            a = aka(name, p.get("web_name"))
            if a:
                rec["aka"] = a
            players.append(rec)
            kept += 1
        print(f"  {season}: {kept} players")

    best = photos(sorted({r["id"] for r in players}))
    for r in players:
        if best[r["id"]]:
            r["headshot"] = best[r["id"]]
    print(f"  photos: {sum(1 for u in best.values() if u and '25/' in u):,} new path, "
          f"{sum(1 for u in best.values() if u and '/p' in u.rsplit('110x140', 1)[1]):,} legacy, "
          f"{sum(1 for u in best.values() if not u):,} none (of {len(best):,})")

    players.sort(key=lambda r: (r["season"], r["name"] or ""))
    out = {
        "generated": date.today().isoformat(), "source": "Fantasy Premier League (vaastav/Fantasy-Premier-League)",
        "sport": "soccer", "seasons": [SEASONS[0], SEASONS[-1]],
        "categories": [{"key": k, "label": l, "decimals": d, "icon": i} for k, l, d, i in CATEGORIES],
        "players": players, "people": {},
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    F = sorted(clubs.items(), key=lambda kv: kv[1]["name"])
    arr = ",\n".join('    {key:%s,name:%s,logo:%s}' % (json.dumps(c), json.dumps(v["name"]), json.dumps(v["logo"])) for c, v in F)
    _hp = os.path.join(HERE, "raw", "career", "soccer_hist_clubs.json")
    hist_json = json.dumps(json.load(open(_hp, encoding="utf-8")) if os.path.exists(_hp) else {}, ensure_ascii=False, separators=(",", ":"))
    js = ("/* generated by build_soccer.py — Premier League clubs + badges */\n"
          "window.SOCCER=(function(){\n  var F=[\n" + arr + "\n  ];\n"
          "  var byKey={};F.forEach(function(f){byKey[f.key]=f;});\n"
          "  var HIST=" + hist_json + ";  /* pre-2016 clubs that never appear in the 2016+ data: named in Career Path, no grid axis */\n"
          "  return {franchises:F, keyOf:function(a){return a;},\n"
          "    name:function(a){return byKey[a]?byKey[a].name:(HIST[a]||a);},\n"
          "    logo:function(a){return byKey[a]?byKey[a].logo:'';}};\n})();\n")
    with open(TEAMS_JS, "w", encoding="utf-8") as f:
        f.write(js)

    print(f"\nWrote {len(players):,} player-seasons -> {OUT} ({os.path.getsize(OUT)/1e6:.1f} MB)")
    print(f"Generated {TEAMS_JS} ({len(F)} clubs)")
    for k, l, *_ in CATEGORIES:
        print(f"  {l:<16} {cat_counts[k]:>6,}")


if __name__ == "__main__":
    build()
