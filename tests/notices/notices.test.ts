/** Team 12 unit tests: sender settings, the Resend adapter, unsubscribe links, periods, email words and the job. */
import { describe, expect, it, onTestFinished, vi, afterEach, beforeEach } from "vitest";
import { companyDisclosure, stubCompany } from "../helpers/company";
import { senderSettings, resendSender, SendFailed, optInEmailsReady, type EmailMessage, type EmailSender } from "../../lib/notices/provider";
import { readUnsubscribe, unsubscribeQuery, unsubscribeToken } from "../../lib/notices/tokens";
import { ukQuarter, ukWeek, startOfUkDay } from "../../lib/notices/periods";
import { acknowledgement, coolingOffNotice, checkInReminder, giftPurchaseConfirmation, purchaseConfirmation, radarEmail, renewalReminder, followingRenewal, MEMBERSHIP_INCLUDES, START_NOW_WORDINGS } from "../../lib/notices/templates";
import { GIFT_REFUNDS, GIFT_TERMS, giftRefunds } from "../../lib/billing/gift";
import { giftWordingReady } from "../../lib/notices/wording";
import { giftContract } from "../../lib/legal";
import { REMINDER_WORDS } from "../../lib/notices/schedule";
import { START_NOW_DECEMBER, START_NOW_JANUARY, START_NOW_VERSIONS } from "../../lib/checkout";
const START_NOW_LABEL = START_NOW_DECEMBER.label; const START_NOW_WORDING_VERSION = START_NOW_DECEMBER.version;
import { readFileSync } from "node:fs";
import { confirmationSaved, waitingConfirmation } from "../../lib/notices/waiting";
import { ConfirmationGate } from "../../components/notices/ConfirmationGate";
import { renderToStaticMarkup } from "react-dom/server";
import { radarIssueFor, validIssue } from "../../lib/notices/radar";
import { confirmationFor, runNotices, UNREADABLE, definitelyNotSent, nearUkMidnight } from "../../lib/notices/job";
import { gbpPence, expectedPence, offer } from "../../lib/pricing";
import { paymentRefund } from "../../lib/billing/membership-account";
import { deliveryEvent, verifyEvent } from "../../lib/notices/events";
import { createHmac } from "node:crypto";
import * as trust from "../../lib/trust/claims";
import * as database from "../../lib/db";
import * as provider from "../../lib/notices/provider";
import { POST as runScheduledNotices } from "../../app/api/ops/notices/route";
import { POST as oneClick } from "../../app/api/notices/unsubscribe/route";
import { POST as receiveEvent } from "../../app/api/notices/events/route";

const SECRET = "s".repeat(40);
const USER = "0b7e3c1a-9a4f-4c4e-8f6a-2d3e4f5a6b7c";
const msg = (over: Partial<EmailMessage> = {}): EmailMessage =>
  ({ to: "parent@example.test", subject: "Hello", text: "t", html: "<p>t</p>", idempotencyKey: "k1", ...over });

const WEBHOOK = `whsec_${Buffer.from("a made-up signing key, 32 bytes!").toString("base64")}`;

describe("delivery events", () => {
  const body = JSON.stringify({ type: "email.delivered", created_at: "2027-01-05T10:00:03.000Z", data: { email_id: "em_madeup1" } });
  const sign = (b: string, id = "msg_1", ts = "1799143203") => `v1,${createHmac("sha256", Buffer.from(WEBHOOK.slice(6), "base64")).update(`${id}.${ts}.${b}`).digest("base64")}`;
  const now = new Date(1799143203 * 1000);
  it("acknowledges signed events only when stored or queued by the delivery function", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: false }).mockResolvedValueOnce({ data: true });
    vi.spyOn(database, "getDb").mockReturnValue({ rpc } as unknown as ReturnType<typeof database.getDb>);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const post = (signature = sign(body)) => receiveEvent(new Request("https://example.test/api/notices/events", {
      method: "POST", body, headers: { "svix-id": "msg_1", "svix-timestamp": "1799143203", "svix-signature": signature },
    }));
    try {
      vi.stubEnv("RESEND_WEBHOOK_SECRET", "");
      expect((await post()).status).toBe(404);
      vi.stubEnv("RESEND_WEBHOOK_SECRET", WEBHOOK);
      expect((await post("v1,bad")).status).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
      expect((await post()).status).toBe(503);
      expect((await post()).status).toBe(200); // Stored before the send was recorded.
      expect((await post()).status).toBe(200);
      expect(rpc).toHaveBeenCalledWith("kwn_delivery_event", {
        provider: "em_madeup1", event: "delivered", at: "2027-01-05T10:00:03.000Z",
      });
    } finally { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllEnvs(); }
  });
  it("accepts only a body signed with the webhook secret, within 5 minutes", () => {
    expect(verifyEvent(WEBHOOK, { id: "msg_1", timestamp: "1799143203", signature: sign(body) }, body, now)).toBe(true);
    expect(verifyEvent(WEBHOOK, { id: "msg_1", timestamp: "1799143203", signature: `v1,bad ${sign(body)}` }, body, now)).toBe(true);
    expect(verifyEvent(WEBHOOK, { id: "msg_1", timestamp: "1799143203", signature: sign(body) }, body.replace("delivered", "bounced"), now)).toBe(false);
    expect(verifyEvent(WEBHOOK, { id: "msg_2", timestamp: "1799143203", signature: sign(body) }, body, now)).toBe(false);
    expect(verifyEvent(WEBHOOK, { id: "msg_1", timestamp: "1799143203", signature: sign(body) }, body, new Date(now.getTime() + 6 * 60_000))).toBe(false);
    expect(verifyEvent(WEBHOOK, { id: "msg_1", timestamp: "1799143203", signature: null }, body, now)).toBe(false);
  });
  it("distinguishes dated dispatch from delivery and bounce, and ignores unrelated events", () => {
    expect(deliveryEvent(body)).toEqual({ providerId: "em_madeup1", event: "delivered", at: new Date("2027-01-05T10:00:03.000Z") });
    for (const never of ["email.bounced", "email.failed", "email.suppressed"]) expect(deliveryEvent(body.replace("email.delivered", never))?.event, never).toBe("bounced");
    expect(deliveryEvent(body.replace("email.delivered", "email.sent"))).toEqual({
      providerId: "em_madeup1", event: "sent", at: new Date("2027-01-05T10:00:03.000Z") });
    for (const type of ["email.sent", "email.delivered"]) {
      expect(deliveryEvent(body.replace("email.delivered", type).replace("2027-01-05T10:00:03.000Z", "bad"))).toBeNull();
    }
    for (const type of ["email.delivery_delayed", "email.opened"]) expect(deliveryEvent(body.replace("email.delivered", type))).toBeNull();
    expect(deliveryEvent(body.replace("em_madeup1", "bad id"))).toBeNull();
    expect(deliveryEvent("not json")).toBeNull();
  });
});

describe("sender settings", () => {
  it("is off unless a sender, a valid from address and its key are all set", () => {
    expect(senderSettings({})).toBeNull();
    expect(senderSettings({ NOTICES_SENDER: "resend", NOTICES_FROM: "KeepWise <hello@keepwise.uk>" })).toBeNull();
    expect(senderSettings({ NOTICES_SENDER: "resend", NOTICES_FROM: "not an address", RESEND_API_KEY: "re_abcdefgh123" })).toBeNull();
    // Without the delivery webhook's secret nothing could count as delivered, so the sender stays off.
    expect(senderSettings({ NOTICES_SENDER: "resend", NOTICES_FROM: "KeepWise <hello@keepwise.uk>", RESEND_API_KEY: "re_abcdefgh123" })).toBeNull();
    expect(senderSettings({ NOTICES_SENDER: "resend", NOTICES_FROM: "KeepWise <hello@keepwise.uk>", RESEND_API_KEY: "re_abcdefgh123",
      RESEND_WEBHOOK_SECRET: WEBHOOK }))
      .toMatchObject({ kind: "resend", from: "KeepWise <hello@keepwise.uk>" });
    expect(senderSettings({ NOTICES_SENDER: "smtp", NOTICES_FROM: "hello@keepwise.uk" })).toBeNull();
  });
  it("never writes outbox files in production", () => {
    expect(senderSettings({ NOTICES_SENDER: "outbox", NOTICES_FROM: "hello@keepwise.uk", NODE_ENV: "production" })).toBeNull();
    expect(senderSettings({ NOTICES_SENDER: "outbox", NOTICES_FROM: "hello@keepwise.uk", NODE_ENV: "development" })?.kind).toBe("outbox");
  });
  it("opt-in emails need both a sender and the unsubscribe secret", () => {
    const base = { NOTICES_SENDER: "resend", NOTICES_FROM: "hello@keepwise.uk", RESEND_API_KEY: "re_abcdefgh123", RESEND_WEBHOOK_SECRET: WEBHOOK };
    expect(optInEmailsReady(base)).toBe(false);
    expect(optInEmailsReady({ ...base, NOTICES_TOKEN_SECRET: SECRET })).toBe(true);
  });
});

describe("Resend adapter", () => {
  const settings = { from: "KeepWise <hello@keepwise.uk>", apiKey: "re_abcdefgh123", replyTo: "hello@keepwise.uk" };
  it("posts one message with an idempotency key and returns the provider id", async () => {
    const fetcher = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ id: "4ef9a417-02e9-4d39" }), { status: 200 }));
    const result = await resendSender(settings, fetcher as unknown as typeof fetch).send(msg({ headers: { "List-Unsubscribe": "<https://x/y>" } }));
    expect(result.id).toBe("4ef9a417-02e9-4d39");
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe("k1");
    expect(JSON.parse(String(init.body))).toMatchObject({ from: settings.from, to: ["parent@example.test"], reply_to: "hello@keepwise.uk",
      headers: { "List-Unsubscribe": "<https://x/y>" } });
  });
  it("treats 429 and 5xx as retryable, other refusals as not", async () => {
    const reply = (status: number) => resendSender(settings, (async () => new Response("{}", { status })) as unknown as typeof fetch);
    await expect(reply(429).send(msg())).rejects.toMatchObject({ retryable: true, reason: "status_429" });
    await expect(reply(503).send(msg())).rejects.toMatchObject({ retryable: true });
    await expect(reply(422).send(msg())).rejects.toMatchObject({ retryable: false });
  });
  it("refuses header injection and bad recipients before calling the provider", async () => {
    const fetcher = vi.fn();
    const sender = resendSender(settings, fetcher as unknown as typeof fetch);
    await expect(sender.send(msg({ subject: "Hi\r\nBcc: x@y.z" }))).rejects.toBeInstanceOf(SendFailed);
    await expect(sender.send(msg({ to: "a@b.c, d@e.f" }))).rejects.toBeInstanceOf(SendFailed);
    await expect(sender.send(msg({ headers: { "X-Bad": "a\r\nb" } }))).rejects.toBeInstanceOf(SendFailed);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("unsubscribe links", () => {
  const env = { NOTICES_TOKEN_SECRET: SECRET };
  it("round-trips and rejects tampering, other kinds and a short secret", () => {
    const q = new URLSearchParams(unsubscribeQuery(USER, "radar", env)!);
    expect(readUnsubscribe({ u: q.get("u"), k: q.get("k"), t: q.get("t") }, env)).toEqual({ userId: USER, kind: "radar" });
    expect(readUnsubscribe({ u: q.get("u"), k: "checkin", t: q.get("t") }, env)).toBeNull();
    expect(readUnsubscribe({ u: USER.replace("0b", "0c"), k: "radar", t: q.get("t") }, env)).toBeNull();
    expect(readUnsubscribe({ u: USER, k: "renewal_late", t: q.get("t") }, env)).toBeNull();
    expect(unsubscribeToken(USER, "radar", { NOTICES_TOKEN_SECRET: "short" })).toBeNull();
  });
});

describe("one-click unsubscribe", () => {
  // RFC 8058 lets a mail app send the same field either way.
  const link = () => `https://keepwise.uk/api/notices/unsubscribe?${unsubscribeQuery(USER, "radar", { NOTICES_TOKEN_SECRET: SECRET })}`;
  const press = (body: BodyInit, url = link(), headers?: HeadersInit) => oneClick(new Request(url, { method: "POST", body, headers }));
  const fields = (value = "One-Click") => { const form = new FormData(); form.set("List-Unsubscribe", value); return form; };
  let calls: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.stubEnv("NOTICES_TOKEN_SECRET", SECRET);
    calls = vi.fn(async () => ({ data: true, error: null }));
    vi.spyOn(database, "getDb").mockReturnValue({ rpc: calls } as never);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
  it("accepts the field as multipart and as a plain form", async () => {
    expect((await press(fields())).status).toBe(200);
    expect((await press(new URLSearchParams({ "List-Unsubscribe": "One-Click" }))).status).toBe(200);
    expect(calls).toHaveBeenCalledTimes(2);
  });
  it("still needs the signed link and the right field, and refuses a large or broken body", async () => {
    expect((await press(fields(), link().slice(0, -3) + "zzz")).status).toBe(400);
    expect((await press(fields("Something else"))).status).toBe(400);
    const large = fields(); large.set("padding", "x".repeat(200_000));
    // Sent as bytes, as a real request arrives. Node 25 raises an unhandled error when reading stops part-way through a form it is still writing out.
    const sent = new Response(large);
    expect((await press(await sent.arrayBuffer(), link(), { "content-type": sent.headers.get("content-type")! })).status).toBe(400);
    expect((await press("nonsense", link(), { "content-type": "multipart/form-data; boundary=x" })).status).toBe(400);
    expect(calls).not.toHaveBeenCalled();
  });
});

describe("UK periods", () => {
  it("quarters and ISO weeks start at UK midnight, in GMT and BST", () => {
    expect(ukQuarter(new Date("2027-02-15T12:00:00Z"))).toEqual({ key: "2027-Q1", start: new Date("2027-01-01T00:00:00Z") });
    expect(ukQuarter(new Date("2027-04-01T00:30:00+01:00")).start).toEqual(new Date("2027-03-31T23:00:00Z"));
    expect(ukWeek(new Date("2027-01-01T10:00:00Z")).key).toBe("2026-W53");
    expect(ukWeek(new Date("2027-01-04T10:00:00Z"))).toEqual({ key: "2027-W01", start: new Date("2027-01-04T00:00:00Z") });
    expect(startOfUkDay("2027-07-05")).toEqual(new Date("2027-07-04T23:00:00Z"));
  });
});

describe("email words", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("a reminder puts everything the law asks for in one marked paragraph (Sch 23 paras 30-39)", () => {
    const r = renewalReminder({ origin: "https://keepwise.uk", plan: "family-year", renewsAt: new Date("2028-01-18T00:00:00Z"), pence: 9900, stage: "early",
      contractMade: new Date("2027-01-18T10:00:00Z"), previousRenewal: { pence: 7900 } });
    expect(r.subject).toBe("Your KeepWise membership renews on 18 January 2028");
    const all = "Your KeepWise Family membership renews on 18 January 2028 for £99. Your previous renewal was £79. This renewal costs £20 more. "
      + "Your next payment of £99 becomes due on 18 January 2028. We will charge your saved card on or after that date. "
      + "To avoid this payment, choose “Cancel renewal” on your account page by the end of 17 January 2028 (UK time). If you don’t cancel, £99 is the least you will have to pay. "
      + "Your membership renews every year at £99 until you cancel. Your following renewal is on 18 January 2029.";
    expect(r.text).toContain(all);
    expect(r.html).toContain(`<strong>${all}</strong>`);
    expect(r.text).toContain("https://keepwise.uk/account");
    expect(r.text).toContain("can't be turned off");
    expect(r.html).not.toMatch(/<img|utm_/);
    const monthly = renewalReminder({ origin: "https://keepwise.uk", plan: "family-month", renewsAt: new Date("2028-03-02T00:00:00Z"), pence: 1100, stage: "monthly", contractMade: new Date("2027-02-02T10:00:00Z"), anchor: new Date("2027-02-02T10:00:00Z") });
    expect(monthly.text).toContain("Your membership renews every month at £11 until you cancel.");
    expect(monthly.text).not.toContain("previous renewal");
  });
  it("the cooling-off notice states the period, how to cancel and the full refund", () => {
    const r = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year", renewedAt: new Date("2028-01-18T06:00:00Z"), paidAt: new Date("2028-01-18T06:00:00Z"), deliveredAt: new Date("2028-01-18T06:00:00Z"), pence: 9900, periodEnd: new Date("2029-01-18T00:00:00Z"), contractMade: new Date("2027-01-18T06:00:00Z") });
    expect(r.subject).toBe("Your KeepWise membership has renewed: you can cancel until 1 February 2028");
    expect(r.text).toContain("Your legal cooling-off period began on 18 January 2028 and ends at the end of 1 February 2028 (UK time).");
    expect(r.text).toContain("Refund this payment");
    expect(r.text).toContain("the whole £99 back");
  });
  it("a late renewal notice gives the normal last day, the later one we go by, and our promise's day (roll-106 Q03 J01-1)", () => {
    const r = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year", renewedAt: new Date("2028-01-05T10:00:00Z"),
      paidAt: new Date("2028-01-05T10:00:00Z"), deliveredAt: new Date("2028-01-25T09:00:00Z"), pence: 9900,
      periodEnd: new Date("2029-01-04T10:00:00Z"), contractMade: new Date("2027-01-05T10:00:00Z") });
    expect(r.text).toContain("Your legal cooling-off period began on 5 January 2028. It normally ends at the end of 19 January 2028 (UK time). If we didn’t give you the cancellation information the law requires in time, your legal cancellation period is longer than this. Either way, you can cancel and get all your money back until the end of 7 February 2028 (UK time).");
    // Nobody has decided whether it broke the law, so it says neither that it did nor that the law extended the period.
    expect(r.text).not.toMatch(/We should have sent|period has been extended\. It/);
    expect(r.text).toContain("If you cancel in time, we refund the whole payment without deducting anything for the days you have used.");
    expect(r.text).not.toContain("a refund could be reduced");
  });
  it("speaks of a time that has gone in the past tense (roll-107 CLM-400-221)", () => {
    const facts = { origin: "https://keepwise.uk", plan: "family-year" as const, renewedAt: new Date("2028-01-05T10:00:00Z"),
      paidAt: new Date("2028-01-05T10:00:00Z"), dispatchedAt: new Date("2028-01-25T09:00:00Z"), deliveredAt: new Date("2028-01-25T09:00:00Z"), pence: 9900,
      periodEnd: new Date("2029-01-04T10:00:00Z"), contractMade: new Date("2027-01-05T10:00:00Z") };
    const late = coolingOffNotice({ ...facts, asOf: new Date("2028-03-01T10:00:00Z") }).text;
    for (const line of ["your legal cancellation period was longer than this. Either way, you could cancel and get all your money back until the end of 7 February 2028 (UK time).", "You could cancel this renewal in that time without giving a reason.",
      "If you cancelled in time, we refund the whole payment", "Our own promise gave you until the end of 8 February 2028."]) expect(late).toContain(line);
    expect(late).not.toContain("You can cancel this renewal in that time");
    // The law's time has gone and our promise hasn't.
    const between = coolingOffNotice({ ...facts, asOf: new Date("2028-02-08T10:00:00Z") }).text;
    expect(between).toContain("You could cancel this renewal in that time"); expect(between).toContain("Our own promise gives you until the end of 8 February 2028.");
  });
  it("a renewal notice corrected after the 12-month window keeps to our promise, which covers the law's fixed end (reg 6(3)(b))", () => {
    const r = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year", renewedAt: new Date("2028-01-05T10:00:00Z"),
      paidAt: new Date("2028-01-05T10:00:00Z"), deliveredAt: new Date("2029-01-10T09:00:00Z"), pence: 9900,
      periodEnd: new Date("2029-01-04T10:00:00Z"), contractMade: new Date("2027-01-05T10:00:00Z") });
    // Renewed 5 Jan 2028: the correction window ran 6 Jan 2028 to 5 Jan 2029, so a 10 Jan 2029 notice gets 18 Jan.
    expect(r.text).toContain("It normally ends at the end of 19 January 2028 (UK time). If we didn’t give you the cancellation information the law requires in time, your legal cancellation period is longer than this. Either way, you can cancel and get all your money back until the end of 18 January 2029 (UK time).");
  });
  it("keeps the cancellation instructions fixed when later arrival can no longer extend the deadline", () => {
    const facts = { origin: "https://keepwise.uk", plan: "family-year" as const, paidAt: new Date("2027-01-05T10:00:00Z"),
      pence: 9900, renewsAt: new Date("2028-01-05T10:00:00Z"), renewalPence: 9900, startRequest: null };
    const early = purchaseConfirmation({ ...facts, deliveredAt: facts.paidAt });
    expect(early.text).toContain("or any later date under our promise");
    for (const day of ["2028-01-05", "2028-01-10"]) {
      const copy = purchaseConfirmation({ ...facts, deliveredAt: new Date(day + "T10:00:00Z") });
      for (const body of [copy.text, copy.html]) {
        expect(body).toContain("send your message by the end of 19 January 2028");
        expect(body).not.toMatch(/any later date|If this email reaches you after|14 days after it arrives/);
      }
    }
  });
  it("a confirmation more than 12 months late says the time to cancel has ended, and offers no refund", () => {
    const r = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2027-01-05T10:00:00Z"),
      deliveredAt: new Date("2028-03-01T10:00:00Z"), pence: 9900, renewsAt: new Date("2028-01-05T10:00:00Z"), renewalPence: 9900, startRequest: null });
    expect(r.text).toContain("more than 12 months late, so your time to cancel this payment ended");
    expect(r.text).not.toContain("can still cancel within 14 days");
  });
  it("an on-time renewal notice gives the law's end and, separately, our longer promise", () => {
    const r = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year", renewedAt: new Date("2028-01-08T10:00:00Z"),
      paidAt: new Date("2028-01-08T10:00:00Z"), deliveredAt: new Date("2028-01-08T10:05:00Z"), pence: 9900,
      periodEnd: new Date("2029-01-08T10:00:00Z"), contractMade: new Date("2027-01-08T10:00:00Z") });
    expect(r.text).toContain("Your legal cooling-off period began on 8 January 2028 and ends at the end of 22 January 2028 (UK time). You can cancel this renewal in that time without giving a reason. Our own promise gives you until the end of 24 January 2028.");
    // Delivery can be later than sending: the account then follows the day it arrives.
    expect(r.text).toContain("If this email reaches you after 8 January 2028 but no later than 8 January 2029, our promise gives you 14 days after it arrives.");
  });
  it("the renewal notice goes from the renewal date, before the card charge has gone through", () => {
    const r = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year", renewedAt: new Date("2028-01-05T10:00:00Z"),
      paidAt: null, deliveredAt: new Date("2028-01-05T11:00:00Z"), pence: 9900,
      periodEnd: new Date("2029-01-04T10:00:00Z"), contractMade: new Date("2027-01-05T10:00:00Z") });
    expect(r.text).toContain("renewed on 5 January 2028, for £99. We haven’t yet confirmed receipt of that payment.");
    expect(r.text).toContain("began on 5 January 2028 and ends at the end of 19 January 2028");
    expect(r.text).toContain("Our refund promise runs for 14 days after we take payment");
    expect(r.subject).not.toContain("you can cancel until");
    for (const body of [r.text, r.html.replace(/&#34;/g, '"')]) {
      expect(body).toContain('To cancel this renewal, open your account page. If the payment has not gone through yet, choose "End now".');
      expect(body).toContain('This ends your membership straight away and stops future renewals, and you no longer owe this payment. If the payment has gone through, choose "Refund this payment" instead.');
      expect(body).toContain('"Cancel renewal" only stops future renewals. This payment is still due');
      expect(body).not.toContain('choose "Cancel renewal"');
      expect(body).toContain("If the payment goes through while we end your membership, we automatically refund the full £99 to your card.");
      expect(body).toContain("If you have already paid by the time you open your account");
    }
    expect(r.text).toMatch(/If the correct button for this renewal is missing or you cannot use it, email .+ now and say clearly that you want to cancel the renewal dated 5 January 2028\. Send your message before the deadline\./);
    expect(r.text).not.toContain("nothing more is taken");
    // Keeping the membership by paying is separate information (DMCC s266(3)(b)), and "nothing to do" isn't true yet.
    expect(r.text).not.toContain("Pay with another card");
    expect(r.text).not.toContain("you don't need to do anything");
    expect(r.text).toContain('choose "Refund this payment" next to it on your account page within 14 days of the day it is taken');
    expect(r.text).not.toContain("choose \"Refund this payment\" next to this renewal");
  });
  it("a reminder compares with the previous renewal, whether it went up, down or stayed the same", () => {
    const text = (pence: number, plan: "family-year" | "family-month" = "family-year") => renewalReminder({ origin: "https://keepwise.uk", plan, renewsAt: new Date("2029-01-05T10:00:00Z"), pence: 9900,
      stage: "late", contractMade: new Date("2027-01-05T10:00:00Z"), previousRenewal: { pence } }).text;
    expect(text(9900)).toContain("Your previous renewal was £99. This renewal costs the same.");
    expect(text(11900)).toContain("Your previous renewal was £119. This renewal costs £20 less.");
    // The renewal after the announced one (Sch 23 para 38).
    expect(text(9900)).toContain("Your following renewal is on 5 January 2030.");
    expect(followingRenewal(new Date("2027-01-31T10:00:00Z"), true).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    // Stripe keeps the anchor: after 28 Feb, a 31 Jan member renews on 31 Mar, not 28 Mar.
    expect(followingRenewal(new Date("2027-02-28T10:00:00Z"), true, new Date("2027-01-31T10:00:00Z")).toISOString()).toBe("2027-03-31T10:00:00.000Z");
    expect(followingRenewal(new Date("2029-02-28T10:00:00Z"), false, new Date("2028-02-29T10:00:00Z")).toISOString()).toBe("2030-02-28T10:00:00.000Z");
    expect(followingRenewal(new Date("2028-02-29T10:00:00Z"), false).toISOString()).toBe("2029-02-28T10:00:00.000Z");
  });
  it("opt-in emails carry a stop link and no household content; text is escaped in HTML", () => {
    const c = checkInReminder({ origin: "https://keepwise.uk", unsubscribe: "https://keepwise.uk/emails/unsubscribe?u=1&k=checkin&t=x" });
    expect(c.html).toContain("Stop these emails");
    expect(c.html).toContain("&#38;k=checkin");
    const issue = { week: "2027-W02", title: "Parcel texts <again>", items: [{ headline: "Fake parcel texts", whatToDo: "Don't press the link.", source: "https://www.ncsc.gov.uk/x" }] };
    const r = radarEmail({ origin: "https://keepwise.uk", unsubscribe: "https://keepwise.uk/u", issue });
    expect(r.html).toContain("Parcel texts &#60;again&#62;");
    expect(r.text).toContain("What to do: Don't press the link.");
  });
});

describe("purchase confirmation and contracts made before 2027", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("carries the start-now request, the last day to cancel, how to cancel and the model form, all in the email", async () => {
    stubCompany();
    vi.stubEnv("NEXT_PUBLIC_LEGAL_NAME", "Fictional & Co Ltd");
    const { purchaseConfirmation } = await import("../../lib/notices/templates");
    const r = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2026-12-11T15:30:00Z"), deliveredAt: new Date("2026-12-11T15:30:00Z"),
      pence: 9900, renewsAt: new Date("2027-12-11T15:30:00Z"), renewalPence: 9900,
      startRequest: { wording: START_NOW_WORDING_VERSION, at: new Date("2026-12-11T15:28:00Z") } });
    expect(r.subject).toBe("Your KeepWise membership: confirmation and your 14 days to cancel");
    const seller = companyDisclosure.replace("Fixture Seller Ltd", "Fictional & Co Ltd");
    expect(r.text.split("\n--\n")[1]).toContain(seller);
    expect(r.html.split("<hr")[1]).toContain(seller.replace("&", "&#38;"));
    expect(r.text).toContain("Model cancellation form. To Fictional & Co Ltd, 1 Example Street, Test Town, support@fixture.example");
    expect(r.text).toContain("You paid £99 (about £8.25 a month) on 11 December 2026 for your first year");
    expect(r.text).toContain(`At checkout on 11 December 2026 you asked us to start straight away, by ticking: "${START_NOW_LABEL}"`);
    expect(r.text).toContain("This email confirms that request and acknowledgement.");
    expect(r.text).toContain("Our own promise still applies: you can still cancel within 14 days");
    // 25 Dec is Christmas and 28 Dec the Boxing Day holiday, so the period runs to the next working day.
    expect(r.text).toContain("until the end of 29 December 2026 (UK time)");
    expect(r.text).toContain("we refund the whole £99");
    expect(r.text).toContain("renews automatically on 11 December 2027 at £99");
    expect(r.text).toContain("Refund this payment");
    expect(r.text).toContain("I hereby give notice that I cancel my contract for the supply of the following service: KeepWise membership. Ordered on: 11 December 2026.");
    expect(r.text).toContain("by post to");
    expect(r.text).toContain("You paid £99 (about £8.25 a month)");
    expect(r.text).toContain("at £99 (about £8.25 a month)");
    expect(r.text).toContain("stay in your browser on the device you used, not on our servers");
    expect(r.text).toContain("If you clear your browser's data they are gone");
    expect(r.text).toContain("not monitoring software, not emergency help");
    expect(r.text).toMatch(/Complaints: if something is wrong, email .+ and tell us what happened/);
    expect(r.text).toContain(`What you have bought: ${MEMBERSHIP_INCLUDES}`);
    // The reminder window as approved: "between 7 and 3 days" once CLM-400-215 and 216 are, "in the 7 days" until then.
    expect(r.text).toContain(REMINDER_WORDS.every(trust.claimSignedOff)
      ? "between 30 and 8 days before each renewal, and again between 7 and 3 days before it"
      : "between 30 and 8 days before each renewal, and again in the 7 days before it");
    expect(r.text).not.toContain(REMINDER_WORDS.every(trust.claimSignedOff) ? "again in the 7 days before it" : "again between 7 and 3 days");
    expect(r.text).not.toContain("reached you after the day you paid");
    expect(r.text).not.toContain("the law also gives you a right to cancel each yearly renewal without giving a reason");
    expect(r.html).not.toMatch(/<img|utm_/);
  });
  it("quotes the wording the buyer ticked, never a later one, and claims no request that isn't on file", () => {
    const base = { origin: "https://keepwise.uk", plan: "family-year" as const, paidAt: new Date("2027-03-01T10:00:00Z"), deliveredAt: new Date("2027-03-01T10:00:00Z"), pence: 9900,
      renewsAt: new Date("2028-03-01T10:00:00Z"), renewalPence: 9900 };
    for (const [version, label] of Object.entries(START_NOW_VERSIONS)) expect(START_NOW_WORDINGS[version]).toBe(label);
    expect(START_NOW_WORDINGS["2027-01-01.1"]).toBe("Please start my membership straight away. I understand it opens as soon as I pay, inside my 14 days to cancel. I keep my legal right to cancel within those 14 days, and KeepWise’s own promise means I get the whole payment back if I do.");
    expect(START_NOW_WORDINGS[START_NOW_JANUARY.version]).toBe(START_NOW_JANUARY.label);
    // January's wording keeps the legal right, so the email confirms the request only.
    // A December acknowledgement can never be confirmed for a January contract.
    const crossed = purchaseConfirmation({ ...base, startRequest: { wording: START_NOW_DECEMBER.version, at: new Date("2026-12-31T23:00:00Z") } });
    expect(crossed.text).not.toContain("acknowledgement");
    const jan = purchaseConfirmation({ ...base, startRequest: { wording: START_NOW_JANUARY.version, at: base.paidAt } });
    expect(jan.text).toContain("This email confirms that request.");
    expect(jan.text).not.toContain("Our own promise still applies");
    const old = purchaseConfirmation({ ...base, startRequest: { wording: "2020-01-01", at: base.paidAt } });
    expect(old.text).not.toContain(START_NOW_LABEL);
    expect(old.text).toContain("you asked us to start your membership straight away, inside your 14 days to cancel");
    const first = purchaseConfirmation({ ...base, startRequest: { wording: "2026-12-11", at: base.paidAt } });
    expect(first.text).toContain(`"${START_NOW_WORDINGS["2026-12-11"]}" This email confirms that request.`);
    expect(first.text).not.toContain("acknowledgement");
    const none = purchaseConfirmation({ ...base, startRequest: null });
    expect(none.text).not.toMatch(/you asked us to start/);
  });
  it("the product description is terms s2, word for word", () => {
    const terms = readFileSync("app/terms/page.tsx", "utf8").replace(/&apos;/g, "'");
    const s2 = terms.match(/<h2>2\. What you are buying\.<\/h2>\s*<p>([^<]+)<\/p>/)?.[1];
    expect(s2).toBe(MEMBERSHIP_INCLUDES);
  });
  it("a refunded buyer still gets an accurate record; monthly plans promise only what the monthly reminders do", () => {
    const refunded = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2027-03-01T10:00:00Z"), deliveredAt: new Date("2027-03-01T10:00:00Z"),
      pence: 9900, renewsAt: new Date("2028-03-01T10:00:00Z"), renewalPence: 9900, startRequest: null, refunded: true });
    // A refund ends the membership at once (Team 2 cancels the subscription and refunds any renewal taken meanwhile).
    expect(refunded.text).toContain("We have since refunded this payment in full. Your membership has ended and will not renew.");
    expect(refunded.text).not.toMatch(/stays open|still set to renew/);
    expect(refunded.text).toContain("The contract as it stood when you paid");
    expect(refunded.text).toContain("it was to renew automatically on 1 March 2028");
    // The price-change term, as in the ordinary confirmation.
    expect(refunded.text).toContain("If we changed the renewal price, we were to tell you before the next renewal, in time to cancel.");
    expect(refunded.text).toContain("Model cancellation form");
    expect(refunded.text).not.toMatch(/renews automatically on|Cancel any time/);
    // The record keeps the same contract information as the ordinary confirmation (Sch 2 (v)-(w)), and the
    // January statutory renewal right.
    const january = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2027-01-05T10:00:00Z"),
      deliveredAt: new Date("2027-01-05T10:00:00Z"), pence: 9900, renewsAt: new Date("2028-01-05T10:00:00Z"), renewalPence: 9900,
      startRequest: null, refunded: true });
    for (const r of [refunded, january]) {
      expect(r.text).toContain("Where your answers are kept");
      expect(r.text).toContain("You need an up-to-date web browser");
      expect(r.text).toContain("What KeepWise is not");
    }
    expect(january.text).toContain("the law also gives you a right to cancel each yearly renewal without giving a reason");
    expect(refunded.text).toContain("the law also gives you a right to cancel each yearly renewal without giving a reason");
    const monthly = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-month", paidAt: new Date("2027-03-01T10:00:00Z"), deliveredAt: new Date("2027-03-01T10:00:00Z"),
      pence: 1100, renewsAt: new Date("2027-04-01T10:00:00Z"), renewalPence: 1100, startRequest: null });
    expect(monthly.text).toContain("If a month is shorter, we use its last day");
    expect(monthly.text).toContain("UK clocks change");
    if (REMINDER_WORDS.every(trust.claimSignedOff)) {
      expect(monthly.text).toContain("We email you a reminder before the last renewal in each six months of your membership, which is usually every sixth one. It arrives between 7 and 3 days before that renewal");
      expect(monthly.text).not.toContain("at least once every six months");
    } else expect(monthly.text).toContain("in the 7 days before a renewal, at least once every six months");
    expect(monthly.text).not.toMatch(/30 days|about £|12 months/);
  });
  it("a confirmation that reaches the buyer late gives the later last day the account allows (cancelEnds)", () => {
    const r = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2026-12-11T15:30:00Z"),
      deliveredAt: new Date("2026-12-20T10:00:00Z"), pence: 9900, renewsAt: new Date("2027-12-11T15:30:00Z"), renewalPence: 9900, startRequest: null });
    // 14 days from 20 Dec is Sunday 3 Jan 2027, then the next working day (4 Jan is a Scottish bank holiday,
    // which PR 78 counts once it lands; the email follows cancelEnds either way).
    expect(r.text).toMatch(/until the end of [45] January 2027 \(UK time\)/);
    expect(r.text).toContain("Under our promise, your 14 days to cancel run from 20 December 2026");
  });
  const upgrade = {
    plan: "plus-year", amount_pence: 11000, paid_at: "2027-01-05T10:00:00Z", renews_at: "2028-01-05T10:00:00Z",
    contract_made: "2026-12-30T10:00:00Z", dispatched_at: null, cancel_info_at: null, info_duty_met: null,
    start_wording: "2027-01-01.1", start_requested_at: "2027-01-05T09:59:59Z", refunded: false,
    upgrade_family_end: "2027-12-30T10:00:00Z",
  };
  it("keeps a December contract in its cohort but counts the Plus refund window from the January payment", () => {
    const paid = new Date(upgrade.paid_at);
    const account = paymentRefund({ invoice: "in_plus", paymentId: "pi_plus", amountPence: upgrade.amount_pence,
      plan: "plus-year", paidAt: upgrade.paid_at, renewedAt: upgrade.paid_at, periodEnd: upgrade.renews_at,
      contractMade: upgrade.contract_made, renewal: true, refunded: false,
      dispatchedAt: upgrade.paid_at, cancelInfoAt: upgrade.paid_at }, paid);
    expect(account.statutory).toBeNull();
    expect(account.until?.toISOString()).toBe("2027-01-20T00:00:00.000Z");
    const email = confirmationFor("https://keepwise.uk", upgrade, paid);
    for (const body of [email.text, email.html]) {
      expect(body).toContain("until the end of 19 January 2027");
      expect(body).toContain("no later than 5 January 2028");
      // An upgrade is a change to the membership they already had, so it starts no new legal period.
      expect(body).toContain("it does not start a new legal cancellation period. Any legal right you still have to cancel that membership stays the same.");
      expect(body).not.toMatch(/initial legal|law also gives|null \(UK time\)/i);
    }
    const january = confirmationFor("https://keepwise.uk", { ...upgrade, contract_made: "2027-01-01T10:00:00Z" }, paid);
    expect(january.text).not.toContain("initial legal");
    expect(january.text).toContain("law also gives you a right");
  });
  it("explains both possible outcomes before a Plus refund, only for upgrades", () => {
    const paid = new Date(upgrade.paid_at);
    const email = confirmationFor("https://keepwise.uk", upgrade, paid);
    for (const body of [email.text, email.html]) {
      expect(body).toContain("A full refund ends Family Plus straight away.");
      expect(body).toContain("If your Family payment is still eligible for a refund when we refund Plus");
      expect(body).toContain("your Family access continues until 30 December 2027 and will not renew.");
      expect(body).toContain("Otherwise your membership ends straight away.");
      expect(body).not.toContain("and your membership ends straight away");
    }
    const direct = confirmationFor("https://keepwise.uk", { ...upgrade, upgrade_family_end: null, contract_made: upgrade.paid_at }, paid);
    expect(direct.text).toContain("and your membership ends straight away");
    expect(direct.text).not.toContain("your Family payment");
  });
  it("the refunded Plus confirmation gives the restored Family end date only when Family was restored", () => {
    const paid = "2027-03-02T10:00:00Z";
    const row = {
      plan: "plus-year", amount_pence: 11000, paid_at: paid, renews_at: "2028-03-02T10:00:00Z",
      contract_made: paid, dispatched_at: null, cancel_info_at: null, info_duty_met: null,
      start_wording: null, start_requested_at: null, refunded: true,
      membership_until: "2027-04-04T23:30:00Z",
    };
    const copy = (membership: string) => confirmationFor("https://keepwise.uk", { ...row, membership }, new Date("2027-03-04T10:00:00Z"));
    const restored = copy("family_restored");
    for (const content of [restored.text, restored.html]) {
      expect(content).toContain("We have refunded your Family Plus upgrade in full.");
      expect(content).toContain("Your KeepWise Family access continues until 5 April 2027 and will not renew.");
      expect(content).toContain("The contract as it stood when you paid");
      expect(content).not.toMatch(/membership ended|no longer opens the library|continues until 2 March 2028/);
    }
    for (const state of ["ended", "ending"]) {
      expect(copy(state).text).toMatch(/Your membership (has ended|ended on 5 April 2027) and will not renew/);
      expect(copy(state).text).not.toContain("Family access continues");
    }
  });
  it("the original Family confirmation shows restored access after a Plus refund, through the actual end date", () => {
    const paid = "2027-01-05T10:00:00Z";
    const copy = confirmationFor("https://keepwise.uk", {
      plan: "family-month", amount_pence: 1100, paid_at: paid, renews_at: "2027-02-05T10:00:00Z",
      contract_made: paid, dispatched_at: paid, cancel_info_at: paid, info_duty_met: true,
      start_wording: null, start_requested_at: null, refunded: false,
      membership: "ending", membership_until: "2027-03-05T10:00:00Z",
    }, new Date("2027-02-10T10:00:00Z"));
    for (const content of [copy.text, copy.html]) {
      expect(content).toContain("your membership stays open until 5 March 2027 and will not renew");
      expect(content).not.toContain("no longer opens the library");
    }
  });
  it("a confirmation sent or downloaded later states where the membership stands now", () => {
    const base = { origin: "https://keepwise.uk", plan: "family-year" as const, paidAt: new Date("2027-01-05T10:00:00Z"),
      deliveredAt: new Date("2027-01-05T10:00:00Z"), pence: 9900, renewsAt: new Date("2028-01-05T10:00:00Z"), renewalPence: 9900, startRequest: null };
    const ending = purchaseConfirmation({ ...base, membership: { state: "ending", until: new Date("2028-01-05T10:00:00Z") } });
    expect(ending.text).toContain("Since then you have cancelled automatic renewal: your membership stays open until 5 January 2028 and will not renew.");
    const ended = purchaseConfirmation({ ...base, membership: { state: "ended", until: null } });
    expect(ended.text).toContain("Since then your membership has ended. It no longer opens the library and it will not renew.");
    expect(purchaseConfirmation(base).text).not.toContain("Since then");
  });
  it("a January 2027 buyer's confirmation also states the statutory right after each yearly renewal", () => {
    const r = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2027-01-05T10:00:00Z"),
      deliveredAt: new Date("2027-01-05T10:00:00Z"), pence: 9900, renewsAt: new Date("2028-01-05T10:00:00Z"), renewalPence: 9900, startRequest: null });
    expect(r.text).toContain("Because you bought on or after 1 January 2027, the law also gives you a right to cancel each yearly renewal without giving a reason. Your cancellation period starts on each renewal date and ends at the end of the 14th day afterwards.");
    expect(r.text).toContain("our promise gives you the whole renewal payment back");
  });
  it("the last day follows the UK calendar: a payment late on a UK evening in summer counts from that UK day", () => {
    const r = purchaseConfirmation({ origin: "https://keepwise.uk", plan: "family-year", paidAt: new Date("2027-06-30T23:30:00Z"), deliveredAt: new Date("2027-06-30T23:30:00Z"),
      pence: 9900, renewsAt: new Date("2028-06-30T23:30:00Z"), renewalPence: 9900, startRequest: null });
    expect(r.text).toContain("You paid £99 (about £8.25 a month) on 1 July 2027");
    expect(r.text).toContain("until the end of 15 July 2027 (UK time)");
  });
  it("renewal emails for a December 2026 Family member say they are our promise, not a legal duty", () => {
    const before = new Date("2026-12-11T15:30:00Z"); const after = new Date("2027-01-01T00:00:00Z");
    const cool = (contractMade: Date) => coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-year",
      renewedAt: new Date("2027-12-11T15:30:00Z"), paidAt: new Date("2027-12-11T15:30:00Z"), deliveredAt: new Date("2027-12-11T15:30:00Z"), pence: 9900, periodEnd: new Date("2028-12-10T15:30:00Z"), contractMade });
    expect(cool(before).text).not.toMatch(/law requires|cooling-off period/);
    expect(cool(before).text).toContain("We promise you 14 days to change your mind");
    expect(cool(before).text).toContain("This 14-day promise is ours");
    expect(cool(after).text).toContain("The law requires it.");
    // Ordinary monthly renewals carry no statutory notice, whenever the contract was made.
    const monthly = coolingOffNotice({ origin: "https://keepwise.uk", plan: "family-month", renewedAt: new Date("2027-05-01T10:00:00Z"), paidAt: new Date("2027-05-01T10:00:00Z"), deliveredAt: new Date("2027-05-01T10:00:00Z"),
      pence: 1100, periodEnd: new Date("2027-06-01T10:00:00Z"), contractMade: after });
    expect(monthly.text).not.toMatch(/law requires|cooling-off period/);
    const remind = (contractMade: Date) => renewalReminder({ origin: "https://keepwise.uk", plan: "family-year",
      renewsAt: new Date("2027-12-11T15:30:00Z"), pence: 9900, stage: "early", contractMade });
    expect(remind(before).text).not.toContain("law requires");
    expect(remind(before).text).toContain("We always send it before a renewal");
    expect(remind(after).text).toContain("The law requires it");
  });
});

describe("radar issues", () => {
  it("only emails a complete issue with official https sources", () => {
    const good = { week: "2027-W02", title: "This week", items: [{ headline: "h", whatToDo: "w", source: "https://www.actionfraud.police.uk/a" }] };
    expect(validIssue(good)).toBe(true);
    expect(validIssue({ ...good, items: [] })).toBe(false);
    expect(validIssue({ ...good, items: [{ ...good.items[0], source: "http://example.com" }] })).toBe(false);
    expect(radarIssueFor("2027-W02", [good])).toBe(good);
    expect(radarIssueFor("2027-W03", [good])).toBeNull();
  });
});

/** A fake database answering the job's RPCs from lists. */
function fakeDb(due: { failed?: unknown[]; missed?: unknown[]; support?: unknown[]; acks?: unknown[]; renewals?: unknown[]; cooling?: unknown[]; checkin?: unknown[]; radar?: unknown[]; bought?: unknown[]; gifts?: unknown[] },
  onClaim?: () => void) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  let ids = 0;
  const db = { from: () => ({ select: () => ({ eq: () => ({ not: () => ({ count: 0, error: null }) }) }) }),
    rpc: async (name: string, args: Record<string, unknown>) => {
    calls.push({ name, args });
    if (name === "kwn_due_confirmations") return { data: due.bought ?? [], error: null };
    if (name === "kwn_due_gift_confirmations") return { data: due.gifts ?? [], error: null };
    if (name === "kwn_renewal_support") return { data: due.support ?? [], error: null };
    if (name === "kwn_due_acks") return { data: due.acks ?? [], error: null };
    if (name === "kwn_due_renewals") return { data: due.renewals ?? [], error: null };
    if (name === "kwn_due_cooling_off") return { data: due.cooling ?? [], error: null };
    if (name === "kwn_due_optin") return { data: (args.what === "checkin" ? due.checkin : due.radar) ?? [], error: null };
    // Declined-payment emails are read only once their wording is approved: a clear "none due" unless a test gives some.
    if (name === "kwn_due_payment_failed") return { data: due.failed ?? [], error: null };
    if (name === "kwn_claim") {
      onClaim?.();
      return { data: [{ id: `claim-${++ids}`, claim: "try-1", basis_at: "2027-12-20T07:00:00Z", words: args.new_words }], error: null };
    }
    if (name === "kwn_not_ready") return { data: [], error: null };
    if (name === "kwn_reword") return { data: "moved", error: null };
    if (name === "kwn_note_missed") return { data: due.missed ?? [], error: null };
    if (name === "kwn_missed_alerted") return { data: 1, error: null };
    if (name === "kwn_late_receipts") return { data: [], error: null };
    if (name === "kwn_finish") return { data: true, error: null };
    return { data: null, error: { message: "unknown" } };
  } };
  return { db: db as never, calls };
}
const renewalRow = (i: number) => ({ user_id: USER, email: `p${i}@example.test`, plan: "family-year", renews_at: "2028-01-18T00:00:00Z", kind: "renewal_late", key: `sub${i}:20280118T000000`, contract_made: "2027-01-18T10:00:00Z" });
const NOW = new Date("2027-12-20T08:00:00Z");

describe("the gift buyer's confirmation email", () => {
  const reference = "12345678-1234-4234-8234-123456789abc";
  const facts = { origin: "https://keepwise.test", reference, pence: 9900, paidAt: new Date("2027-01-12T23:30:00Z"),
    refundUntil: new Date("2027-01-27T00:00:00Z"), asOf: new Date("2027-01-12T23:31:00Z") };

  it("goes with the quick run after a payment, once per gift, and names the purchase", async () => {
    const { db, calls } = fakeDb({ gifts: [{ user_id: USER, email: "buyer@example.test", key: reference, amount_pence: 9900,
      paid_at: "2027-12-20T07:59:00Z", payment_until: "2028-01-05T00:00:00Z" }] });
    const sent: { to: string; subject: string; text: string; headers?: unknown }[] = [];
    const report = await runNotices(db, { name: "outbox", send: async (m) => { sent.push(m); return { id: "em_1" }; } } as EmailSender,
      { origin: "https://keepwise.test", now: NOW, dryRun: false, only: "confirmations" });
    expect(report.sent.gift_confirmation).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "buyer@example.test", headers: undefined });
    expect(sent[0].text).toContain(reference);
    expect(calls.find((c) => c.name === "kwn_claim")!.args).toMatchObject({ adult: USER, what: "gift_confirmation", send_key: reference });
    expect(calls.find((c) => c.name === "kwn_due_gift_confirmations")!.args).toMatchObject({ mode: "live" });
  });

  it("still sends membership confirmations, and tells support, when the gifts can't be read", async () => {
    // Dated notices wait near UK midnight, so the clock is fixed.
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); onTestFinished(() => { vi.useRealTimers(); });
    const { db } = fakeDb({ bought: [{ user_id: USER, email: "buyer@example.test", plan: "family-year", amount_pence: 9900, paid_at: "2027-12-20T07:00:00Z",
      renews_at: "2028-12-19T07:00:00Z", contract_made: "2027-12-20T07:00:00Z", key: "in_1", start_wording: null, start_requested_at: null }] });
    const rpc = (db as { rpc: (name: string, args: object) => unknown }).rpc;
    Object.assign(db, { rpc: async (name: string, args: object) => name === "kwn_due_gift_confirmations"
      ? { data: null, error: { message: "no such function" } } : rpc(name, args) });
    const report = await runNotices(db, { name: "outbox", send: async () => ({ id: "em_1" }) } as EmailSender,
      { origin: "https://keepwise.test", now: NOW, dryRun: false, only: "confirmations" });
    expect(report.sent.purchase_confirmation).toBe(1);
    expect(report.exceptions).toEqual([{ kind: "gift_confirmation", key: "list-unreadable", lastSafeDay: "2027-12-20", reason: "failed" }]);
  });

  it.each(["kwn_due_confirmations", "kwn_due_gift_confirmations", "kwn_due_acks", "kwn_due_cooling_off", "kwn_due_optin"])(
    "still sends a renewal reminder, and says so, when %s can't be read", async (broken) => {
      const { db } = fakeDb({ renewals: [renewalRow(1)] });
      const rpc = (db as { rpc: (name: string, args: object) => unknown }).rpc;
      Object.assign(db, { rpc: async (name: string, args: object) => name === broken ? { data: null, error: { message: "timeout" } } : rpc(name, args) });
      const report = await runNotices(db, { name: "outbox", send: async () => ({ id: "em_1" }) } as EmailSender,
        { origin: "https://keepwise.test", now: new Date("2028-01-13T08:00:00Z"), dryRun: false });
      expect(report.sent.renewal_late).toBe(1);
      expect(report.exceptions.some((e) => e.key === UNREADABLE)).toBe(true);
    });

  it("records a cancelled gift without describing a membership", async () => {
    const { db } = fakeDb({ acks: [{ user_id: USER, email: "buyer@example.test", key: `gift:${reference}`, action: "refund",
      ends_at: "2027-01-13T09:00:00Z", past_due: false, amount_pence: 9900 }] });
    const sent: EmailMessage[] = [];
    await runNotices(db, { name: "outbox", send: async (m: EmailMessage) => { sent.push(m); return { id: "em_1" }; } } as EmailSender,
      { origin: "https://keepwise.test", now: NOW, dryRun: false, only: { acknowledgement: `gift:${reference}` } });
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toContain(`On 13 January 2027 you asked us to cancel your KeepWise gift. Reference: ${reference}.`);
    // The approved gift wording (lib/notices/wording.ts GIFT) confirms the request; until then, the older refund line.
    expect(sent[0].text).toContain(giftWordingReady()
      ? "We have accepted your request for a full refund of £99 to your original card. This email confirms your request."
      : "We are refunding the full £99 to the card you paid with.");
    // Nothing about a membership of the buyer's own. The gift contract comes after, because no purchase email was sent.
    const [outcome, contract] = sent[0].text.split("The contract as it stood when you paid, for your records:");
    expect(outcome).not.toMatch(/membership/i);
    expect(contract).toContain("I hereby give notice");
  });

  it("carries the whole contract, the least refund time and the next step, and never a code or a release date", () => {
    const { text, html } = giftPurchaseConfirmation(facts);
    // The refund terms name the downloaded file once the gift wording is approved (giftRefunds), the plain terms before.
    expect(text).toContain(giftWordingReady() ? giftRefunds() : GIFT_REFUNDS);
    if (giftWordingReady()) expect(giftRefunds()).toContain("The confirmation file shows our full refund deadline");
    // What the recipient gets: told to the giver once the gift wording is approved, the member's own description before.
    expect(text).toContain(giftContract().service.split("\n\n")[0]);
    if (giftWordingReady()) expect(text).toContain("The recipient gets one membership for their household.");
    else expect(text).toContain(`What the recipient gets: ${MEMBERSHIP_INCLUDES}`);
    for (const part of [GIFT_TERMS, "You paid £99 on 12 January 2027", "at least until the end of 26 January 2027 (UK time)",
      "Save gift confirmation", "Refund this unused gift", "Model cancellation form", "https://keepwise.test/gift"]) expect(text).toContain(part);
    expect(text).toContain("does not contain the gift code");
    expect(html).not.toMatch(/<img|<script/);
  });

  it("drops the date once it has passed, because an unsaved gift can still be refunded", () => {
    const { text } = giftPurchaseConfirmation({ ...facts, asOf: new Date("2027-01-27T00:00:00Z") });
    expect(text).toContain("while the gift is locked.");
    expect(text).not.toContain("at least until the end of 26 January");
  });
});

describe("notices job", () => {
  // Sends look at the real clock (never inside the last 10 minutes of a UK day): pin it to midday.
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2027-12-20T12:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });
  it.each([
    ["family-year", "KeepWise Family", "year", "£99"],
    ["family-month", "KeepWise Family", "month", "£11"],
    ["plus-year", "KeepWise Family Plus", "year", "£199"],
  ])("prices the %s renewal reminder from the stored plan", async (plan, name, interval, amount) => {
    const { db } = fakeDb({ renewals: [{ ...renewalRow(1), plan, kind: interval === "month" ? "renewal_monthly" : "renewal_late" }] });
    const sent: EmailMessage[] = [];
    await runNotices(db, { name: "outbox", async send(message) { sent.push(message); return { id: "test" }; } },
      { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: {} });
    expect(sent).toHaveLength(1);
    for (const body of [sent[0].html, sent[0].text]) {
      expect(body).toContain(`Your ${name} membership renews`);
      expect(body).toContain(`every ${interval} at ${amount} until you cancel`);
    }
  });

  it("keeps a January order's original day after late capture, leap February and the UK clock change", async () => {
    const { db } = fakeDb({ renewals: [{ ...renewalRow(1), plan: "family-month", kind: "renewal_monthly",
      contract_made: "2028-01-31T23:59:00Z", anchor_at: "2028-02-01T00:01:00Z", renews_at: "2028-02-29T23:59:00Z" }] });
    const sent: EmailMessage[] = [];
    await runNotices(db, { name: "outbox", async send(message) { sent.push(message); return { id: "test" }; } },
      { origin: "https://keepwise.uk", now: new Date("2028-02-25T12:00:00Z"), dryRun: false, env: {} });
    expect(sent[0].text).toContain("renews on 29 February 2028");
    expect(sent[0].text).toContain("Your following renewal is on 1 April 2028.");
  });

  it("skips a renewal notice once every deadline has passed, and holds deadline notices near UK midnight", async () => {
    const cooling = { user_id: USER, email: "c@example.test", plan: "family-year", renewed_at: "2026-12-01T10:00:00Z",
      period_end: "2027-12-01T10:00:00Z", amount_pence: 9900, paid_at: "2026-12-01T10:00:00Z", key: "sub1:20261201T100000",
      contract_made: "2025-12-01T10:00:00Z", cancel_info_at: null };
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m: EmailMessage) { sent.push(m); return { id: "m1" }; } };
    // Renewed 1 Dec 2026, never told: 12 months after the ordinary end (15 Dec 2027) has passed by 20 Dec 2027.
    const late = await runNotices(fakeDb({ cooling: [cooling] }).db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: {} });
    expect(late.skipped.expired).toBe(1);
    expect(sent).toHaveLength(0);
    // Inside the window it goes, but not in the last 10 minutes of a UK day.
    const inWindow = { ...cooling, renewed_at: "2027-12-01T10:00:00Z", key: "sub1:20271201T100000", period_end: "2028-12-01T10:00:00Z" };
    vi.setSystemTime(new Date("2027-12-20T23:55:00Z"));
    const night = await runNotices(fakeDb({ cooling: [inWindow] }).db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: {} });
    expect(night.skipped.nearMidnight).toBe(1);
    vi.setSystemTime(new Date("2027-12-21T00:05:00Z"));
    const after = await runNotices(fakeDb({ cooling: [inWindow] }).db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: {} });
    expect(after.sent.cooling_off).toBe(1);
    // No later run finds one that went late, so its own run says so to the timer (roll-113 H08 J01-4).
    vi.spyOn(database, "getDb").mockReturnValue(fakeDb({ cooling: [{ ...inWindow, renewed_at: "2027-12-20T23:51:00Z", paid_at: "2027-12-20T23:51:00Z", key: "sub1:20271220T235100" }] }).db);
    vi.spyOn(provider, "senderFromEnv").mockReturnValue(sender); vi.stubEnv("NOTICES_JOB_SECRET", SECRET); vi.stubEnv("APP_URL", "https://keepwise.uk");
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const job = async (mode: string) => { const response = await runScheduledNotices(new Request("https://keepwise.uk/api/ops/notices", { method: "POST", headers: { Authorization: `Bearer ${SECRET}` }, body: JSON.stringify({ mode, only: "renewals" }) }));
        return [response.status, response.headers.get("x-sent-late")]; };
      expect(await job("dry-run")).toEqual([200, null]); expect(await job("send")).toEqual([200, "1"]);
    } finally { vi.restoreAllMocks(); vi.unstubAllEnvs(); }
  });
  it("doesn't start a deadline notice in the last 10 minutes of a UK day, to keep dispatch on the date quoted", () => {
    expect(nearUkMidnight(new Date("2027-01-05T23:51:00Z"))).toBe(true); // winter: UK = UTC
    expect(nearUkMidnight(new Date("2027-01-05T23:49:00Z"))).toBe(false);
    expect(nearUkMidnight(new Date("2027-06-30T22:55:00Z"))).toBe(true); // summer: 23:55 BST
    expect(nearUkMidnight(new Date("2027-06-30T23:55:00Z"))).toBe(false); // 00:55 BST
  });
  it("a confirmations-only run sends purchase confirmations and asks for nothing else", async () => {
    const { db, calls } = fakeDb({ bought: [{ user_id: USER, email: "b@example.test", plan: "family-year", amount_pence: 9900,
      contract_made: "2026-12-11T15:30:00Z", paid_at: "2026-12-11T15:30:00Z", renews_at: "2027-12-11T15:30:00Z", key: "in_madeup1", refunded: false,
      start_wording: START_NOW_WORDING_VERSION, start_requested_at: "2026-12-11T15:28:00Z" }], renewals: [renewalRow(1)] });
    const sent: EmailMessage[] = [];
    const report = await runNotices(db, { name: "outbox", async send(m) { sent.push(m); return { id: "m1" }; } },
      { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: {}, only: "confirmations" });
    expect(sent.map((m) => m.subject)).toEqual(["Your KeepWise membership: confirmation and your 14 days to cancel"]);
    expect(sent[0].headers).toBeUndefined();
    expect(report.sent.purchase_confirmation).toBe(1);
    expect(calls.some((c) => c.name === "kwn_due_renewals")).toBe(false);
    expect(calls.some((c) => c.name === "kwn_renewal_support")).toBe(false);
    expect(sent[0].text).toContain(START_NOW_LABEL);
    // The ledger's basis sets the words and the key, so a retry in the provider's window repeats both exactly.
    expect(sent[0].idempotencyKey).toBe(`claim-1:${Date.parse("2027-12-20T07:00:00Z")}`);
  });
  const options = { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: { NOTICES_TOKEN_SECRET: SECRET } };
  it.each([
    ["renewal_early", "family-year", "2028-07-08T16:00:00Z", "2028-06-30"],
    ["renewal_late", "plus-year", "2028-07-01T16:00:00Z", "2028-06-28"],
    ["renewal_monthly", "family-month", "2028-07-01T16:00:00Z", "2028-06-28"],
  ])("reports an expired %s retry without claiming it or using the last slot", async (kind, plan, renews_at, safe) => {
    // Just after UK midnight. The early window has closed or today is the charge day.
    const now = new Date("2028-06-30T23:01:00Z");
    vi.setSystemTime(now);
    const stale = { ...renewalRow(1), kind, plan, renews_at };
    const valid = { ...renewalRow(2), renews_at: "2028-07-05T16:00:00Z" };
    const support = [{ kind, unresolved: 1 }];
    const { db, calls } = fakeDb({ renewals: [stale, valid], support });
    const send = vi.fn(async (_message: EmailMessage) => ({ id: "accepted" }));
    for (const dryRun of [true, false]) {
      const report = await runNotices(db, { name: "outbox", send }, { ...options, now, dryRun, cap: 1 });
      expect(report.exceptions).toEqual([{ kind, key: stale.key, lastSafeDay: safe, reason: "expired" }]);
      expect(report.skipped.expired).toBe(1);
      expect(report.skipped.capped).toBe(0);
      expect(report.renewalSupport).toEqual(support);
    }
    expect(calls.filter(c => c.name === "kwn_claim").map(c => c.args.send_key)).toEqual([valid.key]);
    expect(send).toHaveBeenCalledTimes(1);
    for (const body of [send.mock.calls[0][0].text, send.mock.calls[0][0].html]) {
      expect(body).toContain("on your account page by the end of 4 July 2028 (UK time)");
    }
  });
  it("closes a claim without sending when the UK renewal day starts during the claim", async () => {
    const now = new Date("2028-06-30T22:59:59Z");
    vi.setSystemTime(now);
    const row = { ...renewalRow(1), renews_at: "2028-07-01T16:00:00Z" };
    const { db, calls } = fakeDb({ renewals: [row] }, () => vi.setSystemTime(new Date("2028-06-30T23:00:00Z")));
    const send = vi.fn();
    const report = await runNotices(db, { name: "outbox", send }, { ...options, now });
    expect(send).not.toHaveBeenCalled();
    expect(calls.find(c => c.name === "kwn_finish")?.args).toMatchObject({ send: "claim-1", outcome: "failed", provider: null });
    expect(report.exceptions).toEqual([{ kind: row.kind, key: row.key, lastSafeDay: "2028-06-28", reason: "expired" }]);
  });
  it("keeps purchases first under the cap, and a quick acknowledgement asks only for its own action", async () => {
    const ack = { user_id: USER, email: "parent@example.test", key: "end-now:sub", action: "end-now",
      ends_at: NOW.toISOString(), past_due: false, amount_pence: null };
    const due = { acks: [ack], bought: [{ ...renewalRow(1), key: "in_first", amount_pence: offer.systemPence,
      paid_at: NOW.toISOString(), start_wording: null, start_requested_at: null }] };
    const sender: EmailSender = { name: "outbox", async send() { return { id: "m1" }; } };
    const daily = await runNotices(fakeDb(due).db, sender, { ...options, cap: 1 });
    expect(daily.sent.purchase_confirmation).toBe(1);
    expect(daily.skipped.capped).toBe(1);
    const { db, calls } = fakeDb(due);
    const quick = await runNotices(db, sender, { ...options, only: { acknowledgement: ack.key } });
    expect(quick.sent.acknowledgement).toBe(1);
    expect(calls.map(c => c.name)).toEqual(["kwn_due_acks", "kwn_not_ready", "kwn_claim", "kwn_finish"]);
    expect(calls[0].args.only_key).toBe(ack.key);
  });
  it.each([
    ["cancel", false, "will not renew", "does not refund the period you have paid for"],
    ["cancel", true, "will not renew", "may still take the payment already due"],
    // CLM-400-123 approved: "If a renewal payment was unpaid, it has been cancelled." Before: "Your unpaid renewal has been cancelled."
    ["end-now", false, "ended", trust.claimSignedOff("CLM-400-123") ? "if a renewal payment was unpaid, it has been cancelled" : "unpaid renewal has been cancelled"],
    ["refund", false, "ended", `refund of ${gbpPence(expectedPence("family-month"))}`],
  ] as const)("gives a durable %s record (past due: %s) in both formats, with UK dates", async (action, past_due, status, payment) => {
    const row = { user_id: USER, email: "member@example.test", key: "opaque", action, past_due,
      ends_at: "2027-06-30T23:30:00Z", amount_pence: action === "refund" ? expectedPence("family-month") : null,
      ...(action === "refund" ? { ended_on: "2027-06-30T23:30:00Z" } : {}) };
    const { db, calls } = fakeDb({ acks: [row] });
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m) { sent.push(m); return { id: "ack" }; } };
    const dry = await runNotices(db, sender, { ...options, dryRun: true });
    expect(dry.due.acknowledgement).toBe(1);
    expect(sent).toHaveLength(0);
    await runNotices(db, sender, options);
    expect(sent).toHaveLength(1);
    expect(sent[0].headers).toBeUndefined();
    for (const body of [sent[0].text, sent[0].html]) {
      expect(body).toContain("1 July 2027");
      expect(body.toLowerCase()).toContain(status);
      expect(body.toLowerCase()).toContain(payment);
      if (action === "refund") {
        expect(body).toContain("5 to 10 working days");
        expect(body).not.toContain("Family Plus");
        expect(body).toContain("you asked us to cancel with a full refund");
      }
      if (action === "end-now") {
        expect(body).toContain("you are entitled to a full refund to your original payment method");
        expect(body).toContain("This email does not confirm that a refund has been issued");
      }
      expect(body).not.toMatch(/we have requested/i);
      if (past_due) expect(body).not.toMatch(/no further payment/i);
      expect(body).not.toMatch(/opaque|unsubscribe|<img/i);
    }
    expect(calls).toContainEqual({ name: "kwn_claim", args: expect.objectContaining({
      adult: USER, what: "acknowledgement", send_key: row.key,
    }) });
  });
  it("mentions Family Plus only when the refund is for an upgrade, whatever its price", () => {
    const text = (pence: number, upgrade: boolean) => acknowledgement({ action: "refund", endsAt: new Date("2027-06-30T12:00:00Z"), pastDue: false, amountPence: pence,
      endedOn: new Date("2027-06-30T12:00:00Z"), upgrade: upgrade ? { familyEnd: new Date("2027-12-01T12:00:00Z"), kept: null } : null }).text;
    // A founding or old price is not an upgrade, and an upgrade can cost exactly what a plan does.
    for (const pence of [13607, 4900, expectedPence("family-year")]) {
      expect(text(pence, true)).toContain("Your membership contract, including Family Plus, ended on 30 June 2027 and will not renew.");
      expect(text(pence, false)).toContain("The membership that payment was for ended on 30 June 2027 and will not renew.");
      expect(text(pence, false)).not.toContain("Family Plus");
    }
  });
  it("a refund record without its end date is never sent, because the law asks for that date first", () => {
    expect(() => acknowledgement({ action: "refund", endsAt: NOW, pastDue: false, amountPence: 9900 })).toThrow("notices_refund_end");
  });
  it("a dry run counts and sends nothing", async () => {
    const { db, calls } = fakeDb({ renewals: [renewalRow(1)] });
    const send = vi.fn();
    const report = await runNotices(db, { name: "outbox", send }, { ...options, dryRun: true });
    expect(report.due.renewal_late).toBe(1);
    expect(calls.find(c => c.name === "kwn_due_renewals")?.args).toEqual({ at: NOW.toISOString() });
    expect(send).not.toHaveBeenCalled();
    expect(calls.some((c) => c.name === "kwn_claim")).toBe(false);
  });
  it("alerts support with counts even after a failed reminder leaves the due list", async () => {
    const support = [{ kind: "renewal_early", unresolved: 1 }];
    const { db } = fakeDb({ support });
    const send = vi.fn();
    const alert = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(database, "getDb").mockReturnValue(db);
    vi.spyOn(provider, "senderFromEnv").mockReturnValue({ name: "outbox", send });
    vi.stubEnv("NOTICES_JOB_SECRET", SECRET);
    vi.stubEnv("APP_URL", options.origin);
    const run = (mode: string, secret = SECRET) => runScheduledNotices(new Request(`${options.origin}/api/ops/notices`, {
      method: "POST", headers: { Authorization: `Bearer ${secret}` }, body: JSON.stringify({ mode }),
    }));
    try {
      expect((await run("send", "wrong")).status).toBe(404);
      expect((await (await run("dry-run")).json()).renewalSupport).toEqual(support);
      expect(alert).not.toHaveBeenCalled();
      const report = await (await run("send")).json();
      expect(report.due.renewal_early).toBe(0);
      expect(report.renewalSupport).toEqual(support);
      expect(alert).toHaveBeenCalledWith("renewal_delivery_needs_support", support);
      expect(send).not.toHaveBeenCalled();
    } finally { vi.restoreAllMocks(); vi.unstubAllEnvs(); }
  });
  it("alerts on last-day overflow even without ledger failures, keeping keys in the protected response", async () => {
    const renewals = Array.from({ length: 300 }, (_, i) => ({ ...renewalRow(i), renews_at: "2027-12-23T08:00:00Z" }));
    const { db } = fakeDb({ renewals });
    const alert = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(database, "getDb").mockReturnValue(db);
    vi.spyOn(provider, "senderFromEnv").mockReturnValue({ name: "outbox", async send(m) { return { id: m.idempotencyKey }; } });
    vi.stubEnv("NOTICES_JOB_SECRET", SECRET);
    vi.stubEnv("APP_URL", options.origin);
    const run = (mode: string) => runScheduledNotices(new Request(`${options.origin}/api/ops/notices`, {
      method: "POST", headers: { Authorization: `Bearer ${SECRET}` }, body: JSON.stringify({ mode }),
    }));
    try {
      expect((await (await run("dry-run")).json()).exceptions).toHaveLength(210);
      expect(alert).not.toHaveBeenCalled();
      const report = await (await run("send")).json();
      expect(report.renewalSupport).toEqual([]);
      // One request stops itself before Cloudflare's 50 outgoing calls: 7 to read the lists and 3 an email, with room to finish.
      expect(report.exceptions).toEqual(renewals.slice(11).map(({ key }) =>
        ({ key, kind: "renewal_late", reason: "batched", lastSafeDay: "2027-12-20" })));
      expect(alert.mock.calls).toEqual([["notice_deadline_exceptions", 289]]);
    } finally { vi.restoreAllMocks(); vi.unstubAllEnvs(); }
  });
  it("a batch limits one run and leaves the rest due, without spending the day's budget on them", async () => {
    const { db, calls } = fakeDb({ renewals: [renewalRow(1), renewalRow(2), renewalRow(3)] });
    const send = vi.fn(async (m: EmailMessage) => ({ id: m.idempotencyKey }));
    const report = await runNotices(db, { name: "outbox", send }, { ...options, batch: 2 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(calls.filter((c) => c.name === "kwn_claim")).toHaveLength(2);
    expect(report.skipped).toMatchObject({ batched: 1, capped: 0 });
    expect(report.backlog.renewal_late).toBe(1);
  });
  it("emails support about failed and missed reminders when asked, with keys only, and retries a failed alert", async () => {
    const missed = [{ kind: "renewal_late", key: "sub9:20271201T000000", renewed_at: "2027-12-01T00:00:00Z" }];
    const { db, calls } = fakeDb({ support: [{ kind: "renewal_early", unresolved: 2 }], missed });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(database, "getDb").mockReturnValue(db);
    let down = true; const sent: EmailMessage[] = [];
    vi.spyOn(provider, "senderFromEnv").mockReturnValue({ name: "outbox", async send(m) {
      if (down) throw new SendFailed("status_503", true);
      sent.push(m); return { id: m.idempotencyKey };
    } });
    vi.stubEnv("NOTICES_JOB_SECRET", SECRET);
    vi.stubEnv("APP_URL", options.origin);
    const run = (body: object) => runScheduledNotices(new Request(`${options.origin}/api/ops/notices`, {
      method: "POST", headers: { Authorization: `Bearer ${SECRET}` }, body: JSON.stringify(body),
    }));
    const told = () => calls.filter((c) => c.name === "kwn_missed_alerted");
    try {
      // Not asked: nothing recorded or sent beyond the ordinary run.
      expect((await run({ mode: "send" })).status).toBe(200);
      // Receipts that couldn't be cleared: an error answer, so the timer tries again and tells support (Astra Q11 J01-8).
      const real = (db as unknown as { rpc: (n: string, a: Record<string, unknown>) => Promise<unknown> }).rpc;
      (db as unknown as { rpc: typeof real }).rpc = async (name, args) => name === "kwn_late_receipts" ? { data: null, error: { message: "down" } } : real(name, args);
      const kept = await run({ mode: "send" });
      expect([kept.status, (await kept.json()).receiptsNotCleared]).toEqual([503, true]);
      (db as unknown as { rpc: typeof real }).rpc = real;
      expect(calls.some((c) => c.name === "kwn_note_missed")).toBe(false);
      const failed = await run({ mode: "send", alert: true });
      expect([failed.status, (await failed.json()).alerted]).toEqual([502, "failed"]);
      expect(told()).toHaveLength(0);
      down = false;
      expect((await run({ mode: "send", alert: true })).status).toBe(200);
      expect(sent).toHaveLength(1);
      expect(sent[0].to).toBe("hello@keepwise.uk");
      expect(sent[0].text).toContain("renewal_late sub9:20271201T000000");
      expect(sent[0].text).toContain("listed every day until you record the outcome with kwn_settle_missed");
      expect(sent[0].text).toContain("renewal_early: 2 not confirmed delivered");
      expect(sent[0].text.replace("hello@keepwise.uk", "")).not.toContain("@");
      expect(told()[0].args.keys).toEqual(["renewal_late sub9:20271201T000000"]);
      // A dry run never emails or records.
      const before = calls.length;
      await run({ mode: "dry-run", alert: true });
      expect(calls.slice(before).some((c) => c.name === "kwn_note_missed")).toBe(false);
      for (const bad of [{ batch: 0 }, { batch: 1.5 }, { batch: "9" }, { alert: "yes" }]) expect((await run({ mode: "send", ...bad })).status).toBe(400);
    } finally { vi.restoreAllMocks(); vi.unstubAllEnvs(); }
  });
  it("respects the daily cap, statutory first, and records each outcome", async () => {
    const { db, calls } = fakeDb({ renewals: [renewalRow(1), renewalRow(2)], checkin: [{ user_id: USER, email: "c@example.test", key: `${USER}:2027-Q4` }] });
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m) { sent.push(m); return { id: `m${sent.length}` }; } };
    const report = await runNotices(db, sender, { ...options, cap: 2 });
    expect(sent.map((m) => m.to)).toEqual(["p1@example.test", "p2@example.test"]);
    expect(report.skipped.capped).toBe(1);
    expect(calls.filter((c) => c.name === "kwn_finish").map((c) => c.args.outcome)).toEqual(["sent", "sent"]);
    // Each send is finished with its own claim (A02 J01-10).
    expect(calls.filter((c) => c.name === "kwn_finish").map((c) => c.args.claimed)).toEqual(["try-1", "try-1"]);
    expect(sent[0].idempotencyKey).toBe(`claim-1:${Date.parse("2027-12-20T07:00:00Z")}`);
  });
  it("stops the run when the provider refuses the key, and marks that send failed", async () => {
    const { db, calls } = fakeDb({ renewals: [renewalRow(1), renewalRow(2)] });
    const sender: EmailSender = { name: "resend", async send() { throw new SendFailed("status_401", false); } };
    const report = await runNotices(db, sender, options);
    expect(report.failed.renewal_late).toBe(1);
    expect(calls.filter((c) => c.name === "kwn_claim")).toHaveLength(1);
    expect(calls.find((c) => c.name === "kwn_finish")?.args.outcome).toBe("failed");
  });
  it("records a lost answer as unknown, not failed, so it is only retried inside the idempotency window", async () => {
    const { db, calls } = fakeDb({ renewals: [renewalRow(1)] });
    const sender: EmailSender = { name: "resend", async send() { throw new SendFailed("network", true); } };
    await runNotices(db, sender, options);
    expect(calls.find((c) => c.name === "kwn_finish")?.args.outcome).toBe("unknown");
    expect(calls.find((c) => c.name === "kwn_claim")?.args.window_hours).toBe(23);
  });
  it("a send another run has taken over is not a failed email, and is told once (R69 J01-7)", async () => {
    for (const send of [async () => ({ id: "late-receipt" }), async () => { throw new SendFailed("status_422", false); }]) {
      const { db, calls } = fakeDb({ renewals: [renewalRow(1), renewalRow(2)] });
      const real = (db as unknown as { rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> }).rpc;
      (db as unknown as { rpc: typeof real }).rpc = async (name, args) => {
        const result = await real(name, args);
        if (name === "kwn_late_receipts") return { data: [{ kind: "renewal_late", key: "k", provider_id: "late-receipt", accepted_at: args.at }], error: null };
        return name === "kwn_finish" && args.send === "claim-1" ? { data: false, error: null } : result;
      };
      const report = await runNotices(db, { name: "outbox", send } as EmailSender, options);
      expect(calls.filter((c) => c.name === "kwn_finish").map((c) => c.args.send)).toEqual(["claim-1", "claim-2"]);
      expect(report.skipped.claimed).toBe(1);
      expect(report.sent.renewal_late + report.failed.renewal_late).toBe(1);
      expect(report.lateReceipts).toHaveLength(1);
    }
  });
  it("counts a send only when the database confirms it, and keeps the accepted receipt when recording fails (Astra Q11 J01-1, J01-6)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const down = { data: null, error: { message: "down" } }, empty = { data: null, error: null }, yes = { data: true, error: null };
    for (const [answers, sent] of [[[down, yes], 1], [[empty, yes], 1], [[down, down], 0], [[empty, empty], 0]] as const) {
      const { db, calls } = fakeDb({ renewals: [renewalRow(1), renewalRow(2)] });
      const real = (db as unknown as { rpc: (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> }).rpc;
      let asked = 0;
      (db as unknown as { rpc: typeof real }).rpc = async (name, args) => {
        const result = await real(name, args);
        return name === "kwn_finish" && args.send === "claim-1" ? answers[asked++] : result;
      };
      const send = vi.fn(async () => ({ id: "accepted" }));
      const report = await runNotices(db, { name: "outbox", send } as EmailSender, options);
      const finishes = calls.filter((c) => c.name === "kwn_finish" && c.args.send === "claim-1");
      // Asked again with the same receipt, never finished without it, and the email itself went once.
      expect(finishes.map((c) => [c.args.outcome, c.args.provider])).toEqual([["sent", "accepted"], ["sent", "accepted"]]);
      expect(send).toHaveBeenCalledTimes(sent ? 2 : 1);
      expect(report.sent.renewal_late).toBe(sent ? 2 : 0);
      expect(report.failed.renewal_late).toBe(sent ? 0 : 1);
    }
  });
  it("says so when late receipts couldn't be cleared, without undoing what was sent (Astra Q11 J01-8)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const answer of [{ data: null, error: { message: "down" } }, { data: null, error: null }]) {
      const { db } = fakeDb({ renewals: [renewalRow(1)] });
      const real = (db as unknown as { rpc: (n: string, a: Record<string, unknown>) => Promise<unknown> }).rpc;
      (db as unknown as { rpc: typeof real }).rpc = async (name, args) => name === "kwn_late_receipts" ? answer : real(name, args);
      const report = await runNotices(db, { name: "outbox", send: async () => ({ id: "m1" }) } as EmailSender, options);
      expect(report).toMatchObject({ receiptsNotCleared: true, sent: { renewal_late: 1 } });
    }
    expect(await runNotices(fakeDb({}).db, null, options)).not.toHaveProperty("receiptsNotCleared");
  });
  it("only a provider refusal or our own pre-check counts as definitely not sent", () => {
    expect(definitelyNotSent(new SendFailed("status_422", false))).toBe(true);
    expect(definitelyNotSent(new SendFailed("status_429", true))).toBe(true);
    expect(definitelyNotSent(new SendFailed("recipient", false))).toBe(true);
    // The key is in use, or was used for other words: an email may be going or gone.
    expect(definitelyNotSent(new SendFailed("status_409", false))).toBe(false);
    expect(definitelyNotSent(new SendFailed("status_503", true))).toBe(false);
    expect(definitelyNotSent(new SendFailed("status_302", true))).toBe(false);
    expect(definitelyNotSent(new SendFailed("network", true))).toBe(false);
    expect(definitelyNotSent(new SendFailed("no_id", false))).toBe(false);
    expect(definitelyNotSent(new Error("boom"))).toBe(false);
  });
  it("sends no opt-in email without the unsubscribe secret, and no radar without an issue", async () => {
    const { db, calls } = fakeDb({ checkin: [{ user_id: USER, email: "c@example.test", key: `${USER}:2027-Q4` }] });
    const send = vi.fn();
    const report = await runNotices(db, { name: "outbox", send }, { ...options, env: {} });
    expect(send).not.toHaveBeenCalled();
    expect(report.skipped.noUnsubscribeLink).toBe(1);
    expect(report.skipped.noRadarIssue).toBe(true);
    expect(calls.some((c) => c.name === "kwn_due_optin" && c.args.what === "radar")).toBe(false);
  });
  it("opt-in emails carry one-click unsubscribe headers that verify", async () => {
    const { db } = fakeDb({ checkin: [{ user_id: USER, email: "c@example.test", key: `${USER}:2027-Q4` }] });
    const sent: EmailMessage[] = [];
    await runNotices(db, { name: "outbox", async send(m) { sent.push(m); return { id: "m1" }; } }, options);
    const header = sent[0].headers!["List-Unsubscribe"];
    const url = new URL(header.slice(1, -1));
    expect(url.origin + url.pathname).toBe("https://keepwise.uk/api/notices/unsubscribe");
    expect(readUnsubscribe(Object.fromEntries(url.searchParams), options.env)).toEqual({ userId: USER, kind: "checkin" });
  });
});

describe("confirmation before the membership opens", () => {
  const row = { invoice_id: "in_madeupw", contract_made: "2027-03-01T10:00:00Z", plan: "family-year", amount_pence: 9900, paid_at: "2027-03-01T10:00:00Z",
    renews_at: "2028-03-01T10:00:00Z", start_wording: START_NOW_WORDING_VERSION, start_requested_at: "2027-03-01T09:58:00Z" };
  const db = (answer: { data: unknown; error: unknown }) => ({ rpc: async () => answer }) as never;
  it("reads the waiting confirmation and renders it in full; no gate before the migration; a database failure throws", async () => {
    const w = await waitingConfirmation(db({ data: [row], error: null }), USER, "https://keepwise.uk");
    expect(w?.invoice).toBe("in_madeupw");
    expect(w?.rendered.text).toContain(START_NOW_LABEL);
    expect(w?.rendered.text).toContain("Model cancellation form");
    expect(await waitingConfirmation(db({ data: [], error: null }), USER, "https://keepwise.uk")).toBeNull();
    expect(await waitingConfirmation(db({ data: null, error: { code: "PGRST202" } }), USER, "https://keepwise.uk")).toBeNull();
    await expect(waitingConfirmation(db({ data: null, error: { code: "XX000" } }), USER, "https://keepwise.uk")).rejects.toThrow();
    expect(await confirmationSaved(db({ data: true, error: null }), USER, "in_madeupw")).toBe(true);
    expect(await confirmationSaved(db({ data: false, error: null }), USER, "in_madeupw")).toBe(false);
  });
  it("the waiting screen shows the whole confirmation and a form to save it", async () => {
    const w = (await waitingConfirmation(db({ data: [row], error: null }), USER, "https://keepwise.uk"))!;
    const html = renderToStaticMarkup(ConfirmationGate({ waiting: w }));
    expect(html).toContain('action="/api/notices/confirmation"');
    expect(html).toContain('value="in_madeupw"');
    expect(html).toContain("I hereby give notice that I cancel my contract");
    expect(html).toContain("We are also emailing it to you");
    // The buyer's own tick replaces the hidden answer once its words are approved.
    // While CLM-400-194 waits, a hidden answer; once approved, the buyer's own required tick and no hidden answer.
    if (trust.claimSignedOff("CLM-400-194")) {
      expect(html.match(/name="saved"/g)).toHaveLength(1);
      expect(html).toMatch(/<input(?=[^>]*type="checkbox")(?=[^>]*required)[^>]*name="saved"/);
    } else expect(html).toContain('<input type="hidden" name="saved" value="yes"/>');
    const signed = vi.spyOn(trust, "claimSignedOff").mockReturnValue(true);
    const ticked = renderToStaticMarkup(ConfirmationGate({ waiting: w }));
    signed.mockRestore();
    expect(ticked.match(/name="saved"/g)).toHaveLength(1);
    expect(ticked).toMatch(/<input(?=[^>]*type="checkbox")(?=[^>]*required)[^>]*name="saved"/);
  });
});
