#!/usr/bin/env python3
"""EBK · slim v4 payload for the big datasets (lossless, browser copy only).

  python tools/slim_v4.py [nfl nba mlb nhl soccer cfb]        # default: all six

Reads public/data/[<sport>/]players.json (the full, tool-friendly file the builders write; build_grid_roster,
solvable.cjs, build_stat_lab.py and ebk-studio keep reading that one) and writes
public/data/<sport>/players.slim.json, which the game pages fetch. EBKD.inflate() (public/js/ebk-loader.js)
turns it back into the exact player records: same ids, names, seasons, teams, games, headshots and the same
stat KEY SETS (a key that is absent stays absent; zero stays zero).

Layout ("v": 4):
  ptab   [[playerId, name, headshotSuffix|0], ...]   once per player instead of once per season
  p      playerIndex per record (column), -1 = the next player of ptab (first row of a new player); f = {field: column} for the per-record scalar fields (null = absent;
         "name" appears only for records whose spelling differs from ptab's)
  same   [[field, key], ...]: in these columns 0 = the value of the last earlier record with the same key
         (a player's team and position mostly repeat, a position's group and a school's conference nearly always)
  hs     headshot column: null = use ptab's, "" = none, string = this record's own suffix after hsPrefix
         A default of 1 (cfb, most of nfl) means "<playerId>.png".
  pe     bio columns {college: [...], ...} in ptab order (null row = player not in "people"); nfl only
  st     one column per statCols entry, null = key absent
  Columnar on purpose: brotli compresses columns about 20% better than row arrays.
brotli sizes are printed so a data change that bloats the first-load payload shows up here.
"""
import json, os, sys, collections, brotli
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SAME = (("team", "id"), ("pos", "id"), ("grp", "pos"), ("conf", "team"))   # order matters: a key is restored before it is used
SCALARS = ("season", "seasonLabel", "pos", "grp", "team", "games", "teams", "poss", "conf", "grps", "aka")   # + name when it differs from ptab


def slim(sport, career=False):
    if career:      # pre-window seasons: raw data/raw/career/<sport>.json -> public/data/[<sport>/]career.json
        src = ROOT / "data" / "raw" / "career" / (sport + ".json")
        dst = ROOT / "public" / "data" / ("career.json" if sport == "nfl" else sport + "/career.json")
        if not src.exists():
            return
    else:
        base = ROOT / "public" / "data" / ("" if sport == "nfl" else sport)
        src, dst = base / "players.json", base / "players.slim.json"
    raw = src.read_bytes()
    d = json.loads(raw)
    recs = d["players"]
    known = set(SCALARS) | {"id", "name", "headshot", "stats"}
    extra = {k for r in recs for k in r} - known
    if extra:
        raise SystemExit("slim_v4: unexpected record fields %s - extend SCALARS" % sorted(extra))
    shots = [r["headshot"] for r in recs if r.get("headshot")]
    prefix = os.path.commonprefix(shots) if shots else ""
    cols = sorted({k for r in recs for k in r["stats"]})
    cidx = {k: i for i, k in enumerate(cols)}
    rfields = [f for f in SCALARS if any(f in r for r in recs)]
    # one default headshot per player: the most common suffix
    hs_by = collections.defaultdict(collections.Counter)
    for r in recs:
        if r.get("headshot"):
            hs_by[r["id"]][r["headshot"][len(prefix):]] += 1
    ptab, pidx = [], {}
    for r in recs:
        if r["id"] not in pidx:
            pidx[r["id"]] = len(ptab)
            top = hs_by[r["id"]].most_common(1)
            ptab.append([r["id"], r["name"], top[0][0] if top else 0])
    n = len(recs)
    fields = {f: [None] * n for f in rfields}
    names = [None] * n
    hsc = [None] * n
    st = [[None] * n for _ in cols]
    pcol = [0] * n
    for i, r in enumerate(recs):
        pi = pidx[r["id"]]
        pcol[i] = pi
        dflt = ptab[pi][2]
        for f in rfields:
            if f in r:
                fields[f][i] = r[f]
        if r["name"] != ptab[pi][1]:
            names[i] = r["name"]
        hs = r.get("headshot")
        if hs is None:
            hsc[i] = "" if dflt else None
        else:
            suf = hs[len(prefix):]
            hsc[i] = None if suf == dflt else suf
        for c, v in r["stats"].items():
            st[cidx[c]][i] = v
    if any(x is not None for x in names):
        fields["name"] = names
    for t in ptab:
        if t[2] == t[0] + ".png":
            t[2] = 1
    same = []
    for f, key in SAME:
        if f not in fields or any(not r.get(f) or not r.get(key) for r in recs):
            continue
        last = {}
        for i, r in enumerate(recs):
            if last.get(r[key]) == r[f]:
                fields[f][i] = 0
            last[r[key]] = r[f]
        same.append([f, key])
    seen = 0
    for i, pi in enumerate(pcol):
        if pi == seen:
            pcol[i] = -1
            seen += 1
    out = {k: v for k, v in d.items() if k not in ("players", "people")}
    out["same"] = same
    people = d.get("people") or {}
    if people and not career:
        lost = [i for i in people if i not in pidx]
        keys = list(next(iter(people.values())))
        if lost or any(list(v) != keys for v in people.values()):
            raise SystemExit("slim_v4: %s people without a season row, or uneven bio fields" % len(lost))
        out["pe"] = {k: [people[t[0]][k] if t[0] in people else None for t in ptab] for k in keys}
        out["peNone"] = [i for i, t in enumerate(ptab) if t[0] not in people]
    out.update({"v": 4, "n": n, "hsPrefix": prefix, "statCols": cols, "ptab": ptab, "p": pcol, "f": fields, "hs": hsc, "st": st})
    ob = json.dumps(out, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    dst.write_bytes(ob)
    print("%s: %d rows, %d players | full %.2f MB (br %d KB) -> slim %.2f MB (br %d KB)" % (
        sport, n, len(ptab), len(raw) / 1e6, len(brotli.compress(raw, quality=9)) // 1024,
        len(ob) / 1e6, len(brotli.compress(ob, quality=9)) // 1024))


def inflate(d):
    """The player records of a v4 file, in the full file's order (the Python twin of EBKD.inflate)."""
    rows, seen, last = [], 0, [{} for _ in d.get("same", [])]
    for i in range(d["n"]):
        pi = d["p"][i]
        if pi < 0:
            pi, seen = seen, seen + 1
        pt = d["ptab"][pi]
        r = {"id": pt[0], "name": pt[1]}
        r.update((k, col[i]) for k, col in d["f"].items() if col[i] is not None)
        for (f, key), known in zip(d.get("same", []), last):
            if r[f] == 0:
                r[f] = known[r[key]]
            known[r[key]] = r[f]
        r["stats"] = {c: col[i] for c, col in zip(d["statCols"], d["st"]) if col[i] is not None}
        h = pt[2] if d["hs"][i] is None else d["hs"][i]
        if h:
            r["headshot"] = d["hsPrefix"] + (pt[0] + ".png" if h == 1 else h)
        rows.append(r)
    return rows


def people(d):
    """The "people" bios of a v4 file ({} when it has none)."""
    none = set(d.get("peNone", []))
    return {t[0]: {k: col[i] for k, col in d["pe"].items()} for i, t in enumerate(d["ptab"]) if i not in none} if d.get("pe") else {}


if __name__ == "__main__":
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--career" in sys.argv:       # python tools/slim_v4.py --career [nfl nba mlb nhl soccer cfb]
        for s in (names or ["nfl", "nba", "mlb", "nhl", "soccer", "cfb"]):
            slim(s, career=True)
    else:
        for s in (names or ["nfl", "nba", "mlb", "nhl", "soccer", "cfb"]):
            slim(s)
