import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW312",
  slug: "clean-up-whats-public",
  title: "Clean up what’s public about your family",
  audience: ["adult"],
  jobToBeDone: "Search for what strangers can find about your family, then ask for it to be taken down using ready-made messages.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Official removal pages and UK data protection guidance, read on the date shown. You do the searches yourself.",
  limitations: [
    "You do the searching and the sending. KeepWise never contacts anyone for you.",
    "We can’t see what you find, and we can’t promise that anyone will remove it.",
    "This is general information for UK families, not legal advice.",
  ],
  sourceIds: [
    "pub-google-images-under-18", "pub-google-personal-info", "pub-google-results-about-you", "pub-google-refresh",
    "pub-bing-request", "pub-192", "pub-open-register", "pub-anonymous-registration", "pub-domestic-abuse", "pub-live-fear-free", "pub-ico-erasure", "pub-ico-children-rights", "pub-ico-school-photos",
    "pub-dfe-photos", "pub-facebook-photo", "pub-instagram-parents", "pub-youtube-privacy", "pub-tiktok-privacy", "pub-internet-archive",
  ],
  reviewStatus: "published", // PREVIEW ONLY: never merge
  release: "enabled", // PREVIEW ONLY: never merge
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["digital footprint", "remove photo", "delete from Google", "right to erasure", "192.com", "open register", "school photos", "people search", "delete account", "data broker", "my name online", "old photos"],
} satisfies CapabilityManifest;
