import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../lib/access", () => ({ getCurrentUser: vi.fn(async () => null) }));
import { LibraryLockedView } from "../components/LibraryLocked";
import { salesShown } from "../lib/release";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

afterEach(() => { vi.unstubAllEnvs(); });

describe("r0m (members, no checkout): no purchase offers on member-side pages", () => {
  it("locked library has no buy box, no £, no checkout or renewal link, and points invitees to /founding", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    for (const html of [
      renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} />),
      renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" />),
      renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="ended" endsAt="2026-12-01T00:00:00Z" />),
    ]) {
      expect(html).not.toContain("/checkout");
      expect(html).not.toContain("data-kw-buy");
      expect(text(html)).not.toMatch(/£\s?\d/);
      expect(text(html)).not.toMatch(/Get the membership|Renew the membership|refund deadline/i);
    }
    expect(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" />)).toContain('href="/founding"');
    // Only someone who once paid has this standing: a Founding Families year ends as "none".
    const ended = text(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="ended" endsAt="2026-12-01T00:00:00Z" />));
    expect(ended).toContain("Membership can’t be bought here at the moment.");
    expect(ended).not.toContain("free year");
  });
  it("with sales on the locked library still has its buy box", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} />)).toContain("data-buy-box");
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
