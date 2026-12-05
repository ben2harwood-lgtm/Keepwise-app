import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseLearningResult } from "../../../contracts/learning-result";
import type { Mission } from "../../../contracts/mission";
import { parseTaskAction } from "../../../contracts/task";
import { manifest } from "../../../features/academy-missions/manifest";
import { blankProgress, previewRevisitId, readSlice } from "../../../features/academy-missions/state";
import { linkMission, recordMission } from "../../../features/academy/mission/link";
import { preparePreviewMission, previewRevisit } from "../../../features/academy/mission/preview";
import { nextRevisit } from "../../../features/academy/mission/revisit";
import blocked from "../../../features/dns-check/fixtures/blocked.json";
import ordinary from "../../../features/dns-check/fixtures/ordinary.json";
import browserFailure from "../../../features/dns-check/fixtures/browser-failure.json";
import echoUnavailable from "../../../features/dns-check/fixtures/echo-unavailable.json";
import { getMemberSchema, getTools } from "../../../lib/member/content";
import { emptyBackup, parseBackup } from "../../../lib/member/state";

const day = "2026-11-27";
const link = preparePreviewMission(getTools())!;
const { lesson, mission, task, tool } = link;

describe("draft mission bridge", () => {
  it("connects the lesson’s real member tool to the intended household action and stays dark", () => {
    expect(link).toMatchObject({
      lesson: { actionId: "new-app-decision" },
      mission: { actionId: "app-decision" },
      task: { id: "app-decision", content: [{ id: "new-app-decision", version: 1 }] },
      tool: { href: "/library/tools/new-app-decision" },
    });
    expect(preparePreviewMission(getTools().filter(({ id }) => id !== tool.id))).toBeNull();
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW051", slug: "academy-missions", reviewStatus: "draft", release: "dark" });
  });

  it("checks the exact lesson revision, audience and declared action before linking", () => {
    expect(linkMission({ ...lesson, content: { ...lesson.content, version: 2 } }, mission, task, tool)).toBeNull();
    expect(linkMission({ ...lesson, missionId: "MIS-01-B" }, mission, task, tool)).toBeNull();
    expect(linkMission({ ...lesson, actionId: "unrelated" }, mission, task, tool)).toBeNull();
    expect(linkMission(lesson, { ...mission, actionId: "unrelated" }, task, tool)).toBeNull();
    expect(linkMission(lesson, { ...mission, content: { ...mission.content, status: "held" } }, task, tool)).toBeNull();
    expect(linkMission(lesson, { ...mission, content: { ...mission.content, variant: "teen" } }, task, tool)).toBeNull();
    expect(linkMission(lesson, mission, { ...task, state: "unsupported" }, tool)).toBeNull();
    expect(linkMission(lesson, mission, task, { ...tool, id: "../account" })).toBeNull();
  });

  it("labels confirmation by the adult and leaves reflection separate from action completion", () => {
    expect(recordMission(link, { kind: "read-reflect" }, day)).toBeNull();
    expect(recordMission(link, { kind: "adult-confirmed" }, "2026-11-31")).toBeNull();
    const confirmed = recordMission(link, { kind: "adult-confirmed" }, day)!;
    expect(confirmed).toMatchObject({
      text: "Marked complete by you",
      receipt: null,
      task: { state: "marked-complete", outputs: [{ kind: "adult-confirmation" }] },
      learning: { completedOn: day, output: { kind: "local-action", id: task.id } },
    });
    expect(parseLearningResult(confirmed.learning)).toEqual(confirmed.learning);
    expect(parseTaskAction(confirmed.task)).toEqual(confirmed.task);
    const updatedLink = { ...link, task: confirmed.task };
    expect(recordMission(updatedLink, { kind: "adult-confirmed" }, day)).toEqual(confirmed);
    const reflection = linkMission(lesson, { ...mission, evidence: "read-reflect" }, task, tool)!;
    expect(recordMission(reflection, { kind: "read-reflect" }, day)).toMatchObject({
      text: "Reflection marked as done by you",
      receipt: null,
      task: { state: "not-started", outputs: [{ kind: "learning-result" }] },
    });
  });

  it.each([
    ["block-observed", blocked, "observation-recorded"],
    ["expected-block-absent", ordinary, "observation-recorded"],
    ["could-not-verify", echoUnavailable, "needs-recheck"],
  ] as const)("keeps the %s technical receipt intact", (outcome, observation, state) => {
    const checkId = "dns-example";
    const technical: Mission = { ...mission, evidence: "technical-receipt", checkId };
    const receipt = {
      version: 1, id: "current-check", checkId, checkVersion: "1", appVersion: "1", priorAttemptId: "earlier-check",
      adultReported: { target: "this-adult-owned-mac", localAlias: "Example Mac", intendedPreset: "cloudflare-families-malware", networkService: "wi-fi" },
      observation, outcome, reasonCode: "example", testedPath: "mac-system-resolver-ipv4",
      untestedPaths: ["browsers", "ipv6", "other-devices"], environmentChangedSinceRun: false,
      advice: [], sources: [], sourcesChecked: null, reviewStatus: "draft", nextActionId: null,
    };
    const observedTask = {
      ...task, state: "observation-recorded",
      outputs: [{ kind: "evidence-receipt", id: receipt.priorAttemptId }],
    };
    const technicalLink = linkMission(lesson, technical, observedTask, tool)!;
    const returned = { kind: "technical-receipt", actionId: task.id, receipt } as const;
    const recorded = recordMission(technicalLink, returned, day)!;
    expect(recorded).toMatchObject({
      text: "Check result recorded.", learning: null, task: {
        state, outputs: [...observedTask.outputs, { kind: "evidence-receipt", id: receipt.id }],
      },
    });
    expect(recorded.receipt).toBe(receipt);
    const stale = { ...receipt, environmentChangedSinceRun: true };
    expect(recordMission(technicalLink, { ...returned, receipt: stale }, day)?.task.state).toBe("needs-recheck");
    expect(recordMission(technicalLink, { ...returned, receipt: { ...receipt, observation: browserFailure } }, day)).toBeNull();
    expect(recordMission(technicalLink, { ...returned, actionId: "another-action" }, day)).toBeNull();
    expect(recordMission(technicalLink, { ...returned, receipt: { ...receipt, checkId: "wrong-check" } }, day)).toBeNull();
    expect(recordMission(technicalLink, { kind: "adult-confirmed" }, day)).toBeNull();
    expect(recordMission(link, returned, day)).toBeNull();
    expect(recordMission({ ...link, task: technicalLink.task }, { kind: "adult-confirmed" }, day)?.task).toMatchObject({
      state: "observation-recorded", outputs: [
        ...observedTask.outputs, { kind: "adult-confirmation" },
      ],
    });
  });
});

describe("manual revisit and opt-in record", () => {
  it("chooses available practice for the objective and skips previously opened or unsuitable cases", () => {
    const example = previewRevisit!;
    const unrelated = { ...example, content: { ...example.content, objectiveIds: ["other-goal"] } };
    const held = { ...example, content: { ...example.content, status: "held" } };
    const differentLanguage = { ...example, content: { ...example.content, locale: "en-US" } };
    const restricted = { ...example, content: { ...example.content, applicability: [
      { platform: "web", locales: ["en-GB"], versions: ["999"] },
    ] } };
    expect(nextRevisit(mission, [unrelated, held, differentLanguage, restricted], [])).toBeNull();
    expect(nextRevisit(mission, [unrelated, example], [])).toBe(example);
    const newerRevision = { ...example, content: { ...example.content, version: example.content.version + 1 } };
    expect(nextRevisit(mission, [example, newerRevision], [example.content.id])).toBeNull();
  });

  it("keeps only known mission and case versions with a valid date in the S2 backup", () => {
    const schema = { ...getMemberSchema(), sliceReaders: { "academy-missions": readSlice } };
    const blank = emptyBackup(schema);
    expect(blank.member).toMatchObject({ version: 2, slices: {} });
    const progress = { ...blankProgress, completedOn: day, openedCase: previewRevisitId };
    for (const invalid of [
      { ...progress, completedOn: null }, { ...progress, completedOn: "2026-11-31" },
      { ...progress, openedCase: "unknown" }, { ...progress, missionVersion: 2 },
      { ...progress, ageBand: "5-10" }, { ...progress, feedback: "fictional text" },
    ]) {
      expect(readSlice(invalid)).toBeNull();
    }
    const backup = { ...blank, member: { ...blank.member, slices: { "academy-missions": progress } } };
    expect(parseBackup(JSON.parse(JSON.stringify(backup)), schema)).toEqual(backup);
  });
});
