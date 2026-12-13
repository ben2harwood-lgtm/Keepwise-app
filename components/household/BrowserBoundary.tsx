"use client";

import React, { lazy, Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { beginSignOut, lockBrowser, openBrowser, OWNER_KEY, type CheckSession } from "../../lib/household/browser-privacy";

type Props = { children: React.ReactNode; checkAction: CheckSession };

/** Recheck on deeper navigations that keep the same route template mounted. */
export function BrowserBoundary(props: Props) {
  const path = usePathname();
  return <BrowserGate key={path} {...props} />;
}

// Server HTML contains no browser choices. Keep it in place, but hold hydration
// (including every child's storage effects) until this navigation's check passes.
function pageHold() {
  let release!: () => void;
  const checked = new Promise<void>((resolve) => { release = resolve; });
  const Page = lazy(async () => {
    await checked;
    return { default: ({ children }: React.PropsWithChildren) => children };
  });
  return { Page, release };
}

export function BrowserGate({ children, checkAction }: Props) {
  const [{ Page, release }] = useState(pageHold);
  const [state, setState] = useState<"checking" | "ready" | "blocked" | "expired">("checking");
  const [choose, setChoose] = useState<((answer: "attach" | "discard") => void) | null>(null);
  useEffect(() => {
    let gone = false;
    let timer: number | undefined;
    let cancel: (() => void) | undefined;
    function submit(event: SubmitEvent) {
      if (!event.defaultPrevented && event.target instanceof HTMLFormElement &&
          event.target.getAttribute("action") === "/auth/sign-out") beginSignOut();
    }
    function hide() {
      gone = true;
      lockBrowser();
      document.documentElement.hidden = true;
    }
    function reload() {
      hide();
      window.location.reload();
    }
    function back(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }
    function changed(event: StorageEvent) {
      if (event.key === OWNER_KEY || event.key === null) reload();
    }
    async function enter() {
      if (gone) return;
      const { pathname, search } = window.location;
      const params = new URLSearchParams(search);
      const signedOut = (pathname === "/sign-in" && params.get("signed_out") === "1") ||
        (pathname === "/account/delete" && params.get("state") === "done");
      const account = await openBrowser(checkAction, () => new Promise((resolve, reject) => {
        cancel = reject;
        setChoose(() => resolve);
      }), signedOut);
      if (gone) return;
      if (account === "expired") {
        if (pathname !== "/sign-in" && pathname !== "/account/delete") {
          setState("expired");
          return;
        }
      } else if (account) timer = window.setTimeout(reload, account.expires - Date.now());
      release();
      setState("ready");
    }
    // Never revive a cached React tree.
    window.addEventListener("submit", submit);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", back);
    window.addEventListener("storage", changed);
    enter().catch(() => { if (!gone) setState("blocked"); });
    return () => {
      gone = true;
      cancel?.();
      lockBrowser();
      window.clearTimeout(timer);
      window.removeEventListener("submit", submit);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", back);
      window.removeEventListener("storage", changed);
    };
  }, [checkAction, release]);

  if (!choose && (state === "checking" || state === "ready")) {
    return <div style={{ display: "contents" }} {...{ inert: state === "checking" || undefined }}>
      <Suspense fallback={<p role="status">Checking saved choices…</p>}>
        {typeof window === "undefined" ? children : <Page>{children}</Page>}
      </Suspense>
    </div>;
  }
  return <main className="section"><div className="container narrow">
    {state === "expired" ? <>
      <h1>Sign in to continue</h1>
      <p>Saved choices are hidden because the session ended.</p>
      <a className="button button-primary" href="/sign-in">Sign in</a>
    </> : state === "blocked" ? <>
      <h1>Saved choices are unavailable</h1>
      <p>We couldn’t check this browser or finish clearing it. Try again before using saved choices here.</p>
      <button className="button button-primary" onClick={() => window.location.reload()}>Try again</button>
    </> : choose ? <>
      <h1>Are the choices saved in this browser yours?</h1>
      <p>Only include choices you made yourself. Starting fresh removes the saved choices and progress from this browser.</p>
      <button className="button button-primary" onClick={() => { setChoose(null); choose("attach"); }}>Use my saved choices</button>{" "}
      <button className="button button-secondary" onClick={() => { setChoose(null); choose("discard"); }}>Clear and start fresh</button>
    </> : <p role="status">Checking saved choices…</p>}
    {(state === "blocked" || choose) && <form action="/auth/sign-out" method="post">
      <button className="button button-secondary" type="submit">Sign out</button>
    </form>}
  </div></main>;
}
