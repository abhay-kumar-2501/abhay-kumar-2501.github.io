/* =========================================================
   Case 02.2: the method, one step at a time
   Every step is a button; Prev and Next walk the same path. Without JavaScript every
   step's text simply shows in order.
   ========================================================= */
(() => {
  "use strict";
  const root = document.getElementById("ag-method");
  if (!root) return;
  const steps = [...root.querySelectorAll(".ag-m-step")];
  const panes = [...root.querySelectorAll(".ag-m-pane")];
  const prev = root.querySelector('[data-m="prev"]'), next = root.querySelector('[data-m="next"]');
  const count = root.querySelector(".ag-m-count");
  const panel = root.querySelector(".ag-m-panel");
  if (!steps.length || steps.length !== panes.length) return;
  let cur = -1;

  const go = (i, focusStep) => {
    i = Math.max(0, Math.min(steps.length - 1, i));
    if (i === cur) return;
    cur = i;
    steps.forEach((b, k) => {
      if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.classList.toggle("is-done", k < i);
    });
    panes.forEach((p, k) => { p.hidden = k !== i; });
    root.style.setProperty("--m", String(i / (steps.length - 1)));
    root.dataset.step = String(i);
    const had = document.activeElement;
    prev.disabled = i === 0;
    next.disabled = i === steps.length - 1;
    // A nav button that just became disabled would drop focus to the page; hand it to its partner.
    if (had === prev && prev.disabled) next.focus({ preventScroll: true });
    if (had === next && next.disabled) prev.focus({ preventScroll: true });
    count.textContent = `Step ${i + 1} of ${steps.length}`;
    if (focusStep) steps[i].focus({ preventScroll: true });
  };

  steps.forEach((b, k) => b.addEventListener("click", () => go(k)));

  // The loop under the diagram is a button too: it follows the loop, step 6 (Review) back to step 2
  // (Rules), and from anywhere else it goes to step 6, where the loop starts.
  const loop = root.querySelector(".ag-m-loopb");
  const syncLoop = () => {
    if (!loop) return;
    loop.setAttribute("aria-label", cur === 5 ? "Follow the loop: back from step 6, Review, to step 2, Rules" : "Go to step 6, Review, where the loop back to the rules starts");
  };
  if (loop) loop.addEventListener("click", () => {
    go(cur === 5 ? 1 : 5);
    syncLoop();
    loop.classList.remove("is-spin"); void loop.offsetWidth; loop.classList.add("is-spin");
  });
  [prev, next, ...steps].forEach((b) => b.addEventListener("click", syncLoop));
  prev.addEventListener("click", () => go(cur - 1));
  next.addEventListener("click", () => go(cur + 1));
  root.classList.add("is-live");
  panel.setAttribute("aria-live", "polite");
  go(0);
  syncLoop();
})();
