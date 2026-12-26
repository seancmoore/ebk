"""The daily reminder as calendar files for iPhones (public/remind/daily-<hour>.ics); public/js/ebk-remind.js links them.

    python tools/build_remind.py              first day: tomorrow
    python tools/build_remind.py 2027-01-15   first day given

Run it on the day of a deploy, so the date iPhones show in the Add sheet is not months old. The words are in ebk-remind.js.
"""
import datetime, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"
js = (ROOT / "js/ebk-remind.js").read_text("utf8")
one = lambda rx: re.search(rx, js)[1]
title, url = one(r'TITLE = "([^"]+)"'), one(r'URL_ = "([^"]+)"')
note = one(r'NOTE = "([^"]+)" \+ URL_') + url + one(r'NOTE = "[^"]+" \+ URL_ \+ "([^"]+)"').replace("\\n", "\n")
hours = [int(h) for h in re.findall(r"\[(\d+), \"", one(r"HOURS = (\[.*?\]\])"))]
first = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today() + datetime.timedelta(1)
esc = lambda s: re.sub(r"([\\;,])", r"\\\1", s).replace("\n", "\\n")


def fold(line):                                  # a line may hold 75 bytes
    out, n = "", 0
    for c in line:
        w = len(c.encode("utf8"))
        if n + w > 73:
            out, n = out + "\r\n ", 1
        out, n = out + c, n + w
    return out


(ROOT / "remind").mkdir(exist_ok=True)
for h in hours:
    d = first.strftime("%Y%m%d")
    rows = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Elite Ball Knowledge//Daily reminder//EN", "BEGIN:VEVENT", "UID:daily@eliteballknowledge.web.app",
            f"DTSTAMP:{datetime.datetime.now(datetime.timezone.utc):%Y%m%dT%H%M%SZ}", f"DTSTART:{d}T{h:02}0000", f"DTEND:{d}T{h:02}1000", "RRULE:FREQ=DAILY",
            "SUMMARY:" + esc(title), "DESCRIPTION:" + esc(note), "URL:" + url, "TRANSP:TRANSPARENT",
            "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:" + esc(title), "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""]
    (ROOT / "remind" / f"daily-{h}.ics").write_bytes("\r\n".join(map(fold, rows)).encode("utf8"))
print(len(hours), "files, first day", first)
