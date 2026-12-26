"""EBK: the second source for the Top Ten lists, the best 100 of every season. NFL and NHL from ESPN, NBA from stats.nba.com, MLB from statsapi.
python tools/ten_check.py nfl|nba|mlb|nhl   ->  data/top-ten/check/<sport>.json {season: {stat: [[name, value], ...]}}
Run it once a sport's season is complete (raise the last year below), then node tools/build_ten_boards.cjs."""
import json, sys, urllib.request, concurrent.futures as F, pathlib, time
O = pathlib.Path(__file__).resolve().parent.parent / "data/top-ten/check"; O.mkdir(parents=True, exist_ok=True)
def get(u, h={}):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0", **h}), timeout=25))
        except Exception as e:
            if i == 3: return {"err": str(e), "url": u}
            time.sleep(1 + 2 * i)
E = "https://site.web.api.espn.com/apis/common/v3/sports/%s/statistics/byathlete?season=%d&seasontype=2&isqualified=false&limit=150&page=%d&sort=%s:desc"
def espn(path, y, sort, cat, names, pages):
    out = {n: [] for n in names.values()}; err = None
    for pg in range(1, pages + 1):
        d = get(E % (path, y, pg, sort))
        if "err" in d: err = d["err"]; break
        cats = {c["name"]: c["names"] for c in d.get("categories", [])}
        for a in d.get("athletes", []):
            for c in a["categories"]:
                if c["name"] != cat: continue
                for k, n in names.items():
                    i = cats[cat].index(k) if k in cats[cat] else -1
                    if i >= 0:
                        try: out[n].append([a["athlete"]["displayName"], float(c["totals"][i].replace(",", ""))])
                        except Exception: pass
        if pg >= d.get("pagination", {}).get("pages", 1): break
    return y, out, err
jobs = []
sp = sys.argv[1]
if sp == "nfl":
    for y in range(1999, 2026):
        for sort, cat, n in (("passing.passingYards", "passing", {"passingYards": "passing_yards"}), ("passing.passingTouchdowns", "passing", {"passingTouchdowns": "passing_tds"}), ("rushing.rushingYards", "rushing", {"rushingYards": "rushing_yards"}), ("rushing.rushingTouchdowns", "rushing", {"rushingTouchdowns": "rushing_tds"}), ("receiving.receivingYards", "receiving", {"receivingYards": "receiving_yards"}), ("receiving.receptions", "receiving", {"receptions": "receptions"}), ("receiving.receivingTouchdowns", "receiving", {"receivingTouchdowns": "receiving_tds"}), ("defensive.sacks", "defensive", {"sacks": "def_sacks"})):
            jobs.append(lambda y=y, s=sort, c=cat, n=n: espn("football/nfl", y, s, c, n, 1))
if sp == "nhl":
    for y in range(1980, 2027):
        if y == 2005: continue
        for sort, cat, n in (("offensive.points", "offensive", {"points": "pts"}), ("offensive.goals", "offensive", {"goals": "g"}), ("offensive.assists", "offensive", {"assists": "a"})):
            jobs.append(lambda y=y, s=sort, c=cat, n=n: espn("hockey/nhl", y, s, c, n, 1))
if sp == "nba":
    def nba(y):
        d = get("https://stats.nba.com/stats/leagueleaders?LeagueID=00&PerMode=Totals&Scope=S&Season=%d-%02d&SeasonType=Regular%%20Season&StatCategory=PTS" % (y - 1, y % 100), {"Referer": "https://www.nba.com/"})
        if "err" in d: return y, {}, d["err"]
        h = d["resultSet"]["headers"]; R = d["resultSet"]["rowSet"]
        return y, {n: [[r[h.index("PLAYER")], r[h.index(k)]] for r in R] for k, n in (("PTS", "pts"), ("REB", "reb"), ("AST", "ast"), ("STL", "stl"), ("BLK", "blk"), ("FG3M", "tpm"))}, None
    jobs = [lambda y=y: nba(y) for y in range(2002, 2027)]
if sp == "mlb":
    def mlb(y, group, m):
        d = get("https://statsapi.mlb.com/api/v1/stats?stats=season&group=%s&season=%d&sportId=1&playerPool=ALL&limit=2000&gameType=R" % (group, y))
        if "err" in d: return y, {}, d["err"]
        S = d["stats"][0]["splits"]; t = {}
        for s in S: t.setdefault((s["player"]["id"], s["player"]["fullName"]), []).append(s)
        return y, {n: [[k[1], max(x["stat"].get(f, 0) for x in v)] for k, v in t.items()] for f, n in m.items()}, None
    for y in range(1990, 2027):
        jobs.append(lambda y=y: mlb(y, "hitting", {"homeRuns": "hr", "rbi": "rbi", "hits": "hits", "runs": "runs", "stolenBases": "sb"}))
        jobs.append(lambda y=y: mlb(y, "pitching", {"wins": "w", "strikeOuts": "k", "saves": "sv"}))
res = {}; errs = []
with F.ThreadPoolExecutor(6 if sp == "nba" else 14) as ex:
    for y, o, e in ex.map(lambda j: j(), jobs):
        if e: errs.append((y, e))
        for n, r in o.items(): res.setdefault(str(y), {})[n] = sorted([x for x in r if x[1] > 0], key=lambda x: -x[1])[:100]
if errs: sys.exit("nothing written, failed: %s" % errs[:5])
(O / (sp + ".json")).write_text("{\n" + ",\n".join(json.dumps(y) + ":" + json.dumps(t, ensure_ascii=False, separators=(",", ":")) for y, t in sorted(res.items())) + "\n}\n", encoding="utf8")
print(sp, len(res), "seasons", "errors", errs[:5], len(errs), {k: v[0] for k, v in res[sorted(res)[0]].items() if v})
