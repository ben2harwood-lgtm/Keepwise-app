# Capability registration

A feature owns a kebab-case directory. Its `manifest.ts` exports a named `manifest` object that satisfies `CapabilityManifest`. Declare `slug`, `reviewStatus` and `release` as literal strings. The directory and slug must match.

`ui/index.tsx` can provide a default screen for `/library/x/<slug>`. The capability page checks library access before rendering. `ui/dashboard.tsx` can provide a short default component for the family dashboard. `app/library/page.tsx` places it, and a build that leaves the feature out leaves this out too. `state.ts` can export a pure `readSlice` function for the directory’s browser record. A reader returns the canonical JSON value or returns `null` to reject the record. Use structured choices and a bounded record. Whole-household preview, backup, restore and clearing are available at `/library/x/household-data`.

Next generates the index from the registrations at startup. Run local preview with `LAUNCH_ALL=1 npm run dev` to work on draft screens with fictional data. Ordinary builds compile enabled published registrations. Both modes exclude held and withdrawn registrations. Restart the dev server when adding a manifest, screen entry point or state module so the generated imports reflect the new files.
