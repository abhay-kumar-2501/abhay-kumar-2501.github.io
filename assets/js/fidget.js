/* Fidgets: a throwable ticker (home). Every item links to its source, and a click that ends a drag is swallowed.
   Loaded by site.js on every page. Nothing moves until the visitor acts. */
(() => {
  const AK = window.AK || {}, root = AK.root || "", reduce = !!AK.reduce;
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = root + "assets/css/fidget.css?v=2";
  document.head.append(l);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Throwable ticker ---------- */
  document.querySelectorAll(".ticker").forEach((tk) => {
    const tr = tk.querySelector(".ticker-track");
    if (!tr) return;
    tk.classList.add("is-throw");
    const dur = (parseFloat(getComputedStyle(tr).animationDuration) || 48) * 1000;
    let x = 0, v = 0, half = 1, held = false, down = null, dragged = false, hover = false, inView = true, raf = 0, last = 0, hist = [];
    const wrap = () => { x = -((((-x) % half) + half) % half); tr.style.transform = `translateX(${x}px)`; };
    const take = () => {
      half = tr.scrollWidth / 2 || 1;
      if (!held) {
        const m = getComputedStyle(tr).transform;
        x = m && m !== "none" ? new DOMMatrixReadOnly(m).m41 : 0;
        held = true; tk.classList.add("is-held");
      }
      cancelAnimationFrame(raf); raf = 0;
    };
    const release = () => { // hand the strip back to the CSS animation at the same phase
      cancelAnimationFrame(raf); raf = 0;
      if (reduce) return;
      tr.style.animationDelay = `${-((-x) / half) * dur}ms`;
      tr.style.transform = "";
      held = false; tk.classList.remove("is-held");
    };
    const step = (now) => {
      const dt = Math.min(48, now - last); last = now;
      const target = hover ? 0 : -half / dur, k = Math.pow(0.94, dt / 16.7);
      v = target + (v - target) * k;
      x += v * dt; wrap();
      if (Math.abs(v - target) < 0.004 || !inView) release();
      else raf = requestAnimationFrame(step);
    };
    tk.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      down = { x: e.clientX, id: e.pointerId, x0: 0 }; dragged = false; hist = [];
    });
    tk.addEventListener("pointermove", (e) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x;
      if (!dragged) {
        if (Math.abs(dx) <= 5) return;
        dragged = true; take(); down.x0 = x - dx;
        try { tk.setPointerCapture(e.pointerId); } catch (err) {}
        tk.classList.add("is-grabbing");
      }
      x = down.x0 + dx; wrap();
      hist.push([e.timeStamp, e.clientX]);
      if (hist.length > 5) hist.shift();
    });
    const end = (e) => {
      if (!down || e.pointerId !== down.id) return;
      down = null; tk.classList.remove("is-grabbing");
      if (!dragged || reduce) return;
      const a = hist[0], b = hist[hist.length - 1];
      v = a && b && b[0] - a[0] > 0 && e.timeStamp - b[0] < 80 ? clamp((b[1] - a[1]) / (b[0] - a[0]), -4, 4) : 0;
      last = performance.now();
      raf = requestAnimationFrame(step);
    };
    tk.addEventListener("pointerup", end);
    tk.addEventListener("pointercancel", end);
    tk.addEventListener("click", (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
    tk.addEventListener("dragstart", (e) => e.preventDefault());
    tk.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = true; });
    tk.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hover = false; });
    if ("IntersectionObserver" in window) new IntersectionObserver((en) => { inView = en[0].isIntersecting; }).observe(tk);
  });
})();
