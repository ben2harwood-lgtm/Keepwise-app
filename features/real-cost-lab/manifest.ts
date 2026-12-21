import type { CapabilityManifest } from "../../contracts/capability";
import { cancellationRoutes } from "./sources";

export const manifest = {
  id: "KW120",
  slug: "real-cost-lab",
  title: "Real Cost Lab",
  audience: ["adult"],
  jobToBeDone: "Work out what a pretend purchase could cost and practise keeping track of subscription exits.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Calculations use fictional terms. Cancellation progress is recorded by you.",
  limitations: [
    "The shop is fictional. Following official guidance is a separate step with the company that bills you.",
    "Use fictional details only. The checklist is saved in this browser for your account only and cleared when you sign out. A household download can include it.",
  ],
  sourceIds: Object.values(cancellationRoutes).map((route) => route.id),
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  searchTerms: ["gaming costs", "subscriptions", "free trials", "cancellation"],
} satisfies CapabilityManifest;
