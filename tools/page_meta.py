# Titles, descriptions, share previews and structured data for every page a visitor can land on,
# plus the small beat/<score> pages (rating, higher or lower, daily grid) that carry a friend's score into a chat preview.
#
#   python tools/page_meta.py           write the tags and the beat pages
#   python tools/page_meta.py --check   exit 1 if a page or a picture is out of date
#   python tools/page_meta.py --cards   print the list of pictures (tools/share_cards.cjs draws them)
#
# The words live here and nowhere else. Counts and years are read off each sport's hub page,
# which tools/build_team_index.cjs and the data builders keep right. Deep Bag pages have their own builder.
import html, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUB, SITE = ROOT / "public", "https://eliteballknowledge.web.app"
SPORTS = {"nfl": "NFL", "nba": "NBA", "mlb": "MLB", "nhl": "NHL", "cfb": "College Football", "soccer": "Premier League"}
NO_GRID = {"cfb"}


def card(sport, score, head, note, max=None, unit=None, kind="great"):
    return {"sport": sport, "score": score, "max": max, "unit": unit, "kind": kind, "head": head, "note": note}


def facts(k):
    s = (PUB / k / "index.html").read_text(encoding="utf-8")
    m = re.search(r"([\d,]+) player-seasons from ([\d-]+) to ([\d-]+), (\d+) (?:teams|clubs|schools)", s)
    if not m:
        sys.exit("no counts on public/%s/index.html" % k)
    return m.groups()


def pages():
    """route -> (title, description, picture name, picture, breadcrumb)"""
    P = {}
    six = "the NFL, NBA, MLB, NHL, college football and the Premier League"
    home = card("nba", 100, "How elite is your ball knowledge?", "Free daily sports trivia, built on real stats", max=100, kind="perfect")
    P[""] = ("Elite Ball Knowledge: Free Daily Sports Trivia Games", "Free sports trivia on real stats: a daily grid, Higher or Lower, Mystery Player and live head-to-head for " + six + ".", "home", home, "EBK")
    P["rate"] = ("Ball Knowledge Test: Ten Questions, One Rating | EBK", "Ten questions across " + six + ", from easy to nearly impossible. Get a rating out of 100, then send a friend the same ten.", "rate", card("nfl", 100, "How deep is your ball knowledge?", "Ten questions, six sports, one rating", max=100, kind="perfect"), "Rate My Ball Knowledge")
    P["slate"] = ("Daily Slate: One Sports Trivia Score a Day | EBK", "One card a day: five Higher or Lower calls, Deep Cut and the day’s Player Grid, added up to one score out of 100.", "slate", card("soccer", 100, "One card a day. One score.", "Daily Slate: five calls, a Deep Cut and a grid", max=100, kind="perfect"), "Daily Slate")
    P["group"] = ("Sports Trivia With Friends: One Group Table | EBK", "Start a table, send one link to the group chat, and everyone’s daily sports trivia score lands on it. Free, no account.", "group", card("soccer", 1, "One link. Your whole group.", "Everyone’s daily score on one table", unit="table"), "Group Table")
    P["mystery"] = ("Mystery Player: Guess the Athlete in Eight | EBK", "One hidden player a day and eight guesses. Every guess shows how close you are on team, position, age and more. Free, no account.", "mystery", card("mlb", 8, "Who is today’s mystery player?", "One hidden player a day. Every guess gets you closer", unit="guesses"), "Mystery Player")
    P["h2h"] = ("Sports Trivia Head-to-Head: Play a Friend Live | EBK", "Play a friend or a stranger live. Same questions, same clock, and the longer run wins. " + "Pick from " + six + ".", "h2h", card("nba", 1, "Play a friend, live.", "Same questions, same clock, longer run wins", unit="on 1"), "Head-to-Head")
    P["deep-cut"] = ("Deep Cut: One Hard Sports Question a Day | EBK", "One deep sports trivia question a day, from any sport. Three guesses, and a hint after each miss.", "deep-cut", card("nhl", 3, "One hard question a day.", "Deep Cut: any sport, any era", unit="guesses"), "Deep Cut")
    P["leaderboard"] = ("Sports Trivia Leaderboards | EBK", "The best runs on EBK, for every game and every sport.", "home", home, "Leaderboards")
    P["nfl/super-bowl-trivia"] = ("Super Bowl Trivia: 40 Questions and Answers | EBK", "Forty Super Bowl trivia questions with answers, easy to impossible. Play solo, put it on the TV for teams at the party, or print it. Free, no account.", "super-bowl-trivia", card("nfl", 40, "Know every Super Bowl?", "Forty questions, for you or the whole party", unit="questions"), "Super Bowl Trivia")
    P["nfl/trivia"] = ("NFL Trivia: 40 Questions and Answers | EBK", "Forty NFL trivia questions with answers, easy to impossible: records, drafts, playoffs, Hall of Famers. Play solo, host it on the TV, or print it. Free.", "nfl-trivia", card("nfl", 40, "How well do you know the NFL?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["nba/trivia"] = ("NBA Trivia: 40 Questions and Answers | EBK", "Forty NBA trivia questions with answers, easy to impossible: records, drafts, Finals, Hall of Famers. Play solo, host it on the TV, or print it. Free.", "nba-trivia", card("nba", 40, "How well do you know the NBA?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["nhl/trivia"] = ("NHL Trivia: 40 Hockey Questions and Answers | EBK", "Forty NHL trivia questions with answers, easy to impossible: the Stanley Cup, records, goalies, the Original Six. Play solo, host it on the TV, or print it. Free.", "nhl-trivia", card("nhl", 40, "How well do you know the NHL?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["cfb/trivia"] = ("College Football Trivia: 40 Questions and Answers | EBK", "Forty college football trivia questions with answers, easy to impossible: Heismans, rivalries, bowls, mascots. Play solo, host it on the TV, or print it.", "cfb-trivia", card("cfb", 40, "How well do you know college football?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["mlb/trivia"] = ("MLB Trivia: 40 Baseball Questions and Answers | EBK", "Forty baseball trivia questions with answers, easy to impossible: the World Series, records, ballparks, Hall of Famers. Play solo, host it on the TV, or print it.", "mlb-trivia", card("mlb", 40, "How well do you know baseball?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["soccer/trivia"] = ("Premier League Trivia: 40 Questions and Answers | EBK", "Forty Premier League trivia questions with answers, easy to impossible: titles, golden boots, derbies, transfers. Play solo, host it on the TV, or print it.", "soccer-trivia", card("soccer", 40, "Know the Premier League?", "Forty questions, for you or the whole room", unit="questions"), "Trivia")
    P["nba/15-dollar-team"] = ("$15 NBA Team: Daily Team Builder Game | EBK", "Build an NBA starting five with 15 dollars. A new board of 25 real player seasons every day, then your five play 82 games. Free, no account.", "nba-15-dollar-team", card("nba", 15, "Five spots. Fifteen dollars.", "Build an NBA team, then play the season", unit="dollars"), "$15 NBA Team")
    P["nfl/15-dollar-team"] = ("$15 NFL Team: Daily Team Builder Game | EBK", "Build an NFL offense with 15 dollars: a quarterback, a back, two receivers, a tight end. A new board of real seasons every day, then a 17-game season. Free.", "nfl-15-dollar-team", card("nfl", 15, "Five spots. Fifteen dollars.", "Build an NFL team, then play the season", unit="dollars"), "$15 NFL Team")
    P["mlb/15-dollar-team"] = ("$15 MLB Team: Daily Team Builder Game | EBK", "Build a baseball team with 15 dollars: a pitcher, a catcher and three bats. A new board of real MLB seasons every day, then a 162-game season. Free.", "mlb-15-dollar-team", card("mlb", 15, "Five spots. Fifteen dollars.", "Build an MLB team, then play the season", unit="dollars"), "$15 MLB Team")
    P["nhl/15-dollar-team"] = ("$15 NHL Team: Daily Team Builder Game | EBK", "Build a hockey team with 15 dollars: a center, two wingers, a defenseman, a goalie. A new board of real NHL seasons every day, then 82 games. Free.", "nhl-15-dollar-team", card("nhl", 15, "Five spots. Fifteen dollars.", "Build an NHL team, then play the season", unit="dollars"), "$15 NHL Team")
    P["nfl/career-curve"] = ("NFL Career Curve: Guess the Player Daily | EBK", "Guess the NFL player from one line: yards or sacks, season by season. Six guesses, a clue after each miss, a new career every day. Free, no account.", "nfl-career-curve", card("nfl", 6, "Whose career is this?", "One line, six guesses: the daily NFL Career Curve", unit="guesses"), "Career Curve")
    P["nba/career-curve"] = ("NBA Career Curve: Guess the Player Daily | EBK", "Guess the NBA player from one line: points a game, season by season. Six guesses, a clue after each miss, a new career every day. Free, no account.", "nba-career-curve", card("nba", 6, "Whose career is this?", "One line, six guesses: the daily NBA Career Curve", unit="guesses"), "Career Curve")
    P["mlb/career-curve"] = ("MLB Career Curve: Guess the Player Daily | EBK", "Guess the MLB player from one line: hits, homers, Ks or saves, season by season. Six guesses, a clue after each miss, a new career every day. Free, no account.", "mlb-career-curve", card("mlb", 6, "Whose career is this?", "One line, six guesses: the daily MLB Career Curve", unit="guesses"), "Career Curve")
    P["nhl/career-curve"] = ("NHL Career Curve: Guess the Player Daily | EBK", "Guess the NHL player from one line: points or goalie wins, season by season. Six guesses, a clue after each miss, a new career every day. Free, no account.", "nhl-career-curve", card("nhl", 6, "Whose career is this?", "One line, six guesses: the daily NHL Career Curve", unit="guesses"), "Career Curve")
    P["soccer/career-curve"] = ("Premier League Career Curve: Guess the Player Daily | EBK", "Guess the Premier League player from one line: league goals, season by season. Six guesses, a clue after each miss, a new career every day. Free, no account.", "soccer-career-curve", card("soccer", 6, "Whose career is this?", "One line, six guesses: the daily Premier League Career Curve", unit="guesses"), "Career Curve")
    P["nfl/guess-the-college"] = ("Guess the College: NFL Players Quiz | EBK", "Where did he play college ball? One NFL player, four college pennants, three misses. Starts with the stars, then gets hard. Challenge a friend. Free.", "nfl-guess-the-college", card("nfl", 4, "Where did he play college ball?", "Guess the College: one player, four pennants", unit="pennants"), "Guess the College")
    P["nfl/longer-wait"] = ("The Longer Wait: NFL Playoff Drought Quiz | EBK", "Two NFL teams: who has gone longer without a playoff win, a playoff game or a Super Bowl? Three misses and you are out. Send a friend the same pairs. Free.", "nfl-longer-wait", card("nfl", 25, "Who has waited longer?", "The Longer Wait: two teams, one playoff drought", unit="seasons"), "The Longer Wait")
    P["mlb/longer-wait"] = ("The Longer Wait: World Series Drought Quiz | EBK", "Two MLB teams: who has gone longer without a World Series, a playoff series win or the playoffs? Three misses and you are out. Send a friend the same pairs.", "mlb-longer-wait", card("mlb", 78, "Who has waited longer?", "The Longer Wait: two teams, one title drought", unit="years"), "The Longer Wait")
    P["nhl/longer-wait"] = ("The Longer Wait: Stanley Cup Drought Quiz | EBK", "Two NHL teams: who has gone longer without a Stanley Cup, a playoff series win or the playoffs? Three misses and you are out. Send a friend the same pairs.", "nhl-longer-wait", card("nhl", 59, "Who has waited longer?", "The Longer Wait: two teams, one Cup drought", unit="years"), "The Longer Wait")
    P["nba/longer-wait"] = ("The Longer Wait: NBA Title Drought Quiz | EBK", "Two NBA teams: who has gone longer without an NBA title, a playoff series win or the playoffs? Three misses and you are out. Send a friend the same pairs.", "nba-longer-wait", card("nba", 75, "Who has waited longer?", "The Longer Wait: two teams, one title drought", unit="years"), "The Longer Wait")
    P["jersey-number"] = ("Who Wore Your Number Best? NFL, NBA, MLB, NHL Jerseys | EBK", "Pick a jersey number, 0 to 99, and see the best known NFL, NBA, MLB and NHL players who wore it. Say who wore it best and send it to a friend. Free.", "jersey-number", card("nba", 23, "Who wore your number best?", "The NFL, the NBA, MLB and the NHL, every number from 0 to 99", unit="on the back"), "Jersey numbers")
    P["blind-resume"] = ("Blind Resume Quiz: Two Seasons, No Names, Pick One | EBK", "Two real seasons side by side, no names. Pick the one you would take, then see whose it was. Five pairs a day from the NFL, NBA, MLB and NHL. Free, no account.", "blind-resume", card("nfl", 2, "Which one would you take?", "Blind resume: two real seasons, no names", unit="seasons"), "Blind resume")
    for k, n, who in (("nfl", "NFL", "quarterbacks, running backs and receivers"), ("nba", "NBA", "20-point scorers"), ("mlb", "MLB", "hitters and pitchers"), ("nhl", "NHL", "forwards and goalies")):
        P[k + "/blind-resume"] = (n + " Blind Resume Quiz: Pick the Player by Stats | EBK", "Two real " + n + " seasons, no names, only the numbers: " + who + ". Pick one, then see whose it was. As many as you like, free.", "blind-resume", P["blind-resume"][3], "Blind resume")
    for k, n, who in (("nfl", "NFL", "Tom Brady vs Peyton Manning"), ("nba", "NBA", "Michael Jordan vs LeBron James"), ("mlb", "MLB", "Mike Trout vs Bryce Harper"), ("nhl", "NHL", "Sidney Crosby vs Alex Ovechkin")):
        P[k + "/compare"] = ("Compare " + n + " Players: Any Two, Side by Side | EBK", "Put any two " + n + " greats side by side: career stats, titles, best seasons and every year. " + who + " and more. Pick one, then ask a friend. Free.", "versus", card("nba", 2, "Who would you take?", "Two players side by side, every season", unit="players"), "Compare players")
    P["teammate-chain"] = ("Teammate Chain: Link Two Players Through Teammates | EBK", "Two players from different years. Link them through men who shared a club and a season, in as few links as you can. A new pair every day. Free, no account.", "teammate-chain", card("nba", 3, "Can you link them?", "Teammate chain: two players, as few links as you can", unit="links"), "Teammate chain")
    for k, n, who in (("nfl", "NFL", "Emmitt Smith to Patrick Mahomes"), ("nba", "NBA", "Karl Malone to Giannis Antetokounmpo"), ("mlb", "MLB", "Nolan Ryan to Max Scherzer"), ("nhl", "NHL", "Wayne Gretzky to Nathan MacKinnon")):
        P[k + "/teammate-chain"] = (n + " Teammate Chain: Connect Two Players by Teammates | EBK", "Connect two " + n + " players from different years through teammates, " + who + " style. Fewest links wins. Free, no account, no limit.", "teammate-chain", P["teammate-chain"][3], "Teammate chain")
    P["name-the-year"] = ("Name the Year: Guess the Season From Its Leaders | EBK", "One hidden season in the NFL, NBA, MLB and NHL every day. Its leaders come out one at a time. Name the year in as few clues as you can. Free, no account.", "name-the-year", card("mlb", 2, "Which year was it?", "Name the year: its leaders, one at a time", unit="clues"), "Name the year")
    for k, n, who in (("nfl", "NFL", "passing, rushing and sack leaders"), ("nba", "NBA", "scoring, rebound and assist leaders"), ("mlb", "MLB", "home run, RBI and strikeout leaders"), ("nhl", "NHL", "goal, point and shutout leaders"), ("cfb", "College Football", "leaders and Heisman winner"), ("soccer", "Premier League", "top scorer and final table")):
        P[k + "/name-the-year"] = ("Name the " + n + " Year: Season Leaders Quiz | EBK", "Guess the " + n + " season from its " + who + ", one clue at a time, champion last. Then see " + n + " leaders by year on one page. Free, no limit.", "name-the-year", P["name-the-year"][3], "Name the year")
    P["name-them-all"] = ("Name Them All: Every 1,000-Yard Rusher, a Quiz | EBK", "Name every 1,000-yard rusher, 10-sack player, 40-homer hitter or 50-goal scorer your team has had, against the clock. A new list every day. Free, no account.", "name-them-all", card("nfl", 8, "Can you name them all?", "Every 1,000-yard rusher your team has had since 1999", max=8, kind="perfect"), "Name them all")
    P["last-time"] = ("When Did Your Team Last Have a 1,000-Yard Rusher? | EBK", "Pick your NFL, NBA, MLB or NHL team and see who was its last 1,000-yard rusher, 25-point scorer, 40-homer hitter or 50-goal scorer. Say the name first.", "last-time", card("nfl", 58, "When did your team last have one?", "The Jets and a 4,000-yard passer: 58 years and counting", unit="years"), "Last time")
    P["birthday"] = ("Which Athletes Share Your Birthday? NFL, NBA, MLB, NHL | EBK", "Pick your birthday and see the NFL, NBA, MLB and NHL players born on it, from 24,639 players with a date checked on two sources. Send it to a friend. Free.", "birthday", card("nba", 366, "Which athletes share your birthday?", "The NFL, the NBA, MLB and the NHL, every day of the year", unit="birthdays"), "Birthdays")
    P["cfb/longer-wait"] = ("The Longer Wait: College Football Title Quiz | EBK", "Two schools: who has gone longer without a national title, a top ten finish or a ranked season? Three misses and you are out. Send a friend the same pairs.", "cfb-longer-wait", card("cfb", 87, "Who has waited longer?", "The Longer Wait: two schools, one title drought", unit="seasons"), "The Longer Wait")
    P["birth-year"] = ("Who Won the Year You Were Born? Champions by Year | EBK", "Put in your birth year and see who won the Super Bowl, the NBA title, the World Series and the Stanley Cup that year, and how many each has won since. Free.", "birth-year", card("nfl", 4, "Who won the year you were born?", "The Super Bowl, the NBA, the World Series, the Stanley Cup", unit="champions"), "Birth year")
    P["nba/guess-the-college"] = ("Guess the College: NBA Players Quiz | EBK", "Where did he play college ball? One NBA player, four college pennants, three misses. Starts with the stars, then gets hard. Challenge a friend. Free.", "nba-guess-the-college", card("nba", 4, "Where did he play college ball?", "Guess the College: one player, four pennants", unit="pennants"), "Guess the College")
    P["top-ten"] = ("Top Ten: Name the Top 10, a Daily Sports Quiz | EBK", "Name the top 10 on a real NFL, NBA, MLB or NHL stat list before your third miss. A new list every day, 200 more to play, and a link to challenge a friend. Free.", "top-ten", card("nfl", 10, "Can you name all ten?", "Top Ten: one real stat list a day, three misses", max=10, kind="perfect"), "Top Ten")
    P["four-in-common"] = ("Four in Common: a Daily Sports Grouping Puzzle | EBK", "Sixteen NFL, NBA, MLB or NHL players hide four groups of four. Find the connection in each before your fourth miss. A new board every day, 160 more. Free.", "four-in-common", card("nba", 4, "What do these four share?", "Four in Common: sixteen players, four groups", max=4, kind="perfect"), "Four in Common")
    P["trivia"] = ("Sports Trivia: Questions and Answers, Easy to Hard | EBK", "Free sports trivia questions with answers: forty mixed ones to play solo, host on the TV or print, and forty more for each league. No account.", "trivia", card("nba", 40, "Six leagues, one game.", "Forty of them, for you or the whole room", unit="questions"), "Sports Trivia")
    P["trivia/2026"] = ("2026 Sports Trivia: 40 Questions and Answers | EBK", "The 2026 sports year in forty trivia questions with answers: the Super Bowl, the World Cup, the Olympics and more. Play solo, host it on the TV or print it.", "trivia-2026", card("nfl", 40, "What do you remember of 2026?", "The sports year in forty questions", unit="questions"), "2026 Sports Trivia")
    for r, t, d in (("dashboard", "Your Locker | EBK", "Your EBK locker: games played, streaks, best scores and top sport."), ("privacy", "Privacy Policy | EBK", "What EBK collects, how it is used, your rights and your choices."), ("terms", "Terms of Service | EBK", "EBK terms: accounts, acceptable use, IP, liability, disputes and governing law.")):
        P[r] = (t, d, "home", home, t.split(" |")[0])
    for k, n in SPORTS.items():
        rows, a, b, teams = facts(k)
        clubs = {"soccer": "clubs", "cfb": "schools"}.get(k, "teams")
        grid = k not in NO_GRID
        hub = card(k, 5 if grid else 4, n + " trivia, five ways to play." if grid else n + " trivia, four ways.", "Real stats, free, no account", unit="games")
        P[k] = ("%s Trivia Games: %s | EBK" % (n, "Daily Grid, Higher or Lower" if grid else "Higher or Lower, Career Path"), "Free %s trivia from real stats, %s to %s: Higher or Lower, Guess the Stat Line, Career Path%s and every player-season for %s %s." % (n, a, b, ", a daily grid" if grid else "", teams, clubs), k, hub, n)
        if grid:
            P[k + "/player-grid"] = ("%s Grid: Free Daily Player Puzzle | EBK" % n, "A new %s grid every day. Name a player who fits both the row and the column in all nine squares. Free, no account." % n, k + "-grid", card(k, 9, "Today’s %s grid is open." % n, "Name a player for all nine squares", max=9, kind="perfect"), "Player Grid")
            P[k + "/player-grid/answers"] = ("%s Grid Answers: Every Right Name, Every Square | EBK" % n, "Yesterday’s %s grid with every right answer in all nine squares. Check whether your guy would have counted, then play today’s." % n, k + "-grid", card(k, 9, "Today’s %s grid is open." % n, "Name a player for all nine squares", max=9, kind="perfect"), "Grid answers")
            P[k + "/player-grid/unlimited"] = ("%s Grid Unlimited: Endless Boards, Past Grids | EBK" % n, "Play %s grids without end: pick a %s and a level, clock or no clock. Plus the past daily boards and their answers. Free, no account." % (n, {"clubs": "club"}.get(clubs, "team")), k + "-grid", card(k, 9, "%s grids without end." % n, "Pick a team, pick a level, fill nine squares", max=9, kind="perfect"), "Unlimited grid")
        P[k + "/higher-lower"] = ("%s Higher or Lower: Player Stats Game | EBK" % n, "Two real %s seasons, one stat. Call it higher or lower and keep the run alive. Free, no account." % n, k + "-higher-lower", card(k, 12, "Higher or lower?", "Two real %s seasons, one stat. How long can you last?" % n, unit="in a row"), "Higher or Lower")
        P[k + "/stat-line"] = ("Guess the %s Player From the Stat Line | EBK" % n, "Real numbers from a real %s season, and the name is covered. Name the player and keep your run going." % n, k + "-stat-line", card(k, 7, "Whose season is this?", "%s stat lines with the name covered" % n, unit="in a row"), "Guess the Stat Line")
        P[k + "/career-path"] = ("%s Career Path: Guess the Player by Teams | EBK" % n, "Every %s of one %s career, in order. Work out whose it is and keep your run going." % ({"clubs": "club", "schools": "stop", "teams": "team"}[clubs], n), k + "-career-path", card(k, 6, "Whose career is this?", "Guess the %s player from the teams" % n, unit="in a row"), "Career Path")
        d = "Every %s player-season from %s to %s, by %s: %s rows you can filter and sort." % (n, a, b, {"clubs": "club", "schools": "school", "teams": "team"}[clubs], rows)
        P[k + "/teams"] = ("%s Stats by %s, %s to %s | EBK" % (n, {"clubs": "Club", "schools": "School", "teams": "Team"}[clubs], a, b), d, k, hub, "Teams")
        P[k + "/team"] = ("%s Team Study: Every Player, Every Season | EBK" % n, d, k, hub, "Team Study")
    P["embed"] = ("Free Sports Trivia Widget: A Daily Grid for Your Site | EBK", "Put a daily player grid on your blog or fan site: NFL, NBA, MLB, NHL or Premier League, any team on the board. Paste one snippet. Free, no account.", "nfl-grid", P["nfl/player-grid"][3], "Grid for Your Site")
    return P


GONE = re.compile(r'[ \t]*<(?:title>[^<]*</title>|meta (?:name="description"|property="og:[^"]*"|name="twitter:[^"]*")[^>]*>|link rel="canonical"[^>]*>|script type="application/ld\+json" data-meta>.*?</script>)[ \t]*\r?\n', re.S)


def esc(s):
    return html.escape(s, quote=True).replace("&#x27;", "'")


def alt(c):
    return "%s%s painted on the floor. %s" % (c["score"], " of %s" % c["max"] if c["max"] else " " + c["unit"] if c["unit"] else "", c["head"])


def tags(url, title, desc, img, c):
    return ["<title>%s</title>" % esc(title), '<meta name="description" content="%s" />' % esc(desc), '<link rel="canonical" href="%s" />' % url,
            '<meta property="og:type" content="website" />', '<meta property="og:site_name" content="Elite Ball Knowledge" />', '<meta property="og:title" content="%s" />' % esc(title.replace(" | EBK", "")),
            '<meta property="og:description" content="%s" />' % esc(desc), '<meta property="og:url" content="%s" />' % url, '<meta property="og:image" content="%s/img/share/%s.jpg" />' % (SITE, img),
            '<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />', '<meta property="og:image:alt" content="%s" />' % esc(alt(c)), '<meta name="twitter:card" content="summary_large_image" />']


def data(route, url, desc, name, P):
    if not route:
        return [{"@context": "https://schema.org", "@type": "WebSite", "name": "Elite Ball Knowledge", "alternateName": "EBK", "url": SITE + "/", "description": desc, "publisher": {"@type": "Organization", "name": "Elite Ball Knowledge", "url": SITE + "/", "logo": SITE + "/img/apple-touch-icon.png"}}]
    steps, parts = [("Elite Ball Knowledge", SITE + "/")], route.split("/")
    if len(parts) > 1:
        steps.append((P[parts[0]][4], SITE + "/" + parts[0]))
    if len(parts) > 2:
        steps.append((P["/".join(parts[:2])][4], SITE + "/" + "/".join(parts[:2])))
    steps.append((name, url))
    out = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(steps)]}]
    if parts[-1] in ("player-grid", "higher-lower", "stat-line", "career-path", "rate", "slate", "mystery", "h2h", "deep-cut", "super-bowl-trivia", "trivia", "2026", "15-dollar-team", "career-curve", "unlimited", "top-ten", "four-in-common", "guess-the-college", "longer-wait"):
        full = (P[parts[0]][4] + " " if len(parts) > 1 and parts[0] != "trivia" and "$" not in name else "") + name
        out.append({"@context": "https://schema.org", "@type": ["VideoGame", "WebApplication"], "name": full, "url": url, "description": desc, "applicationCategory": "GameApplication", "genre": "Sports trivia", "operatingSystem": "Any", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}})
    return out


def page(route, P):
    f = PUB / route / "index.html" if route else PUB / "index.html"
    s = f.read_bytes().decode("utf-8")
    title, desc, img, c, name = P[route]
    url = SITE + "/" + route
    nl = "\r\n" if "\r\n" in s else "\n"
    lines = tags(url, title, desc, img, c)
    if route not in ("dashboard", "privacy", "terms"):
        lines += ['<script type="application/ld+json" data-meta>%s</script>' % json.dumps(d, ensure_ascii=False).replace("</", "<\\/") for d in data(route, url, desc, name, P)]
    at = GONE.search(s)
    if not at:
        sys.exit("no title in %s" % f)
    block = "".join("  " + x + nl for x in lines)
    return f, s, s[:at.start()] + block + GONE.sub("", s[at.start():])


# A friend's finished rating, one page per score: chat apps read the picture and the words, people are sent on to the game.
def beat(n):
    order = ["nba", "nhl", "mlb", "nfl", "soccer", "cfb"]
    return card(order[n % 6], n, "Think you can beat it?", "The same ten questions, no account needed", max=100, kind="zero" if n == 0 else "miss" if n < 40 else "fair" if n < 80 else "perfect" if n == 100 else "great")


TOP = 15          # runs: longer ones share the page "more" (top in game.js and games-v2.js)
HL_TITLE = {"nfl": "NFL", "cfb": "college football", "nba": "NBA", "mlb": "MLB", "nhl": "NHL", "soccer": "Premier League"}
GRID_SPORTS = ("nfl", "nba", "mlb", "nhl", "soccer")


# every beat page: route, title, description, picture, its card (None = the picture belongs to another page), the game, the words of the plain link
def beats(P):
    out = [("rate/beat/%d" % n, "%d of 100 on ball knowledge. Beat it." % n, "The same ten questions, across six sports. No account needed.", "rate-%d" % n, beat(n), "rate", "Take the ball knowledge test") for n in range(101)]
    for sp, name in HL_TITLE.items():
        game, desc = sp + "/higher-lower", "%s higher or lower: the same players in the same order. No account needed." % (name[0].upper() + name[1:])
        for n in range(1, TOP + 1):
            c = card(sp, n, "Think you can beat it?", "The same players in the same order, no account needed", unit="in a row", kind="miss" if n < 4 else "fair" if n < 8 else "great")
            out.append(("%s/beat/%d" % (game, n), "%d in a row on %s higher or lower. Beat it." % (n, name), desc, "%s-hl-%d" % (sp, n), c, game, "Play higher or lower"))
        out.append((game + "/beat/more", "More than %d in a row on %s higher or lower. Beat it." % (TOP, name), desc, P[game][2], None, game, "Play higher or lower"))
        # the two name-the-player games use the same pictures: "5 in a row", the same players in the same order
        for g, words, ask, plain in (("career-path", "Career Path", "Whose career is this? The same players in the same order. No account needed.", "Play Career Path"), ("stat-line", "stat lines", "Whose season is this? The same seasons in the same order. No account needed.", "Play Guess the Stat Line")):
            game, title, desc = sp + "/" + g, name + " " + words, ask
            for n in range(1, TOP + 1):
                c = card(sp, n, "Think you can beat it?", "The same players in the same order, no account needed", unit="in a row", kind="miss" if n < 4 else "fair" if n < 8 else "great")
                out.append(("%s/beat/%d" % (game, n), "%d in a row on %s. Beat it." % (n, title), desc, "%s-hl-%d" % (sp, n), c, game, plain))
            out.append((game + "/beat/more", "More than %d in a row on %s. Beat it." % (TOP, title), desc, P[game][2], None, game, plain))
    for sp in GRID_SPORTS:
        game = sp + "/player-grid"
        for n in range(10):
            c = card(sp, n, "Think you can match it?" if n == 9 else "Think you can beat it?", "Everybody gets the same board today, no account needed", max=9, kind="zero" if n == 0 else "miss" if n < 4 else "fair" if n < 7 else "perfect" if n == 9 else "great")
            out.append(("%s/beat/%d" % (game, n), "%d of 9 on today’s %s grid. %s it." % (n, HL_TITLE[sp], "Match" if n == 9 else "Beat"), "The same nine squares for everybody, one try a day. No account needed.", "%s-grid-%d" % (sp, n), c, game, "Play today’s grid"))
    return out


def beat_page(b, P):
    route, title, desc, img, c, game, plain = b
    t = tags(SITE + "/" + route, title, desc, img, c or P[game][3])
    t[2] = '<link rel="canonical" href="%s/%s" />' % (SITE, game)
    return ('<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <meta name="theme-color" content="#0c0a08" />\n  <meta name="robots" content="noindex" />\n'
            + "".join("  " + x + "\n" for x in t)
            + '  <script>location.replace("/%s" + location.search);</script>\n  <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0a08;color:#f3ead6;font:600 20px/1.5 system-ui,sans-serif}a{color:inherit}</style>\n</head>\n<body>\n  <p><a href="/%s">%s</a></p>\n</body>\n</html>\n' % (game, game, plain))


def main():
    P = pages()
    cards = {v[2]: v[3] for v in P.values()}
    cards["deep-bag"] = card("cfb", 1, "Sports questions, settled with data.", "Deep Bag: studies you can check yourself", unit="question")
    B = beats(P)
    cards.update({b[3]: b[4] for b in B if b[4]})
    if "--cards" in sys.argv:
        sys.stdout.reconfigure(encoding="utf-8")
        return print(json.dumps(cards, ensure_ascii=False))
    todo = [page(r, P) for r in P]
    for b in B:
        f = PUB / b[0] / "index.html"
        todo.append((f, f.read_bytes().decode("utf-8").replace("\r\n", "\n") if f.exists() else None, beat_page(b, P)))
    stale = [t for t in todo if t[1] != t[2]]
    for v in P.values():
        if len(v[0]) > 65 or len(v[1]) > 175:
            print("long:", len(v[0]), len(v[1]), v[0])
    missing = [c for c in cards if not (PUB / "img" / "share" / (c + ".jpg")).exists()]
    if missing:
        print("%d pictures missing: node tools/share_cards.cjs" % len(missing))
    if "--check" in sys.argv:
        print("%d pages out of date" % len(stale))
        sys.exit(1 if stale or missing else 0)
    for f, _, new in stale:
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(new.encode("utf-8"))
    print("%d pages checked, %d written" % (len(todo), len(stale)))


main()
