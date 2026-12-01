/* =========================================================
   Home hero — "Make the call".
   Four short rounds, each a real result from the site: the
   visitor makes a guess, then sees what actually happened, with
   a link into the matching case or tool. Ends on the three
   questions I can't answer yet.
   - The panel's static HTML is the "skipped" state (all four
     answers as a list); this script upgrades it and reuses that
     HTML when the visitor skips.
   - Round 1 draws the study's real holdout curves from
     assets/data/sentiment.json (traced from the report's chart).
   - Progress is kept in sessionStorage, so a reload or a trip to
     a case study resumes where the visitor left off.
   - No scores, no timers that advance rounds, no autoplay.
   ========================================================= */
(() => {
  const AK = window.AK;
  const panel = document.getElementById("call");
  if (!AK || !panel) return;
  const { clamp, reduce } = AK;
  const R = AK.root || "";
  const KEY = "ak-call";
  const MINUS = "−";

  /* ---------- Content (every figure is already on the site) ---------- */
  const pct = (v) => (v > 0 ? "+" : v < 0 ? MINUS : "") + Math.abs(v) + "%";
  const pctWords = (v) => (v < 0 ? "minus " : v > 0 ? "plus " : "") + Math.abs(v) + " percent";
  const ROUNDS = [
    {
      name: "the holdout return", kind: "chart",
      prompt: "We trained a model on 6.5M news stories, then tested it on 522 trading days it had never seen. Buy-and-hold made +47.09%. Where did our strategy finish?",
      min: -50, max: 75, start: 0, actual: -12.95, actualLabel: MINUS + "12.95%", actualClass: "down",
      fmt: pct, words: pctWords, scale: [MINUS + "50%", "+75%"],
      help: "Drag the blue handle to your guess.",
      reveal: (g) => `<b class="down">${MINUS}12.95%.</b> You said ${g}. The validation run had looked like skill. The holdout said otherwise, and the holdout is the result.`,
      link: ["work/sentiment.html", "Read what went wrong"],
    },
    {
      name: "the hit rate", kind: "slider",
      prompt: "On those 522 days, how often did the model call the next day’s direction right?",
      min: 30, max: 70, start: 60, actual: 49.81, actualLabel: "49.81%",
      fmt: (v) => v + "%", words: (v) => v + " percent", scale: ["30%", "50%", "70%"],
      help: "Slide to your guess.",
      reveal: () => "<b>49.81%.</b> A coin flip. Good news about the market was already in the price by the time it was published.",
      link: ["work/sentiment.html#ch3", "See what the model kept"],
    },
    {
      name: "the merger savings", kind: "slider",
      prompt: "A merger’s procurement savings add up to $32M on a first pass. How much holds up once every dollar is traced to its source rows?",
      min: 0, max: 32, start: 24, band: [6, 13], actualLabel: "$6–13M",
      fmt: (v) => "$" + v + "M", words: (v) => "$" + v + " million", scale: ["$0", "$16M", "$32M"],
      help: "Slide to your guess.",
      reveal: () => "<b>$6–13M.</b> I built Tie-Out to walk a figure like this down, one vendor match at a time. If its number looks wrong to you, I’d like to know.",
      link: ["work/index.html#shipped", "Try Tie-Out"],
    },
    {
      name: "the AI share", kind: "slider",
      prompt: "Of each dollar in an S&P 500 fund, how many cents sit in the six companies building AI’s data centers?",
      min: 0, max: 50, start: 5, actual: 16, actualLabel: "16¢",
      fmt: (v) => v + "¢", words: (v) => v + " cents", scale: ["0¢", "25¢", "50¢"],
      help: "Slide to your guess.",
      reveal: () => "<b>16 cents.</b> Those six companies have promised $1.7 trillion in borrowing and leases. What happens to the fund if the build-out doesn’t pay off? I don’t know yet.",
      link: ["work/index.html#shipped", "Try Lookthrough"],
    },
  ];
  const QUESTIONS = [
    "Is there a news-sentiment edge at intraday speed?",
    "Where do AI agents behave like the people they stand in for, and where don’t they?",
    "What happens to an index fund if the AI build-out doesn’t pay off?",
  ];
  const MAIL = "mailto:" + (AK.EMAIL || "codeabhay3@gmail.com") + "?subject=" + encodeURIComponent("A question about your site");

  /* ---------- State (sessionStorage; survives reloads and case-study detours) ---------- */
  const fresh = () => ({ mode: "play", r: 0, revealed: false, g: ROUNDS.map(() => null), cur: ROUNDS.map((x) => x.start) });
  let st = fresh();
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (s && ["play", "end", "skip"].includes(s.mode) && s.r >= 0 && s.r < ROUNDS.length && Array.isArray(s.g) && Array.isArray(s.cur)) st = s;
  } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  /* ---------- Round 1 data ---------- */
  let data = null, dataFailed = false;
  const dataReady = fetch(R + "assets/data/sentiment.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => { data = d.holdout.rows; })
    .catch(() => { dataFailed = true; });

  /* ---------- Shell ---------- */
  const skipHTML = panel.querySelector(".call-static").innerHTML;   // the no-JS list, reused as the skipped state
  panel.classList.add("is-live");
  panel.innerHTML = `
    <div class="call-head">
      <span class="label call-label"></span>
      <span class="call-ticks" aria-hidden="true">${ROUNDS.map(() => "<i></i>").join("")}</span>
    </div>
    <div class="call-view"></div>
    <div class="call-print" aria-hidden="true">${skipHTML}</div>`; // paper gets the four answers, not a game (print.css)
  const label = panel.querySelector(".call-label");
  const ticks = [...panel.querySelectorAll(".call-ticks i")];
  const view = panel.querySelector(".call-view");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  const setTicks = (on, done) => ticks.forEach((t, i) => { t.classList.toggle("is-on", i === on); t.classList.toggle("is-done", i < done); });
  // Keep the panel from shrinking when a round gives way to the end card or the list (side-by-side layout only),
  // so the hero doesn't jump under the pointer.
  const holdHeight = () => {
    panel.style.minHeight = innerWidth > 900 && panel.offsetHeight ? panel.offsetHeight + "px" : "";
  };
  const focus = (el) => { if (el) try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } };

  /* ---------- Round view ---------- */
  let cleanup = null;
  const renderRound = (opts = {}) => {
    if (cleanup) { cleanup(); cleanup = null; }
    const i = st.r, Q = ROUNDS[i];
    const v0 = st.revealed && st.g[i] != null ? st.g[i] : st.cur[i];
    label.textContent = `Question ${i + 1} of ${ROUNDS.length} · Make the call`;
    setTicks(i, i + (st.revealed ? 1 : 0));
    panel.dataset.round = String(i + 1);

    const isChart = Q.kind === "chart";
    const scale = Q.scale.map((s) => `<span>${s}</span>`).join("");
    view.innerHTML = `
      <h2 class="call-prompt" id="call-q" tabindex="-1">${esc(Q.prompt)}</h2>
      <div class="call-stage call-stage--${Q.kind}">
        <div class="call-read">
          <span class="cr-item"><span class="cr-k">Your call</span><output class="cr-v figure" for="call-ctl">${Q.fmt(v0)}</output></span>
          <span class="cr-item cr-actual"><span class="cr-k">Actual</span><b class="figure ${Q.actualClass || ""}">${Q.actualLabel}</b></span>
        </div>
        ${isChart ? `
        <div class="cc">
          <svg class="cc-svg" aria-hidden="true">
            <defs><clipPath id="cc-clip"><rect class="cc-clip-r" x="0" y="0" width="0" height="0"/></clipPath></defs>
            <g class="cc-grid"></g>
            <path class="cc-bh"/>
            <line class="cc-guess"/>
            <path class="cc-st" clip-path="url(#cc-clip)"/>
          </svg>
          <div class="cc-labels" aria-hidden="true"></div>
          <span class="cc-end cc-end--bh" aria-hidden="true">Buy &amp; hold <b class="figure up">+47.09%</b></span>
          <span class="cc-end cc-end--st" aria-hidden="true">Strategy <b class="figure down">${MINUS}12.95%</b></span>
          <i class="cc-dot cc-dot--bh" aria-hidden="true"></i><i class="cc-dot cc-dot--st" aria-hidden="true"></i>
          <span class="cc-handle" aria-hidden="true"></span>
        </div>
        <div class="cm cm--chart">
          <input class="call-range" id="call-ctl" type="range" min="${Q.min}" max="${Q.max}" step="1" value="${v0}" aria-label="Your guess for the strategy’s return" aria-describedby="call-q">
          <div class="cm-scale" aria-hidden="true">${scale}</div>
        </div>
        <p class="note cc-src">Holdout, Jan 2024 – Jan 2026. Traced from the study’s holdout chart; figures from the final report.</p>` : `
        <div class="cm">
          <div class="cm-track">
            <span class="cm-actual" aria-hidden="true"><span class="cm-actual-t">${Q.actualLabel}</span></span>
            <input class="call-range call-slider" id="call-ctl" type="range" min="${Q.min}" max="${Q.max}" step="1" value="${v0}" aria-label="Your guess" aria-describedby="call-q">
          </div>
          <div class="cm-scale" aria-hidden="true">${scale}</div>
        </div>`}
      </div>
      <div class="call-out" aria-live="polite">
        <p class="call-help">${Q.help}</p>
      </div>
      <div class="call-foot">
        <button class="call-go" type="button">Show me</button>
        <button class="call-skip" type="button">Skip to the answers</button>
      </div>`;

    const stage = view.querySelector(".call-stage");
    const ctl = view.querySelector(".call-range");
    const out = view.querySelector(".cr-v");
    const go = view.querySelector(".call-go");
    const skip = view.querySelector(".call-skip");
    const outBox = view.querySelector(".call-out");
    let value = v0;

    /* -- chart geometry (round 1) -- */
    let chart = null;
    if (isChart) chart = makeChart(view.querySelector(".cc"), Q);

    const set = (v, fromCtl) => {
      value = clamp(Math.round(v), Q.min, Q.max);
      if (!fromCtl) ctl.value = String(value);
      ctl.setAttribute("aria-valuetext", Q.words(value));
      out.textContent = Q.fmt(value);
      st.cur[i] = value; save();
      if (chart) chart.guess(value);
      else placeActual();
    };

    // Rounds 2–4: the actual marker sits on the same scale as the thumb (28px thumb).
    const placeActual = () => {
      if (isChart) return;
      const m = view.querySelector(".cm-actual");
      const f = (x) => (x - Q.min) / (Q.max - Q.min);
      if (Q.band) {
        m.style.setProperty("--a", f(Q.band[0]).toFixed(4));
        m.style.setProperty("--b", f(Q.band[1]).toFixed(4));
        m.classList.add("is-band");
      } else {
        m.style.setProperty("--a", f(Q.actual).toFixed(4));
        m.style.setProperty("--b", f(Q.actual).toFixed(4));
      }
    };

    const lock = () => {
      ctl.disabled = true;
      stage.classList.add("is-revealed");
      panel.classList.add("is-revealed");
    };
    const showReveal = (instant) => {
      const g = st.g[i];
      lock();
      setTicks(i, i + 1);
      const last = i === ROUNDS.length - 1;
      outBox.innerHTML = `<p class="call-reveal" tabindex="-1">${Q.reveal(Q.fmt(g))}</p>
        <a class="call-link link-u" href="${R + Q.link[0]}">${Q.link[1]} <span class="arr" aria-hidden="true">→</span></a>`;
      go.innerHTML = last ? "Three I can’t answer yet <span class=\"arr\" aria-hidden=\"true\">→</span>" : "Next question <span class=\"arr\" aria-hidden=\"true\">→</span>";
      if (chart) chart.reveal(instant || reduce);
      if (!instant) focus(outBox.querySelector(".call-reveal"));
    };

    const showMe = () => {
      if (st.revealed) return next();
      st.g[i] = value; st.revealed = true; save();
      showReveal(false);
    };
    const next = () => {
      if (st.r < ROUNDS.length - 1) {
        st.r += 1; st.revealed = false; save();
        renderRound({ focusCtl: true });
      } else {
        st.mode = "end"; save();
        renderEnd(true);
      }
    };

    ctl.addEventListener("input", () => set(parseFloat(ctl.value), true));
    ctl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); showMe(); }
      else if (e.key === "PageUp") { e.preventDefault(); set(value + 10); }
      else if (e.key === "PageDown") { e.preventDefault(); set(value - 10); }
    });
    if (chart) {
      ctl.addEventListener("focus", () => chart.el.classList.toggle("is-focus", ctl.matches(":focus-visible")));
      ctl.addEventListener("blur", () => chart.el.classList.remove("is-focus"));
      chart.onDrag = (v) => { if (!st.revealed) { set(v); chart.el.classList.add("is-touched"); } };
    }
    go.addEventListener("click", showMe);
    skip.addEventListener("click", () => { st.mode = "skip"; save(); renderSkip(true); });

    set(value);
    placeActual();
    if (st.revealed && st.g[i] != null) showReveal(true);
    else if (chart && i === 0 && !reduce && !opts.noPulse) chart.el.classList.add("is-pulse");
    if (opts.focusCtl) focus(ctl);
    cleanup = () => { if (chart) chart.destroy(); };
  };

  /* ---------- Round 1 chart: buy-and-hold drawn, strategy hidden, guess handle on the right edge ---------- */
  function makeChart(el, Q) {
    const svg = el.querySelector(".cc-svg"), grid = el.querySelector(".cc-grid"), labels = el.querySelector(".cc-labels");
    const bh = el.querySelector(".cc-bh"), stp = el.querySelector(".cc-st"), gl = el.querySelector(".cc-guess");
    const clipR = el.querySelector(".cc-clip-r"), handle = el.querySelector(".cc-handle");
    const endBh = el.querySelector(".cc-end--bh"), endSt = el.querySelector(".cc-end--st");
    const dotBh = el.querySelector(".cc-dot--bh"), dotSt = el.querySelector(".cc-dot--st");
    const TICKS = [75, 50, 25, 0, -25, -50];
    let W = 0, H = 0, x0 = 0, x1 = 0, top = 0, bot = 0, g = 0, drawn = 0, anim = 0, revealed = false, dead = false;
    const api = { el, onDrag: null };
    const y = (v) => top + ((Q.max - v) / (Q.max - Q.min)) * (bot - top);
    const vAt = (py) => Q.max - ((py - top) / (bot - top)) * (Q.max - Q.min);
    const path = (col) => data.map((r, k) => (k ? "L" : "M") + (x0 + ((x1 - x0) * k) / (data.length - 1)).toFixed(1) + " " + y((r[col] - 1) * 100).toFixed(1)).join(" ");
    const put = (node, x, yy) => { node.style.transform = `translate3d(${x.toFixed(1)}px, ${yy.toFixed(1)}px, 0)`; };

    const layout = () => {
      W = el.clientWidth; H = el.clientHeight;
      if (!W || !H) return;
      x0 = 40; x1 = W - 28; top = 10; bot = H - 10;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      grid.innerHTML = TICKS.map((t) => `<line class="${t === 0 ? "is-zero" : ""}" x1="${x0}" x2="${W}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/>`).join("");
      labels.innerHTML = TICKS.map((t) => `<span style="top:${y(t).toFixed(1)}px">${pct(t)}</span>`).join("");
      clipR.setAttribute("height", H);
      if (data) {
        bh.setAttribute("d", path(1));
        stp.setAttribute("d", path(2));
      } else {
        bh.removeAttribute("d"); stp.removeAttribute("d");
      }
      const yb = y(47.09), ys = y(-12.95);
      put(dotBh, x1, yb); put(dotSt, x1, ys);
      put(endBh, x1 - 14, yb - 8); put(endSt, x1 - 14, ys + 8);
      el.classList.toggle("no-data", !data);
      draw();
    };
    const draw = () => {
      const yy = y(g);
      put(handle, x1, yy);
      gl.setAttribute("x1", x0); gl.setAttribute("y1", y(0).toFixed(1));
      gl.setAttribute("x2", x1); gl.setAttribute("y2", yy.toFixed(1));
      clipR.setAttribute("width", Math.max(0, x0 + (x1 - x0) * drawn + (drawn > 0 ? 4 : 0)).toFixed(1));
    };
    api.guess = (v) => { g = v; draw(); };
    api.reveal = (instant) => {
      if (revealed) return;
      revealed = true;
      el.classList.remove("is-pulse");
      el.classList.add("is-revealed");
      const finish = () => { cancelAnimationFrame(anim); drawn = 1; draw(); el.classList.add("is-drawn"); };
      if (instant || !data) { finish(); return; }
      const t0 = performance.now();
      const step = (t) => {
        if (dead) return;
        const k = clamp((t - t0) / 900);
        drawn = 1 - Math.pow(1 - k, 3);
        draw();
        if (k < 1) anim = requestAnimationFrame(step); else finish();
      };
      anim = requestAnimationFrame(step);
      setTimeout(() => { if (!dead) finish(); }, 1100);   // rAF can stall in a hidden tab; never leave it half drawn
    };

    // Pointer: vertical drag only. Mouse/pen can press anywhere on the plot; touch must grab the handle,
    // so a finger elsewhere on the chart still scrolls the page (touch-action: pan-y in CSS).
    let dragging = false;
    const fromEvent = (e) => { const rc = el.getBoundingClientRect(); return vAt(e.clientY - rc.top); };
    const down = (e) => {
      if (revealed || e.button > 0) return;
      if (e.pointerType === "touch" && e.target !== handle) return;
      dragging = true;
      el.classList.add("is-dragging");
      el.classList.remove("is-pulse");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (api.onDrag) api.onDrag(fromEvent(e));
      e.preventDefault();
    };
    const move = (e) => { if (dragging && api.onDrag) api.onDrag(fromEvent(e)); };
    const up = () => { dragging = false; el.classList.remove("is-dragging"); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    const ro = "ResizeObserver" in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el); else addEventListener("resize", layout);
    if (!data && !dataFailed) dataReady.then(() => { if (!dead) layout(); });
    layout();
    api.destroy = () => { dead = true; cancelAnimationFrame(anim); if (ro) ro.disconnect(); else removeEventListener("resize", layout); };
    return api;
  }

  /* ---------- End card ---------- */
  const closest = () => {
    if (st.g.some((x) => x == null)) return null;
    let best = -1, bd = Infinity;
    ROUNDS.forEach((Q, i) => {
      const g = st.g[i];
      const d = Q.band ? (g < Q.band[0] ? Q.band[0] - g : g > Q.band[1] ? g - Q.band[1] : 0) : Math.abs(g - Q.actual);
      const n = d / (Q.max - Q.min);
      if (n < bd) { bd = n; best = i; }
    });
    return best > -1 ? ROUNDS[best].name : null;
  };
  const restart = () => { st = fresh(); save(); panel.style.minHeight = ""; renderRound({ focusCtl: true, noPulse: true }); };

  const renderEnd = (moveFocus) => {
    if (cleanup) { cleanup(); cleanup = null; }
    if (moveFocus) holdHeight();
    label.textContent = "The open questions · Make the call";
    setTicks(-1, ROUNDS.length);
    panel.dataset.round = "end";
    panel.classList.remove("is-revealed");
    const c = closest();
    view.innerHTML = `
      <div class="call-end">
        <h2 class="call-end-t" tabindex="-1">Three I can’t answer yet</h2>
        <ol class="call-qs">${QUESTIONS.map((q) => `<li>${q}</li>`).join("")}</ol>
        <p class="call-ask">If you work on any of these, or think I’m asking the wrong question, tell me.</p>
        ${c ? `<p class="call-tally">Your four calls against the data: ${c} was your closest.</p>` : ""}
        <div class="call-acts">
          <a class="btn btn--solid call-mail" href="${MAIL}" data-no-curtain>Email me</a>
          <a class="btn call-all" href="${R}work/index.html">See all the work <span class="arr" aria-hidden="true">→</span></a>
          <button class="call-restart" type="button">Start over</button>
        </div>
      </div>`;
    view.querySelector(".call-restart").addEventListener("click", restart);
    if (moveFocus) focus(view.querySelector(".call-end-t"));
  };

  /* ---------- Skipped: the static list, plus a way back in ---------- */
  const renderSkip = (moveFocus) => {
    if (cleanup) { cleanup(); cleanup = null; }
    if (moveFocus) holdHeight();
    label.textContent = "The four answers · Make the call";
    setTicks(-1, 0);
    panel.dataset.round = "skip";
    panel.classList.remove("is-revealed");
    view.innerHTML = `<div class="call-static">${skipHTML}</div>`;
    const acts = view.querySelector(".call-acts");
    const b = document.createElement("button");
    b.type = "button"; b.className = "call-restart"; b.textContent = "Start over";
    b.addEventListener("click", restart);
    if (acts) acts.appendChild(b); else view.firstElementChild.appendChild(b);
    const mail = view.querySelector("a[href^='mailto:']");
    if (mail) mail.href = MAIL;
    const h = view.querySelector(".call-static-t");
    if (h) h.setAttribute("tabindex", "-1");
    if (moveFocus) focus(h);
  };

  if (st.mode === "end") renderEnd(false);
  else if (st.mode === "skip") renderSkip(false);
  else renderRound({ noPulse: st.r > 0 || st.cur[0] !== ROUNDS[0].start });
})();
