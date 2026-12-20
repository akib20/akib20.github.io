/* Shared behaviour for every page: light/dark toggle, clipboard helpers, copy-email button. */

/* ---------- Light / dark theme ---------- */
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("theme-toggle");
  var meta = document.querySelector('meta[name="theme-color"]');
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function saved() {
    try { return localStorage.getItem("theme"); } catch (e) { return null; }
  }
  function apply(theme) {
    root.setAttribute("data-theme", theme);
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0E1626" : "#F3F5F8");
    if (btn) {
      var next = theme === "dark" ? "light" : "dark";
      btn.setAttribute("aria-label", "Switch to " + next + " mode");
      btn.setAttribute("title", "Switch to " + next + " mode");
    }
  }

  apply(root.getAttribute("data-theme") || (mq && mq.matches ? "dark" : "light"));

  if (btn) {
    btn.addEventListener("click", function () {
      var theme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      apply(theme);
      try { localStorage.setItem("theme", theme); } catch (e) {}
    });
  }
  // Follow the system setting until the visitor picks a theme themselves.
  if (mq && mq.addEventListener) {
    mq.addEventListener("change", function (e) {
      var s = saved();
      if (s !== "light" && s !== "dark") apply(e.matches ? "dark" : "light");
    });
  }
})();

/* ---------- Clipboard helpers (also used by publications.js) ---------- */
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  return new Promise(function (resolve, reject) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy") ? resolve() : reject(); } catch (e) { reject(e); }
    document.body.removeChild(ta);
  });
}
function flash(btn, done, label) {
  btn.textContent = done;
  clearTimeout(btn._t);
  btn._t = setTimeout(function () { btn.textContent = label; }, 1800);
}

/* ---------- Copy email (contact page) ---------- */
(function () {
  var b = document.getElementById("copy-email");
  if (!b) return;
  b.addEventListener("click", function () {
    copyText("akibiftakher@gmail.com").then(function () { flash(b, "Copied", "Copy email"); },
                                           function () { flash(b, "Copy failed", "Copy email"); });
  });
})();
