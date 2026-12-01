/* =========================================================
   colophon.js — the "How it's made" page.
   Nothing here is hard-coded: file sizes and timings come from the Performance API,
   the last change from GitHub's public API (falling back to the page's Last-Modified),
   and contrast ratios from the colours actually on screen.
   ========================================================= */
(() => {
  const AK = window.AK;
  if (!AK) return;
  const doc = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtBytes = (b) => (b >= 1048576 ? (b / 1048576).toFixed(2) + " MB" : b >= 1024 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + " kB" : b + " B");
  const fmtMs = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(2) + " s" : Math.round(ms) + " ms");

  /* ---------- § 5.1 This visit ---------- */
  const KIND = { document: "Page", link: "Stylesheet", css: "Font or image", script: "Script", fetch: "Data", xmlhttprequest: "Data", img: "Image", other: "Other" };
  const paintVisit = (v) => {
    const set = (k, t) => { const n = $(`[data-v="${k}"]`); if (n) n.textContent = t; };
    set("requests", String(v.requests));
    set("bytes", fmtBytes(v.bytes));
    set("ready", fmtMs(v.ready));
    set("nodes", v.nodes.toLocaleString("en-US"));
    const max = Math.max(1, ...v.files.map((f) => f.bytes));
    const rows = v.files.slice().sort((a, b) => b.bytes - a.bytes).map((f) => {
      const kind = /\.woff2?$/.test(f.name) ? "Font" : /\.json$/.test(f.name) ? "Data" : /\.css$/.test(f.name) || /^css2?$/.test(f.name) ? "Stylesheet" : KIND[f.type] || "Other";
      const name = f.name.length > 34 ? f.name.slice(0, 16) + "…" + f.name.slice(-14) : f.name;
      return `<tr><th scope="row"><span class="col-fn">${esc(name)}</span>${f.host ? `<span class="col-host">${esc(f.host)}</span>` : ""}</th>
        <td>${kind}</td><td class="col-r figure">${f.bytes ? fmtBytes(f.bytes) : "n/a"}</td><td class="col-r figure">${fmtMs(f.ms)}</td>
        <td class="col-bar" aria-hidden="true"><i style="--w:${(f.bytes / max).toFixed(4)}"></i></td></tr>`;
    });
    $("#col-files").innerHTML = rows.join("");
    $("#col-unmeasured").textContent = v.unmeasured ? `${v.unmeasured} file${v.unmeasured === 1 ? "" : "s"} didn’t report a size (another site can withhold it), so the total is a floor.` : "";
    const hosts = [...new Set(v.files.map((f) => f.host).filter(Boolean))];
    // Say what each outside host was for; anything unrecognised is listed as-is rather than explained away.
    const why = (h) => (/^fonts\.(googleapis|gstatic)\.com$/.test(h) ? `${h} (the typefaces)` : h === "api.github.com" ? `${h} (the commit shown above, this page only)` : h);
    $("#col-third").textContent = (hosts.length ? `On this load: ${hosts.map(why).join(", ")}.` : "None on this load.") + " No analytics and no trackers.";
  };
  addEventListener("ak:vitals", (e) => paintVisit(e.detail));
  // craft.js normally sends the measurement; if it is late or missing, take our own once the page has loaded.
  const selfMeasure = () => setTimeout(() => { if ($('[data-v="requests"]').textContent === "—" && AK.craft) paintVisit(AK.craft.vitals()); }, 1200);
  if (document.readyState === "complete") selfMeasure(); else addEventListener("load", selfMeasure);

  // What this site keeps in the visitor's browser: read it rather than claim it.
  try {
    const keys = Object.keys(localStorage);
    const cookies = document.cookie ? document.cookie.split(";").length : 0;
    $("#col-store").textContent = (keys.length
      ? `${keys.length} item${keys.length === 1 ? "" : "s"} in local storage right now: ${keys.join(", ")}.`
      : "Nothing in local storage yet; your theme choice is saved if you make one.") +
      (cookies ? ` ${cookies} cookie${cookies === 1 ? "" : "s"}.` : " No cookies.");
  } catch (e) {}

  /* ---------- § 5.2 Last change ---------- */
  const ago = (d) => {
    const s = (Date.now() - d.getTime()) / 1000;
    const units = [[31536000, "year"], [2592000, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
    for (const [n, u] of units) if (s >= n) { const v = Math.floor(s / n); return `${v} ${u}${v === 1 ? "" : "s"} ago`; }
    return "just now";
  };
  const fullDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const showCommit = (c) => {
    const d = new Date(c.date);
    $("#col-commit-k").textContent = "Latest commit";
    $("#col-commit-m").textContent = c.message;
    $("#col-commit-meta").innerHTML = `<span>${esc(c.sha.slice(0, 7))}</span><span>${esc(fullDate(d))}</span><span>${esc(ago(d))}</span>`;
    const a = $("#col-commit-a");
    a.href = c.url;
    a.innerHTML = 'Read this change on GitHub <span aria-hidden="true">↗</span>';
  };
  const fallback = () => {
    const lm = new Date(document.lastModified);
    const ok = !isNaN(lm) && Date.now() - lm.getTime() > 5000;
    $("#col-commit-k").textContent = "GitHub didn’t answer, so this is the file’s own date";
    $("#col-commit-m").textContent = ok ? `This page was last changed on ${fullDate(lm)}.` : "The full history is in the repository.";
    $("#col-commit-meta").textContent = "";
  };
  (async () => {
    const KEY = "ak-commit";
    try {
      const hit = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (hit && Date.now() - hit.at < 600000) { showCommit(hit); return; }
    } catch (e) {}
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(`https://api.github.com/repos/${AK.REPO}/commits?per_page=1`, { headers: { Accept: "application/vnd.github+json" }, signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(r.status);
      const j = (await r.json())[0];
      const c = { sha: j.sha, message: j.commit.message.split("\n")[0], date: j.commit.committer.date, url: j.html_url, at: Date.now() };
      try { sessionStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
      showCommit(c);
    } catch (e) { fallback(); }
  })();

  /* ---------- § 5.3 Colour ---------- */
  const SW = [
    ["--paper", "Paper", "The ground. Calm, so the work is what you notice.", 0],
    ["--paper-2", "Sheet", "Cards and panels: a brighter sheet laid on the paper.", 0],
    ["--paper-3", "Band", "Strips, tracks and quiet bands.", 0],
    ["--ink", "Ink", "Headings, figures and the rules that hold a page together.", 4.5],
    ["--ink-2", "Ink, second", "Body text.", 4.5],
    ["--ink-3", "Ink, third", "Labels and notes.", 4.5],
    ["--rule", "Rule", "Hairlines. Decoration, so no contrast target.", 0],
    ["--accent", "Blue", "Only things that respond to you: links, buttons, focus.", 4.5],
    ["--mark", "Ochre", "Emphasis that doesn’t respond: section numbers, an italic word.", 4.5],
    ["--up", "Green", "A result that went up. Never decoration.", 4.5],
    ["--down", "Red", "A result that went down. Never an error state.", 4.5],
    ["--play", "Plum", "Marks you make in a toy, like the spring trace below.", 3],
  ];
  const probe = document.createElement("i");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none";
  document.body.append(probe);
  const rgb = (v) => { probe.style.color = ""; probe.style.color = `var(${v})`; const m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0]; return m.slice(0, 3).map(Number); };
  const hex = (c) => "#" + c.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
  const lum = (c) => { const [r, g, b] = c.map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const list = $("#col-swatches");
  const paintSwatches = () => {
    const paper = rgb("--paper");
    list.innerHTML = SW.map(([v, name, role, need]) => {
      const c = rgb(v), h = hex(c), r = ratio(c, paper);
      const verdict = !need ? "" : r >= need ? (need === 3 ? "passes AA for marks" : r >= 7 ? "passes AAA" : "passes AA") : "below AA";
      return `<li><button type="button" class="col-sw" data-hex="${h}" aria-label="${esc(name)}, ${h}. ${esc(role)}${need ? ` Contrast ${r.toFixed(1)} to 1 on paper, ${verdict}.` : ""} Copy the value.">
        <span class="col-chip" style="background:var(${v})" aria-hidden="true"></span>
        <span class="col-sw-t"><span class="col-sw-n">${esc(name)}</span><span class="col-sw-v figure">${h}</span></span>
        <span class="col-sw-role">${esc(role)}</span>
        <span class="col-sw-c figure">${need ? `${r.toFixed(1)} : 1 <span class="${r >= need ? "up" : "down"}">${verdict}</span>` : `<span class="col-sw-var">${v}</span>`}</span>
      </button></li>`;
    }).join("");
    $("#col-theme-l").textContent = doc.dataset.theme === "dark" ? "Dark theme" : "Light theme";
  };
  paintSwatches();
  addEventListener("ak:theme", () => setTimeout(paintSwatches, 0));
  list.addEventListener("click", async (e) => {
    const b = e.target.closest(".col-sw");
    if (!b || !AK.craft) return;
    const ok = await AK.craft.copy(b.dataset.hex);
    AK.craft.toast(ok ? `Copied <b>${b.dataset.hex}</b>` : `The value is <b>${b.dataset.hex}</b>`);
  });
  $("#col-flip").addEventListener("click", (e) => AK.toggleTheme(e.currentTarget));

  /* ---------- § 5.5 The spring, playable ---------- */
  const knob = $("#col-knob"), track = $("#col-track"), path = $("#col-trace-p");
  const kIn = $("#col-k"), cIn = $("#col-c");
  if (knob && track && path) {
    const W = 600, H = 160, SPAN = 2.6; // seconds of trace across the chart
    let x = 0, v = 0, raf = 0, last = 0, t = 0, pts = [], amp = 1, dragging = false, k = 210, c = 12;
    const limit = () => Math.max(40, track.clientWidth / 2 - 22);
    const place = () => { knob.style.transform = `translateX(${x.toFixed(2)}px)`; };
    const drawTrace = () => {
      path.setAttribute("d", pts.map((p, i) => `${i ? "L" : "M"}${(p[0] / SPAN * W).toFixed(1)} ${(H / 2 - p[1] / amp * (H / 2 - 14)).toFixed(1)}`).join(""));
    };
    const params = () => {
      k = +kIn.value; c = +cIn.value;
      $("#col-k-out").textContent = k; $("#col-c-out").textContent = c;
      const z = c / (2 * Math.sqrt(k));
      $("#col-zeta").textContent = `Damping ratio ${z.toFixed(2)}: ${z < 0.45 ? "bouncy, it overshoots several times" : z < 0.95 ? "one soft overshoot, then rest" : "no overshoot, it eases home"}.`;
    };
    const stepSim = (dt) => { while (dt > 0) { const h = Math.min(dt, 0.004); v += (-k * x - c * v) * h; x += v * h; dt -= h; } };
    const settleMsg = (s) => { $("#col-settle").textContent = s; };
    const tick = (now) => {
      const dt = Math.min(0.064, (now - last) / 1000); last = now;
      stepSim(dt); t += dt;
      if (t <= SPAN) { pts.push([t, x]); drawTrace(); }
      place();
      if (Math.abs(x) < 0.3 && Math.abs(v) < 4) { x = 0; v = 0; place(); raf = 0; settleMsg(`At rest after ${t.toFixed(2)} s`); return; }
      raf = requestAnimationFrame(tick);
    };
    const release = (v0) => {
      cancelAnimationFrame(raf);
      v = v0 || 0; t = 0; pts = [[0, x]];
      amp = Math.max(40, Math.abs(x) * 1.15, Math.abs(v) / Math.sqrt(k) * 1.1);
      settleMsg("");
      if (AK.reduce || document.hidden) {
        // No animation: work the whole path out at once and show it, with the handle already at rest.
        let done = 0;
        for (let i = 0; i < SPAN / 0.004; i++) { stepSim(0.004); t += 0.004; if (i % 4 === 0) pts.push([t, x]); if (!done && Math.abs(x) < 0.3 && Math.abs(v) < 4) done = t; }
        x = 0; v = 0; place(); drawTrace();
        settleMsg(done ? `At rest after ${done.toFixed(2)} s` : "");
        return;
      }
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    let px = 0, pt = 0, pv = 0, grab = 0;
    knob.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      cancelAnimationFrame(raf); raf = 0;
      dragging = true; grab = e.clientX - x; px = e.clientX; pt = e.timeStamp; pv = 0;
      knob.setPointerCapture(e.pointerId);
      knob.classList.add("is-held");
      e.preventDefault();
      knob.focus({ preventScroll: true });
    });
    knob.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const lim = limit(), raw = e.clientX - grab;
      // Past the end of the track the handle resists instead of stopping dead.
      x = Math.abs(raw) > lim ? Math.sign(raw) * (lim + (Math.abs(raw) - lim) * 0.25) : raw;
      const dt = Math.max(1, e.timeStamp - pt);
      pv = 0.6 * pv + 0.4 * ((e.clientX - px) / dt * 1000);
      px = e.clientX; pt = e.timeStamp;
      place();
    });
    const up = (e) => {
      if (!dragging) return;
      dragging = false;
      knob.classList.remove("is-held");
      release(e.timeStamp - pt > 80 ? 0 : Math.max(-4000, Math.min(4000, pv)));
    };
    knob.addEventListener("pointerup", up);
    knob.addEventListener("pointercancel", up);
    knob.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      cancelAnimationFrame(raf);
      x = d * Math.min(limit(), 150);
      place();
      release(0);
    });
    kIn.addEventListener("input", params);
    cIn.addEventListener("input", params);
    params();
    // Draw one release on arrival so the chart isn't empty.
    let shown = false;
    const first = () => { if (shown) return; shown = true; x = Math.min(limit(), 150); place(); release(0); };
    const fig = knob.closest("figure");
    if ("IntersectionObserver" in window) new IntersectionObserver((en, io) => { if (en[0].isIntersecting) { io.disconnect(); setTimeout(first, 350); } }, { threshold: 0.4 }).observe(fig);
    else first();
  }

  /* ---------- § 5.6 ---------- */
  const mod = $(".col-kbd-mod");
  if (mod) mod.textContent = AK.isMac ? "⌘K" : "Ctrl K";
  const pr = $("#col-print");
  if (pr) pr.addEventListener("click", () => print());
})();
