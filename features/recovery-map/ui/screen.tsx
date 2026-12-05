"use client";

import React, { useMemo, useState } from "react";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { example } from "../logic/example";
import { emptyMap, readSlice, type RecoveryMap } from "../state";
import { AccessMap, RecoveryRoutes } from "./editors";
import { LossResults } from "./results";
import styles from "./screen.module.css";

export type LocationSource = { label: string; url: string; checked: string };
export type ChangeMap = (modify: (map: RecoveryMap) => RecoveryMap) => void;

export function RecoveryMapScreen({ schema, locationSources }: { schema: MemberSchema; locationSources: LocationSource[] }) {
  const memberSchema = useMemo(() => ({ ...schema, sliceReaders }), [schema]);
  const { ready, state, message, update } = useMember(memberSchema);
  const [sample, setSample] = useState<RecoveryMap | null>(null);
  const saved = state.version === 2 ? state.slices["recovery-map"] : undefined;
  const map = sample ?? readSlice(saved) ?? emptyMap;

  const change: ChangeMap = (modify) => {
    if (sample) {
      setSample((current) => current && (readSlice(modify(current)) ?? current));
      return;
    }
    update((current) => {
      if (current.version !== 2) throw new Error("Map storage unavailable");
      const next = modify(readSlice(current.slices["recovery-map"]) ?? emptyMap);
      if (!readSlice(next)) throw new Error("Invalid map");
      const slices = { ...current.slices };
      if (Object.keys(next.startingPoints).length || next.routes.length || next.access.length) {
        slices["recovery-map"] = next;
      } else {
        delete slices["recovery-map"];
      }
      return { ...current, slices };
    });
  };

  return <div className={styles.screen}>
    <p>Use categories and roles only. Map entries are saved in this browser. Simulations are temporary.</p>
    <button type="button" disabled={!ready} onClick={() => setSample(sample ? null : example)}>
      {sample ? "Return to my map" : "Try a fictional map"}
    </button>
    <p role="status">{sample ? "Fictional example. Edits here are temporary." : message}</p>
    {ready && <div className={styles.sections} key={sample ? "example" : "own"}>
      <RecoveryRoutes map={map} change={change} />
      <LossResults map={map} />
      <AccessMap map={map} change={change} locationSources={locationSources} />
    </div>}
  </div>;
}
