/* EBK Deep Bag · author editor — gated the same way public/js/admin.js gates
   on EBKF.isAdmin(): wait for auth state, show #denied or the editor.
   The sheet on the left is the form; the wall on the right shows the post the way
   readers get it: its throw on the list, and its text in the reading type. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[<>&"']/g, function (c) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function slugify(s) {
    return String(s || "").toLowerCase().trim()
      .replace(/['"]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 140);
  }

  // ---- what the wall shows ----
  function say(text, bad, bit) { // the one line of news beside the buttons
    var m = $("#save-msg"); m.textContent = text; m.classList.toggle("bad", !!bad); if (bit) m.appendChild(bit);
  }
  function mark(id) { // the field the news is about
    FIELDS.forEach(function (f) { $("#" + f).removeAttribute("aria-invalid"); });
    if (id) { $("#" + id).setAttribute("aria-invalid", "true"); $("#" + id).focus(); }
  }
  function grow() { // where the browser cannot size a text box to its words by itself
    if (window.CSS && CSS.supports && CSS.supports("field-sizing", "content")) return;
    ["f-title", "f-excerpt"].forEach(function (id) { var t = $("#" + id); t.style.height = "auto"; t.style.height = t.scrollHeight + 4 + "px"; });
  }
  function wall() {
    var title = $("#f-title").value.trim() || "Your title", url = $("#f-cover").value.trim(), box = $("#w-slide"), note = $("#cover-n");
    $("#w-ti").textContent = title; $("#w-dek").textContent = $("#f-excerpt").value.trim();
    function word() { box.innerHTML = '<b class="word" aria-hidden="true">' + esc(title) + "</b>"; }
    note.textContent = "A link that starts with https://"; note.classList.remove("bad");
    grow();
    if (!url) return word();
    if (!/^https:\/\//.test(url)) { note.classList.add("bad"); return word(); } // the list only shows https pictures
    var had = box.querySelector("img");
    if (had && had.getAttribute("src") === url) return;
    var img = document.createElement("img"); img.alt = "";
    img.onerror = function () { if (img.parentNode !== box) return; word(); note.textContent = "That link doesn\u2019t open as a picture."; note.classList.add("bad"); };
    img.src = url; box.replaceChildren(img);
  }
  function preview(md) {
    var box = $("#f-preview");
    EBKRender.toHtml(md).then(function (html) { box.classList.remove("bad"); box.innerHTML = html; }, function () {
      box.classList.add("bad"); box.textContent = "The preview needs a connection. Your text is safe in the box, and saving still works once you are back online.";
    });
  }

  var slugTouched = false;
  $("#f-title").addEventListener("input", function () {
    if (!slugTouched) $("#f-slug").value = slugify($("#f-title").value);
  });
  $("#f-slug").addEventListener("input", function () { slugTouched = true; });
  $("#f-title").addEventListener("keydown", function (e) { if (e.key === "Enter") e.preventDefault(); }); // a title is one line, however long it runs
  $("#f-body").addEventListener("scroll", function () { // the reading side keeps up with the writing side
    var a = $("#f-body"), b = $("#f-preview"), room = a.scrollHeight - a.clientHeight;
    if (room > 0 && b.scrollHeight > b.clientHeight) b.scrollTop = a.scrollTop / room * (b.scrollHeight - b.clientHeight);
  }, { passive: true });

  var previewTO = null;
  $("#f-body").addEventListener("input", function () {
    clearTimeout(previewTO);
    previewTO = setTimeout(function () { preview($("#f-body").value); }, 250);
  });

  // Autosave: the form is mirrored to localStorage so a closed tab or a
  // crashed browser doesn't eat an unsaved draft. Cleared on a real save.
  var AUTOSAVE = "ebk_db_autosave";
  var FIELDS = ["f-slug-orig", "f-title", "f-slug", "f-cover", "f-tags", "f-excerpt", "f-body"];
  var autosaveTO = null;
  function autosave() {
    clearTimeout(autosaveTO);
    autosaveTO = setTimeout(function () {
      var o = { t: Date.now() };
      FIELDS.forEach(function (id) { o[id] = $("#" + id).value; });
      try { localStorage.setItem(AUTOSAVE, JSON.stringify(o)); } catch (e) {}
    }, 500);
  }
  function clearAutosave() {
    clearTimeout(autosaveTO);
    try { localStorage.removeItem(AUTOSAVE); } catch (e) {}
  }
  function restoreAutosave() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(AUTOSAVE) || "null"); } catch (e) {}
    if (!o || !(o["f-title"] || o["f-body"])) return;
    FIELDS.forEach(function (id) { $("#" + id).value = o[id] || ""; });
    slugTouched = true;
    $("#btn-new").hidden = false;
    say("Restored unsaved work from " +
      new Date(o.t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + ".");
    wall(); preview(o["f-body"]);
  }
  FIELDS.slice(1).forEach(function (id) { $("#" + id).addEventListener("input", function () { $("#" + id).removeAttribute("aria-invalid"); autosave(); if (id !== "f-body") wall(); }); });

  // Static studies (tools/build_deep_bag.py) own their /deep-bag/<slug> URL.
  function studySlugs() {
    return fetch("/data/deep-bag.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : { articles: [] }; })
      .then(function (j) { return j.articles || []; })
      .catch(function () { return []; });
  }

  function resetForm() {
    clearAutosave();
    $("#f-slug-orig").value = "";
    $("#f-title").value = ""; $("#f-slug").value = ""; $("#f-cover").value = "";
    $("#f-tags").value = ""; $("#f-excerpt").value = ""; $("#f-body").value = "";
    $("#f-preview").innerHTML = "";
    slugTouched = false;
    $("#btn-new").hidden = true;
    $("#f-preview").classList.remove("bad"); say(""); mark(""); wall();
    $("#f-title").focus();
  }
  $("#btn-new").addEventListener("click", resetForm);

  function fillForm(p) {
    $("#f-slug-orig").value = p.slug;
    $("#f-title").value = p.title || "";
    $("#f-slug").value = p.slug || "";
    $("#f-cover").value = p.coverImage || "";
    $("#f-tags").value = (p.tags || []).join(", ");
    $("#f-excerpt").value = p.excerpt || "";
    $("#f-body").value = p.body || "";
    slugTouched = true; // don't let further title edits clobber a deliberate slug
    $("#btn-new").hidden = false;
    say(""); mark(""); wall(); preview(p.body);
    window.scrollTo({ top: 0, behavior: window.EBKMotion && EBKMotion.on ? "smooth" : "auto" });
    $("#f-title").focus({ preventScroll: true });
  }

  function readForm(status) {
    var title = $("#f-title").value.replace(/\s+/g, " ").trim();
    var slug = slugify($("#f-slug").value);
    var body = $("#f-body").value;
    var tags = $("#f-tags").value.split(",").map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 8);
    return {
      title: title, slug: slug, body: body,
      excerpt: $("#f-excerpt").value.trim().slice(0, 300),
      coverImage: $("#f-cover").value.trim().slice(0, 500),
      tags: tags, status: status,
    };
  }

  var busy = false;
  async function save(status) {
    if (busy) return; // one tap, one save
    busy = true; $("#btn-draft").disabled = $("#btn-publish").disabled = true;
    try { await saveNow(status); } finally { busy = false; $("#btn-draft").disabled = $("#btn-publish").disabled = false; }
  }
  async function saveNow(status) {
    var data = readForm(status), BODY_MAX = 50000; // the same limit as firestore.rules
    mark("");
    function stop(id, text) { say(text, true); mark(id); }
    if (!data.title) return stop("f-title", "Needs a title.");
    if (!data.slug) return stop("f-slug", "Needs a web address.");
    if (!data.body.trim()) return stop("f-body", "Needs some text.");
    if (data.body.length > BODY_MAX) return stop("f-body", "Too long: " + data.body.length.toLocaleString("en-US") + " characters, and the most is 50,000.");
    var origSlug = $("#f-slug-orig").value;
    var clash = (await studySlugs()).filter(function (a) { return a.slug === data.slug; })[0];
    if (clash) {
      return stop("f-slug", 'The address "' + data.slug + '" belongs to the study "' + clash.title + '". Pick another one.');
    }

    if (data.slug !== origSlug) {
      var existing = await EBKF.getPost(data.slug).catch(function () { return null; });
      if (existing) {
        if (!confirm('The address "' + data.slug + '" is already used by "' + existing.title + '". Overwrite it?')) return;
      }
    }

    say("Saving\u2026");
    try {
      await EBKF.savePost(data.slug, data);
      if (origSlug && origSlug !== data.slug) await EBKF.deletePost(origSlug).catch(function () {});
      $("#f-slug-orig").value = data.slug;
      $("#btn-new").hidden = false;
      clearAutosave();
      if (status === "published") {
        var a = document.createElement("a"); a.href = readAt(data.slug); a.textContent = "Read it";
        say("Published. ", false, a);
      } else say("Draft saved.");
      loadMyPosts();
    } catch (e) {
      say("Couldn\u2019t save: " + (e && e.message || e) + " Your text is still here.", true);
    }
  }
  $("#btn-draft").addEventListener("click", function () { save("draft"); });
  $("#btn-publish").addEventListener("click", function () { save("published"); });

  // a plain local server has no rewrites, so locally use the query form
  function readAt(slug) { return (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "/deep-bag/post/?s=" : "/deep-bag/") + encodeURIComponent(slug); }
  function postRow(p) {
    var pub = p.status === "published";
    return '<li class="db-post-row" data-slug="' + esc(p.slug) + '">' +
      '<span><span class="nm">' + esc(p.title) + '</span><span class="status ' + (pub ? "published" : "draft") + '">' + (pub ? "Published" : "Draft, only authors see it") + "</span></span>" +
      '<span class="acts-r"><button type="button" class="link-quiet edit">Edit</button>' +
      (pub ? '<a class="link-quiet" href="' + readAt(p.slug) + '">Read it</a>' : "") +
      '<button type="button" class="link-quiet del">Delete</button></span></li>';
  }

  var myPostsCache = {};
  function mineNote(text) {
    $("#my-posts").hidden = false;
    $("#my-posts-list").innerHTML = '<li class="mine-note" role="alert">' + esc(text) + '<button type="button" class="link-quiet again">Try again</button></li>';
  }
  function loadMyPosts() {
    EBKF.myPosts().then(function (posts) {
      myPostsCache = {};
      posts.forEach(function (p) { myPostsCache[p.slug] = p; });
      $("#my-posts").hidden = !posts.length;
      $("#my-posts-list").innerHTML = posts.map(postRow).join("");
    }).catch(function () { mineNote("Your posts didn\u2019t load."); });
  }
  $("#my-posts-list").addEventListener("click", function (e) {
    if (e.target.classList.contains("again")) return loadMyPosts();
    var row = e.target.closest(".db-post-row");
    if (!row) return;
    var slug = row.dataset.slug;
    if (e.target.classList.contains("edit")) fillForm(myPostsCache[slug]);
    if (e.target.classList.contains("del")) {
      if (!confirm('Delete "' + (myPostsCache[slug] || {}).title + '"? This can\'t be undone.')) return;
      EBKF.deletePost(slug).then(loadMyPosts, function () { mineNote("That post wasn\u2019t deleted."); });
    }
  });

  function show(id) {
    ["denied", "loading", "editor"].forEach(function (x) { $("#" + x).hidden = x !== id; });
    var room = $("#room"), was = room.classList.contains("wait") || room.hidden;
    room.hidden = id === "editor"; room.classList.toggle("wait", id === "loading");
    if (id === "denied" && was && window.EBKFilm) EBKFilm.show(); // the lamp comes on with the message
  }
  $("#denied-again").addEventListener("click", function () { location.reload(); });
  var restored = false, down = false, t0 = Date.now();
  function deny() {
    var p = $("#denied-p"), t = $("#denied h1");
    t.textContent = down ? "Sign-in is down." : "Authors only.";
    p.textContent = down ? "Check your connection and try again. Anything you were writing is still saved on this device."
      : EBKF.user ? "You are signed in, but this account can\u2019t write here. Reading is open to everybody."
      : "Sign in with an author account to write here. Reading is open to everybody.";
    $("#denied-in").hidden = down || !!EBKF.user; $("#denied-again").hidden = !down;
    show("denied"); $("#my-posts").hidden = true; if (window.EBKFilm && EBKFilm.fit) EBKFilm.fit();
  }
  function start() {
    if (!(window.EBKF && EBKF.onChange)) {
      if (Date.now() - t0 > 15000) { down = true; window.EBKF = window.EBKF || {}; return deny(); }
      return setTimeout(start, 60);
    }
    if (EBKF.ready) EBKF.ready.catch(function () { down = true; deny(); });
    EBKF.onChange(function () {
      if (!(EBKF.isAuthor && EBKF.isAuthor())) return deny();
      show("editor"); if (window.EBKFilm) EBKFilm.watch();
      if (!restored) { restored = true; wall(); restoreAutosave(); }
      loadMyPosts();
    });
  }
  start();
})();
