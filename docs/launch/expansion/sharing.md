# DRAFT for Ben — Household sharing

**User** Two adults who want to update one household plan from separate devices.

**Built** PR #38 (4b92d66) added encrypted plans, invitations, device approval and removal in `components/sync/SharingApp.tsx` and `app/api/sync/route.ts`. PR #83 (188f702) added checks in `lib/sync/client.ts` against overwriting changes made in another tab.

**Held** The ordinary launch list excludes the sync API. The sharing screen can still offer a way to disconnect. Independent safeguarding and cryptography reviews remain open in `docs/sync/G3-SYNC-DESIGN.md`.

**Missing evidence** A safeguarding specialist needs to assess the warnings and exit flow for someone facing coercion. Technical reviewers need to check key changes and recovery, and verify in two browsers that removal stops access to later edits, including on older records.

**Risk** An adult with legitimate access could use the plan to monitor another adult. Leaving can be visible to others and cannot recall copies they already hold.

**Decision for Ben** Should an adult be able to keep their own entry on one device when the rest of the plan is shared?
