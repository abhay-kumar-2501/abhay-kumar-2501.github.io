/* record-redirect.js: loaded by the /record alias page (written by scripts/postbuild.mjs) as a plain <script src>
   in <head>, allowed by script-src 'self'. /record moved to /experience; location.replace keeps the query and the
   #hash that a meta refresh would drop. Must never throw. The frame guard is the same as in theme.js. */
(function () {
  try {
    if (window.self !== window.top) {
      document.documentElement.style.display = "none";
      try { window.top.location.replace(window.location.href); } catch (e) {}
      return;
    }
  } catch (e) { document.documentElement.style.display = "none"; return; }
  try { window.location.replace("/experience" + window.location.search + window.location.hash); } catch (e) {}
})();
