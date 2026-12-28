"use client";

import { useMemo, type CSSProperties } from "react";
import { AI_TOOLS, DEVICES, type AiToolId, type DeviceId } from "../../lib/household/catalogue";
import { SLICE, readHouseholdMap } from "../../lib/household/state";
import { useMember } from "../../lib/member/browser";
import type { MemberState } from "../../lib/member/state";
import type { MemberSchema } from "../../lib/member/types";
import { sliceReaders } from "../_shell/generated-state";

/** What the children on the family map use, in the catalogue's order. Null until a map with a child on it is read. */
export interface ChildrenUse {
  ai: AiToolId[];
  devices: DeviceId[];
}

export function childrenUse(state: MemberState): ChildrenUse | null {
  const map = state.version === 2 ? readHouseholdMap(state.slices[SLICE]) : null;
  const children = map?.people.filter(({ role }) => role === "child") ?? [];
  if (!children.length) return null;
  const used = <T extends string>(all: object, pick: (child: typeof children[number]) => T[]) =>
    (Object.keys(all) as T[]).filter((id) => children.some((child) => pick(child).includes(id)));
  return {
    ai: used<AiToolId>(AI_TOOLS, ({ ai }) => ai),
    devices: used<DeviceId>(DEVICES, ({ devices }) => devices),
  };
}

/** Reads the map saved in this browser. It never writes to it or sends it anywhere. */
export function useChildrenUse(baseSchema: MemberSchema) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, readError } = useMember(schema);
  const use = useMemo(() => childrenUse(state), [state]);
  return { ready, readError, use };
}

/** Matching entries first, otherwise in the order given. */
export const firstMatching = <T>(items: readonly T[], match: (item: T) => boolean): T[] =>
  [...items.filter(match), ...items.filter((item) => !match(item))];

/** Where an entry sits without the household map, for the printed copy (fact-guide.module.css). */
export const usualOrder = (index: number) => ({ "--usual": index }) as CSSProperties;
