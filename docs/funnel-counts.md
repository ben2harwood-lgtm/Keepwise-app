# Free tool counts · F8 privacy review

Tier 2 draft. No collection is authorised by this change. The build flag
`NEXT_PUBLIC_FUNNEL_COUNTS` defaults off. Study builds stay off. Neither
`/api/events` nor `/admin/funnel` is on the release lists. A flag alone
cannot open those routes through ordinary middleware. Do not widen the
release lists to test them.

## What crosses the boundary

| Action | Source | Count |
| --- | --- | --- |
| View | Client mount or pathname change on `/code-word`, `/family-pact`, `/start`, `/plan`, `/sample` or `/checklist` | One view for that tool. The pact remains held. |
| Share tapped | F1–F3 controls must call `countShareTap()` from `lib/funnel-client.ts` on activation | One tap per action on those paths. Delivery is unknown. |
| Card printed | Browser `afterprint` on `/code-word` | Print dialogue ended, including cancellation or saving as PDF. Paper output is unknown. |
| Opt-in confirmed | F4 must await `countConfirmedOptIn()` from `lib/funnel-server.ts` only on the first successful transition to confirmed | One global count. No list, address, token, account or originating page. |

Share controls and the free double opt-in flow are absent on this base.
Until wired, those measures are unavailable. Purchases, email delivery,
member reminders and form submissions do not qualify as confirmations.
Emergency and first-hour pages, message and image checks, courses, guides and
unrecognised paths send nothing. No click text, tool inputs or page URLs are read
into the payload. Reloads can count again. Blockers, network failures, bots and
replays affect totals. These counts cannot establish people, conversion or the
eligible arrivals defined in [membership measurement](membership-measurement.md).

The client sends one fixed form field to the same-origin POST route with
credentials omitted, no referrer and no redirects. No browser storage, vendor
script, ID generation, background queue or retry. The route rejects query
strings, extra fields, the legacy JSON format and browser confirmations.
It uses the notices pattern of bounded input, fixed responses and a service
database call. No request body, IP, user agent or headers are logged or forwarded
by the counter. Origin checks limit browser submissions but cannot authenticate
anonymous events.

## Storage, access and erasure

`kw_funnel.sql` increments a single row atomically per UK calendar day and
allowlisted metric. The only columns are day, metric and total. No raw records
or links to member, email or historical event tables. Individual erasure is
inapplicable to these counters because there is no key or event history
to locate a person's contribution. Account and email erasure remain separate.

Reads return today and the previous 89 UK days. Every increment and each
authorised full daily notices send prunes older rows, including on idle days.
Dry runs and targeted retries do not prune. Check scheduler success and
`funnel_prune_failed` alerts. If the job stops, physical expiry can lag.
Before turning counts off, arrange to clear the aggregate table or continue
daily `select public.kw_funnel_prune()` until empty. Only the service role
has API execute grants. The unlinked report requires the flag and the existing
local admin gate. Use a loopback-only development server with synthetic data.
It refuses production, disables indexing and displays no raw requests.

## Before any release

- Obtain independent Tier 2 review and Ben's approval. Reconcile the public
  privacy notice and “nothing saved or sent” wording before enabling counts.
  Keep the legacy session tracker and external script inactive on every build,
  including rollback. Review route access separately.
- Run the PostgreSQL tests. Verify role grants, rollup and expiry on the
  intended deployment, including a day with no traffic and an outage drill.
  Confirm a daily job exists before collection. Do not enable email to test it.
- Check host, proxy and database logging, backups, retention and access.
  Network infrastructure sees transport metadata. This code cannot verify its
  handling. Assess small counts and keep the report internal.
- Inspect actual browser requests on the approved build with synthetic inputs,
  including navigating away to urgent help. Verify no cookies, identifiers,
  input, query strings or referrers, and no requests with the flag off.
