/* =========================================================
   craft.js — the connective layer, loaded by site.js on every page.
     1. Toast + copy
     2. Sections of the current page (shared by J/K and the palette)
     3. (retired: the section rail; the top progress bar shows position)
     4. Command palette (⌘K or /)
     5. Keyboard shortcuts + the "?" sheet
     6. Figure sources: where each number comes from ([data-prov])
     7. Prefetch on intent
     8. Live facts about this visit (footer)
     9. Print preparation
   No dependencies. Everything is optional: the pages work the same without this file.
   Styles: assets/css/craft.css
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK || AK.craft) return;
  const { root, reduce, spring } = AK;
  const doc = document.documentElement, body = document.body;
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  // Safari before 15.4 has no <dialog> API: give a dialog just enough of one (open, showModal, close + its
  // "close" event, Escape) that the palette and the shortcuts sheet still open and close there.
  const dialogShim = (d) => {
    if (!d || typeof d.showModal === "function") return d;
    d.showModal = () => d.setAttribute("open", "");
    d.close = () => { if (!d.hasAttribute("open")) return; d.removeAttribute("open"); d.dispatchEvent(new Event("close")); };
    try { Object.defineProperty(d, "open", { configurable: true, get: () => d.hasAttribute("open") }); } catch (e) {}
    d.addEventListener("keydown", (e) => { if (e.key === "Escape") d.close(); });
    return d;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const modalOpen = () => !!document.querySelector("dialog[open]");

  /* ---------- 1. Toast + copy ---------- */
  const toastEl = el(`<div class="ak-toast" role="status" aria-live="polite"></div>`);
  body.append(toastEl);
  let toastT = 0;
  const toast = (html, ms = 2400) => {
    clearTimeout(toastT);
    toastEl.innerHTML = html;
    toastEl.classList.remove("show");
    void toastEl.offsetWidth; // restart the spring if a toast is already up
    toastEl.classList.add("show");
    toastT = setTimeout(() => toastEl.classList.remove("show"), ms);
  };
  const hideToast = () => { clearTimeout(toastT); toastEl.classList.remove("show"); };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      body.append(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (err) {}
      ta.remove();
      return ok;
    }
  };
  const copyEmail = async () => {
    const ok = await copy(AK.EMAIL);
    toast(ok ? `Copied <b>${esc(AK.EMAIL)}</b>` : `Couldn’t copy. The address is <b>${esc(AK.EMAIL)}</b>`, ok ? 2400 : 6000);
  };

  // Navigate by clicking a real link, so the page transition (native or curtain) runs as usual.
  const go = (href, newTab) => {
    const a = document.createElement("a");
    a.href = href;
    if (newTab) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    a.hidden = true;
    body.append(a); a.click(); a.remove();
  };

  /* ---------- 2. Sections of this page ---------- */
  const main = document.querySelector("main");
  const sections = [];
  if (main) {
    const short = (s, n = 38) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,;:—–-]+\S*$/, "") + "…" : s);
    const labelOf = (s) => {
      const t = s.querySelector(".sect-head .title");
      if (t) return clean(t.textContent);
      const by = s.getAttribute("aria-labelledby"), ref = by && document.getElementById(by);
      if (ref) return clean(ref.getAttribute("aria-label") || ref.textContent);
      const h = s.querySelector("h1, h2");
      if (h) return clean(h.getAttribute("aria-label") || h.textContent);
      const al = s.getAttribute("aria-label");
      return al ? clean(al.split(/[:.]/)[0]) : "";
    };
    main.querySelectorAll("section, header.cs-hero").forEach((s) => {
      if (s.parentElement.closest("section") || s.closest("[hidden]")) return;
      const label = labelOf(s);
      if (!label) return;
      if (!s.id) s.id = "ak-s" + (sections.length + 1);
      sections.push({ el: s, id: s.id, label: short(label), full: label });
    });
  }
  const scrollToSection = (s, focus) => {
    s.el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    if (focus) { if (!s.el.hasAttribute("tabindex")) s.el.tabIndex = -1; s.el.focus({ preventScroll: true }); }
  };
  const currentSection = () => {
    const line = innerHeight * 0.4;
    let cur = -1;
    sections.forEach((s, i) => { if (s.el.getBoundingClientRect().top <= line) cur = i; });
    return cur;
  };
  const stepSection = (dir) => {
    if (!sections.length) return;
    const cur = currentSection();
    let i = cur + dir;
    // Going back from the middle of a section returns to its start first.
    if (dir < 0 && cur > -1 && sections[cur].el.getBoundingClientRect().top < -40) i = cur;
    if (i < 0) { scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); return; }
    if (i >= sections.length) { scrollTo({ top: doc.scrollHeight, behavior: reduce ? "auto" : "smooth" }); return; }
    scrollToSection(sections[i]);
  };

  /* ---------- 4. Command palette ---------- */
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[−–—]/g, "-").replace(/[’‘]/g, "'").toLowerCase();
  const TOOLS = [
    ["MERIDIAN", "Pick any US industry: where its businesses are and what a typical one earns", "https://abhay-kumar.com/meridian-site/"],
    ["VERITAS", "Do a company’s claims match its own numbers?", "https://veritas-sec.streamlit.app/"],
    ["Tie-Out", "When two companies merge, how much do they really save?", "https://tie-out.streamlit.app/"],
    ["Lookthrough", "How much of a 401(k) rides on the AI data-center boom?", "https://abhay-kumar.com/lookthrough/"],
    ["Riverbank", "A poker helper for home games", "https://riverbank-ashen.vercel.app/"],
    ["Flight Deck", "Browser simulator of aircraft electrical, hydraulic, fuel and engine systems; six aircraft, checkrides", "https://abhay-kumar.com/flight-deck/"],
  ];
  const FIGURES = [
    ["−12.95% vs +47.09%", "Sentiment strategy against buy-and-hold, 522 unseen days", "work/sentiment.html#scene", "return holdout loss"],
    ["49.81%", "Days the model called the next day’s direction right", "work/sentiment.html#ch3", "accuracy hit rate"],
    ["6.5M", "News stories scored, 2000–2023", "work/sentiment.html", "million stories data"],
    ["522", "Unseen holdout trading days", "work/sentiment.html#scene", "holdout days"],
    ["4 agents · 20+ trials", "The pricing experiment, rebuilt with AI agents", "work/agents.html", "four twenty"],
    ["$6–13M of $32M", "Merger savings that hold up (Tie-Out demo)", "work/index.html#shipped", "synergies 6 13 32"],
    ["16¢", "Of each S&P 500 fund dollar, in six AI data-center builders (Lookthrough)", "work/index.html#shipped", "cents index"],
    ["3.99 / 4.00", "Cumulative GPA, four semesters", "record.html#edu-h", "gpa grade dean"],
    ["40+ · 200+", "People per shift, weekly shifts scheduled", "record.html#r-dining", "dining manager labor"],
    ["$17.7M", "Raised by THON 2025 as a whole; my part was one committee", "record.html#r-thon", "thon 17.7"],
    ["~70", "First-year students mentored through LEAP", "record.html#r-leap", "mentees seventy"],
  ];
  const RECORD = [
    ["Senior Student Manager", "Penn State Auxiliary & Business Services · Oct 2024 – present", "record.html#r-dining"],
    ["THON 2025", "Administrative lead, 28-member committee", "record.html#r-thon"],
    ["Nittany Markets Analysis Association", "Market outlooks to 100+ members", "record.html#r-nmaa"],
    ["VITA", "Volunteer: federal and state tax returns", "record.html#r-vita"],
    ["LEAP Mentor", "Weekly study groups for first-year students", "record.html#r-leap"],
    ["Education", "Penn State · B.S. Finance + B.S. Economics · expected May 2028", "record.html#edu-h"],
    ["Corporate Finance Bootcamp", "Spring 2027: Invited to the Corporate Finance Bootcamp", "record.html#edu-h"],
  ];
  const buildItems = () => {
    const items = [];
    const add = (group, title, sub, o = {}) => items.push({ group, title, sub: sub || "", kw: o.kw || "", n: o.n || "", href: o.href, ext: !!o.ext, run: o.run, hint: o.hint || "" });
    AK.PAGES.forEach((p) => add("Pages", p.title, p.sub, { href: root + p.href, n: p.n, kw: p.label + " " + p.id, hint: "G " + ({ home: "H", work: "W", record: "R", about: "A" }[p.id] || "") }));
    add("Pages", "Colophon", "How this site is made, measured live", { href: root + "colophon.html", n: "05", kw: "about site build colors type stack", hint: "G C" });
    AK.CASES.forEach((c) => add("Case studies", c.title, c.sub, { href: root + c.href, n: c.n, kw: "case study research " + c.id }));
    sections.forEach((s) => add("On this page", s.full, "", { run: () => scrollToSection(s, true), n: "§" }));
    // Enter opens the live dialog (AK.toolFor / live-dialog.js); ⌘/Ctrl+Enter still opens a new tab (see runItem).
    TOOLS.forEach(([t, s, h]) => add("Tools I built", t, s, { href: h, ext: true, n: "↗", kw: "tool app live demo",
      run: () => { const tool = AK.toolFor && AK.toolFor(h); if (tool && AK.openTool) AK.openTool(tool); else go(h, true); } }));
    FIGURES.forEach(([t, s, h, kw]) => add("Figures", t, s, { href: root + h, n: "#", kw }));
    RECORD.forEach(([t, s, h]) => add("The Record", t, s, { href: root + h, n: "03" }));
    const dark = doc.dataset.theme === "dark";
    add("Actions", "Copy my email address", AK.EMAIL, { run: copyEmail, n: "→", kw: "contact mail address clipboard", hint: "C" });
    add("Actions", "Email me a question", "Opens your mail app", { href: "mailto:" + AK.EMAIL, n: "→", kw: "contact ask write message" });
    add("Actions", "Open the résumé", "PDF, one page", { href: AK.RESUME, ext: true, n: "↗", kw: "cv resume pdf download" });
    add("Actions", "LinkedIn", "linkedin.com/in/abhay-kumar2501", { href: AK.LINKEDIN, ext: true, n: "↗", kw: "contact profile" });
    add("Actions", dark ? "Switch to the light theme" : "Switch to the dark theme", "", { run: () => AK.toggleTheme(), n: "◐", kw: "dark light mode theme colour color appearance", hint: "T" });
    add("Actions", "Print this page", "Set up as a clean document", { run: () => setTimeout(() => print(), 60), n: "⎙", kw: "pdf save paper" });
    if (AK.detail && AK.detail.showMe) add("Actions", "Show me what responds here", "A ring around everything on screen you can touch", { run: () => setTimeout(() => AK.detail.showMe(), 120), n: "◎", kw: "interactive touch click toys find help" });
    add("Actions", "Keyboard shortcuts", "Every key this site answers to", { run: () => setTimeout(openHelp, 0), n: "?", kw: "keys help keyboard", hint: "?" });
    add("Actions", "Read the source", "github.com/" + AK.REPO, { href: "https://github.com/" + AK.REPO, ext: true, n: "↗", kw: "code github repo html css js" });
    items.forEach((it) => { it._t = norm(it.title); it._s = norm(it.sub + " " + it.kw + " " + it.group); });
    return items;
  };

  // Substring first (best at a word start), then in-order letters. Returns { s: score, idx: matched positions }.
  const match = (q, t) => {
    const i = t.indexOf(q);
    if (i > -1) {
      const start = i === 0 || /[\s·\-(/$.]/.test(t[i - 1]);
      return { s: 100 + (start ? 40 : 0) - Math.min(i, 30) + q.length * 2, idx: Array.from({ length: q.length }, (_, k) => i + k) };
    }
    if (q.length < 2) return null;
    let pos = 0, gaps = 0;
    const idx = [];
    for (const ch of q) {
      const j = t.indexOf(ch, pos);
      if (j < 0) return null;
      if (idx.length) gaps += j - pos;
      idx.push(j); pos = j + 1;
    }
    return gaps > q.length * 2 ? null : { s: 40 - gaps * 3, idx };
  };
  const search = (items, query) => {
    const tokens = norm(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) return items.map((it) => ({ it, idx: [] }));
    const out = [];
    items.forEach((it) => {
      let score = 0;
      const idx = [];
      for (const tk of tokens) {
        const a = match(tk, it._t), b = match(tk, it._s);
        if (!a && !b) return;
        if (a && (!b || a.s >= b.s * 0.5)) { score += a.s; idx.push(...a.idx); } else score += b.s * 0.5;
      }
      out.push({ it, idx, score });
    });
    return out.sort((x, y) => y.score - x.score).slice(0, 12);
  };
  const mark = (title, idx) => {
    if (!idx.length) return esc(title);
    const set = new Set(idx);
    let html = "", on = false;
    [...title].forEach((ch, i) => {
      const hit = set.has(i);
      if (hit !== on) { html += hit ? "<mark>" : "</mark>"; on = hit; }
      html += esc(ch);
    });
    return html + (on ? "</mark>" : "");
  };

  let pal = null, palItems = [], palShown = [], palActive = 0, palOpener = null;
  const palette = () => {
    if (pal) return pal;
    pal = el(`<dialog class="ak-pal" aria-label="Search the site">
      <div class="ak-pal-box">
        <div class="ak-pal-top">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
          <input class="ak-pal-in" type="text" role="combobox" aria-expanded="true" aria-controls="ak-pal-list" aria-autocomplete="list" aria-label="Jump to a page, project or figure" placeholder="Jump to a page, project or figure" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
          <button type="button" class="ak-pal-clr" aria-label="Clear search" hidden><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>
          <button type="button" class="ak-pal-x" aria-label="Close search"><kbd aria-hidden="true">esc</kbd></button>
        </div>
        <div class="ak-pal-scroll"><i class="ak-pal-hi" aria-hidden="true"></i><div class="ak-pal-list" id="ak-pal-list" role="listbox" aria-label="Results"></div></div>
        <div class="ak-pal-foot">
          <span class="ak-pal-hint" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd>move</span><span class="ak-pal-hint" aria-hidden="true"><kbd>↵</kbd>open</span>
          <button type="button" class="ak-pal-help" data-pal-help><kbd aria-hidden="true">?</kbd>Shortcuts</button>
        </div>
        <p class="sr-only" role="status" aria-live="polite"></p>
      </div>
    </dialog>`);
    body.append(dialogShim(pal));
    const input = pal.querySelector("input"), list = pal.querySelector(".ak-pal-list"), hi = pal.querySelector(".ak-pal-hi"),
      scroller = pal.querySelector(".ak-pal-scroll"), status = pal.querySelector("[role=status]"), clr = pal.querySelector(".ak-pal-clr");
    const hiY = spring((y) => { hi.style.transform = `translateY(${y.toFixed(2)}px)`; }, { stiffness: 520, damping: 38 });
    const hiH = spring((h) => { hi.style.height = h.toFixed(2) + "px"; }, { stiffness: 520, damping: 38, from: 44 });

    const setActive = (i, snap, scroll = true) => {
      const opts = list.querySelectorAll("[role=option]");
      if (!opts.length) { hi.classList.remove("on"); input.removeAttribute("aria-activedescendant"); return; }
      palActive = (i + opts.length) % opts.length;
      opts.forEach((o, n) => o.setAttribute("aria-selected", n === palActive));
      const o = opts[palActive];
      input.setAttribute("aria-activedescendant", o.id);
      hi.classList.add("on");
      hiY.set(o.offsetTop, snap); hiH.set(o.offsetHeight, snap);
      if (scroll) {
        const top = o.offsetTop, bot = top + o.offsetHeight, pad = 44;
        if (palActive === 0) scroller.scrollTop = 0;
        else if (top < scroller.scrollTop + pad) scroller.scrollTop = top - pad;
        else if (bot > scroller.scrollTop + scroller.clientHeight - 8) scroller.scrollTop = bot - scroller.clientHeight + 8;
      }
    };
    const render = () => {
      const q = input.value;
      palShown = search(palItems, q);
      const grouped = !clean(q);
      let html = "", last = "";
      palShown.forEach(({ it, idx }, i) => {
        if (grouped && it.group !== last) { html += `<div class="ak-pal-g" role="presentation">${esc(it.group)}</div>`; last = it.group; }
        html += `<div class="ak-pal-o" role="option" id="ak-o${i}" data-i="${i}" aria-selected="false">
          <span class="ak-pal-n" aria-hidden="true">${esc(it.n)}</span>
          <span class="ak-pal-t"><span class="ak-pal-tt">${mark(it.title, idx)}</span>${it.sub ? `<span class="ak-pal-s">${esc(it.sub)}</span>` : ""}</span>
          ${grouped ? (it.hint ? `<kbd class="ak-pal-k" aria-hidden="true">${esc(it.hint)}</kbd>` : "") : `<span class="ak-pal-gr" aria-hidden="true">${esc(it.group)}</span>`}
        </div>`;
      });
      // Empty state laid out after beautifului.dev's Search (MIT): an icon tile, a line, and a quieter second line.
      if (!palShown.length) html = `<div class="ak-pal-none"><span class="ak-pal-none-i" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></span><p class="ak-pal-none-t">Nothing here by that name.</p><p class="ak-pal-none-s">If it should be, <a class="link-u" href="mailto:${esc(AK.EMAIL)}?subject=Something%20missing%20on%20your%20site" data-no-curtain>tell me</a>.</p></div>`;
      list.innerHTML = html;
      clr.hidden = !q;
      list.classList.remove("is-in"); void list.offsetWidth; list.classList.add("is-in");   // rows fade in on each new result set (CSS)
      scroller.scrollTop = 0;
      status.textContent = palShown.length ? `${palShown.length} result${palShown.length === 1 ? "" : "s"}` : "No results";
      setActive(0, true);
    };
    const runItem = (i, newTab) => {
      const r = palShown[i];
      if (!r) return;
      const it = r.it;
      pal.close();
      if (it.run && !(newTab && it.href)) it.run();
      else if (/^mailto:/.test(it.href)) location.href = it.href;
      else go(it.href, it.ext || newTab);
    };
    input.addEventListener("input", render);
    input.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowDown" || (k === "n" && e.ctrlKey)) { e.preventDefault(); setActive(palActive + 1); }
      else if (k === "ArrowUp" || (k === "p" && e.ctrlKey)) { e.preventDefault(); setActive(palActive - 1); }
      else if (k === "Home" && !input.value) { e.preventDefault(); setActive(0); }
      else if (k === "End" && !input.value) { e.preventDefault(); setActive(-1); }
      else if (k === "PageDown") { e.preventDefault(); setActive(Math.min(palShown.length - 1, palActive + 6)); }
      else if (k === "PageUp") { e.preventDefault(); setActive(Math.max(0, palActive - 6)); }
      else if (k === "Enter") { e.preventDefault(); runItem(palActive, e.metaKey || e.ctrlKey); }
      else if (k === "Tab") { e.preventDefault(); setActive(palActive + (e.shiftKey ? -1 : 1)); }
      else if (k === "?" && !input.value) { e.preventDefault(); pal.close(); openHelp(); }
    });
    let lastXY = "";
    list.addEventListener("pointermove", (e) => {
      const xy = e.clientX + "," + e.clientY; // ignore "moves" caused by the list scrolling under a still pointer
      if (xy === lastXY) return;
      lastXY = xy;
      const o = e.target.closest("[role=option]");
      if (o && +o.dataset.i !== palActive) setActive(+o.dataset.i, false, false);
    });
    list.addEventListener("click", (e) => {
      if (e.target.closest("a")) { pal.close(); return; }
      const o = e.target.closest("[role=option]");
      if (o) runItem(+o.dataset.i, e.metaKey || e.ctrlKey);
    });
    pal.querySelector(".ak-pal-x").addEventListener("click", () => pal.close());
    clr.addEventListener("click", () => { input.value = ""; render(); input.focus(); });
    pal.querySelector("[data-pal-help]").addEventListener("click", () => { palOpener = null; pal.close(); openHelp(); });
    pal.addEventListener("click", (e) => { if (e.target === pal) pal.close(); }); // the backdrop
    pal.addEventListener("close", () => {
      doc.classList.remove("ak-pal-open");
      if (palOpener && palOpener.isConnected) palOpener.focus({ preventScroll: true });
      palOpener = null;
    });
    pal._render = render;
    pal._input = input;
    return pal;
  };
  const openPalette = (prefill) => {
    if (modalOpen()) return;
    hideToast(); hideProv();
    const d = palette();
    palOpener = document.activeElement && document.activeElement !== body ? document.activeElement : null;
    palItems = buildItems();
    d._input.value = prefill || "";
    // Opened from the phone menu: the menu closes, and focus comes back to its button (the menu's own link is hidden then).
    if (AK.closeMenu && AK.closeMenu()) palOpener = document.querySelector(".site-header .menu-btn") || palOpener;
    // Safari before 15.4 has no <dialog> API: the panel still opens, just without the modal backdrop.
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
    doc.classList.add("ak-pal-open");
    d._render();
    d._input.focus();
  };

  /* ---------- 5. Shortcuts ---------- */
  const mod = AK.isMac ? "⌘" : "Ctrl";
  const KEYS = [
    ["Find", [[[mod, "K"], "Search pages, projects and figures"], [["/"], "Same thing, one key"], [["?"], "This sheet"]]], // the colophon presses these by their words (RUN, below)
    ["Go to", [[["G", "H"], "Home"], [["G", "W"], "Work"], [["G", "R"], "Record"], [["G", "A"], "About"], [["G", "C"], "Colophon"], [["G", "G"], "Top of the page"]]],
    ["On the page", [[["J"], "Next section"], [["K"], "Previous section"], [["T"], "Light or dark theme"], [["C"], "Copy my email address"], [["Esc"], "Close whatever is open"]]],
  ];
  let help = null, helpOpener = null;
  const openHelp = () => {
    if (modalOpen()) return;
    hideToast(); hideProv();
    if (!help) {
      help = el(`<dialog class="ak-help" aria-labelledby="ak-help-t">
        <div class="ak-help-box">
          <div class="ak-help-top"><h2 class="h3" id="ak-help-t">Keyboard shortcuts</h2><button type="button" class="ak-help-x" aria-label="Close shortcuts"><kbd aria-hidden="true">esc</kbd></button></div>
          <p class="ak-help-lede">Every page works without a mouse. Shortcuts pause while you’re typing or inside one of the interactive pieces.</p>
          <div class="ak-help-grid">${KEYS.map(([g, rows]) => `<section><h3 class="label">${g}</h3><dl>${
            rows.map(([keys, what]) => `<div><dt>${keys.map((k) => `<kbd>${esc(k)}</kbd>`).join(keys[0] === mod ? "" : '<span class="ak-then">then</span>')}</dt><dd>${esc(what)}</dd></div>`).join("")
          }</dl></section>`).join("")}</div>
        </div>
      </dialog>`);
      body.append(dialogShim(help));
      help.querySelector(".ak-help-x").addEventListener("click", () => help.close());
      help.addEventListener("click", (e) => { if (e.target === help) help.close(); });
      help.addEventListener("close", () => { if (helpOpener && helpOpener.isConnected) helpOpener.focus({ preventScroll: true }); helpOpener = null; });
    }
    helpOpener = document.activeElement && document.activeElement !== body ? document.activeElement : null;
    // Like the palette: opened from the phone menu, the menu closes behind it and focus returns to the menu button.
    if (AK.closeMenu && AK.closeMenu()) helpOpener = document.querySelector(".site-header .menu-btn") || helpOpener;
    if (help.showModal) help.showModal(); else help.setAttribute("open", "");
    help.querySelector(".ak-help-x").focus();
  };

  const GO = { h: "index.html", w: "work/index.html", r: "record.html", a: "about.html", c: "colophon.html" };
  let gT = 0, gOn = false;
  const gOff = () => { gOn = false; clearTimeout(gT); hideToast(); };
  // Single keys only act when focus is on the page itself, a link, or the site chrome: never in a field or a toy.
  const freeFocus = (t) => t === body || t === doc || t === main ||
    (t.closest && (t.closest(".site-header, .site-footer, .skip-link") || (t.matches("a[href]") && !t.closest("[role=application], [role=group], .traj"))));
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing) return;
    const k = (e.key || "").toLowerCase();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && k === "k") {
      e.preventDefault();
      if (pal && pal.open) pal.close(); else openPalette();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || modalOpen() || !freeFocus(e.target)) { if (gOn) gOff(); return; }
    if (gOn) {
      gOff();
      if (k === "g") { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }
      else if (GO[k]) { e.preventDefault(); go(root + GO[k]); }
      return;
    }
    if (e.key === "/") { e.preventDefault(); openPalette(); }
    else if (e.key === "?") { e.preventDefault(); openHelp(); }
    else if (k === "g") {
      gOn = true;
      toast(`<kbd>G</kbd><span class="ak-then">then</span><kbd>H</kbd> Home<kbd>W</kbd> Work <kbd>R</kbd> Record <kbd>A</kbd> About <kbd>C</kbd> Colophon`, 1600);
      gT = setTimeout(() => { gOn = false; }, 1600);
    }
    else if (k === "j") { e.preventDefault(); stepSection(1); }
    else if (k === "k") { e.preventDefault(); stepSection(-1); }
    else if (k === "t") { e.preventDefault(); AK.toggleTheme(); }
    else if (k === "c") { e.preventDefault(); copyEmail(); }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ak-open]");
    if (!b) return;
    e.preventDefault();
    if (b.dataset.akOpen === "help") openHelp(); else openPalette();
  });

  /* ---------- 6. Figure sources ----------
     <b data-prov="Where the number comes from" data-prov-href="record.html#x" data-prov-link="Read the entry">3.99</b>
     Hover, focus or tap shows the source; Enter follows the link. */
  // Figure tiles with source slips (peel.js, home §05) are left to the slips, whichever script runs first.
  const slipped = (t) => AK.peel && t.closest(".figs .fig");
  const provEls = [...document.querySelectorAll("[data-prov]")].filter((t) => !slipped(t));
  let prov = null, provFor = null, provShowT = 0, provHideT = 0;
  function hideProv() {
    clearTimeout(provShowT); clearTimeout(provHideT);
    if (!prov || !provFor) return;
    prov.classList.remove("show");
    provFor.classList.remove("is-open");
    provFor = null;
  }
  if (provEls.length) {
    const descs = el(`<div hidden></div>`);
    body.append(descs);
    prov = el(`<div class="ak-prov" role="presentation"><span class="label">Where this number comes from</span><p class="ak-prov-p"></p><a class="ak-prov-a link-u"></a><i class="ak-prov-tip" aria-hidden="true"></i></div>`);
    body.append(prov);
    const pP = prov.querySelector(".ak-prov-p"), pA = prov.querySelector(".ak-prov-a"), tip = prov.querySelector(".ak-prov-tip");
    const hrefOf = (t) => {
      const h = t.dataset.provHref;
      return h ? (/^(https?:|mailto:)/.test(h) ? h : root + h) : "";
    };
    const show = (t) => {
      if (slipped(t)) return;
      clearTimeout(provHideT);
      if (provFor === t) return;
      if (provFor) provFor.classList.remove("is-open");
      provFor = t;
      t.classList.add("is-open");
      pP.textContent = t.dataset.prov;
      const href = hrefOf(t);
      pA.hidden = !href;
      if (href) {
        pA.href = href;
        pA.innerHTML = esc(t.dataset.provLink || "See it in context") + ' <span aria-hidden="true">' + (/\.pdf$/.test(href) ? "↗" : "→") + "</span>";
        if (/\.pdf$/.test(href)) { pA.target = "_blank"; pA.rel = "noopener noreferrer"; } else { pA.removeAttribute("target"); pA.removeAttribute("rel"); }
      }
      // Place above the figure, flip below if there is no room, keep inside the viewport; the tip tracks the figure.
      prov.classList.remove("show", "below");
      const r = t.getBoundingClientRect(), w = prov.offsetWidth, h = prov.offsetHeight, m = 12;
      const below = r.top - h - 14 < 72;
      const x = Math.min(innerWidth - w - m, Math.max(m, r.left + r.width / 2 - w / 2));
      const y = below ? r.bottom + 12 : r.top - h - 12;
      prov.style.left = x + "px"; prov.style.top = y + "px";
      const tx = Math.min(w - 18, Math.max(18, r.left + r.width / 2 - x));
      tip.style.left = tx + "px";
      prov.style.transformOrigin = `${tx}px ${below ? "0%" : "100%"}`;
      prov.classList.toggle("below", below);
      void prov.offsetWidth;
      prov.classList.add("show");
    };
    const later = () => { clearTimeout(provShowT); clearTimeout(provHideT); provHideT = setTimeout(hideProv, 220); };
    provEls.forEach((t, i) => {
      t.classList.add("ak-prov-t");
      if (!t.matches("a, button") && !t.hasAttribute("tabindex")) t.tabIndex = 0;
      const d = el(`<span id="ak-prov-d${i}"></span>`);
      d.textContent = "Source: " + t.dataset.prov + (t.dataset.provHref ? " Press Enter to see it in context." : "");
      descs.append(d);
      t.setAttribute("aria-describedby", ((t.getAttribute("aria-describedby") || "") + " " + d.id).trim());
      t.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(provHideT); clearTimeout(provShowT); provShowT = setTimeout(() => show(t), provFor ? 0 : 140); } });
      t.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") later(); });
      t.addEventListener("focus", () => { if (t.matches(":focus-visible")) show(t); });
      t.addEventListener("blur", later);
      t.addEventListener("click", (e) => { if (e.detail === 0) return; if (provFor === t && !matchMedia("(hover: hover)").matches) hideProv(); else show(t); });
      t.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !t.matches("a, button")) { const h = hrefOf(t); if (h) { e.preventDefault(); go(h, /\.pdf$/.test(h)); } }
        else if (e.key === "Escape" && provFor) { e.stopPropagation(); hideProv(); }
      });
    });
    prov.addEventListener("pointerenter", () => clearTimeout(provHideT));
    prov.addEventListener("pointerleave", later);
    addEventListener("scroll", () => { if (provFor) hideProv(); }, { passive: true });
    addEventListener("resize", hideProv);
    document.addEventListener("pointerdown", (e) => { if (provFor && !e.target.closest(".ak-prov, [data-prov]")) hideProv(); });
  }

  /* ---------- 7. Prefetch on intent ----------
     A page is fetched once the pointer rests on its link (or the link takes focus, or a finger lands on it),
     so the click that follows is already answered. Skipped on data-saver and slow connections. */
  const conn = navigator.connection;
  if (!(conn && (conn.saveData || /2g/.test(conn.effectiveType || "")))) {
    const done = new Set([location.pathname.replace(/\/$/, "/index.html")]);
    const prefetch = (a) => {
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      let u;
      try { u = new URL(a.href, location.href); } catch (e) { return; }
      const path = u.pathname.replace(/\/$/, "/index.html");
      if (u.origin !== location.origin || !/\.html$/.test(path) || done.has(path)) return;
      done.add(path);
      const l = document.createElement("link");
      l.rel = "prefetch"; l.href = u.origin + u.pathname; l.as = "document";
      document.head.append(l);
    };
    let pfT = 0;
    document.addEventListener("pointerover", (e) => {
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a || e.pointerType === "touch") return;
      clearTimeout(pfT);
      pfT = setTimeout(() => prefetch(a), 70);
    }, { passive: true });
    document.addEventListener("pointerout", (e) => { if (e.target.closest && e.target.closest("a[href]")) clearTimeout(pfT); }, { passive: true });
    document.addEventListener("touchstart", (e) => prefetch(e.target.closest && e.target.closest("a[href]")), { passive: true });
    document.addEventListener("focusin", (e) => prefetch(e.target.closest && e.target.closest("a[href]")));
  }

  /* ---------- 8. Live facts about this visit ----------
     Measured in this browser, on this load: nothing is hard-coded. */
  const fmtBytes = (b) => (b >= 1048576 ? (b / 1048576).toFixed(2) + " MB" : b >= 1024 ? Math.round(b / 1024) + " kB" : b + " B");
  const fmtMs = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : Math.round(ms) + " ms");
  const fmtDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const vitals = () => {
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const size = (r) => r.encodedBodySize || r.decodedBodySize || 0; // a revalidated cache hit reports no encoded size
    const files = (nav ? [nav] : []).concat(res).map((r) => {
      let name = r.name, host = "";
      try { const u = new URL(r.name); host = u.host === location.host ? "" : u.host; name = u.pathname.split("/").pop() || "index.html"; } catch (e) {}
      return { name, host, bytes: size(r), ms: r.duration, type: r.initiatorType === "navigation" ? "document" : r.initiatorType, cached: r.transferSize === 0 && r.encodedBodySize > 0 };
    });
    const lm = new Date(document.lastModified);
    const lmOk = !isNaN(lm) && Date.now() - lm.getTime() > 5000; // no Last-Modified header → browsers report "now"
    return {
      requests: files.length,
      bytes: files.reduce((s, f) => s + f.bytes, 0),
      unmeasured: files.filter((f) => !f.bytes).length,
      ready: nav ? nav.domContentLoadedEventEnd : 0,
      load: nav ? nav.loadEventEnd : 0,
      ttfb: nav ? nav.responseStart : 0,
      nodes: document.getElementsByTagName("*").length,
      changed: lmOk ? lm : null,
      files,
    };
  };
  const paintVitals = () => {
    const out = document.querySelector("[data-ak-vitals]");
    if (!out) return;
    const v = vitals();
    if (!v.requests || !v.ready) return;
    // Each fact is a button: requests and weight open the colophon's file list, "ready in" replays the load
    // along the rule above, "last changed" opens the footer's change slip.
    const files = AK.page === "colophon" ? "#visit-h" : `${root}colophon.html#visit-h`;
    out.innerHTML = `<span class="sv-bar" aria-hidden="true"><i></i></span><span>This page, this visit</span>` +
      `<a class="sv-b" href="${files}" title="See every file in the colophon"><b>${v.requests}</b> requests</a>` +
      `<a class="sv-b" href="${files}" title="See what weighed what in the colophon"><b>${fmtBytes(v.bytes)}</b></a>` +
      `<button type="button" class="sv-b" data-sv="ready" title="Replay the load">ready in <b class="sv-ready">${fmtMs(v.ready)}</b></button>` +
      (v.changed ? `<button type="button" class="sv-b" data-sv="updated" title="The latest change to the site">last changed <b>${fmtDate(v.changed)}</b></button>` : "") +
      (AK.page === "colophon" ? "" : `<span><a class="link-u" href="${root}colophon.html">How it’s made →</a></span>`);
    out.hidden = false;
    const bar = out.querySelector(".sv-bar"), fill = bar.querySelector("i"), readyB = out.querySelector(".sv-ready");
    let replayT = 0, raf = 0;
    out.querySelector('[data-sv="ready"]').addEventListener("click", () => {
      clearTimeout(replayT); cancelAnimationFrame(raf);
      const total = v.ready, dur = reduce ? 0 : Math.min(2400, Math.max(600, total)), t0 = performance.now();
      bar.classList.add("on");
      const end = () => { fill.style.setProperty("--sv-k", "1"); readyB.textContent = fmtMs(total); replayT = setTimeout(() => bar.classList.remove("on"), 1600); };
      if (!dur || document.hidden) { end(); return; }
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / dur);
        fill.style.setProperty("--sv-k", k.toFixed(4));
        readyB.textContent = fmtMs(total * k);
        if (k < 1) raf = requestAnimationFrame(step); else end();
      };
      fill.style.setProperty("--sv-k", "0"); readyB.textContent = fmtMs(0);
      raf = requestAnimationFrame(step);
      replayT = setTimeout(() => { cancelAnimationFrame(raf); end(); }, dur + 200); // lands even if frames stall
    });
    const upd = out.querySelector('[data-sv="updated"]');
    if (upd) upd.addEventListener("click", (e) => {
      const stamp = document.querySelector(".site-footer .ak-stamp-b");
      if (stamp) { e.stopPropagation(); stamp.click(); if (e.detail === 0) stamp.focus(); } else go(root + "colophon.html#change-h");
    });
    dispatchEvent(new CustomEvent("ak:vitals", { detail: v }));
  };
  if (document.readyState === "complete") setTimeout(paintVitals, 300);
  else addEventListener("load", () => setTimeout(paintVitals, 300));

  /* ---------- 9. Print preparation ----------
     (The nav highlight that used to live here is now the sliding indicator in detail.js, which also rests on the current page.) */
  // Paper has no scroll position: show everything that was waiting to be scrolled into view.
  addEventListener("beforeprint", () => { hideProv(); hideToast(); if (AK.revealAll) AK.revealAll(); });

  // The same shortcuts as things to press (the colophon draws them as keys): what each one does, done on a press.
  const RUN = {
    "Search pages, projects and figures": () => openPalette(), "Same thing, one key": () => openPalette(), "This sheet": () => openHelp(),
    Home: () => go(root + GO.h), Work: () => go(root + GO.w), Record: () => go(root + GO.r), About: () => go(root + GO.a), Colophon: () => go(root + GO.c),
    "Top of the page": () => (AK.detail && AK.detail.toTop ? AK.detail.toTop() : scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })),
    "Next section": () => stepSection(1), "Previous section": () => stepSection(-1), "Light or dark theme": () => AK.toggleTheme(),
    "Copy my email address": () => copyEmail(),
    "Close whatever is open": () => { if (document.querySelector("dialog[open]")) document.querySelector("dialog[open]").close(); else toast("Nothing is open just now. Esc closes any slip, sheet or search.", 2600); },
  };
  const shortcuts = KEYS.map(([group, rows]) => ({ group, rows: rows.map(([keys, what]) => ({ keys, what, run: RUN[what] || null })) }));

  AK.craft = { toast, copy, copyEmail, openPalette, openHelp, vitals, fmtBytes, fmtMs, fmtDate, sections, go, shortcuts };
})();
