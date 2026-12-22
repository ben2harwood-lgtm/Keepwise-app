import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW116",
  slug: "ai-memory-planner",
  title: "AI memory and disclosure planner",
  audience: ["adult"],
  jobToBeDone: "Plan separate reviews for the places a service can keep or share information.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Selected evidence labels apply to one manual review task at a time.",
  limitations: ["This planner cannot see your account, observe a provider action or establish what a model retains.","Provider instructions may vary with your account and settings."],
  sourceIds: ["h16-chat-history","h16-chat-memory","h16-chat-instructions","h16-chat-files","h16-chat-links","SRC-14-OPENAI-APPS"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
} satisfies CapabilityManifest;
