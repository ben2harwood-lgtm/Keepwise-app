# KW155 · Can a phone read a screenshot locally?

Team 9 · Tier 1 decision note · 16 December 2026 · **Pending Ben**

**Recommendation for Ben.** Allow a small, offline-capable English trial of Tesseract.js with
fictional screenshots only. Keep manual entry available. A reader that drops “don't” or changes
£10 to £100 can make the next decision worse. The trial should establish whether adults catch
those errors and save time compared with typing the important lines themselves.

This is a proposal. No reader has been installed, run or released by this spike. Earlier work
exists on a separate branch (local Git history `10e0b09`, `a17af86`). Reconcile it before
commissioning any implementation. Keep the PR 41 preview disabled. The [existing evaluation plan](../ultimate/FIN-00-RECEIPT.md)
separates local recognition from message analysis (SC4, SC7–8).

## Library card for Ben

| Decision | Proposed scope |
| --- | --- |
| Request | Evaluate one adult-selected PNG or JPEG at a time in an isolated browser worker. No account, paid service, remote recognition or third-party scripts. |
| Candidate | [Tesseract.js](https://github.com/naptha/tesseract.js) `7.0.0` and `tesseract.js-core` `7.0.0` (both Apache-2.0). Use one WebAssembly LSTM engine and English only. |
| Language | `@tesseract.js-data/eng` `1.0.0`, file `4.0.0_best_int/eng.traineddata.gz`. The package declares MIT. Verify the underlying trained data's provenance, redistribution terms and notices separately before bundling. |
| Cost to the phone | About 4.26 MiB estimated cold transfer with gzip. Nothing on ordinary page loads. Measure actual transfer, peak memory, time and battery on older phones before widening scope. |
| Alternative | [Ocrad.js](https://github.com/antimatter15/ocrad.js), a browser port of GNU Ocrad. A possible local baseline for simple printed Latin text. Check the port's GPL terms, build size and character coverage before considering distribution. No verified build or screenshot results here. Manual entry needs no reader download. |
| Conditions | Check pinned archives, install scripts, transitive dependencies, licences and notices. Assign one package/lockfile owner. Require independent Tier 2 review for any later handling of images or text. Keep any future feature default-off and unlinked. |
| Ben's decision | ☐ Trial only ☐ Defer and keep manual entry ☐ Decline Date ________. Any release needs separate approval. |

## What would download

Measured offline from npm archives matching all three SHA-512 integrity entries in
`a17af86:package-lock.json`. The asset selection follows that revision's
`scripts/check-anything/copy-ocr.mjs`. The standalone browser entry estimates the app's
import cost. Actual production transfer still needs measuring.

| One cold load | File bytes | Estimated transfer bytes |
| --- | ---: | ---: |
| Browser entry, `dist/tesseract.min.js` | 62,961 | 10,499 |
| Worker, `dist/worker.min.js` | 111,307 | 33,676 |
| One LSTM core, `*.wasm.js` (baseline, SIMD or relaxed SIMD) | 3,896,484–3,905,767 | 1,463,881–1,465,961 |
| English, already gzipped | 2,952,873 | 2,952,873 |

Estimate uses gzip level 6 for JavaScript, one compatible core per phone and no headers.
Without JavaScript compression the same files total 6.70–6.71 MiB. English expands to
5,199,098 bytes before engine overhead. Every extra language would need a separate pack and
separate testing. Do not infer a language from the picture and fetch it.

## Proposed data flow

**Acceptance rule.** KeepWise must never send the image or text off the device or retain
either after the session. This applies to partial reads, edits and errors too.

1. **Prepare before selection.** Only after an adult asks for the reader, load the fixed,
   versioned files from KeepWise. The v7 worker, core and language loaders can default to a CDN.
   Set all three paths explicitly, use a same-origin worker, disable library caching
   (`cacheMethod: 'none'`) and logging, and finish initialisation before enabling the picker.
   Once ready, the open tab must work offline. A cold offline start or missing file offers
   manual entry. No promise of offline reload and no remote fallback.
2. **Read locally.** From selection through clearing, allow no network activity in the reader
   or worker. Keep the file, name, metadata, decoded pixels, recognised words, edits and results
   in memory only. Pass pixels directly to the worker. Render inert text. Never follow a link,
   preview a domain, submit a form or send text to another checker automatically.
3. **Keep content out of every other channel.** No analytics, replay, console or error logs,
   crash reports, URLs (including fragments and data URLs), history state, clipboard writes,
   account sync, browser storage, caches or service-worker queues. Isolate the reader from shared
   telemetry and third-party scripts. Disable form restoration, spellcheck and translation
   where supported. Restrict scripts, workers, connections and form actions by browser policy.
4. **Review and clear.** Show the draft alongside the image for correction or redaction. Require
   explicit confirmation before any further local use. On clear, cancel, failure, timeout,
   backgrounding or exit, terminate the worker, close bitmaps, reset canvas, picker and text,
   drop references and ignore late replies. Clear again on history restoration. This boundary
   covers KeepWise behaviour. It cannot erase the original photo or control OS snapshots,
   keyboards, browser extensions or physical memory reclamation.

## How to test the boundary

Use a disposable browser profile and synthetic files only. Put distinct markers in the
filename, metadata, visible text, a fictional URL and a manual edit. Include a recognisable pixel
pattern. First prove the harness detects an intentionally attempted request, log and storage write
in a separate local test page. Keep only counts and pass/fail records.

| Exercise | Required evidence |
| --- | --- |
| Cold start online, then read and edit | Capture page, worker and service-worker traffic plus browser-level network events and test-server access logs. Only approved static files before selection. Zero requests or attempts afterwards, including blocked calls, beacons, sockets, image loads, navigation and unload. Fail even on opaque payloads with no readable marker. |
| Disconnect after ready, then reconnect | Compare the same fixture online and offline. Require the same draft and review path. Withhold each asset in turn on a clean start. Require manual entry and no third-party request. Watch for retries or queued sends after reconnect and restart. |
| Success, corrupt or oversized file, worker error, cancel, timeout, clear, back and reload | Intercept writes as they happen, including transient writes. Inspect analytics hooks, console, errors, URLs, history, cookies, web storage, IndexedDB, Cache Storage and service-worker messages. Fail on any content or derivative, including encoded forms. Check for empty fields, no restored image, no late result and no surviving worker. |

Repeat on an older iPhone with Safari and a low-memory Android phone with Chrome. Review the
exact shipped assets and all output paths independently. A pass covers only the tested build,
devices and cases. Any leak or unobservable channel holds the trial.

## Old phones and reading errors

**Proposed trial limits, still untested.** Check dimensions before full decode. Reject files
above 5 MiB, 3 million pixels or 4,096 pixels on either edge. Offer a smaller crop or manual
entry. At 3 million pixels one RGBA buffer costs 11.4 MiB. Three copies cost about 34.3 MiB
before the decoder, language data and WebAssembly heap. A compressed file limit alone misses this.
Use one worker, one pass, a 10-second recognition timeout and immediate cancel. No polling,
background work or automatic retries.

Record device, OS, browser, cold and warm times, peak process memory and recovery after clearing.
Compare ten reads against ten manual entries at fixed brightness and similar starting charge.
Record elapsed time, battery change and any heat, slowdown, tab reload or crash. Repeat noisy
battery readings. Stop on overheating, repeated timeouts or memory pressure. Keep manual entry
if the phone cannot sustain the trial.

Use held-out examples with tiny text, dark mode, bubbles in different columns, cropping,
compression, mixed scripts and emoji. Score missing lines, reading order and exact matches for
negations, amounts, digits and domains against the original. Count errors adults miss after
review, by case type, alongside completion time. Confidence alone cannot establish completeness.
Empty, partial or uncertain reads need a visible retry or manual route. Any unnoticed change to
the requested action holds further use pending redesign and retest.
