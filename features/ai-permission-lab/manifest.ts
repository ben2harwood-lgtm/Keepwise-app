import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW115",
  slug: "ai-permission-lab",
  title: "AI agent permission lab",
  audience: ["adult"],
  jobToBeDone: "See what an AI assistant could do with different permissions in a fictional workspace.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows authored consequences for three permission choices in one pretend task.",
  limitations: [
    "The outcomes illustrate what permissions allow in this example. Real assistants can behave differently.",
    "The workspace, messages and purchases exist only in the exercise.",
  ],
  sourceIds: ["household-agent-permissions-ncsc"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
