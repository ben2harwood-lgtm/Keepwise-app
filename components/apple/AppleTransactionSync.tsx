"use client";

import { useEffect } from "react";
import { appleStore, deliverTransaction, removeListener, sweepUnfinished } from "./transactions";

/**
 * J01-7: in the iPhone app with appleIapEnabled() (rendered by app/layout.tsx only then), sends StoreKit's unfinished
 * transactions to the server on every page, not only on the purchase screen: at app start, after sign-in (both are a
 * fresh page load: sign-in ends in a redirect) and when the phone reconnects. Renewals and Ask to Buy approvals that
 * arrive while the app is open go the same way. Each is finished only once the server has recorded it for the
 * signed-in account (components/apple/transactions.ts). It shows nothing and offers nothing; on Android and the web
 * it does nothing at all.
 */
export function AppleTransactionSync() {
  useEffect(() => {
    const store = appleStore();
    if (!store) return;
    let stop = false;
    const stopped = () => stop;
    const sweep = () => { void sweepUnfinished(store, stopped); };
    sweep();
    window.addEventListener("online", sweep);
    const listening = store.addListener("transaction", ({ signedTransaction }) => {
      void deliverTransaction(store, signedTransaction, false, stopped);
    });
    return () => {
      stop = true;
      window.removeEventListener("online", sweep);
      removeListener(listening);
    };
  }, []);
  return null;
}
