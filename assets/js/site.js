/* =========================================================
   Abhay Kumar — shared site runtime
   Injects the header, footer, curtain and "next chapter" block
   from one source so every page stays in sync, and provides
   the motion primitives pages build on (reveal, split, count,
   scroll scenes, page transitions).
   Exposes window.AK for page scripts.
   ========================================================= */
(() => {
  const doc = document.documentElement;
  const body = document.body;
  const root = body.dataset.root || "";             // "" at top level, "../" inside /work/
  const page = body.dataset.page || "home";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Reading order of the site. "Next chapter" links follow this sequence.
  const PAGES = [
    { id: "home",   n: "01", label: "Home",   title: "Home",         href: "index.html",      sub: "Where it starts" },
    { id: "work",   n: "02", label: "Work",   title: "Selected Work",   href: "work/index.html", sub: "Questions I tested, and what I built to answer them" },
    { id: "record", n: "03", label: "Record", title: "The Record",      href: "record.html",     sub: "Experience, leadership and service, in order" },
    { id: "about",  n: "04", label: "About",  title: "About & Contact", href: "about.html",      sub: "Who I am, and how to ask me anything" },
  ];
  const CASES = [
    { id: "sentiment", n: "02.1", title: "Reading the News", href: "work/sentiment.html", sub: "Does sentiment predict the S&P 500? We tested it, and it lost." },
    { id: "agents",    n: "02.2", title: "Agents at Market", href: "work/agents.html",    sub: "Can AI agents stand in for people in an experiment?" },
  ];
  const RESUME = root + "assets/docs/Abhay_Kumar_Resume.pdf";
  const EMAIL = "codeabhay3@gmail.com";
  const LINKEDIN = "https://www.linkedin.com/in/abhay-kumar2501/";

  const REPO = "abhay-kumar-2501/abhay-kumar-2501.github.io";
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // fetch + JSON with a timeout, for the site's own data files: rejects (never hangs) on a stalled connection,
  // an HTTP error or a body that isn't JSON, so every caller's .catch shows its fallback.
  const json = (url, ms = 12000) => {
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
    return fetch(url, ctl ? { signal: ctl.signal } : undefined)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
      .finally(() => clearTimeout(t));
  };

  /* ---------- Spring ----------
     A real damped spring (semi-implicit Euler, 4 ms substeps), so motion keeps its velocity when the
     target changes mid-flight. spring(fn, { stiffness, damping, from, precision }) → { set(target, snap) }.
     With reduced motion it snaps. */
  const spring = (fn, o = {}) => {
    const k = o.stiffness || 210, c = o.damping || 24, eps = o.precision || 0.05;
    let x = o.from || 0, v = 0, target = x, raf = 0, last = 0;
    const step = (now) => {
      let dt = Math.min(0.064, (now - last) / 1000); last = now;
      while (dt > 0) { const h = Math.min(dt, 0.004); v += (-k * (x - target) - c * v) * h; x += v * h; dt -= h; }
      if (Math.abs(v) < eps * 4 && Math.abs(x - target) < eps) { x = target; v = 0; raf = 0; fn(x, 0); return; }
      fn(x, v);
      raf = requestAnimationFrame(step);
    };
    return {
      set(t, snap) {
        target = t;
        if (reduce || snap || document.hidden) { cancelAnimationFrame(raf); raf = 0; x = t; v = 0; fn(x, 0); return; }
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
      },
      get value() { return x; },
    };
  };

  /* ---------- Skip link ---------- */
  const mainEl = document.querySelector("main");
  let skip = null;
  if (mainEl) {
    if (!mainEl.id) mainEl.id = "main";
    mainEl.tabIndex = -1;
    skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = "#" + mainEl.id;
    skip.textContent = "Skip to content";
    skip.addEventListener("click", (e) => { e.preventDefault(); mainEl.focus({ preventScroll: true }); mainEl.scrollIntoView(); });
  }

  /* ---------- Header ---------- */
  const navGroup = page === "case" ? "work" : page;
  const header = document.createElement("header");
  header.className = "site-header";
  header.innerHTML = `
    <div class="wrap">
      <a class="brand" href="${root}index.html" aria-label="Abhay Kumar — home">
        <span class="brand-mark">AK</span><span class="brand-name">Abhay Kumar</span>
      </a>
      <button class="menu-btn" aria-expanded="false" aria-controls="site-nav">Menu</button>
      <nav class="nav" id="site-nav" aria-label="Primary">
        ${PAGES.map(p => `<a href="${root}${p.href}" ${p.id === navGroup ? 'aria-current="page"' : ""}><span class="n">${p.n}</span>${p.label}</a>`).join("")}
        <button class="kbtn" type="button" data-ak-open="palette" aria-haspopup="dialog" aria-label="Search the site" title="Search · ${isMac ? "⌘K" : "Ctrl K"}">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5 14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
          <span class="kbtn-t">Search</span><kbd aria-hidden="true">${isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
        <button class="kbtn kbtn-help" type="button" data-ak-open="help" aria-haspopup="dialog" aria-label="Keyboard shortcuts" title="Keyboard shortcuts · ?">
          <kbd aria-hidden="true">?</kbd><span class="kbtn-t">Keyboard shortcuts</span>
        </button>
        <a class="btn" href="${RESUME}" target="_blank" rel="noopener noreferrer" data-no-curtain>Résumé <span class="arr">↗</span></a>
        <button class="theme-toggle" type="button" aria-label="Dark theme" aria-pressed="false" title="Light or dark: click, or slide the knob">
          <span class="tt-track" aria-hidden="true">
            <svg class="tt-ico tt-sun" viewBox="0 0 12 12"><circle cx="6" cy="6" r="2.2"/><path d="M6 .8v1.4M6 9.8v1.4M.8 6h1.4M9.8 6h1.4M2.3 2.3l1 1M8.7 8.7l1 1M2.3 9.7l1-1M8.7 3.3l1-1"/></svg>
            <svg class="tt-ico tt-moon" viewBox="0 0 12 12"><path d="M9.6 7.6A4.2 4.2 0 0 1 4.4 2.4a4.2 4.2 0 1 0 5.2 5.2z"/></svg>
            <span class="tt-knob"></span>
          </span>
        </button>
      </nav>
    </div>`;
  body.prepend(header);

  const progress = document.createElement("div");
  progress.className = "progress";
  progress.innerHTML = "<i></i>";
  body.prepend(progress);

  /* ---------- Next chapter + footer ---------- */
  const main = document.querySelector("main");
  let next = null;
  if (body.dataset.next) {
    next = [...PAGES, ...CASES].find(p => p.id === body.dataset.next);
  } else {
    const i = PAGES.findIndex(p => p.id === page);
    next = PAGES[(i + 1) % PAGES.length];
  }
  if (next && main && !body.hasAttribute("data-no-next")) {
    const isLoop = next.id === "home";
    const a = document.createElement("a");
    a.className = "next wrap";
    a.href = root + next.href;
    a.innerHTML = `
      <div class="label"><span>${isLoop ? "Back to the beginning" : "Next page"}</span><span>${next.n}</span></div>
      <div class="h1"><span>${next.title}</span><span class="arr">→</span></div>
      <div class="sub">${next.sub}</div>`;
    main.after(a);
  }

  if (page === "case" && main) {
    const i = CASES.findIndex(c => location.pathname.endsWith("/" + c.href));
    if (i > -1) {
      // The "Next chapter" block already points forward, so the pager only looks back.
      const prev = i > 0 ? CASES[i - 1] : null;
      const pager = document.createElement("nav");
      pager.className = "case-pager wrap";
      pager.setAttribute("aria-label", "Case studies");
      pager.innerHTML = (prev
        ? `<a class="pv" href="${root}${prev.href}"><span class="label">← Previous case · ${prev.n}</span><span class="t">${prev.title}</span></a>`
        : `<span></span>`) +
        `<a class="all link-u" href="${root}work/index.html">All work →</a>`;
      main.after(pager);
    }
  }

  const footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML = `
    <div class="wrap">
      <span class="mono"><button class="ak-top-b" type="button" title="Back to the top of the page">© ${new Date().getFullYear()} Abhay Kumar · University Park, PA</button></span>
      <nav aria-label="Footer">
        <a href="mailto:${EMAIL}" data-no-curtain>Email me a question</a>
        <a href="${LINKEDIN}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href="${RESUME}" target="_blank" rel="noopener noreferrer">Résumé (PDF)</a>
        <a href="${root}colophon.html" ${page === "colophon" ? 'aria-current="page"' : ""}>Colophon</a>
      </nav>
      <p class="ak-touch-line"><button class="ak-showme" type="button"><span class="ak-showme-t"><b class="ak-showme-n">Some</b> things on this page respond</span><span class="ak-showme-sep" aria-hidden="true">·</span><span class="ak-showme-go">Show me</span></button><span class="ak-showme-say sr-only" role="status" aria-live="polite"></span></p>
      <p class="site-vitals mono" data-ak-vitals hidden></p>
      <button class="ak-rope" type="button" aria-label="Back to the top of the page" title="Pull the cord, or click it, to go back to the top">
        <svg class="ak-rope-svg" width="44" height="160" viewBox="0 0 44 160" aria-hidden="true"><path class="ak-rope-cord" d="M22 0 L22 34"/></svg>
        <span class="ak-rope-bead" aria-hidden="true"></span>
        <span class="ak-rope-t" aria-hidden="true">Top</span>
      </button>
    </div>`;
  (document.querySelector(".next") || main || body.lastElementChild).after(footer);
  // Printed pages get a letterhead instead of the header (print.css shows it; hidden on screen).
  const ph = document.createElement("div");
  ph.className = "print-head";
  ph.innerHTML = `<p class="ph-name">Abhay Kumar</p>
    <p class="ph-line">B.S. Finance + B.S. Economics · Penn State · Class of ’28 · GPA 3.99 / 4.00</p>
    <p class="ph-line">${EMAIL} · linkedin.com/in/abhay-kumar2501 · abhay-kumar.com</p>`;
  body.prepend(ph);
  if (skip) body.prepend(skip); // first stop in the tab order
  // Craft layer (command palette, shortcuts, figure sources, prefetch) and the print sheet.
  [["craft.css?v=3", ""], ["bui.css?v=1", ""], ["print.css?v=5", "print"]].forEach(([f, media]) => {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = root + "assets/css/" + f;
    if (media) { l.media = media; l.id = "ak-print-css"; }
    document.head.append(l);
  });
  // craft.js; fidget.js (the throwable ticker); peel.js (source slips) only where there are figure tiles.
  // fidget.js and peel.js add their own stylesheets.
  // The live dialog (and the click delegate that routes tool links into it) belongs on every page, because the palette
  // and any tool link can open it. Pages that don't load it themselves get it here.
  if (!document.querySelector('script[src*="live-dialog"]')) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = root + "assets/css/live-dialog.css?v=3";
    document.head.append(l);
    const sc = document.createElement("script");
    sc.src = root + "assets/js/live-dialog.js?v=10";
    sc.defer = true;
    body.append(sc);
  }
  // detail.js (the tactile layer: magnets, tilt, scrubbable figures, the reading rail, § slips, citations) everywhere.
  [["craft.js?v=10", true], ["fidget.js?v=2", true], ["peel.js?v=2", !!document.querySelector(".figs .fig [data-prov]")], ["detail.js?v=12", true]].forEach(([f, on]) => {
    if (!on) return;
    const sc = document.createElement("script");
    sc.src = root + "assets/js/" + f;
    sc.defer = true;
    body.append(sc);
  });

  /* ---------- Curtain (page transitions) ---------- */
  const curtain = document.createElement("div");
  curtain.className = "curtain";
  curtain.setAttribute("aria-hidden", "true");
  curtain.innerHTML = `<div class="curtain-title"><span class="n"></span><span class="t"></span></div>
    <svg class="curtain-line" viewBox="0 0 1000 80" preserveAspectRatio="none"><path d="M0 60 L120 52 L200 58 L300 40 L380 46 L470 30 L560 36 L640 22 L730 28 L820 14 L900 18 L1000 6" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
  body.append(curtain);
  const setCurtain = (n, t) => { curtain.querySelector(".n").textContent = n || ""; curtain.querySelector(".t").textContent = t || ""; };

  // Arriving from an internal link: the inline head script added .is-entering.
  try {
    const stored = JSON.parse(sessionStorage.getItem("ak-t") || "null");
    sessionStorage.removeItem("ak-t");
    if (stored) setCurtain(stored.n, stored.t);
  } catch (e) {}
  let lifted = false;
  const lift = () => {
    if (lifted) return;
    lifted = true;
    if (!doc.classList.contains("is-entering")) return;
    curtain.classList.add("out");
    // Timers, not rAF: rAF can stall in background tabs and leave the page covered.
    setTimeout(() => doc.classList.remove("is-entering"), 20);
    setTimeout(() => curtain.classList.remove("out"), 1200);
  };
  setTimeout(lift, 1000); // safety net if fonts never settle

  const describe = (url) => {
    const path = url.pathname.replace(/\/$/, "/index.html");
    const all = [...PAGES, ...CASES].sort((a, b) => b.href.length - a.href.length); // most specific first
    const hit = all.find(p => path.endsWith("/" + p.href)) || (path === "/" ? PAGES[0] : null);
    return hit ? { n: hit.n, t: hit.title } : { n: "", t: "" };
  };

  // Browsers with cross-document View Transitions (base.css opts in) animate the navigation themselves;
  // the curtain is the fallback for the rest.
  const nativeVT = "CSSViewTransitionRule" in window;
  // A skipped transition (hidden tab, interrupted load) rejects its promises; that is not an error worth logging.
  ["pagereveal", "pageswap"].forEach((type) => addEventListener(type, (e) => {
    const t = e.viewTransition;
    if (t) [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
  }));
  // Direction between pages: moving along the reading order slides the page in from the right, moving back
  // slides it in from the left, anything else just fades. The leaving page decides (it knows both addresses)
  // and leaves a note in sessionStorage; the arriving page's inline head script turns it into html[data-vt]
  // before its first frame, which is what base.css keys the animation on.
  const ORDER = ["index.html", "work/index.html", "work/sentiment.html", "work/agents.html", "record.html", "about.html", "colophon.html"];
  const rank = (href) => {
    try {
      const p = new URL(href, location.href).pathname.replace(/\/$/, "/index.html");
      const hit = [...ORDER].sort((a, b) => b.length - a.length).find((h) => p.endsWith("/" + h));
      return hit ? ORDER.indexOf(hit) : -1;
    } catch (e) { return -1; }
  };
  addEventListener("pageswap", (e) => {
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    const a = rank(location.href), b = rank(e.activation.entry.url);
    const dir = a < 0 || b < 0 || a === b ? "side" : b > a ? "fwd" : "back";
    try { sessionStorage.setItem("ak-vt", dir); } catch (err) {}
  });
  if (doc.dataset.vt) setTimeout(() => { delete doc.dataset.vt; }, 1400);
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || reduce || nativeVT) return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-curtain")) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(pdf|png|jpg|zip)$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    // The page you are already on ("Home" while on Home): no curtain and no reload, just back to the top.
    if (url.pathname === location.pathname && url.search === location.search) {
      closeMenu();
      scrollTo({ top: 0, behavior: "instant" });
      if (mainEl) mainEl.focus({ preventScroll: true });
      return;
    }
    const d = describe(url);
    setCurtain(d.n, d.t);
    try { sessionStorage.setItem("ak-t", JSON.stringify(d)); } catch (err) {}
    closeMenu();
    curtain.classList.remove("out");
    curtain.classList.add("in");
    setTimeout(() => { location.href = url.href; }, 420);
  });
  addEventListener("pageshow", (e) => { if (e.persisted) { curtain.classList.remove("in", "out"); doc.classList.remove("is-entering"); } });

  /* ---------- Header behaviour, progress, menu, theme ---------- */
  let lastY = scrollY;
  const menuBtn = header.querySelector(".menu-btn");
  // The phone menu covers the page, so while it is open everything behind it is inert: Tab stays among the
  // menu's own links and buttons (and the brand and the Close button above them). Escape closes it and
  // puts focus back on the button.
  let inerted = [];
  const setInert = (on) => {
    inerted.forEach((el) => { el.inert = false; });
    inerted = [];
    if (!on) return;
    [...body.children].forEach((el) => {
      if (el === header || el.inert || el.matches("script, style, link, .curtain, dialog")) return;
      el.inert = true; inerted.push(el);
    });
  };
  menuBtn.addEventListener("click", () => {
    const open = body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.textContent = open ? "Close" : "Menu";
    setInert(open);
  });
  const closeMenu = () => {
    if (!body.classList.contains("menu-open")) return false;
    body.classList.remove("menu-open");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.textContent = "Menu";
    setInert(false);
    return true;
  };
  addEventListener("keydown", (e) => { if (e.key === "Escape" && closeMenu()) menuBtn.focus(); });
  // Widened past the phone layout with the menu open: the menu is gone, so the page comes back.
  const phoneMenu = matchMedia("(max-width: 860px)");
  const onPhoneMenu = () => { if (!phoneMenu.matches) closeMenu(); };
  if (phoneMenu.addEventListener) phoneMenu.addEventListener("change", onPhoneMenu); else if (phoneMenu.addListener) phoneMenu.addListener(onPhoneMenu);
  const themeBtn = header.querySelector(".theme-toggle");
  themeBtn.setAttribute("aria-pressed", doc.dataset.theme === "dark");
  // The new theme opens as an iris from wherever it was asked for (View Transitions; plain swap otherwise).
  // `from` is an element (the iris opens from its centre) or a point { x, y } in viewport pixels.
  let switching = false;
  const toggleTheme = (from) => {
    const nextTheme = (doc.dataset.theme || "light") === "dark" ? "light" : "dark";
    const apply = () => {
      doc.dataset.theme = nextTheme;
      try { localStorage.setItem("ak-theme-2", nextTheme); } catch (e) {}
      themeBtn.setAttribute("aria-pressed", nextTheme === "dark");
      dispatchEvent(new CustomEvent("ak:theme", { detail: nextTheme }));
      themeColor();
    };
    // Reduced motion, no API, a hidden tab, or a switch already running (a second click mid-iris): swap at once.
    if (reduce || !document.startViewTransition || document.hidden || switching) { apply(); return nextTheme; }
    let x, y;
    if (from && typeof from.x === "number" && typeof from.y === "number") { x = from.x; y = from.y; }
    else {
      const r = (from && from.getBoundingClientRect && from.getBoundingClientRect()) || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      x = r.left + r.width / 2; y = r.top + r.height / 2;
    }
    x = clamp(x, 0, innerWidth); y = clamp(y, 0, innerHeight);
    doc.style.setProperty("--tx", x + "px");
    doc.style.setProperty("--ty", y + "px");
    doc.style.setProperty("--tr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
    // .theme-switching takes the header and main out of the page-to-page transition, so only the root iris runs.
    doc.classList.add("theme-switching");
    switching = true;
    let t = 0;
    const done = () => { clearTimeout(t); switching = false; doc.classList.remove("theme-switching"); };
    try {
      const vt = document.startViewTransition(apply);
      [vt.ready, vt.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
      vt.finished.then(done, done);
    } catch (e) { apply(); done(); }
    t = setTimeout(done, 1500);
    return nextTheme;
  };
  // A pointer click opens the iris from the exact point pressed; a keyboard press from the switch's centre.
  themeBtn.addEventListener("click", (e) => toggleTheme(e.detail && e.clientX + e.clientY > 0 ? { x: e.clientX, y: e.clientY } : themeBtn));
  // The footer cord: detail.js gives it a spring and a pull. Without that layer it is still a plain "back to top".
  const rope = footer.querySelector(".ak-rope");
  if (rope) rope.addEventListener("click", () => { if (!doc.classList.contains("ak-detail")) { scrollTo({ top: 0 }); if (mainEl) mainEl.focus({ preventScroll: true }); } });
  // The copyright line is a button too: back to the top on the same spring as the cord.
  const topB = footer.querySelector(".ak-top-b");
  if (topB) topB.addEventListener("click", (e) => {
    const D = window.AK && window.AK.detail;
    if (D && D.toTop && doc.classList.contains("ak-detail")) D.toTop({ focus: e.detail === 0 });
    else { scrollTo({ top: 0 }); if (mainEl && e.detail === 0) mainEl.focus({ preventScroll: true }); }
  });
  // Keep the browser chrome colour in step with the paper in either theme.
  const themeColor = () => {
    const m = document.querySelector('meta[name="theme-color"]');
    const c = getComputedStyle(doc).getPropertyValue("--paper").trim();
    if (m && c) m.setAttribute("content", c);
  };
  themeColor();

  /* ---------- Reveal + split + count ---------- */
  document.querySelectorAll("[data-split]").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.classList.add("split");
    el.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(" ");
  });

  let instant = false; // set while printing: counters land on their final value at once
  // Counted figures always land on their value: the count is driven by the clock, not by frames, a timer
  // finishes it if rAF stalls (a background tab, a hidden pane), and a hidden page gets the value at once.
  const counting = new Map(); // el → finish()
  const countUp = (el) => {
    const end = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.decimals || "0", 10);
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    const show = (v) => { el.textContent = pre + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; };
    if (!isFinite(end)) return;
    if (reduce || instant || document.hidden) { show(end); return; }
    const dur = 1600, t0 = performance.now();
    let done = false, safety = 0;
    const finish = () => { if (done) return; done = true; clearTimeout(safety); counting.delete(el); show(end); };
    const step = () => {
      if (done) return;
      const k = instant ? 1 : clamp((performance.now() - t0) / dur);
      if (k >= 1) { finish(); return; }
      show(end * (1 - Math.pow(1 - k, 4)));
      requestAnimationFrame(step);
    };
    counting.set(el, finish);
    safety = setTimeout(finish, dur + 150);
    requestAnimationFrame(step);
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) [...counting.values()].forEach((f) => f()); });

  const pending = new Set();
  const reveal = (el) => {
    if (!pending.has(el)) return;
    pending.delete(el);
    el.classList.add("in");
    if (el.dataset.count !== undefined) countUp(el);
    el.dispatchEvent(new CustomEvent("ak:in"));
    io.unobserve(el);
  };
  // No IntersectionObserver (very old browsers): the timer-driven sweep below reveals things as they scroll in.
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) reveal(en.target); });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.01 }) : { observe() {}, unobserve() {} };
  const observe = (scope = document) => scope.querySelectorAll("[data-reveal], .split, [data-count], [data-observe]").forEach((el) => { pending.add(el); io.observe(el); });
  // The first screen is never left blank: whatever starts in view is marked .ak-fold, which base.css reveals quickly
  // (the name and the line under it within 300 ms) and forces visible at 1 s by a CSS animation, even with no JS frame.
  if (!/^#./.test(location.hash)) document.querySelectorAll("[data-reveal], .split").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > -1) el.classList.add("ak-fold");
  });
  observe();
  // Safety net: if the observer or rAF stalls (background tab, hidden pane), anything at or above the
  // viewport becomes visible after 1 s, and from then on a plain timer-driven scroll check keeps up.
  const sweep = () => pending.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) reveal(el); });
  let sweepT = 0;
  setTimeout(() => {
    sweep();
    addEventListener("scroll", () => { clearTimeout(sweepT); sweepT = setTimeout(sweep, 400); }, { passive: true });
  }, 1000);

  /* ---------- Scroll scenes ----------
     <section data-scene style="height:300vh"><div class="sticky">…</div></section>
     JS writes --p (0→1) while the section scrolls past, and calls listeners. */
  const scenes = [...document.querySelectorAll("[data-scene]")].map((el) => ({ el, fns: [], p: -1 }));
  const onScene = (el, fn) => { const s = scenes.find((x) => x.el === el); if (s) { s.fns.push(fn); s.p = -1; request(); } };

  let ticking = false;
  const frame = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    const max = doc.scrollHeight - vh;
    progress.style.setProperty("--read", max > 0 ? (y / max).toFixed(4) : 0);
    header.classList.toggle("is-solid", y > 8);
    lastY = y;
    scenes.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      const p = clamp(-r.top / span);
      if (Math.abs(p - s.p) < 0.0005) return;
      s.p = p;
      s.el.style.setProperty("--p", p.toFixed(4));
      s.fns.forEach((fn) => fn(p, s.el));
    });
  };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { scenes.forEach((s) => (s.p = -1)); request(); });

  /* ---------- Ticker: duplicate content for seamless loop ---------- */
  document.querySelectorAll(".ticker-track").forEach((t) => { t.innerHTML += t.innerHTML; });

  // AK.register(el, label): "this responds to the visitor". Queued until detail.js (AK.detail.register) is up,
  // so a page script can call it at any time; the footer's "N things on this page respond" counts it.
  const touchQ = [];
  const register = (el, label) => {
    const D = window.AK && window.AK.detail;
    if (D && D.register) return D.register(el, label);
    touchQ.push([el, label]);
    return el;
  };

  window.AK = { clamp, lerp, json, onScene, observe, reduce, root, page, EMAIL, LINKEDIN, RESUME, REPO, PAGES, CASES, spring, toggleTheme, closeMenu, isMac, nativeVT,
    register, _touchQ: touchQ,
    // Print, and anything else that needs the page whole: reveal everything and settle every counter on its value.
    revealAll: () => {
      instant = true;
      [...pending].forEach(reveal);
      document.querySelectorAll("[data-count]").forEach((el) => {
        el.textContent = (el.dataset.prefix || "") + parseFloat(el.dataset.count).toFixed(parseInt(el.dataset.decimals || "0", 10)) + (el.dataset.suffix || "");
      });
      setTimeout(() => { instant = false; }, 4000);
    },
    css: (name) => getComputedStyle(doc).getPropertyValue(name).trim() };

  const start = () => { lift(); try { frame(); } catch (e) { console.error(e); } };
  if (document.fonts && document.fonts.ready) {
    // Never wait long for the fonts: the curtain lifts within 250 ms whatever they are doing.
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 250))]).then(start);
  } else start();
})();
