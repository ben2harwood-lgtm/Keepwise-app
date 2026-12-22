import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW115",
  slug: "ai-permission-lab",
  title: "AI agent permission lab",
  audience: ["adult"],
  jobToBeDone: "See what an AI assistant could do with different permissions in a fictional workspace, then check a real assistant’s permission screen.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows authored consequences for three permission choices in one pretend task, then gives a fixed next step for what the adult reports from a real permission screen.",
  limitations: [
    "The outcomes illustrate what permissions allow in this example. Real assistants can behave differently.",
    "The workspace, messages and purchases exist only in the exercise.",
    "The real-permission check cannot see an assistant or its settings. It uses only what you choose from its screen.",
  ],
  sourceIds: ["household-agent-permissions-ncsc"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
