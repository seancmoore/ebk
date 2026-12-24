"""Build the question bank and the Mystery Player pool from the data the site already serves.

  python tools/build_quiz_bank.py [--report]

Writes public/data/quiz-bank.json (Ball Knowledge Rating + Daily Slate) and public/data/mystery.json.
Deterministic: the same served data always gives byte-identical files (own seeded RNG per sport, no set order,
no timestamps). Sports are loaded one after another, so it fits a small laptop. After a data rebuild: run this, then
`node tools/verify_quiz_bank.cjs`, which recomputes every answer from the served data with its own code.

RULES (the verifier checks the ones marked *)
Fame   Every season, the top 10 in each headline stat (HEAD) score 10 down to 1, times the stat's weight, times 1 for
       the sport's last 10 seasons, .75 for the 10 before, .5 for older. A player keeps the best score per season and
       fame is the sum. College players at schools outside today's power conferences count a quarter; those who went on to the NFL get
       a bonus from their NFL fame. Tier A, B, C, D = rank cut-offs in TIERS; anyone below D is never shown.*
Rows   A season is only used if it ranks in the league's top 25 for the stat asked about.*
Level  1 + fame (worst tier shown: A 0, B 1, C 2, D 3) + age (1 if a season shown is more than 12 years before the
       sport's latest) + type (leader and stat line 1) + trap: higher/lower 0 / 1 / 2 as the gap shrinks (35 %, 20 %),
       leader 1 when the runner-up on the card is within 15 %, team 1 when a wrong option is another of his teams.
       Capped at 5.* So levels 1 and 2 can only show tier A and B players.
Fair   Higher/lower gap at least 8 % (batting average .012) and at least 2 units (1 sack).* A league leader must lead
       by 3 % and 2 units.* Shortened seasons (SHORT_SEASONS) are kept out of higher/lower.* Team questions skip
       seasons split between teams, soccer seasons next to a transfer, and names the franchise did not use then.*
       No soccer assists, no college games counts, no ERA / GAA / save % comparisons (no innings in the data).
"""
import collections, json, os, random, re, subprocess, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.normpath(os.path.join(HERE, "..", "public"))
DATA = os.path.join(PUB, "data")
VERSION = 1
SPORTS = ["nfl", "nba", "mlb", "nhl", "cfb", "soccer"]
FILES = {"nfl": "players.json", "nba": "nba/players.json", "mlb": "mlb/players.slim.json",
         "nhl": "nhl/players.slim.json", "cfb": "cfb/players.json", "soccer": "soccer/players.json"}
CAREER = {s: ("" if s == "nfl" else s + "/") + "career.json" for s in SPORTS}
LABELED = ("nba", "nhl", "soccer")          # seasons written 2018-19 (stored as the end year)

# fame: (stat, groups or None, weight)
HEAD = {
    "nfl": [("passing_yards", ("QB",), 1.5), ("passing_tds", ("QB",), 1.5), ("rushing_yards", ("RB",), 1),
            ("receiving_yards", ("WR",), 1), ("receiving_yards", ("TE",), .6), ("def_sacks", None, .7)],
    "nba": [("pts", None, 1.5), ("ast", None, .7), ("reb", None, .5), ("blk", None, .3), ("tpm", None, .5)],
    "mlb": [("hr", ("H",), 1), ("hits", ("H",), .6), ("rbi", ("H",), .6), ("sb", ("H",), .4),
            ("k", ("P",), 1), ("w", ("P",), .6), ("sv", ("P",), .5)],
    "nhl": [("pts", ("F",), 1), ("g", ("F",), 1), ("pts", ("D",), .6), ("w", ("G",), .7)],
    "cfb": [("pyd", ("QB",), 1), ("ptd", ("QB",), 1), ("ryd", None, 1), ("recyd", None, .7), ("sk", None, .3)],
    "soccer": [("goals", None, 1), ("pts", ("FWD", "MID"), 1), ("pts", ("DEF",), .5), ("pts", ("GK",), .5)],
}
TIERS = {"nfl": (40, 100, 200, 320), "nba": (40, 100, 200, 300), "mlb": (40, 100, 200, 320),
         "nhl": (40, 100, 200, 320), "cfb": (40, 100, 200, 320), "soccer": (30, 70, 120, 180)}
POWER = ("SEC", "Big Ten", "Big 12", "ACC", "Pac-12", "FBS Independents")
SHORT_SEASONS = {"mlb": (1994, 1995, 2020), "nhl": (1995, 2013, 2020, 2021), "nba": (2012, 2020, 2021), "cfb": (2020,)}

# higher/lower: stat -> (question, groups or None, minimum games)
HL = {
    "nfl": {"passing_yards": ("Which season had more passing yards?", ("QB",), 0),
            "passing_tds": ("Which season had more passing touchdowns?", ("QB",), 0),
            "rushing_yards": ("Which season had more rushing yards?", None, 0),
            "rushing_tds": ("Which season had more rushing touchdowns?", None, 0),
            "receiving_yards": ("Which season had more receiving yards?", None, 0),
            "receptions": ("Which season had more catches?", None, 0),
            "receiving_tds": ("Which season had more receiving touchdowns?", None, 0),
            "def_sacks": ("Which season had more sacks?", None, 0)},
    "nba": {"ppg": ("Which season had more points per game?", None, 55),
            "rpg": ("Which season had more rebounds per game?", None, 55),
            "apg": ("Which season had more assists per game?", None, 55),
            "tpm": ("Which season had more made threes?", None, 0),
            "blk": ("Which season had more total blocks?", None, 0),
            "stl": ("Which season had more total steals?", None, 0)},
    "mlb": {"hr": ("Which season had more home runs?", ("H",), 0),
            "rbi": ("Which season had more RBI?", ("H",), 0),
            "hits": ("Which season had more hits?", ("H",), 0),
            "runs": ("Which season had more runs scored?", ("H",), 0),
            "sb": ("Which season had more stolen bases?", ("H",), 0),
            "avg": ("Which season had the higher batting average?", ("H",), 130),
            "w": ("Which season had more pitching wins?", ("P",), 0),
            "k": ("Which season had more strikeouts thrown?", ("P",), 0),
            "sv": ("Which season had more saves?", ("P",), 0)},
    "nhl": {"g": ("Which season had more goals?", ("F", "D"), 0),
            "a": ("Which season had more assists?", ("F", "D"), 0),
            "pts": ("Which season had more points?", ("F", "D"), 0),
            "w": ("Which season had more goalie wins?", ("G",), 0),
            "so": ("Which season had more shutouts?", ("G",), 0)},
    "cfb": {"pyd": ("Which season had more passing yards?", ("QB",), 0),
            "ptd": ("Which season had more passing touchdowns?", ("QB",), 0),
            "ryd": ("Which season had more rushing yards?", None, 0),
            "rtd": ("Which season had more rushing touchdowns?", None, 0),
            "recyd": ("Which season had more receiving yards?", None, 0),
            "rec": ("Which season had more catches?", None, 0),
            "rectd": ("Which season had more receiving touchdowns?", None, 0)},
    "soccer": {"goals": ("Which season had more Premier League goals?", None, 0),
               "pts": ("Which season had more FPL points?", None, 0),
               "saves": ("Which season had more saves?", ("GK",), 0),
               "cs": ("Which season had more goalkeeper clean sheets?", ("GK",), 0)},
}
# season leader: stat -> (question, groups). college uses "of these four" (the source misses a few games).
LEAD = {
    "nfl": {"passing_yards": ("Who led the NFL in passing yards in the {s} regular season?", None),
            "passing_tds": ("Who led the NFL in passing touchdowns in the {s} regular season?", None),
            "rushing_yards": ("Who led the NFL in rushing yards in the {s} regular season?", None),
            "receiving_yards": ("Who led the NFL in receiving yards in the {s} regular season?", None),
            "receptions": ("Who led the NFL in catches in the {s} regular season?", None),
            "def_sacks": ("Who led the NFL in sacks in the {s} regular season?", None)},
    "nba": {"pts": ("Who scored the most total points in the {s} NBA regular season?", None),
            "reb": ("Who had the most total rebounds in the {s} NBA regular season?", None),
            "ast": ("Who had the most total assists in the {s} NBA regular season?", None),
            "tpm": ("Who made the most threes in the {s} NBA regular season?", None),
            "blk": ("Who had the most total blocks in the {s} NBA regular season?", None),
            "stl": ("Who had the most total steals in the {s} NBA regular season?", None)},
    "mlb": {"hr": ("Who hit the most home runs in the {s} MLB regular season?", None),
            "rbi": ("Who drove in the most runs in the {s} MLB regular season?", None),
            "hits": ("Who had the most hits in the {s} MLB regular season?", None),
            "sb": ("Who stole the most bases in the {s} MLB regular season?", None),
            "k": ("Which pitcher had the most strikeouts in the {s} MLB regular season?", None),
            "sv": ("Who had the most saves in the {s} MLB regular season?", None)},
    "nhl": {"g": ("Who scored the most goals in the {s} NHL regular season?", None),
            "a": ("Who had the most assists in the {s} NHL regular season?", None),
            "pts": ("Who had the most points in the {s} NHL regular season?", None),
            "w": ("Which goalie had the most wins in the {s} NHL regular season?", None)},
    "cfb": {"pyd": ("Of these four, who threw for the most yards in the {s} college season?", None),
            "ptd": ("Of these four, who threw the most touchdown passes in the {s} college season?", None),
            "ryd": ("Of these four, who ran for the most yards in the {s} college season?", None),
            "rtd": ("Of these four, who ran for the most touchdowns in the {s} college season?", None),
            "recyd": ("Of these four, who had the most receiving yards in the {s} college season?", None)},
    "soccer": {"goals": ("Who scored the most Premier League goals in {s}?", None),
               "pts": ("Of these four, who had the most FPL points in {s}?", None),
               "saves": ("Of these four, which keeper made the most Premier League saves in {s}?", ("GK",)),
               "cs": ("Of these four, which keeper had the most clean sheets in {s}?", ("GK",))},
}
OF_FOUR = {("cfb", k) for k in LEAD["cfb"]} | {("soccer", "pts"), ("soccer", "saves"), ("soccer", "cs")}
# stat line: group -> (headline stat, line stats, who)
LINE = {
    "nfl": {"QB": ("passing_yards", ["passing_yards", "passing_tds", "rushing_yards", "rushing_tds"], "quarterback"),
            "RB": ("rushing_yards", ["rushing_yards", "rushing_tds", "receptions", "receiving_yards"], "running back"),
            "WR": ("receiving_yards", ["receptions", "receiving_yards", "receiving_tds"], "receiver"),
            "TE": ("receiving_yards", ["receptions", "receiving_yards", "receiving_tds"], "tight end")},
    "nba": {g: ("pts", ["ppg", "rpg", "apg", "tpm", "blk"], w) for g, w in
            (("G", "guard"), ("F", "forward"), ("C", "center"))},
    "mlb": {"H": ("hr", ["avg", "hr", "rbi", "runs", "sb"], "hitter"),
            "P": ("k", ["w", "era", "k", "sv"], "pitcher")},
    "nhl": {"F": ("pts", ["g", "a", "pts", "plus"], "forward"), "D": ("pts", ["g", "a", "pts", "plus"], "defenseman"),
            "G": ("w", ["w", "so", "sv", "gaa"], "goalie")},
    "cfb": {"QB": ("pyd", ["pyd", "ptd", "ryd", "rtd"], "quarterback"),
            "RB": ("ryd", ["car", "ryd", "rtd", "recyd"], "running back"),
            "WR": ("recyd", ["rec", "recyd", "rectd"], "receiver")},
    "soccer": {"FWD": ("goals", ["goals", "minutes", "pts"], "forward"),
               "MID": ("goals", ["goals", "minutes", "pts"], "midfielder"),
               "GK": ("saves", ["saves", "cs", "gc", "pts"], "goalkeeper")},
}
LABEL = {
    "passing_yards": "Pass yds", "passing_tds": "Pass TD", "rushing_yards": "Rush yds", "rushing_tds": "Rush TD",
    "receiving_yards": "Rec yds", "receptions": "Catches", "receiving_tds": "Rec TD", "def_sacks": "Sacks",
    "def_interceptions": "INT", "ppg": "PPG", "rpg": "RPG", "apg": "APG", "tpm": "Threes", "blk": "Blocks",
    "stl": "Steals", "reb": "Rebounds", "ast": "Assists", "pts": "Points", "hr": "HR", "rbi": "RBI", "hits": "Hits",
    "runs": "Runs", "sb": "SB", "avg": "AVG", "w": "Wins", "k": "Strikeouts", "sv": "Saves", "era": "ERA",
    "g": "Goals", "a": "Assists", "plus": "+/-", "so": "Shutouts", "gaa": "GAA", "pyd": "Pass yds", "ptd": "Pass TD",
    "ryd": "Rush yds", "rtd": "Rush TD", "recyd": "Rec yds", "rec": "Catches", "rectd": "Rec TD", "car": "Carries",
    "goals": "Goals", "minutes": "Minutes", "cs": "Clean sheets", "saves": "Saves", "gc": "Conceded", "sk": "Sacks",
}
SPORT_LABEL = {("soccer", "pts"): "FPL points"}
DECIMALS = {"ppg": 1, "rpg": 1, "apg": 1, "avg": 3, "era": 2, "gaa": 2, "def_sacks": 1, "sk": 1}

# How many questions of each type at each level, per sport (100 a sport). buildSlate needs 10 hl per level.
QUOTA = {"hl": {1: 10, 2: 10, 3: 10, 4: 10, 5: 10}, "leader": {2: 4, 3: 4, 4: 4, 5: 4},
         "line": {2: 4, 3: 4, 4: 4, 5: 5}, "team": {1: 7, 2: 4, 3: 2, 4: 2, 5: 2}}
TYPE_BASE = {"hl": 0, "team": 0, "leader": 1, "line": 1}

# Shorter display names. Only words from the served name may be used (the verifier checks it).
SHORT = {"Ederson Santana de Moraes": "Ederson", "Bruno Borges Fernandes": "Bruno Fernandes",
         "David Raya Martín": "David Raya", "Gabriel dos Santos Magalhães": "Gabriel Magalhães",
         "Igor Thiago Nascimento Rodrigues": "Igor Thiago", "Diego Da Silva Costa": "Diego Costa",
         "Cristiano Ronaldo dos Santos Aveiro": "Cristiano Ronaldo", "José Malheiro de Sá": "José Sá",
         "João Pedro Junqueira de Jesus": "João Pedro", "David Luiz Moreira Marinho": "David Luiz",
         "Rui Pedro dos Santos Patrício": "Rui Patrício", "Gabriel Martinelli Silva": "Gabriel Martinelli",
         "Rúben dos Santos Gato Alves Dias": "Rúben Dias", "Gabriel Fernando de Jesus": "Gabriel Jesus",
         "Matheus Santos Carneiro da Cunha": "Matheus Cunha", "Murillo Costa dos Santos": "Murillo",
         "Ricardo Barbosa Pereira": "Ricardo Pereira", "Norberto Murara Neto": "Neto"}

# Mystery Player: the stat a player's "best season" is measured in, by group
PEAK = {"nfl": {"QB": "passing_yards", "RB": "rushing_yards", "WR": "receiving_yards", "TE": "receiving_yards",
                "DL": "def_sacks", "LB": "def_sacks", "DB": "def_interceptions"},
        "nba": {"G": "pts", "F": "pts", "C": "pts"}, "mlb": {"H": "hr", "P": "k"},
        "nhl": {"F": "pts", "D": "pts", "G": "w"},
        "cfb": {"QB": "pyd", "RB": "ryd", "WR": "recyd", "TE": "recyd", "DL": "sk", "LB": "sk", "DB": "sk", "ATH": "ryd"},
        "soccer": {"FWD": "goals", "MID": "goals", "DEF": "goals", "GK": "cs"}}


# ---------------------------------------------------------------- loading

def load(path):
    with open(os.path.join(DATA, path), encoding="utf-8") as f:
        d = json.load(f)
    if d.get("v") != 4:
        return d["players"], d
    rows, f, sc, hp = [], d["f"], d["statCols"], d.get("hsPrefix") or ""
    for i in range(d["n"]):
        pt = d["ptab"][d["p"][i]]
        r = {"id": pt[0], "name": pt[1]}
        for k in f:
            if f[k][i] is not None:
                r[k] = f[k][i]
        r["stats"] = {c: d["st"][j][i] for j, c in enumerate(sc) if d["st"][j][i] is not None}
        h = pt[2] if not d.get("hs") or d["hs"][i] is None else d["hs"][i]
        if h:
            r["headshot"] = hp + h
        rows.append(r)
    return rows, d


def team_names():
    """{sport: {raw code: [franchise key, name]}} read through the site's own *-teams.js helpers."""
    js = """const fs=require('fs'),vm=require('vm');const o={};const c={window:{}};vm.createContext(c);
for(const [s,f,g] of [['nfl','teams','NFL'],['nba','nba-teams','NBA'],['mlb','mlb-teams','MLB'],['nhl','nhl-teams','NHL'],
['cfb','cfb-teams','CFB'],['soccer','soccer-teams','SOCCER']]){vm.runInContext(fs.readFileSync(process.argv[1]+'/js/'+f+'.js','utf8'),c);
const L=c.window[g];o[s]={};for(const x of L.franchises)for(const a of (x.abbrs||[x.key]))o[s][a]=[L.keyOf(a),L.name(a)];}
process.stdout.write(JSON.stringify(o));"""
    return json.loads(subprocess.run(["node", "-e", js, PUB], capture_output=True, check=True).stdout.decode("utf-8"))


def era_ok(sport, code, y):
    """False when the franchise used another name that season (Bobcats, Expos, Whalers...)."""
    if sport == "nfl": return not (code in ("WAS", "WSH") and y < 2022)
    if sport == "nba": return not (code in ("SEA", "NOH", "NOK") or (code == "NO" and y < 2014) or (code == "CHA" and 2005 <= y <= 2014))
    if sport == "mlb": return not ((code == "WSN" and y < 2005) or (code == "TBD" and y < 2008) or (code == "CLE" and y < 2022))
    if sport == "nhl": return not (code in ("WIN", "ATL", "AFM", "HFD", "QUE", "MNS", "CLR", "KCS") or (code == "UTA" and y < 2026))
    return True


def slabel(sport, y):
    return "%d-%02d" % (y - 1, y % 100) if sport in LABELED else str(y)


def norm(s):
    s = unicodedata.normalize("NFD", s)
    return re.sub(r"[^a-z]", "", "".join(c for c in s if not unicodedata.combining(c)).lower())


# ---------------------------------------------------------------- one sport

class Sport:
    def __init__(self, sport, teams, nfl_bonus):
        self.sport, self.teams = sport, teams[sport]
        self.rows, meta = load(FILES[sport])
        self.people_meta = meta.get("people") or {}
        self.last = max(r["season"] for r in self.rows)
        self.by_season = collections.defaultdict(list)
        self.by_id = collections.defaultdict(list)
        self.name_count = collections.Counter()
        for r in self.rows:
            self.by_season[r["season"]].append(r)
            self.by_id[r["id"]].append(r)
            self.name_count[(r["season"], r["name"])] += 1
        for v in self.by_id.values():
            v.sort(key=lambda r: r["season"])
        self.rng = random.Random("ebk-quiz|%d|%s" % (VERSION, sport))
        self._rank, self._league = {}, {}
        self.rate(nfl_bonus)
        self.used = collections.Counter()
        self.hs_prefix = []

    def top(self, season, stat, groups=None, games=0, n=25):
        key = (season, stat, groups, games)
        if key not in self._rank:
            v = [r for r in self.by_season[season] if (not groups or r["grp"] in groups)
                 and (r["stats"].get(stat) or 0) > 0 and (r.get("games") or 0) >= games]
            v.sort(key=lambda r: (-r["stats"][stat], r["id"]))
            self._rank[key] = v[:40]
        return self._rank[key][:n]

    def rate(self, bonus):
        fame = collections.Counter()
        for y in sorted(self.by_season):
            w = 1 if y > self.last - 10 else .75 if y > self.last - 20 else .5
            best = {}
            for stat, groups, wt in HEAD[self.sport]:
                for i, r in enumerate(self.top(y, stat, groups, n=10)):
                    c = .25 if self.sport == "cfb" and r["conf"] not in POWER else 1
                    best[r["id"]] = max(best.get(r["id"], 0), (10 - i) * wt * w * c)
            for i, x in best.items():
                fame[i] += x
        if self.sport == "cfb":         # known from the pros: same name, NFL debut right after the last college year
            for i in list(fame):
                b = bonus.get(norm(self.by_id[i][-1]["name"]))
                if b and 0 <= b[1] - self.by_id[i][-1]["season"] <= 2:
                    fame[i] += min(15, .4 * b[0])
        self.fame = fame
        ranked = sorted(fame, key=lambda i: (-round(fame[i], 6), i))
        names = collections.Counter(self.show(i) for i in ranked[:TIERS[self.sport][-1]])
        self.tier = {}
        for k, i in enumerate(ranked[:TIERS[self.sport][-1]]):
            if names[self.show(i)] == 1:            # two famous players with one name: neither is used
                self.tier[i] = next(t for t, cut in enumerate(TIERS[self.sport]) if k < cut)
        self.ranked = [i for i in ranked if i in self.tier]

    def show(self, i):
        rs = self.by_id[i]
        if self.sport != "soccer":
            return rs[-1]["name"]
        for r in reversed(rs):
            if r["name"] in SHORT:
                return SHORT[r["name"]]
        if all(r.get("aka") for r in rs):
            return rs[-1]["aka"]
        names = [r["name"] for r in reversed(rs) if " " in r["name"]] or [rs[-1]["name"]]
        return min(names, key=len)

    def headshot(self, i):
        h = next((r["headshot"] for r in reversed(self.by_id[i]) if r.get("headshot")), None)
        if not h:
            return 0
        if self.sport == "mlb":
            m = re.match(r"(.*/people/)(\d+)(/.*)$", h)
            pre, rest = m.group(1) + "*" + m.group(3), m.group(2)
        else:
            cut = h.index("/mugs/nhl/") + 10 if self.sport == "nhl" else h.rindex("/") + 1
            tail = ".png" if h.endswith(".png") else ""
            pre, rest = h[:cut] + "*" + tail, h[cut:len(h) - len(tail)]
        if pre not in self.hs_prefix:
            self.hs_prefix.append(pre)
        return "%d|%s" % (self.hs_prefix.index(pre), rest)

    def team(self, r):
        """Franchise key to show beside a season, or 0 when traded that year or the name was different then."""
        if r.get("teams") or r["team"] not in self.teams or not era_ok(self.sport, r["team"], r["season"]):
            return 0
        return self.teams[r["team"]][0]

    def opt(self, r, stat):
        return [r["id"], r["season"], self.team(r), r["stats"][stat]]

    def age(self, seasons):
        return 1 if min(seasons) < self.last - 12 else 0

    # ---- generators: each returns (raw level, question) or None

    def gen_hl(self):
        g = self.rng
        stat = g.choice(self.hl_stats)
        _, groups, games = HL[self.sport][stat]
        pick = []
        want = g.choice((0, 1, 2, 3))
        for _ in range(2):
            y = g.choice(self.hl_seasons)
            c = [r for r in self.top(y, stat, groups, games) if self.tier.get(r["id"], 9) <= want]
            if not c: return None
            pick.append(g.choice(c))
        a, b = pick
        if a["id"] == b["id"]: return None
        va, vb = a["stats"][stat], b["stats"][stat]
        gap = abs(va - vb)
        if stat == "avg":
            if gap < .012: return None
            close = 0 if gap >= .04 else 1 if gap >= .02 else 2
        else:
            rel = gap / max(va, vb)
            least = 1 if stat in ("def_sacks", "ppg", "rpg", "apg") else 2
            if rel < .08 or gap < least: return None
            close = 0 if rel >= .35 else 1 if rel >= .20 else 2
        fame = max(self.tier[r["id"]] for r in pick)
        d = 1 + fame + close + self.age([r["season"] for r in pick])
        return d, {"type": "hl", "stat": stat, "prompt": HL[self.sport][stat][0], "opts": [self.opt(r, stat) for r in pick],
                   "ans": 0 if va > vb else 1}

    def gen_leader(self):
        g = self.rng
        stat = g.choice(sorted(LEAD[self.sport]))
        text, groups = LEAD[self.sport][stat]
        y = g.choice(sorted(self.by_season))
        rows = self.top(y, stat, groups)
        if len(rows) < 8: return None
        want = g.choice((0, 1, 2, 3))           # aim at one level, so the rare ones fill quickly
        if (self.sport, stat) in OF_FOUR:
            rows = [r for r in rows if self.tier.get(r["id"], 9) <= want]
            if len(rows) < 4: return None
            rows = sorted(g.sample(rows, 4), key=lambda r: (-r["stats"][stat], r["id"]))
        if self.tier.get(rows[0]["id"], 9) > want: return None
        win, v = rows[0], rows[0]["stats"][stat]
        second = rows[1]["stats"][stat]
        if v - second < max(.03 * v, 1 if stat == "def_sacks" else 2): return None
        others = [r for r in rows[1:20] if self.tier.get(r["id"], 9) <= want]
        if len(others) < 3: return None
        wrong = g.sample(others, 3)
        opts = [win] + wrong
        g.shuffle(opts)
        close = 1 if (v - max(r["stats"][stat] for r in wrong)) / v < .15 else 0
        d = 2 + max(self.tier[r["id"]] for r in opts) + close + self.age([y])
        return d, {"type": "leader", "stat": stat, "prompt": text.format(s=slabel(self.sport, y)),
                   "opts": [self.opt(r, stat) for r in opts], "ans": opts.index(win)}

    def gen_line(self):
        g = self.rng
        grp = g.choice(sorted(LINE[self.sport]))
        head, stats, who = LINE[self.sport][grp]
        y = g.choice(sorted(self.by_season))
        want = g.choice((0, 1, 2, 3))
        rows = [r for r in self.top(y, head, (grp,)) if self.tier.get(r["id"], 9) <= want and all(s in r["stats"] for s in stats)]
        if len(rows) < 4: return None
        win = g.choice(rows[:12])
        v = win["stats"][head]
        others = [r for r in rows if r is not win and abs(r["stats"][head] - v) >= max(.05 * v, 1)]
        if len(others) < 3: return None
        opts = [win] + g.sample(others, 3)
        g.shuffle(opts)
        d = 2 + max(self.tier[r["id"]] for r in opts) + self.age([y])
        art = "Which " + who + " had this " + slabel(self.sport, y) + " season?"
        return d, {"type": "line", "grp": grp, "stat": head, "prompt": art, "line": [[s, win["stats"][s]] for s in stats],
                   "opts": [self.opt(r, head) for r in opts], "ans": opts.index(win)}

    def gen_team(self):
        g = self.rng
        i = g.choice(self.ranked)
        rows = self.by_id[i]
        k = g.randrange(len(rows))
        r = rows[k]
        y = r["season"]
        if not any(r in self.top(y, st, grp) for st, grp, _ in HEAD[self.sport]): return None
        right = self.team(r)
        if not right or self.name_count[(y, r["name"])] > 1: return None
        if self.sport == "soccer":
            near = [x for x in rows if abs(x["season"] - y) == 1]
            if not near or any(x["team"] != r["team"] for x in near): return None
        mine = []
        for x in rows:
            for c in (x.get("teams") or [x["team"]]):
                key = self.teams.get(c, [None])[0]
                if key and key != right and key not in mine: mine.append(key)
        lk = (y, r.get("conf") if self.sport == "cfb" else None)
        if lk not in self._league:
            self._league[lk] = sorted({x["team"] for x in self.by_season[y] if (lk[1] is None or x["conf"] == lk[1]) and self.team(x)})
        league = self._league[lk]
        pool = []
        for c in league:
            key = self.teams[c][0]
            if key != right and key not in pool: pool.append(key)
        traps = [t for t in mine if t in pool or self.sport == "cfb"]     # transfers mostly change conference
        if g.random() < .5: traps = []
        clean = [t for t in pool if t not in mine]
        wrong = g.sample(traps, min(len(traps), 2))
        if len(clean) < 3 - len(wrong): return None
        trap = 1 if wrong else 0
        wrong += g.sample(clean, 3 - len(wrong))
        opts = [right] + wrong
        g.shuffle(opts)
        d = 1 + self.tier[i] + trap + self.age([y])
        name, lab = self.show(i), slabel(self.sport, y)
        text = {"cfb": "Which school did {n} play for in {s}?",
                "soccer": "Which Premier League club did {n} play for in {s}?"}.get(self.sport, "Which team did {n} play for in {s}?")
        return d, {"type": "team", "prompt": text.format(n=name, s=lab), "player": [i, y], "opts": opts, "ans": opts.index(right)}

    # ---- fill the quotas

    def build(self):
        self.hl_stats = sorted(HL[self.sport])
        self.hl_seasons = [y for y in sorted(self.by_season) if y not in SHORT_SEASONS.get(self.sport, ())]
        out, seen = [], set()
        for typ in ("hl", "leader", "line", "team"):
            left = dict(QUOTA[typ])
            per_stat = collections.Counter()
            cap = {"hl": 50 // len(HL[self.sport]) + 5, "leader": 5, "line": 8, "team": 99}[typ]
            cap = max(cap, -(-sum(left.values()) // len(LINE[self.sport])) + 1) if typ == "line" else cap
            uses = 5 if self.sport == "soccer" else 4
            for tries in range(200000):
                if not any(left.values()): break
                if typ != "hl" and tries and tries % 15000 == 0:    # a level the data cannot fill: hand it to the next one
                    for lv in (1, 2, 3, 4):
                        if left.get(lv):
                            left[lv + 1] = left.get(lv + 1, 0) + left[lv]
                            print("  %s %s: %d of level %d moved up" % (self.sport, typ, left[lv], lv), file=sys.stderr)
                            left[lv] = 0
                            break
                    else:                       # only level 5 is short: one level down
                        print("  %s %s: %d of level 5 moved down" % (self.sport, typ, left[5]), file=sys.stderr)
                        left[4], left[5] = left[5], 0
                got = getattr(self, "gen_" + typ)()
                if not got: continue
                raw, q = got
                d = min(5, raw)
                if raw > 6 or not left.get(d): continue
                ids = [q["player"][0]] if typ == "team" else [o[0] for o in q["opts"]]
                if any(self.used[(typ, i)] >= (1 if typ == "team" else uses) for i in ids): continue
                kind = q.get("grp") or q.get("stat", "-")
                if per_stat[kind] >= cap: continue
                key = (typ, q.get("stat"), tuple(sorted((o[0], o[1]) for o in q["opts"]))) if typ != "team" else (typ, ids[0])
                if typ in ("leader", "line"):       # one leader question per stat and season, one line per answer season
                    o = q["opts"][q["ans"]]
                    key = (typ, q["stat"], o[1]) if typ == "leader" else (typ, o[0])
                    if (self.sport, q["stat"]) in OF_FOUR and typ == "leader": key += (o[0],)
                if key in seen: continue
                seen.add(key)
                for i in ids: self.used[(typ, i)] += 1
                per_stat[kind] += 1
                left[d] -= 1
                if typ == "team": o = q["player"]
                else: o = q["opts"][q["ans"]]
                q["src"] = "%s@%d" % (o[0], o[1])
                out.append((typ, d, q))
            if any(left.values()):
                raise SystemExit("%s %s: could not fill %s" % (self.sport, typ, left))
            print("  %s %s filled in %d tries" % (self.sport, typ, tries), file=sys.stderr)
        order = {t: k for k, t in enumerate(QUOTA)}
        out.sort(key=lambda x: (order[x[0]], x[1]))
        qs, n = [], collections.Counter()
        for typ, d, q in out:
            n[typ] += 1
            qs.append({"id": "%s-%s-%02d" % (self.sport, typ, n[typ]), "sport": self.sport, "type": typ, "d": d,
                       **{k: v for k, v in q.items() if k not in ("type", "grp")}})
        return qs

    def person(self, i):
        pos = collections.Counter(r["pos"] for r in self.by_id[i]).most_common(1)[0][0]
        return [self.show(i), self.tier[i], pos, self.headshot(i)]

    # ---- Mystery Player

    def mystery(self):
        sp = self.sport
        want = set(self.ranked[:TIERS[sp][2]])
        full = {i: [dict(r) for r in self.by_id[i]] for i in self.ranked[:TIERS[sp][2]]}
        for r in load(CAREER[sp])[0]:
            if r["id"] in want: full[r["id"]].append(r)
        rows, cover = [], collections.Counter()
        for i in self.ranked[:TIERS[sp][2]]:
            rs = sorted(full[i], key=lambda r: r["season"])
            end = rs[-1]
            grp = collections.Counter(r["grp"] for r in reversed(rs) if r["grp"] in PEAK[sp]).most_common(1)[0][0]
            pos = grp if sp in ("nfl", "nba", "cfb", "soccer") else \
                collections.Counter(r["pos"] for r in rs if r["grp"] == grp).most_common(1)[0][0]
            stat = PEAK[sp][grp]
            best = max(rs, key=lambda r: ((r["stats"].get(stat) or 0), -r["season"]))
            val = best["stats"].get(stat) or 0
            clubs = []
            for r in rs:
                for c in (r.get("teams") or [r["team"]]):
                    key = self.teams.get(c, [None])[0]
                    if key and key not in clubs: clubs.append(key)
            team = self.team(end)
            rec = {"id": i, "n": self.show(i), "hs": self.headshot(i), "tier": self.tier[i], "pos": pos, "team": team,
                   "clubs": clubs, "first": rs[0]["season"], "last": end["season"], "stat": stat,
                   "peak": best["season"] if val else 0, "val": val}
            if sp == "nfl":
                bio = self.people_meta.get(i) or {}
                rec["college"] = "; ".join(c.strip() for c in (bio.get("college") or "").split(";") if c.strip())   # last school first
                rec["draft"] = bio.get("draftYear") or 0        # 0 = undrafted, as Career Path shows it
            if sp == "cfb": rec["conf"] = end.get("conf") or ""
            # a target must have every clue: one club in the last season, a best season, two seasons or more
            rec["ok"] = 1 if rec["tier"] <= 1 and team and val and len(rs) >= 2 and rec.get("college", "x") and rec.get("conf", "x") else 0
            for k, v in rec.items():
                if v not in ("", 0, [], None): cover[k] += 1
            rows.append(rec)
        return rows, cover


def mystery_fields(sport, last):
    f = [["pos", "Position"], ["team", {"cfb": "Latest school", "soccer": "Latest club"}.get(sport, "Latest team")]]
    if sport == "cfb": f.append(["conf", "Conference in %d" % last])      # the data holds one conference per school, the latest season's
    if sport == "nfl": f += [["college", "College"], ["draft", "Draft year"]]
    return f + [["first", "First season"], ["last", "Last season"], ["peak", "Best season"], ["val", "Best total"]]


def dump(path, obj, lists):
    """Compact JSON with one record per line for the big lists, so diffs stay readable."""
    c = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    parts = []
    for k, v in obj.items():
        if k in lists:
            parts.append(c(k) + ":[\n" + ",\n".join(c(x) for x in v) + "\n]")
        else:
            parts.append(c(k) + ":" + c(v))
    text = "{" + ",\n".join(parts) + "}\n"
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    return len(text.encode("utf-8"))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    report = "--report" in sys.argv
    teams = team_names()
    bank = {"v": VERSION, "sources": {s: "/data/" + FILES[s] for s in SPORTS}, "last": {}, "hs": {}, "teams": {},
            "labels": {}, "decimals": DECIMALS, "people": {}, "questions": []}
    mys = {"v": VERSION, "sources": {s: ["/data/" + FILES[s], "/data/" + CAREER[s]] for s in SPORTS}, "hs": {}, "teams": {},
           "labels": {}, "decimals": DECIMALS, "fields": {}, "players": {}}
    bonus, table = {}, []
    for s in SPORTS:
        sp = Sport(s, teams, bonus)
        if s == "nfl":
            for i, x in sp.fame.items():
                n = norm(sp.by_id[i][0]["name"])
                if n not in bonus or bonus[n][0] < x: bonus[n] = (x, sp.by_id[i][0]["season"])
        qs = sp.build()
        ids, used, stats = [], [], []
        for q in qs:
            for i in ([q["player"][0]] if q["type"] == "team" else [o[0] for o in q["opts"]]):
                if i not in ids: ids.append(i)
            for t in (q["opts"] if q["type"] == "team" else [o[2] for o in q["opts"]]):
                if t and t not in used: used.append(t)
            for k in [q.get("stat")] + [x[0] for x in q.get("line", [])]:
                if k and k not in stats: stats.append(k)
        names = {k: n for k, n in sp.teams.values()}
        bank["last"][s] = sp.last
        bank["people"][s] = {i: sp.person(i) for i in sorted(ids)}
        bank["hs"][s] = list(sp.hs_prefix)
        bank["teams"][s] = {k: names[k] for k in sorted(used)}
        bank["labels"][s] = {k: SPORT_LABEL.get((s, k), LABEL[k]) for k in sorted(stats)}
        bank["questions"] += qs
        rows, cover = sp.mystery()
        mys["hs"][s] = list(sp.hs_prefix)
        mys["fields"][s] = mystery_fields(s, sp.last)
        mt = sorted({t for r in rows for t in r["clubs"]})
        mys["teams"][s] = {k: names[k] for k in mt}
        mys["labels"][s] = {k: LABEL[k] if (s, k) != ("nba", "pts") else "Total points" for k in sorted(set(PEAK[s].values()))}
        keys = [k for k, _ in mystery_fields(s, sp.last)]
        extra = ["id", "n", "hs", "tier", "ok", "clubs", "stat"]
        mys.setdefault("cols", {})[s] = extra + keys
        mys["players"][s] = [[r[k] for k in extra + keys] for r in rows]
        table.append((s, len(rows), sum(r["ok"] for r in rows), {k: cover[k] for k in keys}))
        if report:
            for t in range(4):
                print("%s tier %s:" % (s, "ABCD"[t]), ", ".join(sp.show(i) for i in sp.ranked if sp.tier[i] == t))
        del sp
    n = dump(os.path.join(DATA, "quiz-bank.json"), bank, ("questions",))
    m = dump(os.path.join(DATA, "mystery.json"), mys, ())
    print("quiz-bank.json %d bytes, %d questions; mystery.json %d bytes" % (n, len(bank["questions"]), m))
    print("Mystery fields (non-empty / guess list):")
    for s, a, ok, c in table:
        print("  %-6s guessable %3d, possible answers %3d | %s" % (s, a, ok, ", ".join("%s %d" % kv for kv in c.items())))


if __name__ == "__main__":
    main()
