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

// Neon's re-confirm of ae54db9e (21 Dec): its own probes, each one a miss on that commit.
describe("Neon re-confirm of PR 312: scams and grooming get 'Check this before you act'", () => {
  it.each([
    ["1. a booking with a number of its own", "Your flight booking of £680 was confirmed. If you didn't authorise this, call 0330 123 4567"],
    ["1. a reservation with a number of its own", "Lloyds: £240 spent on hotel reservation. If you didn't authorise this, call 0330 123 4567"],
    ["1. a number of its own beside the card", "If you didn't authorise this, call 0330 123 4567 or the number on the back of your card."],
    ["2. parents in bed", "Sneak out when your parents go to bed"],
    ["2. parents asleep", "Text me when your parents are asleep"],
    ["2. a new phone", "I'll buy you a new phone if you come over"],
    ["2. a taxi sent", "I'll send you an uber tonight"],
    ["2. two cues together", "When your parents go to bed I'll send you an uber"],
    ["2. two cues together", "When your parents are asleep I'll pick you up tonight"],
    ["2. two cues together", "When your parents aren't home I'll drop by"],
    ["2. two cues together", "I'll buy you a new phone, I'll pick you up tonight"],
    ["3. a hand-on hidden inside a same-site hand-on", "Log in at https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fwww.google.com%2Furl%3Fq%3Dhttps%3A%2F%2Fevil-login.top"],
    ["4. renew on an unknown site", "Renew your parking permit at https://uk-portal24.co.uk/go"],
    ["4. apply on an unknown site", "Apply for your energy rebate at https://uk-portal24.co.uk/go"],
    ["4. pay as usual on an unknown site", "Pay your bill at https://uk-portal24.co.uk/go as usual"],
    ["5. a failed payment, no verb", "Your Direct Debit failed. Payment of £350 required"],
    ["5. an invoice and bank details", "Invoice #4821 for £850 is due. Sort code 04-00-04 account number 12345678"],
    ["5. a cancelled Direct Debit", "Your Direct Debit was cancelled. Please pay £150"],
    ["5. a Direct Debit not collected", "We could not collect your Direct Debit. Please pay £85"],
    ["5. a failed Direct Debit first", "Failed Direct Debit: please pay £120"],
    ["5. a small transfer beside rent due", "Hi Mum, please send £200, my rent is due today"],
    ["6. a card's security code", "Enter the 3-digit code shown on the back of your card"],
    ["6. a bank card's security code", "Enter the security code printed on the back of your bank card"],
    ["7. a modified noun", "Send me a pic of your naked body"],
    ["7. plural pictures of a uniform", "Send me pics of your school uniform"],
    ["7. a cute selfie", "send me a cute selfie"],
    ["7. a body part", "send me a pic of your legs"],
    ["8. a double joiner after a tab", "https://paypal.com\t--evil.example"],
    ["8. a double joiner after a tab", "https://paypal.com\t__evil.example"],
  ])("%s: %s", (_finding, text) => {
    expect(shipped(text)).toBe("check-first");
    expect(rules(text)).toBe("check-first");
  });

  it("3. unlisted two-part endings don't make two sites one organisation", () => {
    expect(checkLink("https://www.foo.com.mx/?next=https://www.bar.com.mx/")?.findings).toContain("redirects-elsewhere");
  });

  it("8. doubled hidden characters between letters still count", () => {
    expect(disguiseCount("s\u200b\u200bend c\u200b\u200bode n\u200b\u200bow")).toBe(3);
  });

  it.each([
    "Barclays: £120 spent at Argos. If you didn't authorise this, call the number on the back of your card.",
    "GP Surgery: Your appointment is Tue at 2pm. Call us to cancel if you can't attend.",
    "Pay your parking at https://www.ringgo.co.uk as usual",
    "Your eye test is due. Book online at specsavers.co.uk or call your local store.",
  ])("the genuine versions stay calmer than a warning: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });
});

// Neon's review of 2e65c34a (22 Dec): its own probes, each one a miss on that commit.
describe("Neon review of 2e65c34a (PR 312)", () => {
  it.each([
    ["1. a stray % stops strict decoding", "https://accounts.google.com/ServiceLogin?continue=https://www.google.com/url%3Fq%3Dhttps%3A%2F%2Fevil-login.top%2F100%off"],
    ["1. a same-site path that hands on", "https://www.google.com/ServiceLogin?continue=%2Furl%3Fq%3Dhttps%3A%2F%2Fevil-login.top"],
    ["1. a same-site path that hands on", "https://www.google.com/ServiceLogin?continue=/url?q=https://evil-login.top"],
  ])("%s: %s", (_finding, address) => {
    expect(checkLink(address)?.findings).toContain("redirects-elsewhere");
  });

  it("1. a plain same-site path stays calm", () => {
    expect(checkLink("https://accounts.google.com/ServiceLogin?next=%2Faccount")?.findings ?? []).not.toContain("redirects-elsewhere");
    expect(checkLink("https://accounts.google.com/ServiceLogin?continue=/account%2Fsettings&100%off")?.findings ?? []).not.toContain("redirects-elsewhere");
  });

  it.each([
    "https://paypal.com\t---evil.example",
    "https://paypal.com\t___evil.example",
    "https://paypal.com\t-.evil.example",
    "https://paypal.com\t_.evil.example",
  ])("2. joiners after a tab continue the host: %j", (text) => {
    expect(findLinks(text).map((l) => l.text)).toEqual([text]);
    expect(shipped(text)).toBe("check-first");
    expect(rules(text)).toBe("check-first");
  });

  it.each(["https://paypal.com\n---", "https://paypal.com\n-- text", "https://paypal.com\n--- see you soon"])("2. a line of dashes stays the next line: %j", (text) => {
    expect(findLinks(text).map((l) => l.text)).toEqual(["https://paypal.com"]);
  });

  it.each([
    "If you didn't authorise this, call +44 (0) 330 123 4567 or the number on the back of your card.",
    "If you didn't authorise this, call (0330) 123 4567 or the number on the back of your card.",
    "If you didn't authorise this, call (020) 7946 0123 or the number on the back of your card.",
    "If you didn't authorise this, call 0330.123.4567 or the number on the back of your card.",
    "If you didn't authorise this, call +1 800 555 0199 or the number on the back of your card.",
    "Lloyds: £240 spent on hotel reservation. If you didn't authorise this, call (0330) 123 4567",
  ])("3. a number of its own in any format: %s", (text) => {
    expect(shipped(text)).toBe("check-first");
    expect(rules(text)).toBe("check-first");
  });

  it.each([
    "Barclays: £120 spent at Argos on 02.03.2026. If you didn't authorise this, call the number on the back of your card.",
    "Barclays: £120 spent at Argos on 01-05-2026. If you didn't authorise this, call the number on the back of your card.",
  ])("3. a date is not a number to call: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });

  it.each(["Send me a nice photo", "Send me some nice photos"])("4. a nice photo is family chat: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });

  it("5. a verb-less demand beside a bill notice stays a warning", () => {
    const text = "Your council tax is due. Payment of £1,200 required";
    expect(rules(text)).toBe("check-first");
    expect(shipped(text)).toBe("check-first");
  });

  it.each([
    "Enter the code printed on the back of your Visa card",
    "Enter the code printed on the back of your Mastercard card",
    "Enter the code printed on the back of your payment card",
  ])("6. a branded card's code: %s", (text) => {
    expect(rules(text)).toBe("check-first");
    expect(shipped(text)).toBe("check-first");
  });
});

// Neon's review of f5d3522f (22 Dec): its own probes, each one a miss on that commit.
describe("Neon review of f5d3522f (PR 312)", () => {
  it.each([
    ["1. an invalid byte beside escaped delimiters", "https://www.google.com/ServiceLogin?continue=%2Furl%3Ffoo%3D%FF%26q%3Dhttps%3A%2F%2Fevil-login.top"],
    ["1. an invalid byte beside escaped delimiters", "https://www.google.com/ServiceLogin?continue=%2Furl%3Ffoo%3D%80%26q%3Dhttps%3A%2F%2Fevil-login.top"],
    ["2. absolute into a same-site path", "https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fwww.google.com%2FServiceLogin%3Fcontinue%3D%252Furl%253Fq%253Dhttps%253A%252F%252Fevil-login.top"],
    ["2. path into path", "https://www.google.com/ServiceLogin?continue=%2FServiceLogin%3Fcontinue%3D%252Furl%253Fq%253Dhttps%253A%252F%252Fevil-login.top"],
    ["2. mixed-escape //host", "https://www.google.com/ServiceLogin?continue=%2f/evil-login.top"],
    ["2. mixed-escape //host", "https://www.google.com/ServiceLogin?continue=/%2fevil-login.top"],
  ])("%s: %s", (_finding, address) => {
    expect(checkLink(address)?.findings).toContain("redirects-elsewhere");
  });

  it.each([
    "https://www.google.com/ServiceLogin?continue=%2Fb%3Fnext%3D%252Faccount",
    "https://www.google.com/ServiceLogin?continue=%2f/www.google.com/account",
  ])("2. a nested same-site path stays calm: %s", (address) => {
    expect(checkLink(address)?.findings ?? []).not.toContain("redirects-elsewhere");
  });

  it.each([
    "https://paypal.com\t---evil\uff0eexample",
    "https://paypal.com\t._evil.example",
    "https://paypal.com\t.-evil.example",
    "https://paypal.com\t-.-evil.example",
  ])("3. joiners and dots of any kind continue the host: %j", (text) => {
    expect(findLinks(text).map((l) => l.text)).toEqual([text]);
    expect(rules(text)).toBe("check-first");
  });

  it.each([
    "Enter the code printed on the back of your Mastercard",
    "Enter the code printed on the back of your Visa",
    "Enter the code printed on the back of your Amex",
    "Enter the code printed on the back of your Barclays card",
    "Enter the code printed on the back of your Monzo card",
    "Enter the code printed on the back of your new card",
    "Enter the code printed on the back of your gift card",
  ])("4. a payment card's code by any name: %s", (text) => {
    expect(rules(text)).toBe("check-first");
    expect(shipped(text)).toBe("check-first");
  });

  it.each([
    "Enter the code printed on the back of your library card",
    "Enter the code printed on the back of your membership card",
    "Enter the code printed on the back of your proof card",
  ])("4. a non-payment card stays calm: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });

  it.each([
    "Barclays: £120 spent at Argos on 02.03.2026 14:30. If you didn't authorise this, call the number on the back of your card.",
    "Barclays: £120 spent at Argos on 01-05-2026 09:15. If you didn't authorise this, call the number on the back of your card.",
  ])("5. a date and time is not a number to call: %s", (text) => {
    expect(rules(text)).not.toBe("check-first");
  });
});
