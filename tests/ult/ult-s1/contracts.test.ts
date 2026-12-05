import { describe, expect, it } from "vitest";
import { parseAccessGrant, parseEntitlementProjection } from "../../../contracts/access-grant";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseCheckRequest } from "../../../contracts/check-request";
import { parseEvidenceReceipt } from "../../../contracts/evidence-receipt";
import { parseHouseholdStateV2 } from "../../../contracts/household-state";
import { parseLearningResult } from "../../../contracts/learning-result";
import { parseLesson } from "../../../contracts/lesson";
import { parseMission } from "../../../contracts/mission";
import { parseProbeResult, parseProbeResultFile, MAX_PROBE_RESULT_FILE_CHARS } from "../../../contracts/probe-result";
import { parseReleaseEvidence } from "../../../contracts/release-evidence";
import { parseScamAnalysisReceipt, parseScamAnalysisResult } from "../../../contracts/scam-analysis";
import { parseSimulation } from "../../../contracts/simulation";
import { parseSourceRecord } from "../../../contracts/source";
import { parseTaskAction } from "../../../contracts/task";
import { parseWorkflow } from "../../../contracts/workflow";

const DAY = "2026-11-27";
const TIME = "2026-11-27T10:00:00Z";
const END = "2026-11-27T10:00:03.125Z";
const LATER = "2026-12-01T10:00:00Z";
const HASH = "ac".repeat(32);
const applicability = { platform: "macos", versions: ["25A12"], locales: ["en-GB"], region: "GB" };
const sourceRef = { id: "example-source", version: 1 };

const probe = {
  version: 1,
  adapterId: "families-v1",
  adapterVersion: "1",
  method: "mac-system-resolver",
  addressFamily: "ipv4",
  testId: "cloudflare-families-malware",
  osBuild: "25A12",
  startedAt: TIME,
  finishedAt: END,
  environment: "stable",
  cache: "current",
  cachePolicyVersion: "1",
  controls: { dns: "resolved", https: "fresh" },
  resolution: "blocking-signature",
  completion: "completed",
};

const receipt = {
  version: 1,
  id: "fixture-observation",
  checkId: "dns-example",
  checkVersion: "1",
  appVersion: "1",
  priorAttemptId: null,
  adultReported: {
    target: "this-adult-owned-mac",
    localAlias: "Example Mac",
    intendedPreset: "cloudflare-families-malware",
    networkService: "wi-fi",
  },
  observation: probe,
  outcome: "block-observed",
  reasonCode: "fixture-observed",
  testedPath: "mac-system-resolver-ipv4",
  untestedPaths: ["browsers", "ipv6", "other-devices"],
  environmentChangedSinceRun: false,
  advice: [],
  sources: [sourceRef],
  sourcesChecked: DAY,
  reviewStatus: "draft",
  nextActionId: null,
};

const task = {
  id: "fixture-task",
  ownerRole: "adult",
  content: [sourceRef],
  state: "marked-complete",
  dueDate: null,
  reviewDate: DAY,
  outputs: [{ kind: "adult-confirmation", id: "example-confirmation" }],
};

const content = {
  id: "CUR-01-L1",
  version: 1,
  track: 1,
  title: "An example lesson",
  locale: "en-GB",
  variant: "adult",
  status: "draft",
  replacement: null,
  objectiveIds: ["objective-1"],
  behaviours: ["Practise one task."],
  prerequisites: [],
  expectedTime: null,
  completionMeaning: "One practice completed.",
  ageBands: [],
  applicability: [applicability],
  claims: [],
  selection: null,
  assessments: [],
  author: "Example author",
  reviews: [],
  holds: [],
  effectiveDate: null,
  riskTier: "routine",
  requiredReviewRoles: [],
  reviewBy: null,
  reviewTrigger: "When the source changes.",
  correctionSummary: null,
  derivatives: [],
  dependentAssets: [],
  privacy: { allowedEvents: [], saveAdultProgress: true, localSession: false, deletion: "Clear data.", caching: "none" },
  helpRoutes: [],
};

describe("capability and source records", () => {
  it("rejects enabled unpublished capabilities and out-of-range or self-referencing IDs", () => {
    const manifest = {
      id: "KW001", slug: "example-feature", title: "Example fixture", audience: ["adult"],
      jobToBeDone: "Try a bounded action.", applicability: [applicability], mode: "guide",
      requiredPermissions: [], evidenceMethod: "Written guidance", limitations: ["One setup."],
      sourceIds: [sourceRef.id], reviewStatus: "draft", release: "dark", dependencies: [], supportOwner: "Editorial",
    };
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(parseCapabilityManifest({ ...manifest, release: "enabled" })).toBeNull();
    expect(parseCapabilityManifest({ ...manifest, id: "KW137" })).toBeNull();
    expect(parseCapabilityManifest({ ...manifest, dependencies: [manifest.id] })).toBeNull();
    expect(parseCapabilityManifest({ ...manifest, searchTerms: new Array(1) })).toBeNull();
  });

  it("requires a dated supporting section and a genuine structural review record before publication", () => {
    const source = {
      ...sourceRef, status: "draft", claims: ["claim-01"], url: "https://example.org/docs#section",
      supportingSection: "Example section", consulted: DAY, sourceUpdated: null, applicability: [applicability],
      reviewBy: "2026-12-01", review: null, contentHash: HASH, replacement: null, withdrawalReason: null, licence: "Reference",
    };
    expect(parseSourceRecord(source)).toEqual(source);
    expect(parseSourceRecord({ ...source, status: "published" })).toBeNull();
    expect(parseSourceRecord({ ...source, sourceUpdated: "2026-11-31" })).toBeNull();
    expect(parseSourceRecord({ ...source, url: "https://user:secret@example.org" })).toBeNull();
    expect(parseSourceRecord({ ...source, status: "withdrawn" })).toBeNull();
  });
});

describe("local DNS records", () => {
  it("accepts only fixed, bounded read-only check requests", () => {
    const request = {
      version: 1, id: "request-1", adapterId: "families-v1", adapterVersion: "1",
      method: "mac-system-resolver", addressFamily: "ipv4", testId: "cloudflare-families-malware",
      consentedAt: TIME, target: "this-adult-owned-mac", operation: "read-only-fixed-dns-check",
      timeoutMs: 5000, cancelled: false,
    };
    expect(parseCheckRequest(request)).toEqual(request);
    expect(parseCheckRequest({ ...request, hostname: "example.org" })).toBeNull();
    expect(parseCheckRequest({ ...request, target: "other-device" })).toBeNull();
    expect(parseCheckRequest({ ...request, timeoutMs: Infinity })).toBeNull();
  });

  it("accepts scoped normalised output and rejects invalid dates, oversized files and extra diagnostics", () => {
    expect(parseProbeResultFile(JSON.stringify(probe))).toEqual(probe);
    expect(parseProbeResult({ ...probe, startedAt: "2026-11-31T00:00:00Z" })).toBeNull();
    expect(parseProbeResult({ ...probe, finishedAt: "2026-11-27T09:59:59Z" })).toBeNull();
    expect(parseProbeResult({ ...probe, controls: { ...probe.controls, challenge: "private" } })).toBeNull();
    expect(parseProbeResult({ ...probe, networkName: "private" })).toBeNull();
    expect(parseProbeResultFile(" ".repeat(MAX_PROBE_RESULT_FILE_CHARS + 1))).toBeNull();
    expect(parseProbeResultFile("{broken")).toBeNull();
  });

  it.each([
    { environment: "changed" },
    { cache: "unknown" },
    { controls: { dns: "resolved", https: "timeout" } },
    { resolution: "nxdomain" },
    { completion: "cancelled" },
  ])("cannot parse definite evidence from inconclusive observations %o", (changes) => {
    const attempt = { ...receipt, observation: { ...probe, ...changes } };
    expect(parseEvidenceReceipt(attempt)).toBeNull();
    expect(parseEvidenceReceipt({ ...attempt, outcome: "could-not-verify" })).not.toBeNull();
  });

  it("keeps adult report and tested scope distinct", () => {
    expect(parseEvidenceReceipt(receipt)).toEqual(receipt);
    expect(parseEvidenceReceipt({ ...receipt, untestedPaths: ["ipv6", "ipv6", "browsers"] })).toBeNull();
    expect(parseEvidenceReceipt({ ...receipt, providerAttribution: "unverified" })).toBeNull();
    expect(parseEvidenceReceipt({ ...receipt, priorAttemptId: receipt.id })).toBeNull();
  });
});

describe("stored local records", () => {
  it("keeps an adult tick distinct from tested evidence", () => {
    expect(parseTaskAction(task)).toEqual(task);
    expect(parseTaskAction({ ...task, state: "observation-recorded" })).toBeNull();
    expect(parseTaskAction({ ...task, outputs: [{ kind: "evidence-receipt", id: "claim" }] })).toBeNull();
  });

  it("rejects an unknown version, nested child fields and duplicate local identifiers", () => {
    const state = {
      version: 2, ageBands: ["11-12"], devices: [{ id: "fixture", kind: "computer", label: "Example Mac" }],
      adultAppSelections: ["whatsapp"], tasks: [task], reviewDates: [], learning: [], agreements: [], receipts: [],
    };
    expect(parseHouseholdStateV2(state)).toEqual(state);
    expect(parseHouseholdStateV2({ ...state, version: 1 })).toBeNull();
    expect(parseHouseholdStateV2({ ...state, devices: [{ ...state.devices[0], childName: "example" }] })).toBeNull();
    expect(parseHouseholdStateV2({ ...state, devices: [state.devices[0], state.devices[0]] })).toBeNull();
  });

  it("does not convert learning into a technical receipt or carry unstructured feedback", () => {
    const learner = {
      id: "fixture-learning", content: { id: "MIS-01-A", version: 1 }, completedOn: DAY,
      feedback: [{ objectiveId: "objective-1", feedbackId: "feedback-1", response: "uncertain" }],
      practicedBehaviours: [], output: { kind: "rehearsal", id: "fixture-output" },
    };
    expect(parseLearningResult(learner)).toEqual(learner);
    expect(parseLearningResult({ ...learner, output: { kind: "evidence-receipt", id: "claim" } })).toBeNull();
    expect(parseLearningResult({ ...learner, feedback: [{ ...learner.feedback[0], answerText: "example" }] })).toBeNull();
  });
});

describe("in-memory scam results", () => {
  const matches = [{ start: 0, end: 4, ruleId: "example-rule", explanationId: "example-explanation", verificationActionId: "action-1" }];
  const result = {
    runId: "fixture-run", engineVersion: "1", ruleVersion: "1", contentVersion: "1", coverage: "partial",
    state: "requests-to-check", matches, uncertaintyReasons: [], actionIds: ["action-1"], processing: "complete",
  };

  it("rejects spans outside the original text and partial matches after processing fails", () => {
    expect(parseScamAnalysisResult(result, 4)).toEqual(result);
    expect(parseScamAnalysisResult(result, 3)).toBeNull();
    expect(parseScamAnalysisResult({ ...result, processing: "timeout" }, 4)).toBeNull();
    expect(parseScamAnalysisResult({ ...result, message: "local text" }, 4)).toBeNull();
  });

  it("allows only a category-level explicitly saved summary", () => {
    const summary = {
      recordedAt: TIME, engineVersion: "1", ruleVersion: "1", contentVersion: "1", coverage: "partial",
      state: "requests-to-check", categoryIds: ["example-category"], chosenActionId: "action-1",
    };
    expect(parseScamAnalysisReceipt(summary)).toEqual(summary);
    expect(parseScamAnalysisReceipt({ ...summary, matches })).toBeNull();
    expect(parseScamAnalysisReceipt({ ...summary, contentHash: HASH })).toBeNull();
  });
});

describe("education and workflows", () => {
  it("requires an action link and prevents youth lessons from opting into saved adult progress", () => {
    const lesson = {
      content, understand: ["Read the example."], do: ["Choose an approach."], output: "A choice.",
      examples: [{ objectiveId: "objective-1", example: "Example detail.", feedback: "Example feedback." }],
      activity: "Try one step.", feedback: "Read what happened next.", actionId: "action-1", missionId: null,
      transcript: "Full example text.", print: "Print text.",
    };
    expect(parseLesson(lesson)).toEqual(lesson);
    expect(parseLesson({ ...lesson, actionId: null })).toBeNull();
    expect(parseLesson({ ...lesson, content: { ...content, variant: "teen" } })).toBeNull();
    expect(parseLesson({ ...lesson, content: { ...content, status: "published" } })).toBeNull();
  });

  it("requires a named check for a mission whose output is a technical receipt", () => {
    const mission = {
      content: { ...content, id: "MIS-01-A" }, actionId: "action-1", steps: [
        { id: "step-1", instruction: "Try the example.", alternative: null },
      ], expectedOutput: "One local result.", safeStop: "Skip it if unsupported.",
      evidence: "technical-receipt", checkId: "check-1", privacyBoundary: "Keep the result local.",
    };
    expect(parseMission(mission)).toEqual(mission);
    expect(parseMission({ ...mission, checkId: null })).toBeNull();
    expect(parseMission({ ...mission, evidence: "adult-confirmed" })).toBeNull();
  });

  it("requires declared endings and rejects simulation keys that would introduce live operations", () => {
    const start = {
      id: "start", prompt: "Choose a response.", outcome: null, feedback: null, assetIds: [],
      choices: [{ id: "choice", text: "Pause.", feedback: "A useful pause.", nextNodeId: "exit", rationale: "Review first.", kind: "preferred" }],
    };
    const exit = {
      id: "exit", prompt: "Outcome.", outcome: "completed", feedback: "Practice complete.", assetIds: [], choices: [],
    };
    const simulation = {
      content: { ...content, id: "SIM-01-A" }, startNodeId: "start", nodes: [start, exit],
      exitNodeIds: ["exit"], maxDepth: 2, replay: "allowed", notice: null,
    };
    expect(parseSimulation(simulation)).toEqual(simulation);
    expect(parseSimulation({ ...simulation, nodes: [start, { ...exit, url: "https://example.org" }] })).toBeNull();
    expect(parseSimulation({ ...simulation, exitNodeIds: ["start"] })).toBeNull();
  });

  it("rejects cyclic or unreachable workflow steps", () => {
    const start = {
      id: "start", prompt: "Select the case.", choices: [{ id: "pause", label: "Pause", nextStepId: "stop" }],
      guidance: null, completion: null, actionId: null,
    };
    const stop = { id: "stop", prompt: "Pause.", choices: [], guidance: "Pause for an independent check.", completion: "pause", actionId: null };
    const workflow = {
      id: "example-workflow", capabilityId: "KW012", version: 1, title: "Payment request",
      status: "draft", sources: [sourceRef], firstStepId: "start", scope: "A bounded prompt.", steps: [start, stop],
    };
    expect(parseWorkflow(workflow)).toEqual(workflow);
    expect(parseWorkflow({ ...workflow, steps: [start, stop, { ...stop, id: "orphan" }] })).toBeNull();
    expect(parseWorkflow({
      ...workflow,
      steps: [{ ...start, choices: [{ ...start.choices[0], nextStepId: "start" }] }, stop],
    })).toBeNull();
  });
});

describe("reserved access and release records", () => {
  it("uses the existing entitlement projection without authorising user-submitted identities", () => {
    const entitlement = { hasPaidPurchase: true, isCurrent: true, accessEndsAt: null };
    expect(parseEntitlementProjection(entitlement)).toEqual(entitlement);
    expect(parseEntitlementProjection({ ...entitlement, admin: true })).toBeNull();
    expect(parseEntitlementProjection({ ...entitlement, hasPaidPurchase: false })).toBeNull();
    const grant = {
      id: "fixture-grant", issuerAdultId: "fixture-adult-1", recipientAdultId: "fixture-adult-2", resourceIds: ["fixture-resource"],
      expiresAt: LATER, revokedAt: null, audit: { id: "event", date: TIME, event: "issued" },
    };
    expect(parseAccessGrant(grant)).toEqual(grant);
    expect(parseAccessGrant({ ...grant, revokedAt: LATER })).toBeNull();
    expect(parseAccessGrant({ ...grant, expiresAt: TIME })).toBeNull();
  });

  it("does not accept a release claim from an author acting as their checker or without owner approval", () => {
    const release = {
      capabilityId: "KW001", capabilityVersion: 1, sourceCommit: "ac".repeat(20),
      artifactHash: HASH, author: "Example author", independentChecker: "Example checker",
      checks: [{ id: "check-1", kind: "functional", verdict: "passed", artifact: "artifact-1" }],
      reviews: [], limitations: ["One example only."], disableSwitch: "feature-1",
      state: "mechanism-accepted", approval: null,
    };
    expect(parseReleaseEvidence(release)).toEqual(release);
    expect(parseReleaseEvidence({ ...release, independentChecker: "example author" })).toBeNull();
    expect(parseReleaseEvidence({
      ...release, state: "publicly-available", reviews: [
        { reviewer: "Example reviewer", role: "subject", scope: "Fixture only.", date: DAY, outcome: "approved", findings: [] },
      ],
    })).toBeNull();
  });
});
