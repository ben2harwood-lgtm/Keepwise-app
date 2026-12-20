# DRAFT for Ben — Gift membership

**User** A buyer giving another adult's household a prepaid year without automatic renewal.

**Built** PR #87 (0cc6888) added the buyer and recipient page in `app/gift/page.tsx`, gift actions in `app/api/billing/gift/route.ts` and code handling in `supabase/migrations/kws_gift.sql`. The code stays locked through the refund window. Redemption starts the recipient's year.

**Held** The ordinary route list includes gifts, but `SUBSCRIPTION_BILLING_READY` is false in `lib/checkout.ts`. The page shows an unavailable notice and the server rejects actions even in test mode. Live charging stays closed pending the billing readiness review.

**Missing evidence** Verify the lock, replacement, redemption and refund sequence against PostgreSQL and provider test events. Check that buyers understand the delay before paying. The wording in `docs/launch/SUBSCRIPTIONS.md` still needs Ben's review.

**Risk** A buyer could miss a birthday because the code is locked. A later provider refund could reverse the payment while the recipient keeps access.

**Decision for Ben** Should gifts have a separate readiness review from recurring memberships?
