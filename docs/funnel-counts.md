# Free tool counts · F8 privacy review

Tier 2 draft. No collection is authorised. F8 uses the existing
`/api/events` route and its `measurementEnabled()` check. The route must be
on the launch list. R0 (the free-only build), preview, study and
`LAUNCH_ALL=1` stay closed even if it is listed. The free **pages** below
can be measured only in an otherwise eligible build with
`NEXT_PUBLIC_FUNNEL_COUNTS=1` (off by default). Neither `/api/events` nor
`/admin/funnel` is on the ordinary release lists. Do not widen them to test.

## What crosses the boundary

| Action | Source | Count |
| --- | --- | --- |
| View | Client mount or pathname change on `/code-word`, `/start`, `/plan`, `/sample` or `/checklist` | One view for that tool. Both `/family-pact` counters remain held. |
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

The shared client sends one JSON field, for example `{"type":"view_code_word"}`,
with credentials omitted and no referrer. Tool requests are same-origin with
redirects disabled. The browser checks the exact current pathname. The server
checks that the named tool is on both the free and launch lists. It receives
no page URL to prove where a request originated. Same-origin checks cannot
authenticate anonymous counts. F8 mode skips session storage, ID generation,
the external script and legacy client events. There is no retry queue.

The shared allow-list in `lib/events.ts` includes F8's fixed `view_*` and
`share_*` names, `card_printed` and `opt_in_confirmed`. The latter is accepted
only from the server confirmation hook through the same daily handler. A
browser cannot assert a completed opt-in. The route rejects extra or duplicate
fields, unknown names and bodies over 4 KiB. F8 also rejects query strings,
referrers and cross-site submissions. Accepted writes return HTTP 202.
Database failures return 503 without details. The counter never logs or
forwards the request body, IP, user agent or headers.

## Storage, access and erasure

The original events still use the `events` table. Only F8 names go to
`kw_funnel_increment`, with no fallback to the original table.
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
