import type { RequestCheckRelease } from "../../../features/request-check/ui/release";

// Fictional publication metadata for exercising the published-only boundary in tests.
export const fictionalRelease: RequestCheckRelease = {
  rules: {
    status: "published", version: "1.0.0", language: "en",
    rules: [
      {
        id: "fixture-code", version: "1.0.0", status: "published", language: "en", kind: "request",
        patterns: [{ actions: ["send"], objects: ["one-time code"] }],
        adviceVersion: "1.0.0", explanationId: "fixture-code-explanation", actionId: "fixture-code-action",
      },
      {
        id: "fixture-payment", version: "1.0.0", status: "published", language: "en", kind: "request",
        patterns: [{ actions: ["pay", "use"], objects: ["@amount", "new bank details"] }],
        adviceVersion: "1.0.0", explanationId: "fixture-payment-explanation", actionId: "fixture-payment-action",
      },
      {
        id: "fixture-pressure", version: "1.0.0", status: "published", language: "en", kind: "context",
        patterns: [{ actions: ["act now"], objects: [] }],
        adviceVersion: "1.0.0", explanationId: "fixture-pressure-explanation", actionId: "fixture-pressure-action",
      },
    ],
  },
  advice: {
    status: "published", version: "1.0.0",
    blocks: [
      {
        id: "fixture-code-explanation", actionId: "fixture-code-action", version: "1.0.0", status: "published",
        reviewer: { id: "fixture-reviewer", role: "Fictional reviewer" }, reviewedOn: "2020-01-01", expiresOn: null,
        explanation: "This text asks you to share a code.",
        action: "Open the service through a route you already use and check what it needs there.",
      },
      {
        id: "fixture-payment-explanation", actionId: "fixture-payment-action", version: "1.0.0", status: "published",
        reviewer: { id: "fixture-reviewer", role: "Fictional reviewer" }, reviewedOn: "2020-01-01", expiresOn: null,
        explanation: "This text asks you to make a payment or use changed payment details.",
        action: "Start a fresh conversation using the contact details you already have.",
      },
      {
        id: "fixture-pressure-explanation", actionId: "fixture-pressure-action", version: "1.0.0", status: "published",
        reviewer: { id: "fixture-reviewer", role: "Fictional reviewer" }, reviewedOn: "2020-01-01", expiresOn: null,
        explanation: "There is also a time or pressure cue.",
        action: "Start a fresh conversation using the contact details you already have.",
      },
    ],
  },
};
