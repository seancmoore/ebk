/* EBK · /embed: pick a league and a club, see the frame, copy the snippet. The page is made by tools/build_embed.cjs. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s), box = $("#ek"), CLUBS = JSON.parse(box.dataset.clubs), H = box.dataset.height, home = new URL($('link[rel="canonical"]').href).origin;
  const NAME = { nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", soccer: "Premier League" }, radios = [...document.querySelectorAll('[name="ek-sport"]')], sel = $("#ek-club"), code = $("#ek-code"), frame = $("#ek-frame");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;"), sport = () => radios.find((r) => r.checked).value;
  function list(keep) {
    const sp = sport(), word = sp === "soccer" ? "club" : "team";
    sel.innerHTML = `<option value="">Any ${word}</option>` + CLUBS[sp].map((c) => `<option value="${c[0]}">${esc(c[1])}</option>`).join(""); $("#ek-club-l").textContent = `${word === "club" ? "Club" : "Team"} on the board every day`;
    if (keep && CLUBS[sp].some((c) => c[0] === keep)) sel.value = keep;
  }
  function show() {
    const sp = sport(), club = CLUBS[sp].find((c) => c[0] === sel.value), path = "/embed/" + sp + (club ? "?team=" + club[0] : ""), what = `Daily ${club ? club[1] + " grid" : NAME[sp] + " grid"}`;
    code.value = `<iframe src="${home}${path}" title="${esc(what)}" width="100%" height="${H}" style="display:block;max-width:760px;border:0;border-radius:16px" loading="lazy" allow="clipboard-write"></iframe>\n<p>${esc(what)} by <a href="${home}/">Elite Ball Knowledge</a></p>`;
    if (frame.getAttribute("src") !== path) { const f = frame.contentWindow; if (frame.getAttribute("src") && f) f.location.replace(path); else frame.src = path; frame.setAttribute("src", path); }
    $("#ek-said").textContent = "";
  }
  radios.forEach((r) => { r.onchange = () => { list(); show(); }; }); sel.onchange = show; code.onfocus = () => code.select();
  $("#ek-copy").onclick = async () => {
    let ok = false; try { await navigator.clipboard.writeText(code.value); ok = true; } catch (e) { code.focus(); code.select(); try { ok = document.execCommand("copy"); } catch (x) {} }
    $("#ek-said").textContent = ok ? "Copied. Paste it into your page." : "Select the code and copy it by hand.";
  };
  const q = new URLSearchParams(location.search), first = radios.find((r) => r.value === q.get("sport")); if (first) first.checked = true;
  list(q.get("team")); show();
})();
