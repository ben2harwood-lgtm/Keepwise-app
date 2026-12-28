# Family testing study site: Ben's steps

The study site is a separate copy of KeepWise for invited testing families (family testing protocol, "The study site,
access and what families do"). It runs on its own free Worker, `keepwise-study`, at
`https://keepwise-study.ben2harwood.workers.dev`, with its own sign-in project and Stripe **test** keys only. It never
touches the `keepwise` or `keepwise-preview` Workers, the production sign-in project or a live Stripe key.

Everything below that needs code is built: `wrangler.study.jsonc`, `scripts/study/deploy.sh`,
`scripts/study/supabase-setup.sh`, `scripts/study/check.mjs`, `scripts/study/study.env`. A dry run on 7 Dec 2026
packaged the Worker at 1.85 MiB gzip (`scripts/cloudflare/worker-limits.mjs` holds the current limits). What's left needs your sign-ins.

Run everything from a clone of `Keepwise-app` on branch `ultimate`, on your Mac.

## 1. Stripe: a study-only sandbox (about 10 minutes)
1. Stripe Dashboard → account menu → **Sandboxes** → create one called "KeepWise study". Use it for nothing else, so
   "delete all test data" there can only touch the study.
2. In the sandbox: **Product catalogue** → add product "KeepWise household membership (study)" with a **one-off** price of
   **£79.00 GBP** (must equal `lib/pricing.ts`, 7900 pence). Copy the `price_…` id.
3. **Developers → Webhooks** → add endpoint `https://keepwise-study.ben2harwood.workers.dev/api/billing/webhook`,
   Snapshot payload, API version `2026-10-28.endive`, events: `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`,
   `charge.refunded`, `refund.created`, `refund.updated`. Copy its signing secret (`whsec_…`).
4. **Developers → API keys**: copy the secret test key (`sk_test_…`). Don't set a founding coupon; the study uses the
   one-off checkout.

## 2. Supabase: a study-only project (about 10 minutes)
1. New project "keepwise-study", region London. Not the production project.
2. Copy the connection string (Project Settings → Database → URI) and run:
   `STUDY_DB_URL='postgresql://…' bash scripts/study/supabase-setup.sh`
3. Authentication → Sign In / Providers → Email: on, confirm email on, OTP length 8, expiry 600 seconds.
4. Authentication → URL Configuration: Site URL `https://keepwise-study.ben2harwood.workers.dev`; redirect URL
   `https://keepwise-study.ben2harwood.workers.dev/auth/callback**`.
5. Email templates "Magic link" and "Confirm sign up": paste the template in `docs/launch/HOSTED_SETUP_NOTES.md` section 2.
   **Families can't get emails until custom SMTP is set** (Supabase's own sender only reaches your team's addresses,
   2 an hour). For your own test (step 6) the built-in sender is enough. For families, connect an SMTP sender
   (a decision for you; free options include Resend's free tier from `study@keepwise.uk`).
6. Copy the project URL, the publishable key (`sb_publishable_…`) and the secret key (`sb_secret_…`).

## 3. Fill `scripts/study/study.env`
Fill `SUPABASE_URL` and `STRIPE_PRICE_SYSTEM`. Before building, export `NEXT_PUBLIC_LEGAL_NAME`,
`NEXT_PUBLIC_COMPANY_NUMBER`, `NEXT_PUBLIC_REGISTERED_OFFICE` and `NEXT_PUBLIC_LEGAL_ADDRESS` (trading address)
in the shell. Checkout stays closed without all four. Set `NEXT_PUBLIC_REGISTERED_IN` if the company is registered
outside England and Wales. Export `NEXT_PUBLIC_ICO_NUMBER` once registered in the company's name and
`NEXT_PUBLIC_VAT_LINE` if applicable. Keep company details and secrets out of the tracked file.

## 4. Deploy (one command)
`npx wrangler login` once (your Cloudflare account), then `bash scripts/study/deploy.sh`. It refuses `LAUNCH_ALL`,
`MEMBERSHIP_ACCESS_DAYS`, `KEEPWISE_RELEASE` and analytics, asks once for the four secrets (Supabase publishable and
secret keys, Stripe `sk_test_…`, `whsec_…`; it rejects a live key), and deploys `keepwise-study` only.

## 5. Signed-out check
`node scripts/study/check.mjs` → noindex on every page, held routes 404, no analytics script, no event route.

## 6. Your own test run: sign-in, test payment, member pages
`REHEARSAL_APP_URL=https://keepwise-study.ben2harwood.workers.dev REHEARSAL_EMAIL=<your address> REHEARSAL_STRIPE_TEST_KEY=sk_test_… npm run rehearse:hosted`
Paste the sign-in link or code when asked. It signs in, pays with a test card, checks member access, refunds and checks
access closes again. Then, in a normal browser with the developer tools' Network tab open, sign out, sign in, open
`/account`, a course session, a library practice scenario, a platform page and the household planner: note any request
to a host other than the study site, Supabase and `checkout.stripe.com` (there should be none, and no `/api/events` or
`plausible.io`).

## 7. Record the results
- Fill the "Deployed-site check" table in the family testing protocol.
- From your test payment, in the Stripe sandbox: which objects exist (checkout session, payment intent, charge, any
  customer), which you can delete, and how long anything you can't delete is kept. Put that in the protocol's Stripe row,
  the parent information sheet and KW152.

## KW152 notes for optional return practice

Keep `KEEPWISE_COURSE_TRY_ANOTHER` unset pending the children’s privacy assessment and wording review.
This is a proposed change for sessions 2–9, not a sign-off. The study switch alone does not turn it on.

- After a family marks a session finished, choosing **Try another message** stores the last case number
  (1, 2 or 3) for that session alongside the original completion day in this browser. No answers, names,
  age route, visit times or case history are recorded. Nothing is sent or synced.
- The existing `keepwise:course:v1` key stays the same. Its record changes from version 1 to version 2
  on the first saved practice choice. A return visit alone makes no change. Another person using the
  browser could see progress or infer which message came last.
- Check that **Forget progress on this device** clears the whole record. Without saved progress,
  practice lasts only on the open page. Families can use the printed cards without device storage.
- Before enabling, reconcile the child-facing privacy notice, the storage inventory and the family
  information sheet with this change and record the KW152 decision.
