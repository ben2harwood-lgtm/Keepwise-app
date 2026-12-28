/**
 * "Keep my answers on this device" on the free first-phone plan. On: an adult can tick it, and two tabs can't undo each
 * other's changes (lib/first-phone/browser.ts). While this is false the answers live only in the tab's memory, nothing
 * is written, and a record saved earlier is never shown, changed or removed, not even by Clear.
 */
export const KEEP_ANSWERS = true as boolean;
