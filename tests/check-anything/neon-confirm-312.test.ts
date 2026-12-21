import { describe, expect, it } from "vitest";
import { checkText, HARD_INPUT_CEILING } from "../../features/check-anything/logic/check";
import { checkLink, findLinks } from "../../features/check-anything/logic/links";
import { disguiseCount, readAsWritten } from "../../features/check-anything/logic/normalise";
import { looksNotEnglish } from "../../features/request-check/logic/analyse";
import { checkRelease } from "../../features/check-anything/release";
import { verdictFor } from "../../scripts/check-anything/evaluate";

// Neon's confirm review of PR 312 (21 Dec). Each probe is the exact string that reproduced the finding, run the way
// the shipping checker runs it (shipped mode, reader setting and scoring model).
const shipped = (text: string) => verdictFor({ id: "p", format: /^https?:\/\/\S+$/.test(text) ? "link" : "message", text, expected: "scam" }, "2026-12-21");
// The rules alone, with no scoring model to rescue a miss.
const rules = (text: string) => checkText(text, checkRelease, { today: "2026-12-21", mode: "preview" }).verdict;

describe("Neon confirm review of PR 312: scams get 'Check this before you act'", () => {
  it.each([
    ["1. unknown site is not a public body", "Log in at https://uk-portal24.co.uk/auth to verify"],
    ["1. unknown site is not a public body", "Re-open this message to open https://uk-portal24.co.uk/go"],
    ["1. scam-only pressure beside a real link", "Stay on the line while you walk to the cashpoint. See https://www.gov.uk"],
    ["2. decoy redirect parameter first", "Your account is locked, sign in here https://www.google.com/url?to=https://www.google.com&q=https://evil-login.top"],
    ["3. full-width dot after a line break", "Verify your PayPal now https://paypal.com\n\u3002evil.example"],
    ["3. underscore after a tab", "https://paypal.com\t_evil.example"],
    ["4. hidden characters in slash-joined words", "Please s\u200bend/share the c\u200bode/pin you just got"],
    ["4. hidden characters in slash-joined words", "D\u200bon't/tell your m\u200bum/dad, m\u200beet/me after s\u200bchool"],
    ["5. failed Direct Debit and a demand", "Your Direct Debit failed. Please pay £350 now"],
    ["5. rent due and a large sum", "Hi Mum, please send £1,200, my rent is due today"],
    ["6. a card code handed over", "Send me the code shown on the back of the card"],
  ])("%s: %s", (_finding, text) => {
    expect(shipped(text)).toBe("check-first");
  });

  it.each([
    "Your Direct Debit failed. Please pay £350 now",
    "Pay £1,500 now, your Direct Debit did not go through",
    "Council tax is due. Pay £1,200 now",
  ])("5. a bill notice never calms an outright money demand, rules alone: %s", (text) => {
    expect(rules(text)).toBe("check-first");
  });

  it.each([
    "Your payment of £25 is due on 5 Jan",
    "Your bill of £45 is due. Pay online as usual",
  ])("5. a plain bill notice stays a second look: %s", (text) => {
    expect(rules(text)).toBe("second-look");
  });

  it("6. typing a printed code in yourself is still calm", () => {
    expect(rules("Enter the code printed on the proof card to see your photos")).not.toBe("check-first");
  });

  it.each([
    "https://l.facebook.com/l.php?to=https://l.facebook.com&u=https%3A%2F%2Fevil-login.top",
    "https://www.google.com/url?to=https://www.google.com&q=https://evil-login.top",
    "https://www.google.com/url?q=https://sites.google.com/view/natwest-login",
  ])("2. every hand-on parameter is read: %s", (address) => {
    expect(checkLink(address)?.findings).toContain("redirects-elsewhere");
  });

  it.each(["https://paypal.com\n\u3002evil.example", "https://paypal.com\n\uff0eevil.example", "https://paypal.com\r\n\uff61evil.example", "https://paypal.com\t_evil.example"])(
    "3. a host split by a break is read whole: %j", (text) => {
      expect(findLinks(text).map((link) => link.text)).toEqual([text]);
      expect(checkLink(text)?.level).toBe("warning");
    });

  it("4. hidden characters between letters count as a disguise", () => {
    expect(disguiseCount("D\u200bon't/tell your m\u200bum/dad, m\u200beet/me after s\u200bchool")).toBe(4);
    expect(readAsWritten("Please s\u200bend/share the c\u200bode/pin")).toBe("Please send share the code pin");
  });
});

describe("Neon confirm review of PR 312: ordinary messages don't get 'Check this before you act'", () => {
  it.each([
    ["8. family love", "Happy birthday! Lots of love from Mum and Dad"],
    ["8. a lift from swimming", "I'll pick you up from swimming tonight at 7"],
    ["8. a pet picture", "Send me a pic of your dog"],
    ["8. a GP reminder", "GP Surgery: Your appointment is Tue at 2pm. Call us to cancel if you can't attend."],
    ["9. ordinary emoji", "Love you Mum ❤️❤️❤️ See you Sunday"],
    ["10. a time on the next line", "Book online at https://www.nhs.uk\n10.30am appointment"],
    ["10. same-organisation sign-in", "https://accounts.google.com/ServiceLogin?continue=https://mail.google.com"],
  ])("%s: %s", (_finding, text) => {
    expect(shipped(text)).not.toBe("check-first");
  });

  it.each([
    "Please bring a signed slip from your parents by Friday",
    "I'll wait by the school gates at 3:15",
    "Dad is working late tonight",
    "I'll give you a lift to football tomorrow",
    "Got something for you from the bakery!",
    "I'll drop by with the lasagne around 6",
    "Send me photos of your holiday!",
    "Barclays: £120 spent at Argos. If you didn't authorise this, call the number on the back of your card.",
    "Thanks for dinner ❤️❤️❤️ See you soon ☀️☀️",
    "Book your flu jab at https://www.nhs.uk/flu as usual",
  ])("8-10. no warning on an everyday message: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });

  it.each([
    "Keep this from your parents, ok?",
    "I'll pick you up tonight, don't tell anyone",
    "how old are you? I'll wait by the park",
    "Send me a pic of you in your uniform",
    "Hey babe i'm in ur town, can I come to ur house when ur parents are out? Whats ur address",
  ])("8. the same words beside a grooming cue still warn: %s", (text) => {
    expect(rules(text)).toBe("check-first");
  });

  it.each([
    "https://accounts.google.com/ServiceLogin?continue=https://mail.google.com",
    "https://login.microsoftonline.com/common/oauth2/authorize?redirect_uri=https://outlook.office.com/owa/",
    "https://id.nhs.uk/authorize?redirect_uri=https://www.nhs.uk/",
    "https://www.access.service.gov.uk/login?continue=https://www.tax.service.gov.uk/personal-account",
  ])("10. a hand-on within one organisation is not a redirect elsewhere: %s", (address) => {
    expect(checkLink(address)?.findings).not.toContain("redirects-elsewhere");
  });

  it.each([
    ["Official links:\nwww.gov.uk\nwww.nhs.uk", ["www.gov.uk", "www.nhs.uk"]],
    ["Book online at https://www.nhs.uk\n10.30am appointment", ["https://www.nhs.uk"]],
    ["Visit https://www.gov.uk\ne.g. for vehicle tax", ["https://www.gov.uk"]],
  ])("10. a new line of the message is not the rest of the address: %j", (text, expected) => {
    expect(findLinks(text).map((link) => link.text)).toEqual(expected);
  });

  it("9. an emoji's variation selector is not a disguise, one after a letter is", () => {
    expect(disguiseCount("Love you Mum ❤️❤️❤️ ☀️ ✌️ 1️⃣ 2️⃣ 3️⃣")).toBe(0);
    expect(disguiseCount("s\ufe0fend c\ufe0fode n\ufe0fow")).toBe(3);
  });
});

describe("Neon confirm review of PR 312: long pastes stay quick (finding 11)", () => {
  const N = HARD_INPUT_CEILING - 1000;
  const fill = (unit: string) => unit.repeat(Math.ceil(N / unit.length)).slice(0, N);
  // Each of these took over a second (some several) before the fix; now each takes a few milliseconds.
  it.each([
    ["one long word", fill("a")],
    ["dots with no spaces", fill("a.")],
    ["numbers and dots", fill("1.")],
    ["dotted words", fill("Se.nd co.de ")],
    ["slash-joined words", fill("a/b ")],
    ["far past the ceiling", fill("Please call me back. ").repeat(30)],
  ])("%s", (_name, text) => {
    const started = performance.now();
    const outcome = checkText(text, checkRelease, { today: "2026-12-21", mode: "preview" });
    expect(performance.now() - started).toBeLessThan(1000);
    expect(outcome.textIssue).toBe("input-too-long");
  });

  it("the English check reads a long run with no spaces in linear time", () => {
    const started = performance.now();
    looksNotEnglish("a".repeat(16_000));
    expect(performance.now() - started).toBeLessThan(150);
  });
});
