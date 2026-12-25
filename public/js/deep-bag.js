/* EBK Deep Bag · the list. The page already carries every published study (tools/deep_bag_film.py bakes them in,
   newest on the screen). This file adds what only a visit can know:
   1. posts written at /deep-bag/write (Firestore), put in their place by date
   2. on localhost, draft studies from /deep-bag/.drafts/ (they never deploy)
   3. ?tag=<topic>: the newest match goes on the screen, the rest on the wall
   4. the Write link, for authors only. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[<>&"']/g, function (c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var tag = (new URLSearchParams(location.search).get("tag") || "").toLowerCase();
  var grid = $("#grid"), lead = $("#lead");
  var WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

  var LEAGUE = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", cfb: "College football", soccer: "Premier League" };
  function named(t) { return LEAGUE[t.toLowerCase()] || t.replace(/-/g, " "); }

  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
    return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }

  /* every study and post, newest first: { slug, title, dek, href, date, tags, when, slide (its picture, as html) } */
  var items = [].map.call(grid.querySelectorAll(".thr"), function (li) {
    var a = li.querySelector("a");
    return { slug: li.dataset.slug, date: li.dataset.date, tags: li.dataset.tags ? li.dataset.tags.split("|") : [], href: a.getAttribute("href"), shape: (li.className.match(/thr--(\w+)/) || [])[1],
      title: li.querySelector(".ti").textContent, dek: li.querySelector(".dek").textContent, when: li.querySelector(".when").textContent, slide: li.querySelector(".slide").innerHTML };
  });
  if (!lead.hidden) items.unshift({ slug: lead.dataset.slug, date: lead.dataset.date, tags: lead.dataset.tags ? lead.dataset.tags.split("|") : [], href: lead.getAttribute("href"), shape: lead.dataset.shape,
    title: lead.querySelector(".ti").textContent, dek: lead.dataset.dek, when: lead.dataset.when, slide: lead.querySelector(".slide").innerHTML });
  var baked = items.length, onScreen = items[0] && !lead.hidden ? items[0].slug : "";

  function word(t) { return '<b class="word" aria-hidden="true">' + esc(t) + "</b>"; } // no picture: its title is the slide

  function fromPost(p) {
    var iso = "";
    try { iso = p.publishedAt.toDate().toISOString(); } catch (e) {}
    var words = String(p.body || "").split(/\s+/).filter(Boolean).length;
    var img = /^https:\/\//.test(p.coverImage || "") ? p.coverImage : "";
    return { slug: p.slug, title: p.title, dek: p.excerpt || "", date: iso, tags: p.tags || [], shape: "wide", post: true,
      when: (iso ? fmtDate(iso) + ", " : "") + Math.max(1, Math.ceil(words / 230)) + " min read",
      slide: img ? '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async">' : word(p.title),
      // a plain local server has no rewrites, so locally use the query form
      href: LOCAL ? "/deep-bag/post/?s=" + encodeURIComponent(p.slug) : "/deep-bag/" + encodeURIComponent(p.slug) };
  }
  function fromDraft(a) {
    return { slug: a.slug, title: a.title, dek: a.dek, date: "", tags: a.tags || [], shape: "wide", draft: true, // last on the wall: the screen stays with what is published
       when: "Draft, only on this computer. " + a.readMins + " min read",
      slide: a.image ? '<img src="' + esc(a.image.replace(/^\/deep-bag\//, "/deep-bag/.drafts/")) + '" alt="" loading="lazy">' : word(a.title), href: "/deep-bag/.drafts/" + a.slug + "/" };
  }

  function thrown(it) {
    return '<li class="thr thr--' + it.shape + '" data-slug="' + esc(it.slug) + '" data-tags="' + esc(it.tags.join("|")) + '" data-date="' + esc(it.date) + '"><a href="' + esc(it.href) + '">' +
      '<span class="glow"><i class="halo"><i></i></i><span class="light"><span class="seams"></span><span class="slide">' + it.slide + "</span></span></span>" +
      '<span class="tx"><b class="ti">' + esc(it.title) + '</b><span class="dek">' + esc(it.dek) + '</span><span class="when">' + esc(it.when) + "</span></span></a></li>";
  }
  function screen(it) {
    lead.hidden = false;
    lead.href = it.href; $("#lead-go").href = it.href; $("#lead-go").hidden = false;
    lead.querySelector(".ti").textContent = it.title;
    var bare = /class="word"/.test(it.slide); // no picture: the title fills the screen, its first lines under it
    lead.classList.toggle("bare", bare);
    lead.querySelector(".slide").innerHTML = bare ? '<span class="cap">' + esc(it.dek) + "</span>" : it.slide;
    $("#lead-go").textContent = it.post ? "Read the post" : "Read the study";
    $("#lead-note").textContent = (tag || it.draft ? "" : "Newest: ") + it.when;
    var lg = it.tags.filter(function (t) { return LEAGUE[t.toLowerCase()]; })[0], go = $("#lead-go"); // the ball in the button is the story's own sport
    if (lg) go.dataset.ball = lg.toLowerCase(); else delete go.dataset.ball;
    if (window.EBKLooks && EBKLooks.ball) EBKLooks.ball();
    if (window.EBKFilm) EBKFilm.show();
  }
  function render() {
    items.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var shown = tag ? items.filter(function (it) { return it.tags.some(function (t) { return t.toLowerCase() === tag; }); }) : items;
    var first = shown[0];
    $("#empty").hidden = !!first;
    if (!first) {
      grid.innerHTML = "";
      if (tag) {
        $("#all-h").textContent = "Topic: " + named(tag);
        $("#empty-t").textContent = "Nothing on " + named(tag) + " yet.";
        $("#empty-p").textContent = "Try another topic, or see everything in the bag.";
        $("#empty-btn").textContent = "Show all studies"; $("#empty-btn").href = "/deep-bag";
        $(".count").hidden = true;
      } else { lead.hidden = true; $("#lead-go").hidden = true; }
      return;
    }
    if (first.slug !== onScreen) { screen(first); onScreen = first.slug; }
    var rest = shown.slice(1), have = {};
    [].forEach.call(grid.children, function (li) { have[li.dataset.slug] = li; });
    // what is already on the wall stays as it is; only what is new gets built
    grid.replaceChildren.apply(grid, rest.map(function (it) {
      if (have[it.slug]) return have[it.slug];
      var d = document.createElement("div"); d.innerHTML = thrown(it); return d.firstChild;
    }));
    $("#all-h").textContent = tag ? "Topic: " + named(tag) : "More from the bag";
    $(".count").hidden = !!tag && !rest.length ? true : false;
    if (tag) $(".count").textContent = shown.length === 1 ? "One story." : (WORDS[shown.length] || shown.length) + " stories, the newest is on the screen.";
    if (window.EBKFilm) EBKFilm.watch();
  }
  function topics() {
    var box = $("#filters"), seen = {};
    box.querySelectorAll("a").forEach(function (a) { seen[a.dataset.tag.toLowerCase()] = a; });
    items.forEach(function (it) {
      it.tags.forEach(function (t) {
        if (seen[t.toLowerCase()] || !LEAGUE[t.toLowerCase()]) return; // only leagues are topics here; ?tag= finds the others too
        var a = document.createElement("a"); a.href = "/deep-bag?tag=" + encodeURIComponent(t); a.dataset.tag = t.toLowerCase(); a.textContent = named(t); box.appendChild(a); seen[t.toLowerCase()] = a;
      });
    });
    box.querySelectorAll("a").forEach(function (a) { if (a.dataset.tag.toLowerCase() === tag) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  topics();
  if (tag) render();

  function add(list) {
    var taken = {};
    items.forEach(function (s) { taken[s.slug] = true; });
    // a baked study owns its address, so a post with the same one could never be reached
    list = list.filter(function (p) { return p && p.slug && !taken[p.slug]; });
    if (!list.length && baked) return;
    items = items.concat(list); topics(); render();
  }
  function posts() {
    var p = window.EBKF && EBKF.listPublishedPosts ? EBKF.listPublishedPosts() : Promise.resolve([]);
    p.then(function (r) { add((r || []).filter(function (x) { return x && x.slug; }).map(fromPost)); }, function () { if (!baked) render(); });
  }
  if (LOCAL) fetch("/deep-bag/.drafts/index.json").then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { if (j.articles && j.articles.length) add(j.articles.map(fromDraft)); }).catch(function () {});

  (function whenReady(n) {
    if (window.EBKF && EBKF.ready) EBKF.ready.then(posts, posts);
    else if (n > 80) posts();
    else setTimeout(whenReady, 60, n + 1);
  })(0);

  // "Write" only shows for authors, once we know who is signed in
  (function checkAuthor(n) {
    if (window.EBKF && EBKF.onChange) EBKF.onChange(function () { $("#write-link").hidden = !(EBKF.isAuthor && EBKF.isAuthor()); });
    else if (n < 150) setTimeout(checkAuthor, 60, n + 1);
  })(0);
})();
