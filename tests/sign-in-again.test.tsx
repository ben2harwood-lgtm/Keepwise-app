/** An adult who is still signed in must be able to finish confirming it's them. */
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const session = vi.hoisted(() => vi.fn());
vi.mock("../lib/auth/session", () => ({ authConfigured: () => true, getAdultSession: session }));
import SignInPage from "../app/sign-in/page";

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
