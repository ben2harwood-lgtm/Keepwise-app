/**
 * HELD (22 Dec 2026). The member tools in this build add child details to the household map (school rules,
 * spending, two homes). Sharing must not carry them before an adult has read what the other adults will see and
 * agreed, and the code that holds them back until then is not in this build. So sharing can't be live here, whatever
 * LAUNCH_ALL, the release or the launch list says (lib/sync/switch.ts reads this first). Only the sharing pull
 * request removes this, in the same change that adds the child-details hold. tests/sync-held.test.ts proves it.
 *
 * Tests that describe the sharing screens and legal pages as they will be once sharing opens mock this module.
 */
export const sharingHeld = (): boolean => true;
