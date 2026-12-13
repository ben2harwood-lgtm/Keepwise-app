"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { beginSignOut, lockBrowser, openBrowser, OWNER_KEY, type CheckSession } from "../../lib/household/browser-privacy";

type Props = { children: React.ReactNode; checkAction: CheckSession };

/** Keep public content server-rendered. Include every route that reads the shared browser keys,
 * both sign-out destinations, and the other possible destination of the sign-in callback. */
export function BrowserBoundary(props: Props) {
  const path = usePathname();
  if (!/^\/(library|start|plan|course|account|sign-in|checkout)(\/|$)/.test(path)) return props.children;
  return <BrowserGate key={path} {...props} />;
}

export function BrowserGate({ children, checkAction }: Props) {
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
        setState(pathname === "/sign-in" || pathname === "/account/delete" ? "ready" : "expired");
        return;
      }
      if (account) timer = window.setTimeout(reload, account.expires - Date.now());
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
  }, [checkAction]);

  if (state === "ready") return children;
  return <main className="section"><div className="container narrow">
    {state === "expired" ? <>
      <h1>Sign in to continue</h1>
      <p>Saved choices are hidden because the session ended.</p>
      <Link className="button button-primary" href="/sign-in">Sign in</Link>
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
