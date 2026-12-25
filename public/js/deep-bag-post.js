/* EBK Deep Bag · single post reader for Firestore posts. Reached as
   /deep-bag/<slug> (firebase.json rewrites unknown /deep-bag/* paths here;
   static studies are real files and win) or /deep-bag/post/?s=<slug>.
   The film room is dark until the post is there: then the lamp comes on. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[<>&"']/g, function (c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(ts) {
    try { return ts.toDate().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); }
    catch (e) { return ""; }
  }

  var pathSlug = (location.pathname.match(/^\/deep-bag\/([a-z0-9-]+)\/?$/) || [])[1];
  var slug = new URLSearchParams(location.search).get("s") || (pathSlug !== "post" && pathSlug) || "";

  function light(el) { // the lamp catches on whichever slide is in
    $("#loading").hidden = true;
    $("#slide").hidden = el !== $("#slide"); $("#notfound").hidden = el !== $("#notfound");
    $("#room").classList.remove("wait");
    if (window.EBKFilm) EBKFilm.show();
  }
  function noindex() {
    if ($("meta[name=robots]")) return;
    var m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex";
    document.head.appendChild(m);
  }
  // The shell is indexable so real posts can be; a miss must not be.
  function notFound() { document.title = "Post not found | EBK Deep Bag"; light($("#notfound")); noindex(); }
  function broke() { // the post may well exist: the connection failed
    $("#nf-t").textContent = "The post didn\u2019t load.";
    $("#nf-p").textContent = "Check your connection and try again.";
    $("#nf-again").hidden = false;
    light($("#notfound")); noindex();
  }
  $("#nf-again").addEventListener("click", function () { location.reload(); });

  function setMeta(p) {
    var title = p.title + " | EBK Deep Bag";
    document.title = title;
    $("#doc-title").textContent = title;
    $("#og-title").setAttribute("content", title);
    if (p.excerpt) { $("#og-desc").setAttribute("content", p.excerpt); $("meta[name=description]").setAttribute("content", p.excerpt); }
    if (p.coverImage) $("#og-image").setAttribute("content", p.coverImage);
    var canon = document.createElement("link");
    canon.rel = "canonical";
    canon.href = "https://eliteballknowledge.web.app/deep-bag/" + encodeURIComponent(slug);
    document.head.appendChild(canon);
  }

  function cover(url) { // resolves true when the picture is there to be shown
    return new Promise(function (ok) {
      var img = $("#p-cover");
      if (!url) return ok(false);
      var late = setTimeout(ok, 4000, false);
      img.onload = function () { clearTimeout(late); ok(true); };
      img.onerror = function () { clearTimeout(late); ok(false); };
      img.src = url;
    });
  }

  function render(p) {
    setMeta(p);
    var title = String(p.title || ""), slide = $("#slide");
    $("#p-title").textContent = title;
    slide.classList.toggle("m", title.length > 38 && title.length <= 80);
    slide.classList.toggle("l", title.length > 80);
    var mins = Math.max(1, Math.ceil(String(p.body || "").split(/\s+/).filter(Boolean).length / 230));
    $("#p-meta").textContent = [p.authorName, fmtDate(p.publishedAt), mins + " min read"].filter(Boolean).join(", ");
    if (p.tags && p.tags.length) {
      $("#p-tags").innerHTML = p.tags.map(function (t) { return '<a href="/deep-bag?tag=' + encodeURIComponent(t) + '">' + esc(String(t).replace(/-/g, " ")) + "</a>"; }).join("");
      $("#p-tags").hidden = false;
    }
    EBKRender.toHtml(p.body).then(function (html) { $("#p-body").innerHTML = html; }, function () {
      // the Markdown reader did not load: the words are still here, so show them plain
      $("#p-body").innerHTML = String(p.body || "").split(/\n\s*\n/).map(function (x) { return "<p>" + esc(x).replace(/\n/g, "<br>") + "</p>"; }).join("");
    });
    cover(p.coverImage).then(function (has) {
      $("#p-cover").hidden = !has; slide.classList.toggle("no-pic", !has);
      light(slide); $("#post").hidden = false;
    });
  }

  function load() {
    if (!slug) return notFound();
    EBKF.getPost(slug).then(function (p) {
      if (!p) return notFound();
      if (p.status !== "published" && !(EBKF.isAuthor && EBKF.isAuthor())) return notFound();
      render(p);
    }).catch(function (e) { (e && e.code === "permission-denied" ? notFound : broke)(); }); // a draft is not yours to read: same answer as no post
  }

  var loaded = false, t0 = Date.now();
  function whenReady(cb) {
    if (window.EBKF && EBKF.ready) EBKF.ready.then(function () { EBKF.onChange(function () { cb(); }); }, broke);
    else if (Date.now() - t0 > 15000) broke();
    else setTimeout(function () { whenReady(cb); }, 60);
  }
  whenReady(function () { if (!loaded) { loaded = true; load(); } });
})();
