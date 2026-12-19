import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../lib/access", () => ({ getCurrentUser: vi.fn(async () => null) }));
import { LibraryLockedView } from "../components/LibraryLocked";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

afterEach(() => { vi.unstubAllEnvs(); });

describe("r0m (members, no checkout): no purchase offers on member-side pages", () => {
  it("locked library has no buy box, no £, no checkout or renewal link, and points invitees to /founding", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    for (const html of [
      renderToStaticMarkup(<LibraryLockedView email={null} />),
      renderToStaticMarkup(<LibraryLockedView email="adult@example.test" />),
      renderToStaticMarkup(<LibraryLockedView email="adult@example.test" standing="ended" endsAt="2026-12-01T00:00:00Z" />),
    ]) {
      expect(html).not.toContain("data-buy-box");
      expect(html).not.toContain("/checkout");
      expect(html).not.toContain("data-kw-buy");
      expect(text(html)).not.toMatch(/£\s?\d/);
      expect(text(html)).not.toMatch(/Get the membership|Renew the membership|refund deadline/i);
    }
    expect(renderToStaticMarkup(<LibraryLockedView email="adult@example.test" />)).toContain('href="/founding"');
    expect(text(renderToStaticMarkup(<LibraryLockedView email="adult@example.test" standing="ended" endsAt="2026-12-01T00:00:00Z" />))).toContain("Your free year has ended");
  });
  it("with sales on the locked library still has its buy box", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r2");
    expect(renderToStaticMarkup(<LibraryLockedView email={null} />)).toContain("data-buy-box");
  });
});

import { safeReturnPath } from "../lib/auth/policy";
describe("sign-in return path", () => {
  it("keeps an invitee on /founding after sign-in, and still rejects other places", () => {
    expect(safeReturnPath("/founding")).toBe("/founding");
    expect(safeReturnPath("//evil.example")).toBe("/library");
    expect(safeReturnPath("/founding/../admin")).toBe("/library");
  });
});
