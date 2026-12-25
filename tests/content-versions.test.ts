import fs from "node:fs";
import { createHash } from "node:crypto";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import { observeContentVersions } from "../lib/content-versions";
import { affectedAssets, assetCurrentness } from "../lib/derived-assets";
import { allContent } from "../lib/content";
import { allBlocks, selectableBlocks } from "../lib/blocks/registry";
const date = new Date("2026-11-06T12:00:00Z");
// Members' app guides checked in the answer-bank review, 20 Dec 2026 (PR 366).
const UPDATED_2026_12_20 = [
  "content/platforms/instagram.mdx", "content/platforms/tiktok.mdx", "content/platforms/youtube.mdx",
  "content/platforms/discord.mdx", "content/platforms/pinterest-bereal.mdx", "content/platforms/whatsapp.mdx", "content/platforms/broadband-router.mdx",
  "content/platforms/ai-chatbots.mdx", "content/platforms/fortnite.mdx", "content/platforms/school-devices.mdx", "content/platforms/steam.mdx",
];
// Library docs given the dated under-16 social media note (GOV.UK, 8 Dec 2026).
const UPDATED_2026_12_11 = [
  "content/agebands/5-10.mdx", "content/agebands/11-12.mdx", "content/agebands/13-14.mdx", "content/agebands/15-16.mdx", "content/playbooks/age-up-cards.mdx",
];
// Library docs given dated fact corrections (ages, settings and app names, 22 Dec 2026).
const UPDATED_2026_12_22 = [
  "content/platforms/roblox.mdx", "content/platforms/snapchat.mdx", "content/platforms/google-family-link.mdx", "content/platforms/minecraft.mdx",
  "content/platforms/reddit.mdx", "content/platforms/twitch.mdx", "content/platforms/game-consoles.mdx", "content/platforms/apple-screen-time.mdx",
];
const sha = (file: string) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
describe("existing repository version observation without fabricated provenance", () => {
  it("maps the real loader/registry identities, current bytes and unknown historical source pins", () => {
    const result = observeContentVersions(date);
    const mdx = result.sources.filter(s => s.id.startsWith("content/"));
    expect(mdx).toHaveLength(allContent().length);
    expect(mdx).toHaveLength(88); // 51 library docs + 37 public guides (content/guides)
    for (const source of mdx) {
      const raw = fs.readFileSync(source.id, "utf8");
      expect(source.fileHash).toBe(sha(source.id));
      expect(source.bodyHash).toBe(createHash("sha256").update(matter(raw).content).digest("hex"));
      expect(source).toMatchObject({ version: null, review: "unknown", reviewedHash: null, publication: "unknown", eligible: false });
      if (UPDATED_2026_12_22.includes(source.id)) {
        expect(source.declaredUpdatedAt).toBe("2026-12-22");
      } else if (UPDATED_2026_12_20.includes(source.id)) {
        expect(source.declaredUpdatedAt).toBe("2026-12-20");
      } else if (UPDATED_2026_12_11.includes(source.id)) {
        expect(source.declaredUpdatedAt).toBe("2026-12-11");
      } else if (source.id === "content/playbooks/screen-time-sleep.mdx") {
        expect(source.declaredUpdatedAt).toBe("2026-12-03");
      } else if (source.id.startsWith("content/guides/")) {
        expect(source.declaredUpdatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      } else {
        expect(source.declaredUpdatedAt).toMatch(/^2026-06-2[01]$/);
      }
    }
    expect(mdx.filter(source => source.declaredUpdatedAt === "2026-12-03").map(source => source.id).sort()).toEqual([
      "content/playbooks/screen-time-sleep.mdx",
    ]);
    const blocks = result.assets.filter(a => a.id.startsWith("blocks/"));
    expect(blocks).toHaveLength(74);
    for (const block of allBlocks()) {
      const mapped = blocks.find(a => a.id.endsWith(`/${block.id}.mdx`))!;
      expect(mapped).toMatchObject({ version: block.version, fileHash: sha(mapped.id), publication: block.status, reviewedHash: null, review: "unknown" });
      expect(mapped.bodyHash).toBe(createHash("sha256").update(block.body).digest("hex"));
      expect(mapped.dependencies).toEqual(block.sourceFile ? [{ sourceId: block.sourceFile, pin: null }] : []);
      expect(assetCurrentness(mapped, result.sources).state).not.toBe("current");
    }
    expect(blocks.filter(b => b.publication === "published")).toHaveLength(10);
    expect(blocks.filter(b => b.eligible)).toHaveLength(selectableBlocks(date).length);
    expect(blocks.filter(b => b.eligible)).toHaveLength(0);
    expect(blocks.filter(b => b.publication === "published").every(b => b.eligibilityIssues.includes("Publish log missing"))).toBe(true);
  });
  it("reuses real printables/scripts/course bytes and only explicit printable origins", () => {
    const result = observeContentVersions(date);
    const origins = [
      ["27_Platform_QuickRef_Cards_print.html", "27_Platform_QuickRef_Cards.md"],
      ["33_Printable_AgeBand_Cards.html", "32_AgeBand_Cards_and_Weekend_Checklists.md"],
      ["34_Threat_Playbook_Cards_print.html", "34_Threat_Playbook_Cards.md"],
    ];
    for (const [id, sourceId] of origins) {
      const asset = result.assets.find(a => a.id === id)!;
      expect(asset.fileHash).toBe(sha(id));
      expect(asset.dependencies).toEqual([{ sourceId, pin: null }]);
      expect(result.sources.find(s => s.id === sourceId)?.fileHash).toBe(sha(sourceId));
      expect(assetCurrentness(asset, result.sources).state).toBe("unknown");
      expect(affectedAssets(result.assets, result.sources, [sourceId]).map(f => f.assetId)).toEqual([id]);
    }
    for (const id of ["28_Platform_Video_Scripts.md", "29_Masterclass_Scripts.md", "32_AgeBand_Cards_and_Weekend_Checklists.md",
      "51_AI_Readiness_Lab_Curriculum_Spec.md", "52_AI_Readiness_Lab_Lesson_Plans.md", "53_AI_Readiness_Lab_Parent_Workbook.md",
      "55_AI_Readiness_Lab_Complete_Course_Pack.md", "81_AI_Safety_Course_Founding_Pilot_Printable_Pack.html"]) {
      const asset = result.assets.find(a => a.id === id)!;
      expect(asset.fileHash).toBe(sha(id));
      expect(asset.dependencies).toEqual([]);
      expect(assetCurrentness(asset, result.sources).state).toBe("unknown");
    }
    expect(result.assets.some(a => a.id === "APP_README.md" || a.id === "88_AI_Safety_Course_First_Sale_Decision_Log.md")).toBe(false);
    expect(result.assets.every(a => a.reviewedHash === null && a.review === "unknown")).toBe(true);
    expect(observeContentVersions(date)).toEqual(result);
  });
  it("rejects an invalid observation date", () => {
    expect(() => observeContentVersions(new Date("invalid"))).toThrow("Explicit valid observation date");
  });
});
