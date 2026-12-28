"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { latestDay, migrateProgress, progressFor } from "../../lib/first-phone/progress";
import { AGE_BAND_LABELS, DEVICES } from "../../lib/household/catalogue";
import { AGREEMENT_DAYS } from "../../lib/household/plan";
import { addDays, firstMap, markDone, type HouseholdMap } from "../../lib/household/state";
import { MEMBER_CHANGE_EVENT, readBackup } from "../../lib/member/browser";
import { answersBelong } from "../../lib/member/first-phone";
import type { MemberBackup } from "../../lib/member/state";
import type { MemberSchema } from "../../lib/member/types";
import { CONVERSATION_STAGES, isTicked } from "../FirstPhoneWalkthrough";
import { formatDay } from "./parts";
import styles from "./household.module.css";

const agreement = CONVERSATION_STAGES.find(stage => stage.id === "agreement")!;
const phones = { iphone: "iphone", android: "android-phone" } as const;

/** Only the active numbered plan for this phone can supply a dated agreement. Print-only edits stay on paper. */
export function firstPhoneStart({ choices, progress }: MemberBackup, keys: string[], today: string, belongs: typeof answersBelong = answersBelong) {
  if (!choices) return null;
  const { ageBand, childPhone, parentPhone } = choices;
  const plans = progress.version === 3 ? progress : migrateProgress(progress, childPhone);
  const active = progressFor(plans, childPhone);
  const steps = keys.filter(k => !k.startsWith("today:") || k.startsWith(`today:${childPhone}-`));
  // Another child's finished agreement never goes with these answers (R38 J01-1).
  const finished = belongs(plans, choices) && steps.some(k => k.startsWith("agreement:")) && steps.every(k => isTicked(active, k))
    ? latestDay(active, steps) : null;
  return {
    ageBand, phone: phones[childPhone], parent: parentPhone === "none" ? null : phones[parentPhone],
    child: plans.child, finished: finished && finished <= today ? finished : null,
  };
}

type Start = NonNullable<ReturnType<typeof firstPhoneStart>>;

export function mapFromPhone(start: Start, today: string): HouseholdMap {
  const map = firstMap(start.ageBand, [start.phone], null, today);
  if (start.parent) map.people[0].devices = [start.parent];
  return start.finished ? markDone(map, `agreement:${map.people[1].id}`, 1, start.finished) : map;
}

/** Reuse the fixed walkthrough lines. The member record holds only a dated mark. */
export function AgreementLines() {
  return <div>{agreement.tasks.map(task => <p className={styles.line} key={task.id}>{task.title}</p>)}</div>;
}

/**
 * The bridge from the free first-phone plan into the household. It shows only this adult's own choices: the sample
 * from the member example page ("Partner checked Downtime on 1 December") read as their own record here, so it went.
 */
export function FirstPhoneStart({ schema, today, onDone }: {
  schema: MemberSchema; today: string; onDone: (map: HouseholdMap) => void;
}) {
  const [start, setStart] = useState<Start | null>(null);
  useEffect(() => {
    function load() {
      try { setStart(firstPhoneStart(readBackup(schema), schema.phoneStepKeys, today)); }
      catch { setStart(null); }
    }
    load();
    window.addEventListener("storage", load);
    window.addEventListener(MEMBER_CHANGE_EVENT, load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener(MEMBER_CHANGE_EVENT, load);
    };
  }, [schema, today]);
  if (!start) return null;
  return <section className={styles.glass} aria-labelledby="phone-start">
    <h2 id="phone-start" className={styles.h2}>Start with your free first-phone plan</h2>
    <div className={styles.fields}>
      <div>
        <h3 className={styles.h3}>What you’ll add</h3>
        <p>Child aged {AGE_BAND_LABELS[start.ageBand]} · {DEVICES[start.phone]}{start.parent && ` · Your phone: ${DEVICES[start.parent]}`}.
          We’ll add a phone settings check for you to do together.</p>
        {start.finished ? <>
          <p>Child {start.child}’s agreement from the walkthrough completed on {formatDay(start.finished)}.
            {" "}Look again on {formatDay(addDays(start.finished, AGREEMENT_DAYS))}.</p>
          <details>
            <summary>See the agreement you’ll add</summary>
            <AgreementLines />
          </details>
        </> : <p>Want to include your agreement? <Link prefetch={false} href="/library/first-phone">Finish the walkthrough</Link> first.</p>}
        <p>Apps, print-only changes and completed device checks won’t be copied. You can also start from scratch below.</p>
      </div>
    </div>
    <button type="button" className={`button button-primary ${styles.button}`} onClick={() => onDone(mapFromPhone(start, today))}>
      {start.finished ? "Add these choices and our agreement to my plan" : "Add these choices to my plan"}
    </button>
  </section>;
}
