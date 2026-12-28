"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { oneOf } from "../../../contracts/primitives";
import { readMember, updateMember } from "../../../lib/member/browser";
import { afterSave, settle, type Saving } from "../../../lib/member/saving";
import type { MemberState } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { sliceReaders } from "../../_shell/generated-state";
import { pounds } from "../logic/cost";
import { mergeCommitmentEdit } from "../logic/edit";
import { cancellationRoutes } from "../sources";
import { exitStages, maxCommitments, readSlice, sliceKey, type Commitment } from "../state";
import { billerLabels, categoryLabels, CommitmentForm } from "./commitment-form";
import styles from "./lab.module.css";

const stageLabels = {
  uncertain: "Uncertain",
  "route-found": "Route found",
  "request-made": "Request made",
  "confirmation-seen": "Confirmation seen",
} as const;

const stageDetails = {
  uncertain: "You still need to check the route or the outcome.",
  "route-found": "You found where to ask about cancelling.",
  "request-made": "You asked to cancel. Check the provider’s response and any charges still due.",
  "confirmation-seen": "You saw confirmation from the provider. Check the end date and whether any payments are still due.",
} as const;

const isStage = oneOf(exitStages);

function commitmentsOf(member: MemberState) {
  return member.version === 2 ? readSlice(member.slices[sliceKey])?.commitments ?? [] : [];
}

function RouteHelp({ billedBy }: { billedBy: Commitment["billedBy"] }) {
  if (billedBy === "unknown") return <p>Check who bills you before choosing a cancellation route.</p>;
  if (billedBy === "direct") return <p>Use the billing or support page of the company that bills you.</p>;
  const route = cancellationRoutes[billedBy];
  return <p>{route.scope}{" "}
    <a href={route.url} target="_blank" rel="noopener noreferrer">Cancellation help from {route.name} (opens in a new tab)</a>.
    {" "}Source consulted <time dateTime={route.consulted}>{route.consulted}</time>. This is not a test of your account.
  </p>;
}

// Keep the snapshot aligned with the uncontrolled form until a successful save.
function CommitmentEditor({ entry, onSave }: {
  entry: Commitment;
  onSave: (before: Commitment, edited: Commitment) => Commitment | null | Promise<Commitment | null>;
}) {
  const [before, setBefore] = useState(entry);
  const [revision, setRevision] = useState(0);
  return <CommitmentForm key={revision} entry={before} onSave={(edited) => {
    const kept = (saved: Commitment | null) => {
      if (!saved) return false;
      setBefore(saved);
      setRevision((value) => value + 1);
      return true;
    };
    const saving = onSave(before, edited);
    return saving instanceof Promise ? saving.then(kept) : kept(saving);
  }} />;
}

// Mount the editor when the disclosure opens, so it starts from the current record (another tab may have
// changed it while closed), then keep that snapshot for the three-way merge while the person edits.
function EditDisclosure({ entry, onSave }: {
  entry: Commitment;
  onSave: (before: Commitment, edited: Commitment) => Commitment | null | Promise<Commitment | null>;
}) {
  const [open, setOpen] = useState(false);
  return <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Edit commitment</summary>
    <p>Changing the category, biller, amount or billing interval resets progress to Uncertain. Changing only the follow-up date keeps progress.</p>
    {open && <CommitmentEditor entry={entry} onSave={onSave} />}
  </details>;
}

export function ExitChecklist({ schema }: { schema: MemberSchema }) {
  const memberSchema = useMemo(() => ({ ...schema, sliceReaders }), [schema]);
  const [entries, setEntries] = useState<Commitment[] | null>(null);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function load() {
      try {
        setEntries(commitmentsOf(readMember(memberSchema)));
        setMessage("");
      } catch {
        setEntries(null);
        setMessage("Saved choices could not be read. Use Household browser data to clear them or restore a valid download.");
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [memberSchema]);

  function save(change: (current: Commitment[]) => Commitment[]): Saving {
    return settle<MemberState, boolean>(() => updateMember(memberSchema, (member) => {
      if (member.version !== 2) throw new Error("Checklist storage is unavailable");
      const commitments = change(commitmentsOf(member));
      const slices = { ...member.slices };
      if (commitments.length) slices[sliceKey] = { commitments };
      else delete slices[sliceKey];
      return { ...member, slices };
    }), (saved) => {
      setEntries(commitmentsOf(saved));
      setMessage("Checklist updated in this browser.");
      return true;
    }, () => {
      setMessage("The checklist could not be updated. Reopen this page to see the saved list.");
      return false;
    });
  }

  function changeEntry(id: string, change: (entry: Commitment) => Commitment) {
    return save((current) => {
      if (!current.some((entry) => entry.id === id)) throw new Error("Commitment no longer exists");
      return current.map((entry) => entry.id === id ? change(entry) : entry);
    });
  }

  return <section aria-labelledby="exit-checklist" className={styles.panel}>
    <h2 id="exit-checklist" ref={heading} tabIndex={-1}>Subscription exit checklist</h2>
    <p>Use made-up amounts and dates. Entries stay in this browser and can appear in a household download.</p>
    <p>This list is saved in this browser for your account only and cleared when you sign out. Do not enter private or real subscription details.</p>
    <p>KeepWise does not access bank accounts, make purchases, contact billers or cancel subscriptions. Every status is your own report.</p>
    <p>Choose a follow-up date if you want one. It appears in the list for you to check when you return.</p>
    <p>Opening help leaves your progress as it is. Choose a status based on what you did or saw.</p>
    <p><a href="/library/household">Manage household browser data</a></p>
    <CommitmentForm disabled={entries === null || entries.length >= maxCommitments} onSave={(entry) => save((current) => [...current, entry])} />
    {entries?.length === maxCommitments && <p>The checklist is full. Remove an entry to add another.</p>}
    <p role="status">{message}</p>
    {entries?.length === 0 && <p>Your checklist is empty.</p>}
    {entries && entries.length > 0 && <ol role="list" className={styles.entries}>
      {entries.map((entry, index) => <li key={entry.id} className={styles.entry}>
        <h3>{index + 1}. {categoryLabels[entry.category]} subscription</h3>
        <p>Billed by {billerLabels[entry.billedBy]}. {entry.amount === null ? "Amount unknown" : `${pounds(entry.amount)} per bill`}.
          {" "}{entry.interval === "unknown" ? "Billing interval unknown." : `Billed every ${entry.interval}.`}</p>
        {entry.followUp && <p>Follow up on <time dateTime={entry.followUp}>{entry.followUp}</time>.</p>}
        <RouteHelp billedBy={entry.billedBy} />
        <label className={styles.statusControl}>Cancellation progress
          <select style={memberInput} value={entry.stage} aria-describedby={`stage-${entry.id}`} onChange={(event) => {
            const stage = event.target.value;
            if (isStage(stage)) changeEntry(entry.id, (current) => {
              if (current.category !== entry.category || current.billedBy !== entry.billedBy
                || current.amount !== entry.amount || current.interval !== entry.interval) {
                throw new Error("The billing details changed");
              }
              return { ...current, stage };
            });
          }}>
            {exitStages.map((stage) => <option key={stage} value={stage}>{stageLabels[stage]}</option>)}
          </select>
        </label>
        <p id={`stage-${entry.id}`}>{stageDetails[entry.stage]}</p>
        <EditDisclosure entry={entry} onSave={(before, edited) => {
          let merged: Commitment | null = null;
          return afterSave(changeEntry(entry.id, (current) => {
            merged = mergeCommitmentEdit(before, edited, current);
            return merged;
          }), (saved) => saved ? merged : null);
        }} />
        <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
          void afterSave(save((current) => current.filter((item) => item.id !== entry.id)), (saved) => { if (saved) heading.current?.focus(); });
        }}>Remove commitment</button>
      </li>)}
    </ol>}
  </section>;
}
