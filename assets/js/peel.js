/* Source slips (home §05). Loaded by site.js when the page has figure tiles.
   Each tile gets a "Source" tab hanging from its top rule. Pull it down (or click it) and a paper slip unrolls
   from the rule with the figure's source, read from the data-prov attributes already on the number.
   Transform and opacity only; one spring per slip, stopped at rest. Styles: assets/css/peel.css */
(() => {
  const AK = window.AK;
  if (!AK || AK.peel) return;
  const tiles = [...document.querySelectorAll(".figs .fig")].filter((f) => f.querySelector("[data-prov]"));
  if (!tiles.length) return;
  AK.peel = true;   // craft.js leaves these figures to the slips
  const root = AK.root || "", reduce = !!AK.reduce, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = root + "assets/css/peel.css?v=1";
  document.head.append(l);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  tiles.forEach((fig, i) => {
    const src = fig.querySelector("[data-prov]");
    // Undo the craft.js tooltip if it got here first.
    src.classList.remove("ak-prov-t", "is-open");
    if (src.getAttribute("tabindex") === "0") src.removeAttribute("tabindex");
    const db = (src.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && !/^ak-prov-d/.test(id)).join(" ");
    if (db) src.setAttribute("aria-describedby", db); else src.removeAttribute("aria-describedby");

    const h = src.dataset.provHref || "", href = h ? (/^(https?:|mailto:)/.test(h) ? h : root + h) : "";
    const num = src.textContent.replace(/\s+/g, " ").trim();
    const id = "peel-s" + (i + 1);
    const tab = document.createElement("button");
    tab.type = "button"; tab.className = "peel-tab";
    tab.setAttribute("aria-expanded", "false"); tab.setAttribute("aria-controls", id);
    tab.innerHTML = `<span class="peel-tab-t">Source <span aria-hidden="true">↓</span></span>`;
    tab.setAttribute("aria-label", `Source for ${num}`);
    const slip = document.createElement("div");
    slip.className = "peel-slip"; slip.id = id;
    slip.innerHTML = `<span class="label peel-k">Where <b class="figure">${esc(num)}</b> comes from</span><p class="peel-p">${esc(src.dataset.prov)}</p>` +
      (href ? `<a class="peel-a link-u" href="${esc(href)}">${esc(src.dataset.provLink || "See it in context")} <span aria-hidden="true">→</span></a>` : "");
    fig.append(tab, slip);   // the slip follows its tab in the tab order

    let p = 0, open = false;
    const paint = (x) => {
      p = clamp(x, 0, 1);
      slip.style.transform = reduce ? "none" : `perspective(600px) rotateX(${(-80 * (1 - p)).toFixed(2)}deg)`;
      slip.style.opacity = String(clamp(p * 2.2, 0, 1));
      slip.style.visibility = p > 0.002 ? "visible" : "hidden";
    };
    const sp = AK.spring ? AK.spring(paint, { stiffness: 320, damping: 26, precision: 0.002 }) : { set: (t) => paint(t) };
    paint(0);
    const setOpen = (o, snap) => {
      open = o;
      fig.classList.toggle("is-peeled", o);
      tab.setAttribute("aria-expanded", String(o));
      tab.querySelector(".peel-tab-t").innerHTML = o ? `Close <span aria-hidden="true">↑</span>` : `Source <span aria-hidden="true">↓</span>`;
      if (o) slip.style.visibility = "visible";   // its link is reachable with Tab at once, not a frame later
      sp.set(o ? 1 : 0, snap);
    };

    // Pull: the slip follows the pointer 1:1; on release it springs open past 40% (or on a downward flick), else shuts.
    let drag = null, moved = false;
    tab.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || reduce) return;
      drag = { y: e.clientY, p0: p, h: Math.max(60, slip.offsetHeight), id: e.pointerId, hist: [[e.timeStamp, e.clientY]] };
      moved = false;
    });
    tab.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (!moved) {
        if (Math.abs(dy) < 5) return;
        moved = true;
        fig.classList.add("is-pulling");
        try { tab.setPointerCapture(e.pointerId); } catch (err) {}
      }
      drag.hist.push([e.timeStamp, e.clientY]);
      if (drag.hist.length > 5) drag.hist.shift();
      sp.set(drag.p0 + dy / drag.h, true);
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      fig.classList.remove("is-pulling");
      if (!moved) return;   // a plain tap: the click handler toggles
      const a = d.hist[0], b = d.hist[d.hist.length - 1], dt = b[0] - a[0];
      const v = dt > 0 && e.timeStamp - b[0] < 90 ? (b[1] - a[1]) / dt : 0;
      setOpen(Math.abs(v) > 0.5 ? v > 0 : p > 0.4);
    };
    tab.addEventListener("pointerup", end);
    tab.addEventListener("pointercancel", end);
    tab.addEventListener("click", () => {
      if (moved) { moved = false; return; }
      setOpen(!open);
    });
    fig.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); tab.focus(); }
    });
  });
})();
