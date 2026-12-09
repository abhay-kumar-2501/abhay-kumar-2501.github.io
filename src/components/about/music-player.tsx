"use client";

/**
 * The Weeknd preview player:
 * - One <audio> element, preload="none", crossOrigin="anonymous" (no cookies to Apple). Nothing loads until play.
 * - Play uses the hard-coded preview first; the iTunes lookup runs at the first play press, never on load. If the
 *   preview errors (or stalls), it retries once with the lookup's fresh URL, else shows the failure line and
 *   disables play for that track. Every URL passes okPreview before it reaches the audio element.
 * - Pauses on Escape, when the tab is hidden, on pagehide, when the player scrolls out of view, on track change,
 *   and stops completely when the component unmounts (client-side navigation never leaves audio playing).
 * - Play/pause, a track select and the Apple Music link only (no seek or volume controls). Never autoplays.
 * - When a track cannot load, the button is named and labelled "Preview unavailable" and the failure line shows.
 */

import * as React from "react";
import { Pause, Play } from "@phosphor-icons/react";

import { ExternalLink } from "@/components/content/links";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { IconTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { lookupPreviews, mmss, okPreview, SONGS } from "./preview-source";

const FAIL_COPY = "Could not load the preview. The Apple Music link still works.";
const VOLUME = 0.6;
const PREVIEW_LEN = 30;
/** No "playing" event this long after pressing play counts as a failed load (then: retry once, then fail). */
const STALL_MS = 12000;

type Status = "idle" | "loading" | "playing" | "paused";

export function MusicPlayer({ className }: { className?: string }) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const [cur, setCur] = React.useState(0);
  const [status, setStatus] = React.useState<Status>("idle");
  const [time, setTime] = React.useState(0);
  const [duration, setDuration] = React.useState(PREVIEW_LEN);
  const [bad, setBad] = React.useState<ReadonlySet<number>>(() => new Set());
  const [message, setMessage] = React.useState("");

  // Mutable playback state the event handlers read (they outlive renders).
  const live = React.useRef({
    cur: 0,
    wantPlay: false,
    tried: false,
    retrying: false,
    attempt: 0,
    stall: 0 as ReturnType<typeof setTimeout> | 0,
    lookup: null as Promise<Record<number, string>> | null,
    fresh: {} as Record<number, string>,
  });

  const song = SONGS[cur];
  const isBad = bad.has(cur);

  const clearStall = React.useCallback(() => {
    if (live.current.stall) clearTimeout(live.current.stall);
    live.current.stall = 0;
  }, []);

  const lookup = React.useCallback(() => {
    const l = live.current;
    if (!l.lookup) {
      l.lookup = lookupPreviews().then((fresh) => {
        l.fresh = fresh;
        return fresh;
      });
    }
    return l.lookup;
  }, []);

  const pause = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    clearStall();
    if (!l.wantPlay) return;
    l.wantPlay = false;
    a?.pause();
    setStatus(a && a.currentTime > 0 ? "paused" : "idle");
  }, [clearStall]);

  const fail = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    clearStall();
    l.wantPlay = false;
    a?.pause();
    const i = l.cur;
    setBad((b) => new Set(b).add(i));
    setStatus("idle");
    setTime(0);
    setMessage(FAIL_COPY);
  }, [clearStall]);

  const armStall = React.useCallback(
    (onStall: () => void) => {
      clearStall();
      live.current.stall = setTimeout(onStall, STALL_MS);
    },
    [clearStall],
  );

  // The hard-coded URL may have gone stale: try the lookup's URL, once. One failure can be reported twice (the
  // element's error event and the play() rejection), so only the first report acts; each play() call carries an
  // attempt number and a rejection from a superseded attempt is ignored.
  const retryOrFail = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    if (!a || !l.wantPlay || l.retrying) return;
    if (l.tried) return fail();
    l.tried = true;
    l.retrying = true;
    l.attempt += 1; // supersede the failed attempt's pending promise
    const i = l.cur;
    void lookup().then((fresh) => {
      l.retrying = false;
      if (!l.wantPlay || l.cur !== i) return;
      const u = okPreview(fresh[SONGS[i].id]);
      if (u && u !== a.src) {
        a.src = u;
        armStall(fail);
        const attempt = ++l.attempt;
        a.play().catch((e: unknown) => {
          if (attempt !== l.attempt) return;
          if (e instanceof DOMException && e.name === "AbortError") return;
          fail();
        });
      } else {
        fail();
      }
    });
  }, [armStall, fail, lookup]);

  const start = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    if (!a || bad.has(l.cur)) return;
    const s = SONGS[l.cur];
    // Resume a paused (or finished) preview as is; otherwise load the (validated) URL for this track.
    const u = a.getAttribute("src") ? a.src : (okPreview(l.fresh[s.id]) ?? okPreview(s.url));
    setMessage("");
    if (!u) return fail();
    l.tried = false;
    l.retrying = false;
    l.wantPlay = true;
    if (!a.getAttribute("src")) a.src = u;
    setStatus("loading");
    armStall(retryOrFail);
    const attempt = ++l.attempt;
    a.play().catch((e: unknown) => {
      if (attempt !== l.attempt) return;
      if (e instanceof DOMException && e.name === "AbortError") return;
      retryOrFail();
    });
    void lookup(); // fresh preview URLs at press time, never on page load
  }, [armStall, bad, fail, lookup, retryOrFail]);

  // Audio element events.
  React.useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const l = live.current;
    const onPlaying = () => {
      clearStall();
      if (l.wantPlay) setStatus("playing");
    };
    const onWaiting = () => {
      if (l.wantPlay) setStatus("loading");
    };
    const onTime = () => setTime(a.currentTime);
    const onDuration = () => setDuration(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : PREVIEW_LEN);
    const onEnded = () => {
      clearStall();
      l.wantPlay = false;
      try {
        a.currentTime = 0;
      } catch {
        // ignore
      }
      setTime(0);
      setStatus("idle");
    };
    const onError = () => {
      if (l.wantPlay) retryOrFail();
    };
    a.addEventListener("playing", onPlaying);
    a.addEventListener("waiting", onWaiting);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("durationchange", onDuration);
    a.addEventListener("loadedmetadata", onDuration);
    a.addEventListener("ended", onEnded);
    a.addEventListener("error", onError);
    return () => {
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("waiting", onWaiting);
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("durationchange", onDuration);
      a.removeEventListener("loadedmetadata", onDuration);
      a.removeEventListener("ended", onEnded);
      a.removeEventListener("error", onError);
    };
  }, [clearStall, retryOrFail]);

  React.useEffect(() => {
    if (audioRef.current) audioRef.current.volume = VOLUME;
  }, []);

  // Stop conditions: Escape, hidden tab, pagehide, scrolled out of view.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && live.current.wantPlay) pause();
    };
    const onVis = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", pause);
    let io: IntersectionObserver | undefined;
    if (rootRef.current && "IntersectionObserver" in window) {
      io = new IntersectionObserver((entries) => {
        if (entries.some((en) => !en.isIntersecting)) pause();
      });
      io.observe(rootRef.current);
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", pause);
      io?.disconnect();
    };
  }, [pause]);

  // Unmount (client-side navigation): stop and release the stream. A detached <audio> would keep playing.
  React.useEffect(() => {
    const a = audioRef.current;
    const l = live.current;
    return () => {
      if (l.stall) clearTimeout(l.stall);
      l.wantPlay = false;
      if (a) {
        a.pause();
        a.removeAttribute("src");
        a.load();
      }
    };
  }, []);

  function changeTrack(value: string) {
    const i = Number(value);
    if (!Number.isInteger(i) || i < 0 || i >= SONGS.length || i === live.current.cur) return;
    const a = audioRef.current;
    const l = live.current;
    clearStall();
    l.wantPlay = false;
    l.cur = i;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    setCur(i);
    setStatus("idle");
    setTime(0);
    setDuration(PREVIEW_LEN);
    setMessage("");
  }

  const active = status === "playing" || status === "loading";
  const playLabel = isBad ? `Preview unavailable for ${song.title}` : active ? "Pause preview" : `Play preview of ${song.title}`;
  const tipLabel = isBad ? "Preview unavailable" : active ? "Pause" : "Play";

  return (
    <div ref={rootRef} className={cn("max-w-measure", className)}>
      {/* No src until play: nothing is requested from Apple before the visitor asks. */}
      <audio ref={audioRef} preload="none" crossOrigin="anonymous" />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <IconTooltip label={tipLabel}>
          <button
            type="button"
            onClick={() => {
              if (isBad) return;
              if (active) pause();
              else start();
            }}
            aria-disabled={isBad || undefined}
            aria-label={playLabel}
            aria-busy={status === "loading" || undefined}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color] duration-120 ease-out hover:bg-[color-mix(in_oklch,var(--primary)_88%,var(--foreground))] active:translate-y-px aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-primary"
          >
            {active ? (
              <Pause weight="fill" aria-hidden className="size-4" />
            ) : (
              <Play weight="fill" aria-hidden className="size-4 translate-x-px" />
            )}
          </button>
        </IconTooltip>

        <div className="order-last basis-full sm:order-none sm:basis-auto">
          <Select value={String(cur)} onValueChange={changeTrack}>
            <SelectTrigger aria-label="Song" className="w-full sm:w-44">
              {/* Explicit text so the server HTML (before hydration) already shows the track. */}
              <SelectValue>{song.title}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SONGS.map((s, i) => (
                <SelectItem key={s.id} value={String(i)}>
                  {s.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span className="type-small tabular text-muted-foreground" aria-hidden>
          {mmss(time)} of {mmss(duration)}
        </span>

      </div>

      <p className="mt-3 type-small">
        <ExternalLink href={song.link}>Full song on Apple Music</ExternalLink>
      </p>
      <p role="status" aria-live="polite" className={cn("type-small text-foreground", message && "mt-2")}>
        {message}
      </p>
      <p className="mt-2 type-caption text-muted-foreground">30-second previews provided courtesy of iTunes.</p>
    </div>
  );
}
