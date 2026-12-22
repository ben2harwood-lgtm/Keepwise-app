import type { CapabilityManifest } from "../../contracts/capability";
import { brand } from "../../lib/brand";

export const manifest = {
  id: "KW049",
  slug: "lesson-player",
  title: "Academy lesson preview",
  audience: ["adult", "easy-reading-adult", "younger-together", "pre-teen", "teen"],
  jobToBeDone: "Try a fictional lesson in a reading format that suits you.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Presents an authored example and written feedback.",
  limitations: ["This preview contains a sample lesson in UK English."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by the Academy (/library/academy), using features/academy/lesson/player.tsx.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: brand.name,
} satisfies CapabilityManifest;
