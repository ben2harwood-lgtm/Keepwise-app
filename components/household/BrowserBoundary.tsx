"use client";

import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ClearsField, SignOutState, StillSignedIn, saysStillSignedIn, type SignOut } from "./ClearSavedChoices";
import { CheckedAdult } from "./AdultPage";
import { answersPress, ASK_MS, beginClear, beginLeaving, CHECK_MS, beginSignOut, beginSignOutEverywhere, inTime, lockBrowser, openBrowser, outstanding, OWNER_KEY, PENDING_KEY, PENDING_MS, pressRefused, signedOutHere, signOutClears, type CheckSession, type Choice } from "../../lib/household/browser-privacy";
import { trustServerTime } from "../../lib/household/server-day";
import { watchSession } from "../../lib/household/session-watch";
import type { GateWords } from "../../lib/household/gate-words";
import { PageCovered } from "./covered";

// A failed connection must still leave the retry and sign-out controls available.
const BrowserPrompt = lazy(() => inTime(() => import("./BrowserPrompt"))().catch(() => ({ default: ({ words }: React.ComponentProps<typeof import("./BrowserPrompt").default>) => <Blocked words={words} /> })));
// Keep the footer below the fold while a long server-rendered page streams in.
const checking = <div role="status" style={{ minHeight: "100vh" }}>Checking saved choices…</div>;

/** When a fresh page was last fetched because one was made for another adult. Not again within the minute, so it never loops. */
const FETCHED_KEY = "keepwise:fetched-again:v1";
/** With storage blocked nothing saved can show, and these pages must still work: sign in, sign out, delete the account. */
const WITHOUT_STORAGE = ["/sign-in", "/account", "/account/delete"];
const storageBlocked = () => { try { window.localStorage.getItem(OWNER_KEY); return false; } catch { return true; } };

type Offer = { again: () => void; kept: boolean };
type Props = { children: React.ReactNode; checkAction: CheckSession; words?: GateWords };

/**
 * Kept records of what happened are deleted on time even if their own page is never opened again. Runs after the account
 * check, which gives the server's date. Without one, such as when signed out, sweepRecords does nothing: a wrong clock
 * would delete a good record, so it waits for the next visit.
 */
async function dropOldRecord() {
  try {
    // Loaded for everyone, because asking for it only when a record exists would show our server that one does.
    const { exclusive, sweepRecords } = await import("../../features/something-happened/browser");
    exclusive(() => sweepRecords(), () => undefined);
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
  type Loaded = { default: (props: React.PropsWithChildren<{ onReady: () => void }>) => React.ReactNode };
  // onReady runs once the page is hydrated. What the check found is told to the page only then: the server drew it
  // without, and a first render that differs would make React draw the page again.
  const loaded: Loaded = { default: function Held({ children, onReady }) { useEffect(onReady, [onReady]); return children; } };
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

export function BrowserGate({ children, checkAction, words }: Props) {
  const [{ Page, release }] = useState(pageHold);
  // A route refresh (router.refresh, or a server action that sets a cookie) hands this gate a new copy of the same
  // server action. That is not a new page or a new adult, so it must not lock the open page and check again: the page's
  // readers would reload while locked and show "We couldn't read the saved plan" until a reload. A new path still
  // mounts a new gate (BrowserBoundary's key), and each check uses the latest action. The refreshed page may belong to
  // a sign-in that has changed since, so the server is asked, and only a different adult closes the page. Anything
  // private in it waits for that answer (AdultPage.tsx).
  const check = useRef(checkAction);
  const askNow = useRef<(() => Promise<boolean>) | undefined>(undefined);
  useEffect(() => {
    if (check.current === checkAction) return;
    check.current = checkAction;
    void askNow.current?.();
  }, [checkAction]);
  // Those waiting to hear that it is still the same adult (AdultPage.tsx).
  const hearing = useRef(new Set<() => void>());
  // "leaving": sign-out or deletion was pressed here, so nothing private shows while the answer is on its way.
  const [state, setState] = useState<"checking" | "ready" | "blocked" | "expired" | "leaving">("checking");
  const [signOut, setSignOut] = useState<SignOut>({});
  const found = useRef<SignOut>({});
  const pageReady = useCallback(() => setSignOut(found.current), []);
  const [checked, setChecked] = useState<React.ContextType<typeof CheckedAdult>>(null);
  // The page is kept but hidden because the server did not answer. Each reason has its own way to ask again.
  const [offers, setOffers] = useState<{ time?: Offer; other?: Offer }>({});
  const offer = offers.other ?? offers.time;
  // A screen that replaces the page may show while the page itself must stay hidden.
  const replaced = !!offer || state === "blocked" || state === "leaving" || state === "expired";
  const showing = useRef(false);
  const draw = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => { showing.current = replaced; draw.current?.(); }, [replaced]);
  // An open dialog stays above everything, wherever it sits in the page, and nothing under it can be pressed. So it is
  // closed while the retry screen shows, and comes back with the page (roll-80 Q14 J01-4).
  const retrying = !!offer;
  useLayoutEffect(() => {
    if (!retrying) return;
    const open = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")];
    for (const dialog of open) dialog.close();
    return () => { for (const dialog of open) if (dialog.isConnected && !dialog.open) dialog.showModal(); };
  }, [retrying]);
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
    // The adult the server made this page for, if it holds anything of theirs. Read before the page is let go.
    const madeFor = () => document.querySelector<HTMLElement>("[data-kw-adult]")?.dataset.kwAdult;
    let page = madeFor();
    // The server was asked who is signed in and gave no answer. Nothing here was being cleared.
    let unanswered = false;
    const timers = new Set<number>();
    const later = (run: () => void, ms: number) => { timers.add(window.setTimeout(run, ms)); };
    // Two reasons to hide the page: its own time is up, or another tab is signing out.
    const covers = new Set<string>();
    function cover(why: string, on: boolean) {
      if (on) covers.add(why); else covers.delete(why);
      draw.current!();
    }
    // Hiding the page loses the place and the box being typed in, and it is hidden each time the tab is left. Both come back.
    let place: { x: number; y: number; at: Element | null } | undefined;
    draw.current = () => {
      const root = document.documentElement;
      const hide = covers.size > 0 && !showing.current;
      if (hide) place ??= { x: window.scrollX, y: window.scrollY, at: document.activeElement };
      // Out of sight, only the screen is covered (app/globals.css): Android draws a page for the printer while its print
      // screen is in front of it, and that must not come out empty.
      const away = hide && document.visibilityState === "hidden";
      root.toggleAttribute("data-kw-away", away);
      root.hidden = hide && !away;
      if (hide || covers.size || showing.current || !place) return;
      const { x, y, at } = place;
      place = undefined;
      window.scrollTo({ left: x, top: y, behavior: "instant" });
      if (at instanceof HTMLElement && at.isConnected && at !== document.activeElement) at.focus({ preventScroll: true });
    };
    // Back in sight, before anything is drawn. A page being left stays as it is.
    const drawAgain = () => { if (!gone) draw.current?.(); };
    document.addEventListener("visibilitychange", drawAgain);
    const offerAgain = (why: "time" | "other", next?: Offer) => { if (!gone) setOffers((now) => ({ ...now, [why]: next })); };
    function submit(event: SubmitEvent) {
      if (event.defaultPrevented || !(event.target instanceof HTMLFormElement)) return;
      const action = event.target.getAttribute("action");
      const deleting = action === "/auth/delete-account" && new FormData(event.target, event.submitter).get("confirm") === "delete";
      // A form that tries an unfinished deletion again was made for nobody, and someone else may have signed in since. It
      // never borrows a name from this browser: the server then refuses it for anyone signed in (roll-80 Q07 J01-1).
      const own = event.target.querySelector<HTMLInputElement>("input[name=owner]")?.value;
      const known = own || (deleting ? undefined : opened?.owner || page);
      const begin = deleting ? beginLeaving : action === "/auth/sign-out" ? !known && new FormData(event.target).has("clear") ? beginClear : beginSignOut : action === "/auth/sign-out-everywhere" ? beginSignOutEverywhere : null;
      if (!begin) return;
      // The server compares the adult with whoever is signed in by now, and repeats the press only when it has done what
      // was asked, so only this press is ever taken as confirmed. A page made for an adult carries their name already.
      const form = event.target;
      const send = (name: string, value: string) => {
        const field = form.querySelector<HTMLInputElement>(`input[name=${name}]`) ?? document.createElement("input");
        Object.assign(field, { type: "hidden", name, value });
        form.append(field);
      };
      const { press, adult } = begin(known);
      send("press", press);
      // Nobody has been named yet, so this is only whose choices are saved here. The adult signed in may be another one.
      // Only a plain sign-out is told: the others compare the name with the account themselves (roll-44 Q03 J01-6).
      if (adult && !known && action === "/auth/sign-out") send("guess", "1");
      if (adult && (own || !deleting)) send("owner", adult);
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
      cover("gone", true);
      hide();
      window.location.reload();
      // If the new page never comes, offer the retry and sign-out controls instead of an empty screen. The old page
      // stays hidden until they have replaced it.
      later(() => { setState("blocked"); draw.current?.(); }, CHECK_MS);
    }
    /** This page was made for another adult than the one signed in now. Fetch it afresh, once. */
    function wrong() {
      if (gone) return;
      cover("gone", true);
      try {
        if (!(Math.abs(Date.now() - Number(window.sessionStorage.getItem(FETCHED_KEY))) < 60_000)) {
          window.sessionStorage.setItem(FETCHED_KEY, String(Date.now()));
          return reload();
        }
      } catch { /* Without storage it can't be told apart from a loop. */ }
      unwatch?.();
      lockBrowser();
      setState("blocked");
    }
    /** Lets the page go, only for the adult it was made for. */
    function show(adult: string | null, signOutState: SignOut, sure = true) {
      page = madeFor() ?? page;
      if (!adult) askNow.current = stillNobody;
      if (page !== undefined && page !== (adult ?? "")) return wrong();
      found.current = { ...signOutState, checked: true };
      // Opened offline, nothing the server made for them shows until it has answered itself (roll-80 Q07 J01-2).
      setChecked({ adult, first: sure ? page : undefined, wrong, confirm: () => askNow.current?.() ?? Promise.resolve(false),
        answered: (heard) => { hearing.current.add(heard); return () => { hearing.current.delete(heard); }; } });
      release();
      setState("ready");
    }
    /**
     * A page for nobody has no sign-in to watch, so it asks the server itself when a refresh brings something new. Someone
     * may have signed in here since (roll-44 Q03 J01-5).
     */
    let asking: Promise<boolean> | undefined;
    const stillNobody = () => asking ??= (async () => {
      for (const pause of [0, 2_000, 5_000]) {
        if (pause) await new Promise<void>((resolve) => later(resolve, pause));
        if (gone || leaving) return false;
        const now = await inTime(() => check.current())().catch(() => undefined);
        if (gone || leaving) return false;
        if (now) { reload(); return false; }
        if (now === null) return true;
      }
      offerAgain("other", { again: () => window.location.reload(), kept: false });
      return false;
    })().finally(() => { asking = undefined; });
    /** Another tab is signing out or deleting the account. Hide this page until the server's answer is clear. */
    function wait(started: number) {
      cover("other", true);
      later(() => ask(started), ASK_MS);
    }
    function ask(started: number) {
      settle(started).catch(() => {
        // Storage can no longer be read, so whose page this is can't be told. Only a fresh page can (R73 J01-9).
        if (!gone && !leaving) offerAgain("other", { again: () => window.location.reload(), kept: false });
      });
    }
    async function settle(started: number) {
      const now = await inTime(() => check.current())().catch(() => undefined);
      if (gone || leaving) return;
      const over = Date.now() - started >= PENDING_MS;
      const pending = outstanding().length > 0;
      if (now === null) return reload();
      if (signedOutHere()) { if (over) reload(); else wait(started); return; }
      // Each press lapses by itself, so this ends even if one is never answered.
      if (pending || (!over && !now)) return wait(started);
      // No answer at all: the page stays hidden, with a way to ask again.
      if (!now) return offerAgain("other", { again: () => ask(started), kept: true });
      // Refused or failed. Only the same adult's page, never locked, comes back, with what was typed here.
      const same = opened && !locked && now.owner === opened.owner && now.member === opened.member &&
        window.localStorage.getItem(OWNER_KEY) === opened.owner;
      if (!same) return reload();
      cover("other", false);
      offerAgain("other");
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
      else if (event.key.startsWith(PENDING_KEY) && event.newValue && !waiting) wait(Date.now());
    }
    async function enter() {
      if (gone) return;
      const { pathname, search } = window.location;
      const params = new URLSearchParams(search);
      const asking: CheckSession = inTime(async () => {
        const asked = performance.now(), clock = Date.now();
        const account = await check.current().catch((error: unknown) => { trustServerTime(undefined, asked, clock); throw error; });
        trustServerTime(account?.now, asked, clock);
        return account;
      });
      const checkNow: CheckSession = async () => { try { return await asking(); } catch (error) { unanswered = true; throw error; } };
      const watch = (account: NonNullable<typeof opened>) => {
        opened = account;
        unwatch = watchSession(account, checkNow, reload, {
          cover: (covered) => cover("time", covered),
          offer: (again, kept = true) => offerAgain("time", again ? { again, kept } : undefined), ending: setEnding, ask: (now) => { askNow.current = now; },
          confirmed: () => { for (const heard of [...hearing.current]) heard(); },
        });
      };
      if (WITHOUT_STORAGE.includes(pathname) && storageBlocked()) {
        const account = await checkNow();
        if (gone) return;
        if (account) watch(account);
        return show(account?.owner ?? null, { signedIn: !!account });
      }
      // Where the server sends a browser once it has done what was asked, repeating the press and the adult.
      const answers = (type: Parameters<typeof answersPress>[0]) => answersPress(type, params.get("press"), params.get("adult"), params.get("nobody") === "1");
      const everywhere = pathname === "/sign-in" && params.get("signed_out") === "everywhere" && answers("everywhere");
      const left = everywhere || (pathname === "/sign-in" && params.get("signed_out") === "1" && answers("sign-out")) ||
        (pathname === "/account/delete" && params.get("state") === "done" && answers("delete"));
      // Any other answer to this tab's press is a refusal, except "retry", which may have gone through.
      if (!left) pressRefused(params.get("press"), pathname === "/account/delete" && params.get("state") === "retry");
      const account = await openBrowser(checkNow, () => new Promise((resolve, reject) => {
        cancel = reject;
        setChoose(() => (answer: Choice) => { setChoose(null); resolve(answer); });
      }), left);
      if (gone) return;
      forgetPress();
      if (account === "expired") {
        if (pathname !== "/sign-in" && pathname !== "/account/delete") {
          setState("expired");
          return;
        }
        return show(null, { hidden: true });
      }
      if (account) watch(account);
      show(account?.owner ?? null, account ? { signedIn: true } : { everywhere }, account?.backup !== "");
    }
    /** The press and the coded adult have been read. Whoever uses this browser next has no need of them (roll-80 Q14 J01-5). */
    function forgetPress() {
      const url = new URL(window.location.href);
      const names = ["press", "adult", "nobody"].filter((name) => url.searchParams.has(name));
      if (!names.length) return;
      for (const name of names) url.searchParams.delete(name);
      try { window.history.replaceState(window.history.state, "", url); } catch { /* Only the address is left as it was. */ }
    }
    // Never revive a cached React tree.
    window.addEventListener("submit", submit);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", back);
    window.addEventListener("storage", changed);
    enter().catch(() => {
      if (gone) return;
      // Anything still on its way is too late: it must not open or clear this browser behind the retry screen.
      lockBrowser();
      // Someone who can't be checked must still be able to sign in again. Saved plans stay hidden and are kept, and a
      // sign-in as the same adult opens them. Not after a sign-out, whose clearing has to be seen to finish.
      const params = new URLSearchParams(window.location.search);
      if (unanswered && window.location.pathname === "/sign-in" && page === undefined && madeFor() === undefined &&
        !params.has("signed_out") && !saysStillSignedIn(window.location)) return show(null, { hidden: true });
      setState("blocked");
    }).finally(() => { if (!gone) void dropOldRecord(); });
    return () => {
      gone = true;
      cancel?.();
      lockBrowser();
      unwatch?.();
      askNow.current = undefined;
      for (const timer of timers) window.clearTimeout(timer);
      if (covers.size) document.documentElement.hidden = false;
      document.documentElement.removeAttribute("data-kw-away");
      document.removeEventListener("visibilitychange", drawAgain);
      draw.current = undefined;
      window.removeEventListener("submit", submit);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", back);
      window.removeEventListener("storage", changed);
    };
  }, [release]);

  if (state === "leaving") return checking;
  if (!choose && (state === "checking" || state === "ready")) {
    return <>
      <div style={{ display: offer ? "none" : "contents" }} {...{ inert: state === "checking" || !!offer || undefined, "data-kw-checking": state === "checking" || undefined }}>
        <Suspense fallback={checking}>
          {typeof window === "undefined" ? children : <CheckedAdult.Provider value={checked}><SignOutState.Provider value={signOut}>
            <PageCovered.Provider value={!!offer}><Page onReady={pageReady}>{children}</Page></PageCovered.Provider>
          </SignOutState.Provider></CheckedAdult.Provider>}
        </Suspense>
        {ending && <SessionEnding />}
      </div>
      {offer && <Blocked words={words} again={offer.again} kept={offer.kept} />}
    </>;
  }
  if (state === "blocked") return <Blocked words={words} />;
  return <Suspense fallback={checking}>
    <BrowserPrompt choose={choose} words={words} />
  </Suspense>;
}

/** Shown only when the server says this sign-in stops and the words are approved (lib/household/browser-session.ts). */
function SessionEnding() {
  return <p role="alert" style={{ position: "fixed", insetInline: 0, bottom: 0, zIndex: 50, margin: 0, padding: "12px 20px", textAlign: "center", background: "var(--ink)", color: "var(--paper)" }}>
    Your sign-in may end soon. Save or write down anything you want to keep now.
  </p>;
}

/** Only ever drawn in the browser. It replaces the whole page, or covers one that is kept, so it must repeat that a sign-out failed. */
export function Blocked({ words = {}, again = () => window.location.reload(), kept = false }: { words?: GateWords; again?: () => void; kept?: boolean } = {}) {
  const failed = saysStillSignedIn(window.location);
  return <main className="section"><div className="container narrow">
    <h1>Saved choices are unavailable</h1>
    <StillSignedIn />
    {/* "Please try again" means the sign-out, so that button comes first then. */}
    {failed && <SignOutEverywhere kind="primary" />}
    <p>We couldn’t check this browser or finish clearing it. Try again before using saved choices here.</p>
    {kept && words.kept && <p>{words.kept}</p>}
    <button className={`button ${failed ? "button-secondary" : "button-primary"}`} onClick={() => again()}>{words.again ?? "Try again"}</button>
    {words.local && <p>{words.local}</p>}
    <form action="/auth/sign-out" method="post">
      {/* There is no way to download a copy from here, so the button says when signing out clears this browser. */}
      {signOutClears() && <ClearsField />}
      <button className="button button-secondary" type="submit">{signOutClears() ? "Sign out and clear saved choices" : "Sign out"}</button>
    </form>
    {!failed && <SignOutEverywhere kind="secondary" />}
  </div></main>;
}
/** The submit listener above adds whose it is. Without a name the server refuses, and its account page has the button too. */
function SignOutEverywhere({ kind }: { kind: "primary" | "secondary" }) {
  return <form action="/auth/sign-out-everywhere" method="post"><button className={`button button-${kind}`} type="submit">Sign out everywhere</button></form>;
}
