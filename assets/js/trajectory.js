/* =========================================================
   The Record — timeline strip.
   One lane per ledger entry, on a real month axis. Dates come
   from data-from / data-to on each .entry, so the ledger stays
   the single source ("present" runs to this month).
   Two brackets on the ruler choose a window; the lanes stretch
   to fill it (overview + detail: the ruler never rescales).
   Dispatches `ak:range` {from, to, whole, label} on document;
   record.js filters the ledger and the hero figures with it.
   Bars are links to their entries; hover / tap shows a card.
   A playhead stands on one month: drag it along its row or across
   the lanes, step it with the keys, or press Replay to walk it
   through the window (300 ms a month, or 2×; a click on a month
   while it plays skips there). Dispatches `ak:playhead` {month,
   running, engaged}; record.js rings the running entries in the ledger.
   The strip starts folded to a slim ruler (.is-slim): the button
   "See it as a timeline", or a first touch on the ruler, opens it.
   ========================================================= */
(() => {
  const AK = window.AK;
  const strip = document.querySelector(".traj");
  if (!AK || !strip) return;
  const { clamp } = AK;

  /* ---------- Months: index 0 = Oct 2024 ---------- */
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const BASE = 2024 * 12 + 9;
  const now = new Date();
  const NOW = now.getFullYear() * 12 + now.getMonth() - BASE;
  const idx = (s) => (s === "present" ? NOW : (+s.slice(0, 4)) * 12 + (+s.slice(5, 7)) - 1 - BASE);
  const ym = (i) => { const a = i + BASE; return { y: Math.floor(a / 12), m: a % 12 }; };
  const iso = (i) => { const d = ym(i); return d.y + "-" + String(d.m + 1).padStart(2, "0"); };
  const name = (i, long) => { const d = ym(i); return (long ? MONL : MON)[d.m] + " " + d.y; };

  /* ---------- Entries, read from the ledger ---------- */
  const NOTES = {
    "r-dining": "Where I learned that operations are finance in real time: 200+ weekly shifts, 40+ people on a shift.",
    "r-thon": "Admin work behind 700+ dancers. THON as a whole raised $17.7M.",
    "r-nmaa": "Market outlooks for 100+ members at general body meetings.",
    "r-vita": "Volunteer: federal and state tax returns, and help for international filers.",
    "r-sentiment": "We asked if news sentiment predicts the S&P 500. On 522 unseen days it lost: −12.95% vs +47.09% buy-and-hold.",
    "r-agents": "Can AI agents stand in for people? Four of them replay a pricing experiment, revised across 20+ trials.",
    "r-shipped": "MERIDIAN, VERITAS, Tie-Out, Lookthrough, Riverbank and Flight Deck (Nov 2026). Dated 2026 on the record; the months here are approximate.",
    "r-leap": "Weekly study groups for ~70 first-year students.",
  };
  AK.recordNotes = NOTES;   // the detail cards in record.js reuse these lines
  const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const E = [...document.querySelectorAll(".entry[data-from]")].map((li) => {
    const org = li.querySelector(".entry-org");
    const orgText = org ? [...org.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim() : "";
    const s = idx(li.dataset.from), e = idx(li.dataset.to || li.dataset.from) + 1;
    const link = li.querySelector(".entry-link");
    return { id: li.id, s, e, point: li.hasAttribute("data-point"), approx: li.hasAttribute("data-approx"), open: li.dataset.to === "present",
      short: li.dataset.short || text(li.querySelector(".h3")), date: text(li.querySelector(".entry-date")), role: text(li.querySelector(".h3")),
      org: orgText, note: NOTES[li.id] || text(li.querySelector(".entry-pts li")),
      more: link ? link.getAttribute("href") : "#" + li.id, moreDest: link ? "the case study" : "this entry" };
  });
  if (!E.length) return;
  const N = Math.max(idx("2026-11"), NOW, ...E.map((d) => d.e - 1)) + 1;   // months on the axis
  E.forEach((d) => { d.s = clamp(d.s, 0, N - 1); d.e = clamp(d.e, d.s + 1, N); });

  // How many entries are running in month m.
  const running = (m) => E.reduce((n, d) => n + (d.s <= m && m < d.e ? 1 : 0), 0);
  const label = (a, b) => {
    const A = ym(a), B = ym(b - 1);
    // A window that reaches this month is ongoing: "Oct 2024 – present", as the page's own dates read.
    // The single current month alone is "Now" (the playhead's word).
    const isNow = b === N && NOW === N - 1 && NOW > idx("2026-11");
    if (b - a === 1) return isNow ? "Now" : name(a);
    if (!isNow && A.y === B.y) return MON[A.m] + " – " + name(b - 1);
    return name(a) + " – " + (isNow ? "present" : name(b - 1));
  };

  /* ---------- DOM ---------- */
  const lanesEl = strip.querySelector(".traj-lanes");
  const ruler = strip.querySelector(".traj-ruler");
  const mini = ruler.querySelector(".traj-mini"), ticks = ruler.querySelector(".traj-ticks"), win = ruler.querySelector(".traj-win");
  const hA = ruler.querySelector(".traj-h--a"), hB = ruler.querySelector(".traj-h--b");
  const readP = strip.querySelector(".traj-read-p");
  const cue = strip.querySelector(".traj-cue"), whole = strip.querySelector(".traj-whole");
  const card = strip.querySelector(".traj-card");
  const cDate = card.querySelector(".tc-date"), cRole = card.querySelector(".tc-role"), cOrg = card.querySelector(".tc-org"),
    cNote = card.querySelector(".tc-note"), cLink = card.querySelector(".tc-link");

  const bars = E.map((d, k) => {
    const lane = document.createElement("div");
    lane.className = "traj-lane";
    const a = document.createElement("a");
    a.className = "traj-bar" + (d.point ? " is-point" : "") + (d.approx ? " is-approx" : "") + (d.open ? " is-open" : "");
    a.href = "#" + d.id;
    a.tabIndex = k ? -1 : 0;
    a.setAttribute("aria-describedby", "traj-card-note");
    a.innerHTML = `<span class="tb-l" aria-hidden="true">${d.short}</span><span class="sr-only">${d.date}: ${d.role}, ${d.org}</span>`;
    lane.append(a);
    lanesEl.append(lane);
    const m = document.createElement("i");
    m.className = d.point ? "is-point" : "";
    mini.append(m);
    return { a, l: a.firstChild, mini: m, lw: 0 };
  });
  for (let m = 0; m <= N; m++) {
    const t = document.createElement("i");
    const d = ym(m);
    t.className = d.m === 0 ? "is-year" : "";
    if (d.m === 0 && m < N) t.dataset.y = d.y;
    else if (m < N) t.dataset.m = MON[d.m][0];
    ticks.append(t);
  }

  /* ---------- State ---------- */
  let p = N, engaged = false, playing = false, stopPlay = null;   // playhead, in months (float); parked at the window end
  let a = 0, b = N;              // window, in whole months [a, b)
  let va = 0, vb = N;            // what the lanes show (sprung)
  let W = 0, RW = 0, active = -1, pinned = false, used = false, hideTimer = 0;
  const sA = AK.spring((x) => { va = x; paint(); }, { stiffness: 260, damping: 26, from: 0, precision: 0.002 });
  const sB = AK.spring((x) => { vb = x; paint(); }, { stiffness: 260, damping: 26, from: N, precision: 0.002 });

  const measure = () => {
    W = lanesEl.clientWidth; RW = ruler.clientWidth;
    bars.forEach((r) => (r.lw = r.l.offsetWidth));
    E.forEach((d, k) => {
      bars[k].mini.style.left = (d.point ? ((d.s + 0.5) / N) * 100 : (d.s / N) * 100) + "%";
      bars[k].mini.style.width = d.point ? "" : ((d.e - d.s) / N) * 100 + "%";
      bars[k].mini.style.top = 2 + k * 3 + "px";
    });
    [...ticks.children].forEach((t, m) => (t.style.left = (m / N) * 100 + "%"));
  };

  // Lanes: map [va, vb) onto the full width.
  const paint = () => {
    const span = Math.max(0.5, vb - va), x = (m) => ((m - va) / span) * W;
    E.forEach((d, k) => {
      const r = bars[k];
      let left, width;
      if (d.point) { left = x(d.s + 0.5) - 22; width = 44; }
      else { left = x(d.s); width = Math.max(2, x(d.e) - left); }
      r.a.style.left = left.toFixed(1) + "px";
      r.a.style.width = width.toFixed(1) + "px";
      // Keep the label on screen: start at the visible edge of the bar, never past the right edge.
      // A single event's label sits right of its diamond, or left of it near the right edge.
      const lx = d.point ? (left + 30 + r.lw > W ? 14 - r.lw : 30) : Math.min(Math.max(0, -left), Math.max(-left, W - left - r.lw - 2));
      r.l.style.transform = `translateX(${lx.toFixed(1)}px)`;
    });
    if (active > -1) placeCard(active);
    placePH();
  };

  // Ruler: handles and window body sit at whole months, no spring (they stay under the finger).
  const rx = (m) => (m / N) * RW;
  const placeRuler = () => {
    hA.style.left = rx(a) + "px"; hB.style.left = rx(b) + "px";
    win.style.left = rx(a) + "px"; win.style.width = rx(b) - rx(a) + "px";
    hA.setAttribute("aria-valuemin", "0"); hA.setAttribute("aria-valuemax", String(b - 1)); hA.setAttribute("aria-valuenow", String(a));
    hA.setAttribute("aria-valuetext", "From " + name(a, true));
    hB.setAttribute("aria-valuemin", String(a + 1)); hB.setAttribute("aria-valuemax", String(N)); hB.setAttribute("aria-valuenow", String(b));
    hB.setAttribute("aria-valuetext", "To " + (b === N && label(b - 1, b) === "Now" ? "now" : name(b - 1, true)));
  };

  const overlaps = (d) => d.s < b && d.e > a;
  const read = () => {
    let peak = 0, p0 = a, p1 = a, flat = true;
    for (let m = a; m < b; m++) {
      const n = running(m);
      if (m > a && n !== running(m - 1)) flat = false;
      if (n > peak) { peak = n; p0 = p1 = m; } else if (n === peak && p1 === m - 1) p1 = m;
    }
    const lab = label(a, b);
    let tail;
    if (!peak) tail = "nothing on the record";
    else if (peak === 1) tail = flat ? "one thing at a time" : "never more than one at once";
    else if (flat || b - a === 1) tail = `<b>${peak} running at once</b>`;
    else tail = `<b>up to ${peak} at once</b>, ${label(p0, p1 + 1)}`;
    readP.innerHTML = `${lab} · ${tail}`;
    return lab;
  };

  let lastKey = "";
  const commit = (snap) => {
    placeRuler();
    sA.set(a, snap); sB.set(b, snap);
    const isWhole = a === 0 && b === N;
    whole.hidden = isWhole;
    const lab = read();
    E.forEach((d, k) => {
      const on = overlaps(d);
      bars[k].a.classList.toggle("is-out", !on);
      if (!on) bars[k].a.tabIndex = -1;
    });
    if (!bars.some((r) => r.a.tabIndex === 0)) { const f = bars.find((r) => !r.a.classList.contains("is-out")); if (f) f.a.tabIndex = 0; }
    if (active > -1 && !overlaps(E[active])) clear();
    // The playhead stays inside the window; parked at the end it stays parked.
    if (!engaged) p = b; else p = clamp(p, a, b);
    if (p >= b) engaged = false;
    showPH();
    const key = a + ":" + b;
    if (key !== lastKey) {
      lastKey = key;
      document.dispatchEvent(new CustomEvent("ak:range", { detail: { from: iso(a), to: iso(b - 1), whole: isWhole, label: lab } }));
    }
  };

  const firstUse = () => {
    if (used) return;
    used = true;
    cue.classList.add("is-gone");
    setTimeout(() => cue.remove(), 500);
  };

  /* ---------- Dragging: handles and the window body ---------- */
  // Moving one edge past the other swaps their roles: the brackets cross over and the window carries on on the
  // far side, so one drag (or one run of key presses) can sweep the window back into an earlier stretch.
  // hA is always the left edge and hB the right; a crossing hands the move to the other bracket, which jumps to
  // the edge that was standing still. Returns the edge ("a" or "b") now being moved.
  // The window never shrinks below one month: when the moving edge meets the other, a pointer waits there until
  // it is a whole month past; a key step (dir = ±1) jumps straight over, if there is room on the far side.
  const moveEdge = (kind, x, dir) => {
    const o = kind === "a" ? b : a;
    x = clamp(x, 0, N);
    if (x === o && dir && o + dir >= 0 && o + dir <= N) x = o + dir;
    if (x === o) { if (kind === "a") a = o - 1; else b = o + 1; return kind; }
    if (x < o) { a = x; b = o; return "a"; }
    a = o; b = x; return "b";
  };
  const handle = (kind) => (kind === "a" ? hA : hB);
  const monthAt = (clientX) => ((clientX - ruler.getBoundingClientRect().left) / RW) * N;
  let drag = null;
  const startDrag = (e, kind) => {
    if (e.button > 0) return;
    e.preventDefault();
    unfold();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    drag = { kind, id: e.pointerId, el: e.currentTarget, m0: monthAt(e.clientX), a0: a, b0: b };
    if (kind !== "w") drag.el.classList.add("is-held");
    strip.classList.add("is-dragging");
    firstUse();
  };
  // A crossing mid-drag: the pointer (its capture, the held look, and focus if the old bracket had it) moves to
  // the other bracket, so the drag carries on without a break.
  const handOver = (to) => {
    const from = drag.el, el = handle(to);
    drag.kind = to; drag.el = el;
    from.classList.remove("is-held"); el.classList.add("is-held");
    try { if (from.hasPointerCapture(drag.id)) from.releasePointerCapture(drag.id); el.setPointerCapture(drag.id); } catch (_) {}
    if (document.activeElement === from) el.focus({ preventScroll: true });
  };
  const moveDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const m = monthAt(e.clientX);
    if (drag.kind === "w") {
      const w = drag.b0 - drag.a0;
      a = clamp(drag.a0 + Math.round(m - drag.m0), 0, N - w); b = a + w;
    } else {
      const to = moveEdge(drag.kind, Math.round(m), 0);
      if (to !== drag.kind) handOver(to);
    }
    commit(false);
  };
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.el.classList.remove("is-held");
    try { if (drag.el.hasPointerCapture(drag.id)) drag.el.releasePointerCapture(drag.id); } catch (_) {}
    drag = null;
    strip.classList.remove("is-dragging");
  };
  [[hA, "a"], [hB, "b"], [win, "w"]].forEach(([el, kind]) => {
    el.addEventListener("pointerdown", (e) => startDrag(e, kind));
  });
  // On window as well as by capture, so a drag that leaves the handle keeps tracking.
  addEventListener("pointermove", moveDrag);
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);
  // Keyboard: arrows move one month, PageUp/PageDown a quarter, Home/End to the ends. A bracket pushed past the
  // other crosses over like a drag does, and focus follows to the bracket now moving, so the next press keeps going.
  [[hA, "a"], [hB, "b"]].forEach(([el, kind]) => el.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
    let to;
    const cur = kind === "a" ? a : b;
    if (step) to = cur + step; else if (e.key === "Home") to = 0; else if (e.key === "End") to = N; else return;
    e.preventDefault();
    if (drag) return;
    unfold();
    const now = moveEdge(kind, to, Math.sign(to - cur));
    firstUse();
    commit(false);
    if (now !== kind) handle(now).focus({ preventScroll: true });
  }));
  const resetWhole = () => { a = 0; b = N; commit(false); };
  whole.addEventListener("click", () => { resetWhole(); hA.focus(); });
  document.addEventListener("ak:range-reset", resetWhole);   // record.js idle reset: same as "Whole period", without stealing focus

  /* ---------- Card ---------- */
  const placeCard = (k) => {
    const el = bars[k].a, rs = strip.getBoundingClientRect(), rb = el.getBoundingClientRect();
    const cw = card.offsetWidth, ch = card.offsetHeight, pad = 12, SW = strip.clientWidth, SH = strip.clientHeight;
    const vis0 = Math.max(rb.left, rs.left), vis1 = Math.min(rb.right, rs.right);
    const bx = (vis0 + vis1) / 2 - rs.left;
    let x = clamp(bx - cw / 2, pad, Math.max(pad, SW - cw - pad));
    const top = rb.top - rs.top, bot = rb.bottom - rs.top;
    let y = bot + 8;
    if (y + ch > SH - 8) y = top - ch - 8;
    y = clamp(y, 8, Math.max(8, SH - ch - 8));
    card.style.setProperty("--cx", x.toFixed(0) + "px");
    card.style.setProperty("--cy", y.toFixed(0) + "px");
  };
  const setActive = (k) => {
    clearTimeout(hideTimer);
    if (k === active) return;
    if (active > -1) bars[active].a.classList.remove("is-active");
    const wasOpen = active > -1;
    active = k;
    const d = E[k];
    bars[k].a.classList.add("is-active");
    cDate.textContent = d.date; cRole.textContent = d.role; cOrg.textContent = d.org; cNote.textContent = d.note;
    cLink.href = d.more;
    cLink.setAttribute("aria-label", "Read more in " + d.moreDest);
    card.classList.toggle("no-glide", !wasOpen);
    placeCard(k);
    card.classList.add("is-open");
    card.setAttribute("aria-hidden", "false");
    cLink.tabIndex = 0;
  };
  const clear = () => {
    clearTimeout(hideTimer);
    if (active > -1) bars[active].a.classList.remove("is-active");
    active = -1; pinned = false;
    card.classList.remove("is-open");
    card.setAttribute("aria-hidden", "true");
    cLink.tabIndex = -1;
  };
  const hideSoon = () => { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!pinned) clear(); }, 260); };

  let lastType = "mouse";
  bars.forEach((r, k) => {
    const el = r.a;
    el.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch" && !drag) { pinned = false; setActive(k); } });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !pinned) hideSoon(); });
    el.addEventListener("pointerdown", (e) => { lastType = e.pointerType; });
    el.addEventListener("click", (e) => {
      if (lastType !== "touch") return;             // mouse / keyboard: it is a link to the entry
      e.preventDefault();
      if (active === k && pinned) clear(); else { setActive(k); pinned = true; }
      lastType = "mouse";
    });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { setActive(k); pinned = true; } });
    el.addEventListener("keydown", (e) => {
      const live = bars.map((x, j) => j).filter((j) => !bars[j].a.classList.contains("is-out"));
      const at = live.indexOf(k);
      let to = -1;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") to = live[(at + 1) % live.length];
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") to = live[(at - 1 + live.length) % live.length];
      else if (e.key === "Home") to = live[0];
      else if (e.key === "End") to = live[live.length - 1];
      else if (e.key === "Escape") { clear(); return; }
      if (to == null || to < 0) return;
      e.preventDefault();
      bars.forEach((x, j) => (x.a.tabIndex = j === to ? 0 : -1));
      bars[to].a.focus();
    });
  });
  card.addEventListener("pointerenter", () => clearTimeout(hideTimer));
  card.addEventListener("pointerleave", () => { if (!pinned) hideSoon(); });
  strip.addEventListener("focusout", (e) => {
    if (e.relatedTarget && strip.contains(e.relatedTarget)) return;
    if (pinned && lastType !== "touch") { pinned = false; hideSoon(); }
  });
  document.addEventListener("pointerdown", (e) => {
    if (active < 0) return;
    if (lanesEl.contains(e.target) || card.contains(e.target)) return;
    clear();
  });

  /* ---------- Playhead ---------- */
  const scrubRow = strip.querySelector(".traj-scrub"), ph = strip.querySelector(".traj-ph"), line = lanesEl.querySelector(".traj-line");
  const nowD = strip.querySelector(".traj-now-d"), nowR = strip.querySelector(".traj-now-r"), phLive = strip.querySelector(".traj-ph-live");
  const nowEl = strip.querySelector(".traj-now");
  let nowW = 0;
  const playBtn = strip.querySelector(".traj-play"), playT = strip.querySelector(".traj-play-t");
  const reduced = () => (AK.detail ? AK.detail.core.reduce : matchMedia("(prefers-reduced-motion: reduce)").matches);
  const runningAt = (m) => E.map((d, k) => k).filter((k) => E[k].s <= m && m < E[k].e);
  function placePH() {
    if (!ph) return;
    const span = Math.max(0.5, vb - va), x = ((p - va) / span) * W;
    const vis = x >= -1 && x <= W + 1;
    // The handle's 44px hit box stays inside the clipped strip (on a phone the gutter is only 16px); when it is
    // held back at an edge, its marker shifts by the difference so it still stands exactly on month x.
    const g = scrubRow.offsetLeft, hw = ph.offsetWidth / 2 || 22;
    const bx = Math.min(Math.max(x, hw - g), W + g - hw);
    ph.style.transform = `translateX(${bx.toFixed(1)}px)`;
    ph.style.setProperty("--phoff", (x - bx).toFixed(1) + "px");
    scrubRow.style.setProperty("--phx", x.toFixed(1) + "px");
    // The month label rides beside the line, flipping to its left near the right edge and never leaving the strip.
    const lw = nowW || nowEl.offsetWidth;
    const flip = x + 10 + lw > W;
    const nx = flip ? Math.max(0, Math.min(x - 10 - lw, W - lw)) : Math.max(0, x + 10);
    scrubRow.style.setProperty("--nowx", nx.toFixed(1) + "px");
    scrubRow.classList.toggle("is-flip", flip);
    scrubRow.style.setProperty("--php", clamp(x / Math.max(1, W), 0, 1).toFixed(4));
    if (line) line.style.transform = `translateX(${x.toFixed(1)}px)`;
    strip.classList.toggle("ph-off", !vis);
  }
  let phKey = "";
  function showPH() {
    if (!ph) return;
    const m = clamp(Math.floor(engaged ? p : b - 1), 0, N - 1);
    const run = runningAt(m);
    strip.classList.toggle("is-scrubbing", engaged);
    E.forEach((d, k) => {
      const c = bars[k].a.classList;
      c.toggle("is-ahead", engaged && d.s > m);
      c.toggle("is-past", engaged && d.e <= m);
      c.toggle("is-run", engaged && d.s <= m && m < d.e);
    });
    if (engaged) {
      nowD.textContent = name(m);
      nowR.textContent = run.length ? " · " + run.map((k) => E[k].short).join(", ") : " · nothing on the record yet";
    } else {
      nowD.textContent = label(b - 1, b) === "Now" ? "Now" : name(b - 1);
      nowR.textContent = " · drag the line, or press Replay";
    }
    nowW = nowEl ? nowEl.offsetWidth : 0;
    ph.setAttribute("aria-valuemin", String(a));
    ph.setAttribute("aria-valuemax", String(b));
    ph.setAttribute("aria-valuenow", String(engaged ? m : b));
    ph.setAttribute("aria-valuetext", engaged ? `${name(m, true)}: ${run.length ? run.length + " running, " + run.map((k) => E[k].short).join(", ") : "nothing running"}` : "End of the window, everything shown");
    placePH();
    const key = engaged + ":" + m;
    if (key !== phKey) {
      phKey = key;
      document.dispatchEvent(new CustomEvent("ak:playhead", { detail: { month: iso(m), running: run.map((k) => E[k].id), engaged } }));
    }
  }
  const setP = (v) => {
    p = clamp(v, a, b);
    engaged = p < b - 0.001;
    showPH();
  };
  // Replay walks the window at 300 ms a month (150 ms at 2×). Reduced motion steps a whole month at a time.
  const MS = 300;
  let speed = 1;
  const speedBtn = strip.querySelector(".traj-speed");
  const setSpeed = (v) => {
    speed = v;
    if (!speedBtn) return;
    speedBtn.textContent = v + "×";
    speedBtn.setAttribute("aria-pressed", String(v > 1));
    speedBtn.setAttribute("aria-label", `Replay speed: ${v}×. Press for ${v > 1 ? 1 : 2}×`);
  };
  if (speedBtn) speedBtn.addEventListener("click", () => setSpeed(speed > 1 ? 1 : 2));
  const setPlaying = (on) => {
    if (on === playing) return;
    playing = on;
    if (stopPlay) { stopPlay(); stopPlay = null; }
    playBtn.setAttribute("aria-pressed", String(on));
    playT.textContent = on ? "Pause" : "Replay";
    strip.classList.toggle("is-playing", on);
    if (!on) return;
    unfold();
    firstUse();
    if (!engaged || p >= b - 0.5) setP(a);
    const done = () => {
      setPlaying(false);
      setP(b);
      phLive.textContent = `Replay finished: ${label(a, b)}.`;
    };
    let acc = 0;
    const step = (dt) => {
      if (!playing) return false;
      const per = MS / speed / 1000;     // seconds per month
      if (reduced()) {
        acc += dt;
        if (acc < per) return true;
        acc = 0;
        if (Math.floor(p) + 1 >= b) { done(); return false; }
        setP(Math.floor(p) + 1.5);
        return true;
      }
      const nx = p + dt / per;
      if (nx >= b) { done(); return false; }
      setP(nx);
      return true;
    };
    if (AK.record && AK.record.run) stopPlay = AK.record.run(step);
    else {
      let raf = 0, last = performance.now();
      const f = (now) => { const dt = Math.min(0.064, (now - last) / 1000); last = now; if (step(dt)) raf = requestAnimationFrame(f); };
      raf = requestAnimationFrame(f);
      stopPlay = () => cancelAnimationFrame(raf);
    }
  };
  if (ph && scrubRow && playBtn) {
    playBtn.addEventListener("click", () => setPlaying(!playing));
    // While a replay runs, a click (or tap) on a month skips there and the replay carries on; a sideways drag
    // takes the playhead by hand and pauses it.
    const skipCue = document.createElement("span");
    skipCue.className = "traj-skip";
    skipCue.setAttribute("aria-hidden", "true");
    skipCue.textContent = "Click a month to skip there";
    playBtn.before(skipCue);
    // Drag along the playhead row, or across empty lane space (bars stay links).
    const monthAtLanes = (clientX) => va + ((clientX - lanesEl.getBoundingClientRect().left) / Math.max(1, W)) * (vb - va);
    let sd = null;
    const sdStart = (e, el) => {
      if (e.button > 0) return;
      sd = { id: e.pointerId, el, x: e.clientX, live: el === ph || (e.pointerType !== "touch" && !playing), skip: playing && el !== ph };
      if (sd.live) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        setPlaying(false); firstUse();
        strip.classList.add("is-dragging-ph");
        setP(monthAtLanes(e.clientX));
      }
    };
    scrubRow.addEventListener("pointerdown", (e) => sdStart(e, e.target === ph ? ph : scrubRow));
    lanesEl.addEventListener("pointerdown", (e) => { if (!e.target.closest(".traj-bar")) sdStart(e, lanesEl); });
    const sdMove = (e) => {
      if (!sd || e.pointerId !== sd.id) return;
      if (!sd.live) {
        // Touch on the row or lanes: a sideways move takes the playhead; anything else is the page scrolling.
        if (Math.abs(e.clientX - sd.x) < 6) return;
        sd.live = true;
        try { sd.el.setPointerCapture(e.pointerId); } catch (_) {}
        setPlaying(false); firstUse();
        strip.classList.add("is-dragging-ph");
      }
      setP(monthAtLanes(e.clientX));
    };
    const sdEnd = (e) => {
      if (!sd || e.pointerId !== sd.id) return;
      // A tap on the row or empty lane space puts the playhead there; during a replay it skips there and plays on.
      if (!sd.live && e.type === "pointerup") {
        const m = clamp(monthAtLanes(e.clientX), a, b - 0.01);
        if (sd.skip && playing) { setP(Math.floor(m) + 0.5); phLive.textContent = `Skipped to ${name(Math.floor(m), true)}.`; }
        else { setPlaying(false); firstUse(); setP(monthAtLanes(e.clientX)); }
      }
      sd = null;
      strip.classList.remove("is-dragging-ph");
    };
    [scrubRow, lanesEl].forEach((el) => {
      el.addEventListener("pointermove", sdMove);
      el.addEventListener("pointerup", sdEnd);
      el.addEventListener("pointercancel", sdEnd);
    });
    ph.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
      const cur = engaged ? Math.floor(p) : b;
      let to;
      if (step) to = cur + step; else if (e.key === "Home") to = a; else if (e.key === "End") to = b; else return;
      e.preventDefault();
      setPlaying(false); firstUse();
      to = clamp(to, a, b);
      setP(to >= b ? b : to + 0.5);
    });
    // Off screen or hidden, a replay pauses.
    if ("IntersectionObserver" in window) new IntersectionObserver((ens) => ens.forEach((en) => { if (!en.isIntersecting) setPlaying(false); })).observe(strip);
    addEventListener("pagehide", () => setPlaying(false));
    document.addEventListener("visibilitychange", () => { if (document.hidden) setPlaying(false); });
  }

  /* ---------- Pins from the ledger (record.js) ---------- */
  document.addEventListener("ak:pins", (ev) => {
    const ids = new Set((ev.detail && ev.detail.ids) || []);
    E.forEach((d, k) => bars[k].a.classList.toggle("is-pinned", ids.has(d.id)));
  });

  /* ---------- Fold: the strip starts as a slim ruler ---------- */
  const openBtn = strip.querySelector(".traj-open"), bodyEl = strip.querySelector(".traj-body");
  function setFold(slim) {
    strip.classList.toggle("is-slim", slim);
    if (bodyEl) bodyEl.inert = slim;
    if (openBtn) {
      openBtn.setAttribute("aria-expanded", String(!slim));
      openBtn.textContent = slim ? "See it as a timeline" : "Hide the timeline";
    }
    if (slim) { setPlaying(false); clear(); }
    else requestAnimationFrame(() => { measure(); paint(); showPH(); });
  }
  function unfold() { if (strip.classList.contains("is-slim")) setFold(false); }
  if (openBtn) openBtn.addEventListener("click", () => setFold(!strip.classList.contains("is-slim")));
  setFold(strip.classList.contains("is-slim"));

  /* ---------- Go ---------- */
  const relayout = () => { measure(); placeRuler(); paint(); };
  strip.classList.add("is-ready");
  relayout();
  commit(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(strip);
  else addEventListener("resize", relayout);
})();
