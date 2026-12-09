"use client";

import { useEffect, useState } from "react";

import { ExternalLink } from "@/components/content/links";
import { REPO, REPO_URL } from "@/lib/site";

/**
 * The date of the latest commit, from GitHub's public API, asked once when the page opens and kept in
 * sessionStorage for ten minutes. Nothing else from GitHub is shown (no commit subject).
 */
const COMMITS_URL = `${REPO_URL}/commits`;
const CACHE_KEY = "ak-commit";
const CACHE_MS = 600_000;
const TIMEOUT_MS = 8000;

type Commit = { sha: string; date: string; url: string };
type Shown = { commit: Commit; full: string };
type State = { status: "loading" } | { status: "ok"; shown: Shown } | { status: "failed" };

const COMMIT_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/commit\/[0-9a-f]{7,40}$/i;

/** GitHub's answer (or this session's copy of it) is data: check every field, or refuse the whole thing. */
function clean(c: unknown): Commit | null {
  if (!c || typeof c !== "object") return null;
  const o = c as Record<string, unknown>;
  const sha = String(o.sha ?? "").replace(/[^0-9a-f]/gi, "").slice(0, 40);
  const date = String(o.date ?? "");
  const url = String(o.url ?? "");
  if (sha.length < 7 || Number.isNaN(Date.parse(date)) || !COMMIT_URL.test(url)) return null;
  return { sha, date, url };
}

function present(commit: Commit): Shown {
  const d = new Date(commit.date);
  return {
    commit,
    full: d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
  };
}

export function LastCommit() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let live = true;

    (async () => {
      try {
        const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
        const c = clean(hit?.commit);
        if (c && Date.now() - Number(hit.at) < CACHE_MS) {
          clearTimeout(timer);
          if (live) setState({ status: "ok", shown: present(c) });
          return;
        }
      } catch {
        // no storage: ask GitHub
      }
      try {
        const r = await fetch(`https://api.github.com/repos/${REPO}/commits?per_page=1`, {
          headers: { Accept: "application/vnd.github+json" },
          signal: ctl.signal,
        });
        if (!r.ok) throw new Error(String(r.status));
        const arr: unknown = await r.json();
        const j = Array.isArray(arr) ? arr[0] : null;
        const commit = clean(
          j && {
            sha: j.sha,
            date: (j.commit?.committer ?? j.commit?.author)?.date,
            url: j.html_url,
          },
        );
        if (!commit) throw new Error("unexpected answer");
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ commit, at: Date.now() }));
        } catch {
          // fine without it
        }
        if (live) setState({ status: "ok", shown: present(commit) });
      } catch {
        if (live) setState({ status: "failed" });
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      live = false;
      clearTimeout(timer);
      ctl.abort();
    };
  }, []);

  return (
    <div aria-live="polite">
      {state.status === "loading" && (
        <>
          <p className="text-muted-foreground">Asking GitHub for the latest commit.</p>
          <p className="mt-4">
            <ExternalLink href={COMMITS_URL}>View on GitHub</ExternalLink>
          </p>
        </>
      )}
      {state.status === "ok" && (
        <>
          <p className="max-w-measure">
            Last updated <span className="tabular">{state.shown.full}</span>.
          </p>
          <p className="mt-4">
            <ExternalLink href={state.shown.commit.url}>View on GitHub</ExternalLink>
          </p>
        </>
      )}
      {state.status === "failed" && (
        <>
          <p className="max-w-measure">
            GitHub did not answer, so the date of the latest update is not shown here. The full history is in the
            repository.
          </p>
          <p className="mt-4">
            <ExternalLink href={COMMITS_URL}>View on GitHub</ExternalLink>
          </p>
        </>
      )}
    </div>
  );
}
