import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { LearningContent } from "../../contracts/learning-content";
import type { Lesson } from "../../contracts/lesson";
import type { Mission } from "../../contracts/mission";
import type { Simulation } from "../../contracts/simulation";
import { academyFolders } from "../../content/_schema/paths.mjs";

export const draftMarker = "ULTS3SYNTHETICDRAFTNOTFORRUNTIME";
export const paidMarker = "ULTS3SYNTHETICMEMBERCONTENT";
export const fixtureFolder = "ult-s3-synthetic-build";

function prose(seed: string, size: number, marker = draftMarker): string {
  const chunks = Array.from({ length: Math.ceil(size / 64) }, (_, index) =>
    createHash("sha256").update(`${seed}:${index}`).digest("hex"));
  return (marker + " " + chunks.join("")).slice(0, size);
}

export function draftContent(id: string): LearningContent {
  return {
    id, version: 1, track: Number(id.split("-")[1]), title: "Fictional exercises", locale: "en-GB",
    variant: "adult", status: "draft", replacement: null, objectiveIds: ["practice"], behaviours: ["Choose an option"],
    prerequisites: [], expectedTime: null, completionMeaning: "An option was selected", ageBands: [],
    applicability: [{ platform: "any", versions: [], locales: ["en-GB"] }], claims: [], selection: null,
    assessments: [], author: "Synthetic author", reviews: [], holds: [], effectiveDate: null,
    riskTier: "routine", requiredReviewRoles: [], reviewBy: null, reviewTrigger: "Instruction changes",
    correctionSummary: null, derivatives: [], dependentAssets: [],
    privacy: { allowedEvents: [], saveAdultProgress: false, localSession: true, deletion: "Clear the session", caching: "none" },
    helpRoutes: [],
  };
}

export function draftLesson(id: string, marker = draftMarker): Lesson {
  const copy = (part: string, size: number) => prose(id + part, size, marker);
  return {
    content: draftContent(id), understand: [copy("understand", 1700)], do: [copy("do", 1100)],
    output: "Fictional output", examples: [{ objectiveId: "practice", example: copy("example", 1200), feedback: "Try again" }],
    activity: copy("activity", 1400), feedback: "Compare your choices", actionId: "practice-task",
    missionId: null, transcript: copy("transcript", 10_000), print: copy("print", 10_000),
  };
}

function draftSimulation(id: string): Simulation {
  return {
    content: draftContent(id), startNodeId: "start", exitNodeIds: ["end"], maxDepth: 2, replay: "allowed", notice: null,
    nodes: [
      { id: "start", prompt: prose(id + "prompt", 1900), outcome: null, feedback: null, assetIds: [],
        choices: ["first", "second", "third"].map((choice) => ({
          id: choice, text: "Choose an option", feedback: prose(id + choice, 1000), nextNodeId: "end",
          rationale: "Compare the given options", kind: "alternative",
        })) },
      { id: "end", prompt: "End of exercise", choices: [], outcome: "completed", feedback: "You reached the end", assetIds: [] },
    ],
  };
}

function draftMission(id: string): Mission {
  return {
    content: draftContent(id), actionId: "practice-task", steps: ["first", "second", "third"].map((step) =>
      ({ id: step, instruction: prose(id + step, 1100), alternative: null })),
    expectedOutput: "Fictional output", safeStop: "End the exercise here", evidence: "read-reflect",
    checkId: null, privacyBoundary: "Use fictional choices",
  };
}

export function publishedFixture(lesson: Lesson, today: string): Lesson {
  return {
    ...lesson,
    content: {
      ...lesson.content, status: "published", effectiveDate: today, reviewBy: today,
      reviews: (["subject", "education"] as const).map((role) => ({
        reviewer: `Synthetic ${role} fixture`, role, scope: "Compiler test only", date: today, outcome: "approved", findings: [],
      })),
    },
  };
}

export function writeFixture(root: string, today: string, includePublished: boolean): number {
  let bytes = 0;
  for (const [type, folder] of Object.entries(academyFolders)) {
    mkdirSync(join(root, folder), { recursive: true });
    // Refuse to clobber an earlier fixture or any edited authoring directory.
    mkdirSync(join(root, folder, fixtureFolder));
    for (let track = 1; track <= 18; track++) {
      const number = String(track).padStart(2, "0");
      const records = type === "lessons"
        ? Array.from({ length: 5 }, (_, index) => draftLesson(`CUR-${number}-L${index + 1}`))
        : type === "sims"
          ? (track <= 12 ? ["A", "B", "C"] : ["A", "B"]).map((id) => draftSimulation(`SIM-${number}-${id}`))
          : ["A", "B"].map((id) => draftMission(`MIS-${number}-${id}`));
      for (const record of records) {
        // The bundle measurement runs beside the real authoring tree. A
        // distinct immutable version avoids collisions with actual drafts.
        const value = { ...record, content: { ...record.content, version: 2_147_483_647 } };
        const output = JSON.stringify(value);
        writeFileSync(join(root, folder, fixtureFolder, `${record.content.id}.json`), output, { flag: "wx" });
        bytes += Buffer.byteLength(output);
      }
    }
  }
  if (includePublished) {
    const marker = publishedFixture(draftLesson("CUR-01-L1", paidMarker), today);
    marker.content.version = 2_147_483_646;
    marker.content.reviewBy = "2099-01-01";
    const file = join(root, academyFolders.lessons, fixtureFolder, "member", "CUR-01-L1.json");
    mkdirSync(dirname(file));
    writeFileSync(file, JSON.stringify(marker), { flag: "wx" });
    // Exercise the real server import in the dry run before a feature owns
    // a customer page. This disposable page is outside the launch list.
    const probePage = join(root, "app/library/ult-s3-bundle-fixture/page.tsx");
    mkdirSync(dirname(probePage));
    writeFileSync(probePage, `import { loadPublishedContent } from "@/content/_schema/server";
export const dynamic = "force-dynamic";
export default async function Page() {
  const result = await loadPublishedContent({ id: "CUR-01-L1", version: 2147483646 },
    { platform: "any", locale: "en-GB", variant: "adult" });
  return <pre>{JSON.stringify(result)}</pre>;
}
`, { flag: "wx" });
  }
  return bytes;
}
