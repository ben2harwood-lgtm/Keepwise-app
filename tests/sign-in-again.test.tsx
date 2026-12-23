/** An adult who is still signed in must be able to finish confirming it's them. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const session = vi.hoisted(() => vi.fn());
const jar = vi.hoisted(() => new Map<string, { value: string }>());
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("../lib/auth/session", () => ({ authConfigured: () => true, getAdultSession: session }));
import SignInPage from "../app/sign-in/page";
import { KEPT_COOKIE, RENEW_COOKIE } from "../lib/auth/renewal";
import { Blocked } from "../components/household/BrowserBoundary";
import { justSignedOutEverywhere, signedOutEverywherePath } from "../lib/auth/signed-out";
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); jar.clear(); });

const page = async (query: Record<string, string>) => renderToStaticMarkup(await SignInPage({ searchParams: Promise.resolve(query) }));
beforeEach(() => { session.mockResolvedValue({ status: "authenticated", user: { email: "adult@example.test" } }); });

it.each([
  { reason: "pay" }, { sent: "1" }, { reason: "code-invalid" }, { reason: "code-no-request" }, { reason: "invalid" }, { reason: "expired" }, { reason: "unavailable" },
])("keeps the email form and the code box for %j", async query => {
  const html = await page({ ...query, next: "/gift" } as unknown as Record<string, string>);
  expect(html).toContain('action="/auth/code"'); expect(html).toContain('action="/auth/request"');
  expect(html).not.toContain("You are signed in."); expect(html).not.toContain("confirm account deletion");
});
it("says why it is asking", async () => {
  expect(await page({ reason: "pay", next: "/gift" })).toContain("To carry on, use a new sign-in email to confirm it’s you.");
  expect(await page({ next: "/account/delete" })).toContain("confirm account deletion");
});
it("otherwise just says the adult is signed in", async () => {
  const html = await page({ next: "/gift" });
  expect(html).toContain("You are signed in."); expect(html).not.toContain('action="/auth/code"');
});
it("says when signing out everywhere failed and the session has gone", async () => {
  session.mockResolvedValue({ status: "absent", user: null });
  expect(await page({ reason: "still-signed-in", next: "/account" })).toContain("We could not sign you out everywhere");
});
it("asks an adult whose sign-in ran out to sign in, without blaming a link they never used", async () => {
  session.mockResolvedValue({ status: "expired", user: null });
  expect(await page({ next: "/account" })).not.toContain("That link has expired");
  // The answer to asking for a new email must show too.
  expect(await page({ sent: "1" })).toContain("Your sign-in request was accepted.");
  expect(await page({ reason: "expired" })).toContain("That link has expired");
});
it("says every device is signed out only just after the server confirmed it", async () => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "made-up-service-key");
  vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-04T10:00:00Z"));
  const landed = Object.fromEntries(new URL(signedOutEverywherePath(), "https://keepwise.test").searchParams) as { signed_out: string; at: string };
  session.mockResolvedValue({ status: "absent", user: null });
  const every = "You are signed out on every device.", here = "You are signed out on this browser.";
  expect(await page(landed)).toContain(every);
  // An old page, a copied flag, a changed time and a made-up mark claim nothing about other devices.
  const [time, mark] = landed.at.split(".");
  for (const query of [{ signed_out: "everywhere" }, { ...landed, at: `${Number(time) - 1}.${mark}` }, { ...landed, at: `${time}.${"A".repeat(43)}` }]) {
    const html = await page(query); expect(html).toContain(here); expect(html).not.toContain(every);
  }
  vi.advanceTimersByTime(2 * 60_000 + 1);
  expect(await page(landed)).not.toContain(every); expect(await page(landed)).toContain(here);
  // Signed in again since: neither line.
  vi.setSystemTime(new Date("2027-01-04T10:00:30Z")); session.mockResolvedValue({ status: "authenticated", user: { email: "adult@example.test" } });
  const back = await page({ ...landed, next: "/account/delete" });
  expect(back).not.toContain(every); expect(back).not.toContain(here);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  expect(signedOutEverywherePath()).toBe("/sign-in?signed_out=everywhere"); expect(justSignedOutEverywhere(landed.at)).toBe(false);
});
it("never says signed out while a kept sign-in could still open this browser again", async () => {
  session.mockResolvedValue({ status: "absent", user: null });
  const mark = "0123456789abcdef".repeat(2);
  jar.set(RENEW_COOKIE, { value: `${mark}.renew-token` }); jar.set(KEPT_COOKIE, { value: mark });
  for (const signed_out of ["1", "everywhere"]) expect(await page({ signed_out })).not.toContain("You are signed out");
  jar.delete(KEPT_COOKIE); // Signed out here since: the old renewal cookie can do nothing.
  expect(await page({ signed_out: "1" })).toContain("You are signed out on this browser.");
});
it("still says signing out everywhere failed when the sign-in service is down, or this browser is signed in again", async () => {
  const failed = "We could not sign you out everywhere";
  session.mockResolvedValue({ status: "unavailable", user: null });
  const down = await page({ reason: "still-signed-in", next: "/account" });
  expect(down).toContain(failed); expect(down).toContain("Sign-in is not available at the moment.");
  session.mockResolvedValue({ status: "authenticated", user: { email: "adult@example.test" } });
  expect(await page({ reason: "still-signed-in", next: "/account" })).toContain(failed);
  // The screen that replaces the page when the browser can't be checked says it too, and only then.
  for (const [pathname, search, shown] of [["/sign-in", "?reason=still-signed-in&next=/account", true], ["/account", "?result=still-signed-in", true], ["/account", "", false]] as const) {
    vi.stubGlobal("window", { location: { pathname, search } });
    expect(renderToStaticMarkup(Blocked()).includes(failed)).toBe(shown);
    vi.unstubAllGlobals();
  }
});
