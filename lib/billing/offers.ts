import { headers } from "next/headers";
import { isStoreApp } from "../store-app";

/** True when this request comes from the KeepWise iPhone or Android app. */
export async function inStoreApp(): Promise<boolean> {
  return isStoreApp((await headers()).get("user-agent"));
}

/**
 * False in the store apps, where no page may offer a purchase (App Store rule 3.1.1). Pages rendered per request leave
 * the offer out of the page itself: `await salesOpen() && await offersAllowed()`. app/store-app.css hides any that is
 * left on pages built in advance, which can't see who is asking.
 */
export async function offersAllowed(): Promise<boolean> {
  return !(await inStoreApp());
}
