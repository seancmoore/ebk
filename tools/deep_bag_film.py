# EBK Deep Bag · the film room (Dec 2026): the /deep-bag list and the study pages in the painted-floor design.
#
# Imported by tools/build_deep_bag.py, never run by itself.
#   render_index(items)   public/deep-bag/index.html, the whole page, studies baked in (works with no script)
#   render_story(...)     one study page: the projector comes on with the title and the finding, then calm reading
#
# Nothing is typed in here that a study says: every number, label and line on a slide is cut from that study's own
# article.html (its chart JSON, its big number, its title). What to cut is set per study in content/deep-bag/<slug>/meta.json:
#   "frame": {"chart": "<chart id>", "kind": "line|bars|pairs|rows|curves", "shape": "wide|tall|low", ...}   the list
#   "open":  the same, for the slide over the story (default: the frame)
# The header, the menu and the footer are cut from public/index.html, so a rebuild follows the homepage.
import html
import json
import re
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
SITE = "https://eliteballknowledge.web.app"
FILM = "?v=f5"          # film.css, deep-bag.js, film-room.js (and the chart scripts on a story)
SPORT = {"nfl": "NFL", "nba": "NBA", "mlb": "MLB", "nhl": "NHL", "cfb": "college football", "soccer": "soccer"}
LEAGUE = {**SPORT, "cfb": "College football", "soccer": "Premier League"}      # the topics on the list
NUM = {1: "One", 2: "Two", 3: "Three", 4: "Four", 5: "Five", 6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten"}


def esc(s):
    return html.escape(str("" if s is None else s), quote=True)


def _home():
    return (PUB / "index.html").read_text(encoding="utf-8")


def _cut(home, a, b):
    i = home.index(a)
    return home[i:home.index(b, i) + len(b)]


def shell():
    """The homepage's own header, menu and footer, and the ?v= it uses for each shared file."""
    home = _home()
    head = _cut(home, '<header class="site-header">', "</header>")
    menu = _cut(home, '<div class="menu" id="menu"', "</div>\n  </div>") if "</div>\n  </div>" in home else ""
    m = re.search(r'<div class="menu" id="menu".*?</nav>.*?\n  </div>', home, re.S)
    menu = m.group(0) if m else menu
    menu = menu.replace('href="#sports" data-play-today', 'href="/nba/player-grid" data-play-today')
    foot = _cut(home, '<footer class="foot">', "</footer>")

    def ver(path):
        v = re.search(re.escape(path) + r"\?v=([\w.]+)", home)
        return path + "?v=" + (v.group(1) if v else {"/css/foot.css": "d1", "/css/signin.css": "d1"}.get(path, "r1"))
    return head + "\n\n  " + menu, foot, ver


def film_head(title, desc, url, image, alt, kind, robots, ver, extra="", pre=(), sheets=()):
    css = ["base", "home-floor", "looks", "foot"]
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="{ver("/js/ebk-loader.js")}"></script>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#0b0b09" />
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(desc)}" />
  <link rel="canonical" href="{esc(url)}" />
{'  <meta name="robots" content="noindex" />' + chr(10) if robots else ''}  <meta property="og:type" content="{kind}" />
  <meta property="og:site_name" content="EBK Deep Bag" />
  <meta property="og:title" content="{esc(title)}" />
  <meta property="og:description" content="{esc(desc)}" />
  <meta property="og:url" content="{esc(url)}" />
  <meta property="og:image" content="{esc(image)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="{esc(alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{esc(title)}" />
  <meta name="twitter:description" content="{esc(desc)}" />
  <meta name="twitter:image" content="{esc(image)}" />
  <meta name="twitter:image:alt" content="{esc(alt)}" />
{extra}  <link rel="alternate" type="application/rss+xml" title="EBK Deep Bag" href="/deep-bag/feed.xml" />
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png" />
  <link rel="icon" type="image/svg+xml" href="/img/icon.svg" />
  <link rel="icon" type="image/x-icon" href="/favicon.ico" sizes="32x32" />
  <link rel="preload" href="/fonts/special-gothic-expanded.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/fonts/special-gothic-var.woff2" as="font" type="font/woff2" crossorigin />
""" + "".join(f"  {p}\n" for p in pre) \
        + "".join(f'  <link rel="stylesheet" href="{ver("/css/" + c + ".css")}" />\n' for c in css) \
        + f'  <link rel="stylesheet" href="/css/film.css{FILM}" />\n' \
        + "".join(f'  <link rel="stylesheet" href="/css/{c}.css{FILM}" />\n' for c in sheets) \
        + f'  <link rel="stylesheet" href="{ver("/css/signin.css")}" />\n' \
        + f'  <script src="{ver("/js/looks.js")}"></script>\n' \
        + f'  <script src="{ver("/js/ebk-analytics.js")}" defer></script>\n'


# ------------------------------------------------------------------ frames --
def charts(src):
    out = {}
    for m in re.finditer(r'<script type="application/json"[^>]*>(.*?)</script>', src, re.S):
        try:
            j = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(j, dict) and j.get("id"):
            out[j["id"]] = j
    return out


def _n(v):
    s = f"{v:.1f}"
    return s.rstrip("0").rstrip(".") if "." in s else s


def _val(v, dec=1, signed=False, unit=""):
    s = f"{abs(v):.{dec}f}"
    return ("\u2212" if v < 0 and float(s) else "+" if signed and float(s) else "") + s + unit


def _lab(x, y, text, cls="", at="m"):
    return f'<b class="fl at-{at}{" " + cls if cls else ""}" style="left:{_n(x)}%;top:{_n(y)}%">{esc(text)}</b>'


def _svg(inner):
    return f'<svg viewBox="0 0 1000 1000" preserveAspectRatio="none">{inner}</svg>'


def frame(spec, f):
    """One study's own chart, cut down to the few marks that carry the finding. Shapes are stretched SVG,
    words are HTML at a real reading size, so the slide reads the same on a phone and on a wall."""
    k = f["kind"]
    if k in ("line", "curves"):
        xd, yd = f.get("x") or spec["x"]["domain"], f.get("y") or spec["y"]["domain"]
        px = lambda x: (x - xd[0]) / (xd[1] - xd[0]) * 1000
        py = lambda v: (yd[1] - v) / (yd[1] - yd[0]) * 1000
        ser = {s["key"]: s["points"] for s in spec["series"]}
        path = lambda pts: "M" + "L".join(f"{_n(px(p['x']))} {_n(py(p['v']))}" for p in pts)
        s, lab = "", []
        base = py(f.get("base", yd[0]))
        if f.get("band"):
            lo, hi = ser[f["band"][0]], ser[f["band"][1]]
            fr = f.get("band_from", xd[0])
            up, dn = [p for p in hi if p["x"] >= fr], [p for p in lo if p["x"] >= fr][::-1]
            s += f'<path class="soft" d="{path(up)}L{path(dn)[1:]}Z"/>'
        for key in f["series"]:
            pts = ser[key]
            if f.get("fill"):
                s += f'<path class="soft" d="{path(pts)}L{_n(px(pts[-1]["x"]))} {_n(base)}L{_n(px(pts[0]["x"]))} {_n(base)}Z"/>'
            s += f'<path class="ink" d="{path(pts)}"/>'
        if f.get("dots"):
            s += '<path class="dot" d="' + "".join(f"M{_n(px(p['x']))} {_n(py(p['v']))}h0" for p in ser[f["dots"]]) + '"/>'
        if f.get("hot"):
            pts = [p for p in ser[f["hot"]["series"]] if p["x"] >= f["hot"].get("from", xd[0])]
            s += f'<path class="hot" d="{path(pts)}"/>'
        if f.get("drop"):       # the gap between two curves at one age
            d = f["drop"]
            v = {p["x"]: p["v"] for p in ser[d["lo"]]}, {p["x"]: p["v"] for p in ser[d["hi"]]}
            s += f'<path class="hot" d="M{_n(px(d["x"]))} {_n(py(v[1][d["x"]]))}V{_n(py(v[0][d["x"]]))}"/>'
        s += f'<path class="base" d="M0 {_n(base)}H1000"/>'
        for m in f.get("marks", []):
            pts = {p["x"]: p["v"] for p in ser[m["series"]]}
            lab.append(_lab(px(m["x"]) / 10, py(pts[m["x"]]) / 10, m.get("text") or _val(pts[m["x"]], 1, False, "%"), "big" if m.get("big") else "", m.get("at", "t")))
        for t in f.get("ticks", []):
            t = t if isinstance(t, list) else [t, str(t)]
            lab.append(_lab(px(t[0]) / 10, 100, t[1], "tick", "l" if t[0] == xd[0] else "r" if t[0] == xd[1] else "b"))
        return f'<span class="fr fr-{k}" aria-hidden="true">{_svg(s)}{"".join(lab)}</span>'
    if k == "bars":             # upright bars from zero, in groups
        if spec["type"] == "bars3d":
            groups = [(z["label"], [next(c["v"] for c in spec["cells"] if c["x"] == x["key"] and c["z"] == z["key"]) for x in spec["x"]["cats"]], z["key"]) for z in spec["z"]["cats"]]
            groups = [(a, [(v, "") for v in b], c) for a, b, c in groups]
        else:
            g = spec["panels"][f.get("panel", 0)]["groups"]
            groups = [(x.get("label", ""), [(r["v"], re.sub(f.get("strip", "^$"), "", r.get("short") or r["label"])) for r in x["rows"]], x.get("label", "")) for x in g]
        hi, lo = f["y"][1], f["y"][0]
        total = sum(len(g[1]) for g in groups)
        gap = f.get("gap", 1.4) if len(groups) > 1 else 0
        unit = 1000 / (total + gap * (len(groups) - 1))
        zero = hi / (hi - lo) * 1000
        x, s, lab = 0.0, "", []
        for name, rows, key in groups:
            x0 = x
            for i, (v, t) in enumerate(rows):
                t = re.sub(r"(\d) to (\d)", r"\1-\2", t) if f.get("short") else t
                t = f["first"] + t if i == 0 and f.get("first") else t
                h = abs(v) / (hi - lo) * 1000
                hot = key == f.get("hot") or (f.get("hot_last") and i >= len(rows) - f["hot_last"])
                s += f'<rect class="{"hotb" if hot else "bar"}{" up" if v > 0 else ""}" style="--i:{i}" x="{_n(x + unit * .1)}" y="{_n(zero - h if v > 0 else zero)}" width="{_n(unit * .8)}" height="{_n(h)}"/>'
                if f.get("values"):
                    lab.append(_lab((x + unit / 2) / 10, (zero + (h if v < 0 else -h)) / 10, _val(v, f.get("dec", 1)), "val", "b" if v < 0 else "t"))
                if t:
                    lab.append(_lab((x + unit / 2) / 10, zero / 10, t, "tick", "t" if hi <= abs(lo) * .4 else "b"))
                x += unit
            if name and len(groups) > 1:
                lab.append(_lab((x0 + x) / 20, 0, name, "tick", "t"))
            x += unit * gap
        s += f'<path class="base" d="M0 {_n(zero)}H1000"/>'
        for m in f.get("marks", []):
            lab.append(_lab(m["at_x"], m["at_y"], m["text"], "big", m.get("at", "m")))
        return f'<span class="fr fr-bars" aria-hidden="true">{_svg(s)}{"".join(lab)}</span>'
    if k == "pairs":            # what was expected (outline) beside what happened (solid), hanging from zero
        g, lo = spec["panels"][0]["groups"], f["y"][0]
        w, s, lab = 1000 / len(g), "", []
        for i, x in enumerate(g):
            a, b = x["rows"][0]["v"], x["rows"][1]["v"]
            s += f'<rect class="out" style="--i:{i}" x="{_n(w * (i + .13))}" y="0" width="{_n(w * .34)}" height="{_n(a / lo * 1000)}"/>'
            s += f'<rect class="hotb" style="--i:{i}" x="{_n(w * (i + .52))}" y="0" width="{_n(w * .34)}" height="{_n(b / lo * 1000)}"/>'
            lab.append(_lab((i + .5) * 100 / len(g), 0, x["label"].split("\u00b7")[0].strip(), "tick", "t"))
            lab.append(_lab((i + .69) * 100 / len(g), b / lo * 100, _val(b, 1), "val", "b"))
        s += '<path class="base" d="M0 0H1000"/>'
        r = g[0]["rows"]
        key = f'<span class="fr-key"><span><i class="out"></i>{esc(r[0]["label"])}</span><span><i class="hotb"></i>{esc(r[1]["label"])}</span></span>'
        return f'<span class="fr fr-pairs" aria-hidden="true">{_svg(s)}{"".join(lab)}</span>{key}'
    if k == "rows":             # lying bars, the name over each
        rows = [r for g in spec["panels"][0]["groups"] for r in g["rows"]]
        pick = [next(r for r in rows if r["label"] == n) for n in f["rows"]]
        top = max(abs(r["v"]) for r in pick)
        dec = f.get("dec", 2)
        return '<span class="fr fr-rows" aria-hidden="true">' + "".join(
            f'<span class="rw{" hot" if r["label"] == f.get("hot") else ""}"><b>{esc(r["label"])}</b><b class="v">{esc(_val(r["v"], dec, spec.get("signed")))}</b><i style="--w:{_n(abs(r["v"]) / top * 100)}%"></i></span>' for r in pick) + "</span>"
    raise SystemExit(f"deep_bag_film: unknown frame kind {k!r}")


def slide(it, which="frame"):
    """(frame html, the chart's own title). A study with no frame set shows its title as the slide."""
    f = it["meta"].get(which) or it["meta"].get("frame")
    spec = it["charts"].get(f["chart"]) if f else None
    if not spec:
        return '<span class="fr fr-none" aria-hidden="true"></span>', ""
    return frame(spec, f), f.get("cap") or spec.get("title", "")


# -------------------------------------------------------------------- list --
def leagues(it):
    s = [SPORT.get(x, x.upper()) for x in it.get("sports") or []]
    return s[0] if len(s) == 1 else ", ".join(s[:-1]) + " and " + s[-1] if s else ""


def topics_of(it):
    """What ?tag= finds a study by: its own tags, and its leagues (the only ones the list shows as topics)."""
    return "|".join((it.get("tags") or []) + (it.get("sports") or []))


def when(it, fmt):
    return ", ".join(x for x in (fmt(it.get("date")), f'{it["readMins"]} min read') if x)


def thrown(it, fmt, tag="li"):
    fr, cap = slide(it)
    shape = (it["meta"].get("frame") or {}).get("shape", "wide")
    return f"""<{tag} class="thr thr--{shape}" data-slug="{esc(it["slug"])}" data-tags="{esc(topics_of(it))}" data-date="{esc(it.get("date"))}">
        <a href="/deep-bag/{esc(it["slug"])}">
          <span class="glow"><i class="halo"><i></i></i><span class="light"><span class="seams"></span><span class="slide">{fr}<span class="cap">{esc(cap)}</span></span></span></span>
          <span class="tx"><b class="ti">{esc(it["title"])}</b><span class="dek">{esc(it["dek"])}</span><span class="when">{esc(when(it, fmt))}</span></span>
        </a>
      </{tag}>"""


def lead_data(it, fmt):
    f = it["meta"].get("frame") or {}
    return "".join(f' data-{k}="{esc(v)}"' for k, v in (("slug", it["slug"]), ("tags", topics_of(it)), ("date", it.get("date")),
                                                       ("shape", f.get("shape", "wide")), ("dek", it["dek"]), ("when", when(it, fmt))))


ROOM_PRE = ('<link rel="preload" href="/img/film/{0}-off.webp" as="image" media="(min-width: 601px)" />',
            '<link rel="preload" href="/img/film/{0}-on.webp" as="image" media="(min-width: 601px)" />',
            '<link rel="preload" href="/img/film/tall-off.webp" as="image" media="(max-width: 600px)" />',
            '<link rel="preload" href="/img/film/tall-on.webp" as="image" media="(max-width: 600px)" />')
ROOM = ('<span class="pic off"></span><span class="pic on"></span><span class="ray" aria-hidden="true"></span><canvas class="beam" aria-hidden="true"></canvas>')


def render_index(items, fmt):
    head, foot, ver = shell()
    desc = "Sports research on real data. Every study comes with its full technical report."
    lead, rest = (items[0], items[1:]) if items else (None, [])
    fr, cap = slide(lead) if lead else ("", "")
    lg = {s for it in items for s in it.get("sports") or []}
    tags = [s for s in LEAGUE if s in lg]
    ball = f' data-ball="{esc(lead["sports"][0])}"' if lead and lead.get("sports") else ""
    n = len(items)
    main = f"""<main class="bag">
    <!-- the film room: the newest study is on the screen -->
    <section class="room roll" id="lead-sec" aria-label="The newest study">
      {ROOM}
      <div class="wall-t">
        <h1>Deep Bag</h1>
        <p class="intro">Sports myths, tested on every season we could find. Every study comes with its full report.</p>
        <p class="now"><span id="lead-note">{esc("Newest: " + when(lead, fmt) if lead else "")}</span></p>
        <a class="btn-main" id="lead-go"{ball} href="/deep-bag/{esc(lead["slug"]) if lead else ""}">Read the study</a>
      </div>
      <a class="scr" id="lead" href="/deep-bag/{esc(lead["slug"]) if lead else ""}"{lead_data(lead, fmt) if lead else ' hidden'}>
        <h2 class="ti">{esc(lead["title"]) if lead else ""}</h2>
        <span class="slide">{fr}<span class="cap">{esc(cap)}</span></span>
      </a>
    </section>

    <section class="rest" id="all-sec" aria-labelledby="all-h">
      <h2 id="all-h">More from the bag</h2>
      <p class="count"><span id="n-studies">{NUM.get(n, n)}</span> studies so far, across <span id="n-leagues">{NUM.get(len(lg), str(len(lg))).lower()}</span> leagues.</p>
      <ol class="throws" id="grid">
      {(chr(10) + "      ").join(thrown(it, fmt) for it in rest)}
      </ol>
      <div id="empty" class="none" hidden>
        <p class="ti" id="empty-t">Nothing here yet.</p>
        <p id="empty-p">The first studies are being checked line by line. While you wait, try today&rsquo;s Deep Cut.</p>
        <a class="btn-main" href="/deep-cut" id="empty-btn">Play the Deep Cut</a>
      </div>
      <div class="low">
        <div class="by"><h2 id="by-h">Find one by league</h2>
          <nav class="topics" id="filters" aria-labelledby="by-h"><a href="/deep-bag" data-tag="">All</a>{"".join(f'<a href="/deep-bag?tag={quote(t)}" data-tag="{esc(t)}">{esc(LEAGUE[t])}</a>' for t in tags)}</nav>
        </div>
        <div class="cut"><p class="ti">One question. Three guesses.</p><p>The Deep Cut is a new question every day.</p><a class="btn-second" href="/deep-cut">Play the Deep Cut</a></div>
        <p class="rss"><a class="link-quiet" href="/deep-bag/feed.xml">Deep Bag RSS</a><a class="link-quiet" id="write-link" href="/deep-bag/write" hidden>Write a post</a></p>
      </div>
    </section>
  </main>"""
    js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound", "ebk-firebase"]
    return (film_head("Deep Bag | EBK", desc, SITE + "/deep-bag", SITE + "/img/share/deep-bag.jpg", "EBK, Elite Ball Knowledge. Prove it.", "website", False, ver, pre=[p.format("wide").replace("/tall-", "/list-") for p in ROOM_PRE])
            + '</head>\n<body class="home film">\n\n  ' + head + "\n\n  " + main + "\n\n  " + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + f'  <script src="/js/film-room.js{FILM}"></script>\n  <script src="/js/deep-bag.js{FILM}"></script>\n</body>\n</html>\n')


# ------------------------------------------------------------------- story --
def _inner(body, cls, tag):
    m = re.search(rf'<{tag}[^>]*class="[^"]*\b{cls}\b[^"]*"[^>]*>(.*?)</{tag}>', body, re.S)
    return m.group(1).strip() if m else ""


def finding(body, said=""):
    """The line on the screen, as (before, big, after), always the study's own words.
    `said` (meta "finding") is a sentence copied from the article with the big part in [brackets];
    the build stops if the article does not say it. Without it: the first big number and its bold words."""
    if said:
        plain = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)\b.*?</\1>", " ", body, flags=re.S))))
        if said.replace("[", "").replace("]", "") not in plain:
            raise SystemExit(f"deep_bag_film: the article does not say {said!r}")
        a, b, c = re.match(r"(.*?)\[(.*?)\](.*)$", said, re.S).groups()
        return esc(a.strip()), esc(b), esc(c.strip())
    m = re.search(r'<div class="v2-bignum">\s*<span[^>]*>(.*?)</span>\s*<p>\s*<b>(.*?)</b>', body, re.S)
    return ("", m.group(1), m.group(2)) if m else ("", "", "")


# A study's own <style> still carries the old night-blue dress of pieces the film room draws itself: the hero still,
# the chart types, their keys, the 3D box. Those rules are left out here; the study's one-off figures keep theirs.
_OURS = re.compile(r"[-\w.]*(?:hero|poster|rg-still)|\.cl-svg|\.cl-3d|\.cl-tip|\.v2-3d|\.v2-key|\.v2-fig-head|\.v2-views|\.cliff-chart\b")


def own_css(css, block_end):
    """`css` (already scoped) without the rules in _OURS. A selector list goes only if every part is ours."""
    out, i = [], 0
    while True:
        j = css.find("{", i)
        if j < 0:
            return "\n".join(x for x in out if x.strip())
        end, pre = block_end(css, j), css[i:j].strip()
        if pre.startswith(("@media", "@supports")):
            inner = own_css(css[j + 1:end - 1], block_end)
            if inner.strip():
                out.append(pre + "{" + inner + "}")
        elif pre.startswith("@") or not all(_OURS.search(s) for s in pre.split(",")):
            out.append(pre + css[j:end])
        i = end


def render_story(it, body, study_css, others, fmt, draft, report_path, url, image, desc, ld):
    head, foot, ver = shell()
    title = it["title"]
    m = re.search(r'<header class="v2-hero.*?</header>', body, re.S)
    if not m:
        raise SystemExit(f'deep_bag_film: {it["slug"]} has no v2 hero to take the title from')
    h1, dek = _inner(m.group(0), "v2-title", "h1"), _inner(m.group(0), "v2-standfirst", "p")
    pre, n, words = finding(body, it["meta"].get("finding", ""))
    said = " said" if pre else ""
    pre = f"<span>{pre}</span> " if pre else ""
    fr, cap = slide(it, "open")
    rep = f'<a class="link-quiet" href="{report_path}">Read the technical report</a>' if report_path else ""
    opener = f"""<header class="v2-hero opener">
  <div class="room near roll">
    {ROOM}
    <div class="scr">
      <h1 class="v2-title">{h1}</h1>
      <div class="found">
        <p class="hit{said}">{pre}<b>{n}</b>{f" <span>{words}</span>" if words else ""}</p>
        <div class="slide">{fr}<span class="cap" aria-hidden="true">{esc(cap)}</span></div>
      </div>
    </div>
  </div>
  <div class="lead-in">
    <p class="v2-standfirst">{dek}</p>
    <p class="meta">{'<b class="draft">Draft preview.</b> ' if draft else ''}<span>{esc(when(it, fmt) if not draft else str(it["readMins"]) + " min read")}</span>{rep}</p>
  </div>
</header>"""
    body = body[:m.start()] + opener + body[m.end():]
    if it["meta"].get("clip"):  # the same clip drawn again for the film room (names <slug>_film_*); the first one stays in assets/
        body = re.sub(rf"/{re.escape(it['slug'])}_(?=(?:16x9|4x5)[\w]*\.(?:mp4|webm|jpg))", f"/{it['slug']}_{it['meta']['clip']}_", body)
        body = re.sub(r'(<video\b[^>]*?poster="([^"]*)_16x9_poster\.jpg")', r'\1 data-tall="\2_4x5_poster.jpg"', body)
    u = quote(url, safe="")
    share = (f'<div class="share"><h2>Send it to somebody</h2><p><button type="button" class="link-quiet" data-share="copy">Copy link</button>'
             '<button type="button" class="link-quiet" data-share="native" hidden>Share</button>'
             f'<a class="link-quiet" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text={quote(title)}&amp;url={u}">X</a>'
             f'<a class="link-quiet" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url={u}&amp;title={quote(title)}">Reddit</a>'
             f'<a class="link-quiet" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url={u}">LinkedIn</a></p></div>')
    report = (f'<div class="full"><h2>The full report</h2><p>Methods, every table, the robustness checks and the caveats behind this story.</p>'
              f'<a class="btn-second" href="{report_path}">Open the report</a></div>') if report_path else ""
    more = (f'<h2 class="more-h">More from the bag</h2><ol class="throws">{"".join(thrown(o, fmt) for o in others[:2])}</ol>') if others else ""
    end = f"""<section class="rest after" aria-label="After the story">
    <div class="low">{report}{share}</div>
    {more}
    <p class="go"><a class="btn-main" href="/nba/player-grid" data-play-today>Play today&rsquo;s grid</a><a class="btn-second" href="/deep-bag">All studies</a></p>
  </section>"""
    extra = ((f'  <meta property="article:published_time" content="{esc(it["date"])}" />\n' if it.get("date") else "")
             + "".join(f'  <meta property="article:tag" content="{esc(t)}" />\n' for t in it.get("tags") or [])
             + '  <script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False).replace("</", "<\\/") + "</script>\n")
    js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound"]
    tag = "div" if re.search(r"<main\b", body, re.I) else "main"
    # "ink": chart colours for a study whose words name them ("the gold bar")
    ink = "".join(f"--{k}: {v}; " for k, v in it["meta"].get("ink", {}).items()).strip()
    ink = f' style="{esc(ink)}"' if ink else ""
    ink += " data-flat" if it["meta"].get("flat") else ""    # 3D charts open on their flat view
    return (film_head(f"{title} | EBK Deep Bag", desc, url, image, f"{title}: an EBK Deep Bag study", "article", draft, ver, extra, [p.format("near") for p in ROOM_PRE], ["film-figures"])
            + (f"  <style>\n{study_css}\n  </style>\n" if study_css.strip() else "")
            + '</head>\n<body class="home film story dbv2">\n\n  <div class="dbx-progress" aria-hidden="true"></div>\n  <a class="skip" href="#start">Skip to the story</a>\n\n  '
            + head + "\n\n" + f'<{tag} class="dbx-study" id="story"{ink}>\n{body}\n</{tag}>\n\n  ' + end + "\n\n  " + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + f'  <script src="/js/film-room.js{FILM}"></script>\n  <script src="/js/deep-bag-article.js{FILM}"></script>\n  <script src="/js/deep-bag-v2.js{FILM}"></script>\n</body>\n</html>\n')


# ------------------------------------------------------------ the report --
def report_tables(body):
    """Marks the word columns of a table (class words), so they read from the left and may wrap. Attributes only, no words."""
    def table(m):
        rows = [re.findall(r"<t[dh]\b[^>]*>.*?</t[dh]>", r, re.S) for r in re.findall(r"<tr\b.*?</tr>", m.group(0), re.S)]
        n = max((len(r) for r in rows), default=0)
        size = [max((len(html.unescape(re.sub(r"<[^>]+>", "", r[i])).strip()) for r in rows if len(r) == n and r[i].startswith("<td")), default=0) for i in range(n)]
        def named(t):       # long row names get a wider first column on a phone
            if not size or size[0] <= 34:
                return t
            at = re.match(r"<table\b([^>]*)>", t).group(1)
            at2 = re.sub(r"""class=(["'])(.*?)\1""", r'class="\2 names"', at, count=1) if "class=" in at else at + ' class="names"'
            return f"<table{at2}>" + t[t.index(">") + 1:]
        if not any(x > 24 for x in size[1:]):
            return named(m.group(0))

        def row(r):
            k = [-1]

            def cell(c):
                k[0] += 1
                if k[0] == 0 or k[0] >= n or size[k[0]] <= 24:
                    return c.group(0)
                cls = "words long" if size[k[0]] > 60 else "words"
                at = c.group(2)
                at = re.sub(r"""class=(["'])(.*?)\1""", lambda q: f'class="{q.group(2)} {cls}"', at, count=1) if "class=" in at else at + f' class="{cls}"'
                return f"<{c.group(1)}{at}>"
            return re.sub(r"<(t[dh])\b([^>]*)>", cell, r.group(0))
        return named(re.sub(r"<tr\b.*?</tr>", row, m.group(0), flags=re.S))
    return re.sub(r"<table\b.*?</table>", table, body, flags=re.S)


def report_menu(body):
    """The menu says what the headings say: every name is the start of the heading it leads to, cut at the first colon,
    bracket or comma. The numbers over it: the first one large, the others as one line (css/report.css)."""
    def name(at):
        i = body.find(f'id="{at}"')
        h = re.search(r"<h([23])\b[^>]*>(.*?)</h\1>", body[body.rfind("<", 0, i):], re.S) if i > 0 else None
        if not h:
            return None
        h = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", h.group(2)))).strip()
        pre = re.match(r"(?:Results: )?(?:\u00a7?\d+[a-z]?\.? )?", h).group(0)
        cut = re.match(r"[^:(,?]*\??", h[len(pre):]).group(0).strip()
        return pre + (cut or h[len(pre):])

    def link(m):
        n = name(m.group(2))
        return m.group(1) + esc(n) + "</a>" if n else m.group(0)
    body = re.sub(r'<nav class="toc".*?</nav>', lambda m: re.sub(r'(<a href="#([^"]+)"[^>]*>).*?</a>', link, m.group(0), flags=re.S), body, count=1, flags=re.S)

    def strip(m):
        first, rest = re.match(r'(.*?<div class="k"[^>]*>.*?</div>\s*</div>)(.*)$', m.group(0), re.S).groups()
        rest = re.sub(r"<br\s*/?>", " ", rest)
        semi = any("," in x for x in re.findall(r'<div class="k"[^>]*>(.*?)</div>', rest, re.S))
        return (first + rest).replace('class="stat-strip"', 'class="stat-strip semi"' if semi else 'class="stat-strip"', 1)
    return re.sub(r'<div class="stat-strip">.*?(?=<nav class="toc")', strip, body, count=1, flags=re.S)


def render_report(it, body, fmt, draft, art_path, title, desc, url, image):
    """The technical report: a printed paper in the film room. Its words, tables, links and pictures are not touched."""
    head, foot, ver = shell()
    body = report_menu(report_tables(body))
    # the times sign of the wide face reads as four dots, and the numerals have none: the text face draws it
    body = re.sub(r'(<(?:div|span) class="v"[^>]*>)(.*?)(?=</(?:div|span)>)', lambda m: m.group(1) + re.sub(r"&times;|×", r'<span class="sign">\g<0></span>', m.group(2)), body, flags=re.S)
    # a bare picture gets a box to slide in on a phone
    body = re.sub(r'(?<!<div class="fig-wrap">)(?<!<div class="fig-wrap tall">)<img class="fig"(?![^>]*>\s*</picture>)[^>]*>', lambda m: f'<div class="fig-wrap">{m.group(0)}</div>', body)
    ink = "".join(f"--{k}: {v}; " for k, v in it["meta"].get("reportInk", {}).items()).strip()
    ink = f' style="{esc(ink)}"' if ink else ""
    js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound"]
    return (film_head(title, desc, url, image, f"{it['title']}: an EBK Deep Bag study", "article", draft, ver, "", (), ["report"])
            + '</head>\n<body class="home film rep">\n\n  <a class="skip" href="#story">Skip to the report</a>\n\n  ' + head
            + f"""

<main>
<p class="back">{'<b class="draft">Draft preview.</b> ' if draft else ''}<a href="{art_path}">Read the story</a><span>Technical report</span></p>
<div class="dbx-study" id="story"{ink}>
{body}
</div>
<section class="rest" aria-label="The story">
  <h2 class="more-h">The story</h2>
  <div class="throws">{thrown(it, fmt, "div")}</div>
  <p class="go"><a class="btn-main" href="/nba/player-grid" data-play-today>Play today&rsquo;s grid</a><a class="btn-second" href="/deep-bag">All studies</a></p>
</section>
</main>

  """ + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + f'  <script src="/js/film-room.js{FILM}"></script>\n  <script src="/js/report.js{FILM}"></script>\n</body>\n</html>\n')


# ------------------------------------------ posts written on /deep-bag/write --
def _shell_page(main, title, desc, cls, ver, head, foot, js, own, noindex, skip):
    """A page whose words come later (js/deep-bag-post.js, js/deep-bag-write.js). It may not claim an address or a
    picture it does not have yet, so those lines of the common head stay out."""
    h = film_head(title, desc, SITE + "/deep-bag", SITE + "/img/share/deep-bag.jpg", "", "article", noindex, ver, "", [p.format("near") for p in ROOM_PRE], ["deep-bag-post"])
    h = re.sub(r'  <(?:link rel="canonical"|meta property="og:(?:url|image:width|image:height|image:alt)"|meta name="twitter:(?:title|description|image|image:alt)")[^>]*>\n', "", h)
    for a, b in (("<title>", '<title id="doc-title">'), ('<meta property="og:title"', '<meta id="og-title" property="og:title"'),
                 ('<meta property="og:description"', '<meta id="og-desc" property="og:description"'), ('<meta property="og:image"', '<meta id="og-image" property="og:image"')):
        h = h.replace(a, b, 1)
    return (h + f'</head>\n<body class="home film {cls}">\n\n  {skip}\n\n  ' + head + "\n\n  " + main + "\n\n  " + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + "".join(f'  <script src="/js/{j}.js{FILM}"></script>\n' for j in ["film-room"] + own) + "</body>\n</html>\n")


def render_post(others, fmt):
    """The reader for posts (firebase.json sends every unknown /deep-bag/ address here). The room is dark until the
    post is there; an address with no post gets an empty, lit slide that says so."""
    head, foot, ver = shell()
    more = "".join(thrown(o, fmt) for o in others[:2])
    main = f"""<main>
    <div class="room near wait" id="room">
      {ROOM}
      <p id="loading" class="dark-t" role="status">Finding the post.</p>
      <div class="scr" id="slide" hidden>
        <h1 class="v2-title" id="p-title"></h1>
        <div class="slide"><img id="p-cover" hidden alt="" /></div>
        <p class="cap" id="p-meta"></p>
      </div>
      <div class="scr say" id="notfound" role="status" hidden>
        <h1 class="v2-title" id="nf-t">Couldn&rsquo;t find that post.</h1>
        <p id="nf-p">It may have been taken down, or the link has a typo in it.</p>
        <p class="say-go"><button type="button" class="btn-main" id="nf-again" hidden>Try again</button><a class="btn-second" href="/deep-bag">All studies</a></p>
      </div>
      <noscript><p class="dark-t">This page needs JavaScript to show the post.</p></noscript>
    </div>
    <article id="post" hidden>
      <nav class="topics" id="p-tags" aria-label="Topics" hidden></nav>
      <div class="v2-body post-b" id="p-body"></div>
    </article>
    <section class="rest after" aria-labelledby="more-h">
      <h2 class="more-h" id="more-h">More from the bag</h2>
      <ol class="throws">{more}</ol>
      <p class="go"><a class="btn-main" href="/nba/player-grid" data-play-today>Play today&rsquo;s grid</a><a class="btn-second" href="/deep-bag">All studies</a></p>
    </section>
  </main>"""
    return _shell_page(main, "Deep Bag | EBK", "A post from the EBK Deep Bag.", "post", ver, head, foot,
                       ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound", "ebk-firebase", "deep-bag-render"], ["deep-bag-post"], False, '<a class="skip" href="#post">Skip to the post</a>')


def render_write():
    """The writing desk: the sheet you type on, and beside it the wall, showing the post the way readers get it."""
    head, foot, ver = shell()
    main = f"""<main>
    <div class="room near wait" id="room">
      {ROOM}
      <p id="loading" class="dark-t" role="status">Checking who is here.</p>
      <div class="scr say" id="denied" hidden>
        <h1 class="v2-title">Authors only.</h1>
        <p id="denied-p">Sign in with an author account to write here. Reading is open to everybody.</p>
        <p class="say-go"><button type="button" class="btn-main" id="denied-again" hidden>Try again</button><button type="button" class="btn-main" id="denied-in" onclick="window.EBKopenAuth&amp;&amp;EBKopenAuth()">Sign in</button><a class="btn-second" href="/deep-bag">All studies</a></p>
      </div>
    </div>

    <div id="editor" hidden>
      <div class="desk-h"><h1>Write a post</h1><p>Markdown, images and tables work. Save a draft, publish when it is ready.</p><button type="button" class="link-quiet" id="btn-new" hidden>New post</button></div>
      <div class="desk">
        <div class="page-s">
          <input type="hidden" id="f-slug-orig" />
          <div class="f f-t"><label for="f-title">Title</label><textarea id="f-title" maxlength="140" rows="1" placeholder="What did you find?"></textarea></div>
          <div class="f"><label for="f-slug">Web address</label><span class="addr"><span>/deep-bag/</span><input id="f-slug" maxlength="140" placeholder="made-from-the-title" autocapitalize="none" spellcheck="false" /></span></div>
          <div class="f"><label for="f-excerpt">One or two sentences for the list (optional)</label><textarea id="f-excerpt" maxlength="300" rows="2"></textarea></div>
          <div class="f"><label for="f-tags">Topics, with commas between, up to 8</label><input id="f-tags" maxlength="200" placeholder="nfl, film-study, contracts" autocapitalize="none" /></div>
          <div class="f"><label for="f-cover">Cover picture (optional)</label><input id="f-cover" maxlength="500" type="url" placeholder="https://" autocapitalize="none" spellcheck="false" aria-describedby="cover-n" /><span class="note" id="cover-n">A link that starts with https://</span></div>
        </div>
        <div class="wall-s"><h2>On the list</h2>
          <div class="thr thr--wide lit"><div class="as-a">
            <span class="glow"><i class="halo"><i></i></i><span class="light"><span class="seams"></span><span class="slide" id="w-slide"></span></span></span>
            <span class="tx"><b class="ti" id="w-ti"></b><span class="dek" id="w-dek"></span></span>
          </div></div>
        </div>
        <div class="page-s page-b">
          <div class="f f-b"><label for="f-body">The post, in Markdown</label><textarea id="f-body" placeholder="## Heading&#10;&#10;Write your research here."></textarea></div>
        </div>
        <div class="wall-s wall-b"><h2 id="pv-h">How it reads</h2>
          <div class="v2-body post-b" id="f-preview" role="region" aria-labelledby="pv-h" tabindex="0"></div>
        </div>
        <div class="page-s acts">
          <button type="button" class="btn-main" id="btn-publish">Publish</button>
          <button type="button" class="btn-second" id="btn-draft">Save draft</button>
          <p id="save-msg" role="status"></p>
        </div>
      </div>
    </div>

    <section class="rest" id="my-posts" aria-labelledby="mine-h" hidden>
      <h2 id="mine-h">Your posts</h2>
      <ul id="my-posts-list"></ul>
    </section>
  </main>"""
    return _shell_page(main, "Write | EBK Deep Bag", "Write a post for the EBK Deep Bag.", "write", ver, head, foot,
                       ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound", "ebk-firebase", "deep-bag-render"], ["deep-bag-write"], True, "")
