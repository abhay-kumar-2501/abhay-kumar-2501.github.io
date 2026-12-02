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
     assets/data/sentiment.json (the instructor's daily holdout results);
     the visitor draws the strategy's line past mid-2024, then
     sees the real one (styles: assets/css/call-draw.css).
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
      help: "Draw where our strategy went next.", helpTouch: "Drag the dot.",
      off: (d) => d + " pts",
      // `part` is the month the visitor's line first strays 10+ points from ours ("" if it never does, null if unknown).
      reveal: (g, part) => `You drew ${g}. It finished <b class="down">${MINUS}12.95%</b>.` +
        (part ? ` Your line and ours part ways in ${part}.` : part === "" ? " Your line stayed within 10 points of ours the whole way." : "") +
        " In validation it had looked like skill. On days it hadn’t seen, it wasn’t.",
      link: ["work/sentiment.html", "Read what went wrong"],
    },
    {
      name: "the hit rate", kind: "slider",
      prompt: "On those 522 days, how often did the model call the next day’s direction right?",
      min: 30, max: 70, start: 60, actual: 49.81, actualLabel: "49.81%",
      fmt: (v) => v + "%", words: (v) => v + " percent", scale: ["30%", "50%", "70%"],
      help: "Slide to your guess.", off: (d) => d + " pts",
      src: { kind: "days", t: "From Reading the News: the 522 held-out trading days" },
      reveal: () => "<b>49.81%.</b> A coin flip. Good news about the market was already in the price by the time it was published.",
      link: ["work/sentiment.html#ch3", "See what the model kept"],
    },
    {
      name: "the merger savings", kind: "slider",
      prompt: "A merger’s procurement savings add up to $32M on a first pass. How much holds up once every dollar is traced to its source rows?",
      min: 0, max: 32, start: 24, band: [6, 13], actualLabel: "$6–13M",
      fmt: (v) => "$" + v + "M", words: (v) => "$" + v + " million", scale: ["$0", "$16M", "$32M"],
      help: "Slide to your guess.", off: (d) => "$" + d + "M",
      src: { kind: "tieout", t: "From Tie-Out’s demo: a merger’s savings, traced to source rows" },
      reveal: () => "<b>$6–13M.</b> I built Tie-Out to walk a figure like this down, one vendor match at a time. If its number looks wrong to you, I’d like to know.",
      link: ["work/index.html#shipped", "Try Tie-Out"],
    },
    {
      name: "the AI share", kind: "slider",
      prompt: "Of each dollar in an S&P 500 fund, how many cents sit in the six companies building AI’s data centers?",
      min: 0, max: 50, start: 5, actual: 16, actualLabel: "16¢",
      fmt: (v) => v + "¢", words: (v) => v + " cents", scale: ["0¢", "25¢", "50¢"],
      help: "Slide to your guess.", off: (d) => d + "¢",
      src: { kind: "cents", t: "From Lookthrough: one S&amp;P 500 fund dollar, in cents" },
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
  const NB = 48;   // round 1: x-buckets across the stretch the visitor draws
  const fresh = () => ({ mode: "play", r: 0, far: 0, revealed: false, g: ROUNDS.map(() => null), cur: ROUNDS.map((x) => x.start), d: null, prev: null });
  let st = fresh();
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (s && ["play", "end", "skip"].includes(s.mode) && s.r >= 0 && s.r < ROUNDS.length && Array.isArray(s.g) && Array.isArray(s.cur)) {
      if (!(Array.isArray(s.d) && s.d.length === NB)) s.d = null;
      if (!(Array.isArray(s.prev) && s.prev.length === ROUNDS.length)) s.prev = null;
      if (!(s.far >= 0 && s.far < ROUNDS.length)) s.far = s.r;
      st = s;
    }
  } catch (e) {}
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  /* ---------- Round 1 data ---------- */
  let data = null, dataFailed = false;
  const dataReady = (AK.json ? AK.json(R + "assets/data/sentiment.json?v=2") : fetch(R + "assets/data/sentiment.json?v=2").then((r) => (r.ok ? r.json() : Promise.reject(r.status))))
    .then((d) => { data = d.holdout.rows; })
    .catch(() => { dataFailed = true; });

  /* ---------- Shell ---------- */
  const skipHTML = panel.querySelector(".call-static").innerHTML;   // the no-JS list, reused as the skipped state
  panel.classList.add("is-live");
  panel.innerHTML = `
    <div class="call-head">
      <span class="label call-label"></span>
      <span class="call-ticks" role="group" aria-label="The four questions">${ROUNDS.map((_, i) => `<button class="call-tk" type="button" data-i="${i}"><i></i><b hidden></b></button>`).join("")}</span>
    </div>
    <div class="call-view"></div>
    <div class="call-print" aria-hidden="true">${skipHTML}</div>`; // paper gets the four answers, not a game (print.css)
  const label = panel.querySelector(".call-label");
  const tks = [...panel.querySelectorAll(".call-tk")];
  const coarse = matchMedia("(pointer: coarse), (max-width: 700px)");
  const view = panel.querySelector(".call-view");
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // The header segments: one per question. A plum tick marks the visitor's call on its own scale;
  // any question already reached can be opened again.
  const fnum = (d) => String(+d.toFixed(2));
  const setTicks = (on) => tks.forEach((b, i) => {
    const Q = ROUNDS[i], g = st.g[i], done = g != null, reach = done || i <= st.far, m = b.querySelector("b"), bar = b.querySelector("i");
    bar.classList.toggle("is-on", i === on);
    bar.classList.toggle("is-done", done);
    m.hidden = !done;
    if (done) m.style.setProperty("--g", clamp((g - Q.min) / (Q.max - Q.min)).toFixed(3));
    b.disabled = !reach || i === on;
    b.toggleAttribute("aria-current", i === on);
    b.setAttribute("aria-label", `Question ${i + 1}` + (done ? `: your call ${Q.fmt(g)}, actual ${Q.actualLabel}` : reach ? ", not answered yet" : ", not reached yet") + (i === on ? " (this one)" : ""));
  });
  tks.forEach((b, i) => b.addEventListener("click", () => {
    if (b.disabled) return;
    morph(() => {
      st.mode = "play"; st.r = i; st.revealed = st.g[i] != null; save();
      renderRound({ noPulse: true, focusPrompt: true });
    });
  }));
  // Changing views (skip, start over, the end card, another question) glides the panel to its new height instead of
  // jumping, and if the panel's top has gone above the screen, brings it back.
  let morphT = 0;
  const morph = (fn) => {
    const h0 = panel.offsetHeight;
    clearTimeout(morphT);
    panel.style.transition = ""; panel.style.height = ""; panel.style.overflow = ""; panel.style.minHeight = "";
    fn();
    const h1 = panel.offsetHeight;
    if (!reduce && h0 && Math.abs(h1 - h0) > 2) {
      panel.style.height = h0 + "px"; panel.style.overflow = "hidden";
      void panel.offsetHeight;
      panel.style.transition = "height .38s cubic-bezier(.2,.7,.2,1)";
      panel.style.height = h1 + "px";
      morphT = setTimeout(() => { panel.style.transition = ""; panel.style.height = ""; panel.style.overflow = ""; }, 420);
    }
    const top = panel.getBoundingClientRect().top, hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 64;
    if (top < hh) scrollTo({ top: Math.max(0, scrollY + top - hh - 12), behavior: reduce ? "instant" : "smooth" });
  };
  const focus = (el) => { if (el) try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } };
  const offBy = (Q, g) => {
    const d = Q.band ? (g < Q.band[0] ? Q.band[0] - g : g > Q.band[1] ? g - Q.band[1] : 0) : Math.abs(g - Q.actual);
    if (d < 0.005) return Q.band ? "inside the range" : "spot on";
    return "off by " + Q.off(fnum(d));
  };
  // A small sketch of where each slider question comes from, filled in when the answer is shown.
  const srcSVG = (Q) => {
    const k = Q.src.kind;
    let g = "";
    if (k === "days") {
      // 50 cells for the 522 days; the model called about half of them right.
      const on = [1,0,1,1,0,0,1,0,1,0, 0,1,0,1,1,0,1,0,0,1, 1,0,0,1,0,1,1,0,1,0, 0,1,1,0,1,0,0,1,0,1, 1,0,1,0,0,1,0,1,1,0];
      on.forEach((v, i) => { g += `<rect class="cs-cell${v ? " cs-hit" : ""}" x="${(i % 25) * 5.25}" y="${8 + Math.floor(i / 25) * 6.4}" width="4.4" height="4.4" rx=".8"/>`; });
    } else if (k === "tieout") {
      g = `<rect class="cs-frame" x="0" y="6" width="128" height="9" rx="1.5"/><rect class="cs-bar" x="0" y="6" height="9" rx="1.5" width="128"/>` +
        `<rect class="cs-band" x="${(128 * 6 / 32).toFixed(1)}" y="3" width="${(128 * 7 / 32).toFixed(1)}" height="15" rx="1"/>` +
        `<text class="cs-t" x="0" y="30">first pass: $32M</text>`;
    } else {
      for (let i = 0; i < 100; i++) g += `<rect class="cs-cell${i < 16 ? " cs-hit" : ""}" x="${Math.floor(i / 5) * 6.5}" y="${8 + (i % 5) * 5}" width="4" height="4" rx=".6"/>`;
    }
    return `<div class="call-src" aria-hidden="true"><svg viewBox="0 0 132 40">${g}</svg><span class="call-src-t">${Q.src.t}</span></div>`;
  };

  /* ---------- Round view ---------- */
  let cleanup = null;
  const renderRound = (opts = {}) => {
    if (cleanup) { cleanup(); cleanup = null; }
    const i = st.r, Q = ROUNDS[i];
    const v0 = st.revealed && st.g[i] != null ? st.g[i] : st.cur[i];
    label.innerHTML = `<span class="cl-long">Question </span>${i + 1} of ${ROUNDS.length}<span class="cl-tail"> · Make the call</span>`;   // phones drop the tail (home.css)
    st.far = Math.max(st.far || 0, i);
    setTicks(i);
    const ghost = st.prev && st.prev[i] != null ? st.prev[i] : null;
    const gf = (x) => clamp((x - Q.min) / (Q.max - Q.min)).toFixed(4);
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
            <path class="cc-gap" clip-path="url(#cc-clip)"/>
            <path class="cc-st" clip-path="url(#cc-clip)"/>
            <line class="cc-stub"/>
            <path class="cc-pen"/>
          </svg>
          <div class="cc-labels" aria-hidden="true"></div>
          <div class="cc-zone" aria-hidden="true"></div>
          <span class="cc-end cc-end--bh" aria-hidden="true">Buy &amp; hold <b class="figure up">+47.09%</b></span>
          <span class="cc-end cc-end--st" aria-hidden="true">Strategy <b class="figure down">${MINUS}12.95%</b></span>
          <i class="cc-dot cc-dot--bh" aria-hidden="true"></i><i class="cc-dot cc-dot--st" aria-hidden="true"></i>
          <span class="cc-handle" aria-hidden="true"></span>
        </div>
        <div class="cm cm--chart">
          <span class="cm-cap" aria-hidden="true">or set the end point here</span>
          <input class="call-range" id="call-ctl" type="range" min="${Q.min}" max="${Q.max}" step="1" value="${v0}" aria-label="Your guess for the strategy’s return" aria-describedby="call-q">
          <div class="cm-scale" aria-hidden="true">${scale}</div>
        </div>
        <p class="note cc-src">Holdout, Jan 2024 – Jan 2026. The instructor’s daily results for our model; figures from the final report.</p>` : `
        <div class="cm">
          <div class="cm-track">
            ${ghost != null ? `<span class="cm-ghost" aria-hidden="true" style="--a:${gf(ghost)}"><span>last time</span></span>` : ""}
            <span class="cm-actual" aria-hidden="true"><span class="cm-actual-t">${Q.actualLabel}</span></span>
            <span class="cm-diff" aria-hidden="true" hidden></span><span class="cm-gm" aria-hidden="true" hidden></span>
            <input class="call-range call-slider" id="call-ctl" type="range" min="${Q.min}" max="${Q.max}" step="1" value="${v0}" aria-label="Your guess" aria-describedby="call-q">
          </div>
          <div class="cm-scale" aria-hidden="true">${scale}</div>
        </div>
        ${Q.src ? srcSVG(Q) : ""}`}
      </div>
      <div class="call-out" aria-live="polite">
        <p class="call-help">${isChart && coarse.matches && Q.helpTouch ? Q.helpTouch : Q.help}</p>
      </div>
      <div class="call-foot">
        <button class="call-go" type="button">Show me</button>
        <div class="call-skipbox">
          <span class="call-gist" id="call-gist">Four questions I asked, and what the data said</span>
          <button class="call-skip" type="button" aria-describedby="call-gist">Skip to the answers</button>
        </div>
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
    if (isChart) {
      // Older saved state has only the end value: the chart rebuilds it as a straight line.
      chart = makeChart(view.querySelector(".cc"), Q, st.d || (v0 !== Q.start ? v0 : null), ghost);
    }

    // src: "ctl" (the native range moved), "key" (PageUp/PageDown), "draw" (a stroke), undefined (first paint).
    // The range and keys set a straight line from the cut to the value; a stroke sets the value from its end.
    const set = (v, src) => {
      value = clamp(Math.round(v), Q.min, Q.max);
      if (src !== "ctl") ctl.value = String(value);
      ctl.setAttribute("aria-valuetext", Q.words(value));
      st.cur[i] = value;
      if (chart) {
        if (src === "ctl" || src === "key") chart.line(value);
        st.d = chart.buckets();
        out.textContent = chart.has() ? Q.fmt(value) : "—";
        if (!st.revealed) go.disabled = !chart.ready();
      } else {
        out.textContent = Q.fmt(value);
        placeActual();
      }
      save();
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
    // Slider rounds: a plum marker springs from the visitor's call to the answer, leaving a band for the miss.
    let missSp = null;
    const showMiss = (instant) => {
      if (isChart) return;
      const g = st.g[i], a = Q.band ? clamp(g, Q.band[0], Q.band[1]) : Q.actual;
      const diff = view.querySelector(".cm-diff"), gm = view.querySelector(".cm-gm");
      if (!diff || !gm || Math.abs(a - g) < 0.005) return;
      diff.hidden = false; gm.hidden = false;
      const f = (x) => (x - Q.min) / (Q.max - Q.min), fg = f(g), fa = f(a);
      const draw = (k) => {
        const m = fg + (fa - fg) * k;
        diff.style.setProperty("--l", Math.min(fg, m).toFixed(4));
        diff.style.setProperty("--w", Math.abs(m - fg).toFixed(4));
        gm.style.setProperty("--m", m.toFixed(4));
      };
      if (instant || reduce || !AK.spring) { draw(1); return; }
      draw(0);
      missSp = AK.spring((k) => { if (diff.isConnected) draw(k); }, { stiffness: 120, damping: 11, precision: 0.002 });
      setTimeout(() => { if (diff.isConnected) missSp.set(1); }, 420);
    };
    const showReveal = (instant) => {
      const g = st.g[i];
      lock();
      setTicks(i);
      showMiss(instant);
      const last = i === ROUNDS.length - 1;
      outBox.innerHTML = `<p class="call-reveal" tabindex="-1"><span class="call-off">${offBy(Q, g)}</span>${Q.reveal(Q.fmt(g), chart ? chart.parts() : null)}</p>
        <a class="call-link link-u" href="${R + Q.link[0]}">${Q.link[1]} <span class="arr" aria-hidden="true">→</span></a>`;
      go.disabled = false;
      go.innerHTML = last ? "Three I can’t answer yet <span class=\"arr\" aria-hidden=\"true\">→</span>" : "Next question <span class=\"arr\" aria-hidden=\"true\">→</span>";
      if (chart) {
        chart.reveal(instant || reduce);
        // Resumed before the data arrived: name the month once it does.
        if (!data && !dataFailed) dataReady.then(() => { const p = outBox.querySelector(".call-reveal"); if (p && p.isConnected) p.innerHTML = `<span class="call-off">${offBy(Q, g)}</span>` + Q.reveal(Q.fmt(g), chart.parts()); });
      }
      if (!instant) focus(outBox.querySelector(".call-reveal"));
    };

    // Keyboard: the range's current value is a call in itself, even untouched (a guess equal to where it starts).
    // It sets the straight line the arrow keys would have set.
    const fromKeys = () => {
      if (!chart || st.revealed || chart.ready()) return;
      chart.line(value);
      st.d = chart.buckets();
      out.textContent = chart.has() ? Q.fmt(value) : "—";
      go.disabled = !chart.ready();
    };
    const showMe = () => {
      if (st.revealed) return next();
      if (chart) {
        if (!chart.ready()) fromKeys();
        if (!chart.ready()) return;
        chart.finish();                       // anything undrawn is carried flat from the last point
        st.d = chart.buckets();
        value = clamp(Math.round(chart.end()), Q.min, Q.max);
        ctl.value = String(value); out.textContent = Q.fmt(value); st.cur[i] = value;
      }
      st.g[i] = value; st.revealed = true; save();
      showReveal(false);
    };
    const next = () => {
      if (st.r < ROUNDS.length - 1) {
        // Through morph: on a phone the next question is a different height and its top may be above the screen.
        morph(() => {
          st.r += 1; st.revealed = st.g[st.r] != null; save();
          renderRound(st.revealed ? { focusPrompt: true, noPulse: true } : { focusCtl: true });
        });
      } else {
        morph(() => { st.mode = "end"; save(); renderEnd(true); });
      }
    };

    ctl.addEventListener("input", () => set(parseFloat(ctl.value), "ctl"));
    ctl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); fromKeys(); showMe(); }
      else if (e.key === "PageUp") { e.preventDefault(); set(value + 10, "key"); }
      else if (e.key === "PageDown") { e.preventDefault(); set(value - 10, "key"); }
    });
    if (chart) {
      ctl.addEventListener("focus", () => {
        const kb = ctl.matches(":focus-visible");
        chart.el.classList.toggle("is-focus", kb);
        // A keyboard visitor on the range can check its value as it stands: "Check my line" is live from here.
        if (kb && !st.revealed) go.disabled = false;
      });
      ctl.addEventListener("blur", () => chart.el.classList.remove("is-focus"));
      chart.onDraw = (v) => { if (!st.revealed) set(v, "draw"); };
    }
    go.addEventListener("click", showMe);
    skip.addEventListener("click", () => morph(() => { st.mode = "skip"; save(); renderSkip(true); }));

    if (isChart && !st.revealed) go.textContent = "Check my line";
    set(value);
    placeActual();
    if (st.revealed && st.g[i] != null) showReveal(true);
    else if (chart && i === 0 && !reduce && !opts.noPulse) chart.el.classList.add("is-pulse");
    if (opts.focusCtl && !ctl.disabled) focus(ctl);
    else if (opts.focusPrompt || opts.focusCtl) focus(view.querySelector(".call-prompt"));
    cleanup = () => { if (chart) chart.destroy(); };
  };

  /* ---------- Round 1 chart: buy-and-hold drawn in full, the strategy drawn up to a cut, the visitor draws the rest ----------
     The cut sits a quarter of the way into the holdout (mid-2024, while the strategy was keeping up). The visitor's line is
     NB values, one per x-bucket between the cut and the right edge; the drawn buckets are always a run from the cut. */
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function makeChart(el, Q, init, ghostV) {
    const svg = el.querySelector(".cc-svg"), grid = el.querySelector(".cc-grid"), labels = el.querySelector(".cc-labels");
    const bh = el.querySelector(".cc-bh"), stp = el.querySelector(".cc-st"), gap = el.querySelector(".cc-gap");
    const pen = el.querySelector(".cc-pen"), stub = el.querySelector(".cc-stub"), zone = el.querySelector(".cc-zone");
    const clipR = el.querySelector(".cc-clip-r"), handle = el.querySelector(".cc-handle");
    const endBh = el.querySelector(".cc-end--bh"), endSt = el.querySelector(".cc-end--st");
    const dotBh = el.querySelector(".cc-dot--bh"), dotSt = el.querySelector(".cc-dot--st");
    const TICKS = [75, 50, 25, 0, -25, -50];
    let W = 0, H = 0, x0 = 0, x1 = 0, top = 0, bot = 0, cutX = 0, drawn = 0, anim = 0, revealed = false, dead = false;
    const api = { el, onDraw: null };
    const B = Array.isArray(init) ? init.map((v) => (typeof v === "number" && isFinite(v) ? clamp(v, Q.min, Q.max) : null)) : Array(NB).fill(null);
    let maxD = B.lastIndexOf(null) === -1 ? NB - 1 : B.indexOf(null) - 1;   // last drawn bucket (-1: nothing yet)
    for (let j = maxD + 1; j < NB; j++) B[j] = null;
    let tip = maxD, pendingLine = typeof init === "number" ? init : null;

    const ok = () => !!data || dataFailed;
    const n = () => (data ? data.length : 2);
    const CUT = () => Math.round((n() - 1) * 0.25);
    const val = (r) => (r[2] - 1) * 100;
    const cutVal = () => (data ? val(data[CUT()]) : 0);
    const y = (v) => top + ((Q.max - v) / (Q.max - Q.min)) * (bot - top);
    const vAt = (py) => Q.max - ((py - top) / (bot - top)) * (Q.max - Q.min);
    const xr = (k) => x0 + ((x1 - x0) * k) / (n() - 1);
    const bx = (b) => cutX + ((x1 - cutX) * (b + 1)) / NB;
    const rowAt = (b) => CUT() + ((n() - 1 - CUT()) * (b + 1)) / NB;          // fractional row under bucket b
    const realAt = (b) => { const f = rowAt(b), k = Math.floor(f), t = f - k, a = data[k], c = data[Math.min(k + 1, n() - 1)]; return val(a) + (val(c) - val(a)) * t; };
    const path = (col) => data.map((r, k) => (k ? "L" : "M") + xr(k).toFixed(1) + " " + y((r[col] - 1) * 100).toFixed(1)).join(" ");
    const put = (node, x, yy) => { node.style.transform = `translate3d(${x.toFixed(1)}px, ${yy.toFixed(1)}px, 0)`; };
    const end = () => (maxD >= 0 ? B[maxD] : cutVal());

    const render = () => {
      if (!W) return;
      const c = `M${cutX.toFixed(1)} ${y(cutVal()).toFixed(1)}`;
      let d = c;
      for (let b = 0; b <= maxD; b++) d += ` L${bx(b).toFixed(1)} ${y(B[b]).toFixed(1)}`;
      if (maxD >= 0) pen.setAttribute("d", d); else pen.removeAttribute("d");
      el.classList.toggle("has-line", maxD >= 0);
      if (!dragging) put(handle, tip >= 0 ? bx(tip) : cutX, y(tip >= 0 ? B[tip] : cutVal()));
    };
    const renderGap = () => {
      if (!data || maxD < NB - 1) { gap.removeAttribute("d"); return; }
      let d = `M${cutX.toFixed(1)} ${y(cutVal()).toFixed(1)}`;
      for (let b = 0; b < NB; b++) d += ` L${bx(b).toFixed(1)} ${y(B[b]).toFixed(1)}`;
      for (let k = n() - 1; k >= CUT(); k--) d += ` L${xr(k).toFixed(1)} ${y(val(data[k])).toFixed(1)}`;
      gap.setAttribute("d", d + " Z");
    };
    const clip = () => clipR.setAttribute("width", Math.max(0, cutX + (x1 - cutX) * drawn + (drawn > 0 ? 4 : 1)).toFixed(1));

    const layout = () => {
      W = el.clientWidth; H = el.clientHeight;
      if (!W || !H) return;
      x0 = 40; x1 = W - 28; top = 10; bot = H - 10;
      cutX = data ? xr(CUT()) : x0;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      grid.innerHTML = TICKS.map((t) => `<line class="${t === 0 ? "is-zero" : ""}" x1="${x0}" x2="${W}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/>`).join("");
      labels.innerHTML = TICKS.map((t) => `<span style="top:${y(t).toFixed(1)}px">${pct(t)}</span>`).join("");
      clipR.setAttribute("height", H);
      if (data) { bh.setAttribute("d", path(1)); stp.setAttribute("d", path(2)); }
      else { bh.removeAttribute("d"); stp.removeAttribute("d"); }
      const yc = y(cutVal()).toFixed(1);
      stub.setAttribute("x1", (cutX + 12).toFixed(1)); stub.setAttribute("x2", (cutX + 40).toFixed(1));
      stub.setAttribute("y1", yc); stub.setAttribute("y2", yc);
      zone.style.left = cutX.toFixed(1) + "px";
      if (ghostV != null) {
        let gh = el.querySelector(".cc-ghost");
        if (!gh) { gh = document.createElement("i"); gh.className = "cc-ghost"; gh.setAttribute("aria-hidden", "true"); gh.innerHTML = "<span>last time</span>"; el.appendChild(gh); }
        put(gh, x1, y(ghostV));
      }
      const yb = y(47.09), ys = y(-12.95);
      put(dotBh, x1, yb); put(dotSt, x1, ys);
      put(endBh, x1 - 14, yb - 8); put(endSt, x1 - 14, ys + 8);
      el.classList.toggle("no-data", !data);
      el.classList.toggle("is-wait", !ok());
      clip(); render(); if (revealed) renderGap();
    };

    // Fill buckets a..b (either direction) on a straight line from va to vb, so a fast stroke leaves no gaps.
    const fill = (a, va, b, vb) => {
      const s = Math.sign(b - a) || 1;
      for (let j = a + s; s > 0 ? j <= b : j >= b; j += s) B[j] = va + ((vb - va) * (j - a)) / (b - a || 1);
      if (a === b) B[b] = vb;
    };
    let dragging = false, prev = null, pend = null, raf = 0;
    const take = (cx, cy) => {
      const rc = el.getBoundingClientRect(), px = clamp(cx - rc.left, cutX, x1), v = clamp(vAt(cy - rc.top), Q.min, Q.max);
      const b = clamp(Math.round(((px - cutX) / (x1 - cutX)) * NB) - 1, 0, NB - 1);
      if (!prev) {
        const a = Math.min(b - 1, maxD);            // continue from the drawn run (or the cut)
        fill(a, a >= 0 ? B[a] : cutVal(), b, v);
      } else fill(prev.b, prev.v, b, v);
      prev = { b, v }; tip = b; maxD = Math.max(maxD, b);
      put(handle, px, y(v));                       // the pen dot rides under the finger
      render();
      if (api.onDraw) api.onDraw(end());
    };
    const flush = () => { raf = 0; if (pend) { const p = pend; pend = null; take(p[0], p[1]); } };
    const down = (e) => {
      if (revealed || e.button > 0 || !ok()) return;
      if (e.pointerType === "touch") { if (e.target !== handle) return; }        // a finger elsewhere scrolls the page
      else if (e.target !== handle && e.clientX - el.getBoundingClientRect().left < cutX - 6) return;
      dragging = true; prev = null;
      el.classList.add("is-dragging");
      el.classList.remove("is-pulse");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      take(e.clientX, e.clientY);
      e.preventDefault();
    };
    const move = (e) => {
      if (!dragging) return;
      pend = [e.clientX, e.clientY];
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const up = () => {
      if (!dragging) return;
      cancelAnimationFrame(raf); flush();
      dragging = false; prev = null;
      el.classList.remove("is-dragging");
      render();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    api.has = () => maxD >= 0;
    api.ready = () => maxD + 1 >= Math.ceil(NB * 0.6);
    api.end = end;
    api.buckets = () => B.map((v) => (v == null ? null : Math.round(v * 10) / 10));
    api.line = (v) => {
      if (!ok()) { pendingLine = v; return; }
      const c = cutVal();
      for (let j = 0; j < NB; j++) B[j] = c + ((v - c) * (j + 1)) / NB;
      maxD = tip = NB - 1; render();
    };
    api.finish = () => { const v = end(); for (let j = maxD + 1; j < NB; j++) B[j] = v; maxD = NB - 1; render(); };
    // The month the visitor's line first strays more than 10 points from ours; "" if it never does.
    api.parts = () => {
      if (!data || maxD < 0) return null;
      const v = end();
      for (let b = 0; b < NB; b++) {
        if (Math.abs((b <= maxD ? B[b] : v) - realAt(b)) > 10) {
          const yr = data[Math.round(rowAt(b))][0], Y = Math.floor(yr);
          return MONTHS[Math.min(11, Math.floor((yr - Y) * 12))] + " " + Y;
        }
      }
      return "";
    };
    api.reveal = (instant) => {
      if (revealed) return;
      revealed = true;
      el.classList.remove("is-pulse");
      el.classList.add("is-revealed");
      renderGap();
      const finish = () => { cancelAnimationFrame(anim); drawn = 1; clip(); el.classList.add("is-drawn"); };
      if (instant || !data) { finish(); return; }
      const t0 = performance.now();
      const step = (t) => {
        if (dead) return;
        const k = clamp((t - t0) / 700);
        drawn = 1 - Math.pow(1 - k, 3);
        clip();
        if (k < 1) anim = requestAnimationFrame(step); else finish();
      };
      anim = requestAnimationFrame(step);
      setTimeout(() => { if (!dead) finish(); }, 900);   // rAF can stall in a hidden tab; never leave it half drawn
    };

    const ro = "ResizeObserver" in window ? new ResizeObserver(layout) : null;
    if (ro) ro.observe(el); else addEventListener("resize", layout);
    if (!ok()) dataReady.then(() => {
      if (dead) return;
      layout();
      if (pendingLine != null) { api.line(pendingLine); pendingLine = null; if (api.onDraw) api.onDraw(end()); }
    });
    else if (pendingLine != null) { pendingLine = null; api.line(init); }
    layout();
    api.destroy = () => { dead = true; cancelAnimationFrame(anim); cancelAnimationFrame(raf); if (ro) ro.disconnect(); else removeEventListener("resize", layout); };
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
  // Start over keeps this run's calls as ghosts, so the next run can be compared with it.
  const restart = () => morph(() => {
    const prev = st.g.some((x) => x != null) ? st.g.slice() : st.prev;
    st = fresh(); st.prev = prev; save();
    renderRound({ focusCtl: true, noPulse: true });
  });

  const renderEnd = (moveFocus) => {
    if (cleanup) { cleanup(); cleanup = null; }
    label.textContent = "The open questions · Make the call";
    setTicks(-1);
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
    label.textContent = "The four answers · Make the call";
    setTicks(-1);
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

  /* ---------- Phones: the panel opens folded, so the person comes first and the game is one tap away ---------- */
  const phoneMQ = matchMedia("(max-width: 700px)");
  const untouched = () => st.mode === "play" && !st.open && st.r === 0 && st.g.every((x) => x == null);
  const renderIntro = () => {
    if (cleanup) { cleanup(); cleanup = null; }
    label.textContent = "Make the call · 4 questions";
    setTicks(-1);
    panel.dataset.round = "intro";
    panel.classList.remove("is-revealed");
    view.innerHTML = `
      <div class="call-intro">
        <h2 class="call-intro-t">Four questions from my work. Make your call, then see what the data said.</h2>
        <div class="call-intro-acts">
          <button class="call-go call-open" type="button">Make the call <span class="arr" aria-hidden="true">→</span></button>
          <button class="call-skip call-intro-skip" type="button">Skip to the answers</button>
        </div>
      </div>`;
    view.querySelector(".call-open").addEventListener("click", () => {
      morph(() => { st.open = true; save(); renderRound({ focusPrompt: true }); });
      // The opened card is taller than what is left of the screen: bring its top up under the header.
      const r = panel.getBoundingClientRect(), hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 64;
      if (r.top > hh + 12) scrollTo({ top: Math.max(0, scrollY + r.top - hh - 12), behavior: reduce ? "instant" : "smooth" });
    });
    view.querySelector(".call-intro-skip").addEventListener("click", () => morph(() => { st.open = true; st.mode = "skip"; save(); renderSkip(true); }));
  };
  const onPhoneChange = () => { if (!phoneMQ.matches && panel.dataset.round === "intro") renderRound({ noPulse: true }); };
  if (phoneMQ.addEventListener) phoneMQ.addEventListener("change", onPhoneChange); else if (phoneMQ.addListener) phoneMQ.addListener(onPhoneChange);

  if (st.mode === "end") renderEnd(false);
  else if (st.mode === "skip") renderSkip(false);
  else if (phoneMQ.matches && untouched()) renderIntro();
  else renderRound({ noPulse: st.r > 0 || st.cur[0] !== ROUNDS[0].start });
})();
