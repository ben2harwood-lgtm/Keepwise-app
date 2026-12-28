import { headers } from "next/headers";
import { isIosStoreApp } from "./config";
import { appleSalesOpen } from "./review";

/** The words the website already uses for its own link to the membership (components/StandingNote.tsx, app/account). */
export const APPLE_MEMBERSHIP_LINK = "See the membership";

/**
 * Whether a page may link to the iPhone purchase screen (APPLE_PAYWALL_PATH) in place of the website's offer: the
 * iPhone app only, and only while anybody at all may buy there (the same answer the screen and the start route give).
 * Android, browsers and every build with Apple sales closed get false, so nothing changes there.
 */
export function appleLinkFor(userAgent: string | null | undefined, host: string | null | undefined): boolean {
  return isIosStoreApp(userAgent) && appleSalesOpen(host);
}

/** appleLinkFor, for the request being answered. */
export async function appleLinkHere(): Promise<boolean> {
  const asked = await headers();
  return appleLinkFor(asked.get("user-agent"), asked.get("host"));
}
