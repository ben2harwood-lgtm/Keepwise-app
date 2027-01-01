# Capability registration

A feature owns a kebab-case directory. Its `manifest.ts` exports a named `manifest` object that satisfies `CapabilityManifest`. Declare `slug`, `reviewStatus` and `release` as literal strings. The directory and slug must match.

`ui/index.tsx` can provide a default screen for `/library/x/<slug>`. The capability page checks library access before rendering. `state.ts` can export a pure `readSlice` function for the directory’s browser record. A reader returns the canonical JSON value or returns `null` to reject the record. Use structured choices and a bounded record. `household.ts` can export a pure `householdFit` function (`contracts/household-fit.ts`) that gives the family dashboard a step for This week and a link for a child’s card. A build that leaves the feature out leaves this out too. Whole-household preview, backup, restore and clearing are available at `/library/x/household-data`.

Next generates the index from the registrations at startup. Run local preview with `LAUNCH_ALL=1 npm run dev` to work on draft screens with fictional data. Ordinary builds compile enabled published registrations. Both modes exclude held and withdrawn registrations. Restart the dev server when adding a manifest, screen entry point or state module so the generated imports reflect the new files.
