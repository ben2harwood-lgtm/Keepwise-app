import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CallResult, MessageResult } from "../../components/check-anything/CheckAnything";
import { CALL_QUESTIONS, callVerdict } from "../../features/check-anything/logic/call";
import { checkText, type CheckOptions } from "../../features/check-anything/logic/check";
import { checkMode, checkRelease } from "../../features/check-anything/release";

function message(text: string, options: Partial<CheckOptions> = {}) {
  const outcome = checkText(text, checkRelease, { today: "2026-12-08", mode: checkMode, ...options });
  return renderToStaticMarkup(<MessageResult outcome={outcome} text={text} headingRef={null} />);
}

function summary(html: string) {
  const rows = [...html.matchAll(/<p><strong>(.*?)<\/strong> (.+?)<\/p>/g)];
  expect(rows.map((row) => row[1])).toEqual(["What I looked at", "What I could not check", "Do this now"]);
  const lines = rows.map((row) => row[2]);
  expect(lines.join(" ")).not.toMatch(/\b(safe|protected|guarantee)\b|can.t verify/i);
  return lines;
}

describe("Guided calls and voice notes", () => {
  it("asks about money, secrecy and staying on the line first", () => {
    const [money, secrecy, line] = CALL_QUESTIONS;
    expect(money).toMatchObject({ id: "ask", text: expect.stringMatching(/move money/i) });
    expect(secrecy).toMatchObject({ id: "pressure", text: expect.stringMatching(/keep it secret/i) });
    expect(line).toMatchObject({ id: "control", text: expect.stringMatching(/stay on the line/i) });
  });

  it.each(["yes", "unsure"] as const)("responds immediately to %s and prioritises money or control", answer => {
    expect(callVerdict({ pressure: answer })).toBe("second-look");
    expect(callVerdict({ pressure: answer, ask: answer })).toBe("check-first");
    expect(callVerdict({ control: answer, pressure: answer })).toBe("check-first");
    expect(callVerdict({ ask: "no", pressure: "no", control: "no" })).toBe("unanswered");
  });

  it.each(["check-first", "second-look", "nothing-matched"] as const)("links %s to the callback rule and code word", verdict => {
    const html = renderToStaticMarkup(<CallResult verdict={verdict} />);
    expect(html).toMatch(/href="\/code-word#step-rule">[^<]*callback rule/i);
    expect(html).toMatch(/href="\/code-word#step-word">[^<]*code word/i);
    expect(html).toContain("never replaces calling back");
    // The only allowed "safe": the quoted scam phrase in the bank/police line (same allowance as the programme and household tests).
    expect(html).toContain("never ask you to move money to a &quot;safe account&quot;");
    expect(html.replace("&quot;safe account&quot;", "")).not.toMatch(/\b(safe|protected|guarantee)\b/i);
  });
});

describe("Checker verdict summaries", () => {
  it.each([
    ["Hi Mum this is my new number. Can you send me £300?", "check-first", /number you.*always had/i],
    ["https://bit.ly/3xYz", "second-look", /open .*app yourself/i],
    ["See you at 6 for tea", "nothing-matched", /number you already know/i],
    ["", "could-not-check", /paste or type/i],
  ] as const)("gives a concrete action for %s", (text, verdict, action) => {
    const html = message(text);
    expect(html).toContain('data-verdict="' + verdict + '"');
    const [looked, limit, now] = summary(html);
    expect(looked).toMatch(text.startsWith("https") ? /address/i : text ? /words/i : /no .*text/i);
    expect(limit).toMatch(text.startsWith("https") ? /who runs/i : /who sent/i);
    expect(now).toMatch(action);
  });

  it.each([
    ["check-first", "https://paypa1.com/login", false],
    ["second-look", "https://bit.ly/3xYz", false],
    ["nothing-matched", "https://www.gov.uk/check-vehicle-tax", false],
    ["could-not-check", "https://www.gov.uk/check-vehicle-tax", true],
  ] as const)("gives a Do this now line for %s with a link", (verdict, text, partOfMessage) => {
    const html = message(text, { partOfMessage });
    expect(html).toContain('data-verdict="' + verdict + '"');
    expect(summary(html)[2]).toBe("Open the app yourself or type the web address you already know.");
  });

  it("offers an app or a typed website alongside a known number", () => {
    expect(summary(message("See you at 6 for tea"))[2]).toContain("or their app or a website you type yourself");
  });

  it.each(["check-first", "second-look", "nothing-matched"] as const)("uses answers and a callback for %s calls", (verdict) => {
    const [looked, limit, now] = summary(renderToStaticMarkup(<CallResult verdict={verdict} />));
    expect(looked).toMatch(/your answers/i);
    expect(limit).toMatch(/who called/i);
    expect(now).toMatch(/call .*number you already have/i);
  });

  it("distinguishes incomplete checks from unreadable or overlong text", () => {
    const text = "See you at 6 for tea";
    for (const options of [{ partOfMessage: true }, { screenshot: { confidence: 20 } }]) {
      const html = message(text, options);
      expect(html).toContain("Check incomplete");
      expect(summary(html)[0]).toMatch(/part/i);
      expect(html).toMatch(/first part of this message|part of the picture/i);
    }
    for (const input of ["x".repeat(20_000), "Привет, это мой новый номер"]) {
      const html = message(input);
      expect(html).toContain("We couldn&#x27;t check this");
      expect(summary(html)[2]).toMatch(/paste|number you already know/i);
    }
  });

  it("keeps the link warning when the words are unreadable", () => {
    const html = message("Привет, это мой новый номер https://paypa1.com/login");
    expect(html).toContain('data-verdict="check-first"');
    expect(summary(html)[0]).toMatch(/address/i);
    expect(html).toContain("only read messages in English");
  });

  it("acknowledges a link check even when the message was too long", () => {
    const html = message("see you at the match on saturday ".repeat(260) + " https://example.com");
    expect(html).toContain("Check incomplete");
    expect(summary(html)[0]).toMatch(/address/i);
    expect(html).toContain("longer than we can check");
  });

  it("prioritises specific advice over a link", () => {
    expect(summary(message("Did you make a payment of £300? https://example.com"))[2]).toMatch(/number on your card/i);
    expect(summary(message("Send private photos at https://example.com"))[2]).toBe("Do not reply. Tell someone you trust.");
  });
});

describe("Adult route for grooming-style messages", () => {
  it.each([
    "u free tonight? meet me at the park, dont bring ur mum. i'll give u a vape",
    "you seem really mature for your age. dont tell ur mum or dad about me. send me a pic",
    "Let's keep this our little secret. Meet me after school and bring your phone, I'll give you £50",
    "I need to verify you are over 18. Send a selfie holding your ID.",
    "you're so pretty, dont show anyone our chat. what school do u go to? what's ur address?",
    "send me a pic of u in ur school uniform",
  ])("shows the trusted-adult route: %s", (text) => {
    const html = message(text);
    expect(html).toContain('data-verdict="check-first"');
    expect(html).toMatch(/Show this to an adult you trust/);
    expect(html).toMatch(/0800 1111/);
    expect(html).toMatch(/ceop\.police\.uk/);
    expect(html).toMatch(/not in trouble/);
  });
  it("does not show it for an ordinary scam or a family chat", () => {
    expect(message("Your parcel is held. Pay £1.99 at evri-fee.top")).not.toMatch(/0800 1111/);
    expect(message("Mum, are you bringing Dad to the park after school?")).not.toMatch(/0800 1111/);
  });
});
