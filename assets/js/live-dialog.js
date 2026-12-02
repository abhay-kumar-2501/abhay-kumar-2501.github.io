/* =========================================================
   live-dialog.js — shared "live" dialog (browser-framed lazy iframe)
   window.AK.openLive({ title, url, openUrl, note, opener })
   note: true shows the Streamlit wake-up line, a string shows that text instead.
   The iframe is only created on open and removed on close.
   Styles: assets/css/live-dialog.css
   The loading state's pixel grid, shimmer and elapsed time are adapted from beautifului.dev
   (MIT License, Copyright (c) 2026 Shane Levine): see the notice in assets/css/bui.css.
   ========================================================= */
(() => {
  const AK = (window.AK = window.AK || {});
  const STREAMLIT_NOTE = "This app sleeps when no one’s using it. Waking up can take a minute.";
  let api = null;

  const build = () => {
    const dlg = document.createElement("dialog");
    dlg.className = "live";
    dlg.setAttribute("aria-labelledby", "live-title");
    dlg.innerHTML = `
      <div class="live-bar">
        <span class="live-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <h2 class="live-title" id="live-title"></h2>
        <div class="live-url"><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2.5" y="5.5" width="7" height="5" rx="1"/><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5"/></svg><span class="live-host"></span></div>
        <button type="button" class="live-btn live-reload" aria-label="Reload the app"><span aria-hidden="true">↻</span></button>
        <a class="live-btn live-open" target="_blank" rel="noopener noreferrer" data-no-curtain>Open in new tab <span aria-hidden="true">↗</span></a>
        <button type="button" class="live-btn live-close" aria-label="Close the live demo" autofocus><span aria-hidden="true">✕</span></button>
      </div>
      <p class="live-note" hidden><span class="live-note-t"></span> If it stalls, <a class="live-note-a" target="_blank" rel="noopener noreferrer" data-no-curtain>open it in a new tab</a>.</p>
      <div class="live-view">
        <div class="live-loading"><span class="live-pix" aria-hidden="true">${"<i></i>".repeat(9)}</span><span class="live-loading-t" role="status"></span><span class="live-el figure" aria-hidden="true">0.0s</span></div>
        <p class="live-wake" hidden><span class="live-wake-i" aria-hidden="true"></span><span class="live-wake-t"></span></p>
      </div>`;
    document.body.append(dlg);
    const $d = (q) => dlg.querySelector(q);
    const view = $d(".live-view"), note = $d(".live-note"), loadT = $d(".live-loading-t");
    const wake = $d(".live-wake"), wakeT = $d(".live-wake-t"), elT = $d(".live-el");
    let frame = null, opener = null, slow = 0, cur = null, wakeTm = 0;
    // Elapsed time beside the loader (after beautifului.dev's Loading State, MIT): a true count of how long this load
    // has taken, so a slow wake-up reads as progress rather than a hang. Ticks ten times a second, only while loading.
    let elTm = 0, elT0 = 0;
    const elStop = () => { clearInterval(elTm); elTm = 0; };
    const elStart = () => {
      elStop(); elT0 = performance.now(); elT.textContent = "0.0s";
      elTm = setInterval(() => { elT.textContent = ((performance.now() - elT0) / 1000).toFixed(1) + "s"; }, 100);
    };
    // A Streamlit app's page "loads" as soon as its empty shell arrives; the app itself can take another 20 s to
    // draw. So after the frame loads, a slim line along the top keeps saying it is still waking, for a while.
    // It never covers the app or catches a click.
    const WAKE_MS = 8000;
    const unwake = () => { clearTimeout(wakeTm); wakeTm = 0; wake.hidden = true; };

    const load = (src, name) => {
      if (frame) frame.remove();
      clearTimeout(slow); unwake();
      view.classList.add("is-loading");
      loadT.textContent = `Loading ${name}…`;
      elStart();
      frame =document.createElement("iframe");
      frame.className = "live-frame";
      frame.title = `${name} — live app`;
      frame.loading = "lazy";
      // Least privilege. Never allow-top-navigation, so nothing framed can navigate this page away. The six tools
      // (the owner's own code) also get forms and downloads (exports); third-party pages (THON, Smeal) get only
      // what a page needs to render and open its own links in a new tab. Note: the tools under abhay-kumar.com/
      // are same-origin with this site in production, so allow-scripts + allow-same-origin lets them reach this
      // page: acceptable only because they are the owner's own code.
      const own = !!AK.toolFor(src);
      // Third-party pages also get allow-forms so their own search/sign-up forms submit inside the window.
      frame.setAttribute("sandbox", own ? "allow-scripts allow-same-origin allow-forms allow-popups allow-downloads" : "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
      // Powerful features are denied to everything framed here, except the camera for Riverbank's card scanner,
      // and only for Riverbank's own origin (the browser still asks the visitor first).
      let cam = "camera 'none'";
      try { const h = new URL(src, location.href); if (h.protocol === "https:" && h.hostname === "riverbank-ashen.vercel.app") cam = "camera " + h.origin; } catch (e) {}
      frame.setAttribute("allow", cam + "; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'; display-capture 'none'");
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      const sleepy = !!(cur && cur.sleepy);
      frame.addEventListener("load", () => {
        clearTimeout(slow); elStop(); view.classList.remove("is-loading");
        if (!sleepy) return;
        wakeT.textContent = "Still waking up. It appears on its own.";
        wake.hidden = false;
        clearTimeout(wakeTm); wakeTm = setTimeout(unwake, WAKE_MS);
      });
      frame.src = src;
      view.append(frame);
      slow = setTimeout(() => { loadT.textContent = `Still waking ${name} up…`; }, 8000);
    };

    const open = (o) => {
      const name = o.title || "App", src = o.url, href = o.openUrl || src;
      cur = { src, name, sleepy: o.note === true };
      opener = o.opener || document.activeElement;
      const u = new URL(href, location.href);
      $d(".live-title").textContent = name;
      $d(".live-host").textContent = u.host + u.pathname.replace(/\/$/, "");
      $d(".live-open").href = href;
      $d(".live-open").setAttribute("aria-label", `Open ${name} in a new tab`);
      $d(".live-note-a").href = href;
      // note: true → the Streamlit wake-up line; a string → the caller's own text; falsy → no note.
      $d(".live-note-t").textContent = typeof o.note === "string" && o.note.trim() ? o.note.trim() : STREAMLIT_NOTE;
      note.hidden = !o.note;
      // A classic (space-taking) scrollbar keeps its gutter while the page is locked, so nothing behind the dialog shifts.
      const de = document.documentElement;
      de.classList.toggle("live-lock-gutter", innerWidth - de.clientWidth > 0);
      de.classList.add("live-lock");
      dlg.showModal();
      load(src, name);
      $d(".live-close").focus();
    };

    dlg.addEventListener("close", () => {
      if (dlg.open) return;   // reopened before this queued close event fired: keep the new frame
      clearTimeout(slow); unwake(); elStop();
      if (frame) { frame.remove(); frame = null; }
      view.classList.remove("is-loading");
      document.documentElement.classList.remove("live-lock", "live-lock-gutter");
      if (opener && opener.isConnected) opener.focus();
    });
    $d(".live-close").addEventListener("click", () => dlg.close());
    $d(".live-reload").addEventListener("click", () => { if (cur) load(cur.src, cur.name); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });   // backdrop
    // Focus trap (the modal already makes the page inert; this keeps Tab cycling inside the frame chrome + app).
    dlg.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const f = [...dlg.querySelectorAll("button, a[href], iframe")].filter((el) => el.offsetParent || el === frame);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return { open };
  };

  /* ---------- Tool registry: every link to one of the six tools opens the live dialog ----------
     Keyed by host + path prefix. embed = what the iframe loads; open = the "Open in new tab" URL; note = true (Streamlit
     wake-up line) or a string. Copied from work/index.html's data-live* attributes. */
  AK.TOOLS = [
    { name: "MERIDIAN",    host: "abhay-kumar.com", path: "/meridian-site", embed: "https://abhay-kumar.com/meridian-site/", open: "https://abhay-kumar.com/meridian-site/", note: false },
    { name: "VERITAS",     host: "veritas-sec.streamlit.app",  path: "/", embed: "https://veritas-sec.streamlit.app/?embed=true", open: "https://veritas-sec.streamlit.app/", note: true },
    { name: "Tie-Out",     host: "tie-out.streamlit.app",      path: "/", embed: "https://tie-out.streamlit.app/?embed=true", open: "https://tie-out.streamlit.app/", note: true },
    { name: "Lookthrough", host: "abhay-kumar.com", path: "/lookthrough", embed: "https://abhay-kumar.com/lookthrough/", open: "https://abhay-kumar.com/lookthrough/", note: false },
    { name: "Riverbank",   host: "riverbank-ashen.vercel.app", path: "/", embed: "https://riverbank-ashen.vercel.app/", open: "https://riverbank-ashen.vercel.app/", note: false },
    { name: "Flight Deck", host: "abhay-kumar.com", path: "/flight-deck", embed: "https://abhay-kumar.com/flight-deck/", open: "https://abhay-kumar.com/flight-deck/", note: "Large 3D models: give it a few seconds." },
  ];
  AK.toolFor = (href) => {
    let u;
    try { u = new URL(href, location.href); } catch (_) { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return AK.TOOLS.find((t) => u.host === t.host && (t.path === "/" || u.pathname === t.path || u.pathname.startsWith(t.path + "/"))) || null;
  };
  AK.openTool = (t, opener) => AK.openLive({ title: t.name, url: t.embed, openUrl: t.open, note: t.note, opener });

  // One delegate for the whole site. Plain left-click only: cmd/ctrl/shift/alt/middle-click keep their new-tab behaviour.
  // Skipped: links inside the live dialog (its "Open in new tab"), anything that already opens the dialog itself
  // ([data-live] on the Work page, [data-peek-url] on the Record page), and a[data-no-live] as an escape hatch.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (typeof HTMLDialogElement !== "function") return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.closest("dialog.live, [data-live], [data-peek-url], [data-no-live]")) return;
    const t = AK.toolFor(a.getAttribute("href"));
    if (!t) return;
    e.preventDefault();
    AK.openTool(t, a);
  });

  // Only web addresses are ever framed or linked: https anywhere, plain http only for a local preview.
  const safeUrl = (href) => {
    try {
      const u = new URL(href, location.href);
      if (u.protocol === "https:" || (u.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) return u.href;
    } catch (_) {}
    return null;
  };
  AK.openLive = (opts) => {
    if (!opts) return;
    const url = safeUrl(opts.url), openUrl = safeUrl(opts.openUrl || opts.url) || url;
    if (!url) return;
    const o = Object.assign({}, opts, { url, openUrl });
    if (typeof HTMLDialogElement !== "function" || !HTMLDialogElement.prototype.showModal) { window.open(openUrl, "_blank", "noopener,noreferrer"); return; }
    try {
      if (!api) api = build();
      api.open(o);
    } catch (e) { window.open(openUrl, "_blank", "noopener,noreferrer"); }
  };
})();
