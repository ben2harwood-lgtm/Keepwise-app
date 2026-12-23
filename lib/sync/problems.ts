/**
 * Every problem code household sharing can end on, in one table: what it means, and the one line each screen says
 * for it. The browser code (lib/sync/client.ts) and the server (lib/sync/server.ts, app/api/sync/route.ts) throw
 * these codes; the Sharing page and the line beside the household map (components/sync) say them.
 * tests/sync/problems.test.ts fails if any code thrown anywhere is missing here.
 *
 * Two lines stand in where a code has no line of its own:
 *   UNREACHED: the request may have reached the server before its reply was lost, so nothing is claimed either way.
 *   REFUSED:   the browser or the server turned the request down before anything was written.
 * A code that isn't in this table at all (a new server code, a browser error) gets UNREACHED: never "nothing changed"
 * without proof.
 */

/** CLM-3853. */
export const UNREACHED = "We couldn’t reach sharing just now, so we can’t confirm whether anything changed. Use Check again before you try a second time.";
/** CLM-3855. */
export const REFUSED = "That didn’t go ahead, so nothing changed. Use Check again before you try a second time.";
/**
 * CLM-3871. The Household page's line for a failure a later sync may fix, and for any code it doesn't know (the
 * default there): a reply may have been lost after the changes were stored, so it never says they weren't sent.
 */
export const TRY_LATER = "We couldn’t confirm the last sync, so your changes may or may not have reached the other adults. They are kept in this browser, and if it’s still sharing it will check again next time. ";
/** CLM-3867. After an action that worked, when the look that follows it fails. */
export const WORKED_UNCHECKED = "That worked, but we couldn’t check sharing again just now. Use Check again.";
/** CLM-3856. The Household page's line when the shared plan turned this browser's changes down. */
export const NOT_TAKEN = "The shared plan didn’t take this browser’s changes, so they are kept in this browser. Check the Sharing page. ";

export interface Problem {
  /** What happened. One meaning per code. */
  means: string;
  /** The Sharing page's line. UNREACHED or REFUSED where the code has none of its own. */
  sharing: string;
  /**
   * The Household page's line, for codes a sync can end on. TRY_LATER only where a later sync can really fix it.
   * Undefined: a sync never ends on this code (an action on the Sharing page only).
   */
  household?: string;
}

const NOT_SHARING_HERE = "Sharing was stopped on this browser, or was being stopped, while this ran, so it didn’t finish.";

export const PROBLEMS = {
  /* ---------- This browser ---------- */
  no_plan: { means: "There is no household plan here to start sharing.", sharing: "Make your household plan first, then come back to share it." },
  start_interrupted: { means: "Starting was interrupted in this tab (it lost its claim to start) before the keys were saved.",
    sharing: "Starting sharing was interrupted. Please try again. If your account still shows a shared plan, stop sharing there first." },
  busy: { means: "Another window on this browser is starting to share, or the household kept changing while this was tried four times. Nothing from this attempt was stored (a sync that had a write accepted ends on sync_unavailable instead).",
    // CLM-3868
    sharing: "Another window on this browser is busy with sharing, or the household kept changing, so this didn’t finish. Try again in a moment.", household: TRY_LATER },
  recover_changed: { means: "The server refused the recovery (ok false): the household changed while this browser was being added.",
    // CLM-3869
    sharing: "The household changed while this browser was being added, so it wasn’t added. Try again." },
  stale: { means: "Another window changed this browser's sharing record first, so this change wasn't saved here.",
    // CLM-3857
    sharing: "Another window on this browser changed sharing at the same time, so this wasn’t saved. Try again.", household: TRY_LATER },
  not_sharing: { means: "Sharing was stopped on this browser (Stop sharing, here or in another window, without clearing the plan) while this ran.",
    sharing: `${NOT_SHARING_HERE} Check below whether this browser still shares.`, household: `${NOT_SHARING_HERE} Check the Sharing page. ` },
  cleared_here: { means: "The plan was cleared in this browser while it still shares, so nothing more is sent or brought back.",
    sharing: "The plan was cleared in this browser, so nothing more is sent or brought back. Stop sharing below to finish, or join again later.",
    household: "You cleared the plan in this browser, but this browser still shares it, so nothing more is sent or brought back. To keep it cleared here, stop sharing on this browser. " },
  cleared_meanwhile: { means: "The plan was cleared in this browser (with no sharing record left) while starting, joining or recovering.",
    // CLM-3866
    sharing: "The plan was cleared in this browser while this ran, so this browser kept no sharing keys." },
  clear_incomplete: { means: "Clearing the plan here was refused by browser storage after a copy had arrived.",
    sharing: "The plan was cleared in this browser, but a copy that had just arrived couldn’t be removed, so it may still be here. Nothing more is sent or brought back. Use “Clear only the household map” or “Clear everything saved in this browser” on the Household page again, then stop sharing below.",
    household: "You cleared the plan in this browser, but a copy that had just arrived couldn’t be removed, so it may still be here. Nothing more is sent or brought back. Clear it again, then stop sharing on this browser. " },
  changed_then_stopped: { means: "The server took the change (approve, remove, a key change or this browser's changes), then sharing stopped on this browser before it could record it.",
    // CLM-3858
    sharing: "The household took the change, but sharing was stopped on this browser at the same moment. Check from a browser that still shares.",
    // CLM-3870
    household: "The household took a change from this browser, but sharing was stopped on this browser at the same moment. Check the Sharing page. " },
  not_ready: { means: "The household's own plan hasn't arrived on this browser yet, so no person can be chosen.", sharing: REFUSED },
  invalid: { means: "A choice or request this browser or the server can't use (a person who isn't an adult, a malformed body).", sharing: REFUSED, household: NOT_TAKEN },
  use_leave: { means: "Remove was pressed for this browser or this adult's own account.", sharing: "To take this browser or your own account out, use Stop sharing below." },
  new_details: { means: "This browser holds newer child details its adult hasn't agreed to share (lib/sync/details.ts); the whole sync waits.",
    // Each screen says its own line (CLM-3851 list, CLM-7826/7827); this is the line while the list isn't shown.
    sharing: "Some child details on this browser can’t be shared yet, so this browser holds them back. Your changes are kept in this browser.",
    household: "Some child details on this browser can’t be shared yet, so this browser holds them back. Your changes are kept in this browser. " },
  agree_unconfirmed: { means: "After Share these details, anything short of a confirmed success.",
    sharing: "We couldn’t confirm whether the new details reached the shared plan, so they may already be there." },

  /* ---------- The household's record and keys ---------- */
  not_confirmed: { means: "This browser joined but hasn't confirmed the check digits, so it holds no key.", sharing: REFUSED },
  stale_key: { means: "The household's key changed since this browser last synced, so it can't pass the key on yet.", sharing: REFUSED },
  key_unverified: { means: "A new household key couldn't be checked against the one this browser trusts.",
    sharing: "This browser couldn’t check the household’s new key, so it didn’t use it. Ask an adult in the household to remove this browser, then join again.",
    household: "This browser couldn’t check the household’s new key, so it stopped sending changes. Ask an adult in the household to remove this browser, then join again. " },
  rollback: { means: "The server's record is older than the one this browser already has.",
    sharing: "The shared plan looked older than the copy here, so this browser didn’t use it. Try again later.",
    household: "The shared plan looked older than the copy here, so this browser didn’t use it. Your changes are kept in this browser. " },
  record_rejected: { means: "The shared record couldn't be opened or read (tampered, wrong key, cut off, not a plan).",
    sharing: "The shared plan couldn’t be read here, so this browser didn’t use it.",
    household: "The shared plan couldn’t be read here, so this browser didn’t use it. Your changes are kept in this browser. " },
  not_on_roster: { means: "This browser isn't on the encrypted list of approved browsers.",
    sharing: "This browser isn’t on the household’s own list of approved browsers. Ask an adult to remove it, then join again.",
    household: "This browser isn’t on the household’s list of approved browsers, so it stopped sending changes. Ask an adult to remove it, then join again. " },
  wrong_household: { means: "The server says this browser belongs to a different household from the one it holds keys for.",
    sharing: "This browser’s sharing record doesn’t match the household. Stop sharing below, then join again.",
    household: "This browser’s sharing record doesn’t match the household. Stop sharing here, then join again. " },
  removed_here: { means: "Before an action was sent, the server said this browser is no longer in the household (removed, declined or left).",
    // CLM-3859
    sharing: "This browser is no longer in the household, so this didn’t go ahead." },

  /* ---------- Joining and approving ---------- */
  request_changed: { means: "The request to join is gone or has a different key, so this browser didn't approve it.",
    // CLM-3860
    sharing: "That request changed, so this browser didn’t approve it. Check the code again." },
  join_check_failed: { means: "The joiner's check digits don't match the key it received, or the key changed since.",
    // CLM-3861
    sharing: "This browser didn’t use the household’s key, because the numbers didn’t match or the key has changed. Ask the adult who approved you to check again." },
  household_full: { means: "Adding this browser would pass 12 browsers.", sharing: "This household is full (6 adults or 12 browsers)." },
  wrong_code: { means: "The recovery code didn't open the household key.", sharing: "That recovery code didn’t work. Check each character and try again." },

  /* ---------- The server ---------- */
  sync_unavailable: { means: "No answer, a 5xx, an unnamed error or a reply without ok: the request may or may not have been stored.",
    sharing: UNREACHED, household: TRY_LATER },
  sync_paused: { means: "Sharing is paused (SYNC_PAUSED, or its wording isn't approved); only leaving works.",
    sharing: "Household sharing isn’t on right now. Your changes are kept in this browser.",
    household: "Household sharing isn’t on right now. Your changes are kept in this browser. " },
  sign_in_required: { means: "Not signed in, or the session ended.",
    // The Sharing page adds that Stop still works only while its Stop control is on screen.
    sharing: "Please sign in again.",
    household: "Please sign in again to keep sharing. Changes stay in this browser until you do. " },
  membership_required: { means: "Starting a household needs a current membership.",
    sharing: "Starting a shared plan needs a KeepWise membership. You can still join one you’re invited to." },
  request_not_allowed: { means: "The request didn't come from this site (origin check).", sharing: REFUSED, household: NOT_TAKEN },
  invalid_request: { means: "The request's shape was refused before the database was touched.", sharing: REFUSED, household: NOT_TAKEN },
  too_large: { means: "The request was larger than the server accepts.", sharing: REFUSED,
    // CLM-3862
    household: "Your household plan is now too large to share, so the shared plan didn’t take this browser’s changes. They are kept in this browser. " },
  sync_invalid: { means: "The database refused the request's values.", sharing: REFUSED, household: NOT_TAKEN },
  sync_not_member: { means: "The server has no active row for this browser in the household (it was removed, declined or left).",
    // CLM-3863
    sharing: "This browser isn’t in the household on our server, so this didn’t go ahead. Check below whether this browser still shares.",
    // CLM-3865
    household: "This browser isn’t in the household on our server, so its changes weren’t taken. Check the Sharing page. " },
  sync_no_user: { means: "The server has no account for this sign-in.", sharing: "Please sign in again.",
    household: "Please sign in again to keep sharing. Changes stay in this browser until you do. " },
  sync_stale_epoch: { means: "The household's key or version moved on before this change was stored, so it was refused.", sharing: REFUSED, household: TRY_LATER },
  sync_no_request: { means: "The join request to approve or decline is no longer waiting.",
    sharing: "That request changed, so this browser didn’t approve it. Check the code again." },
  sync_no_recovery: { means: "No household with a recovery code on this account.", sharing: "There is no recovery code for a household on this account." },
  sync_wrong_code: { means: "The recovery proof didn't match.", sharing: "That recovery code didn’t work. Check each character and try again." },
  sync_invite_invalid: { means: "The invite token expired or was used.", sharing: "This invite link has expired or was already used. Ask for a new one." },
  sync_already_member: { means: "This account already shares a household.", sharing: "This account already shares a household plan. Leave that one first." },
  sync_household_full: { means: "The household has 6 adults or 12 browsers.", sharing: "This household is full (6 adults or 12 browsers)." },
  sync_too_many_invites: { means: "Three invites are already open.", sharing: "There are already 3 open invites. Cancel them to make a new one." },
  sync_slow_down: { means: "Too many sharing requests in ten minutes for this account.",
    sharing: "Too many changes in a short time. Wait ten minutes and try again. Stop sharing still works.", household: TRY_LATER },
} satisfies Record<string, Problem>;

export type ProblemCode = keyof typeof PROBLEMS;
const known = (code: string): code is ProblemCode => Object.prototype.hasOwnProperty.call(PROBLEMS, code);
const entry = (code: string): Problem | undefined => known(code) ? PROBLEMS[code] : undefined;

/** The Sharing page's line for a code. Unknown: the couldn't-confirm line. */
export const sharingLine = (code: string): string => entry(code)?.sharing ?? UNREACHED;
/** The Household page's line for a code a sync ended on. Unknown, or a code a sync never ends on: TRY_LATER. */
export const householdLine = (code: string): string => entry(code)?.household ?? TRY_LATER;
/** Lines after which the page must offer Check again. */
export const asksToCheck = (line: string): boolean => line.includes(UNREACHED) || line.includes(REFUSED) || line.includes(WORKED_UNCHECKED);
