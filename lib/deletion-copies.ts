/**
 * What deleting an account does to copies on devices. components/household/BrowserBoundary.tsx clears this browser when
 * the page says the account has gone. Nothing can reach another device, and a deletion we run later has no browser to clear.
 * The offline app page repeats DELETION_COPIES as plain HTML. mobile/tests/offline-home.test.mjs checks the two match.
 */
export const DELETION_COPIES = "Deleting your account here normally clears the plans and progress linked to your account in this browser or app. Answers saved before signing in may still be here. If clearing fails, use this browser’s site-data settings. Deletion by email, or deletion you schedule, does not clear your devices. Files, printouts and device backups can also remain.";
export const DELETED_COPIES = "Some saved plans or answers may still be in this browser or app. Clear this site’s data in your browser settings. If you used an installed web app, you may need to clear its data separately too. Copies on your other devices, and files you downloaded, stay there. No email is sent.";
/** Only when household sharing is on. */
export const SHARED_COPIES = "If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. On your other browsers, and on all of them if you schedule deletion or ask us to delete your account by email, the plan and its keys stay until you sign out there, stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site’s data there.";
