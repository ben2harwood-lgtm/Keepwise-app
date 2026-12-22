"use client";

import React, { useEffect, useRef, useState, type FormEventHandler } from "react";
import type { plusCopy } from "../../lib/plus-interest";
import type { registerInterest, withdrawInterest } from "./plus-actions";

// The page passes the server actions in. Importing them here would compile a second
// copy of the claims register into the client-action bundle and break the Worker budget.
type Actions = { register: typeof registerInterest; withdraw: typeof withdrawInterest };

type Copy = typeof plusCopy;
type Withdrawal = Pick<Copy, "withdraw" | "withdrawn" | "error">;

export function PlusForm({ copy, onSubmit, busy }: {
  copy: Copy; onSubmit: FormEventHandler<HTMLFormElement>; busy: boolean;
}) {
  const email = useRef<HTMLInputElement>(null);
  // The form replaces the age confirmation button after an explicit choice.
  useEffect(() => { email.current?.focus(); }, []);
  return (
    <form onSubmit={onSubmit} method="post" className="grid gap-4">
      <input type="hidden" name="adult" value={copy.adult} />
      <label htmlFor="plus-email">{copy.address}</label>
      <input id="plus-email" ref={email} type="email" name="email" required maxLength={254} autoComplete="email"
        className="w-full min-w-0 rounded-lg border border-kw-border-strong bg-kw-surface p-3 text-base text-kw-text" />
      <label htmlFor="plus-consent">
        <input id="plus-consent" type="checkbox" name="consent" required value={copy.consent} /> {copy.consent}
      </label>
      <p>{copy.terms}</p>
      <button className="button button-secondary whitespace-normal" disabled={busy} type="submit">{copy.submit}</button>
    </form>
  );
}

export function PlusInterest({ copy, withdrawal, actions }: { copy?: Copy; withdrawal: Withdrawal; actions: Actions }) {
  const withdraw = useRef<HTMLButtonElement>(null);
  const [adult, setAdult] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // A private bookmark, with no address in it. Fragments stay out of HTTP requests.
  useEffect(() => {
    const readReceipt = () => setToken(/^#plus-withdraw=([a-f0-9]{64})$/.exec(location.hash)?.[1] ?? "");
    readReceipt();
    window.addEventListener("hashchange", readReceipt);
    return () => window.removeEventListener("hashchange", readReceipt);
  }, []);

  useEffect(() => { if (token) withdraw.current?.focus(); }, [token]);

  async function submit(form?: FormData) {
    setBusy(true);
    setMessage("");
    try {
      if (form && copy) {
        const receipt = await actions.register(form);
        if (!receipt) throw new Error();
        setToken(receipt);
        history.replaceState(history.state, "", `#plus-withdraw=${receipt}`);
        setMessage(copy.receipt);
      } else {
        if (!await actions.withdraw(token)) throw new Error();
        setToken("");
        setAdult(false);
        history.replaceState(history.state, "", location.pathname);
        setMessage(withdrawal.withdrawn);
      }
    } catch {
      setMessage(withdrawal.error);
    } finally {
      setBusy(false);
    }
  }

  if (!copy && !token && !message) return null;
  return (
    <div className="mt-5">
      <p role="status">{message}</p>
      {token ? (
        <button ref={withdraw} type="button" className="button button-secondary whitespace-normal" disabled={busy}
          onClick={() => submit()}>{withdrawal.withdraw}</button>
      ) : copy && (adult ? (
        <PlusForm copy={copy} busy={busy} onSubmit={event => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }} />
      ) : (
        <button type="button" className="button button-secondary whitespace-normal py-3" onClick={() => setAdult(true)}>{copy.adult}</button>
      ))}
    </div>
  );
}
