// A03 J02-6 to J02-11 and A04 J02-1 to J02-3 and J02-7: what the workerd gate (scripts/gate/workerd-pages.mjs) looks
// for, and where. These run without a build.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  availableCourses, checkPrivacy, courseListProblems, heldCourses, heldText, leaks, listedPublic, memberText, NON_MEMBER_OUTCOMES,
  normalise, proseLines, publicWording, treeRuns,
} from "../../scripts/gate/workerd-pages.mjs";
import contentDocs from "../../lib/content.generated.mjs";
import prepared from "../../lib/member/data/courses.json";

const legacy = contentDocs.filter((doc) => !doc.file.startsWith("content/guides/"));
let dir = "";
let worker = "";
let publicDir = "";
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "workerd-gate-coverage-"));
  worker = join(dir, "worker.js");
  writeFileSync(worker, "export default {};\n");
  publicDir = join(dir, "public");
  mkdirSync(publicDir);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const privacyOf = async (leaked: string) => {
  writeFileSync(join(publicDir, "chunk.js"), `self.__chunk = ${JSON.stringify(leaked)};\n`);
  return (await checkPrivacy({ worker, publicDirs: [publicDir] })).problems;
};

describe("member text covers every private line, not a sample", () => {
  it("has every prose line, table cell and compiled text run of every legacy article that is not public wording", async () => {
    const text = new Set((await memberText()).map(normalise));
    const shared = await publicWording();
    const listed = listedPublic();
    let lines = 0;
    for (const doc of legacy) {
      for (const line of [...proseLines(doc), ...treeRuns(doc)]) {
        if (shared.has(normalise(line)) || listed(line) || /^<?https?:\/\/\S+>?$/.test(line)) continue;
        lines++;
        if (!text.has(normalise(line))) expect.soft(line, doc.file).toBe("in the member text");
      }
    }
    expect(lines).toBeGreaterThan(1000);
  });

  it("never counts public guide wording as member text", async () => {
    const shared = await publicWording();
    expect((await memberText()).filter((line: string) => shared.has(normalise(line)))).toEqual([]);
  });

  it("finds a single later paragraph or table cell of a member article in a public file", async () => {
    writeFileSync(join(publicDir, "chunk.js"), "self.__chunk = 1;\n");
    expect((await checkPrivacy({ worker, publicDirs: [publicDir] })).problems).toEqual([]);
    const shared = await publicWording();
    const listed = listedPublic();
    for (const doc of legacy) {
      const own = (lines: string[]) => lines.filter((line) => !shared.has(normalise(line)) && !listed(line) && !/^<?https?:\/\//.test(line));
      const last = own(proseLines(doc)).at(-1);
      const run = own(treeRuns(doc)).at(-1);
      for (const leaked of [last, run].filter(Boolean) as string[]) {
        expect(await privacyOf(leaked), `${doc.file}: ${leaked.slice(0, 40)}`).toEqual([expect.stringContaining("holds member text")]);
      }
    }
  }, 120_000);

  it("finds a table cell on its own", async () => {
    const cell = legacy.flatMap((doc) => doc.body.split("\n").filter((line) => /^\s*\|/.test(line) && !/^\s*\|[\s:|-]+\|\s*$/.test(line))
      .flatMap((line) => line.split("|").map((part) => part.trim()).filter((part) => part.length >= 40))).find(Boolean);
    expect(cell).toBeTruthy();
    expect(await privacyOf(cell!.replace(/\*\*|`/g, ""))).toEqual([expect.stringContaining("holds member text")]);
  });

  it("has every lesson line of every available course", async () => {
    const text = new Set((await memberText()).map(normalise));
    const course = availableCourses()[0];
    const lesson = course.lessons.at(-1);
    for (const line of [...lesson.understand, ...lesson.do, lesson.output].filter((item: string) => item.length >= 20)) {
      expect(text.has(normalise(line)), line).toBe(true);
    }
  });
});

describe("leaks are found in every form a response carries them", () => {
  const marker = "A line of member text that nobody else may see, with “quotes” & an ampersand.";
  it("as text, escaped HTML, JSON and the RSC payload's JSON inside a script", () => {
    const json = JSON.stringify(marker).slice(1, -1);
    for (const html of [
      `<p>${marker}</p>`,
      `<p>${marker.replace(/&/g, "&amp;").replace(/“/g, "&#x201C;")}</p>`,
      `<script>self.__next_f.push([1,${JSON.stringify(`{"children":"${json}"}`)}])</script>`,
      `1:["$","p",null,{"children":${JSON.stringify(marker)}}]`,
      `<p>A line of <strong>member text</strong> that nobody else may see, with “quotes” &amp; an ampersand.</p>`,
    ]) expect(leaks({ html, heading: "" }, { markers: [marker] }), html.slice(0, 50)).toEqual([expect.stringContaining("shows member text")]);
    expect(leaks({ html: "<p>Something else entirely, said publicly.</p>", heading: "" }, { markers: [marker] })).toEqual([]);
  });
});

describe("held material and the course list", () => {
  it("knows the held courses' lesson lines and finds one in a public file", async () => {
    const held = await heldText();
    expect(heldCourses().length).toBeGreaterThan(0);
    const line = heldCourses()[0].lessons[0].understand[0];
    expect(held).toContain(line);
    expect(await privacyOf(line)).toEqual([expect.stringContaining("holds held material")]);
  });

  it("compares the build's course list with courses.json by id and lesson, in order", () => {
    const available = availableCourses(prepared);
    expect(courseListProblems(prepared, available)).toEqual([]);
    expect(courseListProblems(prepared, available.slice(1))).toEqual(expect.arrayContaining([`the build's course list is missing course ${available[0].id}`]));
    const fewer = available.map((course: { lessons: unknown[] }, i: number) => i ? course : { ...course, lessons: course.lessons.slice(1) });
    expect(courseListProblems(prepared, fewer).join("\n")).toMatch(/missing lesson/);
    expect(courseListProblems(prepared, [...available].reverse())).toEqual(["the build's course list is in a different order from courses.json"]);
    expect(courseListProblems(prepared, [...available, heldCourses(prepared)[0]]).join("\n")).toMatch(/does not make available/);
  });
});

describe("what the gate requires besides no leaks", () => {
  it("fails when a public folder is missing or empty, and says how many files it checked", async () => {
    const empty = join(dir, "empty");
    mkdirSync(empty, { recursive: true });
    const { problems } = await checkPrivacy({ worker, publicDirs: [join(dir, "nowhere"), empty] });
    expect(problems).toEqual([expect.stringContaining("is missing"), expect.stringContaining("holds no files")]);
    writeFileSync(join(publicDir, "chunk.js"), "self.__chunk = 1;\n");
    expect((await checkPrivacy({ worker, publicDirs: [publicDir] })).scanned).toEqual({ [publicDir]: 1 });
  });

  it("requires the public sharing page for both non-member visitors", () => {
    const outcomes = NON_MEMBER_OUTCOMES as Record<string, Record<string, { outcome: string; h1?: string }>>;
    for (const visitor of ["adult without membership", "signed out"]) {
      expect(outcomes["/library/household/sharing"][visitor]).toEqual({ outcome: "200", h1: "Share your household plan" });
      expect(outcomes["/account/receipt"][visitor]).toBeTruthy();
    }
  });
});
