/* EBK · a daily reminder without an account. ebk-ui.js loads this on the daily games only (the slate's three and the four
   of overtime). A finished day gets one quiet link on its end card, "Remind me tomorrow": pick an hour, and the player's own
   calendar does the rest. Nothing is sent to us; visits that come back this way carry utm_source=calendar.
   iPhones get the file from the site (public/remind/, tools/build_remind.py): Safari hands a file made in the page to
   Downloads, a real one to Calendar. On Android and PCs that can install the site, the home screen is offered too. */
(function () {
  "use strict";
  if (window.__ebkrm) return; window.__ebkrm = true;
  var HOURS = [[8, "8 AM"], [12, "Noon"], [17, "5 PM"], [21, "9 PM"]], KEY = "ebk_remind";
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var TITLE = "Today’s EBK games are up", URL_ = "https://eliteballknowledge.web.app/slate?utm_source=calendar";
  var NOTE = "The Daily Slate, today’s grid, Deep Cut and five overtime games. Play: " + URL_ + "\nHad enough? Delete this event and all that follow.";
  function get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function stamp(d) { return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "T" + two(d.getHours()) + two(d.getMinutes()) + "00"; }
  function times(h) { var a = new Date(); a.setDate(a.getDate() + 1); a.setHours(h, 0, 0, 0); var b = new Date(a); b.setMinutes(10); return [stamp(a), stamp(b)]; }

  function google(h) {
    var t = times(h), z = ""; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(TITLE) + "&dates=" + t.join("/") + "&recur=" + encodeURIComponent("RRULE:FREQ=DAILY") + "&details=" + encodeURIComponent(NOTE) + (z ? "&ctz=" + encodeURIComponent(z) : "");
  }
  function esc(s) { return s.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n"); }
  function fold(l) { var o = "", n = 0; Array.from(l).forEach(function (c) { var w = new Blob([c]).size; if (n + w > 73) { o += "\r\n "; n = 1; } o += c; n += w; }); return o; }   // a line may hold 75 bytes
  function file(h) {
    var t = times(h), now = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Elite Ball Knowledge//Daily reminder//EN", "BEGIN:VEVENT", "UID:daily@eliteballknowledge.web.app", "DTSTAMP:" + now, "DTSTART:" + t[0], "DTEND:" + t[1], "RRULE:FREQ=DAILY", "SUMMARY:" + esc(TITLE), "DESCRIPTION:" + esc(NOTE), "URL:" + URL_, "TRANSP:TRANSPARENT",
      "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:" + esc(TITLE), "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
  }

  /* an alarm clock: its hands go to the hour you pick, and it rings when the reminder is set */
  var CLOCK = '<svg class="rm-clock" viewBox="0 0 200 210" aria-hidden="true"><g class="rm-bells"><path d="M34 62a34 34 0 0 1 50-34z"/><path d="M166 62a34 34 0 0 0-50-34z"/><path class="rm-ham" d="M100 34V12M88 12h24"/></g><path class="rm-feet" d="M52 176l-14 22M148 176l14 22"/><circle class="rm-rim" cx="100" cy="112" r="80"/><circle class="rm-face" cx="100" cy="112" r="66"/>' +
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return '<path class="rm-tick" d="M100 ' + (i % 3 ? "54v5" : "52v10") + '" transform="rotate(' + i * 30 + ' 100 112)"/>'; }).join("") +
    '<path class="rm-hour" d="M100 118V80"/><path class="rm-min" d="M100 120V62"/><circle class="rm-pin" cx="100" cy="112" r="6"/></svg>';
  var box = null, from = null, css = null;
  function dress() { return css = css || new Promise(function (go) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/css/ebk-remind.css?v=77cf9a1f"; l.onload = go; l.onerror = go; document.head.appendChild(l); }); }   // never opened bare
  function build() {
    box = document.createElement("dialog"); box.className = "rm"; box.setAttribute("aria-labelledby", "rm-h");
    box.innerHTML = '<button type="button" class="rm-x" aria-label="Close">&times;</button>' + CLOCK + '<div class="rm-say"><h2 id="rm-h" tabindex="-1">Same time tomorrow?</h2><p>New games go up every night. Pick an hour and your own calendar tells you, no account and no email.</p>' +
      '<fieldset><legend>Remind me every day at</legend><div class="rm-hours">' + HOURS.map(function (h) { return '<label><input type="radio" name="rm-t" value="' + h[0] + '"><span>' + h[1] + "</span></label>"; }).join("") + "</div></fieldset>" +
      '<div class="rm-go"><a data-c="file">' + (IOS ? "Add to iPhone calendar" : "Apple or Outlook") + '</a><a data-c="google" target="_blank" rel="noopener">Google Calendar</a></div><p class="rm-said" role="status"></p>' +
      '<button type="button" class="rm-home" hidden>Or put EBK on your home screen</button></div>';
    document.body.appendChild(box);
    var said = box.querySelector(".rm-said"), f = box.querySelector("[data-c=file]"), g = box.querySelector("[data-c=google]"), home = box.querySelector(".rm-home");
    if (/iPad|Mac/.test(navigator.userAgent) && IOS && !/iPhone/.test(navigator.userAgent)) f.textContent = "Add to iPad calendar";
    if (/Android/.test(navigator.userAgent)) f.parentNode.insertBefore(g, f);          // the one most people there have comes first
    box.querySelector(".rm-x").onclick = function () { box.close(); };
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("close", function () { if (from && from.isConnected) from.focus({ preventScroll: true }); else { var h = document.querySelector(".rz h2, .cc-end h2, .ft-end h2"); if (h) h.focus({ preventScroll: true }); } });
    box.addEventListener("change", function (e) { if (e.target.name === "rm-t") aim(+e.target.value); });
    function aim(h) {
      box.style.setProperty("--h", h * 30 + "deg"); box.style.setProperty("--m", (HOURS.findIndex(function (x) { return x[0] === h; }) + 1) * 360 + "deg");
      g.href = google(h); f.href = IOS ? "/remind/daily-" + h + ".ics" : "#";
      f.dataset.h = h; said.textContent = "";
    }
    box.aim = aim;
    f.onclick = function (e) {
      if (!IOS) {
        e.preventDefault(); var u = URL.createObjectURL(new Blob([file(+f.dataset.h)], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
        a.href = u; a.download = "ebk-daily.ics"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000);
      }
      ring(+f.dataset.h, IOS ? "Tap Add in the sheet that opens." : "Downloaded. Open the file and your calendar takes it in.");
    };
    g.onclick = function () { ring(+f.dataset.h, "Press Save in the tab that opened."); };
    function ring(h, t) { set({ h: h, t: Date.now() }); said.textContent = t + " To stop it, delete the event."; box.classList.remove("is-ring"); void box.offsetWidth; box.classList.add("is-ring"); }
    home.onclick = function () {
      var p = window.EBKInstall; if (!p) return; window.EBKInstall = null; home.hidden = true; p.prompt();
      if (p.userChoice) p.userChoice.then(function (c) { if (c.outcome === "accepted") said.textContent = "Done. Look for EBK on your home screen."; });
    };
  }
  function open(e) { var b = e && e.currentTarget; dress().then(function () { show(b); }); }
  function show(b) {
    if (box && box.open) return; from = b; if (!box) build();
    var was = get(), h = was && was.h || 8; box.querySelector('input[value="' + h + '"]').checked = true;
    box.querySelector(".rm-home").hidden = !window.EBKInstall; box.classList.remove("is-ring");
    box.style.setProperty("--h", "0deg"); box.style.setProperty("--m", "0deg"); box.showModal(); box.querySelector("h2").focus({ preventScroll: true });
    void box.offsetWidth; box.aim(h);
  }

  /* the link on the end card: not on a past board, and not again once a reminder is set */
  function link() {
    if (get() || /[?&](day|vs)=/.test(location.search)) return;
    var more = document.querySelector(".rz .rz-more, .day7"); if (!more || more.querySelector(".rm-ask")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "link-quiet rm-ask"; b.textContent = "Remind me tomorrow"; b.onclick = open; more.appendChild(b); dress();
  }
  if (!window.HTMLDialogElement) return;
  var wait = 0; new MutationObserver(function () { if (!wait) wait = setTimeout(function () { wait = 0; link(); }, 200); }).observe(document.body, { childList: true, subtree: true }); link();
  window.EBKRemind = { open: open, file: file, google: google };
})();
