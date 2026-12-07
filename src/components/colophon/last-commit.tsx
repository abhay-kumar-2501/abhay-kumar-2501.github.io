"use client";

import { useEffect, useState } from "react";
import { GithubLogo } from "@phosphor-icons/react";

import { ExternalLink } from "@/components/content/links";
import { MetaLine } from "@/components/content/prose";

/** The GitHub repository this site is published from (matches `git remote get-url origin`). */
const REPO = "abhay-kumar-2501/abhay-kumar-2501.github.io";
const COMMITS_URL = `https://github.com/${REPO}/commits`;
const CACHE_KEY = "ak-commit";
const CACHE_MS = 600_000;
const TIMEOUT_MS = 8000;

type Commit = { sha: string; message: string; date: string; url: string };
type Shown = { commit: Commit; full: string; ago: string };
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
  const message = String(o.message ?? "").split("\n")[0].slice(0, 300);
  if (!message) return null;
  return { sha, message, date, url };
}

function ago(d: Date): string {
  const s = (Date.now() - d.getTime()) / 1000;
  const units: [number, string][] = [[31536000, "year"], [2592000, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
  for (const [n, u] of units) {
    if (s >= n) {
      const v = Math.floor(s / n);
      return `${v} ${u}${v === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}

function present(commit: Commit): Shown {
  const d = new Date(commit.date);
  return {
    commit,
    full: d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    ago: ago(d),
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
            message: j.commit?.message,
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
          <p className="text-muted-foreground">Asking GitHub for the latest commit…</p>
          <p className="mt-4">
            <ExternalLink href={COMMITS_URL} icon={<GithubLogo aria-hidden className="size-4" />}>
              Read the source
            </ExternalLink>
          </p>
        </>
      )}
      {state.status === "ok" && (
        <>
          <p className="type-small text-muted-foreground">Latest commit</p>
          <p className="mt-1 max-w-measure type-h4">{state.shown.commit.message}</p>
          <MetaLine className="mt-2 tabular" items={[state.shown.commit.sha.slice(0, 7), state.shown.full, state.shown.ago]} />
          <p className="mt-4">
            <ExternalLink href={state.shown.commit.url} icon={<GithubLogo aria-hidden className="size-4" />}>
              Read this change on GitHub
            </ExternalLink>
          </p>
        </>
      )}
      {state.status === "failed" && (
        <>
          <p className="max-w-measure">
            GitHub didn’t answer, so there is no latest commit to show here. The full history is in the repository.
          </p>
          <p className="mt-4">
            <ExternalLink href={COMMITS_URL} icon={<GithubLogo aria-hidden className="size-4" />}>
              Read the source
            </ExternalLink>
          </p>
        </>
      )}
    </div>
  );
}
