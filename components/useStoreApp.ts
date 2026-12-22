"use client";

import { useEffect, useState } from "react";
import { isStoreApp } from "@/lib/store-app";

// Keep app-only links out of static web HTML.
export function useStoreApp() {
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    if (isStoreApp(navigator.userAgent)) setInApp(true);
  }, []);
  return inApp;
}
