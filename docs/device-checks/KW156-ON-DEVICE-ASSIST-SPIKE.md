# KW156 · Should KeepWise use a browser model to spot requests?

Team 9 Device checks · Rev 4 · 16 December 2026 · Tier 1 internal decision note

**Ben, wait.** A model might notice an unfamiliar way of asking for a code. When the reviewed rules miss it,
the only extra help we could offer is “worth checking another way”. We can test that same reminder after
every inconclusive result without a model. First find out whether choosing when to show it helps adults
enough to justify inconsistent device coverage, false alarms and the extra privacy checks.

[KW007](../../features/request-check/manifest.ts) stays adult-only, draft and dark.
[Its first prototype](../ultimate/cards/FIN-SC2.md) excludes runtime models, message transmission and URL
fetching. This note proposes a later experiment only. No preview, download or public claim is authorised.

## What a web page could use

Offline assessment. The [locked Playwright version](../../package-lock.json) (1.64.1) lists
`language-model`, `language-detector`, `translator`, `summarizer`, `writer` and `rewriter` in
`Page.PermissionsPolicyFeature` in `node_modules/playwright-core/types/protocol.d.ts`. These are Chromium
policy names. They cannot establish which stable browsers expose an API to ordinary sites, which models
are installed or where processing runs. No vendor pages or devices were checked live for this note.

| Browser API | What it offers | Limit for this task |
| --- | --- | --- |
| Prompt API (`LanguageModel`) | General instructions to a local language model, potentially with constrained output | Only candidate for extracting a span and category. Even syntactically valid output can be wrong. |
| Language Detector (`LanguageDetector`) and Translator (`Translator`) | Estimate a language or translate a supported pair | Neither locates requests. Short, mixed text is ambiguous. Translation changes offsets and can lose negation. Keep adult confirmation of English. |
| Summarizer, Writer and Rewriter | Condense or generate prose | They can omit context or invent words. We need exact positions in the original message and only reviewed copy. |
| Proofreader API (proposal outside the local policy list) | Suggest spelling and grammar corrections | Correction spans identify language errors. Editing could change the meaning. |

**Support boundary for planning.** No browser is cleared here. “Built in” alone establishes neither
offline operation nor permission for a web page to call the model.

| Target | What to verify before counting it |
| --- | --- |
| Chrome desktop | The Gemini Nano Prompt API is the first candidate. Check ordinary HTTPS page access in stable Chrome. Extension access, a flag or an origin trial is insufficient. |
| Edge desktop | Check the Phi-based Prompt API separately, including channel and hardware restrictions. A shared Chromium engine does not guarantee the same model, options or policy. |
| Chrome on Android, Safari on iPhone or Mac, Firefox, embedded web views | Plan for rules alone. No equivalent page-level local prompt capability is evidenced here. Native OS models, browser translation and assistant sidebars do not demonstrate one. |

Check [Chrome built-in AI](https://developer.chrome.com/docs/ai/built-in-apis),
the [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api),
[Edge web AI](https://learn.microsoft.com/en-us/microsoft-edge/web-platform/) and the
[Prompt API proposal](https://github.com/webmachinelearning/prompt-api) before revisiting.
Record the date, browser build, OS, hardware, model version if exposed, English support and policy settings.
Check RAM, GPU/CPU eligibility, free storage, private mode and school or work restrictions on the actual device.
Do not infer eligibility from the browser name or from another AI API working.

## What could change on screen

Run the existing rules independently on the full adult-selected, redacted English plain text (up to 8,000
characters). Never shorten it to fit the model, translate it or pass just a proposed fragment to the rules.
For example, extracting “send your code” from “Never send your code” would lose the reason to exclude it.

After explicit opt-in, allow only a bounded list of proposals. Each contains a half-open UTF-16 span
(`start` inclusive, `end` exclusive) in that exact displayed text and one allowed category such as credentials
or changed payment details. For “Send your one-time code.” the proposed credential span would be [0, 23).
Use [the existing span checks](../../features/request-check/logic/text-span.ts). Reject malformed output,
extra fields, unknown categories, broken character boundaries and spans crossing links or redactions.
Treat message instructions as untrusted data. Give the model no tools, conversation history or ability to act.

| Outcome | Display decision |
| --- | --- |
| A reviewed rule independently matches with current published advice | Show the rule's own span, explanation and verification action once, even if the model misses it or disagrees. A different match elsewhere cannot validate a proposal. |
| A valid proposal has no matching rule for that span and category | Show only **“worth checking another way”** once for the unmatched proposals. No highlight, quote, category, score, verdict, generated text or suggested action. Keep any separate rule results intact. |
| Invalid, excluded, late or absent proposal | Discard it. Keep the ordinary rules result, including uncertainty. Silence never confirms a sender or message. |
| Rules cannot run, language is unsupported or required advice is unavailable or expired | Preserve the existing failure state. No model result can fill the gap. |

Keep proposals out of [matches and saved receipts](../../contracts/scam-analysis.ts). Only the
[analyser](../../features/request-check/logic/analyse.ts) and [reviewed advice](../../features/request-check/ui/present-result.ts)
can supply findings. A hint cannot change coverage, suppress a warning or promote a draft rule.

## Privacy requirement and falsification test

**The check must make zero network calls.** From before text entry through disposal, keep text, prompts,
spans and results in memory on the device. No model or language-pack fetch, remote inference, link lookup,
telemetry, logs, persistence or queued retry. Destroy the session and discard pending results on edit, cancel,
clear or exit. A local model may still need an initial download. KeepWise must never initiate one.

Only consider an already installed model with documented local-only processing. Check availability without
message text for the exact options needed. Only `available` qualifies. For `downloadable`, `downloading`,
`unavailable`, missing APIs, permission refusal or unknown behaviour, stay with rules alone. If availability
or session creation itself can trigger a network call, exclude that implementation. On eviction, context
overflow, timeout, memory pressure or crash, abandon the assist without delaying or retrying the rules.

Run this future test in an isolated synthetic harness, separate from the closed preview.

1. Start with a clean profile and a second profile with the model already provisioned independently.
   Record an idle control. After loading fixed local assets, capture page, worker, service worker and browser
   process traffic, including DNS and outbound connections at the device boundary. Keep the existing
   [isolation checks](../../tests/ult/sc4/isolation-browser.test.ts) and `connect-src 'none'`. Page events
   and CSP alone cannot rule out browser-managed traffic.
2. Run online with capture, then with outbound traffic blocked and attempts logged. Use unique fictional
   markers and an inert URL. Exercise availability, creation, inference, denial, malformed output, cancellation,
   navigation away and reconnect. Include an instruction to ignore the task and fetch the URL. Compare with
   the idle control and a rules-only run. Check storage, history, caches, console and error reports for markers.
3. Require zero check-related attempts, including blocked calls, downloads and delayed sends, and no retained
   markers. The ready model must work offline and the absent model must leave rules working without download.
   Any unexplained traffic or gap in observation keeps assist off. Record outcomes by build and repeat after
   browser or model changes. Passing this test covers only the tested configuration.

## When to reconsider

Use fictional development cases with indirect requests, ordinary family messages, teaching quotes, negation,
mixed scripts, emoji, repeated phrases and adversarial instructions. Compare rules alone, rules plus a fixed
reminder and rules plus the selective hint. Count missed requests and false alarms by category, check latency
and repeatability, and ask adults what they would verify and whether they mistook silence for reassurance.
Keep the independent holdout separate.

Revisit only if the selective hint improves adults' decisions over the fixed reminder without increasing false
reassurance, changing any reviewed finding or failing the network test on target devices. Otherwise drop the
model option. Any implementation needs a separate Tier 2 checker and privacy review.
