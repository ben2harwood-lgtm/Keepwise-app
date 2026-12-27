import React from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../lib/access", () => ({ getCurrentUser: vi.fn(async () => null) }));
const signed = vi.hoisted(() => ({ yes: true }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => signed.yes }));
import { LibraryLockedView } from "../components/LibraryLocked";
import { salesShown } from "../lib/release";
import { offer } from "../lib/offer";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, " ");

describe("KW-A8 locked library view", () => {
  const signedOut = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} />);
  const signedIn = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" />);

  it("r0m keeps sign-in, account and safety links without selling or renewing", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r0m");
    try {
      const guest = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} />);
      const adult = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" />);
      const expired = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="ended" />);
      expect(guest).toContain('href="/sign-in?next=/library"');
      expect(adult).toContain('href="/account"');
      for (const html of [guest, adult]) expect(html).toMatch(/prevention planning, not emergency help/i);
      expect(guest + adult + expired).not.toMatch(/href="\/checkout\/|£/);
    } finally { vi.unstubAllEnvs(); }
  });

  it("signed out: a sign-in link and the buy box", () => {
    expect(signedOut).toContain('href="/sign-in?next=/library"');
    expect(signedOut.match(/data-buy-box/g)).toHaveLength(1);
    expect(signedOut).toContain('href="/checkout/system"');
    expect(text(signedOut)).not.toContain("Signed in as");
  });
  it("signed in without a paid purchase: says so, with the buy box", () => {
    expect(text(signedIn)).toContain("Signed in as adult@example.test. This account has no membership yet.");
    expect(signedIn.match(/data-buy-box/g)).toHaveLength(1);
    expect(signedIn).not.toContain('href="/sign-in');
  });
  it("only a signed-in adult with the explicit return marker is told no payment is confirmed yet, with no content", () => {
    const confirming = renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email="adult@example.test" returned />);
    expect(text(confirming)).toContain("We haven’t confirmed a payment for this account.");
    expect(confirming).not.toMatch(/href="\/library\//);
    expect(text(renderToStaticMarkup(<LibraryLockedView sales={salesShown()} email={null} returned />))).not.toContain("We haven’t confirmed");
    expect(text(signedIn)).not.toContain("We haven’t confirmed");
  });
  it("uses the membership wording, keeps the boundary line, and shows no member content", () => {
    for (const html of [signedOut, signedIn]) {
      const t = text(html);
      expect(t).toContain("This is part of the household membership.");
      expect(t).toContain(offer.whatItIs);
      expect(t).toMatch(/prevention planning, not emergency help/i);
      expect(t).not.toMatch(/Household System|playbook|age-band|sample/i);
      expect(t).not.toContain("Keepwise"); // The old spelling.
      expect(html).not.toMatch(/href="\/library\//);
      expect(html).not.toContain('href="/sample"');
    }
  });
});
