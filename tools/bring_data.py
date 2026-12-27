#!/usr/bin/env python3
"""EBK: put the corrected season figures (branch revamp-v2) under the old design.

  python tools/bring_data.py <checkout with the corrected data>

Copies NFL, NBA, college and Premier League players.json. MLB, NHL and every career file are the same in both,
so they stay. NBA positions stay as they were: the Basketball Reference positions wait for the owner's yes.
Afterwards: node tools/build_grid_roster.cjs, python tools/build_stat_lab.py, bump ?v= (ebk-loader.js,
player-grid.js, DATA_V in ebk-home-sections.js).
"""
import json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
key = lambda r: (r["id"], r["season"], r["team"])

for f in ("players.json", "nba/players.json", "cfb/players.json", "soccer/players.json"):
    d = json.loads((SRC / "public/data" / f).read_text(encoding="utf-8"))
    if f.startswith("nba"):   # always from the commit, so a second run gives the same file
        old = json.loads(subprocess.run(["git", "show", "old-design:public/data/" + f], cwd=ROOT, capture_output=True, check=True).stdout)
        was = {key(r): r for r in old["players"]}
        for r in d["players"]:
            o = was[key(r)]
            r["pos"], r["grp"] = o["pos"], o["grp"]
            r.pop("grps", None)
    txt = json.dumps(d, separators=(",", ":"), ensure_ascii=False)
    (ROOT / "public/data" / f).write_bytes(txt.encode("utf-8"))
    print(f, len(d["players"]), "rows", round(len(txt.encode()) / 1e6, 2), "MB")
