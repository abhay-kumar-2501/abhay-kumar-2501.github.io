/* record-redirect.js: loaded by the redirect pages (REDIRECTS in scripts/postbuild.mjs: /record, /meridian) as a plain
   <script src> in <head>, allowed by script-src 'self'. The target is the page's canonical link, which comes before
   this script; location.replace keeps the query and the #hash that a meta refresh would drop. Must
   never throw. The frame guard is the same as in theme.js. */
(function () {
  try {
    if (window.self !== window.top) {
      document.documentElement.style.display = "none";
      try { window.top.location.replace(window.location.href); } catch (e) {}
      return;
    }
  } catch (e) { document.documentElement.style.display = "none"; return; }
  try {
    var to = new window.URL(document.querySelector('link[rel="canonical"]').href).pathname;
    window.location.replace(to + window.location.search + window.location.hash);
  } catch (e) {}
})();
