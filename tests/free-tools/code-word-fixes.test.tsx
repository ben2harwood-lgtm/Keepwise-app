import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "../safety/approved";
import { claims } from "../../content/claims/register.json";
import { waitingOrApproved } from "../helpers/switch-state";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Fixes = typeof import("../../lib/free-tools/code-word-fixes");
const page = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/free-tools/code-word-fixes", async (original) => ({ ...(await original<Fixes>()), codeWordFixesHeld: () => held }));
  const { default: CodeWord } = await import("../../app/code-word/page");
  return parsePage(renderToStaticMarkup(<CodeWord />)).text.replace(/\s+/g, " ");
};
function findComponent<Props>(node: unknown, component: React.ComponentType<Props>): React.ReactElement<Props> | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) return node.map(child => findComponent(child, component)).find(Boolean);
  const element = node as React.ReactElement<{ children?: unknown }>;
  return element.type === component ? node as React.ReactElement<Props> : findComponent(element.props?.children, component);
}
/** The practice call's answers, with the words shown after each choice. */
const answers = async (held: boolean) => {
  await page(held);
  const { default: CodeWord } = await import("../../app/code-word/page");
  const { TryIt } = await import("../../components/free-tools/TryIt");
  return findComponent(CodeWord(), TryIt)!.props.options.map(({ label, why }) => `${label} ${why}`).join(" ");
};
afterEach(() => { vi.doUnmock("../../lib/free-tools/code-word-fixes"); vi.resetModules(); });

const OLD = [
  "a two-minute delay costs nothing",
  "A real emergency survives a callback",
  "Older relatives may be targeted most",
  "Ask for our word if you like",
  "ask them for the word. Never say it for them.",
  "and he said it before you asked",
  "Money, codes or secrecy asked for?",
];
/** Unsafe or unsupported in either version, so gone from the held page too (Astra R41 J01-7, J01-6, J01-12, J01-14 to J01-16). */
const NEVER = [
  "a two-minute delay costs nothing",
  "A real emergency survives a callback",
  "Older relatives may be targeted most",
  "told off for checking",
  "Ask for our word if you like",
  "ask them for the word",
  "Close the page and it's gone",
  "Prints on one page",
  "85 × 54",
  "Fridge card, A5",
  "Bank worries: 159",
  "Call 159.",
];
const builder = async (fixed: boolean) => {
  vi.resetModules();
  const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
  const { CODE_WORD_FIXES } = await import("../../lib/free-tools/code-word-fixes");
  return renderToStaticMarkup(<CodeWordBuilder fixes={fixed ? CODE_WORD_FIXES : undefined} />);
};
const cardText = (html: string, label: string) => parsePage(html.split(`aria-label="${label}"`)[1].split("</div><p")[0]).text.replace(/^>/, "").replace(/\s+/g, " ").trim();

describe("family code word: Astra B35 and B36", () => {
  it("keeps the existing page, printable cards and practice answers word for word by default", async () => {
    // The held version, by the mock, so this still holds once the real switch opens (Astra RB10 J01-3).
    const text = await page(true);
    const { default: CodeWord } = await import("../../app/code-word/page");
    const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
    expect(findComponent(CodeWord(), CodeWordBuilder)!.props).toStrictEqual({ fixes: undefined });
    // Visible text and answers as on 5dfe892d8, with CLM-8948 in shared words item 5's newest form after Hang up. (round 4).
    expect(createHash("sha256").update(text + "\n" + await answers(true)).digest("hex")).toBe("ae9add922a5ed663060b3afd400a4f0df97a7fe526d40b3ec675ef8f8700d191");
  });

  it("keeps the corrections out of the browser bundle for the builder", async () => {
    const { CODE_WORD_FIXES: FIX, HELD_BANK } = await import("../../lib/free-tools/code-word-fixes");
    const { outputFiles } = buildSync({
      entryPoints: ["components/free-tools/CodeWordBuilder.tsx"],
      bundle: true, packages: "external", write: false, outdir: "out",
    });
    const script = outputFiles.find(file => file.path.endsWith(".js"))!.text;
    expect(script).toContain(HELD_BANK);
    // The landline line (CLM-8948) shows in the held version too, so only the corrected-only lines are checked here.
    for (const line of [FIX.EMERGENCY.collect, FIX.ON_A_CALL.now]) expect(script).not.toContain(line);
  });

  it("uses the registered doorstep condition and lead-in on the corrected page", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const doorstep = claims.find(c => c.id === "CLM-423-326")!.wording.split(". ")[1];
    const lead = claims.find(c => c.id === "CLM-424-652")!.wording.split(", ").slice(0, 2).join(", ") + ",";
    expect(FIX.EMERGENCY.collect.endsWith(doorstep)).toBe(true);
    expect(FIX.ON_A_CALL.now.startsWith(lead)).toBe(true);
    for (const [id, wording] of [["CLM-522-001", FIX.EMERGENCY.collect], ["CLM-522-002", FIX.ON_A_CALL.now], ["CLM-8948", FIX.LINE_CHECK]]) {
      const row = claims.find(c => c.id === id);
      expect(row).toMatchObject({ wording, surfaces: expect.arrayContaining(["/code-word"]) });
      expect(waitingOrApproved(row)).toBe(true);
    }
    expect(claims.find(c => c.id === "CLM-522-002")!.lines).toContain(FIX.ON_A_CALL.callBack);
  });

  it("shows the new lines only once Ben has approved every one", async () => {
    const { codeWordFixesHeld, CODE_WORD_FIXES, SIGNED_999, LANDLINE, BANK, HELD_BANK, SIGN_IN_CODE } = await import("../../lib/free-tools/code-word-fixes");
    const { NOW_TITLE: _label, ...rest } = CODE_WORD_FIXES;
    const lines: string[] = Object.values(rest).flatMap((line) => (typeof line === "string" ? [line] : Object.values(line)));
    if (!codeWordFixesHeld()) expect(unapproved(lines)).toEqual([]);
    // The shared lines reused here are already signed or approved word for word.
    expect(unapproved([SIGNED_999, SIGN_IN_CODE])).toEqual([]);
    // Except the landline and bank lines: Astra failed Ben's signed words site-wide on 28 Dec (SAME-FAULT-landline.md),
    // so the shared words replace them and wait for Ben (CLM-422-488, 964, 965).
    // Once Ben approves them (CLM-422-488, 964, 965 approved by name and date), none is left waiting; until then all three wait.
    const shared = ["CLM-422-488", "CLM-422-964", "CLM-422-965"].map((id) => claims.find((c) => c.id === id));
    if (shared.every((c) => c?.status === "approved")) {
      for (const c of shared) expect(waitingOrApproved(c as never), c!.id).toBe(true);
      expect(unapproved([LANDLINE, BANK, HELD_BANK])).toEqual([]);
    } else expect(unapproved([LANDLINE, BANK, HELD_BANK])).toEqual([LANDLINE, BANK, HELD_BANK]);
  });

  it("shows no line waiting for Ben while held", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(true);
    const html = parsePage(await builder(false)).text.replace(/\s+/g, " ");
    // Held: the joined build's held lines (Astra's earlier findings), never the pending corrections.
    // The line check comes before the callback in the label (round-2 dashboard words CLM-8817).
    expect(text).toContain("Hang up and check the line first. Then ring his saved number.");
    expect(text).not.toContain("Hang up and ring his saved number");
    // The landline line is the one exception: the held version's old words failed Astra's check too (28 Dec,
    // SAME-FAULT-landline.md), so both versions show the shared words, pending Ben (CLM-422-511, CLM-8948).
    const { NOW_TITLE: _label, LINE_CHECK: _line, ...rest } = FIX;
    const pending: string[] = Object.values(rest).flatMap((line) => (typeof line === "string" ? [line] : Object.values(line)));
    for (const line of pending) {
      expect(text, line).not.toContain(line);
      expect(html, line).not.toContain(line);
    }
    expect(text).not.toContain("Hide suggestion");
  });

  it("held: only Ben's signed and approved lines are added, and the unsafe ones are gone (Astra R41 J01-7)", async () => {
    const { SIGNED_999, HELD_BANK } = await import("../../lib/free-tools/code-word-fixes");
    const text = `${await page(true)} ${await answers(true)}`;
    for (const line of NEVER) expect(text, line).not.toContain(line);
    expect(text).not.toContain("Ask, never offer");
    // 999 before step 1, and on both cards; the bank's own number on both cards.
    expect(text.indexOf(SIGNED_999)).toBeGreaterThan(-1);
    expect(text.indexOf(SIGNED_999)).toBeLessThan(text.indexOf("Choose your word together, out loud"));
    const html = await builder(false);
    for (const label of ["Wallet card preview", "Fridge card preview"]) {
      const card = cardText(html, label);
      expect(card.startsWith(SIGNED_999) || card.indexOf(SIGNED_999) < card.indexOf("Stop.")).toBe(true);
      expect(card).toContain(SIGNED_999);
      expect(card).toContain(HELD_BANK);
    }
    expect(cardText(html, "Wallet card preview").indexOf(SIGNED_999)).toBe(0);
  });

  it("puts what to do now first, before any step, once open: 999, the line, the bank, the callback, then 101 (Astra Q03)", async () => {
    const { CODE_WORD_FIXES: FIX, CODE_WORD_LANDLINE: LANDLINE, BANK } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(false);
    const step1 = text.indexOf("Choose your word together, out loud");
    // 999 (a crime happening now and someone coming to collect included), the watching question, hang up and the line
    // check, the bank (shared words SETTLED order D, C, A, bank), then the callback, and only then 101, Report Fraud and Northern Ireland (Q03 J01-1 to J01-3).
    // Astra roll-53 Q02 J01-2 and shared words SETTLED 29 Dec: 101 and its Northern Ireland line come after the callback.
    const order = [FIX.EMERGENCY.now, FIX.EMERGENCY.collect, FIX.WATCHING, `${FIX.ON_A_CALL.now} ${LANDLINE}`, `${FIX.OTHERWISE} ${BANK}`, FIX.PASSWORD_OR_CODE, `${FIX.ALREADY.ask} ${FIX.ALREADY.link}`, FIX.ON_A_CALL.callBack, FIX.REPORT, FIX.NI_NETWORK];
    for (const line of order) {
      expect(text.indexOf(line), line).toBeGreaterThan(-1);
      expect(text.indexOf(line), line).toBeLessThan(step1);
    }
    expect(order.map((line) => text.indexOf(line))).toEqual(order.map((line) => text.indexOf(line)).sort((a, b) => a - b));
    // Nothing before 999, and no 101 before the line check (Q03 J01-1).
    const box = text.slice(text.indexOf(FIX.NOW_TITLE), step1);
    expect(box.slice(FIX.NOW_TITLE.length).trim().startsWith(FIX.EMERGENCY.now)).toBe(true);
    // No 101 before the line check (Q03 J01-1). Since Astra roll-53 Q02 J01-2 and shared words SETTLED 29 Dec, shared words
    // item 2's 101 sentence comes straight after the callback, with the network line straight after that (Q03 J01-2).
    expect(box.indexOf("101")).toBeGreaterThan(box.indexOf(LANDLINE));
    // Shared words item 3, with its Scotland exception, straight after the callback, then B straight after it.
    expect(box.indexOf("101")).toBeGreaterThan(box.indexOf(FIX.REPORT));
    expect(box.slice(box.indexOf(FIX.ON_A_CALL.callBack) + FIX.ON_A_CALL.callBack.length, box.indexOf(FIX.REPORT)).trim()).toBe("");
    expect(box.slice(box.indexOf(FIX.REPORT) + FIX.REPORT.length, box.indexOf(FIX.NI_NETWORK)).trim()).toBe("");
    expect(box).not.toContain("still happening");
    expect(FIX.REPORT).toContain("In Scotland, also call 999 if the scam is happening right now. Elsewhere, for other ongoing scams, call 101.");
    expect(FIX.REPORT).toContain("If you live in Scotland or it happened there, and it isn't happening now, call Police Scotland");
    expect(box.indexOf("Report Fraud")).toBeGreaterThan(box.indexOf(LANDLINE));
    // Every Northern Ireland mention is after the callback: item 3's own, then B. B only once on the panel.
    expect(box.indexOf("Northern Ireland")).toBeGreaterThan(box.indexOf(FIX.ON_A_CALL.callBack));
    expect(box.split(FIX.NI_NETWORK)).toHaveLength(2);
    // The bank before ringing anyone back (Q03 J01-3).
    expect(box.indexOf(BANK)).toBeLessThan(box.indexOf(FIX.ON_A_CALL.callBack));
    // The network line right after the 101s (Q03 J01-2).
    expect(box.slice(box.indexOf(FIX.REPORT) + FIX.REPORT.length, box.lastIndexOf(FIX.NI_NETWORK)).trim()).toBe("");
    // Said once: not again at the foot of the page.
    expect(text.split(FIX.WATCHING)).toHaveLength(2);
  });

  it("puts Ben's landline line before every callback once open, and never changes the shared rule (R41 J01-8)", async () => {
    const { CODE_WORD_FIXES: FIX, CODE_WORD_LANDLINE: LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    const { CALLBACK_RULE } = await import("../../components/free-tools/CallbackCard");
    const text = `${await page(false)} ${await answers(false)}`;
    // Each sentence that tells someone to call back, outside the cards' own ordered steps, has the landline line just before it.
    // The box above step 1 puts the bank between the line check and the callback (Astra Q03 J01-3): checked above.
    const callbacks = [FIX.HANG_UP_FIRST.rest, FIX.WORD_WHY.callBack, FIX.KEEP_TALKING.callBack, FIX.RULE_WHY.callBack];
    for (const callBack of callbacks) {
      const at = text.indexOf(callBack);
      expect(at, callBack).toBeGreaterThan(-1);
      expect(text.slice(0, at).trimEnd().endsWith(LANDLINE), callBack).toBe(true);
    }
    // The shared rule keeps its words as joined (other pages use it), with the landline line above it.
    expect(CALLBACK_RULE).toBe("If a call, voice note, text or video asks for money, a code, a password or secrecy, we stop and hang up. We never give anyone a code or a password. We call back on a number we already have, even if they sound right and even if they know our code word.");
    // Corrected: no "Our rule" box, because the shared rule goes from hanging up straight to calling back (Astra Q18 J01-1).
    expect(text).not.toContain(CALLBACK_RULE);
    const step2 = text.indexOf("Agree the callback rule");
    const order = [FIX.RULE_WHY.lead, LANDLINE, FIX.RULE_WHY.callBack].map((line) => text.indexOf(line, step2));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(step2);
    // Held: the box as before.
    expect(await page(true)).toContain(CALLBACK_RULE);
    // No callback without the check: the old joined wording is gone.
    for (const old of ["hang up, then call back", "Hang up and call back on his saved number", "takes the pressure off: then call back"]) expect(text, old).not.toContain(old);
  });

  it("uses the reviewer's words exactly (R39 J01-4, J01-5 and J01-2; shared words part 3 and 4)", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    // Astra roll-41 Q01 J01-1 (W1.7), her words, in place of Ben's signed landline line on the corrected page and cards only.
    const { CODE_WORD_LANDLINE, LANDLINE: SIGNED_LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    // Preserve the original practice answer. Only the corrected version uses round 2 throughout.
    expect(SIGNED_LANDLINE).toBe("Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999.");
    // One landline line on /code-word, CLM-8948 (shared words item 5, newest form); the household plan keeps CLM-422-964.
    expect(CODE_WORD_LANDLINE).toBe(claims.find(c => c.id === "CLM-8948")!.wording);
    const open = `${await page(false)} ${await answers(false)} ${parsePage(await builder(true)).text}`;
    const held = `${await page(true)} ${await answers(true)} ${parsePage(await builder(false)).text}`;
    for (const text of [open, held]) expect(text).not.toMatch(/someone whose voice|different phone if you can|another phone|is your only phone/);
    expect(held).toContain(SIGNED_LANDLINE);
    // CLM-8948 shows in the held page as on the base (step 2 and If it has already happened); the held practice answer keeps its own.
    expect(await answers(true)).not.toContain(CODE_WORD_LANDLINE);
    expect(open).not.toMatch(/On the same landline|10 to 15 minutes/);
    expect(open.split(CODE_WORD_LANDLINE).length).toBeGreaterThan(5);
    // Astra roll-39 Q01 J01-1 and J01-2, her words; the cards keep shared words item 2 without its 101 sentence.
    expect(FIX.EMERGENCY.now).toBe("Danger, threats of violence or can't stay safe? Scammer there or someone coming for cash, cards or valuables? Get away if you can and call 999 now. Don't risk injury to protect valuables. Live in Scotland or did it happen there? Call 999 now if the scam is happening right now. Use another line if possible. Hang up on the scammer if safe. Can't get through or still connected? If safe, ask someone nearby to call 999.");
    expect(FIX.EMERGENCY.collect).toBe("Your bank or the police will never come to your home to collect money or your card. If safe, don't hand anything over.");
    expect(FIX.ON_A_CALL.now).toBe("Otherwise, if safe, hang up if a call worries you.");
    expect(FIX.ON_A_CALL.callBack).toBe("Call the person on their usual number.");
    const panel = open.slice(open.indexOf(FIX.NOW_TITLE), open.indexOf("Choose your word together, out loud"));
    const next = panel.slice(panel.indexOf(FIX.WATCHING) + FIX.WATCHING.length).trimStart();
    expect(next.startsWith(`${FIX.ON_A_CALL.now} ${CODE_WORD_LANDLINE}`)).toBe(true);
    expect(panel.split(CODE_WORD_LANDLINE)).toHaveLength(2);
    expect(panel).toContain(FIX.EMERGENCY.collect);
    expect(open).not.toContain("Don't hand anything over.");
    // Astra roll-39 Q01 J01-4 and J01-5, her words; "so safely" is shared words item 9's "that without risk".
    expect(FIX.PAID).toBe("Sent money or shared bank details? If you're afraid of someone who watches your accounts or phone, get domestic abuse advice first from a device they can't check. Call your bank on the number on your card or statement as soon as you can do that without risk. Use another line or check the landline is clear first.");
    expect(FIX.ORIGINAL).toBe("Call their original number, even if they know our word. If they rang your landline, use another line or check it's clear first.");
    // Shared words item 1, word for word, as the household plan has it (CLM-422-401).
    const { PLAN_SAFETY } = await import("../../lib/household/plan-safety-copy");
    expect(FIX.WATCHING).toBe(PLAN_SAFETY.watched);
    expect(FIX.WATCHING).toBe("Could someone who hurts or controls you be watching this device or your accounts? If you’re afraid of them, don’t change anything yet. Use a device they can’t check and get domestic abuse advice first.");
    // Shared words item 4, the page version (Astra Q03 J01-2), and item 3 (28 Dec, with its Scotland exception of 29 Dec), word for word.
    expect(FIX.NI_NETWORK).toBe("In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.");
    expect(FIX.REPORT).toBe("Call 999 in an emergency, including if a crime is happening now or a serious crime is about to happen. In Scotland, also call 999 if the scam is happening right now. Elsewhere, for other ongoing scams, call 101. If you live in Scotland or it happened there, and it isn't happening now, call Police Scotland on 101 from Scotland or 0300 426 0101 from elsewhere in the UK. For non-emergencies in England and Wales, call 101 if the victim is vulnerable, the suspect is known or easily identified in the UK, or a crime is about to happen. In Northern Ireland, call the police on 101 if it happened in the last 24 hours, if you know who did it and they live in Northern Ireland, if the victim may be vulnerable, or if the police could preserve evidence or prevent a loss. For other scams in England, Wales or Northern Ireland, report to Report Fraud at reportfraud.police.uk or on 0300 123 2040.");
  });

  it("removes the unsafe and unsupported lines, and never asks for the word before hanging up", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = `${await page(false)} ${await answers(false)}`;
    for (const line of [...OLD, ...NEVER]) expect(text).not.toContain(line);
    expect(text).not.toContain("call straight back");
    expect(text).not.toContain("school office");
    // Step 1 says hang up first, then the landline check, then call (R41 J01-8).
    const { CODE_WORD_LANDLINE: LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    expect(text.split(`${FIX.HANG_UP_FIRST.lead} ${LANDLINE} ${FIX.HANG_UP_FIRST.rest}`)).toHaveLength(2);
  });

  it("practice answer: checked separately, then who to try, then 999", async () => {
    const { CODE_WORD_FIXES: FIX, SIGNED_999 } = await import("../../lib/free-tools/code-word-fixes");
    const NOW = FIX.EMERGENCY.now;
    const held = await answers(true);
    expect(held).not.toContain("a two-minute delay costs nothing");
    expect(held).not.toContain("A real emergency survives a callback");
    expect(held).toContain(SIGNED_999);
    const open = await answers(false);
    const { CODE_WORD_LANDLINE: LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    // 999 first in every answer, then hang up, the landline check and only then the callback (Astra Q18 J01-1).
    // The page's own 999 sentence, not Ben's shorter list: two different lists never sit together (shared words item 0).
    expect(open).toContain(`${FIX.RIGHT_LABEL} ${NOW} ${FIX.RIGHT_WHY} ${LANDLINE} ${FIX.NO_ANSWER}`);
    expect(open).toContain(`${NOW} ${FIX.WORD_WHY.lead} ${LANDLINE} ${FIX.WORD_WHY.callBack}`);
    expect(open).toContain(`${NOW} ${FIX.KEEP_TALKING.lead} ${LANDLINE} ${FIX.KEEP_TALKING.callBack}`);
    expect(open).not.toContain(SIGNED_999);
    // The answer you pick says hang up, then ring from a different line: never "call back" first (CLM-422-471, round 4).
    expect(FIX.RIGHT_LABEL).toBe("Hang up, then ring his saved number from a different phone line.");
    expect(open).not.toContain("Say you'll call back");
  });

  it("says who to tell when someone at home is the danger, and never to share a code", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(false);
    for (const line of [FIX.MESSAGE.lead, `${FIX.TELL} ${FIX.AFRAID} ${FIX.MESSAGE.callBack}`, FIX.TELL, FIX.AFRAID, FIX.CHILDLINE, FIX.PRACTISE, FIX.PRIVATELY, FIX.REMEMBER, FIX.WATCHING]) expect(text).toContain(line);
  });

  it("warns before the first box, and gives both cards the same five short steps in order, with no 101 (Astra Q03)", async () => {
    const { CODE_WORD_FIXES: FIX, CODE_WORD_LANDLINE: LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    const html = await builder(true);
    expect(html.indexOf(FIX.CARDS_SEEN.replace(/'/g, "&#x27;"))).toBeLessThan(html.indexOf("<input"));
    const wallet = cardText(html, "Wallet card preview");
    const fridge = cardText(html, "Fridge card preview");
    // 999 (crime happening now, someone coming to collect), hang up and check the line, the bank, the callback, and never
    // a password, PIN or code (Q03 J01-1 to J01-3).
    const steps = [FIX.EMERGENCY.now, FIX.EMERGENCY.collect, FIX.WALLET_ASKED, LANDLINE, FIX.PAID, FIX.ORIGINAL, FIX.NO_ANSWER, FIX.PASSWORD_OR_CODE, FIX.NEVER_TELL];
    expect(fridge.indexOf(FIX.NO_ANSWER)).toBeGreaterThan(fridge.indexOf(FIX.ORIGINAL));
    expect(fridge.indexOf(FIX.NO_ANSWER)).toBeLessThan(fridge.indexOf(FIX.NEVER_TELL));
    for (const side of [wallet, fridge]) {
      expect(side.indexOf(FIX.EMERGENCY.now)).toBe(0);
      for (const line of steps) expect(side, line).toContain(line);
      expect(steps.map((line) => side.indexOf(line))).toEqual(steps.map((line) => side.indexOf(line)).sort((a, b) => a - b));
      // Nothing about reporting: no 101, Report Fraud or Northern Ireland numbers on either card.
      for (const words of ["101", "Report Fraud", "0300 123 2040", "0300 426 0101", "028 9065 0222", "Northern Ireland", "159"]) expect(side, words).not.toContain(words);
      expect(side).not.toMatch(/told off/);
    }
    // The fridge card's heading comes after the 999 lines.
    expect(fridge.indexOf("Our family callback rule")).toBeGreaterThan(fridge.indexOf(FIX.EMERGENCY.collect));
    // The wallet card's first face: 999 and hanging up; the second: the line check, the bank and the callback; the third: the numbers.
    const faces = html.split('aria-label="Wallet card preview"')[1].split(/class="[^"]*walletFace[^"]*"/).slice(1).map((face) => parsePage(`<div ${face}`).text.replace(/\s+/g, " "));
    // Four folded faces at 8pt, not smaller type (fresh reader on e264201c8): 999 and hanging up; the line check, the bank and the
    // callback; the numbers and "No answer?"; the recovery line and never a password (round 5, roll-124 J01-3: print fit checked
    // with code-word-print-fit.mjs, every box full, each face 54 mm).
    expect(faces).toHaveLength(4);
    expect(faces[3]).toContain(FIX.PASSWORD_OR_CODE);
    // The line check is on the second face, whole, before the bank: the first has no room for it in print (code-word-print-fit.mjs).
    expect(faces[0]).toContain(FIX.WALLET_ASKED);
    expect(faces[1]).toContain(LANDLINE);
    expect(faces[1].indexOf(LANDLINE)).toBeLessThan(faces[1].indexOf(FIX.PAID));
    expect(faces[1].indexOf(FIX.PAID)).toBeGreaterThan(-1);
    expect(faces[2].indexOf(FIX.NO_ANSWER)).toBeGreaterThan(-1);
    expect(faces[3].indexOf(FIX.NEVER_TELL)).toBeGreaterThan(-1);
  });

  it("prints a contact's number in full, without the domestic zero after +44 (Astra Q03 J01-5)", async () => {
    vi.resetModules();
    const { cardNumber } = await import("../../components/free-tools/CodeWordBuilder");
    // From the same digits the check reads (Astra roll-39 Q02 J01-3).
    expect(cardNumber("+44 07700 900123")).toBe("+44 7700 900123");
    expect(cardNumber("+44 (0)7700 900 123")).toBe("+44 7700 900123");
    expect(cardNumber("+44 (0) 7700 900 123")).toBe("+44 7700 900123");
    expect(cardNumber("+44 (020) 7946 0000")).toBe("+44 20 7946 0000");
    expect(cardNumber("+44 (07700) 900123")).toBe("+44 7700 900123");
    expect(cardNumber("+447700900123")).toBe("+44 7700 900123");
    expect(cardNumber("0044 07700 900123")).toBe("+44 7700 900123");
    expect(cardNumber(" 07700 900123 ")).toBe("07700 900123");
    expect(cardNumber("020.7946.0000")).toBe("020 7946 0000");
    expect(cardNumber("0303 123 4567")).toBe("0303 123 4567");
    expect(cardNumber("016977 3123")).toBe("016977 3123");
    expect(cardNumber("+44 1632 960000")).toBe("+44 1632 960000");
    // UK grouping from the same digits (fresh reader on e264201c8).
    expect(cardNumber("0121 496 0000")).toBe("0121 496 0000");
    expect(cardNumber("01214960000")).toBe("0121 496 0000");
    expect(cardNumber("+44 (0)121 496 0000")).toBe("+44 121 496 0000");
    expect(cardNumber("0118 496 0000")).toBe("0118 496 0000");
    expect(cardNumber("020 7946 0000")).toBe("020 7946 0000");
    expect(cardNumber("01632 960000")).toBe("01632 960000");
    expect(cardNumber("07700 900123")).toBe("07700 900123");
    for (const n of ["0121 496 0000", "020 7946 0000", "01632 960000", "016977 3123", "07700 900123", "0303 123 4567"]) {
      expect(cardNumber(n).replace(/\D/g, ""), n).toBe(n.replace(/\D/g, ""));
    }
    // What printing reads is what the check passed: every accepted UK form prints with no domestic zero after +44.
    const { unusableNumber } = await import("../../components/free-tools/CodeWordBuilder");
    // A number with a digit missing in a big city area can't be dialled (roll-96 Q14 J01-3).
    for (const n of ["0121 496 000", "0118 496 000", "+44 161 496 000"]) expect(unusableNumber(n), n).toBe(true);
    for (const n of ["+44 (0)20 7946 0000", "+44 (020) 7946 0000", "+44 020 7946 0000", "0044 (0)16977 3123"]) {
      expect(unusableNumber(n), n).toBe(false);
      expect(cardNumber(n), n).toMatch(/^\+44 [1-9]/);
    }
  });

  it("never suggests the page's example pair, kettle zebra (Astra Q03 J01-7)", async () => {
    vi.resetModules();
    const { suggestWord, isExamplePair } = await import("../../components/free-tools/CodeWordBuilder");
    expect(isExamplePair("kettle", "zebra")).toBe(true);
    expect(isExamplePair("kettle", "pebble")).toBe(false);
    // Force the generator onto kettle (21st of 30) and zebra (24th of 30) first: it must pick again.
    const picks = [21, 24, 21, 24, 0, 0];
    const spy = vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => { array[0] = picks.shift() ?? 0; return array; }) as never);
    try {
      expect(suggestWord()).toBe("amber pebble");
      expect(picks).toEqual([]);
    } finally {
      spy.mockRestore();
    }
    for (let i = 0; i < 200; i++) expect(suggestWord()).not.toBe("kettle zebra");
  });

  it("scopes the privacy line to KeepWise, before the suggestion and the boxes, and turns off spellcheck (Astra Q03 J01-4)", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    expect(FIX.PRIVACY).toBe("KeepWise doesn't save or send what you type here. Your keyboard or screen reader might keep it.");
    const open = await page(false);
    for (const absolute of ["Nothing saved or sent", "Nothing you type here is saved or sent", "save or receive", "isn't saved or sent anywhere"]) expect(open, absolute).not.toContain(absolute);
    const html = await builder(true);
    const text = parsePage(html).text.replace(/\s+/g, " ");
    expect(text.indexOf(FIX.PRIVACY)).toBeGreaterThan(-1);
    expect(text.indexOf(FIX.PRIVACY)).toBeLessThan(text.indexOf("Suggest a word pair"));
    expect(text.indexOf(FIX.PRIVACY, text.indexOf("Add the numbers you"))).toBeLessThan(text.indexOf("Card title (optional)"));
    expect(open.indexOf(FIX.PRIVACY)).toBeLessThan(open.indexOf("Choose your word together, out loud"));
    const inputs = html.match(/<input[^>]*>/g) ?? [];
    expect(inputs.length).toBe(10);
    for (const input of inputs) {
      expect(input).toMatch(/spellCheck="false"/i);
      expect(input).toMatch(/autoCorrect="off"/i);
      expect(input).toMatch(/autoCapitalize="off"/i);
      expect(input).toMatch(/autoComplete="off"/i);
    }
    // Held: as before.
    expect(await builder(false)).not.toMatch(/spellcheck/);
  });

  it("warns about listeners before a suggested word, offers clear and one card at a time, and promises no size", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const html = await builder(true);
    const text = parsePage(html).text.replace(/\s+/g, " ");
    expect(text.indexOf(FIX.LISTENERS)).toBeGreaterThan(-1);
    expect(text.indexOf(FIX.LISTENERS)).toBeLessThan(text.indexOf("Suggest a word pair"));
    for (const line of [FIX.COPIES, FIX.PREVIEW, FIX.PRINT.wallet, FIX.PRINT.fridge, FIX.PRINT.clear]) expect(text, line).toContain(line);
    expect(text).not.toMatch(/Close the page and it/);
    expect(text).not.toMatch(/\d+ × \d+ mm|A5/);
    const css = (await import("node:fs")).readFileSync("components/free-tools/FreeTools.module.css", "utf8");
    expect(css).toMatch(/\.preview\[data-kw-print-only="wallet"\] \.fridgeSlot/);
    expect(css).toMatch(/\.preview\[data-kw-print-only="fridge"\] \.walletSlot/);
  });

  it("puts Ben's landline line above the bank on the wallet card too, in the tighter print layout", async () => {
    const { CODE_WORD_LANDLINE: LANDLINE, CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    vi.resetModules();
    const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
    const wallet = (html: string) => parsePage(html.split('aria-label="Wallet card preview"')[1].split("</div><p")[0]).text.replace(/\s+/g, " ");
    const open = wallet(renderToStaticMarkup(<CodeWordBuilder fixes={FIX} />));
    expect(open.indexOf(LANDLINE)).toBeGreaterThan(-1);
    expect(open.indexOf(LANDLINE)).toBeLessThan(open.indexOf(FIX.PAID));
    const held = renderToStaticMarkup(<CodeWordBuilder />);
    expect(wallet(held)).not.toContain(LANDLINE);
    // Checked at full size with every box at its limit (tests/free-tools/code-word-print-fit.mjs): the held card is one
    // 85.6 x 54 mm face; the corrected card is three such faces, folded.
    expect(held).not.toMatch(/walletFold/);
    expect(renderToStaticMarkup(<CodeWordBuilder fixes={FIX} />)).toMatch(/walletFold/);
    const css = (await import("node:fs")).readFileSync("components/free-tools/FreeTools.module.css", "utf8");
    expect(css).toMatch(/@media print[\s\S]*\.walletCard\.walletFixed \{[^}]*font-size: 6\.5pt/);
    // Never taller than a wallet: a fixed height, not min-height (R41 J01-16).
    const print = css.slice(css.indexOf("@media print"));
    expect(print).toMatch(/\.walletCard \{[^}]*\bheight: 54mm/);
    expect(print).not.toMatch(/min-height: 54mm/);
    expect(print).toMatch(/\.walletFold \.walletFace \{[^}]*\bheight: 54mm/);
  });

  it("flags a contact with only a name or only a number", async () => {
    const { halfFilled } = await import("../../components/free-tools/CodeWordBuilder");
    expect(halfFilled({ name: "Mum", number: "" })).toBe(true);
    expect(halfFilled({ name: " ", number: "07700 900123" })).toBe(true);
    expect(halfFilled({ name: "Mum", number: "07700 900123" })).toBe(false);
    expect(halfFilled({ name: "", number: "" })).toBe(false);
  });

  it("flags a number nobody could dial, keeps it off the cards, and keeps blank cards blank (R41 J01-13)", async () => {
    const { unusableNumber, needsCheck, cardPeople } = await import("../../components/free-tools/CodeWordBuilder");
    for (const bad of ["abc", "1", "999", "0770O 900123", "07700 900123 ext 4", "1234567890123456"]) expect(unusableNumber(bad), bad).toBe(true);
    // An incomplete or overlong UK mobile (Astra Q18 J01-5): 11 digits from 07, 12 after + from +44 7.
    for (const bad of ["07700 90", "07700 9001", "07700 9001234", "+44 7700 90", "+44 7700 9001234", "+44 (0)7700 900", "0044 7700 900"]) expect(unusableNumber(bad), bad).toBe(true);
    for (const ok of ["07700 900123", "+44 7700 900123", "+447700900123", "+44 (0)7700 900 123", "+44 (0) 7700 900 123", "0044 7700 900123", "020.7946.0000", "01632 960000", ""]) expect(unusableNumber(ok), ok).toBe(false);
    // Astra Q03 J01-5: incomplete London numbers, and other incomplete or unknown UK numbers, need checking.
    for (const bad of ["020 7946", "020 7946 000", "020 7946 00000", "01632 960", "0303 123 456", "7700 900123", "0800 1111", "+44 20 7946", "+44 (0)20 7946 000", "+0 1234 5678", "+44"]) expect(unusableNumber(bad), bad).toBe(true);
    // UK numbers only (Astra roll-39 Q02 J01-4): no numbering data for other countries here, so +1 212 555 010 fails, and
    // so does any other overseas number, which the page says (FIX.UK_ONLY).
    for (const bad of ["+1 212 555 010", "+1 (212) 555-0100", "+33 6 12 34 56 78", "0033 6 12 34 56 78", "+353 1 234 5678"]) expect(unusableNumber(bad), bad).toBe(true);
    // A complete UK number after +44 with its domestic zero is accepted, and printed without it (cardNumber).
    for (const ok of ["+44 07700 900123", "+44 020 7946 0000", "0303 123 4567", "+44 20 7946 0000"]) expect(unusableNumber(ok), ok).toBe(false);
    // 01 numbers can have 10 digits (016977 3123); 02, 03 and 07 still need 11.
    for (const ok of ["016977 3123", "016977 2123", "01697 73123", "+44 16977 3123", "+44 (0)16977 3123", "0044 016977 3123"]) expect(unusableNumber(ok), ok).toBe(false);
    // Nine digits after the zero only where Ofcom has them: Bolton does, Cambridge doesn't (roll-106 Q11 J01-5), and Appleby doesn't (roll-113 Q03 J01-1).
    for (const ok of ["01204 61123", "+44 1204 61123", "01768 88123", "01223 123456", "017683 23456"]) expect(unusableNumber(ok), ok).toBe(false);
    for (const bad of ["01223 12345", "+44 1223 12345", "01697 12345", "0161 496 000", "01204 12345", "017683 2345", "+44 17683 2345"]) expect(unusableNumber(bad), bad).toBe(true);
    for (const bad of ["016977 012", "016977 0123", "016977 4123", "+44 16977 9123", "020 7946 012", "0303 123 456", "07700 90012", "+44 20 7946 012", "+44 7700 90012", "01632 9600000"]) expect(unusableNumber(bad), bad).toBe(true);
    expect(cardPeople([{ name: "Mum", number: "07700 90" }], true)).toEqual([]);
    expect(needsCheck({ name: "Mum", number: "07700 90" })).toBe(true);
    expect(needsCheck({ name: "Mum", number: "abc" })).toBe(true);
    expect(needsCheck({ name: "Grandad", number: "1" })).toBe(true);
    expect(needsCheck({ name: "", number: "" })).toBe(false);
    const rows = [{ name: "Mum", number: "abc" }, { name: "Grandad", number: "07700 900123" }, { name: "", number: "" }, { name: "Sam", number: "" }];
    expect(cardPeople(rows, true)).toEqual([{ name: "Grandad", number: "07700 900123" }]);
    expect(cardPeople([{ name: "", number: "" }], true)).toEqual([]);
  });

  it("opens the corrected version by the one switch, with only the two required conditional uses of 'safe' (Astra Q18)", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const src = (await import("node:fs")).readFileSync("lib/free-tools/code-word-fixes.ts", "utf8");
    expect(src.match(/export const codeWordFixesHeld = \(\): boolean => (true|false);/g)).toHaveLength(1);
    const open = `${await page(false)} ${await answers(false)}`;
    for (const line of [FIX.EMERGENCY.now, FIX.EMERGENCY.collect, FIX.UK_ONLY, FIX.RIGHT_LABEL, FIX.REPORT, FIX.NI_NETWORK, FIX.PASSWORD_OR_CODE, FIX.PRIVACY]) expect(open, line).toContain(line);
    const { NOW_TITLE: _label, ...rest } = FIX;
    for (const line of Object.values(rest).flatMap((line) => (typeof line === "string" ? [line] : Object.values(line)))) {
      // Only the settled shared words: D's two lines, and C's Otherwise, if safe, (round 4).
      const checked = line === FIX.EMERGENCY.collect ? line.replace("If safe, don't hand anything over.", "")
        : line === FIX.EMERGENCY.now ? line.replace("can't stay safe?", "").replace("Hang up on the scammer if safe.", "").replace("If safe, ask someone nearby", "")
        : line === FIX.PASSWORD_OR_CODE ? line.split("If it's safe and").join("")
        : line === FIX.ON_A_CALL.now || line === FIX.OTHERWISE ? line.replace("Otherwise, if safe,", "") : line;
      expect(checked, line).not.toMatch(/\b(?:safe|safely|protected|guarantee\w*)\b/i);
    }
  });

  it("covers a password or a sign-in code given away, after the watching question (Astra Q18 J01-3)", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    expect(FIX.PASSWORD_OR_CODE).toMatch(/^Gave away a password or a sign-in code\?/);
    const text = await page(false);
    expect(text.indexOf(FIX.WATCHING)).toBeLessThan(text.indexOf(FIX.PASSWORD_OR_CODE));
    expect(text.indexOf(FIX.WATCHING)).toBeLessThan(text.indexOf(FIX.OTHERWISE));
    // Both cards name codes, passwords and PINs.
    const html = await builder(true);
    for (const label of ["Wallet card preview", "Fridge card preview"]) {
      const card = cardText(html, label);
      expect(card, label).toContain(FIX.NEVER_TELL);
      expect(FIX.NEVER_TELL).toMatch(/password, PIN or one-time login code/);
    }
  });
});

describe("Astra RB10 (corrected /code-word, round 4)", () => {
  it("J01-1: the watched-person condition comes before the password advice", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const watched = FIX.PASSWORD_OR_CODE.indexOf("could be watching");
    expect(watched).toBeGreaterThan(-1);
    expect(watched).toBeLessThan(FIX.PASSWORD_OR_CODE.indexOf("change the password"));
  });
  it("J01-2: the child's part sends them to a trusted adult before any checking or ringing back", async () => {
    const { CODE_WORD_FIXES: FIX, CODE_WORD_LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(false);
    const part = text.slice(text.indexOf("It works both ways"), text.indexOf("If it has already happened"));
    expect(part.indexOf(FIX.TELL)).toBeGreaterThan(-1);
    expect(part).not.toContain(CODE_WORD_LANDLINE);
    expect(part).not.toContain("Call the person using a number you already know.");
    expect(part.indexOf(FIX.TELL)).toBeLessThan(part.indexOf("Ask the adult to check who contacted you."));
  });
});

describe("Astra roll-24 Q02 W1.5 (CLM-422-474)", () => {
  it("doesn't assume the account has a password", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    // Round 5, Astra roll-124 J01-3: the whole recovery under the condition, ROUND-5.md's words exactly.
    expect(FIX.PASSWORD_OR_CODE).toBe("Gave away a password or a sign-in code? If someone who hurts or controls you could be watching, get domestic abuse advice first from a device they can't check, and don't change anything yet. Otherwise, if you can get in, change the password if there is one, then sign out all other devices. If it's safe and you can't get in, start the service's own account recovery: type its address yourself. If it's safe and you used that password anywhere else, change it there too.");
    const html = await builder(true);
    for (const label of ["Wallet card preview", "Fridge card preview"]) expect(cardText(html, label).replace(/&#x27;/g, "'")).toContain(FIX.PASSWORD_OR_CODE);
  });
});
