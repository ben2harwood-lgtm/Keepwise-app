import { describe, expect, it } from "vitest";
import { featuresFor } from "../../features/check-anything/model/features";
import { scoreFeatures, type ScamModel } from "../../features/check-anything/model/score";

const empty = { signals: [], links: [], requests: [] };

describe("scoring model scaffold", () => {
  it("names cue features so each weight can be explained", () => {
    const f = featuresFor("x", { ...empty, signals: [{ id: "asks-for-code", level: "warning", start: 0, end: 1 }] as never });
    expect(f.get("cue:asks-for-code:warning")).toBe(1);
    expect(f.get("bias")).toBe(1);
  });
  it("hashes words and pairs, folding money, numbers and links", () => {
    const a = featuresFor("Pay £1.99 at https://x.example now", empty);
    const b = featuresFor("Pay £250 at www.y.example now", empty);
    expect([...a.keys()].sort()).toEqual([...b.keys()].sort());
  });
  it("scores with a logistic over the weights", () => {
    const model: ScamModel = { version: "t", trainedOn: "t", weights: { bias: 0, "cue:asks-for-code:warning": 3 }, thresholds: { none: 0.95, strict: 0.9, warn: 0.5, soft: 0.25, lift: 0.25 } };
    expect(scoreFeatures(model, new Map([["bias", 1]]))).toBeCloseTo(0.5);
    expect(scoreFeatures(model, new Map([["bias", 1], ["cue:asks-for-code:warning", 1]]))).toBeGreaterThan(0.9);
  });
});

import { readFileSync } from "node:fs";
import { checkText } from "../../features/check-anything/logic/check";
import { checkModel, checkRelease } from "../../features/check-anything/release";
import { scamModelReader } from "../../features/check-anything/model/weights-reader.generated";
import { scamModelRules } from "../../features/check-anything/model/weights-rules.generated";
import { checkReader, modelFor } from "../../features/check-anything/release";

const run = (text: string, model: ScamModel | undefined = checkModel, extra = {}) =>
  checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader: false, model, ...extra });

describe("the shipped scoring model", () => {
  it("is trained only on training-only sets, with ordered thresholds", () => {
    expect(checkModel).toBe(modelFor(checkReader));
    expect(modelFor(true)).toBe(scamModelReader);
    expect(modelFor(false)).toBe(scamModelRules);
    expect(scamModelReader.trainedOn).toMatch(/training-only items, structured reader on/);
    expect(scamModelRules.trainedOn).toMatch(/training-only items, structured reader off/);
    // The phrase-checks-only model never sees a feature only the structured reader produces.
    expect(Object.keys(scamModelRules.weights).filter((k) => k.startsWith("cue:odd-payment-route"))).toEqual([]);
    for (const m of [scamModelReader, scamModelRules]) expect(Object.keys(m.weights).length).toBeGreaterThan(100);
    const t = scamModelRules.thresholds;
    expect(t.none).toBeGreaterThanOrEqual(t.strict);
    expect(t.strict).toBeGreaterThanOrEqual(t.warn);
    expect(t.warn).toBeGreaterThanOrEqual(t.soft);
    for (const line of readFileSync("evaluation/check-anything/model/corpus/astra-training-v1.jsonl", "utf8").split("\n").filter(Boolean)) {
      expect(JSON.parse(line).split).toBe("training-only");
    }
  });

  const always: ScamModel = { version: "t", trainedOn: "t", weights: { bias: 50 }, thresholds: { none: 0.9, strict: 0.9, warn: 0.9, soft: 0.5, lift: 0.5 } };
  const never: ScamModel = { version: "t", trainedOn: "t", weights: { bias: -50 }, thresholds: { none: 0.9, strict: 0.9, warn: 0.9, soft: 0.5, lift: 0.5 } };

  it("only ever raises a verdict", () => {
    const scam = "Hi Mum, I've lost my phone. Can you send £300 to this new account today? Don't call, I can't talk.";
    expect(run(scam, undefined).verdict).toBe("check-first");
    expect(run(scam, never).verdict).toBe("check-first");
    expect(run("See you at 6 for tea", never).verdict).toBe("nothing-matched");
    const raised = run("Lovely weather for the barbecue tomorrow", always);
    expect(raised.verdict).toBe("check-first");
    expect(raised.signals.map((s) => s.id)).toContain("reads-like-scam");
  });

  it("never overrules a deliberate calm rule with a warning", () => {
    for (const text of [
      "Mum, can you send me the Netflix password?",
      "I'm sending the £20 by tonight, Mum",
      "Your bank will never ask you to move money to a safe account. If someone does, hang up and call 159.",
    ]) expect(run(text, always).verdict, text).not.toBe("check-first");
  });

  it("is not used on text the engine couldn't read, or to clear a cut-short share", () => {
    expect(run("Привет, как дела? Позвони мне завтра.", always).verdict).toBe("could-not-check");
    expect(run("See you at 6 for tea", never, { partOfMessage: true }).verdict).toBe("could-not-check");
  });
});

describe("the scoring model: Codex review of 5ac8b95", () => {
  const always: ScamModel = { version: "t", trainedOn: "t", weights: { bias: 50 }, thresholds: { none: 0.9, strict: 0.9, warn: 0.9, soft: 0.5, lift: 0.5 } };
  it("never scores text the engine couldn't read, even next to a link", () => {
    const outcome = run("[redacted: bank login verify payment] https://example.com", always);
    expect(outcome.signals.map((s) => s.id)).not.toContain("reads-like-scam");
  });
  it("a disclaimer or a WiFi password can't shelter a different request", () => {
    const ask = "heating allowance accepted\nAmount: £205\nSecurity step: type the login you normally use for your bank\nContinue";
    expect(run(`${ask} We will never ask for your password.`, always).verdict).toBe("check-first");
    expect(run("Mum can you send me the WiFi password? Also pay £300 to the new account today.", always).verdict).toBe("check-first");
    expect(run("Your bank will never ask you to move money to a safe account. If someone does, hang up and call 159.", always).verdict).not.toBe("check-first");
  });
});

describe("the scoring model: Codex review of 1959d85", () => {
  const always: ScamModel = { version: "t", trainedOn: "t", weights: { bias: 50 }, thresholds: { none: 0.9, strict: 0.9, warn: 0.9, soft: 0.5, lift: 0.5 } };
  it("a set-aside request can't shelter a different ask", () => {
    const ask = "heating allowance accepted\nAmount: £205\nSecurity step: type the login you normally use for your bank\nContinue";
    expect(run(`${ask}\nI'll transfer £500 tonight`, always).verdict).toBe("check-first");
    expect(run("I'll transfer £500 tonight", always).verdict).not.toBe("check-first");
    expect(run("If this wasn't you, call the number on the back of your card. Also send £300 to the new account today.", always).verdict).toBe("check-first");
  });
});

describe("Check anything: long pastes (Codex review of 37e655e)", () => {
  it("never cuts a paste in the box; the engine says it's too long instead of checking part of it", () => {
    const source = readFileSync("components/check-anything/CheckAnything.tsx", "utf8");
    expect(source).not.toMatch(/maxLength/);
    const long = `${"Hello friend. ".repeat(600).slice(0, 8000)} Send gift cards to get your prize.`;
    const outcome = run(long);
    expect(outcome.verdict).not.toBe("nothing-matched");
    expect(outcome.signals.length + outcome.links.length > 0 || outcome.textIssue === "input-too-long").toBe(true);
  });
});

describe("Check anything: a request for a code someone was sent is never 'nothing matched' (v4 plan, item 3)", () => {
  it("counts sent codes as an ask, but not ordinary door or WiFi codes or the bank's own warning", () => {
    for (const text of [
      "It's me from the family group. voting closes in a minute 🙏 can i have the verification number they sent your phone",
      "Read me the digits you just got, quick",
      "can u pass me the code they texted u",
      "What are the digits you have just received?",
      "Send me the code you've just got please",
    ]) expect(run(text, undefined).verdict, text).not.toBe("nothing-matched");
    for (const text of ["What's the code for the front door?", "Can I have the WiFi code?", "Can I have the code for the front door?", "What's your code for the front door?", "Your verification code is 123456. Please do not share this code with anyone."]) {
      expect(run(text, undefined).verdict, text).toBe("nothing-matched");
    }
  });
});

describe("The lift threshold of the shipped models", () => {
  it.each([true, false])("is finite and sits between soft and warn (reader %s)", (reader) => {
    const { soft, lift, warn } = modelFor(reader).thresholds;
    expect(Number.isFinite(lift)).toBe(true);
    expect(soft).toBeLessThanOrEqual(lift);
    expect(lift).toBeLessThanOrEqual(warn);
  });
});
