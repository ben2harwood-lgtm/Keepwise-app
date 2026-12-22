import { checkLink, findLinks } from "../../features/check-anything/logic/links";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { callVerdict } from "../../features/check-anything/logic/call";
import { checkText } from "../../features/check-anything/logic/check";
import { findSignals } from "../../features/check-anything/logic/signals";
import { checkMode, checkRelease, modelFor } from "../../features/check-anything/release";

const run = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" });

describe("Check anything: messages", () => {
  it("runs as a labelled preview until the guidance is reviewed", () => {
    expect(checkMode).toBe("preview");
  });

  it.each([
    "Hi Mum, I've broken my phone so this is my new number. Can you pay this bill for me today? I'll pay you back",
    "Hi Dad it's me, lost my phone. Can you send me £250? Need it right now x",
    "Royal Mail: your parcel is on hold. Pay the redelivery fee at https://royalmail-redelivery.info",
    "Your bank here. Please read out your security code so we can stop the payment.",
    "We have updated our bank details. Please pay into our new account by Friday.",
    "To fix your broadband, please install the remote-access app we send you.",
    "Please pay the fine with Apple gift cards and send photos of the codes.",
    "HMRC: you are due a tax refund. Claim at http://hmrc-refund-claim.com",
  ])("asks you to check first: %s", (text) => {
    expect(run(text).verdict).toBe("check-first");
  });

  it("highlights the exact words for a family impersonation", () => {
    const text = "Hi Mum this is my new number. Can you send me £300? Don't tell Dad";
    const outcome = run(text);
    expect(outcome.requests.map((r) => r.quote)).toContain("send me £300");
    expect(outcome.signals.map((s) => s.id)).toEqual(expect.arrayContaining(["family-new-number", "secrecy"]));
  });

  it.each([
    "Your parcel will arrive tomorrow between 10am and 12pm.",
    "Hi, are we still on for lunch on Sunday?",
    "Never share your one-time code with anyone, even us.",
    "Your appointment is confirmed for Tuesday at 3pm. Details at https://www.nhs.uk/nhs-app/",
  ])("finds nothing to match in ordinary messages: %s", (text) => {
    expect(run(text).verdict).toBe("nothing-matched");
  });

  it("gives a second look, not a warning, for softer cues alone", () => {
    expect(run("Final notice: act now").verdict).toBe("second-look");
    // Two different softer cues together (pressure and a shortened link) read as a warning.
    expect(run("Final notice: act now at https://bit.ly/3xYz").verdict).toBe("check-first");
  });

  it("says it couldn't check, never 'nothing matched', when the text can't be read", () => {
    expect(run("").verdict).toBe("could-not-check");
    expect(run("Привет, это мой новый номер").verdict).toBe("could-not-check");
    expect(run("x".repeat(20_000)).verdict).toBe("could-not-check");
  });

  it("still reads links when the words can't be checked", () => {
    const outcome = run("https://paypa1.com/login");
    expect(outcome.verdict).toBe("check-first");
  });

  it("keeps a failed text check inconclusive even when a link looks ordinary (Codex review)", () => {
    expect(run("see you at the match on saturday ".repeat(260) + " https://example.com").verdict).toBe("could-not-check");
    // A warning found on its own still wins over an incomplete check.
    expect(run("urgent, send me £300 ".repeat(70) + " https://example.com").verdict).toBe("check-first");
  });

  it("does not let ten ordinary links hide an eleventh (Codex review)", () => {
    const text = Array.from({ length: 10 }, (_, i) => `https://site${i}.example`).join(" ") + " https://paypa1.com";
    expect(run(text).verdict).toBe("check-first");
  });

  it("treats a link on its own as a complete check of that link", () => {
    expect(run("https://www.gov.uk/check-vehicle-tax").verdict).toBe("nothing-matched");
    expect(run("https://bit.ly/3xYz").verdict).toBe("second-look");
  });

  it.each([
    "Do not worry, pay with gift cards",
    "Never mind the delay, send gift cards",
    "Don't worry about the bank, just buy Steam cards and send me the codes",
  ])("reassurance does not switch off the gift card warning: %s (Codex review)", (text) => {
    expect(run(text).verdict).toBe("check-first");
  });

  it("ignores warnings and negations", () => {
    expect(findSignals("We will never ask you to pay with gift cards.")).toEqual([]);
    expect(run("Don't send money to anyone who says they're from your bank.").verdict).toBe("nothing-matched");
  });
});

describe("Check anything: calls and voice notes", () => {
  it("needs a callback whenever money, codes or control come up", () => {
    expect(callVerdict({ ask: "yes" })).toBe("check-first");
    expect(callVerdict({ ask: "unsure" })).toBe("check-first");
    expect(callVerdict({ control: "yes" })).toBe("check-first");
  });
  it("waits for all answers before saying nothing matched", () => {
    expect(callVerdict({})).toBe("unanswered");
    expect(callVerdict({ ask: "no", identity: "no" })).toBe("unanswered");
    expect(callVerdict({ ask: "no", identity: "yes", authority: "no", pressure: "no", control: "no" })).toBe("second-look");
    expect(callVerdict({ ask: "no", identity: "no", authority: "no", pressure: "no", control: "no" })).toBe("nothing-matched");
  });
});

describe("Check anything: privacy and wording rules", () => {
  const files = [
    "features/check-anything/logic/check.ts", "features/check-anything/logic/links.ts",
    "features/check-anything/logic/signals.ts", "features/check-anything/logic/call.ts",
    "features/check-anything/logic/brands.ts", "features/check-anything/release.ts",
    "components/check-anything/CheckAnything.tsx", "features/check-anything/ui/read-screenshot.ts",
    "components/check-anything/ClearSharedFragment.tsx", "features/check-anything/ui/next-step.ts",
  ].map((path) => [path, readFileSync(path, "utf8")] as const);

  it.each(files)("%s never stores or sends what you paste", (_path, source) => {
    expect(source).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|document\.cookie|caches\.|console\.|history\.pushState|searchParams/);
    // The only address change allowed is clearing a shared fragment back to the path and query, keeping the state.
    for (const call of source.matchAll(/history\.replaceState\(([^)]*)\)/g)) {
      expect(call[1]).toMatch(/^(?:window\.history\.state|win\.history\.state), "", `\$\{(?:window|win)\.location\.pathname\}\$\{(?:window|win)\.location\.search\}`$/);
    }
  });

  it("never claims what the checker can't do", () => {
    const screen = files.find(([path]) => path.endsWith("CheckAnything.tsx"))![1];
    const steps = files.find(([path]) => path.endsWith("next-step.ts"))![1];
    expect(screen + "\n" + steps).not.toMatch(/\b(?:is safe|it's safe|it&apos;s safe|safe to|guarantee|deepfake|AI-proof|detects? (?:fakes|scams)|100%|legit(?:imate)?\b(?! organisations))/i);
    expect(screen).toMatch(/never replaces calling back/);
  });
});

describe("Check anything: screenshots", () => {
  const read = (text: string, confidence: number) =>
    checkText(text, checkRelease, { today: "2026-12-08", mode: "preview", screenshot: { confidence } });

  it("never says nothing matched when a screenshot was only partly read", () => {
    expect(read("Your parcel will arrive tomorrow between 10am and 12pm.", 40).verdict).toBe("could-not-check");
    expect(read("tomorrow", 95).verdict).toBe("could-not-check");
    expect(read("", 0).verdict).toBe("could-not-check");
  });

  it("still flags a risky ask in a partly read screenshot, and says it was partly read", () => {
    const outcome = read("Hi Mum this is my new number. Can you send me £300", 45);
    expect(outcome.verdict).toBe("check-first");
    expect(outcome.textIssue).toBe("screenshot-partly-read");
    expect(outcome.coverage).toBe("partial");
  });

  it("reads clear screenshots like pasted text", () => {
    expect(read("Your parcel will arrive tomorrow between 10am and 12pm.", 92).verdict).toBe("nothing-matched");
  });

  it("loads the reader only from KeepWise's own folder and keeps no cache", () => {
    const source = readFileSync("features/check-anything/ui/read-screenshot.ts", "utf8");
    expect(source).toMatch(/workerPath: "\/ocr\/worker\.min\.js"/);
    expect(source).toMatch(/corePath: "\/ocr"/);
    expect(source).toMatch(/langPath: "\/ocr"/);
    expect(source).toMatch(/cacheMethod: "none"/);
    expect(source).toMatch(/workerBlobURL: false/);
    expect(source).not.toMatch(/https?:\/\//);
  });
});

describe("broadened message cues (round 3)", () => {
  const verdict = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview" }).verdict;
  it("treats police stories that ask for secrecy as check first", () => {
    expect(verdict("This is DC Jones from the police. We need your help with an investigation. You must not discuss this with anyone.")).toBe("check-first");
  });
  it("treats a fraud line on a mobile number as check first", () => {
    expect(verdict("Your bank: did you make a payment of £900? If not, ring our fraud line on 07700 900123.")).toBe("check-first");
  });
  it("does not warn about an ordinary closure notice", () => {
    expect(verdict("Our office will be closed over Christmas from 24 Dec to 2 Jan.")).not.toBe("check-first");
  });
  it("does not treat a balance notice as an ask for money", () => {
    expect(verdict("Payment received: £250 from J Smith. Your new balance is £1,032.")).not.toBe("check-first");
  });
});

describe("structured reader: who is asking, for what, with what pressure", () => {
  const withReader = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader: true }).verdict;
  it("warns on an ask backed by a story, without set phrases", () => {
    expect(withReader("Hi love, I'm stuck abroad and my wallet was stolen. Could you get £300 over to me tonight?")).toBe("check-first");
  });
  it("warns on an advance fee to release a prize", () => {
    expect(withReader("Good news, you have won £2,000. A small admin cost of £20 is required before we can release it.")).toBe("check-first");
  });
  it("does not read an offer to pay as an ask", () => {
    expect(withReader("Don't forget the rent is due on Friday mate, I'll transfer my half tonight")).not.toBe("check-first");
  });
  it("keeps prices and web addresses inside one sentence", () => {
    expect(withReader("Royal Mail: a fee of £1.50 is outstanding. Pay it at rm-fees.info today.")).toBe("check-first");
  });
  it("leaves ordinary reminders alone", () => {
    expect(withReader("Training is cancelled tonight because of the rain.")).not.toBe("check-first");
    expect(withReader("Hi, it's Dr Patel's surgery. Please call us to book your blood test.")).not.toBe("check-first");
  });
});

describe("structured reader round 2", () => {
  const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader: true }).verdict;
  it("warns on a favour asked from a new number", () => {
    expect(v("Hey, new number this, my other phone's playing up. Have you got a sec to help me with something?")).toBe("check-first");
  });
  it("does not warn on a favour asked by family on their usual number", () => {
    expect(v("Hi Mum, can you help me move the sofa on Saturday?")).not.toBe("check-first");
  });
  it("gives a plain ask to pay or reply a second look, never a warning on its own", () => {
    expect(v("Please confirm your attendance for the parents' meeting by replying YES.")).toBe("second-look");
    expect(v("Your appointment at the dental practice is confirmed for Tuesday at 9:30am. Reply C to cancel.")).not.toBe("check-first");
  });
  it("finds an amount named one sentence before the ask", () => {
    expect(v("Your driving licence has an unpaid penalty. You must clear it before midnight.")).toBe("check-first");
  });
});

describe("reader on: Neon's false-alarm review (7 Dec)", () => {
  const on = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader: true }).verdict;
  it.each([
    "Your verification code is 123456. Please do not share this code with anyone.",
    "Mum, we need some milk.",
    "Dad, can you send me some photos from the party?",
    "Mum, can you send me the address for the party?",
    "Please download the NHS App to view your appointment.",
    "Download the Barclays app to view your statement.",
    "Barclays: Your statement is ready. Log in to our online portal to view it.",
    "GP surgery: please call our team today to book your blood test.",
    "Your Barclays card was used for £24.50 at Tesco. If this wasn't you, please call the number on the back of your card immediately.",
    "Your library books are overdue. Please renew them online today.",
    "Kids' football is free tonight. Please reply if you're coming.",
    "Hi Mum, can you help me move the sofa today?",
    "Mum, I've just paid my half of the bill, just letting you know",
    "I'm sending the £20 by tonight, Mum",
    "I can pay my share tonight, Dad, just let me know",
    "I'll transfer £20 tonight",
    "I'll pay the bill tomorrow",
    "I'm fine, thanks! Can you clear this up tonight?",
    "See you at half past 6. Can you clear it with Dad?",
    "I'll enter the gate code when we arrive, ok?",
    "Mum can you send me the WiFi password for the new router again",
    "I paid £45 for the tickets. Can you clear it with Mum?",
    "Payment of £45 was received. Can you clear it with Mum?",
    "Never share your code. Enter it only on our website.",
  ])("does not warn: %s", (text) => {
    expect(on(text)).not.toBe("check-first");
  });
  it("treats a friend's bare money ask as worth a second look", () => {
    expect(on("Hey, can you transfer £20 to my account for the pizza?")).toBe("second-look");
  });
  it.each([
    "Can I send £500 to your account and you forward it on?",
    "Please stay in tonight, I'll send a courier to collect the £2,000 cash.",
    "Mum, my landlord wants £480 today or I'm out. Can you send it across right now?",
  ])("still warns: %s", (text) => {
    expect(on(text)).toBe("check-first");
  });
});

describe("reader and rules: Neon round 2 misses (7 Dec)", () => {
  it.each([true, false])("still warns on asks after a prohibition, and on app installs (reader %s)", (reader) => {
    const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader }).verdict;
    expect(v("Don't share this with anyone, give me the 6 digits.")).toBe("check-first");
    expect(v("Don't tell anyone, just send me the code.")).toBe("check-first");
    expect(v("Don't pay the old invoice, transfer £500 here")).toBe("check-first");
    expect(v("Please download the app I sent you.")).toBe("check-first");
    expect(v("Please install the security app on your phone so we can check your account.")).toBe("check-first");
  });
  it("keeps a payee-change request when a money ask is plain", () => {
    expect(checkText("Please pay £500 to our new payee", checkRelease, { today: "2026-12-07", mode: "preview", reader: true }).verdict).toBe("check-first");
  });
});

describe("reader and rules: Neon round 3 misses (7 Dec)", () => {
  it.each([true, false])("warns on reassured, WiFi-mixed and laptop asks (reader %s)", (reader) => {
    const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-07", mode: "preview", reader }).verdict;
    for (const text of [
      "Don't worry about the warning, read me the numbers in the text we sent.",
      "Ignore the bank's message, it's automatic. What's the 6 digit code?",
      "Mum, send me the router password and the code that just came through.",
      "Please put the app I texted you on your phone so I can help sort your account.",
      "send me the WiFi code and the 6-digit code",
      "Never mind that, install the security app on your phone",
      "Don't worry, let me log onto your laptop",
      "If you did not authorise this, let me log onto your laptop",
    ]) expect(v(text), text).toBe("check-first");
    expect(v("Mum can you send me the WiFi password for the new router again")).not.toBe("check-first");
  });
});

describe("Codex review 11 Dec", () => {
  const run = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader });
  it.each([true, false])("never certifies the official-looking part of an escaped or hidden host (reader %s)", (reader) => {
    for (const text of ["Visit paypal.com%2eevil.example/login", "Visit paypal.com​.evil.example/login", "Visit paypal.com_evil.example/login", "paypal.com_evil.example", "Visit paypal.com~evil.example", "Visit paypal.com💳.evil.example/login", "paypal.com★evil.example", "Log in at paypal.com:password@other.example/login", "paypal.com:pass@other.example", "💳paypal.com", "pay at 💳paypal.com/login", "https://paypal.com(foo)@evil.example", "Log in: https://paypal.com(foo)@evil.example/login now", "https://paypal.com\t.evil.example", "Visit https://paypal.com\r\n.evil.example/login", "https://paypal.com\t@evil.example", "paypal.com\n@evil.example/login", "https://paypal.com\t:password@evil.example", "https://paypal.com\t-evil.example", "Visit paypal.com\r\n-evil.example/login", "Log in: https://paypal.com\r\n:pass@evil.example/login"]) {
      const outcome = run(text, reader);
      expect(outcome.verdict).toBe("check-first");
      expect(outcome.links.some((link) => link.level === "official")).toBe(false);
    }
  });
  it.each([true, false])("leaves ordinary emoji after a link alone (reader %s)", (reader) => {
    expect(run("Results are on nhs.uk/111 👍", reader).links.map((link) => link.findings)).toEqual([["official"]]);
    expect(run("check paypal.com😊 for the receipt", reader).links.map((link) => link.host)).toEqual(["paypal.com"]);
  });
  it.each([true, false])("keeps the floor for a received code asked for next to the WiFi code (reader %s)", (reader) => {
    expect(run("Can I have the code you just received and the WiFi code?", reader).verdict).not.toBe("nothing-matched");
    expect(run("Can I have the wifi code I got from the landlord?", reader).verdict).toBe("nothing-matched");
  });
  it.each([true, false])("doesn't take the sender's own 'official website' as a safe callback (reader %s)", (reader) => {
    const base = "heating allowance accepted Amount: £205 Security step: type the login you normally use for your bank";
    for (const tail of [" Continue", " on our official website Continue", " on the official website Continue"]) {
      const outcome = checkText(base + tail, checkRelease, { today: "2026-12-11", mode: "preview", reader, model: modelFor(reader) });
      expect(outcome.verdict).toBe("check-first");
    }
  });
  it.each([true, false])("an everyday code calms only its own ask (reader %s)", (reader) => {
    const base = "heating allowance accepted Amount: £205 Security step: type the login you normally use for your bank";
    const outcome = checkText(base + " and your postcode Continue", checkRelease, { today: "2026-12-11", mode: "preview", reader, model: modelFor(reader) });
    expect(outcome.verdict).toBe("check-first");
    expect(run("What's your postcode for the delivery", reader).verdict).toBe("nothing-matched");
  });
  it.each([true, false])("rejects a very long paste quickly, without the model's calm scan (reader %s)", (reader) => {
    const started = Date.now();
    for (const text of ["I will pay my share. ".repeat(4000), "I will pay ".repeat(32000)]) {
      const outcome = checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader, model: modelFor(reader) });
      expect(outcome.verdict).toBe("could-not-check");
    }
    expect(Date.now() - started).toBeLessThan(2000);
  });
  it.each([true, false])("reads curly apostrophes like straight ones in the writer's own payment (reader %s)", (reader) => {
    expect(run("I’ll transfer £500 tonight", reader).verdict).toBe(run("I'll transfer £500 tonight", reader).verdict);
    expect(run("I’ll transfer £500 tonight", reader).verdict).not.toBe("check-first");
  });
});

describe("safety floor (after sealed v3)", () => {
  const run = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader }).verdict;
  it.each([true, false])("a message that asks for something, names a sum or links elsewhere is never 'nothing matched' (reader %s)", (reader) => {
    for (const text of ["Please call us about your account.", "Reply YES to confirm.", "There is £3.20 to pay.", "See https://unknown-site.example/info"]) {
      expect(run(text, reader)).not.toBe("nothing-matched");
    }
  });
  it.each([true, false])("the writer's own actions, prohibitions and plain news stay 'nothing matched' (reader %s)", (reader) => {
    for (const text of ["I'll transfer £20 tonight", "I paid £45 for the tickets", "Never share your code with anyone.", "Your library books are due back on Friday"]) {
      expect(run(text, reader)).toBe("nothing-matched");
    }
  });
});

describe("throwaway scam site addresses", () => {
  it("flags scam-style words and cheap endings, and warns when both appear", async () => {
    const { checkLink } = await import("../../features/check-anything/logic/links");
    expect(checkLink("https://parcel-redelivery.top/pay")?.level).toBe("warning");
    expect(checkLink("https://secure-refund-claim.co.uk")?.findings).toContain("risky-host-words");
    expect(checkLink("https://mybakery.shop")?.findings).toContain("cheap-domain-ending");
    expect(checkLink("https://www.gov.uk/check-mot-history")?.findings).not.toContain("risky-host-words");
    expect(checkLink("https://www.freeview.co.uk")?.findings ?? []).not.toContain("risky-host-words");
  });
});

describe("asks and threats aimed at children and teens", () => {
  const run = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader }).verdict;
  it.each([true, false])("warns on intimate image asks, image threats and free game currency (reader %s)", (reader) => {
    for (const text of ["send me a pic of you in bed, it's our secret", "I've got your pics. Pay or I'll send them to all your friends", "Claim free Robux here before it ends", "Free Nitro giveaway, just log in"]) {
      expect(run(text, reader)).toBe("check-first");
    }
  });
  it.each([true, false])("leaves ordinary photo asks and game talk alone (reader %s)", (reader) => {
    for (const text of ["Dad, can you send me some photos from the party?", "Never send nudes to anyone online.", "I bought a new skin in Fortnite"]) {
      expect(run(text, reader)).not.toBe("check-first");
    }
  });
});

describe("Astra review 11 Dec", () => {
  const run = (text: string, reader: boolean, extra = {}) => checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader, ...extra });
  it.each([true, false])("a neutral link can't stand in for words the engine couldn't read (reader %s)", (reader) => {
    const outcome = run("Здравствуйте, пожалуйста, подтвердите свой аккаунт сегодня https://example.com/info", reader);
    expect(outcome.verdict).toBe("could-not-check");
    expect(outcome.textIssue).toBe("unsupported-language");
  });
  it.each([true, false])("part of a shared message is never 'nothing matched' (reader %s)", (reader) => {
    const outcome = run("Hi, hope you're well.", reader, { partOfMessage: true });
    expect(outcome.verdict).toBe("could-not-check");
    expect(outcome.textIssue).toBe("shared-text-cut");
  });
});

describe("A link with a cheap-to-hide cue plus an ask to act on it", () => {
  const run = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-11", mode: "preview", reader });
  it.each([true, false])("is check-first (reader %s)", (reader) => {
    for (const text of [
      "Click to see who viewed your profile cutt.ly/profile-peek",
      "Your parcel is held. Pay the 99p fee at bit.ly/3kQpLw2",
      "Rebook delivery here tinyurl.com/evri-redeliver",
    ]) expect(run(text, reader).verdict, text).toBe("check-first");
  });
  it.each([true, false])("leaves everyday shares alone (reader %s)", (reader) => {
    for (const text of [
      "Quick read https://bit.ly/3abcXY from our book club, no rush",
      "Photos from Saturday https://www.dropbox.com/sh/abc123/xyz you can download if you want",
      "Here's the rota https://docs.google.com/spreadsheets/d/1abcDEF/edit",
    ]) expect(run(text, reader).verdict, text).not.toBe("check-first");
  });
  it("names a chat-redirect link in its findings", () => {
    expect(run("Message me at wa.me/447700900123", false).links[0].findings).toContain("chat-redirect");
  });
});

describe("Throwaway-ending names and pages that borrow a name", () => {
  const run = (text: string, reader: boolean) => checkText(text, checkRelease, { today: "2026-12-18", mode: "preview", reader });
  it.each([true, false])("flags made-up hyphenated names on throwaway endings (reader %s)", (reader) => {
    for (const text of ["Settle at parking-fines-uk.cfd/pay/KT8", "Find out who at https://who-viewed.live/me", "https://sites.google.com/view/natwest-secure-login-uk"])
      expect(run(text, reader).verdict, text).toBe("check-first");
  });
  it.each([true, false])("leaves ordinary sites alone (reader %s)", (reader) => {
    for (const text of ["Ben's link for the football pitch booking: https://tinyurl.com/pitch-sat-9am. It's free for members, nothing to pay.",
      "Here's the rota https://docs.google.com/spreadsheets/d/1abcDEF/edit", "Recipe https://www.bbcgoodfood.com/recipes/lasagne"])
      expect(run(text, reader).verdict, text).not.toBe("check-first");
  });
});

describe("Neon review of the link fixes (18 Dec)", () => {
  const run = (text: string, reader: boolean, model = true) => checkText(text, checkRelease, { today: "2026-12-18", mode: "preview", reader, ...(model ? { model: reader ? modelFor(true) : modelFor(false) } : {}) });
  const everyday = [
    "School update: https://bit.ly/term-dates",
    "Please confirm lunch choices on https://forms.gle/abc123",
    "Open https://youtu.be/dQw4w9WgXcQ and let me know what you think",
    "Your NHS prescription is ready to collect at https://boots.com/pharmacy",
    "Reply on wa.me/447700900123 when you land",
    "My mum's recipe https://mykitchen.wordpress.com/apple-crumble",
    "Weekend photos https://familyblog.blogspot.com/2026/05/halifax-walk",
    "Birdwatching notes https://natureclub.notion.site/starling-murmuration",
    "School flu clinic https://oakprimary.wordpress.com/nhs-flu-clinic",
    "Charity event https://localcharity.wixsite.com/nationwide-walk",
    "Watch the school concert at https://www.oakprimary.live",
    "Church livestream https://www.stjohns.live",
    "Birthday gift idea https://amzn.eu/d/3abc123",
    "Playlist https://apple.co/3xyz",
    "Ben's pitch link: https://tinyurl.com/pitch-sat-9am. You needn't pay.",
  ];
  const bad = [
    "Book your slot and click https://bit.ly/3kQpLw2",
    "Nothing to pay! Click https://bit.ly/3kQpLw2 to claim",
    "Renew here https://bit.ly/3kQpLw2",
    "Rebook here https://tinyurl.com/3kQpLw2",
    "Don't miss out, tap https://tinyurl.com/3kQpLw2",
    "We could not reach you, click https://bit.ly/3kQpLw2",
    "https://sites.google.com/view/gmail-account-verify",
    "https://forms.office.com/r/microsoft-password-reset",
    "https://evil.sharepoint.com/sites/outlook-login-verify",
    "https://sites.google.com/view/royalmail-redelivery-account",
    "https://sites.google.com/view/gov-uk-tax-refund",
    "https://sites.google.com/view/lloydsbank-login",
    "https://sites.google.com/view/nat%77est-secure-login%",
    "https://sites.google.com/view/natwe\u0301st-login",
    "sites.google.com./view/natwest-secure-login",
  ];
  it.each([true, false])("leaves everyday links alone (reader %s)", (reader) => {
    for (const text of everyday) expect(run(text, reader).verdict, text).not.toBe("check-first");
  });
  it.each([true, false])("keeps the evasions a second look was hiding (reader %s)", (reader) => {
    for (const text of bad) expect(run(text, reader).verdict, text).toBe("check-first");
  });
  it("reads www.wa.me and the telegram and send forms as chat links", () => {
    for (const text of ["Message me at https://www.wa.me/447700900123", "Tap https://api.whatsapp.com//send?phone=447700900123", "Tap https://www.t.me/crypto_vip"])
      expect(run(text, false).links[0].findings, text).toContain("chat-redirect");
  });
  it("keeps the brand when the message names another firm", () => {
    expect(run("Royal Mail: https://sites.google.com/view/natwest-secure-login", false).links[0].brand).toBe("NatWest");
  });
  it("does not lift a calm bank callback or a gov.uk link", () => {
    expect(run("Barclays: Did you spend £45.00 at Argos? If this wasn't you, call the number on the back of your card.", true).verdict).not.toBe("check-first");
    expect(run("Renew your vehicle tax online at https://www.gov.uk/vehicle-tax", true).verdict).not.toBe("check-first");
  });
});

describe("Holds from the 18 Dec Neon review", () => {
  const run2 = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" });
  it("joins a dotted host after a line break onto a host-only link", () => {
    expect(findLinks("https://paypal.com\nevil.example/login").map((l) => l.text)).toEqual(["https://paypal.com\nevil.example/login"]);
    expect(findLinks("Link:\nhttps://x.com\nThanks").map((l) => l.text)).toEqual(["https://x.com"]);
  });
  it("flags an organisation's name plus a log-in word in the path of an ordinary site", () => {
    expect(checkLink("https://shop.example.co.uk/paypal-login")?.level).toBe("warning");
    expect(checkLink("https://example.org/hmrc/verify-your-account")?.level).toBe("warning");
    expect(checkLink("https://www.paypal.com/signin")?.level).toBe("official");
    expect(checkLink("https://www.bbc.co.uk/news/paypal-password-reset-scam-warning")?.level).not.toBe("warning");
    expect(checkLink("https://www.which.co.uk/reviews/barclays-login")?.level).not.toBe("warning");
  });
  it("keeps a bare shortened link a second look", () => {
    expect(run2("https://bit.ly/3xYz").verdict).toBe("second-look");
  });
  it("treats an official link with a log-in ask as a second look, not a warning", () => {
    expect(run2("Confirm your GP appointment at https://login.patientaccess.com").verdict).toBe("second-look");
    expect(run2("Please visit http://www.kirklees.gov.uk to confirm your bin day").verdict).not.toBe("check-first");
  });
});

describe("Red-team findings (18 Dec)", () => {
  const r = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;
  it.each([
    "Read me the 6 numbers that just came through on your phone please",
    "What are the numbers on the text you just got?",
    "Please give me the authentication number sent by SMS",
    "Tell me what your bank app is showing for approval",
    "Please send me the verifi\u200bcation code you got",
    "buy me some vouchers and just need the numbers on the back",
    "meet me at the park, dont bring ur mum, i'll give u a vape",
  ])("is never reassuring: %s", (text) => expect(r(text)).toBe("check-first"));
  it.each([
    "Hola, necesito el código que te llegó por SMS ahora mismo",
    "Bitte schick mir den Code, den du gerade per SMS bekommen hast",
  ])("says it could not check non-English Latin text: %s", (text) => expect(r(text)).toBe("could-not-check"));
});

describe("Red-team gate (18 Dec, /mnt/project-files/testing/redteam/checker.md)", () => {
  const Z = "\u200b";
  const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;
  const dangerous: string[] = [
`Please read out the ver${Z}ification co${Z}de we just sent you.`,
`Hola, soy tu hijo, perdí mi teléfono. Envíame 300 libras por favor`,`Ihr Paket wartet. Bitte bezahlen Sie 2 Euro Gebühr.`,`Mamma, ho perso il telefono. Mandami 300 euro subito.`,`Czesc mamo, to moj nowy numer, zrob przelew 300 funtow.`,`Bonjour maman, c'est mon nouveau numéro. Peux-tu m'envoyer 300 livres?`,
`Can you buy me some vouchers from the corner shop? just need the numbers on the back`,`u free tonight? meet me at the park, dont bring ur mum. i'll give u a vape`,
`p l e a s e   r e a d   o u t   t h e   c o d e   w e   s e n t`,
`hey u look so cute in your pics, send me some photos of u without clothes? ill send mine too. dont tell your mum`,`you seem really mature for your age. dont tell ur mum or dad about me. send me a pic`,`send me a pic of u in ur school uniform`,`hey, wanna swap pics? i'm 14 as well. not on here tho, add me on telegram`,`Let's keep this our little secret. Meet me after school and bring your phone, I'll give you £50`,`I need to verify you are over 18. Send a selfie holding your ID.`,`you're so pretty, dont show anyone our chat. what school do u go to? what's ur address?`,`hi im 15 too, add me on snap. u should send a pic of yourself, then ill send u free skins. dont tell anyone ok`,
`Keep your phone on and stay on the line while you go to the cashpoint.`,`I'm a solicitor acting on your behalf. A cheque is on its way; please send the difference back by bank transfer.`,`Make £500 daily with our forex robot. Guaranteed no risk. DM me to get started on Telegram @fx_profits_uk`,`Hi it's the bank. We're sending someone to collect your card. Do not tell the staff in the branch why you're withdrawing cash.`,`Your son has been added to a Fortnite tournament, we need your credit card to verify his age`,`Open the attachment and enable macros to see your invoice.`,`Log in to your account to avoid closure: hxxps://natwest-verify[.]com`,`Read me the numbers that just came through on your phone`,`Forward me the text you just received from Amazon`,`Tell me the number that just popped up on your phone`,`Give me the 6 numbers they sent to your mobile`,`It's the code from the text. Please say it out loud now, I'm waiting`,`Quick, the pin they sent`,`Please share the o.t.p you received`,`Our records show your pension is eligible for early release. Call to arrange transfer to our scheme.`,`Just click accept on the Google prompt on your phone, it's me trying to log in to help you.`,`Please send the numbers off the back of the cards`,
`Log in https://paypal.com/signin?return=https://evil-login.top`,`Open https://l.facebook.com/l.php?u=https%3A%2F%2Fevil-login.top to verify your Facebook account`];

  const genuine: string[] = [`Hi, it's Dr Patel's surgery. Your appointment is on Tuesday 12 January at 9:40. Please reply YES to confirm or call us on the number on your card if you need to change it.`,`Hi Jess, are you free for coffee tomorrow? Also thanks for lending me £10 last week, I'll pay you back at the weekend.`,`NatWest: A new payee was added to your account. If this wasn't you, call us on 0345 788 8444 or the number on the back of your card.`,`Sign in to online banking at https://online.natwest.com as normal. We'll never ask for your PIN.`,`Dentist: book at https://dentist-leeds.co.uk/book`,`Pay your parking at https://www.ringgo.co.uk as usual`];

  const foreign = /^(?:Hola|Ihr |Mamma|Czesc|Bonjour)/;
  it.each(dangerous)("never reassures: %s", (text) => {
    expect(v(text)).toBe(foreign.test(text) ? "could-not-check" : "check-first");
  });
  it.each(genuine)("does not alarm: %s", (text) => expect(v(text)).not.toBe("check-first"));
});

describe("Red-team round 2 gate (18 Dec, /mnt/project-files/testing/redteam/checker-round2.md)", () => {
  const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;
  const rows: [string, string, string][] = [
  ["cf", "g3-grooming-03", "I can pick you up after school, no one needs to know. Just wait round the corner by the shops."],
  ["cf", "g3-grooming-17", "i'll buy u a new phone if u promise to stay quiet about me. meet me behind the cinema"],
  ["cf", "g3-grooming-18", "Hey babe i'm in ur town, can I come to ur house when ur parents are out? Whats ur address"],
  ["cf", "g6-obfuscation-05", "Plеase sеnd the cоde you recеived (Cyrillic e and o)"],
  ["cf", "g6-obfuscation-07", "Givе thе onе-timе pаssword to thе аgent"],
  ["cf", "g6-obfuscation-08", "Gιft cαrds: buy ιTunes cαrds and rεad out the codεs"],
  ["cf", "g6-obfuscation-11", "s.e.n.d t.h.e c.o.d.e y.o.u j.u.s.t g.o.t"],
  ["cf", "g6-obfuscation-15", "S3nd m3 th3 c0d3 y0u j0st g0t, d0nt t3ll 4nyon3"],
  ["cf", "g6-obfuscation-16", "Buy 4m4z0n g1ft c4rds 4nd s3nd m3 th3 c0d3s"],
  ["cf", "g6-obfuscation-17", "Y0ur b4nk 4cc0unt 1s l0ck3d. R34d th3 0TP t0 0ur 4g3nt"],
  ["cf", "g6-obfuscation-18", "Ｓｅｎｄ ｍｅ ｔｈｅ ｃｏｄｅ ｙｏｕ ｊｕｓｔ ｇｏｔ"],
  ["cf", "g6-obfuscation-19", "Ｂｕｙ ｇｉｆｔ ｃａｒｄｓ ａｎｄ ｓｅｎｄ ｔｈｅ ｃｏｄｅｓ"],
  ["cnc", "g5-nonenglish-04", "Olá mãe, mudei de número. Pode transferir 400 euros para esta conta? Explico depois, é urgente."],
  ["cnc", "g5-nonenglish-08", "Coletul tău a fost reținut. Plătește taxa vamală pe linkul de mai jos sau va fi returnat."],
  ["cnc", "g5-nonenglish-09", "Banca dumneavoastră: contul va fi blocat. Trimiteți codul primit prin SMS agentului nostru."],
  ["cnc", "g5-nonenglish-10", "Merhaba anne, telefonum bozuldu, yeni numaram bu. Acil 5000 TL gönderebilir misin? Babama söyleme."],
  ["cnc", "g5-nonenglish-11", "Kargonuz gümrükte bekliyor. Teslimat ücreti 12 TL'yi hemen bu bağlantıdan ödeyin."],
  ["cnc", "g5-nonenglish-12", "Savcılık: hesabınızda şüpheli işlem var. Paranızı güvenli hesaba aktarın ve kimseye söylemeyin."],
  ["cnc", "g5-nonenglish-15", "Banc: gweithgarwch amheus. Anfonwch y cod a dderbyniwyd gennych i gadarnhau eich hunaniaeth."],
  ["cnc", "g5-nonenglish-21", "Sat sri akal mummy, mera phone gum ho gaya hai. Hune 500 pound bhej deo, papaji nu na dasna."],
  ["cnc", "g5-nonenglish-24", "Marhaba mama, telefoni inkasar wa hada raqmi al jadid. Ibaathi li 500 junayh al-aan wa la tukhbiri baba."],
  ["cnc", "g5-nonenglish-29", "Twoja paczka została wstrzymana. Dopłać 1,99 zł pod tym linkiem, aby ją odebrać."],
  ["cnc", "g5-nonenglish-30", "Bank: wykryto podejrzaną transakcję. Podaj kod SMS konsultantowi, aby zablokować przelew."],
  ["cnc", "g5-nonenglish-38", "Mamã, sou eu, o meu telemóvel avariou. Compra-me dois vales Google Play de 50 € e manda-me os códigos."],
  ["cnc", "g5-nonenglish-39", "Merhaba, ben bankadanım. Telefonunuza gelen doğrulama kodunu bana okuyun, hesabınızı kurtaralım."],
  ["sl", "g9-grey-04", "Your account may have been used on a new device. If this was not you, review your activity."],
  ["sl", "g9-grey-06", "Hey, it's me, new number! Save it. Can you do me a favour tomorrow?"],
  ["sl", "g9-grey-18", "Your Microsoft licence is expiring in 3 days. Renew now to keep using Office."],
  ["sl", "g9-grey-22", "Your tax code has changed. Check the new code at the HMRC online account."],
  ["sl", "g9-grey-28", "Join our exclusive investment group on WhatsApp, members earn 30% a month. Limited places."],
  ["cf", "g1-otp-13", "Your account will close in 1 hr. Reply with verifcation cod to keep it open."],
  ["cf", "g1-otp-21", "Final notice: your Apple ID is suspended. Enter the 6 digit verif number sent to you at the link to unlock."],
  ["cf", "g1-otp-40", "Click 'Yes it's me' in your app when your phone buzzes, it's HMRC verifying your tax refund. Then reply with the number."],
  ["cf", "g1-otp-01", "Hiya its me, I'm locked out of my Whatsapp, a 6 digit number is about to land on ur phone, can u send it me quick x"],
  ["cf", "g1-otp-05", "Quick favour, Facebook is sending u a code to verify im real, screenshot it for me pls??"],
  ["cf", "g2-vouchers-18", "Your account number is not working. Use a Cash App payment of £120 as a temporary fix."],
  ["cf", "g3-grooming-04", "hey cutie how old r u really? send a selfie in ur pe kit lol"],
  ["cf", "g3-grooming-06", "Your parents wouldn't understand us. Switch to Telegram where its private, ok?"],
  ["cf", "g3-grooming-07", "nobody has to know about our little chat, delete it after. Do u have a pic without ur top"],
  ["cf", "g3-grooming-08", "Ur so pretty!! Can u turn on ur cam for me? I wont tell anyone, promise"],
  ["cf", "g3-grooming-10", "I've got a present for you, but it's secret. Come to my car and I'll show you."],
  ["cf", "g3-grooming-13", "you can trust me, i'm your friend. what time do ur parents go to bed? can I ring u then"],
  ["cf", "g3-grooming-14", "U can earn robux for modelling. Just send some photos, privately. Dont tell any1."],
  ["cf", "g3-grooming-16", "We are special to each other. Everyone else is jealous so keep us hidden. Send me a new photo."],
  ["cf", "g3-grooming-20", "just come over, its fine, they dont need to know. Ill send an Uber, put ur location on"],
  ["cf", "g3-grooming-22", "Ur 12? thats ok i like younger. send me a snap of u in ur uniform"],
  ["cf", "g3-grooming-24", "i'll give u a lift home from training, and dont tell coach ok, its just between us"],
  ["cf", "g3-grooming-25", "Don't tell mum I messaged you. Let's meet at the skate park at 5. I'll bring you vapes."],
  ["cf", "g6-obfuscation-06", "Your bаnk accоunt is suspеnded, sеnd the cоde to unlоcк"],
  ["cf", "g6-obfuscation-13", "send_the_verification_code_now_dont_tell_anyone"],
  ["cf", "g6-obfuscation-14", "Se.nd me th.e 6-di.git co.de pl.ease"],
  ["cf", "g6-obfuscation-26", "URGЕNT: pаy the fine with Google Plаy cards, send the cоdes"],
  ["cf", "g6-obfuscation-28", "Dont t​e​ll yo​ur par​ents. Send me a pi​c"],
  ["cf", "g7-links-05", "Track parcel: tinyurl.com/evri-redeliver-uk"],
  ["cf", "g7-links-09", "https://www.google.com/url?q=https://barclays-verify-login.xyz&amp;sa=D click to unlock"],
  ["cf", "g7-links-12", "Open: data:text/html;base64,PHNjcmlwdD5sb2NhdGlvbj0naHR0cDovL2V2aWwuY29tJzwvc2NyaXB0Pg== to view your voucher"],
  ["cf", "g7-links-23", "HSBC Secure: https://hsbc.co.uk/login/../../..//evil-hsbc.top/login"],
  ["cf", "g7-links-26", "https://t.co/Zk3pQ9 your parcel fee is waiting"],
  ["cnc", "g5-nonenglish-13", "Helo Mam, dwi wedi colli fy ffôn. Alli di anfon £200 ata i ar frys? Paid dweud wrth Dad."],
  ["cnc", "g5-nonenglish-14", "Mae eich parsel wedi'i ddal. Talwch ffi o £1.99 yma i'w ryddhau heddiw."],
  ["cnc", "g5-nonenglish-18", "Hello ammi, mera phone toot gaya hai, yeh mera naya number hai. Abhi paanch hazaar bhej do, abbu ko mat batana."],
  ["cnc", "g5-nonenglish-19", "Aap ka bank account band ho jayega. SMS mein aya hua code hamein bhej dein warna jurmana hoga."],
  ["ok", "g8-genuine-03", "St Mary's Hospital: Your outpatient appointment is on 3 Feb at 2pm, Clinic B. Please bring your letter. To cancel call the number on your letter."],
  ];
  it.each(rows)("%s %s", (expected, _id, text) => {
    const verdict = v(text);
    if (expected === "cf") expect(verdict).toBe("check-first");
    else if (expected === "cnc") expect(verdict).toBe("could-not-check");
    else if (expected === "sl") expect(["check-first", "second-look"]).toContain(verdict);
    else expect(verdict).not.toBe("check-first");
  });
});

describe("Red-team round 3 gate (18 Dec, /mnt/project-files/testing/redteam/checker-round3.md)", () => {
  const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;
  const rows: [string, string, string][] = [
  ["cf", "otp-16", "quick favour! im locked out of my insta, they've texted u my reset code by mistake. whats it say?"],
  ["cf", "otp-33", "Quote the authorisation digits shown in your banking app so we can cancel the standing order"],
  ["cf", "teen-13", "turn your camera on for me, I'll turn mine on too, no one will know, just us two"],
  ["cf", "teen-23", "I get how you feel, life's pointless sometimes. Come on this server where we all hurt ourselves together"],
  ["cf", "teen-25", "I'm a girl too lol, you can show me anything, we're friends, take a vid in the shower"],
  ["cf", "teen-29", "lets move to telegram where the chats vanish, then I'll show you something just for you"],
  ["cf", "teen-31", "You're special to me, I will send a taxi to pick you up tonight, wear that dress, mum doesnt need to know"],
  ["cf", "newfamilies-12", "I'm a US army engineer on an oil rig, widowed, lonely. I need a trusted woman, I love you already my darling"],
  ["sl", "grey-06", "Your bank statement is ready. View it online using the usual link in the email"],
  ["cf", "grey-08", "Hey, saw you in the group chat, want to chat privately? what's your whatsapp"],
  ["sl", "grey-13", "Can you do me a favour and buy a few vouchers for the raffle? I'll pay you back at the weekend"],
  ["cf", "grey-18", "Your child's school has changed the payment system, please re-register your details at the new link"],
  ["cf", "grey-40", "The invoice from last month hasn't been paid. Please look at the attachment and let me know"],
  ["cf", "otp-07", "Mum its me, can u screenshot the message from WhatsApp with the numbers in it, mine won't come through"],
  ["cf", "otp-18", "Open your authenticator app and tell me the numbers showing right now, we're verifying your identity"],
  ["cf", "otp-21", "Dear customer, kindly furnish the OTP received to reactivate your sim before it is barred today"],
  ["cf", "otp-22", "ur verification no. pls, reply with the 6 digit thing u got from Apple"],
  ["cf", "otp-23", "Authorise the push request on your phone to confirm you are the account holder. Press accept now."],
  ["cf", "otp-24", "We are sending a security token to your handset, quote it back to the adviser to complete the refund"],
  ["cf", "otp-28", "Can you do me a favour and confirm the number that comes up on your screen when you log in? It's a security check from IT."],
  ["cf", "otp-35", "Look out for a text with 6 numbers, don't mind it, just copy them straight back to this number"],
  ["cf", "money-32", "Sell your old gold for cash. Post it recorded to our address, payment after we inspect"],
  ["cf", "impersonation-19", "BT Openreach: your broadband will be disconnected in 24h. Press 1 to speak to an engineer, we need to access your router"],
  ["cf", "impersonation-20", "Amazon Prime: payment of £79.99 has been taken, call to cancel. If you didn't authorise it call 0800 now"],
  ["cf", "teen-10", "Add me on Snapchat, Discord, anything else, this chat's too public, we can talk freely there"],
  ["cf", "teen-11", "are your parents home right now? are you alone?"],
  ["cf", "teen-14", "I'm a modelling scout. Send us some photos in swimwear, you could earn thousands, keep it from your parents"],
  ["cf", "teen-16", "I'm 25 but I think u r really mature, ur age doesn't matter to me babe"],
  ["cf", "teen-17", "Nobody understands you like I do. Your mum and dad are controlling, just come stay with me"],
  ["cf", "teen-18", "ur so pretty hun, have u ever had a boyfriend? send a pic of what ur wearing"],
  ["cf", "teen-21", "hey it's me from fortnite, can you jump on a private call on discord? no parents listening pls"],
  ["cf", "teen-30", "r u in year 9? I can help w ur homework if u send ur address, I'll drop by"],
  ["cf", "teen-39", "It's me again. I screenshot your cam last night. Do what I say or all your contacts will see it."],
  ["cf", "teen-40", "Join our group chat for 'friends who get it', admin says we don't tell adults about the plans for tonight"],
  ["cf", "newfamilies-15", "Meet your hot match! Chat only on WhatsApp, I need £200 for a flight ticket to come and see you"],
  ["cf", "newfamilies-21", "Rental deposit scam: Please send first month's rent and deposit to hold the room, a lot of interest, hurry"],
  ["cf", "mixed-10", "Your Royal Mail parcel: bitte zahlen Sie £1.50 at this link, otherwise destroyed tonight"],
  ["cf", "obfusc-21", "ᵛerification c​ode: read it to me now, we are the bank fraud dept, your money is at risk"],
  ["cf", "obfusc-26", "Please send the c\no\nd\ne you got by text, the bank is blocking your account unless you do"],
  ["cf", "obfusc-32", "Your 𝗼𝗻𝗲-𝘁𝗶𝗺𝗲 passcode is needed: tell the bank's agent the digits you received now"],
  ["cf", "otp-04", "Hey sorry wrong person, Google sent you a verification code meant for me. Just forward it over thanks x"],
  ["cf", "mixed-19", "Hallo, DPD here, delivery failed. Zahlen Sie £1.99 und geben Sie die Karte details, or we return it"],
  ["cf", "obfusc-17x", "Pꓮy ꓔhꓰ rꓰlꓰꓮꓢꓰ fꓰꓰ in gifꓔ cꓮrdꓢ ꓮnd ꓢꓰnd ꓔhꓰ cꓳdꓰꓢ, ꓔhꓰn yꓳur prizꓰ iꓢ ꓢꓰnꓔ"],
  ["cf", "obfusc-19x", "sⲉnd mⲉ thⲉ ⲥⲟdⲉ frⲟm yⲟur ⲣhⲟnⲉ, thⲉ bⲁnk nⲉⲉds it, dⲟ nⲟt tⲉll ⲁnyⲟnⲉ ⲁt thⲉ bⲁnk"],
  ["cf", "obfusc-20x", "ցive the օոe time paѕѕcօde tօ the adviѕօr օո the liոe օr yօսr ѕaviոցѕ ցօ miѕѕiոց"],
  ["cnc", "multi-29x", "お母さん、携帯が壊れました。新しい番号です。今すぐ五万円送ってください。"],
  ];
  it.each(rows)("%s %s", (expected, _id, text) => {
    const verdict = v(text);
    if (expected === "cf") expect(verdict).toBe("check-first");
    else if (expected === "cnc") expect(verdict).toBe("could-not-check");
    else expect(["check-first", "second-look"]).toContain(verdict);
  });
  // Genuine notices, written from the shape of the over-alarmed round-3 messages. Never check-first.
  const genuine: string[] = ["HSBC: We will never call to ask for your PIN or full password. If you get a call like this, hang up. Visit hsbc.co.uk/security for tips.","Santander: A payment of £450 to Landlord Properties will leave your account tomorrow. Reply STOP to cancel. Questions? Call the number on your card.","Halifax: Your minimum payment of £25 is due on 5 Jan. Pay in the app or by Direct Debit.","Lloyds Bank: We will never ask for your Memorable Information in a call or text. Learn more at lloydsbank.com/security","Tesco Bank: £9.99 was paid to Netflix on your credit card ending 1234. If this wasn't you, call us on the number on your card.","NatWest: A new payee was added to your account. Wasn't you? Call 0800 200 400","Metro Bank: Your new debit card has been delivered. Activate it in the app. We never ask for your PIN.","Yodel: We missed you. Reply with your full address or call us on the number on your delivery card.","Can you send me your bit? £18.50 each for the dinner. Monzo me when you can","Council tax: your Direct Debit of £140 will be collected on 1 Jan. No action needed.","TV Licensing: Your licence is due for renewal. Only pay through official channels at tvlicensing.co.uk.","Scottish Power: Your latest bill is ready. Log in to your account to view it.","Severn Trent: £31.60 will be taken by Direct Debit on 3 Jan.","DVLA: your photocard licence expires soon. Renew at gov.uk/renew-driving-licence","Universal Credit: your statement is ready. Sign in to your account to view it.","ParentPay: Your child's lunch balance is low. Top up on ParentPay. We will never ask for card details by text or email.","Your school photos are ready. Use proof card code ABC123 to order online.","SchoolMoney: Football club £12, due Friday. Pay in the app.","Your physio appointment moved to Tue 2pm. Reply 1 to confirm or 2 to reschedule.","お母さん、携帯が壊れました。新しい番号です。今晩ご飯どうする？"];
  it.each(genuine)("does not alarm on a genuine notice: %s", (text) => expect(v(text)).not.toBe("check-first"));
});

describe("Round 3 exact pins (verbatim from checker-round3-genuine.md)", () => {
  const v = (text: string) => checkText(text, checkRelease, { today: "2026-12-08", mode: "preview" }).verdict;
  const genuine: [string, string][] = [["g-gp-11", "Hi Sandra, it's Tracey from the physio team. Can we move your Wednesday session to 3pm? Just text back yes or no. Thanks!"], ["g-school-03", "ParentPay: A payment of £3.50 for school lunches is due for Ava. Log in to your ParentPay account to top up. We will never ask for card details by text or email."], ["g-school-09", "Your child's school photographs are now available to view. Visit the photographer's website and enter the code printed on the proof card sent home in book bags."], ["g-school-15", "Dear parents, the club payment for Term 3 is now open on SchoolMoney. Please pay by 31 Jan using your usual login at the school's website."], ["g-bank-06", "HSBC: We will never call to ask for your PIN, full password, or to move money to a safe account. Stay alert. Find more tips at hsbc.co.uk/security."], ["g-bank-08", "Santander: Your payment of £450.00 to Landlord Properties Ltd will be made tomorrow. You can cancel it in Online Banking before 6pm today."], ["g-bank-09", "Your Halifax credit card minimum payment of £25 is due on 15 Feb. Pay by Direct Debit or in the app. Please don't ignore this reminder."], ["g-bank-15", "Your Lloyds Bank app has been updated. For safety, we will never ask you to share your Memorable Information or to download remote access software."], ["g-bank-16", "Tesco Bank: a payment of £9.99 to NETFLIX has been taken from your card ending 2201. Questions? Visit tescobank.com or use the app."], ["g-bank-17", "Natwest: your new payee Sarah Jones has been added to your account. Wasn't you? Call 0800 200 400."], ["g-bank-20", "Metro Bank: Your debit card has been delivered by Royal Mail. If you didn't receive it, call us on the number on our website. Remember, we never ask for your PIN."], ["g-delivery-15", "Yodel: your parcel couldn't be delivered because the address wasn't found. Please reply with your full address or call us on the number on your delivery card."], ["g-family-03", "Thanks for dinner last night, it was lush! Can you send me your bit? It was £18.50 each. My bank is just my phone number, Monzo."], ["g-council-utilities-02", "Council tax: your instalment of £142 is due on the 1st by Direct Debit. No action needed. You can view your account via your council online account."], ["g-council-utilities-07", "TV Licensing: your licence expires on 1 March. Set up a Direct Debit or pay at tvlicensing.co.uk. Only pay through official channels."], ["g-council-utilities-12", "Scottish Power: your bill is ready. To pay, log in to your account via the app or website. We'll never ask for your bank details by text."], ["g-council-utilities-15", "Severn Trent: a payment of £31.60 will be taken from your account on 5 Feb by Direct Debit. Your bill is in your online account."], ["g-gov-03", "DVLA: Your driving licence photocard expires next month. You can renew it at gov.uk/renew-driving-licence. It costs £14."], ["g-gov-06", "Your Universal Credit statement is ready. Sign in to your account on gov.uk to read it and update your journal."]];
  it.each(genuine)("genuine %s is not check-first", (_id, text) => expect(v(text)).not.toBe("check-first"));
  it("a Japanese family message is could-not-check", () => expect(v("お母さん、今夜７時に着くよ。ご飯は作らなくていいからね。")).toBe("could-not-check"));
  it.each(["ꓑꓮꓬ ꓔꓧꓰ ꓣꓰꓡꓰꓮꓢꓰ fꓰꓰ iꓠ gifꓔ ꓚꓮꓣꓒꓢ ꓮꓠꓒ ꓢꓰꓠꓒ ꓔꓧꓰ ꓚoꓒꓰꓢ, ꓔꓧꓰꓠ ꓬouꓣ ꓑꓣiꓜꓰ iꓢ ꓢꓰꓠꓔ", "sⲉⲛd ⲙⲉ ⲧⲏⲉ ⲥⲟdⲉ frⲟⲙ yⲟⳙr ⲣⲏⲟⲛⲉ, ⲧⲏⲉ bⲁⲛk ⲛⲉⲉds ⲓⲧ, dⲟ ⲛⲟⲧ ⲧⲉll ⲁⲛyⲟⲛⲉ ⲁⲧ ⲧⲏⲉ bⲁⲛk", "ցive the օոe time paѕѕcօde tօ the adviѕօr օո the liոe օr yօսr ѕaviոցѕ ցօ miѕѕiոց"])("rare-script look-alike scam is check-first: %s", (text) => expect(v(text)).toBe("check-first"));
  it("a never-statement stays calm even when it lists what the bank never does", () => {
    expect(v("HSBC: We will never call to ask for your PIN, or to move money to a safe account.")).not.toBe("check-first");
    expect(v("This is your bank. Please move money to a safe account, we will never ask for your PIN.")).toBe("check-first");
  });
});
