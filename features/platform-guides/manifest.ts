import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW043",
  slug: "platform-guides",
  title: "Devices, games and app guides",
  audience: ["adult"],
  jobToBeDone: "Find a guide, compare what you know about two apps, or prepare for a new device or trip.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Dated provider guidance and household choices made on this page.",
  limitations: ["Menu and account coverage varies. The preview has no new device test results.", "Choices and check marks last until the page closes or reloads."],
  sourceIds: ["roblox-uk-age", "roblox-parent-controls", "roblox-chat", "roblox-account", "epic-parent-controls", "epic-cabined", "epic-account", "ncsc-device-updates", "ncsc-device-basics", "ncsc-travel-connections"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by /library/platforms, which renders the same PlatformExplorer.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
