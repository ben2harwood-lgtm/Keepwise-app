"use client";

import { afterSave, type Saving } from "../../../lib/member/saving";
import React, { useId, useRef, useState, type FormEvent } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { parsePounds, poundDigits } from "../logic/cost";
import { billers, categories, intervals, readCommitment, type Commitment } from "../state";
import styles from "./lab.module.css";

export const categoryLabels = { game: "Gaming", video: "Video", audio: "Audio", other: "Other" } as const;
export const billerLabels = { unknown: "Unsure", apple: "Apple App Store", google: "Google Play", direct: "Provider or another seller" } as const;

export function CommitmentForm({ entry, disabled, onSave }: {
  entry?: Commitment;
  disabled?: boolean;
  onSave: (entry: Commitment) => Saving;
}) {
  const [error, setError] = useState("");
  const errorId = useId();
  // One save at a time: each press would make a new entry (Astra roll-20 Q03 J01-9).
  const saving = useRef(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const enteredAmount = String(values.get("amount") ?? "").trim();
    const amount = enteredAmount ? parsePounds(enteredAmount) : null;
    if (enteredAmount && amount === null) {
      setError("Enter an amount from £0 to £9,999.99 with up to two decimal places, or leave it blank.");
      form.querySelector<HTMLInputElement>('input[name="amount"]')?.focus();
      return;
    }
    const category = values.get("category");
    const billedBy = values.get("billedBy");
    const commitment = readCommitment({
      id: entry?.id ?? crypto.randomUUID(),
      category,
      billedBy,
      amount,
      interval: values.get("interval"),
      followUp: values.get("followUp") || null,
      stage: "uncertain",
    });
    if (!commitment) {
      setError("Check the choices and follow-up date before saving.");
      return;
    }
    setError("");
    const entered = () => JSON.stringify([...new FormData(form)]);
    const before = entered();
    saving.current = true;
    void afterSave(onSave(commitment), (saved) => {
      saving.current = false;
      // Anything changed since the press is the adult's next entry, and stays.
      if (saved && !entry && entered() === before) form.reset();
    });
  }

  const amount = entry?.amount == null ? "" : poundDigits(entry.amount);
  return <form onSubmit={submit}>
    <fieldset className={styles.group} disabled={disabled}>
      <legend>{entry ? "Edit commitment details" : "Add a fictional commitment"}</legend>
      <label>Category
        <select name="category" defaultValue={entry?.category ?? "game"} style={memberInput}>
          {categories.map((category) => <option key={category} value={category}>{categoryLabels[category]}</option>)}
        </select>
      </label>
      <label>Billed by
        <select name="billedBy" defaultValue={entry?.billedBy ?? "unknown"} style={memberInput}>
          {billers.map((biller) => <option key={biller} value={biller}>{billerLabels[biller]}</option>)}
        </select>
      </label>
      <label>Amount per bill (£, optional)
        <input name="amount" inputMode="decimal" maxLength={7} defaultValue={amount} style={memberInput}
          aria-describedby={error ? errorId : undefined} onChange={() => setError("")} />
      </label>
      <label>Billing interval
        <select name="interval" defaultValue={entry?.interval ?? "unknown"} style={memberInput}>
          {intervals.map((interval) => <option key={interval} value={interval}>{interval === "unknown" ? "Unsure" : `Every ${interval}`}</option>)}
        </select>
      </label>
      <label>Follow-up date (optional)
        <input name="followUp" type="date" min="0100-01-01" max="9999-12-31" defaultValue={entry?.followUp ?? ""} style={memberInput} />
      </label>
    </fieldset>
    {error && <p id={errorId} role="alert">{error}</p>}
    <button type="submit" className="button button-secondary" style={memberButton} disabled={disabled}>
      {entry ? "Save commitment details" : "Add commitment"}
    </button>
  </form>;
}
