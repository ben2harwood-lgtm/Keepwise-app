"use client";

import React, { useMemo } from "react";
import NextLink from "next/link";
import { formatDay } from "../../../lib/first-phone/assemble";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { PLAN_SLICE, currentPlan } from "../from-map";
import type { PlanStep } from "../plan";
import { nextForFamily } from "../progress";
import { rules } from "../rules";
import styles from "./next-line.module.css";

export function NextLineView({ step, index, today }: { step: PlanStep; index: number; today: string }) {
  const late = step.when === "by" && step.day < today;
  // Away from the plan's own notice, a draft start date has to say it isn't certain.
  const title = step.id === "start" ? step.calendarTitle ?? step.title : step.title;
  return <section className={`kw-glass ${styles.line}`} aria-labelledby="age-plan-next">
    <h2 id="age-plan-next">Social media at 16</h2>
    <p>Next: <NextLink href={`/library/x/${PLAN_SLICE}#child-${index + 1}`}>{title}</NextLink>
      {late ? ". Still worth doing." : `, ${step.when !== "planned" ? step.when : title === step.title ? "planned for" : "on"} ${formatDay(step.day)}`}</p>
  </section>;
}

/** The way back to a started plan from the dashboard. Nothing until a parent has chosen an age. */
export default function PlanNextLine({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, readError } = useMember(schema);
  if (!ready || readError || state.version !== 2) return null;
  const today = todayLocal();
  const next = nextForFamily(currentPlan(state.slices), today, rules);
  return next ? <NextLineView {...next} today={today} /> : null;
}
