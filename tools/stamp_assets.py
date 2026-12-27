"""One version tag per script and stylesheet: ?v=<first 8 of its sha1>, in every page and in the scripts that load others.

    python tools/stamp_assets.py            write the tags
    python tools/stamp_assets.py --check    only report, exit 1 if a tag is stale

Run it last, after any change in public/js or public/css and after tools/build_deep_bag.py (which writes its own tags).
Browsers keep these files for an hour, so a changed file with an old tag can meet a new page. Drafts are left alone.
"""
import hashlib, pathlib, re, sys
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"
CHECK = "--check" in sys.argv
PAGE = re.compile(r'((?:src|href)=")([\w./-]+\.(?:js|css))(\?v=[\w.-]*)?(")')
CODE = re.compile(r'''(["'`])(/(?:js|css)/[\w./-]+\.(?:js|css))(\?v=[\w.-]+)(\1)''')       # only where a tag already stands: the rest are names, not addresses
text, missing = {}, set()


def load(p):
    if p not in text:
        text[p] = p.read_bytes().decode("utf8")
    return text[p]


def tag(p):                                     # line endings do not count: git may change them on checkout
    return "?v=" + hashlib.sha1(load(p).replace("\r\n", "\n").encode("utf8")).hexdigest()[:8]


def swap(rx, f):
    def one(m):
        p = ROOT / m[2].lstrip("/") if m[2].startswith("/") else (f.parent / m[2])
        if not p.exists():
            missing.add(f"{f.relative_to(ROOT)}: {m[2]}")
            return m[0]
        return m[1] + m[2] + tag(p) + m[4]
    s = load(f)
    n = rx.sub(one, s)
    text[f] = n
    return n != s


files = [f for f in ROOT.rglob("*") if f.suffix in (".html", ".js") and ".drafts" not in f.parts]
code, pages = [f for f in files if f.suffix == ".js"], [f for f in files if f.suffix == ".html"]
with ThreadPoolExecutor(8) as pool:                 # reading 2,500 files one by one takes a minute on this PC
    list(pool.map(load, files))
before = {f: load(f) for f in files}
for turn in range(10):                          # a script that loads another one changes when that one does
    if not any([swap(CODE, f) for f in code]):
        break
else:
    sys.exit("scripts load each other in a circle")
for f in pages:
    swap(PAGE, f)
changed = [f for f in files if text[f] != before[f]]
if not CHECK:
    for f in changed:
        f.write_bytes(text[f].encode("utf8"))
rosters = [re.search(r"grid-roster\.json.*?(\?v=\d+)", load(ROOT / "js" / f)) for f in ("grid-engine.js", "ebk-loader.js")]
if not all(rosters) or rosters[0][1] != rosters[1][1]:
    sys.exit("the grid roster has another ?v= in ebk-loader.js than in grid-engine.js: pages would download it twice")
print(f"{len(pages)} pages, {len(code)} scripts, {len(changed)} files {'stale' if CHECK else 'written'}")
for m in sorted(missing):
    print("not found:", m)
sys.exit(1 if missing or (CHECK and changed) else 0)
