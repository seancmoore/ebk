# EBK data notes (read before touching data)

Standing rules (owner): every sport runs through its latest COMPLETE season (check against today's date); only real sources; never invent player-seasons or position overrides. Pinning a figure to the official record is allowed only in an `OFFICIAL_FIXES` table (data/build_players.py, build_cfb.py, build_soccer.py) with the source URL beside it.

Sourced correction tables read by the builders (every row carries its source): `data/nfl_official_offense.json`, `data/nba_official_totals.json`, `data/cfb_official_totals.json` pin season totals to the official record; `data/nba_position_overrides.json` replaces ESPN's single NBA position label with the positions Basketball Reference lists. No row without a source; nothing guessed. The position table still needs the owner's OK against the rule above.

## Windows (first season in the data)
NFL 1999 (nflverse; nothing earlier is free), CFB 2014 (plus lazy pre-window and 2014-15 rows from ESPN), NBA 2002 (ESPN box scores; nothing earlier reachable), MLB 1990 (Lahman through 2021 + MLB Stats API), NHL 1979-80 (NHL stats API), Premier League 2016-17 (FPL; labelled "FPL Assists"). Veterans' pre-window seasons come from lazy side files (see Source quirks), so grid career categories read "(career)" for NFL, NBA, MLB and NHL; soccer keeps "(since 1992-93)" for goals and "(since 2016)" for FPL assists/points/clean sheets.

## Build order
1. `python data/build_<sport>.py` (NFL: build_players.py, which also applies `raw/espn_def_overlay.json` made by `python data/build_espn_overlay.py`; ESPN caches in raw/espn_def and raw/espn_off come from tools/espn_def_fetch.cjs and espn_off_fetch.cjs).
2. NHL/MLB: `python data/nhl_headshots.py` / `mlb_headshots.py` (photos for old players). EVERY sport: `python tools/slim_v4.py` (`players.slim.json`, the copy the site loads; players.json is for the tools).
3. `node tools/build_team_index.cjs` (team counts for the hubs, and one small file per team in `public/data/team/`, which the team pages read), `node tools/build_grid_roster.cjs`, `python tools/build_stat_lab.py`, `node tools/solvable.cjs` (must be 0 errors; run several --date values). Then `node tools/build_both.cjs` (the 496 two-teams NFL pages; also after header changes) and `node tools/build_leaders.cjs <sport>` (season leader pages, six sports) and `node tools/build_super_bowl.cjs` + `node tools/build_trivia.cjs` (trivia and /trivia, from data/trivia/); use tools/page_shell.cjs. $15 team: docs/data-notes.md. Then `python tools/gen_sitemap.py`.
4. Bump the data version: `EBKD.dataUrl` in public/js/ebk-loader.js, ROSTER_URL in grid-engine.js (and BOARDS_FROM beside it: a new roster changes past boards, so the answer pages may only go back to the day it went live), DATA_V in ebk-home-sections.js, the stat-lab address in home-run.js.
5. Tests: tools/smoke.cjs needs full playwright; on this PC run a copy with `require("playwright-core")` and `chromium.launch({channel:"msedge"})`; list a throwaway sport first. tools/deep-cut-smoke.cjs works as is.

## Source quirks
Moved to `docs/data-notes.md`: games and tackles sources, how the career files are built and in what order, known gaps, Higher/Lower floors, team code folding, Deep Cut patching. Grep it for the sport or file before you change data. Two that bite: rebuild the career files after any change to a main file's player ids; never fully rebuild `deep-cuts.json`, patch the days (a full rebuild reshuffles future days).

## Pages, scripts and styles (revamp v2)
- No build step for the site itself, but three things are generated: the Deep Bag pages (`python tools/build_deep_bag.py`), and the `?v=` tags. After ANY change in public/js or public/css (and after building the Deep Bag) run `python tools/stamp_assets.py` last; `--check` exits 1 on a stale tag. Browsers keep these files for an hour, so a stale tag mixes an old script with a new page.
- The header, menu and footer are copied into every page. Change them in public/index.html, then carry them over to the other pages and rebuild the Deep Bag.
- The daily grid's rules live once, in `public/js/grid-engine.js`: the game, the answer pages (`/<sport>/player-grid/answers`) and the node tools all run it. Past boards (`?day=`) save under `ebk_past_`, never `ebk_daily_`: they must not reach streak, best, leaderboard or rarity counts. The same goes for the endless boards (`/unlimited`, `ebk_free_`, made by `node tools/build_grid_unlimited.cjs`; docs/data-notes.md, last entry).
- Every solo game waits for `#start-btn`; nothing runs or counts before that press (tools that drive the pages must press it).
- Career Path and Stat Line deal through `EBKQuiz.climb` (known names first); their challenge links are `EBKG.runs`.
- `?look=a|b|c` switches the whole look, `?motion=on` shows motion on a PC with animations turned off.
- Titles, descriptions, share previews and structured data come from `python tools/page_meta.py` (never edit them in a page); the pictures in public/img/share/ from `node tools/share_cards.cjs`. `/remind/*.ics`: `python tools/build_remind.py`. `/rate/beat/<score>` are generated preview pages for the challenge link (`/rate?vs=code`, EBKQuiz.readChallenge).
