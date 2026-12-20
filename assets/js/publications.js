/* Publications page: filter buttons and "Copy citation".
   A link like publications.html?filter=cofirst opens with that filter on. */
(function () {
  var pubs = [].slice.call(document.querySelectorAll(".pub"));
  var buttons = [].slice.call(document.querySelectorAll("[data-filter]"));
  var countEl = document.getElementById("pub-count");
  if (!pubs.length) return;

  function matches(p, f) {
    return f === "all" || p.dataset.type === f || (f === "cofirst" && p.dataset.cofirst === "true");
  }
  buttons.forEach(function (b) {
    var n = pubs.filter(function (p) { return matches(p, b.dataset.filter); }).length;
    b.querySelector(".count").textContent = n;
  });
  function apply(f) {
    var shown = 0;
    pubs.forEach(function (p) { var ok = matches(p, f); p.hidden = !ok; if (ok) shown++; });
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.filter === f)); });
    countEl.textContent = "Showing " + shown + " of " + pubs.length + " publications.";
  }
  buttons.forEach(function (b) { b.addEventListener("click", function () { apply(b.dataset.filter); }); });

  var start = "all";
  try {
    var q = new URLSearchParams(window.location.search).get("filter");
    if (q && buttons.some(function (b) { return b.dataset.filter === q; })) start = q;
  } catch (e) {}
  apply(start);

  pubs.forEach(function (p) {
    var btn = p.querySelector(".copy-cite");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var authors = p.querySelector(".pub-authors").textContent.trim();
      var title = p.querySelector(".pub-title").textContent.trim();
      var vEl = p.querySelector(".pub-venue").cloneNode(true);
      vEl.querySelectorAll(".pub-note").forEach(function (n) { n.remove(); });
      var venue = vEl.textContent.trim().replace(/\.$/, "");
      var cite = authors + ", \u201C" + title + ",\u201D " + venue + ".";
      if (p.dataset.doi) cite += " doi:" + p.dataset.doi;
      else if (p.dataset.arxiv) cite += " arXiv:" + p.dataset.arxiv;
      copyText(cite).then(function () { flash(btn, "Copied", "Copy citation"); },
                          function () { flash(btn, "Copy failed: select the text instead", "Copy citation"); });
    });
  });
})();
