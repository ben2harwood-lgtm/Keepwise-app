import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EmailsPage from "../../app/library/emails/page";
import { adultTag } from "../../lib/household/adult-tag";
import { POST } from "../../app/api/notices/choices/route";
import { readUnsubscribe } from "../../lib/notices/tokens";

const paid = vi.hoisted(() => ({ value: true, viaGift: false }));
const adult = "0b7e3c1a-9a4f-4c4e-8f6a-2d3e4f5a6b7c";
const origin = "https://keepwise.example";
const member = { open: true as boolean | null };
const db = {
  from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(), update: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
  rpc: vi.fn(async (name: string): Promise<{ data?: unknown; error: unknown }> => name === "kwn_member_open" ? { data: member.open, error: null } : { error: null }),
};
vi.mock("../../lib/auth/session", () => ({ getAdultSession: async () =>
  ({ status: "authenticated", user: { id: adult, email: "adult@example.test", hasPaidPurchase: paid.value, viaGift: paid.viaGift } }) }));
vi.mock("../../lib/db", () => ({ getDb: () => db }));

function save(body: string) {
  return POST(new Request(origin + "/api/notices/choices", {
    method: "POST", headers: { origin }, body: new URLSearchParams(body.includes("owner=") ? body : `${body}&owner=${adultTag(adult)}`),
  }));
}

describe("weekly radar sign-up hold", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paid.value = true; paid.viaGift = false;
    vi.stubEnv("APP_URL", origin);
    vi.stubEnv("NOTICES_SENDER", "outbox");
    vi.stubEnv("NOTICES_FROM", "mail@example.test");
    vi.stubEnv("NOTICES_TOKEN_SECRET", "s".repeat(40));
    db.maybeSingle.mockResolvedValue({ data: null, error: null });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("offers only quarterly reminders when the sender is ready", async () => {
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).toContain('name="checkin"');
    expect(html).not.toMatch(/radar|week/i);
  });

  it("offers no reminders to anyone the sender would not send to", async () => {
    try {
      member.open = false; // No purchase, a free Founding year, or cover from someone else's membership.
      const html = renderToStaticMarkup(await EmailsPage({}));
      expect(db.rpc).toHaveBeenCalledWith("kwn_member_open", { adult, at: expect.any(String) });
      expect(html).toContain("Quarterly check-in reminders are only for adults with their own paid membership.");
      expect(html).not.toMatch(/first reminder|type="checkbox"/);
      // Someone who already chose them can still see and stop them, without being promised another.
      db.maybeSingle.mockResolvedValue({ data: { checkin_since: "2026-12-01" }, error: null });
      const lapsed = renderToStaticMarkup(await EmailsPage({}));
      expect(lapsed).toContain('name="checkin"');
      expect(lapsed).toContain("If you stay eligible, your first reminder comes");
      member.open = null; // Not a yes or a no.
      // A failed eligibility check never hides the way to stop them (Astra R75 J01-2).
      expect(renderToStaticMarkup(await EmailsPage({}))).toContain('name="checkin"');
      db.maybeSingle.mockResolvedValue({ data: null, error: null });
      expect(renderToStaticMarkup(await EmailsPage({}))).toContain("Quarterly check-in reminders are unavailable just now.");
    } finally { member.open = true; }
  });

  it("tells a Founding Family about the message before their free year ends, and nobody else", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    paid.value = false;
    expect(renderToStaticMarkup(await EmailsPage({}))).not.toMatch(/free year|feedback/);
    paid.viaGift = true;
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).toContain("A message before your free year ends. It will not renew or charge you.");
    expect(html).toContain("You can stop those messages at any time by emailing hello@keepwise.uk.");
  });

  it("does not promise radar when the sender is off", async () => {
    vi.stubEnv("NOTICES_SENDER", "");
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).toContain("Quarterly check-in reminders");
    expect(html).not.toMatch(/radar|week|type="checkbox"/i);
  });

  it("rejects an old form with radar ticked before writing any choice", async () => {
    expect((await save("form=emails&checkin=on&radar=on")).status).toBe(400);
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("never changes the choice of the adult who signed in after the page was opened (Astra roll-96 Q01 J01-6)", async () => {
    expect((await save(`form=emails&checkin=on&owner=${adultTag("another")}`)).headers.get("location")).toBe("/library/emails?result=held");
    expect((await save("form=emails&checkin=on&owner=")).headers.get("location")).toBe("/library/emails?result=held");
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("still lets members start and stop check-ins", async () => {
    expect((await save("form=emails&checkin=on")).headers.get("location")).toBe("/library/emails?result=saved");
    expect(db.rpc).toHaveBeenCalledWith("kwn_set_choices", { adult, checkin: true, radar: false, at: expect.any(String) });
    expect((await save("form=emails")).headers.get("location")).toBe("/library/emails?result=saved");
    expect(db.rpc).toHaveBeenCalledWith("kwn_unsubscribe", { adult, what: "checkin", at: expect.any(String) });
  });

  it("retains a signed way to withdraw an existing radar choice without offering sign-up", async () => {
    db.maybeSingle.mockResolvedValue({ data: { radar_since: "2026-12-01" } });
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).not.toContain('name="radar"');
    const query = html.match(/href="\/emails\/unsubscribe\?([^"]+)"/)?.[1];
    const params = new URLSearchParams(query?.replace(/&amp;/g, "&"));
    expect(readUnsubscribe(Object.fromEntries(params))).toEqual({ userId: adult, kind: "radar" });
  });

  it("never clears or re-grants an existing radar choice when starting check-ins", async () => {
    db.maybeSingle.mockResolvedValue({ data: { radar_since: "2026-12-01" } });
    expect((await save("form=emails&checkin=on")).headers.get("location")).toBe("/library/emails?result=saved");
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.update).toHaveBeenCalledWith({ checkin_since: expect.any(String), updated_at: expect.any(String) });
    expect(db.eq).toHaveBeenLastCalledWith("user_id", adult);
    expect(db.is).toHaveBeenCalledWith("checkin_since", null);
  });

  it("leaves both timestamps alone when check-ins are already on", async () => {
    db.maybeSingle.mockResolvedValue({ data: { checkin_since: "2026-11-01", radar_since: "2026-12-01" } });
    expect((await save("form=emails&checkin=on")).headers.get("location")).toBe("/library/emails?result=saved");
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("holds the save if existing consent cannot be read", async () => {
    db.maybeSingle.mockResolvedValue({ error: { message: "unavailable" } });
    expect((await save("form=emails&checkin=on")).headers.get("location")).toBe("/library/emails?result=held");
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });
  it("still lets someone stop reminders while the sender is off", async () => {
    vi.stubEnv("NOTICES_SENDER", "");
    db.maybeSingle.mockResolvedValue({ data: { checkin_since: "2026-12-01" }, error: null });
    const html = renderToStaticMarkup(await EmailsPage({}));
    expect(html).toContain("Stop quarterly reminders");
    expect(html).not.toContain('type="checkbox"');
  });

  it("says saved only with the stored choice, and never that nothing changed", async () => {
    const page = async (result: string) => renderToStaticMarkup(await EmailsPage({ searchParams: Promise.resolve({ result }) }));
    expect(await page("saved")).toContain("Quarterly reminders are off.");
    expect(await page("held")).toContain("We couldn’t confirm whether your change was saved.");
    db.maybeSingle.mockResolvedValue({ error: { message: "unavailable" } });
    const unread = await page("saved");
    expect(unread).not.toContain("Saved.");
    expect(unread).toContain("To stop an optional email, use its unsubscribe link or email hello@keepwise.uk.");
  });

  it("names a way to stop radar when no signed link can be made", async () => {
    vi.stubEnv("NOTICES_TOKEN_SECRET", "");
    db.maybeSingle.mockResolvedValue({ data: { radar_since: "2026-12-01" }, error: null });
    expect(renderToStaticMarkup(await EmailsPage({}))).toContain("To stop your weekly scam radar emails, email hello@keepwise.uk.");
  });

});
