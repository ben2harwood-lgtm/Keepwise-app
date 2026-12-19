import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { AREAS, getArea } from "../../lib/topics/areas";

const ROOT = join(__dirname, "../..");

describe("topic areas (KW-AG-101)", () => {
  it("has nine areas with unique slugs", () => {
    expect(AREAS).toHaveLength(9);
    expect(new Set(AREAS.map((a) => a.slug)).size).toBe(9);
  });

  it("has a page folder for every area", () => {
    for (const a of AREAS) expect(existsSync(join(ROOT, "app/topics", a.slug, "page.tsx")), a.slug).toBe(true);
  });

  it("finds an area by slug and returns undefined for an unknown one", () => {
    expect(getArea("ai")?.name).toBe("AI");
    expect(getArea("nope")).toBeUndefined();
  });

  it("makes no safety, protection, guarantee or detection claims", () => {
    for (const a of AREAS) {
      const text = [
        a.name, a.line, a.aiAge, a.pillar, ...a.items, ...(a.planned ?? []),
        ...(a.free ?? []).flatMap((f) => [f.label, f.note]),
      ].join(" ");
      expect(text, a.slug).not.toMatch(/\b(safe|safer|protected|guarantee|guaranteed|detects)\b/i);
    }
  });

  it("lists only the review-cleared online harms topics", () => {
    expect(getArea("online-harms")?.items).toEqual(["Cyberbullying", "Online challenges", "Livestreaming", "Doxxing"]);
  });
});

describe("AI-age follow-up", () => {
  const PILLARS = ["Spot the fakes", "Set up right and live well", "Grow up AI-wise and online-wise"];
  const routeExists = (href: string) => {
    const m = /^\/apps\/([a-z0-9-]+)$/.exec(href);
    if (m) return existsSync(join(ROOT, "content/platforms", `${m[1]}.mdx`));
    const guide = /^\/guides\/([a-z0-9-]+)$/.exec(href);
    if (guide) return existsSync(join(ROOT, "app/guides/[slug]/page.tsx")) && existsSync(join(ROOT, "content/guides", `${guide[1]}.mdx`));
    return existsSync(join(ROOT, "app", href.slice(1), "page.tsx"));
  };

  it("gives every area a pillar and an AI-age line with no statistics", () => {
    for (const a of AREAS) {
      expect(PILLARS, a.slug).toContain(a.pillar);
      expect(a.aiAge.length, a.slug).toBeGreaterThan(40);
      expect(a.aiAge, a.slug).not.toMatch(/\d/);
    }
  });

  it("links only items that exist, to public pages that exist", () => {
    for (const a of AREAS) {
      for (const [item, href] of Object.entries(a.links ?? {})) {
        expect(a.items, `${a.slug}: ${item}`).toContain(item);
        expect(routeExists(href), `${a.slug} -> ${href}`).toBe(true);
      }
      for (const f of a.free ?? []) expect(routeExists(f.href), `${a.slug} -> ${f.href}`).toBe(true);
    }
  });

  it("never links into the member library, pricing or checkout", () => {
    const hrefs = AREAS.flatMap((a) => [...Object.values(a.links ?? {}), ...(a.free ?? []).map((f) => f.href)]);
    for (const h of hrefs) expect(h).not.toMatch(/^\/(library|pricing|checkout|account)/);
  });
});
