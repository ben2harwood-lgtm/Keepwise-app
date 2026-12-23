"use client";
/** Which person on the map is looking at it (household sharing). null means the "you" entry, as on an unshared map. */
import React, { createContext, useContext } from "react";
import { isViewer, personLabel, personPhrase, type HouseholdMap, type Person, type PersonId } from "../../lib/household/state";

/** What the page around the map can offer: whether sharing is switched on here, and which linked pages are served. */
export interface PageFlags {
  /** Household sharing is switched on for this site (the Sharing page is served). */
  syncOn: boolean;
  /** This browser is sharing the plan now, so saved changes are sent (end-to-end encrypted) to the shared plan. */
  shared: boolean;
  /** Sharing isn't on for the site, but this browser still holds sharing keys: changes made now may be sent if it comes back. */
  pausedHere?: boolean;
  /** Sharing is on but we couldn't read whether this browser shares: never promise local-only. */
  unknownHere?: boolean;
  /** This browser still shares, but the plan was cleared here: nothing is merged or sent until sharing stops here. */
  clearedHere?: boolean;
  /** The public correction log (/trust/corrections) is served, so it can be linked. */
  corrections: boolean;
  /**
   * The child's card may be shown: preview site or LAUNCH_ALL only, until the safeguarding review (G2), KW152 and
   * testing with children (lib/household/kids.ts). There is no child route or account (spec §2).
   */
  childCard?: boolean;
}
const NO_FLAGS: PageFlags = { syncOn: false, shared: false, corrections: false };

const ViewerContext = createContext<PersonId | null>(null);
const FlagsContext = createContext<PageFlags>(NO_FLAGS);
export const ViewerProvider = ({ viewer, flags = NO_FLAGS, children }: { viewer: PersonId | null; flags?: PageFlags; children: React.ReactNode }) =>
  <FlagsContext.Provider value={flags}><ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider></FlagsContext.Provider>;

export const usePageFlags = () => useContext(FlagsContext);

export function useViewer(map: HouseholdMap) {
  const viewer = useContext(ViewerContext);
  return {
    viewer,
    label: (person: Person) => personLabel(map, person, viewer),
    phrase: (person: Person) => personPhrase(map, person, viewer),
    me: (person: Person) => isViewer(map, person, viewer),
  };
}
