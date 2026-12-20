# KW170 partner access codes

Tier 2 draft. Closed. The two functions in `lib/partners/codes.ts` default to off.
Only synthetic tests pass the enabled flag. Each partner also defaults to inactive.
The [pending migration](../../supabase/pending/kw170_partner_codes.sql) is outside
the installation list and has not been applied. No route, account write, report
delivery or change to library access is included.

## Entry and redemption

1. **Issue.** A future operator would create a partner with a unique slug and
   issue random, single-use codes bound to that partner. Follow the gift handler
   in `app/api/billing/gift/route.ts` for 16 random bytes, hexadecimal display,
   optional spaces and hyphens, and SHA-256 of the normalised code. Distribute the
   secret once. Keep only its digest. Never put the secret in a URL, logs or analytics.
2. **Enter.** A future co-branded page would use the slug to select approved
   names and local artwork. No partner scripts, pixels, external assets or
   redirects. Keep the page closed, unlinked, noindex and outside the sitemap
   and robots allow-list until Ben approves it. Register public copy as
   pending-ben before use. A slug confers no authority.
3. **Redeem.** Only an adult with a current authenticated Keepwise session and
   the matching code may redeem. Use the server's adult ID, clock and active
   partner record. Accept from issue up to, but excluding, expiry. Reject
   unavailable, mismatched, expired, revoked and spent codes alike. A replacement
   must invalidate the previous secret. Revocation clears the unused digest.
4. **Consume.** The pure function returns a proposed row and a separate access
   window starting at redemption. It clears the digest and records the adult ID
   and timestamp. As in `kws_gift.sql`, erasing the recipient must leave the
   timestamp in place so the code cannot be used again. Code expiry limits
   redemption only. Access duration is a required input with no default.
   The existing membership helpers calculate a finite end. No payment,
   subscription, automatic renewal or marketing consent is created.

The proposal alone cannot resolve concurrent requests. Before connecting it,
require a same-origin POST and a single database transaction. Lock and recheck
the linked adult, partner and code, including the current digest and clock after
waiting. Require exactly one conditional update and commit the window with it.
Only committed cover may feed the existing session access check. Keep it
separate from paid and gift records and preserve other household cover.

## What a partner could see

Only two aggregate counts for its own complete allocation. The server must
derive partner scope from an authorised identity. No caller-chosen filters,
individual lookups, code lists, identities, timestamps, household activity,
message or image content, or exports of underlying records. No marketing to
redeemers by Keepwise or the partner through this programme.

| Cell | Definition | Show only when |
| --- | --- | --- |
| Issued | All issued code rows for this partner, including expired and revoked ones | At least 10 codes |
| Redeemed | Code rows with a redemption timestamp, including detached records | At least 10 distinct linked adults redeemed and at least 10 codes remain unredeemed |

Use `null` for every suppressed cell, including zero. Never substitute a zero
or give a reason that narrows the count. The second threshold prevents
subtraction from the known allocation. For example, 19 issued and 10 redeemed
would reveal nine unredeemed, so only 19 is shown. Repeated use by the same
adult across codes cannot establish the minimum cohort. Release at most one
final snapshot per allocation. Overlapping or rolling reports can expose
individual changes by comparison.

## Before any integration

- Ben must decide eligibility beyond adult sign-in and code possession, the
  access term and scope, rules for overlapping cover, retention, replacement,
  wording and partner branding. No partner or commercial terms are assumed.
- Agree migration placement and session integration with Team 2. Check access
  permissions, partner isolation, erasure, concurrent redemption, replacement,
  revocation and rollback on PostgreSQL. Test the release gates and suppressed
  report output independently before enabling anything.
