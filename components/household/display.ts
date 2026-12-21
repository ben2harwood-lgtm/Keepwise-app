"use client";
import { useEffect, useState } from "react";
import { todayLocal } from "../../lib/first-phone/progress";
import { MARKS_SLICE, SLICE, joinHousehold, readHouseholdMap, readHouseholdMarks, viewerStands } from "../../lib/household/state";
import type { useMember } from "../../lib/member/browser";
import type { useSharingHere } from "../../lib/sync/viewer";

/** The only two outcomes that permit plan or first-run content are map and empty. */
export function householdDisplay(member: Pick<ReturnType<typeof useMember>, "state" | "ready" | "readError">,
  here: ReturnType<typeof useSharingHere>) {
  if (!member.ready) return { view: "checking" } as const;
  if (member.readError || member.state.version !== 2) return { view: "error" } as const;
  if (!here.loaded || here.unknown) return { view: "checking" } as const;
  if (here.starting) return { view: "starting" } as const;
  if (here.cleared) return { view: "cleared" } as const;
  if (here.waiting) return { view: "waiting" } as const;
  const { slices } = member.state;
  const stored = readHouseholdMap(slices[SLICE]);
  const marks = readHouseholdMarks(slices[MARKS_SLICE]);
  if ((slices[MARKS_SLICE] !== undefined && !marks) || (!stored && (slices[SLICE] !== undefined || marks))) {
    return { view: "error" } as const;
  }
  if (!stored) return { view: here.shared || here.unchosen ? "cleared" : "empty" } as const;
  if (here.unchosen || !viewerStands(stored, here.viewer)) {
    return { view: "choose", adults: stored.people.filter(p => p.role === "adult" || p.role === "older") } as const;
  }
  return { view: "map", map: joinHousehold(stored, marks), viewer: here.viewer } as const;
}

export function useLocalDay() {
  const [day, setDay] = useState(todayLocal);
  useEffect(() => {
    let timer: number;
    function refresh() {
      setDay(todayLocal());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, Math.max(1, midnight.getTime() - Date.now()));
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return day;
}
