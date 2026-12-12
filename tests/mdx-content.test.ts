import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";

/**
 * Content-library integrity (spec §7.6). Proves every seeded MDX file:
 *  1) compiles (same GFM pipeline as runtime) — catches MDX syntax errors at CI
 *     time even though the gated pages render dynamically,
 *  2) has valid frontmatter, and
 *  3) uses a slug from the canonical `07` slug table — a mismatch would 404 the
 *     plan's deep-links. Also asserts the full expected set is present (no
 *     missing/extra guides).
 */

const ROOT = process.cwd();
const CONTENT = join(ROOT, "content");

const CANON = {
  platform: [
    "apple-screen-time",
    "google-family-link",
    "snapchat",
    "instagram",
    "tiktok",
    "roblox",
    "discord",
    "whatsapp",
    "fortnite",
    "youtube",
    // Wave 2 (2026-06-21)
    "broadband-router",
    "game-consoles",
    "minecraft",
    "ai-chatbots",
    "reddit",
    "twitch",
    "steam",
    "pinterest-bereal",
    "school-devices",
  ],
  playbook: [
    "sextortion",
    "ai-nudify",
    "grooming",
    "scams-money-muling",
    "ai-companions",
    "cyberbullying",
    "self-harm",
    "pornography",
    "gambling-loot-boxes",
    "sexting-nudes",
    "radicalisation",
    "screen-time-sleep",
    // Wave 2 (2026-06-21)
    "ai-schoolwork",
    "doxxing-swatting",
    "dark-patterns",
    "online-challenges",
    "crypto-finance",
    "parasocial",
  ],
  module: [
    "privacy-footprint",
    "critical-thinking",
    "livestreaming",
    // Wave 2 (2026-06-21)
    "disclosure-scripts",
    "age-up-cards",
    "is-this-normal",
    "room-by-room",
  ],
  ageband: ["5-10", "11-12", "13-14", "15-16", "17-18"],
  conversation: ["conversations"],
  currency: ["whats-changing"],
  // Public free guides (Team 8, 2026-12-07), served at /guides/[slug].
  guide: ["first-iphone", "first-android", "hi-mum-texts", "parcel-texts", "ai-and-schoolwork", "roblox-chat-and-spending", "whatsapp-settings", "snapchat-family-center", "youtube-settings", "ai-chatbots", "broadband-router", "cyberbullying", "discord-family-center", "fortnite-settings", "game-consoles", "growing-up-online", "hacked-account-or-lost-phone", "instagram-teen-accounts", "minecraft-settings", "pinterest-and-bereal", "reddit-for-teens", "school-devices", "screen-time-agreement", "steam-families", "tiktok-family-pairing", "twitch-settings", "what-a-photo-gives-away", "windows-pc", "mac-screen-time", "chromebook", "other-ai-apps", "tablets", "smart-speakers", "smartwatches", "ai-companions", "nudify-apps", "deepfake-of-your-child"],
} as const;

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir)) {
    const f = join(dir, e);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (e.endsWith(".mdx")) out.push(f);
  }
  return out;
}

const files = walk(CONTENT);
const docs = files.map((f) => {
  const { data, content } = matter(readFileSync(f, "utf8"));
  return { file: f, data: data as Record<string, unknown>, body: content };
});

describe("content library is seeded", () => {
  it("found the expected number of MDX files", () => {
    const expected =
      CANON.platform.length +
      CANON.playbook.length +
      CANON.module.length +
      CANON.ageband.length +
      CANON.conversation.length +
      CANON.currency.length +
      CANON.guide.length; // 88 (32 original + 19 Wave 2 + 37 public guides)
    expect(files.length).toBe(expected);
  });
});

describe("every doc has valid frontmatter + a canonical slug", () => {
  for (const d of docs) {
    const name = d.file.replace(ROOT, "");
    it(`valid: ${name}`, () => {
      for (const key of ["title", "type", "slug", "updatedAt"]) {
        expect(d.data[key], `${name} missing ${key}`).toBeTruthy();
      }
      const type = d.data.type as keyof typeof CANON;
      expect(Object.keys(CANON)).toContain(type);
      expect(
        (CANON[type] as readonly string[]).includes(String(d.data.slug)),
        `${name}: slug "${String(d.data.slug)}" not in canonical ${type} set`,
      ).toBe(true);
    });
  }
});

describe("the full canonical set is present (no missing/extra)", () => {
  for (const [type, slugs] of Object.entries(CANON)) {
    it(`all ${type} slugs present`, () => {
      const found = docs
        .filter((d) => d.data.type === type)
        .map((d) => String(d.data.slug))
        .sort();
      expect(found).toEqual([...slugs].sort());
    });
  }
});

describe("every MDX body compiles", () => {
  for (const d of docs) {
    const name = d.file.replace(ROOT, "");
    it(`compiles: ${name}`, async () => {
      await expect(
        compile(d.body, { remarkPlugins: [remarkGfm] }),
      ).resolves.toBeTruthy();
    });
  }
});
