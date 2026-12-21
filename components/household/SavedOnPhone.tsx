"use client";
/**
 * Store app only (A4): where the household plan lives, and a note while the phone has no connection.
 * Reads nothing from the plan and sends nothing. Sharing (G3-SYNC) keeps its own status line and timing.
 */
import React, { useEffect, useState } from "react";
import { useStoreApp } from "../useStoreApp";
import type { OfflinePlanCopy } from "../../lib/household/offline-copy";

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function SavedOnPhone({ copy, syncOn = false }: { copy: OfflinePlanCopy; syncOn?: boolean }) {
  const inApp = useStoreApp();
  const online = useOnline();
  if (!inApp || (!copy.chip && (online || !copy.offline))) return null;
  return <div className="no-print" data-kw-offline-plan="">
    {copy.chip && <p><span className="chip chip-green">{copy.chip}</span></p>}
    {!online && copy.offline && <p role="status">
      {copy.offline}{syncOn && copy.sync && <> {copy.sync}</>}
    </p>}
  </div>;
}
