"use client";

import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SignOutState, StillSignedIn, saysStillSignedIn, type SignOut } from "./ClearSavedChoices";
import { answersPress, beginLeaving, CHECK_MS, beginSignOut, beginSignOutEverywhere, inTime, lockBrowser, openBrowser, OWNER_KEY, PENDING_KEY, PENDING_MS, signedOutHere, signOutClears, signOutFailed, type CheckSession, type Choice } from "../../lib/household/browser-privacy";
import { watchSession } from "../../lib/household/session-watch";
import { INCIDENT_KEYS } from "../../features/something-happened/key";

// A failed connection must still leave the retry and sign-out controls available.
const BrowserPrompt = lazy(() => inTime(() => import("./BrowserPrompt"))().catch(() => ({ default: Blocked })));
// Keep the footer below the fold while a long server-rendered page streams in.
const checking = <div role="status" style={{ minHeight: "100vh" }}>Checking saved choices…</div>;

/** Asked again this often while another tab signs out. */
const ASK_MS = 2_000;
/** With storage blocked nothing saved can show, and these pages must still work: sign in, sign out, delete the account. */
const WITHOUT_STORAGE = ["/sign-in", "/account", "/account/delete"];
const storageBlocked = () => { try { window.localStorage.getItem(OWNER_KEY); return false; } catch { return true; } };

type Props = { children: React.ReactNode; checkAction: CheckSession };

/** Kept records of what happened are deleted on time even if their own page is never opened again. */
async function dropOldRecord() {
  try {
    if (INCIDENT_KEYS.some((key) => window.localStorage.getItem(key) !== null)) (await import("../../features/something-happened/browser")).sweepRecords();
  } catch { /* The next visit tries again. */ }
}

/** Recheck on deeper navigations that keep the same route template mounted. */
export function BrowserBoundary(props: Props) {
  const path = usePathname();
  return <BrowserGate key={path} {...props} />;
}

// Server HTML contains no browser choices. Keep it in place, but hold hydration
// (including every child's storage effects) until this navigation's check passes.
// React hydrates the held page in a later, low-priority pass, and "ready" can reach it before that pass has started.
// Once released, the page must then be ready at once: a promise (even a resolved one) makes React wait a tick, and an
// update into a held page still waiting makes React throw the server HTML away and draw the page again. So the hold
// is a thenable that answers at once once released, and before that waits like any promise.
function pageHold() {
  type Loaded = { default: (props: React.PropsWithChildren) => React.ReactNode };
  const loaded: Loaded = { default: ({ children }) => children };
  let released = false;
  const waiting: ((page: Loaded) => void)[] = [];
  const checked = { then(resolve: (page: Loaded) => void) { if (released) resolve(loaded); else waiting.push(resolve); } };
  const Page = lazy(() => checked as unknown as Promise<Loaded>);
  const release = () => {
    released = true;
    for (const resolve of waiting.splice(0)) resolve(loaded);
  };
  return { Page, release };
}

export function BrowserGate({ children, checkAction }: Props) {
  const [{ Page, release }] = useState(pageHold);
  // A route refresh (router.refresh, or a server action that sets a cookie) hands this gate a new copy of the same
  // server action. That is not a new page or a new adult, so it must not lock the open page and check again: the page's
  // readers would reload while locked and show "We couldn't read the saved plan" until a reload. A new path still
  // mounts a new gate (BrowserBoundary's key), and each check uses the latest action. The refreshed page may belong to
  // a sign-in that has changed since, so the server is asked, and only a different adult closes the page.
  const check = useRef(checkAction);
  const askNow = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (check.current === checkAction) return;
    check.current = checkAction;
    askNow.current?.();
  }, [checkAction]);
  // "leaving": sign-out or deletion was pressed here, so nothing private shows while the answer is on its way.
  const [state, setState] = useState<"checking" | "ready" | "blocked" | "expired" | "leaving">("checking");
  const [signOut, setSignOut] = useState<SignOut>({});
  const [ending, setEnding] = useState(false);
  const [choose, setChoose] = useState<((answer: Choice) => void) | null>(null);
  useEffect(() => {
    let gone = false;
    let unwatch: (() => void) | undefined;
    let leaving = false;
    // Whose page this is, and whether a sign-out in another tab has locked it.
    let opened: Awaited<ReturnType<CheckSession>> = null;
    let locked = false;
    let cancel: (() => void) | undefined;
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => { timers.add(window.setTimeout(run, ms)); };
    // Two reasons to hide the page: its own time is up, or another tab is signing out.
    const covers = new Set<string>();
    function cover(why: string, on: boolean) {
      if (on) covers.add(why); else covers.delete(why);
      document.documentElement.hidden = covers.size > 0;
    }
    function submit(event: SubmitEvent) {
      if (event.defaultPrevented || !(event.target instanceof HTMLFormElement)) return;
      const action = event.target.getAttribute("action");
      const deleting = action === "/auth/delete-account" && new FormData(event.target, event.submitter).get("confirm") === "delete";
      if (deleting) beginLeaving();
      else if (action === "/auth/sign-out") beginSignOut();
      else if (action === "/auth/sign-out-everywhere") {
        const press = beginSignOutEverywhere();
        // The server repeats this value once every sign-in has ended, so only this press is ever taken as confirmed.
        const field = event.target.querySelector<HTMLInputElement>("input[name=press]") ?? document.createElement("input");
        Object.assign(field, { type: "hidden", name: "press", value: press ?? "" });
        event.target.append(field);
      } else return;
      leaving = true;
      unwatch?.();
      // After the browser has taken the form.
      later(() => setState("leaving"), 0);
      later(() => { if (!gone) setState("blocked"); }, PENDING_MS);
    }
    function hide() {
      gone = true;
      lockBrowser();
      document.documentElement.hidden = true;
    }
    function reload() {
      hide();
      window.location.reload();
      // If the new page never comes, offer the retry and sign-out controls instead of an empty screen.
      later(() => { document.documentElement.hidden = false; setState("blocked"); }, CHECK_MS);
    }
    /** Another tab is signing out or deleting the account. Hide this page until the server's answer is clear. */
    function wait(started: number) {
      cover("other", true);
      later(() => {
        void inTime(() => check.current())().catch(() => undefined).then((now) => {
          if (gone || leaving) return;
          const over = Date.now() - started >= PENDING_MS;
          const refused = window.localStorage.getItem(PENDING_KEY) === null;
          if (now === null) reload();
          else if (signedOutHere()) { if (over) reload(); else wait(started); }
          else if (over || (now && refused)) {
            // Refused or failed. Only the same adult's page, never locked, comes back, with what was typed here.
            const same = now && opened && !locked && now.owner === opened.owner && now.member === opened.member &&
              window.localStorage.getItem(OWNER_KEY) === opened.owner;
            if (same) cover("other", false);
            else reload();
          }
          else wait(started);
        });
      }, ASK_MS);
    }
    function back(event: PageTransitionEvent) {
      if (event.persisted) reload();
    }
    function changed(event: StorageEvent) {
      // This tab is waiting for its own answer. A reload would cancel it.
      if (leaving) return;
      const waiting = covers.has("other");
      if (event.key === OWNER_KEY && signedOutHere()) {
        locked = true;
        lockBrowser();
        if (!waiting) wait(Date.now());
      } else if (event.key === OWNER_KEY || event.key === null) reload();
      else if (event.key === PENDING_KEY && event.newValue && !waiting) wait(Date.now());
    }
    async function enter() {
      if (gone) return;
      const { pathname, search } = window.location;
      const params = new URLSearchParams(search);
      // Where the server sends a browser once it has signed out everywhere or finished a deletion. A plain sign-out needs
      // no address: it marks this browser for clearing when pressed.
      const checkNow: CheckSession = inTime(() => check.current());
      const watch = (account: NonNullable<typeof opened>) => {
        opened = account;
        unwatch = watchSession(account, checkNow, reload, {
          cover: (covered) => cover("time", covered), ending: setEnding, ask: (now) => { askNow.current = now; },
        });
      };
      if (WITHOUT_STORAGE.includes(pathname) && storageBlocked()) {
        const account = await checkNow();
        if (gone) return;
        if (account) watch(account);
        setSignOut({ signedIn: !!account });
        release();
        setState("ready");
        return;
      }
      const everywhere = pathname === "/sign-in" && params.get("signed_out") === "everywhere" && answersPress(params.get("press"));
      const left = everywhere || (pathname === "/account/delete" && params.get("state") === "done");
      // Any other answer from the deletion page is a refusal, except "retry", which may have gone through.
      if (saysStillSignedIn(window.location) || (pathname === "/account/delete" && !["done", "retry", null].includes(params.get("state"))) ||
        // Sent to sign in again: nothing was deleted.
        (pathname === "/sign-in" && params.get("next") === "/account/delete")) signOutFailed();
      const account = await openBrowser(checkNow, () => new Promise((resolve, reject) => {
        cancel = reject;
        setChoose(() => (answer: Choice) => { setChoose(null); resolve(answer); });
      }), left);
      if (gone) return;
      if (account === "expired") {
        if (pathname !== "/sign-in" && pathname !== "/account/delete") {
          setState("expired");
          return;
        }
        setSignOut({ hidden: true });
      } else if (account) {
        watch(account);
        setSignOut({ signedIn: true });
      } else setSignOut({ everywhere });
      release();
      setState("ready");
    }
    // Never revive a cached React tree.
    window.addEventListener("submit", submit);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", back);
    window.addEventListener("storage", changed);
    void dropOldRecord();
    enter().catch(() => {
      if (gone) return;
      // Anything still on its way is too late: it must not open or clear this browser behind the retry screen.
      lockBrowser();
      setState("blocked");
    });
    return () => {
      gone = true;
      cancel?.();
      lockBrowser();
      unwatch?.();
      askNow.current = undefined;
      for (const timer of timers) window.clearTimeout(timer);
      if (covers.size) document.documentElement.hidden = false;
      window.removeEventListener("submit", submit);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", back);
      window.removeEventListener("storage", changed);
    };
  }, [release]);

  if (state === "leaving") return checking;
  if (!choose && (state === "checking" || state === "ready")) {
    return <div style={{ display: "contents" }} {...{ inert: state === "checking" || undefined }}>
      <Suspense fallback={checking}>
        {typeof window === "undefined" ? children : <SignOutState.Provider value={signOut}><Page>{children}</Page></SignOutState.Provider>}
      </Suspense>
      {ending && <SessionEnding />}
    </div>;
  }
  if (state === "blocked") return <Blocked />;
  return <Suspense fallback={checking}>
    <BrowserPrompt choose={choose} />
  </Suspense>;
}

/** Shown only when the server says this sign-in stops and the words are approved (lib/household/browser-session.ts). */
function SessionEnding() {
  return <p role="alert" style={{ position: "fixed", insetInline: 0, bottom: 0, zIndex: 50, margin: 0, padding: "12px 20px", textAlign: "center", background: "var(--ink)", color: "var(--paper)" }}>
    Your sign-in may end soon. Save or write down anything you want to keep now.
  </p>;
}

/** Only ever drawn in the browser. It replaces the whole page, so it must repeat that a sign-out failed. */
export function Blocked() {
  const failed = saysStillSignedIn(window.location);
  return <main className="section"><div className="container narrow">
    <h1>Saved choices are unavailable</h1>
    <StillSignedIn />
    {/* "Please try again" means the sign-out, so that button is here too. */}
    {failed && <form action="/auth/sign-out-everywhere" method="post"><button className="button button-primary" type="submit">Sign out everywhere</button></form>}
    <p>We couldn’t check this browser or finish clearing it. Try again before using saved choices here.</p>
    <button className={`button ${failed ? "button-secondary" : "button-primary"}`} onClick={() => window.location.reload()}>Try again</button>
    <form action="/auth/sign-out" method="post">
      {/* There is no way to download a copy from here, so the button says when signing out clears this browser. */}
      <button className="button button-secondary" type="submit">{signOutClears() ? "Sign out and clear saved choices" : "Sign out"}</button>
    </form>
  </div></main>;
}
