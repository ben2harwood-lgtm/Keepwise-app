import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { getCourses, getCourse, getTools, getConversations, getAddedGuides, getMemberSchema, existingToolRoutes } from "../lib/member/content";
import { isLaunchPath } from "../lib/launch";
import { ADDITIONS, FIXES, correctCourse } from "../lib/member/course-fixes";
import { publicCourse } from "../lib/member/sources";
import type { PreparedCourse } from "../lib/member/types";
import { getPlatformCatalogue, catalogueFromGuides } from "../lib/catalogue";
import { byType } from "../lib/content";
import { toolDefaults, toolPrint } from "../lib/member/state";
import { PlatformExplorer, PlatformExplorerView, emptyExplorerFilters, filterPlatformGuides } from "../components/PlatformExplorer";
import { getHouseholdConsultations } from "../lib/member/changes";
import { matchConsultations } from "../lib/member/matching";
import { CONVERSATION_STAGES } from "../components/FirstPhoneWalkthrough";
import { steps } from "../lib/first-phone/facts";
import { lintText } from "../lib/content-lint.mjs";

const catalogue = getPlatformCatalogue();
describe("prepared member content and single catalogue", () => {
  it("preserves all four exact prepared datasets and their source provenance", () => {
    const provenance = JSON.parse(readFileSync("lib/member/data/provenance.json", "utf8"));
    expect(provenance.preparedOn).toBe("2026-11-12");
    for (const [file, record] of Object.entries(provenance.files) as [string, { sourcePath: string; sha256: string }][]) {
      const bytes = readFileSync(`lib/member/data/${file}`);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(record.sha256);
      expect(record.sourcePath).toBe(`${provenance.sourceDirectory}/${file}`);
    }
    expect(JSON.parse(readFileSync("lib/member/data/courses.json", "utf8"))).toHaveLength(16);
  });
  it("exposes only 15 active courses and 45 lessons, including in the client schema", () => {
    const courses = getCourses();
    expect(courses).toHaveLength(15);
    expect(courses.flatMap((course) => course.lessons)).toHaveLength(45);
    expect(getCourse("recognising-pressure-and-manipulation")).toBeUndefined();
    expect(JSON.stringify([courses, getMemberSchema(), catalogue])).not.toMatch(/recognising-pressure-and-manipulation|Recognising Pressure and Manipulation|Name the behaviour/);
    expect(getCourse("../their-first-phone")).toBeUndefined();
    for (const course of courses) expect(getTools().some((tool) => tool.id === course.toolId)).toBe(true);
  });
  it("gives a parent real pages and our own guides, never the drafts a course came from", () => {
    const raw = JSON.parse(readFileSync("lib/member/data/courses.json", "utf8")) as PreparedCourse[];
    for (const course of getCourses()) {
      const prepared = raw.find((item) => item.id === course.id)!.sources;
      // A new web page needs its publisher and date in lib/member/sources.ts before anyone sees it.
      expect(course.sources.map((source) => source.url), course.id).toEqual(expect.arrayContaining(prepared.flatMap(({ url }) => url ?? [])));
      expect(course.sources.length, `${course.id} has no source`).toBeGreaterThan(0);
      for (const source of course.sources) {
        expect(source.publisher).toBeTruthy();
        expect(source.url).toMatch(/^https:\/\//);
        if (source.date) expect(source.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      const guides = prepared.flatMap(({ file }) => file?.startsWith("content/") ? file.replace("content", "/library").replace(".mdx", "") : []);
      expect(course.guides.map((guide) => guide.href), course.id).toEqual(guides.filter((href) => isLaunchPath(href)));
      for (const { href } of course.guides) expect(existsSync(`content${href.replace("/library", "")}.mdx`), href).toBe(true);
    }
    expect(JSON.stringify([getCourses(), getConversations()])).not.toMatch(/\.mdx?\b|_DRAFT/);
    const [first] = getCourses();
    expect(publicCourse({ ...first, id: "not-listed", sources: [{ title: "Unlisted", url: "https://example.org/" }, { title: "Draft", file: "1_Draft.md" }] }))
      .toMatchObject({ sources: [], guides: [] });
  });
  it("shows every correction from the outside check of 26 December, and none of the words it failed", () => {
    const courses = getCourses();
    const text = (id: string, lesson: number, part: "understand" | "do" | "output") => {
      const value = courses.find((course) => course.id === id)!.lessons[lesson][part];
      return typeof value === "string" ? value : value.join("\n");
    };
    for (const { course, lesson, part, old, now } of FIXES) {
      expect(text(course, lesson, part), now).toContain(now);
      expect(JSON.stringify(courses), old).not.toContain(JSON.stringify(old).slice(1, -1));
    }
    for (const { course, lesson, part, text: added } of ADDITIONS) expect(text(course, lesson, part), added).toContain(added);
    // The age limit comes before anything else about companion apps.
    expect(courses.find((course) => course.id === "ai-companions")!.lessons[0].understand[0]).toMatch(/^Many AI companion apps aren’t meant for under-18s/);
  });
  it("stops when a correction no longer finds the words it replaces", () => {
    const raw = (JSON.parse(readFileSync("lib/member/data/courses.json", "utf8")) as PreparedCourse[]).find((course) => course.id === "screen-routines")!;
    expect(() => correctCourse(raw)).not.toThrow();
    expect(() => correctCourse({ ...raw, lessons: raw.lessons.map((lesson) => ({ ...lesson, understand: ["Changed."] })) })).toThrow(/screen-routines lesson 1/);
  });
  it("keeps raw prepared data and server loaders out of every member client import graph", () => {
    const seen = new Set<string>();
    function inspect(file: string) {
      if (seen.has(file)) return;
      seen.add(file);
      expect(file).not.toMatch(/\.json$|member\/content\.ts$|member\/changes\.ts$|lib\/catalogue\.ts$/);
      const source = readFileSync(file, "utf8");
      const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React } }).outputText;
      for (const imported of ts.preProcessFile(js).importedFiles) {
        expect(imported.fileName).not.toMatch(/^node:|\.json$/);
        if (!imported.fileName.startsWith(".")) continue;
        const base = path.resolve(path.dirname(file), imported.fileName);
        const target = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
        expect(target).toBeDefined();
        inspect(target!);
      }
    }
    for (const name of ["MemberCourse", "MemberTool", "MemberPractice", "MemberHousehold", "MemberChanges", "PlatformExplorer"]) {
      inspect(path.resolve(`components/${name}.tsx`));
    }
  });
  it("merges 31 additions with the unchanged 19 entries without collisions", () => {
    expect(catalogue).toHaveLength(50);
    expect(new Set(catalogue.map((item) => item.slug)).size).toBe(50);
    expect(catalogue.slice(0, 19)).toEqual(catalogueFromGuides(byType("platform")));
    for (const guide of getAddedGuides()) {
      const entry = catalogue.find((item) => item.slug === guide.id)!;
      expect(entry.guideHref).toBe(`/library/platforms/${guide.id}`);
      expect(entry.source.sourceConsultedOn).toBe(guide.source.consulted);
      expect(entry.source.providerUrl).toBe(guide.source.url);
      expect(entry.source.declaredUpdatedAt).toBeNull();
      expect(entry.providerMinimumAge.status).toBe("unknown");
    }
  });
  it("searches new and existing guides together, with no second hub search", () => {
    expect(filterPlatformGuides(catalogue, { ...emptyExplorerFilters, query: "Xbox" }).map((item) => item.slug)).toEqual(["game-consoles", "xbox"]);
    expect(filterPlatformGuides(catalogue, { ...emptyExplorerFilters, query: "Minecraft" }).map((item) => item.slug)).toEqual(["minecraft"]);
    const html = renderToStaticMarkup(<PlatformExplorerView catalogue={catalogue} filters={emptyExplorerFilters} onChange={() => {}} />);
    expect(html).toContain("50 of 50 guides match");
    expect(html).toContain("2026-11-12");
    expect(html).toContain("Provider help");
    const hub = renderToStaticMarkup(<PlatformExplorer catalogue={catalogue} />);
    expect(hub).toContain('href="/library/platforms"');
    expect(hub).not.toContain('role="search"');
  });
  it("reuses the integrated plan, pairing-aware setup, and unified print pack", () => {
    const tools = getTools();
    expect(tools).toHaveLength(10);
    expect(tools.filter((tool) => tool.fields)).toHaveLength(7);
    expect(tools.slice(0, 3).map(existingToolRoutes)).toEqual([["/start", "/plan"], ["/library/first-phone"], ["/library/first-phone/pack"]]);
    for (const tool of tools.filter((tool) => tool.fields)) {
      const values = toolDefaults(tool);
      for (const field of tool.fields!) if (field.choices) values[field.key] = field.choices[field.choices.length - 1][0];
      const printed = toolPrint(tool, values).map((section) => section.join(" ")).join(" ");
      expect(printed).not.toMatch(/\{[a-z]+\}/);
      for (const field of tool.fields!) {
        if (field.choices) expect(printed).toContain(field.choices[field.choices.length - 1][1]);
      }
    }
  });
  it("has 30 fictional conversations and exactly 60 prewritten branches", () => {
    expect(getConversations()).toHaveLength(30);
    expect(getConversations().flatMap((item) => item.choices)).toHaveLength(60);
    expect(new Set(getConversations().map((item) => item.id)).size).toBe(30);
  });
  it("keeps importable phone tick keys aligned with the actual walkthrough", () => {
    const keys = [...new Set([
      ...Object.values(steps).flatMap((items) => items.map((step) => `today:${step.id}`)),
      ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((task) => `${stage.id}:${task.id}`)),
    ])];
    expect(getMemberSchema().phoneStepKeys).toEqual(keys);
  });
  it("matches only pinned source consultations for selected devices and apps", () => {
    const consultations = getHouseholdConsultations();
    expect(matchConsultations(consultations, null)).toEqual([]);
    const choices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["roblox"] } as const;
    const matches = matchConsultations(consultations, { ...choices, apps: [...choices.apps] });
    expect(matches.filter((item) => item.id.startsWith("pairing:"))).toHaveLength(1);
    expect(matches.filter((item) => item.app).map((item) => item.app)).toEqual(["roblox"]);
    expect(matches.every((item) => !item.childPhone || item.childPhone === "iphone")).toBe(true);
    for (const item of matches) expect(item.consultedOn).toBe("2026-11-11");
    expect(readFileSync("app/library/whats-changing/page.tsx", "utf8")).not.toMatch(/byType|update-stream|ContentArticle/);
  });
  it("lints the prepared active content that the standard TSX/MDX runner does not scan", () => {
    const text = JSON.stringify([getCourses(), getTools(), getConversations(), getAddedGuides()]);
    expect(lintText(text)).toEqual([]);
  });
});
