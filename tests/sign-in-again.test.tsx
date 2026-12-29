/** An adult who is still signed in must be able to finish confirming it's them. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const session = vi.hoisted(() => vi.fn());
const jar = vi.hoisted(() => new Map<string, { value: string }>());
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ getAll: () => [...jar].map(([name, { value }]) => ({ name, value })) }) }));
vi.mock("../lib/auth/session", () => ({ authConfigured: () => true, getAdultSession: session }));
import SignInPage from "../app/sign-in/page";
import { SignOutState } from "../components/household/ClearSavedChoices";
import { Blocked } from "../components/household/BrowserBoundary";
import { cookiesOf } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); jar.clear(); });

const page = async (query: Record<string, string>) => renderToStaticMarkup(await SignInPage({ searchParams: Promise.resolve(query) }));
beforeEach(() => { session.mockResolvedValue({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } }); });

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
it("never says from the address alone that every device is signed out (A05 J03-1)", async () => {
  session.mockResolvedValue({ status: "absent", user: null });
  const html = await page({ signed_out: "everywhere", press: "a".repeat(32) });
  // The server's page says nothing: the browser check does, once it knows (tests/clear-saved-choices.test.tsx).
  expect(html).not.toMatch(/signed out on this|every device|ended your sign-ins/);
  session.mockResolvedValue({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } });
  expect(await page({ signed_out: "everywhere", press: "a".repeat(32), next: "/account/delete" })).not.toContain("signed out on this");
});
it("never says signed out while a kept sign-in could still open this browser again", async () => {
  session.mockResolvedValue({ status: "absent", user: null });
  const mark = "0123456789abcdef".repeat(2);
  jar.set("kw_adult_current", { value: HERE.mark }); jar.set(HERE.renew, { value: `${mark}.renew-token` }); jar.set(HERE.kept, { value: mark });
  const checked = async (signed_out: string) => renderToStaticMarkup(<SignOutState.Provider value={{ checked: true }}>{await SignInPage({ searchParams: Promise.resolve({ signed_out }) })}</SignOutState.Provider>);
  for (const signed_out of ["1", "everywhere"]) expect(await checked(signed_out)).not.toContain("You are signed out");
  jar.delete(HERE.kept); // Signed out here since: the old renewal cookie can do nothing.
  expect(await checked("1")).toContain("You are signed out on this browser.");
});
it("still says signing out everywhere failed when the sign-in service is down, or this browser is signed in again", async () => {
  const failed = "We could not sign you out everywhere";
  session.mockResolvedValue({ status: "unavailable", user: null });
  const down = await page({ reason: "still-signed-in", next: "/account" });
  expect(down).toContain(failed); expect(down).toContain("Sign-in is not available at the moment.");
  session.mockResolvedValue({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } });
  expect(await page({ reason: "still-signed-in", next: "/account" })).toContain(failed);
  // The screen that replaces the page when the browser can't be checked says it too, and only then.
  for (const [pathname, search, shown] of [["/sign-in", "?reason=still-signed-in&next=/account", true], ["/account", "?result=still-signed-in", true], ["/account", "", false]] as const) {
    vi.stubGlobal("window", { location: { pathname, search } });
    expect(renderToStaticMarkup(Blocked()).includes(failed)).toBe(shown);
    vi.unstubAllGlobals();
  }
});

it("offers sign out everywhere again beside the failure, and says what the local one does once approved (R73 J01-11)", async () => {
  const failed = await page({ reason: "still-signed-in", next: "/account" });
  expect(failed.indexOf('action="/auth/sign-out-everywhere"')).toBeGreaterThan(failed.indexOf("We could not sign you out everywhere"));
  expect(failed.indexOf('action="/auth/sign-out-everywhere"')).toBeLessThan(failed.indexOf('action="/auth/sign-out"'));
  expect(await page({ next: "/gift" })).not.toContain("sign-out-everywhere");
  vi.stubGlobal("window", { location: { pathname: "/library", search: "" } });
  const words = { again: "Check this browser again", local: "Only here." };
  const [old, approved] = [renderToStaticMarkup(Blocked()), renderToStaticMarkup(Blocked({ words }))];
  for (const html of [old, approved]) expect(html).toContain('action="/auth/sign-out-everywhere"');
  expect(old).toContain(">Try again</button>"); expect(approved).toContain(">Check this browser again</button>"); expect(approved).toContain("Only here.");
});
