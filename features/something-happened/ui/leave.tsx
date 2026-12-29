"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import { EarlyLeave } from "../../../components/free-tools/EarlyLeave";
import { toHelp } from "../../../components/free-tools/leave";
import { LeavePage } from "../../../components/free-tools/LeavePage";
import { HOME_ABUSE_HELP } from "../../../lib/safety/home-abuse-help";
import styles from "./leave.module.css";

/**
 * The same quick exit as on /emergency, on the first page and all six problems. app/library/layout.tsx puts it above the
 * page, outside the sign-in check, whose words can't be pressed or reached by keyboard until it finishes (Astra roll-61
 * Q03 J01-1). So it works from the first moment, and still does if the check fails or the sign-in ends. It shows nothing
 * of the page. The layout stays while the reader moves around the library, so it looks at the address itself.
 */
export function LeaveNow({ path }: { path: string }) {
  const here = usePathname()?.replace(/\/$/, "") === path;
  useEffect(() => {
    if (!here) return;
    // First, so Next's own links leave it to this. The links are all over the page, most of them outside this component.
    document.addEventListener("click", toHelp, true);
    return () => document.removeEventListener("click", toHelp, true);
  }, [here]);
  if (!here) return null;
  return <>
    <EarlyLeave path={path} help />
    <p className={`${styles.leave} no-print`}><LeavePage className="button button-dark">{HOME_ABUSE_HELP.LEAVE}</LeavePage></p>
  </>;
}
