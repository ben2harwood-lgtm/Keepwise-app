"use client";
/**
 * The body of /library/household (app/library/household/page.tsx), in one client component so a standalone view
 * (the carer brief, the shared rules for both homes, the large-type view) can hide the rest of the page, and the
 * yearly re-check sits in its own fold. Reads and sends nothing itself.
 *
 * Shaped to merge with PR 416 (one date, no yearly re-check card) and the sharing branch: HouseholdApp's props pass
 * straight through as `app`, so a change to them (the sharing site in place of syncOn and syncPaused) needs nothing
 * here, and everything about the re-check card sits on its own lines marked "re-check card", which PR 416 deletes.
 */
import React, { type ComponentProps } from "react";
import { HouseholdApp } from "./HouseholdApp";
import { SoloProvider } from "./Fold";
import { approved } from "../../lib/household/copy";
import { HouseholdWithSlices } from "../../features/household-data/ui/household-with-slices";
import { YearlyRecheckCard } from "../recheck/YearlyRecheckCard"; // re-check card
import type { ChangedPage } from "../../lib/recheck/bundle"; // re-check card
import type { RecheckEmail } from "../../lib/recheck/load"; // re-check card
import styles from "./household.module.css";

type Slices = ComponentProps<typeof HouseholdWithSlices>;
type Recheck = { changed: ChangedPage[]; email: RecheckEmail | null } | null; // re-check card

/** HouseholdApp's props as `app`; everything HouseholdWithSlices takes apart from the schema (facts, courses, tools and any later prop) passes through. */
export function HouseholdPageBody({ app, recheck = null, ...saved }: {
  app: ComponentProps<typeof HouseholdApp>;
  recheck?: Recheck; // re-check card
} & Omit<Slices, "schema">) {
  return <SoloProvider>{(solo) => <>
    <HouseholdApp {...app} />
    <div className={styles.soloHidden} hidden={solo}>
      {recheck && <YearlyRecheckCard baseSchema={app.baseSchema} changed={recheck.changed} email={recheck.email} folded={approved("household-page")} />}
      <h2 style={{ marginTop: "var(--kw-space-8)" }}>Everything else saved in this browser</h2>
      <HouseholdWithSlices {...saved} schema={app.baseSchema} />
    </div>
  </>}</SoloProvider>;
}
