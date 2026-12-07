"use client";

/**
 * The Weeknd preview player (plan §8: Keep, restyled). Behaviour ported from assets/js/about-play.js initWave:
 * - One <audio> element, preload="none", crossOrigin="anonymous" (no cookies to Apple). Nothing loads until play.
 * - Play uses the hard-coded preview first; the iTunes lookup runs at the first play press, never on load. If the
 *   preview errors (or stalls), it retries once with the lookup's fresh URL, else shows the old failure line and
 *   disables play for that track. Every URL passes okPreview before it reaches the audio element.
 * - Pauses on Escape, when the tab is hidden, on pagehide, when the player scrolls out of view, on track change,
 *   and stops completely when the component unmounts (client-side navigation never leaves audio playing).
 * - Volume persists per tab in sessionStorage "ak-vol" (default 0.6), as before. Never autoplays.
 * The decorative Web Audio visualiser is not ported (plan: the player is restyled, not a toy).
 */

import * as React from "react";
import { Pause, Play, SpeakerSimpleHigh, SpeakerSimpleSlash } from "@phosphor-icons/react";

import { ExternalLink } from "@/components/content/links";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { IconTooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { lookupPreviews, mmss, okPreview, SONGS } from "./preview-source";

const FAIL_COPY = "Couldn’t load the preview. The Apple Music link still works.";
const VOL_KEY = "ak-vol";
const VOL_DEFAULT = 0.6;
const PREVIEW_LEN = 30;
/** No "playing" event this long after pressing play counts as a failed load (then: retry once, then fail). */
const STALL_MS = 12000;

type Status = "idle" | "loading" | "playing" | "paused";

function readVolume(): number {
  try {
    const v = sessionStorage.getItem(VOL_KEY);
    if (v !== null && v.trim() !== "" && !Number.isNaN(+v)) return Math.min(1, Math.max(0, +v));
  } catch {
    // Storage blocked: use the default.
  }
  return VOL_DEFAULT;
}

// Read the saved volume without a hydration mismatch: the server (and the first client render) use the default.
const noopSubscribe = () => () => {};
function useSavedVolume(): number {
  return React.useSyncExternalStore(noopSubscribe, readVolume, () => VOL_DEFAULT);
}

export function MusicPlayer({ className }: { className?: string }) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const [cur, setCur] = React.useState(0);
  const [status, setStatus] = React.useState<Status>("idle");
  const [time, setTime] = React.useState(0);
  const [duration, setDuration] = React.useState(PREVIEW_LEN);
  const savedVolume = useSavedVolume();
  const [volumeSet, setVolumeSet] = React.useState<number | null>(null);
  const volume = volumeSet ?? savedVolume;
  const [muted, setMuted] = React.useState(false);
  const [bad, setBad] = React.useState<ReadonlySet<number>>(() => new Set());
  const [message, setMessage] = React.useState("");

  // Mutable playback state the event handlers read (they outlive renders).
  const live = React.useRef({
    cur: 0,
    wantPlay: false,
    tried: false,
    pendingSeek: 0,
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

  // The hard-coded URL may have gone stale: try the lookup's URL, once.
  const retryOrFail = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    if (!a || !l.wantPlay) return;
    if (l.tried) return fail();
    l.tried = true;
    const i = l.cur;
    void lookup().then((fresh) => {
      const u = fresh[SONGS[i].id];
      if (l.wantPlay && l.cur === i && u && u !== a.src) {
        a.src = u;
        armStall(fail);
        a.play().catch((e: unknown) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          fail();
        });
      } else if (l.wantPlay && l.cur === i) {
        fail();
      }
    });
  }, [armStall, fail, lookup]);

  const start = React.useCallback(() => {
    const a = audioRef.current;
    const l = live.current;
    if (!a || bad.has(l.cur)) return;
    const s = SONGS[l.cur];
    // Resume a paused preview as is; otherwise load the (validated) URL for this track.
    const u = a.getAttribute("src") ? a.src : (okPreview(l.fresh[s.id]) ?? okPreview(s.url));
    setMessage("");
    if (!u) return fail();
    l.tried = false;
    l.wantPlay = true;
    if (!a.getAttribute("src")) {
      a.src = u;
      // Before metadata this sets the default start position (a seek made while stopped).
      if (l.pendingSeek > 0) a.currentTime = l.pendingSeek;
    }
    l.pendingSeek = 0;
    setStatus("loading");
    armStall(retryOrFail);
    a.play().catch((e: unknown) => {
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

  // Volume and mute follow state.
  React.useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = volume;
    a.muted = muted;
  }, [volume, muted]);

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
    l.pendingSeek = 0;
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

  function seek(t: number) {
    const a = audioRef.current;
    const clamped = Math.min(Math.max(0, t), Math.max(0, duration - 0.1));
    setTime(clamped);
    if (a && a.currentSrc && status !== "idle") a.currentTime = clamped;
    else live.current.pendingSeek = clamped;
  }

  function changeVolume(v: number) {
    setVolumeSet(v);
    if (muted && v > 0) setMuted(false);
    try {
      sessionStorage.setItem(VOL_KEY, String(v));
    } catch {
      // Storage blocked: volume still applies for this visit.
    }
  }

  const active = status === "playing" || status === "loading";
  const playLabel = active ? "Pause preview" : `Play preview of ${song.title}`;
  const silent = muted || volume === 0;
  const valueText = `${mmss(time)} of ${mmss(duration)}`;

  return (
    <div ref={rootRef} className={cn("max-w-measure", className)}>
      {/* No src until play: nothing is requested from Apple before the visitor asks. */}
      <audio ref={audioRef} preload="none" crossOrigin="anonymous" />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <IconTooltip label={active ? "Pause" : "Play"}>
          <button
            type="button"
            onClick={active ? pause : start}
            disabled={isBad}
            aria-label={playLabel}
            aria-busy={status === "loading" || undefined}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color] duration-120 ease-out hover:bg-[color-mix(in_oklch,var(--primary)_88%,var(--foreground))] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-primary"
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

        <span className="shrink-0 type-small tabular text-muted-foreground" aria-hidden>
          {mmss(time)} / {mmss(duration)}
        </span>

        <Slider
          aria-label="Position in preview"
          aria-valuetext={valueText}
          className="min-w-24 flex-1"
          min={0}
          max={duration}
          step={1}
          value={[Math.min(time, duration)]}
          disabled={isBad}
          onValueChange={(v) => seek(v[0] ?? 0)}
          onKeyDown={(e) => {
            // The old player stepped two seconds per arrow press.
            const d = e.key === "ArrowLeft" ? -2 : e.key === "ArrowRight" ? 2 : 0;
            if (d) {
              e.preventDefault();
              seek(time + d);
            }
          }}
        />

        <div className="flex shrink-0 items-center gap-2">
          <IconTooltip label={silent ? "Unmute" : "Mute"}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={silent ? "Unmute" : "Mute"}
              onClick={() => {
                if (silent) {
                  setMuted(false);
                  if (volume === 0) changeVolume(VOL_DEFAULT);
                } else setMuted(true);
              }}
            >
              {silent ? <SpeakerSimpleSlash aria-hidden className="size-[18px]" /> : <SpeakerSimpleHigh aria-hidden className="size-[18px]" />}
            </Button>
          </IconTooltip>
          <Slider
            aria-label="Volume"
            aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)}%`}
            className="hidden w-20 sm:flex"
            min={0}
            max={1}
            step={0.05}
            value={[muted ? 0 : volume]}
            onValueChange={(v) => changeVolume(v[0] ?? 0)}
          />
        </div>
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
