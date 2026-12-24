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
FILM = "?v=f1"          # film.css, deep-bag.js, film-room.js (and the chart scripts on a story)
SPORT = {"nfl": "NFL", "nba": "NBA", "mlb": "MLB", "nhl": "NHL", "cfb": "college football", "soccer": "soccer"}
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


def film_head(title, desc, url, image, alt, kind, robots, ver, extra="", pre=()):
    css = ["base", "home-floor", "looks", "foot", "signin"]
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
""" + "".join(f"  {p}\n" for p in pre) \
        + "".join(f'  <link rel="stylesheet" href="{ver("/css/" + c + ".css")}" />\n' for c in css) \
        + f'  <link rel="stylesheet" href="/css/film.css{FILM}" />\n' \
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


def when(it, fmt):
    return ", ".join(x for x in (fmt(it.get("date")), f'{it["readMins"]} min read') if x)


def thrown(it, fmt, tag="li"):
    fr, cap = slide(it)
    shape = (it["meta"].get("frame") or {}).get("shape", "wide")
    return f"""<{tag} class="thr thr--{shape}" data-slug="{esc(it["slug"])}" data-tags="{esc("|".join(it.get("tags") or []))}" data-date="{esc(it.get("date"))}">
        <a href="/deep-bag/{esc(it["slug"])}">
          <span class="glow"><i class="halo"><i></i></i><span class="light"><span class="seams"></span><span class="slide">{fr}<span class="cap">{esc(cap)}</span></span></span></span>
          <span class="tx"><b class="ti">{esc(it["title"])}</b><span class="dek">{esc(it["dek"])}</span><span class="when">{esc(when(it, fmt))}</span></span>
        </a>
      </{tag}>"""


def lead_data(it, fmt):
    f = it["meta"].get("frame") or {}
    return "".join(f' data-{k}="{esc(v)}"' for k, v in (("slug", it["slug"]), ("tags", "|".join(it.get("tags") or [])), ("date", it.get("date")),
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
    tags = sorted({t for it in items for t in it.get("tags") or []})
    lg = {s for it in items for s in it.get("sports") or []}
    n = len(items)
    main = f"""<main class="bag">
    <!-- the film room: the newest study is on the screen -->
    <section class="room roll" id="lead-sec" aria-label="The newest study">
      {ROOM}
      <div class="wall-t">
        <h1>Deep Bag</h1>
        <p class="intro">Sports myths, tested on every season we could find. Every study comes with its full report.</p>
        <p class="now"><span id="lead-note">{esc("Newest: " + when(lead, fmt) if lead else "")}</span></p>
        <a class="btn-main" id="lead-go" href="/deep-bag/{esc(lead["slug"]) if lead else ""}">Read the study</a>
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
        <div class="by"><h2 id="by-h">Find one by topic</h2>
          <nav class="topics" id="filters" aria-labelledby="by-h"><a href="/deep-bag" data-tag="">All</a>{"".join(f'<a href="/deep-bag?tag={quote(t)}" data-tag="{esc(t)}">{esc(t.replace("-", " "))}</a>' for t in tags)}</nav>
        </div>
        <div class="cut"><p class="ti">One question. Three guesses.</p><p>The Deep Cut is a new question every day.</p><a class="btn-second" href="/deep-cut">Play the Deep Cut</a></div>
        <p class="rss"><a class="link-quiet" href="/deep-bag/feed.xml">Deep Bag RSS</a><a class="link-quiet" id="write-link" href="/deep-bag/write" hidden>Write a post</a></p>
      </div>
    </section>
  </main>"""
    js = ["catalog", "ebk-ui", "ebk-daily", "home", "fx", "ebk-sound", "ebk-firebase"]
    return (film_head("Deep Bag | EBK", desc, SITE + "/deep-bag", SITE + "/img/og.png", "EBK, Elite Ball Knowledge. Prove it.", "website", False, ver, pre=[p.format("wide") for p in ROOM_PRE])
            + '</head>\n<body class="home film">\n\n  ' + head + "\n\n  " + main + "\n\n  " + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + f'  <script src="/js/film-room.js{FILM}"></script>\n  <script src="/js/deep-bag.js{FILM}"></script>\n</body>\n</html>\n')


# ------------------------------------------------------------------- story --
def _inner(body, cls, tag):
    m = re.search(rf'<{tag}[^>]*class="[^"]*\b{cls}\b[^"]*"[^>]*>(.*?)</{tag}>', body, re.S)
    return m.group(1).strip() if m else ""


def finding(body):
    """The study's first big number and the words in bold beside it."""
    m = re.search(r'<div class="v2-bignum">\s*<span[^>]*>(.*?)</span>\s*<p>\s*<b>(.*?)</b>', body, re.S)
    return (m.group(1), m.group(2)) if m else ("", "")


def render_story(it, body, study_css, others, fmt, draft, report_path, url, image, desc, ld):
    head, foot, ver = shell()
    title = it["title"]
    m = re.search(r'<header class="v2-hero.*?</header>', body, re.S)
    if not m:
        raise SystemExit(f'deep_bag_film: {it["slug"]} has no v2 hero to take the title from')
    h1, dek = _inner(m.group(0), "v2-title", "h1"), _inner(m.group(0), "v2-standfirst", "p")
    n, words = finding(body)
    fr, cap = slide(it, "open")
    rep = f'<a class="link-quiet" href="{report_path}">Read the technical report</a>' if report_path else ""
    opener = f"""<header class="v2-hero opener">
  <div class="room near roll">
    {ROOM}
    <div class="scr">
      <h1 class="v2-title">{h1}</h1>
      <div class="found">
        <p class="hit"><b>{n}</b> <span>{words}</span></p>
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
    return (film_head(f"{title} | EBK Deep Bag", desc, url, image, f"{title}: an EBK Deep Bag study", "article", draft, ver, extra, [p.format("near") for p in ROOM_PRE])
            + (f"  <style>\n{study_css}\n  </style>\n" if study_css.strip() else "")
            + '</head>\n<body class="home film story dbv2">\n\n  <div class="dbx-progress" aria-hidden="true"></div>\n  <a class="skip" href="#start">Skip to the story</a>\n\n  '
            + head + "\n\n" + f'<{tag} class="dbx-study" id="story">\n{body}\n</{tag}>\n\n  ' + end + "\n\n  " + foot + "\n\n"
            + "".join(f'  <script src="{ver("/js/" + j + ".js")}"></script>\n' for j in js)
            + f'  <script src="/js/film-room.js{FILM}"></script>\n  <script src="/js/deep-bag-article.js{FILM}"></script>\n  <script src="/js/deep-bag-v2.js{FILM}"></script>\n</body>\n</html>\n')
