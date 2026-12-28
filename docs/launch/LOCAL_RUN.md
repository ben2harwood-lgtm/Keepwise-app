# Full-local rehearsal on this Mac

Development only, using fictional household choices and adult addresses ending `@example.test`. Keep the app, database and stand-in on loopback. No real email, payment provider, family data, deployment or public sharing is part of this rehearsal. Production self-service refunds have not been added.

## Start

Use the existing installed dependencies. If dependencies are absent, stop and arrange the approved setup separately.

1. In terminal 1, run `APP_URL=http://localhost:3101 node scripts/local-stack/start.mjs`. This starts real local PostgreSQL on port 54329 and the stand-in on `127.0.0.1:54321`.
2. Copy **all** settings printed by the stack into `.env.local` (git ignored), including fictional seller settings, `LOCAL_BILLING=1` and `BILLING_MODE=off`. Keep every Stripe and email credential blank. Do not set `LAUNCH_ALL` or `LIBRARY_PREVIEW`. Only `@example.test` accounts can use the synthetic billing adapter. A production process refuses it even if the flag leaks into its environment.
3. In terminal 2, run `npx next dev --hostname 127.0.0.1 -p 3101`. Open `http://localhost:3101`. Restart the dev server after changing environment settings or if an edit does not appear.

For another port, match `APP_URL` and the dev-server port exactly: for example, `APP_URL=http://localhost:3103 node scripts/local-stack/start.mjs` and `npx next dev --hostname 127.0.0.1 -p 3103`. Add `--reset` to the stack command only when you intend to discard this disposable fictional database and outbox.

## Rehearse access, purchase and member content

1. While signed out, open `/library` and a member deep link such as `/library/platforms`. Confirm access is locked. `/checklist` and `/sample` are public; the sample uses fixed fictional choices through the existing pairing-aware First Phone assembler, without reading or overwriting browser answers.
2. Open `/checkout/system`, follow adult sign-in, enter `parent@example.test` and tick the consent box. In the same browser, open `http://127.0.0.1:54321/outbox` and follow the newest sign-in link. No email is sent. Before payment, `/library` remains locked.
3. Continue to test checkout. It binds one synthetic purchase and takes you to `/account`, without following a Stripe URL. Choose **Complete fictional payment**. Reload `/library` and confirm paid access opens through the existing database contract. This made-up payment is a single one, not a membership that renews. So the account shows no Cancel button, the receipt says "no set end date" and deletion is immediate. Those are not faults. To walk cancelling, or deleting when a membership ends, use a renewing membership against a pretend Stripe, or Stripe's test mode.
4. In `/account`, check the original amount, capture date and stored paid-through date. Print the rehearsal receipt and download the account/purchase export. The displayed paid-through date does not establish annual expiry enforcement; see the contract blockers below.
5. Follow the member-home links to `/library/courses`, `/library/tools`, `/library/practice`, `/library/platforms`, `/library/household` and `/library/whats-changing`. Expect 15 active courses with 45 lessons (the held course stays unavailable), 10 tools and 30 fictional conversations with 60 prewritten branches. The app index has one interactive search over exactly 50 guides: the unchanged 19 MDX guides plus 31 prepared additions. The hub's catalogue component provides one navigation link to that index.
6. Search for `Xbox`: the existing console guide and prepared Xbox guide both appear. Add guide-age coverage `5-10`: only the existing console guide remains; prepared additions do not invent age coverage. Reset to see 50 matches. Search for an unsupported name to see a coverage gap. Source consultation dates are separate from source update dates; unknown ratings, provider ages, review dates and device tests stay unknown. Queries stay in page memory.
7. Use fictional answers through `/start` and `/plan`, then open the First Phone walkthrough and printable pack. Exercise the member tools, conversation choices and household planning. Use the existing member export/import and clear controls with fictional data only. No held content is cleared by navigation, and member content/assets remain subject to access guards.
8. Download First Phone browser answers through `/plan` before clearing them. Account privacy controls clear only those answers and completion ticks; they do not delete other browser tools, account or financial data. Signing out clears this browser's session through the existing auth route. Confirm member access is locked again after sign-out.

## Rehearse a fictional refund

Sign back in to the paid fictional account. Within 14 days, choose **Request fictional full refund** in `/account`. Status becomes pending; a repeated request stays pending without a financial/grant write. Choose **Confirm fictional refund** to simulate provider completion through `kw005_apply_event`. Status becomes confirmed and `/library` closes. Repeated confirmations and late paid events must not regrant access. A refund is final for that address; use a fresh `@example.test` address for another purchase rehearsal.

A pending request survives stack restart in `.local-stack/outbox/refund-<intent>.json`; confirmed status comes from the database. Resetting the disposable stack removes its data. This two-step development adapter returns no real money. Production self-service provider refunds remain disabled.

## Stop and verification handoff

Stop terminals 1 and 2 with Ctrl+C. Check `lsof -i :3101 -i :54321 -i :54329` for remaining listeners; investigate any remaining process before another rehearsal.

Run checks only with valid shared host/resource observations and existing admission controls. The focused integration checks are:

```sh
npx vitest run tests/catalogue.test.ts tests/platform-explorer.test.tsx --maxWorkers=1 --minWorkers=1 --no-cache
npx tsc --noEmit --incremental false
```

The installed runner is Vitest 2; the explicit minimum and maximum keep this run to one worker. Typecheck disables incremental output so it writes no build metadata. The coordinator owns broader runtime verification, including `npm run content-lint`, member/account coverage, local database tests (`npm run test:db` with one worker), and loopback browser checks. These commands and rehearsal steps describe checks to perform, not evidence that they passed.

## Contract and production blockers

- **Annual expiry:** `lib/auth/session.ts`, `lib/access.ts`, `lib/guard.ts`, `lib/pricing.ts` and `docs/chat-build/KW-002_DATA_CONTRACTS.md` currently distinguish permanent paid base access from expiring updates. Account displays stored `billing_intents.period_end` and flags expiry, but cannot change that access policy within this local rehearsal. An exact separately issued access-policy scope is required to make all membership access expire after one year. No false expiry enforcement claim is made.
- **Renewal:** the existing `stay-current` SQL path requires a paid base, rejects early/overlapping renewal, and extends update subscription currentness only. Offer fields still say renewal/tax/cancellation `pending-review`; `/checkout/stay-current` remains held and unlinked. An annual household-access renewal needs the same access-contract decision. No renewal charge is invented.
- **Erasure and audit:** read `102_M0_Data_Inventory_and_Gate_B0_Scope.md` (financial retention and assembly-log de-linking), `docs/chat-build/KW-002_DATA_CONTRACTS.md`, queue KW-006/KW-024, and the actual `kw002`/`kw005` migrations. There is no installed account-erasure RPC preserving accounting records and separating editorial/personal audit data. Deleting `users` cascades purchases/billing intents and can conflict with event references. The account therefore offers a scoped export and existing support route, with no fake submitted deletion request or unsafe hard delete. Retention/processor identities and actual backup/de-linking policy remain required inputs.
- **Real provider refund:** no real provider mutation was added. The authenticated endpoint refuses unless the explicit development loopback stand-in is selected. Existing native webhooks continue to accept only verified full successful refunds; pending and partial native refunds remain held. Before provider activation, implement/verify a durable owned refund-request contract and provider idempotency/reconciliation under separate authorization.
- **Transactional email:** sign-in stays in the local outbox. Purchase/refund state is visible in the account; no payment/refund email delivery or delivery claim is added.

Another port: `APP_URL=http://localhost:3103 node scripts/local-stack/start.mjs` and `npx next dev -p 3103`. Fresh made-up database: add `--reset`. The same proof, automated: `npm run test:db`.

## KW-EMAILS: offline option B confirmation rehearsal

Ben's 19 November instruction permits this fake-only preparation. Keep `codex/kw-emails` UNMERGED until its
post-launch gate. Option A (provider receipts at launch) is unchanged. No sender is purchased or connected here;
real delivery remains unimplemented and requires Ben's sender approval and switch-on step 7.

The named unit-suite command, `npx --no-install vitest run --cache=false --maxWorkers=2 --minWorkers=1`, includes
`tests/billing-confirmation.test.ts`. It explicitly injects `FakeConfirmationSender`, which only records in memory
and accepts made-up `adult-…@example.test` recipients. There is no default sender, credential discovery, network
transport, queue or webhook connection. Nothing appears in the sign-in outbox or reaches a mailbox.

In CI, run `npm run test:db -- --cache=false --maxWorkers=1 --minWorkers=1`. The additive KW-EMAILS case in
`tests-db/local-stack.test.ts` first applies existing synthetic purchase/refund events, then reads the committed
private intent, event receipt, purchase, adult account and calculated membership state before invoking confirmation.
It proves sender failure leaves billing intact. PostgreSQL is unavailable in the builder sandbox: this database
test is not run there and its CI pass remains required.

`ConfirmationIo.load` is a trusted harness boundary: ownership and the intended adult recipient come from private
account/transaction records, never webhook metadata or browser input. This rehearsal covers the base household
purchase and its completed full refund; renewal confirmations are not implemented. The component checks the event's
financial tuple and receipt against those committed facts, and requires an actual end date or completed closure.
The plain-text messages contain transaction facts only. Brand and amount formatting reuse `lib/brand.ts` and
`lib/pricing.ts`; the amount itself comes from the confirmed transaction, so later price changes do not rewrite it.

Wording trace: `app/terms/page.tsx` and `KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md`, sections 2 (household membership),
5 (end of membership, optional renewal, no automatic charging), and 6 (refund closes membership). Refund date is the
completed event date; it promises no bank-arrival time. These are conservative fake examples: D2 approval is still
outstanding, and final wording review is required before real use. Seller readiness does not establish D2 approval.

In-memory retry deduplication distinguishes purchase from refund; it proves no durable delivery, crash recovery or
production exactly-once sending. Two independent checks of money behaviour and wording, then separate acceptance,
and the post-launch merge gate remain required through the coordinator.

## Synthetic purchase, expiry and optional renewal (KW-RENEW-REHEARSAL)

Offline development only; retain this candidate UNMERGED until the post-launch gate. No real
accounts, payment provider or email sender is used. Requires the installed dependencies and Node 24
(for loading the existing TypeScript app functions without another build or billing implementation).
Stop the regular local stack first, or choose a free PostgreSQL port with `LOCAL_STACK_PG_PORT`.
From this worktree, explicitly choose the synthetic renewal with:

```sh
MEMBERSHIP_ACCESS_DAYS=365 node scripts/local-stack/renewal-rehearsal.mjs --renew
```

Each run creates a fresh `renewal-rehearsal-<UUID>@example.test` adult in a separate real PostgreSQL
database under `.local-stack/renewal-rehearsal/run-*`. It accepts no email/account argument and never
resets or deletes a database. Fixture files remain after the stack stops. The stand-in listens only
on `127.0.0.1` on a free API port; inherited remote app/database URLs and hosted/production
environments are refused. Library preview must be off. No browser or running app is needed.

The printed journey records these states and their ISO dates:

1. The existing checkout creates and binds a fake first purchase. Its fresh unpaid intent's creation
   time is backdated only inside this isolated fixture so the normal event validator can accept a
   historical synthetic payment. The existing event application records the purchase.
2. The real adult-session access reader, using its explicit test clock at that payment time, shows
   access open and reports the actual end date for the configured 365-day period.
3. Advance only the reader's clock to that exact end date: access closes and renewal is available.
   Expiry itself creates no checkout, payment or renewal.
4. `--renew` is the explicit choice to renew. The existing one-off renewal checkout is created;
   its unpaid state still leaves access closed.
5. Complete the synthetic renewal through the existing event application. Access opens again and
   the new end is exactly 365 days from the renewal's payment time. Nothing renews automatically.

Prices come from the existing checkout setting. No membership calculation, production clock, Mac
clock or existing account is changed. The small Node resolver in the helper loads the app's own
extensionless TypeScript imports; it does not transpile a second copy of the billing logic.

The appended acceptance test runs the same helper through real checkout, database event application
and access-reading functions. It also compares database records across expiry, checks unpaid access
and verifies that replaying the paid event changes neither records nor the end date. Existing refund,
ownership and early-renewal checks remain in their existing tests. CI/checker owner must run against
the exact candidate on actual PostgreSQL:

```sh
npm run test:db -- --cache=false --maxWorkers=1 --minWorkers=1
```

The builder sandbox has no PostgreSQL: neither that acceptance run nor the manual database rehearsal
was run there. Offline helper checks are in `tests/renewal-rehearsal.test.ts`; they are not a substitute
for PostgreSQL acceptance. Two independent money-rule checks and separate acceptance remain required
before integration; integration still waits for the post-launch gate.
