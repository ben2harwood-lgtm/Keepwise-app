import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hasLibraryAccess,
  hasCurrentEntitlement,
  getCurrentUser,
  type AccessUser,
} from "../lib/access";

/**
 * Library gating guardrail (spec §6 / §10.3). The library must be DEFAULT-DENY:
 * a logged-out / unpurchased visitor gets no content. Auth isn't wired yet
 * (blocked on secrets), so we assert the access primitive and that the route
 * layout actually gates on it.
 */

const ROOT = process.cwd();

const paid: AccessUser = {
  id: "u1",
  email: "a@b.com",
  hasPaidPurchase: true,
  isCurrent: true,
  isAdmin: false,
};
const unpaid: AccessUser = { ...paid, hasPaidPurchase: false, isCurrent: false };

afterEach(() => {
  delete process.env.LIBRARY_PREVIEW;
});

describe("hasLibraryAccess is default-deny", () => {
  it("denies a logged-out visitor", () => {
    expect(hasLibraryAccess(null)).toBe(false);
    expect(hasLibraryAccess(undefined)).toBe(false);
  });
  it("denies an authenticated user without a paid purchase", () => {
    expect(hasLibraryAccess(unpaid)).toBe(false);
  });
  it("grants a user with a paid purchase", () => {
    expect(hasLibraryAccess(paid)).toBe(true);
  });
  it("LIBRARY_PREVIEW env unlocks for local viewing only", () => {
    process.env.LIBRARY_PREVIEW = "1";
    expect(hasLibraryAccess(null)).toBe(true);
  });
  it("LIBRARY_PREVIEW never unlocks a production build, even one that says it is a Vercel preview", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LIBRARY_PREVIEW", "1");
    vi.stubEnv("VERCEL_ENV", "preview");
    try { expect(hasLibraryAccess(null)).toBe(false); } finally { vi.unstubAllEnvs(); }
  });
});

describe("hasCurrentEntitlement requires paid + current", () => {
  it("denies logged-out", () => {
    expect(hasCurrentEntitlement(null)).toBe(false);
  });
  it("denies paid-but-lapsed", () => {
    expect(hasCurrentEntitlement({ ...paid, isCurrent: false })).toBe(false);
  });
  it("grants paid + current", () => {
    expect(hasCurrentEntitlement(paid)).toBe(true);
  });
});

describe("getCurrentUser is a null stub until auth lands", () => {
  it("returns null", async () => {
    expect(await getCurrentUser()).toBeNull();
  });
});

describe("the library is gated per-page (no RSC content leak)", () => {
  it("guard redirects on deny so content never renders", () => {
    const src = readFileSync(join(ROOT, "lib/guard.ts"), "utf8");
    expect(src).toMatch(/redirect\(/);
    expect(src).toMatch(/hasLibraryAccess/);
  });
  it("the layout is force-dynamic so the gate runs per request", () => {
    const src = readFileSync(join(ROOT, "app/library/layout.tsx"), "utf8");
    expect(src).toMatch(/dynamic\s*=\s*["']force-dynamic["']/);
  });
  it("the hub renders the locked view on deny", () => {
    const src = readFileSync(join(ROOT, "app/library/page.tsx"), "utf8");
    expect(src).toMatch(/canAccessLibrary/);
    expect(src).toMatch(/LibraryLocked/);
  });
  it("EVERY deep /library content page calls requireLibraryAccess before rendering", () => {
    const deepPages = [
      "app/library/platforms/[slug]/page.tsx",
      "app/library/playbooks/[slug]/page.tsx",
      "app/library/age/[band]/page.tsx",
      "app/library/conversations/page.tsx",
      "app/library/whats-changing/page.tsx",
      "app/library/family-agreement/page.tsx",
      "app/library/first-phone/page.tsx",
      "app/library/first-phone/pack/page.tsx",
      "app/library/start/page.tsx",
    ];
    for (const p of deepPages) {
      const src = readFileSync(join(ROOT, p), "utf8");
      expect(src, `${p} must call requireLibraryAccess()`).toMatch(
        /requireLibraryAccess\(\)/,
      );
    }
  });
});
