"use client";
/**
 * The body of /library/household (app/library/household/page.tsx), in one client component so a standalone view
 * (the carer brief, the shared rules for both homes, the large-type view) can hide the rest of the page. The yearly
 * re-check is part of the family check-in (one date), so it has no card of its own here. Reads and sends nothing itself.
 *
 * HouseholdApp's props pass straight through as `app`. The re-check card lines are left out (PR 416, one date).
 */
import React, { type ComponentProps } from "react";
import { HouseholdApp } from "./HouseholdApp";
import { SoloProvider } from "./Fold";
import { HouseholdWithSlices } from "../../features/household-data/ui/household-with-slices";
import styles from "./household.module.css";

type Slices = ComponentProps<typeof HouseholdWithSlices>;

/** HouseholdApp's props as `app`; everything HouseholdWithSlices takes apart from the schema (facts, courses, tools and any later prop) passes through. */
export function HouseholdPageBody({ app, ...saved }: {
  app: ComponentProps<typeof HouseholdApp>;
} & Omit<Slices, "schema">) {
  return <SoloProvider>{(solo) => <>
    <HouseholdApp {...app} />
    <div className={styles.soloHidden} hidden={solo}>
      <h2 style={{ marginTop: "var(--kw-space-8)" }}>Everything else saved in this browser</h2>
      <HouseholdWithSlices {...saved} schema={app.baseSchema} />
    </div>
  </>}</SoloProvider>;
}
