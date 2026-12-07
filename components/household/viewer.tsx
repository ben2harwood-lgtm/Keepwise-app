"use client";
/** Which person on the map is looking at it (household sharing). null means the "you" entry, as on an unshared map. */
import React, { createContext, useContext } from "react";
import { isViewer, personLabel, personPhrase, type HouseholdMap, type Person, type PersonId } from "../../lib/household/state";

const ViewerContext = createContext<PersonId | null>(null);
export const ViewerProvider = ({ viewer, children }: { viewer: PersonId | null; children: React.ReactNode }) =>
  <ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider>;

export function useViewer(map: HouseholdMap) {
  const viewer = useContext(ViewerContext);
  return {
    viewer,
    label: (person: Person) => personLabel(map, person, viewer),
    phrase: (person: Person) => personPhrase(map, person, viewer),
    me: (person: Person) => isViewer(map, person, viewer),
  };
}
