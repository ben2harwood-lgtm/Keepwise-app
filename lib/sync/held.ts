/**
 * HELD (22 Dec 2026) until Astra and Ben have passed the sharing screens' words. While this is true sharing can't be
 * live, whatever LAUNCH_ALL, the release or the launch list says (lib/sync/switch.ts reads this first).
 * tests/sync-held.test.ts proves it.
 *
 * Nobody has shared a plan yet, so nothing about a child leaves a browser before its adult has seen the full list of
 * what the others will see (WhatIsShared) and pressed Start sharing or Ask to join. Once families are sharing, a new
 * kind of detail on the map needs its own yes from each of them first: tests/sync/what-is-shared.test.tsx fails
 * until it is dealt with.
 *
 * Tests that describe the sharing screens and legal pages as they will be once sharing opens mock this module.
 */
export const sharingHeld = (): boolean => true;
