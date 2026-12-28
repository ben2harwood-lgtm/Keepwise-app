"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { applyFileSupport } from "../lib/files/output";

/**
 * Inside the apps, shows file and print controls only when the native bridge can save or print (brief A8). Asked
 * again on every change of page, client-side ones included (roll-46 Q01 J01-15): the app allows print on some pages
 * and refuses it on others.
 */
export default function FileSupport() {
  const pathname = usePathname();
  useEffect(() => { void applyFileSupport(); }, [pathname]);
  return null;
}
