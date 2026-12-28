"use client";

import { useEffect } from "react";
import { applyFileSupport } from "../lib/files/output";

/** Inside the apps, shows file and print controls only when the native bridge can save or print (brief A8). */
export default function FileSupport() {
  useEffect(() => { void applyFileSupport(); }, []);
  return null;
}
