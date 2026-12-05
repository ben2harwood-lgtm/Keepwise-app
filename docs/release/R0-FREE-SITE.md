# Release card R0: free site online

Master plan rev 3.2, sections 3, 3.1 and 7.4. Target Friday 11 December 2026 for whatever subset passes. **This card switches nothing on.** Ben gives the release-specific go and a different owner makes the release change.

## Switch

`KEEPWISE_RELEASE=r0` **at build time** (`lib/release.ts`; inlined by `next.config.mjs`, so prerendered pages and middleware always agree). Changing the variable at runtime has no effect: activating and rolling back are both a rebuild and redeploy. With it:

- Only these paths are served: `/`, `/start`, `/plan`, `/checklist`, `/sample`, `/emergency`, `/terms`, `/privacy` and root static files. Everything else returns 404 from `middleware.ts`, **even if `LAUNCH_ALL` is set**.
- Closed: `/pricing`, `/checkout/*` (including the renewal checkout), `/sign-in`, `/auth/*`, `/account/*`, `/api/account/*`, `/api/billing/*`, `/api/events`, `/library/*` and every capability page.
- Pages hide buy links, the price section, the member library link and account links. `/plan` makes no account or membership lookup.
- Unset or any other value: the ordinary launch list (`lib/launch.ts`) is unchanged.

**Disable / rollback:** rebuild without the variable (back to the ordinary launch list, which still needs its own release go) or take the site down with the hosting disable switch from M0-FREE. Rollback owner: the M0-FREE operator.

## Included

Home and sample household, checklist, sample, start → plan (choices stay in the browser), emergency signpost (`/emergency` and `lib/signpost.ts` pinned, untouched), terms, privacy.

## Excluded

Checkout, billing, sign-in, accounts, member library, capability pages, measurement (`/api/events`), interest list, remind me, search console submission.

## Still needed before Ben's go (not done by this card)

| Item | Owner |
|---|---|
| Home page copy to the R0 contract: worry choices, one adult example near the top, no dated "coming" promises, updated titles and search previews | FIN-HOME |
| Terms, privacy and company details wording approved for a free-only site; rehearsal and first-phone sale copy removed | Ben (G1) with legal/offer copy owner |
| Trust page v1 and claims register entries for every public claim | FIN-TRUST, FIN-CLAIMS; Ben approves |
| Free-site hosting check on the verified domain with `KEEPWISE_RELEASE=r0`, monitoring, alerts and disable switch | M0-FREE (needs Ben's domain and hosting steps) |
| X1 accessibility, X2 privacy, X3 sources and wording, X4 task walks on the enabled scope; defensive checks (KW151) | Independent checkers |
| `/checklist`, `/sample`, `/plan` proven on a phone, signed out, no email; print works | X4 |

## Evidence in this change

`tests/r0/free-site.test.tsx`: every closed route is 404 under r0 (also with `LAUNCH_ALL=1` and renewals on); free pages are 200; rendered home, checklist, sample, plan and header link only to free pages and contain no buy link or price; the ordinary list is untouched without r0.
