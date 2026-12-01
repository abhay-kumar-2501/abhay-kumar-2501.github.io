/* =========================================================
   03 — The Record
   The spine draws itself with scroll; entries post to the
   ledger as the line reaches them; filter chips dim entries.
   ========================================================= */
(() => {
  const AK = window.AK;
  const reduce = AK ? AK.reduce : matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // Résumé path comes from the shared runtime so it stays in sync.
  if (AK && AK.RESUME) document.querySelectorAll("[data-resume]").forEach((a) => (a.href = AK.RESUME));

  /* ---------- Peek / Site links on selected entries (JS-inserted; no dead buttons without JS) ---------- */
  const SITES = {
    "r-thon": { name: "Penn State THON", url: "https://thon.org/", peek: true },
    "r-agents": { name: "Smeal College of Business", url: "https://smeal.psu.edu/", peek: true },
    "r-dining": { name: "Penn State Auxiliary & Business Services", url: "https://liveon.psu.edu/university-park/dining" },
    "r-leap": { name: "Learning Edge Academic Program", url: "https://success.psu.edu/leap" },
  };
  Object.entries(SITES).forEach(([id, s]) => {
    const org = document.querySelector(`#${id} .entry-org`);
    if (!org) return;
    let el;
    if (s.peek && AK && AK.openLive) {
      el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-haspopup", "dialog");
      el.setAttribute("aria-label", `Peek at ${s.name} site`);
      el.addEventListener("click", () => AK.openLive({ title: s.name, url: s.url, openUrl: s.url, opener: el }));
      el.innerHTML = `Peek <span aria-hidden="true">↗</span>`;
    } else if (!s.peek) {
      el = document.createElement("a");
      el.href = s.url; el.target = "_blank"; el.rel = "noopener";
      el.setAttribute("aria-label", `${s.name} site (opens in a new tab)`);
      el.innerHTML = `Site <span aria-hidden="true">↗</span>`;
    } else return;
    el.className = "entry-site";
    el.dataset.noCurtain = "";
    org.append(" ", el);
  });

  // Entry bullets that point at a live tool get a Peek button of their own.
  document.querySelectorAll("li[data-peek-url]").forEach((li) => {
    if (!AK || !AK.openLive) return;
    const name = li.dataset.peekName, url = li.dataset.peekUrl;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "entry-site";
    el.dataset.noCurtain = "";
    el.setAttribute("aria-haspopup", "dialog");
    el.setAttribute("aria-label", `Peek at ${name}`);
    el.innerHTML = `Peek <span aria-hidden="true">↗</span>`;
    el.addEventListener("click", () => AK.openLive({ title: name, url, openUrl: li.dataset.peekOpen || url, note: li.dataset.peekNote || li.dataset.peekKind === "streamlit", opener: el }));
    li.append(" ", el);
  });

  const tl = document.querySelector(".tl");
  if (!tl) return;
  const body = tl.querySelector(".tl-body");
  const spine = tl.querySelector(".spine");
  const entries = [...tl.querySelectorAll(".entry")];
  const yearBox = tl.querySelector(".tl-year-num");
  let year = yearBox.textContent.trim();

  /* ---------- Sticky fiscal-year marker ---------- */
  const setYear = (y) => {
    if (y === year) return;
    year = y;
    const old = yearBox.querySelector("span:not(.leave)");
    const nu = document.createElement("span");
    nu.textContent = y;
    if (reduce) { yearBox.replaceChildren(nu); return; }
    nu.className = "enter";
    yearBox.append(nu);
    requestAnimationFrame(() => requestAnimationFrame(() => nu.classList.remove("enter")));
    if (old) { old.classList.add("leave"); setTimeout(() => old.remove(), 700); }
  };

  /* ---------- Spine geometry ---------- */
  let nodeY = [], H = 0;
  const measure = () => {
    H = spine.offsetHeight;
    nodeY = entries.map((e) => e.offsetTop + 7); // node centre, relative to the spine top (≈ body top)
  };

  const update = () => {
    const r = body.getBoundingClientRect();
    const reading = innerHeight * 0.62;                 // the "now" line in the viewport
    const fh = reduce ? H : clamp(reading - r.top, 0, H);
    spine.style.setProperty("--fill", (H ? fh / H : 0).toFixed(4));
    spine.style.setProperty("--fh", fh.toFixed(1) + "px");
    spine.classList.toggle("done", fh >= H - 1);

    let active = null, lastAny = null;
    entries.forEach((e, i) => {
      const on = fh >= nodeY[i] - 2;
      e.classList.toggle("is-reached", on);
      if (on) { lastAny = e; if (!e.classList.contains("is-dim")) active = e; }
    });
    active = active || lastAny;
    entries.forEach((e) => e.classList.toggle("is-active", e === active));
    setYear((active || entries[0]).dataset.year);
  };

  let ticking = false;
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };

  if (!reduce) tl.classList.add("js-tl");
  measure();
  update();
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { measure(); request(); });
  // Fonts / images can shift layout after load; re-measure once things settle.
  addEventListener("load", () => { measure(); request(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); request(); });
  if ("ResizeObserver" in window) new ResizeObserver(() => { measure(); request(); }).observe(body);

  /* ---------- Filter: category chips AND the timeline window (ak:range from trajectory.js) ---------- */
  const chips = [...document.querySelectorAll(".chip[data-filter]")];
  const status = document.querySelector(".filter-status");
  const periodV = document.getElementById("rec-period-v"), entriesV = document.getElementById("rec-entries-v");
  const periodText = periodV ? periodV.textContent : "", entriesText = entriesV ? entriesV.textContent : "";
  const now = new Date();
  const mon = (s) => (s === "present" ? now.getFullYear() * 12 + now.getMonth() : (+s.slice(0, 4)) * 12 + (+s.slice(5, 7)) - 1);
  const span = entries.map((e) => (e.dataset.from ? [mon(e.dataset.from), mon(e.dataset.to || e.dataset.from)] : null));
  let cat = "all", range = null;   // range: [from, to] in months, inclusive; null = whole period

  const inRange = (i) => !range || !span[i] || (span[i][0] <= range[1] && span[i][1] >= range[0]);
  const apply = () => {
    let n = 0;
    entries.forEach((e, i) => {
      const match = (cat === "all" || e.dataset.cat.split(" ").includes(cat)) && inRange(i);
      e.classList.toggle("is-dim", !match);
      if (match) n++;
      // Dimmed entries leave the tab order so keyboard users skip them.
      e.querySelectorAll("a, button").forEach((a) => (match ? a.removeAttribute("tabindex") : a.setAttribute("tabindex", "-1")));
    });
    // Chip counts follow the window.
    chips.forEach((c) => {
      const f = c.dataset.filter, fig = c.querySelector(".figure");
      if (fig) fig.textContent = entries.filter((e, i) => inRange(i) && (f === "all" || e.dataset.cat.split(" ").includes(f))).length;
    });
    if (status) status.textContent = `Showing ${n} of ${entries.length} entries${cat === "all" ? "" : " tagged " + cat}${range ? " in the chosen window" : ""}.`;
    update();
  };
  chips.forEach((chip) => chip.addEventListener("click", () => {
    cat = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    apply();
    arm();
  }));
  document.addEventListener("ak:range", (ev) => {
    const d = ev.detail || {};
    range = d.whole || !d.from ? null : [mon(d.from), mon(d.to)];
    if (periodV) periodV.textContent = range ? d.label : periodText;
    if (entriesV) entriesV.textContent = range ? String(entries.filter((e, i) => inRange(i)).length) : entriesText;
    apply();
    if (!resetting) arm();
  });

  /* ---------- Idle reset: a filter that someone walks away from drifts back to All ----------
     ~7s after the last interaction with the chips, the range control or the entries, the page returns to All
     through the same paths a click on All / "Whole period" uses. A thin accent line on the active chip drains
     meanwhile (CSS, keyed off data-idle). Hovering or focusing inside the filter area pauses it; scrolling the
     whole filter area out of view resets at once. */
  const IDLE = 7000;
  const filterEl = document.querySelector(".filter"), trajEl = document.querySelector(".traj"), wholeBtn = document.querySelector(".traj-whole");
  const allChip = chips.find((c) => c.dataset.filter === "all");
  const zones = [filterEl, trajEl, tl].filter(Boolean);
  const isFiltered = () => cat !== "all" || !!range;
  let timer = 0, resetting = false;
  const hover = new Set();
  const held = () => hover.size > 0 || zones.some((z) => z.contains(document.activeElement));
  const mark = (v) => {
    [filterEl, wholeBtn].forEach((el) => { if (el) { if (v) el.dataset.idle = v; else delete el.dataset.idle; } });
  };
  const stop = () => { clearTimeout(timer); timer = 0; mark(""); };
  const arm = () => {
    clearTimeout(timer); timer = 0;
    if (!isFiltered()) { mark(""); return; }
    mark("");
    if (filterEl) void filterEl.offsetWidth;          // restart the drain animation from full
    if (held()) { mark("paused"); return; }
    mark("run");
    timer = setTimeout(idleReset, IDLE);
  };
  const resetAll = (why) => {
    if (!isFiltered()) return;
    resetting = true;
    stop();
    if (range) document.dispatchEvent(new CustomEvent("ak:range-reset"));   // trajectory.js clears its brackets → ak:range
    if (range) { range = null; if (periodV) periodV.textContent = periodText; if (entriesV) entriesV.textContent = entriesText; }
    if (allChip) allChip.click(); else { cat = "all"; apply(); }            // same path as clicking All
    resetting = false;
    stop();
    if (status && why) status.textContent += " " + why;
  };
  const idleReset = () => { timer = 0; if (held()) { arm(); return; } resetAll("Filter reset to All after a pause."); };

  zones.forEach((z) => {
    ["pointerdown", "keydown", "input", "wheel"].forEach((t) => z.addEventListener(t, () => { if (isFiltered()) arm(); }, { passive: true }));
    z.addEventListener("pointerenter", (e) => { if (e.pointerType === "touch") return; hover.add(z); if (isFiltered()) arm(); });
    z.addEventListener("pointerleave", () => { hover.delete(z); if (isFiltered()) arm(); });
    z.addEventListener("focusin", () => { if (isFiltered()) arm(); });
    z.addEventListener("focusout", () => setTimeout(() => { if (isFiltered()) arm(); }, 0));
  });

  // Leaving the whole filter area (range control, chips, entries) behind resets immediately.
  if ("IntersectionObserver" in window && zones.length) {
    const seen = new Set(zones);
    const io = new IntersectionObserver((list) => {
      list.forEach((en) => { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
      if (!seen.size) resetAll("Filter reset to All.");
    });
    zones.forEach((z) => io.observe(z));
  }
})();
