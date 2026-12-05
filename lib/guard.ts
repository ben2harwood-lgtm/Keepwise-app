import { redirect } from "next/navigation";
import { getCurrentUser, hasLibraryAccess } from "./access";

/**
 * Server-side library access guards (spec §6 / §10.3 gating test).
 *
 * IMPORTANT: gating MUST happen inside each page, not by conditionally rendering
 * `children` in the layout. A layout that hides children still RENDERS them into
 * the RSC payload, leaking the gated content into the response. `requireLibraryAccess`
 * calls redirect() which halts rendering BEFORE any content loads — nothing leaks.
 */

export async function canAccessLibrary(): Promise<boolean> {
  return hasLibraryAccess(await getCurrentUser());
}

/**
 * Use at the top of every gated content page. On deny it redirects to the library
 * hub (which shows the locked view) and the page body never executes.
 */
export async function requireLibraryAccess(): Promise<void> {
  if (!(await canAccessLibrary())) redirect("/library");
}
