/* =========================================================
   live-dialog.js — shared "live" dialog (browser-framed lazy iframe)
   window.AK.openLive({ title, url, openUrl, note, opener })
   note: true shows the Streamlit wake-up line, a string shows that text instead.
   The iframe is only created on open and removed on close.
   Styles: assets/css/live-dialog.css
   ========================================================= */
(() => {
  const AK = (window.AK = window.AK || {});
  const STREAMLIT_NOTE = "Streamlit apps can take ~30s to wake up.";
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
        <a class="live-btn live-open" target="_blank" rel="noopener" data-no-curtain>Open in new tab <span aria-hidden="true">↗</span></a>
        <button type="button" class="live-btn live-close" aria-label="Close the live demo" autofocus><span aria-hidden="true">✕</span></button>
      </div>
      <p class="live-note" hidden><span class="live-note-t"></span> If it stalls, <a class="live-note-a" target="_blank" rel="noopener" data-no-curtain>open it in a new tab</a>.</p>
      <div class="live-view">
        <div class="live-loading" role="status"><span class="live-spin" aria-hidden="true"></span><span class="live-loading-t"></span></div>
      </div>`;
    document.body.append(dlg);
    const $d = (q) => dlg.querySelector(q);
    const view = $d(".live-view"), note = $d(".live-note"), loadT = $d(".live-loading-t");
    let frame = null, opener = null, slow = 0, cur = null;

    const load = (src, name) => {
      if (frame) frame.remove();
      clearTimeout(slow);
      view.classList.add("is-loading");
      loadT.textContent = `Loading ${name}…`;
      frame = document.createElement("iframe");
      frame.className = "live-frame";
      frame.title = `${name} — live app`;
      frame.loading = "lazy";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-downloads");
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.addEventListener("load", () => { clearTimeout(slow); view.classList.remove("is-loading"); });
      frame.src = src;
      view.append(frame);
      slow = setTimeout(() => { loadT.textContent = `Still waking ${name} up…`; }, 8000);
    };

    const open = (o) => {
      const name = o.title || "App", src = o.url, href = o.openUrl || src;
      cur = { src, name };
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
      document.documentElement.classList.add("live-lock");
      dlg.showModal();
      load(src, name);
      $d(".live-close").focus();
    };

    dlg.addEventListener("close", () => {
      clearTimeout(slow);
      if (frame) { frame.remove(); frame = null; }
      view.classList.remove("is-loading");
      document.documentElement.classList.remove("live-lock");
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

  AK.openLive = (opts) => {
    if (typeof HTMLDialogElement !== "function") { window.open(opts.openUrl || opts.url, "_blank", "noopener"); return; }
    if (!api) api = build();
    api.open(opts);
  };
})();
