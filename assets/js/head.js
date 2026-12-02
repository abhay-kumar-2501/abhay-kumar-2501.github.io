/* =========================================================
   head.js: runs in <head>, blocking, before the first paint (so it must stay tiny and must never throw).
   - html.js: the page has script (CSS gates its reveals on this).
   - Anti-clickjacking: the site is never meant to be framed, and GitHub Pages can't send frame-ancestors or
     X-Frame-Options, so a framed copy hides itself and tries to break out to the top window.
   - The saved theme (localStorage "ak-theme-2") and the page-to-page direction (sessionStorage "ak-vt"),
     each checked against the only values the site writes.
   - is-entering: an internal link left a curtain note (sessionStorage "ak-t"); 404.html opts out with
     data-no-enter on this script tag.
   - A MediaQueryList addEventListener shim for Safari before 14.
   - Safety net: if site.js never ran (blocked, failed to load, or threw before it finished), html.js is taken
     off at DOMContentLoaded, so every [data-reveal] block shows as it does without script.
   Linked from every page as a plain (non-deferred) script; listed under script-src 'self' in each page's CSP.
   ========================================================= */
(function () {
  var h = document.documentElement;
  var me = document.currentScript;
  h.classList.add("js");
  try {
    if (window.self !== window.top) {
      h.style.display = "none";
      try { window.top.location.replace(window.location.href); } catch (e) {}
    }
  } catch (e) { h.style.display = "none"; }
  // Safari before 14: media query lists only have addListener. Page scripts call addEventListener("change").
  try {
    var M = window.MediaQueryList && window.MediaQueryList.prototype;
    if (M && !M.addEventListener && M.addListener) {
      M.addEventListener = function (type, fn) { if (type === "change") this.addListener(fn); };
      M.removeEventListener = function (type, fn) { if (type === "change") this.removeListener(fn); };
    }
  } catch (e) {}
  try {
    var d = sessionStorage.getItem("ak-vt");
    if (d === "fwd" || d === "back" || d === "side") h.setAttribute("data-vt", d);
    if (d !== null) sessionStorage.removeItem("ak-vt");
  } catch (e) {}
  try {
    addEventListener("pagereveal", function (e) {
      var t = e.viewTransition;
      if (t) [t.ready, t.finished, t.updateCallbackDone].forEach(function (p) { if (p && p.catch) p.catch(function () {}); });
    });
  } catch (e) {}
  try {
    var t = localStorage.getItem("ak-theme-2");
    if (t === "dark" || t === "light") h.setAttribute("data-theme", t);
    else if (t !== null) localStorage.removeItem("ak-theme-2");
  } catch (e) {}
  try {
    if (!(me && me.hasAttribute("data-no-enter")) && sessionStorage.getItem("ak-t")) h.classList.add("is-entering");
  } catch (e) {}
  try {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(function () {
        var A = window.AK;
        if (!A || typeof A.observe !== "function") h.classList.remove("js", "is-entering");
      }, 0);
    });
  } catch (e) {}
})();
