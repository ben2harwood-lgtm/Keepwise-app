import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW040",
  slug: "privacy-review",
  title: "Review privacy settings",
  audience: ["adult"],
  jobToBeDone: "Work through the privacy and contact settings on your family’s own apps, accounts and devices.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Your checklist records only the steps you mark yourself.",
  limitations: [
    "The checklist cannot inspect settings, find personal information or remove anything.",
    "Device controls and provider access depend on the account, model and software version.",
  ],
  sourceIds: [
    "platform-tiktok", "platform-instagram", "platform-snapchat", "platform-youtube", "platform-discord", "platform-reddit",
    "platform-twitch", "platform-roblox", "platform-minecraft", "platform-fortnite", "platform-steam", "platform-game-consoles",
    "platform-whatsapp", "platform-broadband-router", "first-phone-facts-2026-11-11", "playbook-room-by-room",
    "playbook-privacy-footprint", "household-sharing-google-drive",
  ],
  reviewStatus: "draft",
  release: "dark",
  realInformation: true,
  dependencies: [],
  supportOwner: "Editorial",
  searchTerms: ["privacy settings", "child privacy settings", "contact settings", "location sharing", "who can see this", "sharing a file", "shared folder", "anyone with the link"],
} satisfies CapabilityManifest;
