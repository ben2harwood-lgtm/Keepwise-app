"use client";
/**
 * The body of /library/household (app/library/household/page.tsx), in one client component so a standalone view
 * (the carer brief, the shared rules for both homes, the large-type view) can hide the rest of the page, and the
 * yearly re-check sits in its own fold. Reads and sends nothing itself.
 */
import React, { type ComponentProps } from "react";
import { HouseholdApp } from "./HouseholdApp";
import { SoloProvider } from "./Fold";
import { approved } from "../../lib/household/copy";
import { HouseholdWithSlices } from "../../features/household-data/ui/household-with-slices";
import { YearlyRecheckCard } from "../recheck/YearlyRecheckCard";
import type { ChangedPage } from "../../lib/recheck/bundle";
import type { RecheckEmail } from "../../lib/recheck/load";
import type { MemberSchema } from "../../lib/member/types";
import styles from "./household.module.css";

type Slices = ComponentProps<typeof HouseholdWithSlices>;

/** Everything HouseholdWithSlices takes apart from the schema (facts, courses, tools and any later prop) passes through. */
export function HouseholdPageBody({ baseSchema, syncOn, syncPaused, corrections, childCard, recheck, ...saved }: {
  baseSchema: MemberSchema; syncOn: boolean; syncPaused: boolean; corrections: boolean; childCard: boolean;
  recheck: { changed: ChangedPage[]; email: RecheckEmail | null } | null;
} & Omit<Slices, "schema">) {
  return <SoloProvider>{(solo) => <>
    <HouseholdApp baseSchema={baseSchema} syncOn={syncOn} syncPaused={syncPaused} corrections={corrections} childCard={childCard} />
    <div className={styles.soloHidden} hidden={solo}>
      {recheck && <YearlyRecheckCard baseSchema={baseSchema} changed={recheck.changed} email={recheck.email} folded={approved("household-page")} />}
      <h2 style={{ marginTop: "var(--kw-space-8)" }}>Everything else saved in this browser</h2>
      <HouseholdWithSlices {...saved} schema={baseSchema} />
    </div>
  </>}</SoloProvider>;
}
