"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { printLabel } from "@/lib/files/output";

/**
 * The words inside a print button. In the Android app, on pages the household lock protects, print is off and the
 * same button saves the page as a PDF instead (printPage), so it shows the app's own label for that.
 */
export function PrintLabel({ children }: { children: string }) {
  const [label, setLabel] = useState(children);
  const pathname = usePathname(); // A control kept across a change of page asks about the new page (J01-15).
  useEffect(() => {
    let live = true;
    setLabel(children);
    void printLabel(children).then((next) => { if (live) setLabel(next); });
    return () => { live = false; };
  }, [children, pathname]);
  return <>{label}</>;
}
