import type { NextResponse } from "next/server";
import { CURRENT_COOKIE, currentMark, newSignInId } from "../../lib/auth/renewal";
import { adultTag } from "../../lib/household/adult-tag";

/** The names of one made-up sign-in's cookies. Each sign-in has its own (lib/auth/renewal.ts). */
export function cookiesOf(adult: string, began = 1_700_000_000_000) {
  const id = newSignInId(adultTag(adult), began);
  return { id, session: `kw_adult_session-${id}`, renew: `kw_adult_renew-${id}`, kept: `kw_adult_kept-${id}`,
    /** The record that names it as the one in use, as a request carries it, and its value. */
    current: `${CURRENT_COOKIE}=${currentMark(id)}`, mark: currentMark(id) };
}
/** That cookie as this answer sets or removes it, whichever sign-in it is for. */
export const setBy = (response: Pick<NextResponse, "cookies">, part: "session" | "renew" | "kept") =>
  response.cookies.getAll().find(({ name }) => name.startsWith(`kw_adult_${part}-`));
