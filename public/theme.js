/* theme.js: loaded as a plain, parser-blocking <script src="/theme.js"> in <head> (root layout), so it runs
   before first paint. It must stay tiny and must never throw. Served from public/ as-is (not bundled), and
   allowed by script-src 'self' in the CSP, so no inline script or hash is needed.
   - html.js: the page has script (CSS may gate reveal effects on it).
   - Anti-clickjacking: the site is never meant to be framed, and GitHub Pages cannot send frame-ancestors or
     X-Frame-Options (a meta CSP ignores frame-ancestors), so a framed copy hides itself and tries to break
     out to the top window (a cross-origin parent can still block the navigation; the page stays hidden).
   - Theme: localStorage "ak-theme-2" holds "light" | "dark" (the only values the site writes). Anything
     else is removed. Light is the default when nothing valid is stored. Sets <html data-theme>.
   The React side (src/components/site/theme.tsx) reads and writes the same attribute and key. */
(function () {
  var h = document.documentElement;
  try { h.classList.add("js"); } catch (e) {}
  try {
    if (window.self !== window.top) {
      h.style.display = "none";
      try { window.top.location.replace(window.location.href); } catch (e) {}
    }
  } catch (e) { h.style.display = "none"; }
  var theme = "light";
  try {
    var t = localStorage.getItem("ak-theme-2");
    if (t === "dark" || t === "light") theme = t;
    else if (t !== null) localStorage.removeItem("ak-theme-2");
  } catch (e) {}
  try { h.setAttribute("data-theme", theme); } catch (e) {}
  // The static HTML carries the light theme-color; a stored dark choice fixes the browser chrome before
  // hydration (React keeps it in step afterwards). Same value as THEME_COLOR.dark in src/lib/site.ts.
  if (theme === "dark") {
    try {
      document.addEventListener("DOMContentLoaded", function () {
        var m = document.querySelectorAll('meta[name="theme-color"]');
        for (var i = 0; i < m.length; i++) m[i].setAttribute("content", "#0e131a");
      });
    } catch (e) {}
  }
})();
