# Mac companion for a one-off set-up check

Phase 4 · Team 9 Device checks · Tier 1 design draft · Internal only

**Decision for Ben — go or no-go?** Is it worth testing whether an adult can use a
one-off Mac DNS result to resolve a set-up question the browser check leaves open?
A **go** would authorise a private feasibility trial on adult-owned Macs only.
A **no-go** leaves the browser and home network work in place with no installation
for families. Neither decision authorises spending, distribution or release.

## What would the extra step tell a family?

An adult has selected a family DNS filter on their Mac. Their browser still reaches
a test site. The useful next question is whether the Mac's own name lookup also
returns an ordinary answer. A browser can use its own DNS service, so the two
results can differ without anyone changing a family rule.

| Check | What it can tell the adult | Where it stops |
| --- | --- | --- |
| KW162 · browser set-up | Whether the published Cloudflare test images appeared blocked or reachable in that browser on that network at that time, with controls for connection failures. | It cannot establish which filter acted or how macOS resolves the same name. |
| KW163 · home network | Compares the latest home Wi-Fi and mobile data runs in the same browser when both have a clear result for the same test. Includes a dated router walkthrough. | It suggests where filtering might happen. It cannot read router settings. Ticks record the adult's actions. |
| Proposed Mac helper · KW027 | One IPv4 lookup through the Mac's system resolver for the fixed Cloudflare Families malware test name, with connection checks. | No conclusion about IPv6, browsers, other apps, routers, other devices or a child's activity. |

KW162 and KW163 are [merged but dark](../../features/browser-check/manifest.ts).
Keep the [network comparison](../../features/browser-check/logic/compare.ts) and
[router steps](../../features/browser-check/ui/setup-steps.ts) there. Never feed
a Mac result into that comparison or combine the results into a household score.

## One run, started and stopped by the adult

1. On their own unmanaged Mac, the adult chooses the supported preset, reviews the
   fixed requests below and can decline before anything runs. No child account,
   child device or sign-in is needed.
2. Follow the [Ultimate amendment](../ultimate/FIN-00-RECEIPT.md#engineering-design)
   for the first trial. A developer runs a small read-only command-line probe with
   the adult present. It performs only the fixed checks, writes one local results
   file and exits. No native window, website control channel or local listener.
3. The adult selects that file in the existing [local reader](../../features/dns-check/ui/index.tsx).
   Reuse the [classifier](../../features/dns-check/logic/classify.ts) and dated
   receipt. With both controls passed and a current result on a supported build,
   a recognised blocking answer means a block was observed in this test.
   An ordinary validated answer means the expected block was absent. Neither
   identifies the provider responsible.
4. Unsupported build, failed control, stale or uncertain cache, changed connection,
   cancellation or ambiguous answer means **couldn't verify**. Explain why.
   The adult can check the active network and preset themselves and start a new run.
   An old receipt stays dated. The helper never changes settings or disables a VPN.

The [draft adapter](../../features/dns-check/adapter/cloudflare-families.ts) lists
no supported Mac builds and has no HTTPS control origin. Keep the preview on
fictional examples until those gaps are resolved and tested. No live probe here.

## What stays on the Mac

- The [results file](../../contracts/probe-result.ts) contains only the method and
  version fields, OS build, times, stability and cache states, control outcomes,
  answer category and completion status. No raw addresses, Wi-Fi names, device
  identifiers or family details. Use a private, non-synced local folder and show
  the adult how to delete the file. Clearing the tab does not delete files on disk.
- The reader processes the file in the tab. Clear receipts on request or when
  leaving. Keep any explicitly saved copy local. No upload, account history,
  household sync, remote report, telemetry or third-party tracking.
- **The check needs a connection.** Explain the fixed test and benign control DNS
  lookups and a fresh HTTPS challenge before consent. The resolver sees the names.
  The control service receives a random challenge. Each can see connection metadata
  such as the source IP address. Send no cookies, identity, results or file. Review
  endpoint logging and retention before any trial. Never visit the test site,
  inspect traffic or accept arbitrary destinations.

## Trust and misuse

**Surveillance.** No monitoring of a child, screen capture, keystrokes, messages,
browsing history, app use or location. No hidden mode, login item, background
service, scheduled checks or alerts to a parent. A family should be able to see
when the check starts, what it reads and when it ends.

**Parent–child trust.** On a shared Mac, explain the purpose together before
running anything. Let either person stop. If someone is uncomfortable, leave
the helper off and use the walkthrough. A mismatch is a reason to check the
set-up together. It gives no evidence that a child bypassed a rule.

## Installation and signing if the trial earns a family app

Keep the [FIN-P3 trial](../ultimate/cards/FIN-P3.md) developer-operated. For a
later direct download, propose a signed, notarised app that an adult opens by
hand, runs once and can remove by quitting and deleting the app and local files.
Require ordinary user permissions. No administrator password, device management,
root certificate, network extension, Accessibility or Screen Recording access.
Stop on an unexpected prompt or signing warning. Never ask a family to bypass it.

- **Ben would need to provide** an authorised test Mac and network for the trial.
  Before distribution, confirm paid Apple Developer Program membership, the
  publishing identity and who may sign and submit builds for notarisation.
  Keep credentials and private keys with the authorised signer. Agree who owns
  updates, withdrawal, support and costs before committing to distribution.
- **Release owner** would confirm current Apple requirements for direct distribution,
  sign with the authorised Developer ID Application identity, notarise and staple
  the ticket, then check the downloaded build on a clean Mac. Test opening,
  cancellation, removal and deletion of saved files. No account or approval is assumed.

**Stop after the trial unless there is a clear benefit.** Require G-MAC evidence
on three real set-ups, including filter on, filter off, broken connectivity and
stale results after a change. In adult walkthroughs (G-ADULTS), check that people
can explain conflicting browser and Mac results, say what was never observed and
choose a useful next step. If the walkthrough alone works as well, drop the install.
Any implementation needs separate privacy and technical review. Keep distribution
and all entry points off by default pending Ben's release decision.
