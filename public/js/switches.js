/* EBK · ads and the daily email. Both are OFF: ebk-ui.js only fetches this file when a switch there is on, or for a look
   at the places with ?switch=ads,email (grey boxes, nothing is loaded or sent).

   Where things stand: under the end card, once a run is over and gone again when the next one starts; on reading pages
   (season leaders, both teams, grid answers, trivia, Deep Bag) above the footer, and on long ones once between two sheets.
   Never on a cover, a board or a page someone is playing on. The room is kept free before the ad comes, so nothing jumps. On an end card the email is
   only offered to someone who came back: from the second day in a row on, with that number in the words.

   Before ads can be on: an own domain with ads.txt (web.app cannot have one), a new /privacy text, Google's consent
   message for Europe, googlesyndication in the CSP (firebase.json), then CLIENT and SLOTS here. Before the email can be on:
   a mail service, its address in MAIL and in the CSP's form-action, and a line in /privacy. */
(function () {
  "use strict";
  var ON = window.EBKSwitch; if (!ON || window.__ebksw) return; window.__ebksw = true;
  var CLIENT = "", SLOTS = { end: "", read: "", mid: "" }, MAIL = "";
  var ads = ON.ads && (ON.preview || !!CLIENT), mail = ON.email && (ON.preview || !!MAIL);
  if (!ads && !mail) return;
  var READ = /^\/(deep-bag\/[^/]+|[a-z]+\/(leaders|both)(\/.*)?|([a-z]+\/)?([a-z-]+-)?trivia|[a-z]+\/player-grid\/answers.*)\/?$/;
  var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/css/switches.css?v=b15aef4b"; document.head.appendChild(css);

  function ad(place) {
    var a = document.createElement("aside"); a.className = "sw-ad"; a.setAttribute("aria-label", "Advertisement");
    a.innerHTML = '<p>Advertisement</p><div class="sw-room"></div>';
    var room = a.lastChild;
    if (ON.preview) { room.textContent = "Ad: " + place; return a; }
    new IntersectionObserver(function (es, io) {
      if (!es.some(function (e) { return e.isIntersecting; })) return; io.disconnect();
      var q = window.adsbygoogle = window.adsbygoogle || [];
      if (!document.getElementById("sw-net")) {
        q.requestNonPersonalizedAds = 1;
        var s = document.createElement("script"); s.id = "sw-net"; s.async = true; s.crossOrigin = "anonymous";
        s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + CLIENT; document.head.appendChild(s);
      }
      room.innerHTML = '<ins class="adsbygoogle" style="display:block;width:100%;height:100%" data-ad-client="' + CLIENT + '" data-ad-slot="' + SLOTS[place] + '"></ins>';
      q.push({});
    }, { rootMargin: "300px" }).observe(a);
    return a;
  }

  function days() { try { return window.EBKDaily ? EBKDaily.streak().days : 0; } catch (e) { return 0; } }
  function letter(n) {
    var f = document.createElement("form"); f.className = "sw-mail"; f.method = "post"; f.target = "_blank"; if (MAIL) f.action = MAIL;
    f.innerHTML = '<h2>' + (n > 1 ? n + " days in a row. Get tomorrow’s question by email" : "A question a day, by email") + '</h2><p id="sw-why">One hard one every morning, with yesterday’s answer. Leave whenever you like. For ages 13 and up.</p>' +
      '<div><label for="sw-in">Your email</label><input id="sw-in" name="email" type="email" autocomplete="email" required aria-describedby="sw-why"><button type="submit">Sign me up</button></div><p class="sw-said" role="status"></p>';
    f.addEventListener("submit", function (e) { if (ON.preview) { e.preventDefault(); f.lastChild.textContent = "This is a preview. Nothing was sent."; } });
    return f;
  }

  function strip(place) {
    var d = document.createElement("div"); d.className = "sw-strip";
    var n = place === "end" ? days() : 0; if (mail && (place !== "end" || n > 1 || ON.preview)) d.appendChild(letter(n)); if (ads) d.appendChild(ad(place)); return d;
  }

  var main = document.querySelector("main"); if (!main) return;
  if (READ.test(location.pathname)) {
    main.insertAdjacentElement("afterend", strip("read"));
    var sheets = main.querySelectorAll(".ga-sheet"); if (ads && sheets.length > 4) sheets[3].insertAdjacentElement("beforebegin", ad("mid"));
    return;
  }
  var now = null;                                   // a game: only while its end card is on the screen
  setInterval(function () {
    var card = main.querySelector(".rz, .ft-end"), over = !!(card && card.offsetWidth);
    if (over && !now) main.insertAdjacentElement("afterend", now = strip("end"));      // empty when there is nothing to offer
    else if (!over && now) { now.remove(); now = null; }
  }, 400);
})();
