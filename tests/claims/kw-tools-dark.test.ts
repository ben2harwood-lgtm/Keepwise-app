/**
 * A tool's own words wait for Ben in rows owned by "KW-tools/<slug>". While any of them is pending, the tool must stay
 * switched off (release "dark"), because its page shows those words without an approval group of its own (for example
 * CLM-3888 in features/link-and-qr/ui/index.tsx).
 */
import { readdirSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";

const pendingOwners = new Set(claims.filter((c) => c.status === "pending-ben" && c.owner.startsWith("KW-tools/")).map((c) => c.owner.slice(9)));
const features = readdirSync("features").filter((dir) => existsSync(`features/${dir}/manifest.ts`));

describe("tools with pending words stay dark", () => {
  it("covers the link tool's pending CLM-3888", () => {
    expect(claims.find((c) => c.id === "CLM-3888")).toMatchObject({ owner: "KW-tools/link-and-qr" });
  });

  it.each(features)("%s: dark while any KW-tools row of its slug is pending", async (dir) => {
    const { manifest } = await import(`../../features/${dir}/manifest.ts`) as { manifest: { slug: string; release: string } };
    if (pendingOwners.has(manifest.slug)) expect(manifest.release, `${manifest.slug} has pending KW-tools rows`).toBe("dark");
  });

  it("finds a manifest for the link tool among those checked", async () => {
    const slugs = await Promise.all(features.map(async (dir) => (await import(`../../features/${dir}/manifest.ts`)).manifest?.slug));
    expect(slugs).toContain("link-and-qr");
    expect(pendingOwners.has("link-and-qr")).toBe(true);
  });
});
