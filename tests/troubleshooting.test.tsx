import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getPlatform } from "../lib/content";
import PlatformPage from "../app/library/platforms/[slug]/page";

const { guard, lookup, notFound, article } = vi.hoisted(() => ({
  guard: vi.fn<() => Promise<void>>(),
  lookup: vi.fn<typeof getPlatform>(),
  notFound: vi.fn(() => { throw new Error("not found"); }),
  article: vi.fn((_props: { doc: ReturnType<typeof getPlatform>; kicker: string; backLabel: string }) => "Written guide"),
}));

vi.mock("@/lib/guard", () => ({ requireLibraryAccess: guard }));
vi.mock("@/lib/content", () => ({ getPlatform: lookup }));
vi.mock("@/components/ContentArticle", () => ({ ContentArticle: article }));
vi.mock("next/navigation", () => ({ notFound }));

beforeEach(async () => {
  vi.clearAllMocks();
  guard.mockResolvedValue(undefined);
  const { getPlatform: loadPlatform } = await vi.importActual<typeof import("../lib/content")>("../lib/content");
  lookup.mockImplementation(loadPlatform);
});

describe("platform guide screen-difference fallback", () => {
  it.each([
    {
      slug: "apple-screen-time",
      url: "https://support.apple.com/en-gb/108806",
      otherUrl: "https://support.google.com/families/answer/7101025",
      version: "Check the iOS or iPadOS version",
      account: "ask them to check the control",
    },
    {
      slug: "google-family-link",
      url: "https://support.google.com/families/answer/7101025",
      otherUrl: "https://support.apple.com/en-gb/108806",
      version: "Check the Family Link app version",
      account: "ask the school administrator",
    },
  ])("adds actionable native disclosure before the written $slug guide", async ({ slug, url, otherUrl, version, account }) => {
    const html = renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug }) }));

    expect(html).toMatch(/<details><summary[^>]*>My screen looks different<\/summary>/);
    expect(html).toMatch(/<\/details><\/aside>Written guide$/);
    expect(html).toContain(`href="${url}"`);
    expect(html).not.toContain(otherUrl);
    for (const [label, action] of [
      ["Version mismatch", version],
      ["Setting unavailable", "leave it unconfirmed"],
      ["Account type differs", account],
      ["Region differs", "check the local support guidance"],
    ]) {
      expect(html).toMatch(new RegExp(`<dt[^>]*>${label}</dt><dd>[^<]*${action}`));
    }
    expect(html).toContain("We haven’t checked your device or settings.");
    expect(html).not.toMatch(/<(?:form|input|select|textarea)\b/);
    expect(article.mock.calls[0][0]).toEqual({
      doc: getPlatform(slug),
      kicker: "Platform guide",
      backLabel: "Library",
    });
  });

  it("keeps other existing guides on the original rendering path", async () => {
    expect(renderToStaticMarkup(await PlatformPage({ params: Promise.resolve({ slug: "roblox" }) }))).toBe("Written guide");
  });

  it("stops before lookup and notFound when the guard rejects", async () => {
    guard.mockRejectedValueOnce(new Error("access denied"));
    await expect(PlatformPage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toThrow("access denied");
    expect(lookup).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
    expect(article).not.toHaveBeenCalled();
  });

  it("calls notFound after successful access and a missing guide lookup", async () => {
    await expect(PlatformPage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toThrow("not found");
    expect(guard.mock.invocationCallOrder[0]).toBeLessThan(lookup.mock.invocationCallOrder[0]);
    expect(lookup.mock.invocationCallOrder[0]).toBeLessThan(notFound.mock.invocationCallOrder[0]);
    expect(article).not.toHaveBeenCalled();
  });
});
