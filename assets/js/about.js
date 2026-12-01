/* =========================================================
   04 — About & Contact
   Interest tiles (line drawings; toys in about-play.js), status-board clock,
   copy-to-clipboard for the email address.
   ========================================================= */
(() => {
  const AK = window.AK || {};
  const reduce = AK.reduce ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EMAIL = AK.EMAIL || "codeabhay3@gmail.com";

  // Keep links in sync with the shared runtime.
  if (AK.RESUME) document.querySelectorAll("[data-resume]").forEach((a) => (a.href = AK.RESUME));
  if (AK.LINKEDIN) document.querySelectorAll("[data-linkedin]").forEach((a) => (a.href = AK.LINKEDIN));
  document.querySelectorAll("[data-email]").forEach((a) => (a.href = "mailto:" + EMAIL));

  /* ---------- Waveform (The Weeknd tile) ---------- */
  const wave = document.querySelector(".wave");
  if (wave) {
    const NS = "http://www.w3.org/2000/svg";
    const N = 44, x0 = 20, x1 = 300, mid = 70, w = (x1 - x0) / N;
    const axis = document.createElementNS(NS, "path");
    axis.setAttribute("d", `M${x0} ${mid} H${x1}`);
    axis.setAttribute("class", "wave-axis");
    wave.append(axis);
    for (let i = 0; i < N; i++) {
      // Deterministic, music-like envelope — decorative, not data.
      const t = i / (N - 1);
      const env = Math.sin(Math.PI * t) * 0.75 + 0.25;
      const h = Math.max(6, (Math.abs(Math.sin(i * 1.7) * 0.6 + Math.sin(i * 0.43) * 0.4)) * 96 * env);
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", (x0 + i * w + w * 0.2).toFixed(2));
      r.setAttribute("width", (w * 0.6).toFixed(2));
      r.setAttribute("y", (mid - h / 2).toFixed(2));
      r.setAttribute("height", h.toFixed(2));
      r.setAttribute("rx", "1");
      r.style.setProperty("--wd", `${((i * 0.137) % 1.1).toFixed(3)}s`);
      wave.append(r);
    }
  }

  /* ---------- Tiles: on touch there is no hover, so drawings draw when they scroll in.
     The toys themselves live in about-play.js; tapping a tile no longer resets it. ---------- */
  const tiles = [...document.querySelectorAll(".tile")];
  const noHover = matchMedia("(hover: none)").matches;
  tiles.forEach((tile) => {
    const art = tile.querySelector(".tile-art");
    if (!art) return;
    // On-object cue inside each drawing; it fades after the first interaction.
    const cue = document.createElement("span");
    cue.className = "tile-cue";
    cue.setAttribute("aria-hidden", "true");
    cue.textContent = tile.dataset.cue || (noHover ? "Tap to play" : "Hover to draw");
    art.append(cue);
    tile.addEventListener("mouseenter", () => tile.classList.add("was-on"));
    tile.addEventListener("focusin", () => tile.classList.add("was-on"));
    if (noHover) tile.addEventListener("ak:in", () => setTimeout(() => tile.classList.add("is-on", "was-on"), 350));
  });

  /* ---------- Status board clock (local time in University Park) ---------- */
  const clock = document.querySelector("[data-clock]");
  if (clock) {
    let fmt;
    try { fmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/New_York" }); } catch (e) {}
    const tick = () => { if (fmt) clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 20000);
  }

  /* ---------- Copy email + toast ---------- */
  const toast = document.querySelector(".toast");
  let toastT = 0;
  const say = (msg) => {
    if (!toast) return;
    clearTimeout(toastT);
    toast.textContent = msg;
    toast.classList.remove("show");
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("show")));
    toastT = setTimeout(() => toast.classList.remove("show"), 2400);
  };
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;left:-9999px";
      document.body.append(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (err) {}
      ta.remove();
      return ok;
    }
  };
  const btn = document.querySelector(".mail-copy");
  if (btn) {
    const label = btn.querySelector(".mail-copy-t");
    btn.addEventListener("click", async () => {
      const ok = await copyText(EMAIL);
      say(ok ? `Copied ${EMAIL}` : "Couldn’t copy. Select the address instead.");
      if (!ok) return;
      btn.classList.add("is-done");
      label.textContent = "Copied";
      setTimeout(() => { btn.classList.remove("is-done"); label.textContent = "Copy"; }, 2000);
    });
  }
})();
