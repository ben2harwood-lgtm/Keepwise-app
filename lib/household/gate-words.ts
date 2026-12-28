import { claimSignedOff } from "../trust/claims";

/** Beside a sign-out that is for this browser only (CLM-400-096). */
export const LOCAL_SIGN_OUT = "“Sign out everywhere” is for all your devices. The other sign-out button only signs you out on this browser.";
export type GateWords = { again?: string; local?: string; kept?: string };
/** Words for the screens that replace a page. Made on the server, so the browser never needs the register. */
export const gateWords = (): GateWords => ({
  ...(claimSignedOff("CLM-400-095") && { again: "Check this browser again" }),
  ...(claimSignedOff("CLM-400-096") && { local: LOCAL_SIGN_OUT }),
  ...(claimSignedOff("CLM-400-093") && { kept: "This page is still open. Try again so we can check whether you’re still signed in to the same account. You may need to type some things again." }),
});
