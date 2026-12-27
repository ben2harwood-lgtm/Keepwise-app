import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "../safety/approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Fixes = typeof import("../../lib/free-tools/code-word-fixes");
const page = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/free-tools/code-word-fixes", async (original) => ({ ...(await original<Fixes>()), codeWordFixesHeld: () => held }));
  const { default: CodeWord } = await import("../../app/code-word/page");
  return parsePage(renderToStaticMarkup(<CodeWord />)).text.replace(/\s+/g, " ");
};
/** The practice call's answers, with the words shown after each choice. */
const answers = async (held: boolean) => {
  await page(held);
  const { default: CodeWord } = await import("../../app/code-word/page");
  const { TryIt } = await import("../../components/free-tools/TryIt");
  const find = (node: unknown): React.ReactElement<{ options: { label: string; why: string }[] }> | undefined => {
    if (!node || typeof node !== "object") return undefined;
    if (Array.isArray(node)) return node.map(find).find(Boolean);
    const element = node as React.ReactElement<{ children?: unknown }>;
    return element.type === TryIt ? element as never : find(element.props?.children);
  };
  return find(CodeWord())!.props.options.map(({ label, why }) => `${label} ${why}`).join(" ");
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

describe("family code word: Astra B35 and B36", () => {
  it("shows the new lines only once Ben has approved every one", async () => {
    const { codeWordFixesHeld, CODE_WORD_FIXES, SIGNED_999, LANDLINE, BANK } = await import("../../lib/free-tools/code-word-fixes");
    const { NOW_TITLE: _label, ...rest } = CODE_WORD_FIXES;
    const lines = Object.values(rest).flatMap((line) => (typeof line === "string" ? [line] : Object.values(line)));
    if (!codeWordFixesHeld()) expect(unapproved(lines)).toEqual([]);
    // The shared lines reused here are already signed or approved word for word.
    expect(unapproved([SIGNED_999, LANDLINE, BANK])).toEqual([]);
  });

  it("keeps the page as before while held", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(true);
    expect(text).toContain("Say you'll call straight back");
    expect(text).toContain("Ask, never offer");
    expect(text).toContain("Prints on one page");
    expect(text).not.toContain(FIX.ON_A_CALL);
    expect(text).not.toContain(FIX.WALLET_ASKED);
  });

  it("puts what to do now first, before any step, once open", async () => {
    const { CODE_WORD_FIXES: FIX, SIGNED_999, LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(false);
    const step1 = text.indexOf("Choose your word together, out loud");
    for (const line of [SIGNED_999, FIX.ON_A_CALL, LANDLINE, `${FIX.ALREADY.ask} ${FIX.ALREADY.link}`]) {
      expect(text.indexOf(line)).toBeGreaterThan(-1);
      expect(text.indexOf(line)).toBeLessThan(step1);
    }
    expect(text.indexOf(SIGNED_999)).toBeLessThan(text.indexOf(FIX.ON_A_CALL));
  });

  it("removes the unsafe and unsupported lines, and never asks for the word before hanging up", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = `${await page(false)} ${await answers(false)}`;
    for (const line of OLD) expect(text).not.toContain(line);
    expect(text).not.toContain("call straight back");
    expect(text).not.toContain("school office");
    expect(text).not.toContain("Prints on one page");
    // Step 1 and the fridge card both say hang up first.
    expect(text.split(`${FIX.HANG_UP_FIRST.lead} ${FIX.HANG_UP_FIRST.rest}`)).toHaveLength(3);
  });

  it("practice answer: checked separately, then who to try, then 999", async () => {
    const { CODE_WORD_FIXES: FIX, SIGNED_999 } = await import("../../lib/free-tools/code-word-fixes");
    expect(await answers(true)).toContain("a two-minute delay costs nothing");
    const open = await answers(false);
    expect(open).toContain(`${FIX.RIGHT_LABEL} ${FIX.RIGHT_WHY} ${FIX.NO_ANSWER} ${SIGNED_999}`);
    expect(open).toContain(FIX.WORD_WHY);
  });

  it("says who to tell when someone at home is the danger, and never to share a code", async () => {
    const { CODE_WORD_FIXES: FIX } = await import("../../lib/free-tools/code-word-fixes");
    const text = await page(false);
    for (const line of [FIX.MESSAGE, FIX.TELL, FIX.AFRAID, FIX.CHILDLINE, FIX.PRACTISE, FIX.PRIVATELY, FIX.REMEMBER, FIX.WATCHING]) expect(text).toContain(line);
  });

  it("warns before the first box, and puts the password, the fallback and 999 on both cards", async () => {
    const { CODE_WORD_FIXES: FIX, SIGNED_999 } = await import("../../lib/free-tools/code-word-fixes");
    vi.resetModules();
    const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
    const html = renderToStaticMarkup(<CodeWordBuilder fixed />);
    expect(html.indexOf(FIX.CARDS_SEEN.replace(/'/g, "&#x27;"))).toBeLessThan(html.indexOf("<input"));
    const card = (label: string) => parsePage(html.split(`aria-label="${label}"`)[1].split("</div><p")[0]).text.replace(/\s+/g, " ");
    const wallet = card("Wallet card preview");
    const fridge = card("Fridge card preview");
    expect(wallet).toContain(FIX.WALLET_ASKED);
    expect(wallet).toMatch(/password/);
    for (const side of [wallet, fridge]) {
      expect(side).toContain(SIGNED_999);
      expect(side).toContain(FIX.NO_ANSWER);
    }
    expect(fridge).toContain(FIX.NEVER_TELL);
    expect(fridge).toContain(FIX.NORTHERN_IRELAND);
    expect(fridge.indexOf("10 to 15 minutes")).toBeLessThan(fridge.indexOf("159"));
  });

  it("puts Ben's landline line above 159 on the wallet card too, in the tighter print layout", async () => {
    const { LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    vi.resetModules();
    const { CodeWordBuilder } = await import("../../components/free-tools/CodeWordBuilder");
    const wallet = (html: string) => parsePage(html.split('aria-label="Wallet card preview"')[1].split("</div><p")[0]).text.replace(/\s+/g, " ");
    const open = wallet(renderToStaticMarkup(<CodeWordBuilder fixed />));
    expect(open.indexOf(LANDLINE)).toBeGreaterThan(-1);
    expect(open.indexOf(LANDLINE)).toBeLessThan(open.indexOf("159"));
    const held = renderToStaticMarkup(<CodeWordBuilder />);
    expect(wallet(held)).not.toContain(LANDLINE);
    // Measured at 48 mm with four contacts and a backup in Chromium print emulation; the held card keeps its old layout.
    expect(held).not.toMatch(/walletFixed/);
    expect(renderToStaticMarkup(<CodeWordBuilder fixed />)).toMatch(/walletFixed/);
    const css = (await import("node:fs")).readFileSync("components/free-tools/FreeTools.module.css", "utf8");
    expect(css).toMatch(/@media print[\s\S]*\.walletCard\.walletFixed \{[^}]*font-size: 6\.5pt/);
  });

  it("flags a contact with only a name or only a number", async () => {
    const { halfFilled } = await import("../../components/free-tools/CodeWordBuilder");
    expect(halfFilled({ name: "Mum", number: "" })).toBe(true);
    expect(halfFilled({ name: " ", number: "07700 900123" })).toBe(true);
    expect(halfFilled({ name: "Mum", number: "07700 900123" })).toBe(false);
    expect(halfFilled({ name: "", number: "" })).toBe(false);
  });
});
