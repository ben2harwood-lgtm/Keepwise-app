"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { guestActions, preparePlan, readPlan, type Choice, type CircleState } from "../../lib/circle/plan";

type Props = { payer: boolean; callAction: (request: unknown) => Promise<CircleState> };
const primary = "button button-primary";
const secondary = "button button-secondary";

function MyActions({ actions }: { actions: string[] }) {
  return <>
    <h2>My actions</h2>
    <p>Ticks disappear when you leave this page. The other adult cannot see them.</p>
    {actions.map(action => <p key={action}><label>
      <input type="checkbox" style={{ width: "auto" }} /> {action}
    </label></p>)}
  </>;
}

export function Circle({ payer, callAction }: Props) {
  const [state, setState] = useState<CircleState>();
  const [link, setLink] = useState("");
  const [offer, setOffer] = useState<Choice[]>([]);
  const [visible, setVisible] = useState<Choice[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const invitation = useRef<{ token: string; key: string } | null>(null);
  const sequence = useRef(0);
  const mutating = useRef(false);

  const active = useRef<string>();

  const run = useCallback(async (request: { action: string; [key: string]: unknown }, key?: string) => {
    // A refresh cannot recover an invite's one-use token, so it must not supersede a mutation.
    if (mutating.current) return;
    mutating.current = request.action !== "state";
    const current = ++sequence.current;
    setBusy(true);
    setNotice("");
    try {
      const next = await callAction(request);
      if (current !== sequence.current) return;
      if (next.status === "denied" || next.status === "unavailable") {
        setNotice("This request could not be completed. Check your login and link, then try again.");
        setState(undefined);
        setLink("");
        return;
      }
      if (next.status === "pending" && next.token && key) {
        setLink(window.location.origin + window.location.pathname + "#" + next.token + "." + key);
      } else if (next.status !== "pending") setLink("");
      const previous = active.current;
      active.current = "id" in next ? next.id : undefined;
      setState(next);
      if (next.status === "guest") {
        if (previous === next.id && invitation.current?.key) return;
        setOffer([]);
        setVisible([]);
        try {
          const choices = await readPlan(next.sealed, invitation.current?.key ?? "");
          if (current === sequence.current) setOffer(choices);
        } catch {
          if (current === sequence.current) setNotice("Reopen the original link to see actions. You can still leave here.");
        }
      } else if (next.status === "none" && (previous || "id" in request)) {
        invitation.current = null;
        setVisible([]);
        setOffer([]);
        setNotice("id" in request ? "The link and plan are gone. Both accounts remain."
          : "Sharing has ended. Your account remains.");
      }
    } catch {
      if (current !== sequence.current) return;
      setState(undefined);
      setLink("");
      setNotice("Unable to load the plan. Try again.");
    } finally {
      if (current === sequence.current) {
        mutating.current = false;
        setBusy(false);
      }
    }
  }, [callAction]);

  useEffect(() => {
    const fragment = window.location.hash;
    if (fragment) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
      const parsed = /^#([A-Za-z0-9_-]{43})\.([A-Za-z0-9+/]{43}=)$/.exec(fragment);
      if (parsed) invitation.current = { token: parsed[1], key: parsed[2] };
    }
    void run({ action: "state" });
    // Revalidate open views after switching tabs or restoring a page from browser history.
    const refresh = () => { void run({ action: "state" }); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(() => {
      if (active.current && !document.hidden) refresh();
    }, 60_000);
    const restored = (event: PageTransitionEvent) => { if (event.persisted) refresh(); };
    window.addEventListener("pageshow", restored);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", restored);
    };
  }, [run]);

  const invite = invitation.current;
  const status = state?.status;
  return <main className="container narrow">
    <p className="eyebrow">Internal test · Circle</p>
    <h1 className="page-title">Family plan</h1>
    <p>Two adults in separate households. Each sees their own actions. Either can end the plan.</p>
    <p className="memo">The plan ends when the paid period ends. Your free login stays. If a plan no longer appears, the link may have expired or either adult may have ended sharing.</p>
    <p role="status">{notice || (busy ? "Updating…" : "")}</p>
    {status === "none" && invite && <form onSubmit={event => {
      event.preventDefault();
      void run({ action: "accept", token: invite.token, consent: true });
    }}>
      <h2>Join by personal link</h2>
      <p>Confirm who shared this link with you first. Joining links your adult account to theirs.
        They see that someone joined. Keep the link to reopen your actions. You can leave and delete the plan at any time.</p>
      <label><input type="checkbox" required style={{ width: "auto" }} /> I’m an adult and agree to join this plan.</label>
      <p><button className={primary} disabled={busy}>Join plan</button></p>
    </form>}
    {status === "none" && !invite && payer && <form onSubmit={async event => {
      event.preventDefault();
      const choices = new FormData(event.currentTarget).getAll("assign") as Choice[];
      if (!choices.length) return setNotice("Choose at least one action.");
      try {
        const plan = await preparePlan(choices);
        await run({ action: "invite", sealed: plan.sealed, consent: true }, plan.key);
      } catch { setNotice("Could not encrypt your choices. Try again."); }
    }}>
      <h2>Invite one other adult</h2>
      <p>Choose actions to offer them.</p>
      {Object.entries(guestActions).map(([id, label]) => <p key={id}><label>
        <input type="checkbox" name="assign" value={id} style={{ width: "auto" }} /> {label}
      </label></p>)}
      <label><input type="checkbox" required style={{ width: "auto" }} /> I’m an adult and agree to share this plan.</label>
      <p><button className={primary} disabled={busy}>Create personal link</button></p>
    </form>}
    {status === "none" && !invite && !payer && <p>No shared plan. Open a personal link to join.</p>}
    {status === "pending" && (link ? <>
      <p>Send the link yourself to one adult you trust. The first invited tester to join uses it up. It expires in 24 hours. Cancel it if sent to the wrong person.</p>
      <label>Personal link<input readOnly value={link} onFocus={e => e.target.select()} /></label>
      <p><button className={primary} onClick={async () => {
        try { await navigator.clipboard.writeText(link); setNotice("Link copied."); }
        catch { setNotice("Select the link and copy it manually."); }
      }}>Copy link</button></p>
    </> : <p>Waiting for the other adult. To replace a lost link, cancel it first.</p>)}
    {status === "owner" && <MyActions actions={["Choose a time to talk together.", "Agree how you’ll recognise a genuine call."]} />}
    {state?.status === "guest" && <>
      <h2>Your shared data</h2>
      <p>Your account is linked as the other adult. Removing yourself deletes the link and encrypted actions for both adults.
        For login details and account deletion, visit <a href="/account">your account</a>.</p>
      <details><summary>View my Circle record</summary>
        <p>Plan reference <code style={{ overflowWrap: "anywhere" }}>{state.id}</code></p>
        <p>Your role is invited adult. Your account reference links you to this plan.
          The service uses the payer’s membership dates to check access. No ticks are sent.</p>
      </details>
      {!!offer.length && <>
        <p>Choose which of your assigned actions to show here.</p>
        {offer.map(id => <p key={id}><label>
          <input type="checkbox" style={{ width: "auto" }} checked={visible.includes(id)}
            onChange={e => setVisible(e.target.checked ? [...visible, id] : visible.filter(k => k !== id))} /> Show “{guestActions[id]}”
        </label></p>)}
        {visible.length > 0 && <MyActions actions={visible.map(k => guestActions[k])} />}
      </>}
    </>}
    {state && "id" in state && <p><button className={secondary} disabled={busy}
      onClick={() => void run({ action: "remove", id: state.id })}>
      {status === "guest" ? "Remove me" : status === "pending" ? "Cancel link" : "Remove other adult"}
    </button></p>}
    <p><button className={secondary} disabled={busy} onClick={() => void run({ action: "state" })}>Refresh plan</button></p>
  </main>;
}
