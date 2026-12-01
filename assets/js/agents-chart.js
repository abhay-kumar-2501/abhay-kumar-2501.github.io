/* =========================================================
   Case 02.2: an explorable line chart (shared by the playground and the replay)
   · crosshair readout: pointer hover, touch tap or horizontal drag, or arrow keys when focused
   · brush to zoom: drag across the plot (mouse), or along the strip below it (any pointer);
     the strip's two edges are sliders, so the keyboard can zoom too. "Reset zoom" undoes it.
   · series toggles: one chip per line
   Touch never hijacks vertical scroll: everything is touch-action: pan-y, and only a
   horizontal drag is read as one.
   Exposes window.AgChart(host, options) → { draw, request, reset, cross, setHighlight, destroy }
   ========================================================= */
(() => {
  "use strict";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
  const rootEl = document.documentElement;
  const cssVar = (n) => getComputedStyle(rootEl).getPropertyValue(n).trim();
  const niceStep = (raw) => { if (!(raw > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; };
  const reduceNow = () => { const D = window.AK && window.AK.detail; return D ? !!D.core.reduce : matchMedia("(prefers-reduced-motion: reduce)").matches; };
  let uid = 0;

  const fit = (cv) => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  };

  /* options:
     label        accessible name of the plot
     series       [{ id, label, color: "--css-var", dash: [], width, ref: bool, get(i) → number }]
                  ref series are horizontal reference lines (drawn across the whole view)
     extent()     → { last, lo, hi, max }  last available index (may be fractional while a line grows),
                  the automatic view [lo, hi], and the far end of the strip [0, max]
     xName(i)     readout name for an index ("Round 7"); xTick(i) short axis label ("R7")
     yFmt(v)      value format
     marks()      optional [{ i, label }] dashed verticals
     smoothY      ease the y range toward its target (off under reduced motion)
     minSpan      smallest y range
     minZoom      fewest indices a zoom may show (default 3)
     help         visible one-line help text
     helpTouch    the same for touch screens (no hover, no keyboard hints)
  */
  window.AgChart = function AgChart(host, o) {
    const id = "agc" + ++uid;
    const ac = new AbortController();
    const on = (t, ty, fn, opt = {}) => t.addEventListener(ty, fn, { ...opt, signal: ac.signal });
    const S = o.series.map((s) => ({ ...s, on: s.on !== false }));
    const minZoom = o.minZoom || 3;

    host.classList.add("agc");
    host.innerHTML = `
      <div class="agc-read" aria-hidden="true"></div>
      <div class="agc-plot" tabindex="0" role="group" aria-roledescription="chart" aria-label="${o.label}" aria-describedby="${id}-help">
        <canvas aria-hidden="true"></canvas>
      </div>
      <div class="agc-strip" aria-label="Zoom strip" role="group">
        <canvas aria-hidden="true"></canvas>
        <div class="agc-win"><i class="agc-h agc-h0" role="slider" tabindex="0" aria-label="Zoom: first round shown"></i><i class="agc-h agc-h1" role="slider" tabindex="0" aria-label="Zoom: last round shown"></i></div>
      </div>
      <div class="agc-bar">
        <div class="agc-tog" role="group" aria-label="Show or hide lines"></div>
        <button type="button" class="agc-reset label" disabled>Reset zoom</button>
      </div>
      <p class="agc-help note" id="${id}-help">${matchMedia("(hover: none)").matches
        ? (o.helpTouch || "Tap the chart, or drag sideways along it, to read values. Use the strip below to zoom.")
        : (o.help || "Hover or tap to read values; with the chart focused, arrow keys step through it. Drag across it, or along the strip below, to zoom.")}</p>
      <p class="sr-only" aria-live="polite"></p>`;
    const read = host.querySelector(".agc-read");
    const plot = host.querySelector(".agc-plot"), cv = plot.querySelector("canvas");
    const strip = host.querySelector(".agc-strip"), scv = strip.querySelector("canvas"), win = strip.querySelector(".agc-win");
    const h0 = strip.querySelector(".agc-h0"), h1 = strip.querySelector(".agc-h1");
    const tog = host.querySelector(".agc-tog"), resetBtn = host.querySelector(".agc-reset");
    const live = host.querySelector("[aria-live]");

    // ---- Readout: a fixed slot per series so nothing shifts as values change ----
    const xSlot = document.createElement("span");
    xSlot.className = "agc-r agc-rx";
    read.append(xSlot);
    S.forEach((s) => {
      const el = document.createElement("span");
      el.className = "agc-r";
      el.innerHTML = `<i class="agc-sw${s.ref ? " is-ref" : ""}${s.dash ? " is-dash" : ""}" style="--c:var(${s.color})"></i><span>${s.label}</span><b class="figure">–</b>`;
      s.rEl = el; s.rV = el.querySelector("b");
      read.append(el);
    });

    // ---- Toggles ----
    S.forEach((s) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "agc-chip label";
      b.setAttribute("aria-pressed", String(s.on));
      b.innerHTML = `<i class="agc-sw${s.ref ? " is-ref" : ""}${s.dash ? " is-dash" : ""}" style="--c:var(${s.color})"></i>${s.label}`;
      on(b, "click", () => {
        if (s.on && !s.ref && S.filter((x) => x.on && !x.ref).length === 1) { live.textContent = "At least one line stays on."; return; }
        s.on = !s.on;
        b.setAttribute("aria-pressed", String(s.on));
        s.rEl.classList.toggle("is-off", !s.on);
        live.textContent = `${s.label} ${s.on ? "shown" : "hidden"}.`;
        request();
      });
      s.chip = b;
      tog.append(b);
    });

    let C = {};
    const colors = () => {
      C = { ink: cssVar("--ink"), ink2: cssVar("--ink-2"), ink3: cssVar("--ink-3"), rule: cssVar("--rule"), accent: cssVar("--accent"),
        soft: cssVar("--accent-soft"), paper: cssVar("--paper"), paper2: cssVar("--paper-2") };
      S.forEach((s) => (s.c = cssVar(s.color) || C.ink));
    };
    colors();

    // ---- State ----
    let zoom = null;          // { a, b } in index units, or null = automatic view
    let cross = null;         // index under the crosshair, or null
    let brush = null;         // { a, b } while a mouse brush is being drawn
    let hl = null;            // highlighted series id (linked from elsewhere)
    let yr = null, geo = null;

    const ext = () => o.extent();
    const view = () => {
      const E = ext();
      if (!zoom) return { a: E.lo, b: E.hi };
      return { a: zoom.a, b: zoom.b };
    };
    const maxCross = () => Math.max(0, Math.floor(ext().last + 1e-6));

    // ---- Main plot ----
    const draw = () => {
      const { ctx, w, h } = fit(cv);
      ctx.clearRect(0, 0, w, h);
      const E = ext(), V = view(), last = E.last;
      const hasRef = S.some((s) => s.ref && s.on);
      const L = 44, R = hasRef ? (w < 420 ? 50 : 76) : 14, T = 14, B = 26;
      const pw = Math.max(10, w - L - R), ph = Math.max(10, h - T - B);
      const xOf = (i) => L + ((i - V.a) / Math.max(1e-6, V.b - V.a)) * pw;
      const iOf = (x) => V.a + ((x - L) / pw) * (V.b - V.a);

      // y range from what is visible
      let lo = Infinity, hi = -Infinity;
      const i0 = Math.max(0, Math.floor(V.a)), i1 = Math.min(Math.floor(last), Math.ceil(V.b));
      S.forEach((s) => {
        if (!s.on) return;
        if (s.ref) { const v = s.get(0); if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return; }
        for (let i = i0; i <= i1; i++) { const v = s.get(i); if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
        if (last % 1 && last <= V.b) { const v = valAt(s, last); if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      });
      if (!isFinite(lo)) { lo = 0; hi = 1; }
      const span = Math.max(o.minSpan || 1, hi - lo);
      const mid = (lo + hi) / 2, target = { lo: mid - span * 0.56, hi: mid + span * 0.56 };
      let settling = false;
      if (!yr || !o.smoothY || reduceNow()) yr = { ...target };
      else {
        yr.lo = lerp(yr.lo, target.lo, 0.14); yr.hi = lerp(yr.hi, target.hi, 0.14);
        settling = Math.abs(yr.lo - target.lo) + Math.abs(yr.hi - target.hi) > (yr.hi - yr.lo) * 0.002;
        if (!settling) yr = { ...target };
      }
      const yOf = (v) => T + (1 - (v - yr.lo) / (yr.hi - yr.lo)) * ph;
      geo = { L, R, T, B, pw, ph, w, h, xOf, iOf, yOf };

      // grid + y labels
      ctx.lineWidth = 1; ctx.font = `400 11px ${MONO}`;
      ctx.textAlign = "right"; ctx.textBaseline = "middle";
      const sy = niceStep((yr.hi - yr.lo) / 4);
      for (let v = Math.ceil(yr.lo / sy) * sy; v <= yr.hi + 1e-9; v += sy) {
        const y = Math.round(yOf(v)) + 0.5;
        ctx.strokeStyle = C.rule; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + pw, y); ctx.stroke();
        ctx.fillStyle = C.ink3; ctx.fillText(v.toFixed(sy < 1 ? 1 : 0), L - 8, y);
      }
      // x ticks
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      const sx = Math.max(1, Math.round(niceStep((V.b - V.a) / (w < 420 ? 4 : 6))));
      for (let i = Math.ceil(V.a / sx) * sx; i <= V.b + 1e-9; i += sx) {
        if (i < 0) continue;
        ctx.fillStyle = C.ink3; ctx.fillText(o.xTick(i), xOf(i), h - 8);
      }

      ctx.save();
      ctx.beginPath(); ctx.rect(L - 1, T - 6, pw + 2, ph + 12); ctx.clip();

      // marks (e.g. a rules change)
      (o.marks ? o.marks() : []).forEach((mk) => {
        if (mk.i < V.a || mk.i > V.b) return;
        const x = Math.round(xOf(mk.i)) + 0.5;
        ctx.strokeStyle = C.ink3; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(x, T - 6); ctx.lineTo(x, T + ph); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.ink2; ctx.textAlign = "left"; ctx.fillText(mk.label, x + 5, T + 6);
      });

      // brush selection
      if (brush) {
        const xa = xOf(Math.min(brush.a, brush.b)), xb = xOf(Math.max(brush.a, brush.b));
        ctx.fillStyle = C.soft; ctx.fillRect(xa, T, xb - xa, ph);
        ctx.strokeStyle = C.accent; ctx.lineWidth = 1;
        [xa, xb].forEach((x) => { ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, T); ctx.lineTo(Math.round(x) + 0.5, T + ph); ctx.stroke(); });
      }

      // series
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      const order = S.filter((s) => s.on).sort((a, b) => (a.id === hl) - (b.id === hl));
      order.forEach((s) => {
        const dim = hl && s.id !== hl && !s.ref;
        ctx.globalAlpha = dim ? 0.28 : 1;
        ctx.strokeStyle = s.c;
        ctx.lineWidth = s.ref ? 1 : (s.id === hl ? (s.width || 1.6) + 1 : s.width || 1.6);
        ctx.setLineDash(s.dash || (s.ref ? [1, 4] : []));
        ctx.beginPath();
        if (s.ref) {
          const y = yOf(s.get(0));
          ctx.moveTo(L, y); ctx.lineTo(L + pw, y);
        } else {
          const a = Math.max(0, Math.floor(V.a) - 1), b = Math.min(Math.floor(last), Math.ceil(V.b) + 1);
          let first = true;
          for (let i = a; i <= b; i++) {
            const v = s.get(i); if (!isFinite(v)) continue;
            first ? ctx.moveTo(xOf(i), yOf(v)) : ctx.lineTo(xOf(i), yOf(v)); first = false;
          }
          if (last % 1 > 1e-6 && Math.floor(last) >= a) { const v = valAt(s, last); if (isFinite(v)) ctx.lineTo(xOf(last), yOf(v)); }
        }
        ctx.stroke();
        ctx.setLineDash([]);
        // head
        if (!s.ref && last >= V.a && last <= V.b) {
          const v = valAt(s, last);
          if (isFinite(v)) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(xOf(last), yOf(v), s.id === hl ? 3.6 : 2.6, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
      });
      ctx.restore();

      // reference labels in the right margin
      ctx.font = `400 10px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      const placed = [];
      S.filter((s) => s.ref && s.on).forEach((s) => {
        let y = yOf(s.get(0));
        if (y < T - 4 || y > T + ph + 4) return;
        placed.forEach((p) => { if (Math.abs(p - y) < 12) y = p + (y >= p ? 12 : -12); });
        placed.push(y);
        ctx.fillStyle = s.c; ctx.fillText(s.short || s.label, L + pw + 6, y);
      });

      // crosshair
      if (cross != null && cross >= V.a - 1e-6 && cross <= V.b + 1e-6) {
        const x = Math.round(xOf(cross)) + 0.5;
        ctx.strokeStyle = C.accent; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, T - 4); ctx.lineTo(x, T + ph); ctx.stroke();
        S.forEach((s) => {
          if (!s.on || s.ref) return;
          const v = s.get(cross); if (!isFinite(v)) return;
          ctx.fillStyle = C.paper2; ctx.strokeStyle = s.c; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x, yOf(v), 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
        ctx.font = `500 11px ${MONO}`; ctx.textBaseline = "top";
        const tx = o.xTick(cross), tw = ctx.measureText(tx).width + 10;
        const bx = clamp(x - tw / 2, L, L + pw - tw);
        ctx.fillStyle = C.accent; ctx.fillRect(bx, h - B + 4, tw, 17);
        ctx.fillStyle = C.paper; ctx.textAlign = "center"; ctx.fillText(tx, bx + tw / 2, h - B + 7);
      }

      drawStrip(E, V);
      readout();
      return settling;
    };

    // value of a series at a fractional index (for growing lines)
    const valAt = (s, t) => {
      const i = Math.floor(t), f = t - i;
      const a = s.get(i);
      if (f < 1e-6) return a;
      const b = s.get(i + 1);
      return isFinite(b) ? lerp(a, b, f) : a;
    };

    // ---- Strip: overview of everything, with the current window ----
    const drawStrip = (E, V) => {
      const { ctx, w, h } = fit(scv);
      ctx.clearRect(0, 0, w, h);
      const max = Math.max(1, E.max);
      let lo = Infinity, hi = -Infinity;
      const n = Math.floor(E.last);
      S.forEach((s) => { if (!s.on || s.ref) return; for (let i = 0; i <= n; i++) { const v = s.get(i); if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } });
      if (isFinite(lo)) {
        if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
        ctx.lineWidth = 1; ctx.globalAlpha = 0.75;
        S.forEach((s) => {
          if (!s.on || s.ref) return;
          ctx.strokeStyle = s.c; ctx.beginPath();
          for (let i = 0; i <= n; i++) { const x = (i / max) * w, y = 5 + (1 - (s.get(i) - lo) / (hi - lo)) * (h - 10); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
      const a = clamp(V.a / max), b = clamp(V.b / max);
      win.style.left = (a * 100).toFixed(3) + "%";
      win.style.width = (Math.max(0, b - a) * 100).toFixed(3) + "%";
      win.classList.toggle("is-zoom", !!zoom);
      const lv = Math.round(V.a), hv = Math.round(V.b);
      h0.setAttribute("aria-valuemin", "0"); h0.setAttribute("aria-valuemax", String(Math.max(0, hv - minZoom)));
      h0.setAttribute("aria-valuenow", String(lv)); h0.setAttribute("aria-valuetext", o.xName(lv));
      h1.setAttribute("aria-valuemin", String(lv + minZoom)); h1.setAttribute("aria-valuemax", String(Math.round(max)));
      h1.setAttribute("aria-valuenow", String(hv)); h1.setAttribute("aria-valuetext", o.xName(hv));
      resetBtn.disabled = !zoom;
    };

    // ---- Readout ----
    // Touch screens have nothing to point with: the idle label says tap.
    const idleTxt = matchMedia("(hover: none)").matches ? (o.idle || "Point at the chart").replace(/^Point at/, "Tap") : (o.idle || "Point at the chart");
    const readout = () => {
      const i = cross;
      xSlot.textContent = i == null ? idleTxt : o.xName(i);
      xSlot.classList.toggle("is-idle", i == null);
      S.forEach((s) => {
        const v = i == null ? (s.ref ? s.get(0) : NaN) : s.get(i);
        s.rV.textContent = isFinite(v) ? o.yFmt(v) : "–";
      });
    };
    const say = () => {
      if (cross == null) return;
      live.textContent = o.xName(cross) + ": " + S.filter((s) => s.on).map((s) => `${s.label} ${o.yFmt(s.get(s.ref ? 0 : cross))}`).join(", ") + ".";
    };

    // ---- Frame scheduling for interaction-only redraws ----
    let raf = 0;
    const request = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; if (draw()) request(); });
    };

    // ---- Zoom helpers ----
    const setZoom = (a, b, announce) => {
      const E = ext(), max = Math.max(minZoom, E.max);
      if (b < a) [a, b] = [b, a];
      a = Math.round(a); b = Math.round(b);
      if (b - a < minZoom) { const m = (a + b) / 2; a = Math.round(m - minZoom / 2); b = a + minZoom; }
      if (a < 0) { b -= a; a = 0; }
      if (b > max) { a -= b - max; b = max; a = Math.max(0, a); }
      // A range equal to the automatic view is no zoom at all: keep following the live view (and Reset stays off).
      zoom = a === E.lo && b === E.hi ? null : { a, b };
      yr = o.smoothY && !reduceNow() ? yr : null;
      if (announce) live.textContent = `Zoomed to ${o.xName(a)} to ${o.xName(b)}.`;
      request();
    };
    const resetZoom = (announce) => {
      zoom = null;
      if (announce) live.textContent = "Zoom reset: showing the full view.";
      request();
    };
    on(resetBtn, "click", () => { resetZoom(true); plot.focus({ preventScroll: true }); });

    // ---- Plot pointer: crosshair; mouse drag = brush; touch horizontal drag = crosshair scrub ----
    const idxAt = (clientX) => {
      if (!geo) return 0;
      const r = cv.getBoundingClientRect();
      return geo.iOf(clientX - r.left);
    };
    const setCross = (i) => {
      const V = view();
      const c = i == null ? null : clamp(Math.round(i), Math.max(0, Math.ceil(V.a - 1e-6)), Math.min(maxCross(), Math.floor(V.b + 1e-6)));
      if (c === cross) return;
      cross = c;
      if (o.onCross) o.onCross(cross);
      request();
    };
    let down = null;
    on(plot, "pointerdown", (e) => {
      if (e.button > 0) return;
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType, i: idxAt(e.clientX), brushing: false };
      if (e.pointerType !== "mouse") setCross(down.i);
      if (e.pointerType === "mouse") { try { plot.setPointerCapture(e.pointerId); } catch (_) {} }
    });
    on(plot, "pointermove", (e) => {
      if (down && e.pointerId === down.id) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (down.type === "mouse") {
          if (!down.brushing && Math.abs(dx) > 6) down.brushing = true;
          if (down.brushing) { brush = { a: down.i, b: idxAt(e.clientX) }; setCross(idxAt(e.clientX)); request(); return; }
        } else if (Math.abs(dx) > Math.abs(dy)) {
          // a horizontal touch drag reads along the line; vertical movement belongs to the page
          setCross(idxAt(e.clientX));
          return;
        }
      }
      if (e.pointerType === "mouse" && !down) setCross(idxAt(e.clientX));
    });
    const up = (e) => {
      if (!down || e.pointerId !== down.id) return;
      if (down.brushing && brush) {
        const a = Math.min(brush.a, brush.b), b = Math.max(brush.a, brush.b);
        brush = null;
        if (b - a >= 1) setZoom(a, b, true); else request();
      }
      down = null;
    };
    on(plot, "pointerup", up);
    on(plot, "pointercancel", (e) => { if (down && e.pointerId === down.id) { brush = null; down = null; request(); } });
    on(plot, "pointerleave", (e) => { if (e.pointerType === "mouse" && !down) setCross(null); });

    on(plot, "keydown", (e) => {
      const V = view();
      const lo = Math.max(0, Math.ceil(V.a - 1e-6)), hi = Math.min(maxCross(), Math.floor(V.b + 1e-6));
      let i = cross;
      if (e.key === "ArrowLeft") i = i == null ? hi : i - 1;
      else if (e.key === "ArrowRight") i = i == null ? lo : i + 1;
      else if (e.key === "Home") i = lo;
      else if (e.key === "End") i = hi;
      else if (e.key === "Escape" && cross != null) { setCross(null); e.preventDefault(); return; }
      else return;
      e.preventDefault();
      setCross(clamp(i, lo, hi));
      clearTimeout(plot._t); plot._t = setTimeout(say, 120);
    });
    on(plot, "blur", () => { if (!down) setCross(null); });

    // ---- Strip: drag edges, drag the window, or sweep a new range (pan-y keeps vertical scroll) ----
    let sd = null;
    const stripIdx = (clientX) => { const r = strip.getBoundingClientRect(); return clamp((clientX - r.left) / Math.max(1, r.width)) * Math.max(1, ext().max); };
    on(strip, "pointerdown", (e) => {
      if (e.button > 0) return;
      const V = view(), i = stripIdx(e.clientX);
      const mode = e.target === h0 ? "a" : e.target === h1 ? "b" : e.target === win || win.contains(e.target) ? "pan" : "new";
      sd = { id: e.pointerId, x: e.clientX, y: e.clientY, mode, i, a: V.a, b: V.b, live: e.pointerType === "mouse" };
      if (sd.live) { try { strip.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); }
    });
    on(strip, "pointermove", (e) => {
      if (!sd || e.pointerId !== sd.id) return;
      const dx = e.clientX - sd.x, dy = e.clientY - sd.y;
      if (!sd.live) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) { sd = null; return; }     // vertical intent: let the page scroll
        sd.live = true;
        try { strip.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const i = stripIdx(e.clientX), d = i - sd.i;
      if (sd.mode === "a") setZoom(Math.min(sd.a + d, sd.b - minZoom), sd.b);
      else if (sd.mode === "b") setZoom(sd.a, Math.max(sd.b + d, sd.a + minZoom));
      else if (sd.mode === "pan") { const wd = sd.b - sd.a; let a = clamp(sd.a + d, 0, Math.max(0, ext().max - wd)); setZoom(a, a + wd); }
      else setZoom(sd.i, i);
    });
    const sup = (e) => {
      if (!sd || e.pointerId !== sd.id) return;
      if (sd.live && zoom) live.textContent = `Zoomed to ${o.xName(zoom.a)} to ${o.xName(zoom.b)}.`;
      sd = null;
    };
    on(strip, "pointerup", sup);
    on(strip, "pointercancel", sup);
    [[h0, "a"], [h1, "b"]].forEach(([el, edge]) => on(el, "keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
      const V = view(), max = ext().max;
      let a = V.a, b = V.b;
      if (step) { if (edge === "a") a = clamp(a + step, 0, b - minZoom); else b = clamp(b + step, a + minZoom, max); }
      else if (e.key === "Home") { if (edge === "a") a = 0; else b = a + minZoom; }
      else if (e.key === "End") { if (edge === "a") a = b - minZoom; else b = max; }
      else return;
      e.preventDefault();
      setZoom(a, b);
      clearTimeout(el._t); el._t = setTimeout(() => { live.textContent = zoom ? `Showing ${o.xName(zoom.a)} to ${o.xName(zoom.b)}.` : "Showing the full view."; }, 200);
    }));

    // ---- Resize + theme ----
    let ro = null;
    if ("ResizeObserver" in window) { ro = new ResizeObserver(() => request()); ro.observe(plot); ro.observe(strip); }
    else on(window, "resize", request);
    on(window, "ak:theme", () => requestAnimationFrame(() => { colors(); request(); }));

    S.forEach((s) => s.rEl.classList.toggle("is-off", !s.on));

    return {
      draw,
      request,
      reset: () => { zoom = null; cross = null; brush = null; yr = null; request(); },
      resetZoom,
      get zoomed() { return !!zoom; },
      get cross() { return cross; },
      setHighlight: (sid) => { if (hl === sid) return; hl = sid; request(); },
      recolor: () => { colors(); request(); },
      destroy: () => { ac.abort(); if (ro) ro.disconnect(); cancelAnimationFrame(raf); raf = 0; },
    };
  };
})();
