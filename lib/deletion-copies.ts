import { claimSignedOff } from "./trust/claims";

/**
 * What deleting an account does to copies on devices. components/household/BrowserBoundary.tsx clears this browser when
 * the page says the account has gone. Nothing can reach another device, and a deletion we run later has no browser to clear.
 * The offline app page repeats DELETION_COPIES as plain HTML. mobile/tests/offline-home.test.mjs checks the two match.
 */
export const DELETION_COPIES = "Deleting your account here normally clears the plans and progress linked to your account in this browser or app. Answers saved before signing in may still be here. Deletion by email, or deletion you schedule, does not clear your devices. Files, printouts and device backups can also remain.";
/** CLM-400-109: what clearing site data takes with it (Astra Q13 J01-15). Until it is approved we say what may be left and
 * don't tell anyone to clear it, because that could remove somebody else's saved work (Astra roll-44 Q04 J01-6). */
export const DELETED_COPIES = claimSignedOff("CLM-400-109")
  ? "Some saved plans or answers may still be in this browser or app. You can clear this site’s data in your browser settings. That removes everything KeepWise has saved in this browser profile, including anything saved before signing in or by someone else who uses it. Save a copy of anything you or they still need first. If you used an installed web app, you may need to clear its data separately too. Copies on your other devices, and files you downloaded, stay there. We don’t send a separate email about the deletion. If your membership is ending too, we email you a record of that."
  : "Some saved plans or answers may still be in this browser or app. Copies on your other devices, and files you downloaded, stay there. We don’t send a separate email about the deletion. If your membership is ending too, we email you a record of that.";
/** CLM-400-122: follows every line that names site-data settings (Astra roll-44 Q04 J01-6). Nothing opens until it is approved
 * (tests/gate/launch-ready.ts). */
export const CLEARING_WARNING = claimSignedOff("CLM-400-122")
  ? " Clearing a site’s data removes everything KeepWise has saved in that browser profile, including anything saved by someone else who uses it. Save a copy of anything you or they still need first." : "";
/** Only when household sharing is on, which it isn't. CLM-400-122 has to be approved first: the last words name clearing site data. */
export const SHARED_COPIES = "If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. On your other browsers, and on all of them if you schedule deletion or ask us to delete your account by email, the plan and its keys stay until you sign out there, stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site’s data there."
  + CLEARING_WARNING;
