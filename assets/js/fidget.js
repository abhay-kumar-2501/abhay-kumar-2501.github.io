/* Fidgets: plucked section rules (site-wide) and a throwable ticker (home).
   Loaded by site.js on every page. Nothing moves until the visitor acts. */
(() => {
  const AK = window.AK || {}, root = AK.root || "", reduce = !!AK.reduce;
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = root + "assets/css/fidget.css?v=1";
  document.head.append(l);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Plucked rules ---------- */
  if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches && "IntersectionObserver" in window) {
    const NS = "http://www.w3.org/2000/svg", H = 24, M = H / 2;
    const live = new Set(), ringing = new Set();
    let raf = 0;
    const shape = (s, a) => s.p.setAttribute("d", `M0 ${M} Q${s.x} ${M + 2 * a} 1000 ${M}`);
    const tick = (now) => {
      ringing.forEach((s) => {
        const t = now - s.t0;
        if (t > 900) { shape(s, 0); ringing.delete(s); return; }
        shape(s, s.a * Math.exp(-t / 190) * Math.cos(t * 0.044));
      });
      raf = ringing.size ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e) => {
      if (e.pointerType !== "mouse") return;
      live.forEach((s) => {
        const r = s.el.getBoundingClientRect(), rel = e.clientY - r.bottom, dt = Math.max(8, e.timeStamp - s.lt);
        if (s.lr !== null && (s.lr < 0) !== (rel < 0) && e.clientX >= r.left && e.clientX <= r.right) {
          const vy = (rel - s.lr) / dt * 16;
          s.a = Math.sign(vy) * clamp(Math.abs(vy) * 0.6, 2, 12);
          s.x = (e.clientX - r.left) / r.width * 1000;
          s.t0 = performance.now();
          ringing.add(s);
          if (!raf) raf = requestAnimationFrame(tick);
        }
        s.lr = rel; s.lt = e.timeStamp;
      });
    };
    const hooked = new WeakSet();
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      const s = en.target._ak;
      if (en.isIntersecting) {
        live.add(s); s.lr = null;
        const par = s.el.parentElement;
        if (!hooked.has(par)) { hooked.add(par); par.addEventListener("pointermove", onMove, { passive: true }); }
      } else live.delete(s);
    }));
    document.querySelectorAll(".sect-head").forEach((el) => {
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "ak-string");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("viewBox", `0 0 1000 ${H}`);
      svg.setAttribute("preserveAspectRatio", "none");
      const p = document.createElementNS(NS, "path");
      p.setAttribute("vector-effect", "non-scaling-stroke");
      svg.append(p);
      const s = { el, p, x: 500, a: 0, t0: 0, lr: null, lt: 0 };
      shape(s, 0);
      el._ak = s;
      el.classList.add("is-string");
      el.append(svg);
      io.observe(el);
    });
  }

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
