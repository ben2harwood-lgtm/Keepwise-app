import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FoundingPage from "../app/founding/page";
import { foundingTerms } from "../lib/billing/founding";
import { adultTag } from "../lib/household/adult-tag";
import { getAdultSession } from "../lib/auth/session";
import { sharingOn } from "../lib/legal";

const fixture = vi.hoisted(() => ({ ends: null as string | null }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult" } })) }));
vi.mock("../lib/db", () => ({ getDb: () => ({ from: () => {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "is", "gt"]) q[m] = () => q;
  q.maybeSingle = async () => ({ data: fixture.ends ? { ends_at: fixture.ends } : null, error: null });
  return q;
} }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error("redirect:" + to); } }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));

const page = (result?: string) => FoundingPage({ searchParams: Promise.resolve({ result }) });
beforeEach(() => { fixture.ends = null; });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("Founding Families page", () => {
  it("is closed unless the flag is set, with no form", async () => {
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("isn’t open");
    expect(html).not.toContain("<form");
    expect(getAdultSession).not.toHaveBeenCalled();
  });

  it("shows the code form and the plain terms to a signed-in adult, with no payment fields", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    const html = renderToStaticMarkup(await page());
    expect(html).toContain('action="/api/billing/founding"');
    expect(html).toContain("data-kw-buy");
    // While household sharing is held the page can't promise the free year to other adults; once sharing is on (sharingOn)
    // it says the household is covered, and never both.
    for (const line of foundingTerms(sharingOn())) expect(html).toContain(line);
    if (!sharingOn()) expect(html).not.toContain("adults you link");
    else expect(html).not.toContain("Household sharing isn’t open yet");
    expect(html).not.toMatch(/card number|£|checkout|subscribe/i);
  });

  it("is marked for the adult it was drawn for, and so is its form (G02 J01-8, 9)", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    const html = renderToStaticMarkup(await FoundingPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain(`data-kw-adult="${adultTag("adult")}"`); expect(html).toContain(`name="owner" value="${adultTag("adult")}"`);
  });

  it("shows the end date, and no form, once the free year is running", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    fixture.ends = "2027-12-18T12:00:00Z";
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("free until 18 December 2027");
    expect(html).not.toContain("<form");
  });

  it("sends a signed-out visitor to sign in", async () => {
    vi.stubEnv("FOUNDING_FAMILIES", "1");
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null } as never);
    await expect(page()).rejects.toThrow("redirect:/sign-in?next=%2Ffounding");
  });
});
