# KeepWise free site · independent accessibility check

**All human checks are pending.** The builder supplies this worksheet and the axe recorder.
An independent reviewer records the outcomes against one identified candidate. This pack
supports X1 and the accessible parts of X4. X2 privacy, X3 sources and wording, the wider
X4 walks and KW151 defensive checks each still need their own independent evidence.
See the [R0 release card](../release/R0-FREE-SITE.md) for the full scope and release holds.

## Prepare a run

1. Record the commit, build ID, verified R0 URL, date, reviewer, OS, browser and versions,
   screen reader and version, display size and print settings. Use a fresh signed-out profile.
   Keep billing off. Never enable preview, study or all routes, or open the scam checker.
2. Use fictional data only. Do not place calls, email, submit reports or contact services.
   Inspect external destinations without activating them. Keep evidence free of personal details.
3. Copy the table into the review record. For **every row**, do all seven checks below,
   including the page task and the shared navigation where present. Record each outcome
   separately. A dash means **untested**. Use **observed OK**, **issue** or **blocked**
   with evidence references. Only the independent reviewer may replace a dash.
4. Repeat the checklist, sample and generated plan on a phone, including print. Record the
   phone results separately. Recreate the plan via Start each time a new tab or reload loses it.

## Twelve priority free pages

This is a task-based selection from [R0](../../lib/release.ts). It covers entry, planning,
urgent help, printable tools, discovery and evidence. No traffic ranking is assumed.

| Path | Task to repeat | Keys | Reader | 200% | 400% | Motion | Print | Contrast |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | Find the urgent link and the first-phone choice. Distinguish their destinations and return home. | — | — | — | — | — | — | — |
| `/checklist` | Read the three ordered sections, invoke Print and locate the fictional sample link. | — | — | — | — | — | — | — |
| `/sample` | Identify the example, match a step to its limit and source, print and find the route to Start. | — | — | — | — | — | — | — |
| `/start` | Choose 11 to 12, child Android, adult iPhone. Try Back, toggle an app, then choose None yet or not sure and See my plan. Check focus and selection after each change. | — | — | — | — | — | — | — |
| `/plan` | Continue in the same tab. Find the pairing, ordered steps and sources. Print via the browser, then change an answer and verify the updated plan. | — | — | — | — | — | — | — |
| `/code-word` | Request a suggestion, enter fictional contact labels, try a practice choice and hear its feedback. Print both cards and check the suggested word stays off them. | — | — | — | — | — | — | — |
| `/first-hour` | Use a numbered jump link. Check where reading resumes, the order of warnings and the route to Emergency. | — | — | — | — | — | — | — |
| `/emergency` | Locate the relevant section by heading. Match each contact to its purpose on screen and paper. Leave contact links inactive. | — | — | — | — | — | — | — |
| `/guides` | Expand and close two source disclosures. Check each names its own guide and exposes its expanded state. | — | — | — | — | — | — | — |
| `/topics` | Traverse the area list from first to last. Match each name to its description and check card focus order. | — | — | — | — | — | — | — |
| `/everything-we-cover` | Jump to a late letter. Check the heading, next tab stop and area labels, then find the topics link. | — | — | — | — | — | — | — |
| `/trust` | Identify the current page in Trust centre navigation. Locate the evidence and correction log links. | — | — | — | — | — | — | — |

## Seven checks per page

1. **Keyboard only.** Start at the address bar, then Tab through to the footer and
   Shift+Tab back. Operate links with Enter and buttons or disclosures with Enter and Space.
   At narrow width open and close Menu. Check that hidden links leave the tab order.
   Confirm each stop is visible, unobscured, logical and escapable. Check focus again
   after updates, fragment jumps, browser Back and cancelling print.
2. **Screen reader.** Use a real pairing such as NVDA with Firefox or VoiceOver with
   Safari. Read the title, navigate by landmarks and headings, then list links and controls.
   Repeat the task without relying on sight. Check meaningful names, roles, group labels,
   pressed or expanded states, list order and the spoken result of changes or errors.
   Record missing, repeated or misleading speech verbatim using synthetic examples.
3. **200% zoom.** Start with a 1280 CSS pixel wide desktop viewport at 100%. Set browser
   page zoom to 200%, then repeat the task. Check wrapping, labels, focus visibility,
   menus and buttons. Look for lost text, overlap and controls covered by fixed elements.
4. **400% zoom.** Increase browser zoom to 400% (about 320 CSS pixels wide). Read and
   operate the page from top to bottom using vertical scrolling alone. Flag clipped text,
   two-axis scrolling for ordinary content and unreachable actions. Record actual width.
   Reset to 100%. A resized window alone does not test browser zoom.
5. **Reduced motion.** Observe the task at the default setting, then enable Reduce Motion
   in the OS, reload and repeat it. Compare transitions, scrolling and state changes.
   Flag nonessential movement that persists or feedback that disappears with motion off.
6. **Monochrome print.** Open browser print preview, using the page button too where offered.
   Select A4, black and white, backgrounds off. Inspect each sheet and a monochrome copy.
   Check reading order, page breaks, long links, lists, card edges, numbers and warnings.
   Verify essential content and selected states survive without colour. Note any missing
   content separately from intentionally omitted navigation and editing controls.
7. **Colour contrast.** In light and dark schemes use a contrast analyser. Measure normal,
   hover, focused, selected and error states where present. Sample the weakest background
   behind text, including gradients and translucent panels. Record colour pairs and ratios.
   Check at least 4.5:1 for ordinary text, 3:1 for large text (24 CSS px or 18.67 px bold)
   and 3:1 for essential control boundaries, state indicators and focus cues against
   adjacent colours. Confirm links, warnings and choices have a cue beyond colour.

For each issue or blocker record the route and state, check, steps, expected and observed
behaviour, effect on the task, redacted evidence, owner and retest result with build ID.
Flag inaccessible urgent help immediately. Keep unresolved items open and repeat affected
checks after a fix. Do not carry human outcomes across builds.

## Record the automated baseline

On a machine with local loopback, installed repo dependencies and Chromium, use a clean
checkout of the candidate. In one terminal build and serve that same checkout locally.

```sh
unset KEEPWISE_PREVIEW KEEPWISE_STUDY LAUNCH_ALL
export KEEPWISE_RELEASE=r0 BILLING_MODE=off NEXT_TELEMETRY_DISABLED=1
npm run build
npm start -- --hostname 127.0.0.1 --port 3101
```

After a successful build and startup, in a second terminal at the same root run the
following. Set `CHROME_PATH` to the installed Chrome executable if Playwright has no
managed Chromium. Stop the local server after capture.

```sh
node scripts/accessibility-baseline.mjs
```

The recorder writes `docs/launch/accessibility-axe-baseline.json` only after all scans
finish. Attach the generated file to the review and match its build ID to `.next/BUILD_ID`.
A failed command leaves any previous report stale. Missing evidence means **unmeasured**.

Expect 12 pages × 4 [axe views](../../scripts/gate/config.json) (375 and 1280 pixels,
light and dark, reduced motion). Each fresh browser context scans the initial document
with default axe rules. The plan uses the fictional Start answers above. Each row records
rule IDs, impacts and affected targets separately for violations and incomplete checks.
Investigate both, especially contrast on gradients. An empty array or exit zero gives
no human verdict. Open menus, later form states, real zoom, speech, motion and paper
still require the independent walk. The normal release gate remains separate.
