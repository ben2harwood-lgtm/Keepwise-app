"use client";

import React, { useMemo, useState } from "react";
import { useMember } from "../../../lib/member/browser";
import { afterSave } from "../../../lib/member/saving";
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
  const { ready, readError, state, message, update } = useMember(memberSchema);
  const [sample, setSample] = useState<RecoveryMap | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState("");
  const [cleared, setCleared] = useState(0);
  const saved = state.version === 2 ? state.slices["recovery-map"] : undefined;
  const map = sample ?? readSlice(saved) ?? emptyMap;

  const change: ChangeMap = (modify) => {
    setNotice("");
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

  const hasSaved = saved !== undefined;
  /** Removes only this tool's slice, under the household save lock, and says so only once it is stored. */
  const clear = () => {
    setConfirmClear(false);
    const saving = update((current) => {
      if (current.version !== 2) throw new Error("Map storage unavailable");
      const slices = { ...current.slices };
      delete slices["recovery-map"];
      return { ...current, slices };
    }, false);
    // A new key for the editors once removed, so no typed route or access detail stays in their fields (Astra roll-84 Q03 J01-1).
    void afterSave(saving, (ok) => { setNotice(ok ? "Your map was removed from this browser." : ""); if (ok) setCleared((n) => n + 1); });
  };

  return <div className={styles.screen}>
    <p>Use categories and roles only, never names, numbers or passwords. Map entries are saved in this browser and go into its household backup file only if you download one. Anyone who uses this browser profile can see them. Simulations are temporary.</p>
    <button type="button" disabled={!ready} onClick={() => { setNotice(""); setSample(sample ? null : example); }}>
      {sample ? "Return to my map" : "Try a fictional map"}
    </button>
    <p role="status">{sample ? "Fictional example. Edits here are temporary." : notice || message}</p>
    {ready && <div className={styles.sections} key={sample ? "example" : `own-${cleared}`}>
      <RecoveryRoutes map={map} change={change} />
      <LossResults map={map} />
      <AccessMap map={map} change={change} locationSources={locationSources} />
    </div>}
    {ready && !sample && !readError && hasSaved && <div className={styles.clear}>
      {confirmClear ? <p>
        Remove your whole map from this browser? This can’t be undone, unless you have a household backup file.{" "}
        <button type="button" onClick={clear}>Remove my map</button>{" "}
        <button type="button" onClick={() => setConfirmClear(false)}>Keep my map</button>
      </p> : <button type="button" onClick={() => setConfirmClear(true)}>Remove my map from this browser</button>}
    </div>}
  </div>;
}
