import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW309",
  slug: "ai-apps-compared",
  title: "AI apps compared for families",
  audience: ["adult"],
  jobToBeDone: "See which AI apps let you link your account to your child’s, limit how it’s used, or get an alert.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Each company’s own terms, help pages and announcements, plus Internet Matters and Common Sense Media where we name them, read on the date shown. We didn’t test the apps.",
  limitations: [
    "We read what each company says. We haven’t tested the apps ourselves.",
    "“None found” means we didn’t find it on the pages we read. The app may still have it.",
    "Schools and workplaces can have their own versions of these apps, with different rules.",
  ],
  sourceIds: [
    "ai-chatgpt-age", "ai-chatgpt-parental-controls", "ai-chatgpt-teens", "ai-family-link-web", "ai-gemini-families", "ai-gemini-school", "ai-gemini-signed-out",
    "ai-google-account-age", "ai-copilot-young-people", "ai-microsoft-agreement", "ai-family-safety-block-apps", "ai-meta-terms",
    "ai-meta-parent-insights", "ai-meta-parent-alerts", "ai-meta-characters", "ai-snapchat-terms", "ai-snapchat-my-ai",
    "ai-character-terms", "ai-character-new-owner", "ai-whatsapp-teens", "ai-whatsapp-managed", "ai-character-reading-mode", "ai-character-under-18", "ai-character-insights", "ai-grok-terms", "ai-grok-faq", "ai-grok-kids-mode", "ai-csm-grok", "ai-csm-chatgpt", "ai-claude-age",
    "ai-common-sense",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["ChatGPT", "Gemini", "Copilot", "Meta AI", "My AI", "Character.AI", "Grok", "Claude", "chatbot", "which AI", "AI companion", "parental controls"],
} satisfies CapabilityManifest;
