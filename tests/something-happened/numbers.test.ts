import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as shared from "../../features/something-happened/words";
import * as sharedWords from "../../features/something-happened/words-shared";
import * as accountWords from "../../features/something-happened/words-account";
import * as bullyingWords from "../../features/something-happened/words-bullying";
import * as phoneWords from "../../features/something-happened/words-phone";
import * as pictureWords from "../../features/something-happened/words-picture";
import * as spendingWords from "../../features/something-happened/words-spending";
import { Path } from "../../features/something-happened/ui/frame";
import { account } from "../../features/something-happened/ui/account";
import { bullying } from "../../features/something-happened/ui/bullying";
import { money } from "../../features/something-happened/ui/money";
import { numbers } from "../../features/something-happened/ui/parts";
import { phone } from "../../features/something-happened/ui/phone";
import { picture } from "../../features/something-happened/ui/picture";
import { spending } from "../../features/something-happened/ui/spending";
import type { Plan } from "../../features/something-happened/ui/plan";
import { SomethingHappened } from "../../features/something-happened/ui/path";

const day = "2027-01-11";
const on = { on: day, ref: "" };
const NATIONS = ["england-wales", "scotland", "ni"];
const FOUR = ["england", "wales", "scotland", "ni"];
/** Every answer that changes which words are shown, for every problem. */
const answers: [Plan<never, never, never>, object, Record<string, unknown[]>][] = [
  [money, {}, { who: [null, "me", "adult", "child", "shared"], nation: [null, ...NATIONS], outcome: [null, "agreed", "refused"], payment: ["transfer", "card"], noBank: [false, true], contacts: [{}, { bank: on, complaint: on }] }],
  [phone, {}, { who: [null, "child"], kind: [null, "lost", "stolen"], open: [null, "yes", "no"], card: [null, "yes", "no"], insured: [null, "yes"], used: [null, "yes"], found: [false, true] }],
  [account, {}, { who: [null, "child"], money: [null, "yes", "no"], email: [null, "cant", "gone"], access: [null, "untried", "in", "out", "lost"], nation: [null, ...NATIONS] }],
  [bullying, {}, { crime: [null, "yes", "no"], school: [null, "yes", "no"], nation: [null, ...FOUR], home: [null, ...FOUR], contacts: [{}, { school: on, complaint: on }], finalAnswer: [false, true] }],
  [picture, {}, { kind: [null, "sexual", "other"], pressure: [null, "yes", "no"], advice: [null, "yes", "no"], left: [false, true], school: [null, "yes", "no", "later"], contacts: [{}, { removal: on, school: on }] }],
  [spending, {}, { shop: [null, "apple"], outcome: [null, "refused"], contacts: [{}, { refund: on }] }],
] as never;

function* every(options: Record<string, unknown[]>): Generator<Record<string, unknown>> {
  const [first, ...rest] = Object.entries(options);
  if (!first) { yield {}; return; }
  for (const value of first[1]) for (const others of every(Object.fromEntries(rest))) yield { [first[0]]: value, ...others };
}

// Wider than the pattern in parts.tsx on purpose, so a number written a new way is caught here. Never 159: it should be
// rung from a phone the scammer has no hold on, so it stays plain text.
const PLAIN = /\b(?:999|112|101|111|105|119|116 ?\d{3}|0\d[\d ]{4,}\d)\b/;

describe("phone numbers", () => {
  it.each(answers.map(([plan, , options]) => [(plan as { problem: string }).problem, plan, options] as const))("%s: every number on every step can be tapped", (_, plan, options) => {
    const left = new Set<string>();
    for (const answer of every(options)) {
      const page = renderToStaticMarkup(createElement(Path as never, { plan, day, initial: { ...(plan as { empty: object }).empty, ...answer } } as never));
      for (const [, href, words] of page.matchAll(/<a[^>]*href="tel:([^"]*)"[^>]*>([^<]*)</g)) expect(words.replace(/^Call /, "").replace(/ /g, "")).toBe(href);
      // Told not to dial 101 from two networks in Northern Ireland, before there is a 101 to press: on the page, and in each step.
      for (const part of [page, ...page.split(/<h3>/).slice(1)]) {
        const press = part.indexOf('href="tel:101"');
        if (press >= 0) { expect(part.indexOf("instead of 101.")).toBeGreaterThan(-1); expect(part.indexOf("instead of 101.")).toBeLessThan(press); }
      }
      for (const text of page.replace(/instead of 101\./g, "").replace(/<a[^>]*href="tel:[^>]*>[^<]*<\/a>/g, " # ").split(/<[^>]*>/)) if (PLAIN.test(text)) left.add(text);
      expect(page).not.toMatch(/<label[^>]*>(?:(?!<\/label>).)*<a /);
    }
    expect([...left]).toEqual([]);
  });
  it("never turns a reference into a number to dial", () => {
    const ref = "CAD 999 of 11-01";
    for (const [plan, record] of [
      [account, { access: "out", earlier: [{ on: day, ref, answerOn: null }] }], [picture, { kind: "sexual", pressure: "yes", earlierPolice: [{ on: day, ref }] }],
      [bullying, { crime: "yes", earlierPolice: [{ on: day, ref }] }], [money, { contacts: { bank: { on: day, ref } } }],
    ] as [{ empty: object }, object][]) {
      expect(renderToStaticMarkup(createElement(Path as never, { plan, day, initial: { ...plan.empty, ...record } } as never))).toContain(`>${ref}</span>`);
    }
  });
  it("also on the page that asks what happened", () => {
    expect(renderToStaticMarkup(createElement(SomethingHappened))).toContain('href="tel:999"');
  });
  it("dials every number written in the word files, including the short ones", () => {
    const words = JSON.stringify([shared, sharedWords, accountWords, bullyingWords, phoneWords, pictureWords, spendingWords]);
    const found = [...new Set(words.match(new RegExp(PLAIN, "g")))];
    expect(found).toEqual(expect.arrayContaining(["999", "101", "111", "116 123", "0800 1111", "0808 80 10 800"]));
    for (const number of found) expect(renderToStaticMarkup(createElement("p", null, numbers(`Call ${number}.`)))).toContain(`href="tel:${number.replace(/ /g, "")}"`);
  });
  it("leaves the words and any other number alone", () => {
    const line = "Spend £100 by 11 January 2027, within 24 hours. Call 0808 80 10 800 or 116 123.";
    expect(renderToStaticMarkup(createElement("p", null, numbers(line))).replace(/<[^>]*>/g, "")).toBe(line);
    expect(renderToStaticMarkup(createElement("p", null, numbers("£100, 2027-01-11, 1011, 47, 159")))).not.toContain("tel:");
  });
});
