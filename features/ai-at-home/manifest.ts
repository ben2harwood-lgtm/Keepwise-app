import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW085",
  slug: "ai-at-home",
  title: "AI at home and school",
  audience: ["adult"],
  jobToBeDone: "Choose family AI rules, read a school instruction in context and practise checking what AI can do or say.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Dated primary sources, structured choices and fictional exercises.",
  limitations: ["Use fictional examples. Choices last until the page closes or reloads.", "A school or teacher determines permission for the particular task."],
  sourceIds: ["dfe-ai-education", "ofqual-assessments", "openai-uk-terms", "openai-parent-controls", "openai-privacy-center", "google-gemini-accounts", "google-gemini-supervised", "google-gemini-privacy", "snap-terms", "snap-my-ai", "snap-parent-controls", "ico-data-minimisation", "ofcom-source-checking"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by ai-permission-lab (permissions, copied), the live ai-homework-agreement tool, /library/platforms/ai-chatbots and the Academy.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
