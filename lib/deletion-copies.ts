/**
 * What deleting an account does to copies on devices. components/household/BrowserBoundary.tsx clears this browser when
 * the page says the account has gone. Nothing can reach another device, and a deletion we run later has no browser to clear.
 * The offline app page repeats DELETION_COPIES as plain HTML. mobile/tests/offline-home.test.mjs checks the two match.
 */
export const DELETION_COPIES = "Deleting your account also clears the plans and progress saved in the browser or app you delete it in. Copies on your other devices and files you downloaded stay there, so remove those yourself. If you schedule deletion, or ask us to delete your account by email, nothing on your devices is cleared. Signing out on each one clears its saved plans.";
export const DELETED_COPIES = "This also cleared the plans and progress saved in this browser or app. Copies on your other devices and files you downloaded stay there, so remove those yourself. No email is sent.";
/** Only when household sharing is on. */
export const SHARED_COPIES = "If you share a household plan, your browsers are taken off our list, but the shared plan stays for any other approved adults. On your other browsers, and on all of them if you schedule deletion or ask us to delete your account by email, the plan and its keys stay until you sign out there, stop sharing there with “Also remove the household plan from this browser” ticked, or clear this site’s data there.";
