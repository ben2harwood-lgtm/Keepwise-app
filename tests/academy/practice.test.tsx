import { readFileSync, readdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AcademyPage from "../../app/library/academy/page";
import ActivityPage from "../../app/library/academy/[track]/[activity]/page";
import MissionsPage from "../../app/library/academy/missions/page";
import MissionPage from "../../app/library/academy/[track]/missions/[mission]/page";
import PracticePage from "../../app/library/academy/practice/page";
import SimulationPage from "../../app/library/academy/[track]/practice/[sim]/page";
import { SomethingReal } from "../../components/academy/SomethingReal";
import type { LearningContent } from "../../contracts/learning-content";
import { SimulationPlayer } from "../../features/academy/sim/ui/player";
import { prepareSimulation } from "../../features/academy/sim/ui/records";
import { splitEnding, splitPrompt } from "../../features/academy/sim/ui/text";
import { MISSION_FILES, SIMULATION_FILES, readDrafts } from "../../lib/academy/practice-content";
import { DISPLAY, RELATED } from "../../lib/academy/practice-display";
import {
  MISSIONS, PARKED, SIMULATIONS, admitMissions, admitSimulations, byTopic, findItem, forBrowser, isParked, itemPath, openPractice, relatedTo,
} from "../../lib/academy/practice-library";
import { TRACKS, TRACK_IDS } from "../../lib/academy/tracks";
import { lintText } from "../../lib/content-lint.mjs";
import { requireLibraryAccess } from "../../lib/guard";
import { contentTrace } from "../../scripts/content/legacy-trace.mjs";

// Nothing listed as open: LAUNCH_ALL opens the pages here. tests/academy/open.test.tsx covers listed addresses.
vi.mock("../../lib/academy/open.mjs", () => ({ ACADEMY_OPEN: [], academyOpens: () => false }));
vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
const catalogue = vi.hoisted(() => ({ academy: [] as unknown[], sources: [] }));
vi.mock("../../content/_schema/read-catalogue", () => ({ openCatalogue: async () => catalogue }));

beforeEach(() => { vi.stubEnv("LAUNCH_ALL", "1"); vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
afterEach(() => { vi.unstubAllEnvs(); catalogue.academy = []; });

const onDisk = (folder: string) => readdirSync(`content/academy/${folder}`, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".json"))
  .map((file) => ({ file, record: JSON.parse(readFileSync(`content/academy/${folder}/${file}`, "utf8")) as { content: LearningContent } }));
const simFiles = onDisk("sims");
const missionFiles = onDisk("missions");
const out = ({ record: { content } }: (typeof simFiles)[number]) => content.status !== "draft" || content.holds.length > 0
  || content.riskTier === "safeguarding" || isParked(content.id);

const simPage = (sim: string, track = "adults") => SimulationPage({ params: Promise.resolve({ track, sim }) });
const missionPage = (mission: string, track = "adults") => MissionPage({ params: Promise.resolve({ track, mission }) });
const notice = renderToStaticMarkup(<SomethingReal />);

describe("which practice stories and missions are shown", () => {
  it("reads all 50 simulations and 42 missions, and shows every one that is not held or parked", () => {
    expect([simFiles.length, missionFiles.length]).toEqual([50, 42]);
    const kept = (files: typeof simFiles) => files.filter((entry) => !out(entry)).map(({ record }) => record.content.id).sort();
    expect(SIMULATIONS.map(({ id }) => id).sort()).toEqual(kept(simFiles));
    expect(MISSIONS.map(({ id }) => id).sort()).toEqual(kept(missionFiles));
    expect([SIMULATIONS.length, MISSIONS.length]).toEqual([29, 25]);
    // One file for each id, so an address can only ever mean one story.
    expect(new Set([...SIMULATIONS, ...MISSIONS].map(({ id }) => id)).size).toBe(54);
  });

  it("parks each named id in every folder", () => {
    expect([...PARKED].sort()).toEqual(["MIS-05", "MIS-07-A", "MIS-10", "MIS-14-A", "MIS-15-B", "SIM-01-C", "SIM-05", "SIM-06-B", "SIM-07-B", "SIM-10", "SIM-14-A"]);
    const parked = [...simFiles, ...missionFiles].filter(({ record }) => isParked(record.content.id)).map(({ file }) => file).sort();
    expect(parked).toEqual([
      "MIS-05-A.json", "MIS-05-B.json", "MIS-07-A.json", "MIS-10-A.json", "MIS-10-B.json", "MIS-14-A.json", "MIS-15-B.json",
      "SIM-01-C.json", "SIM-05-A.json", "SIM-05-B.json", "SIM-05-C.json", "SIM-06-B.json", "SIM-07-B.json",
      "SIM-10-A.json", "SIM-10-B.json", "SIM-10-C.json", "SIM-14-A.json",
      "adult/MIS-05-A.json", "adult/MIS-05-B.json", "teen/MIS-05-A.json", "teen/MIS-10-B.json",
    ].sort());
    expect(isParked("SIM-14-B")).toBe(false);
  });

  it("never admits or opens a held or parked file, even if one is added to the list", () => {
    for (const { file, record } of simFiles.filter(out)) {
      expect(admitSimulations([record]), file).toEqual([]);
      expect(SIMULATION_FILES, file).not.toContain(file.slice(0, -5));
    }
    for (const { file, record } of missionFiles.filter(out)) {
      expect(admitMissions([record]), file).toEqual([]);
      expect(MISSION_FILES, file).not.toContain(file.slice(0, -5));
    }
  });

  it("shows nothing where the draft files are absent, as in a hosted build", () => {
    const cwd = vi.spyOn(process, "cwd").mockReturnValue("/nowhere");
    expect(readDrafts("sims", SIMULATION_FILES)).toEqual([]);
    expect(readDrafts("missions", MISSION_FILES)).toEqual([]);
    cwd.mockRestore();
    vi.stubEnv("NODE_ENV", "production");
    expect(readDrafts("sims", SIMULATION_FILES)).toEqual([]);
    vi.stubEnv("NODE_ENV", "test");
    expect(contentTrace().excluded).toContain("./content/academy/**");
  });

  it("shows a published record from the catalogue in place of its draft, and only on an open address", async () => {
    const { record } = simFiles.find(({ file }) => file === "SIM-09-A.json")!;
    const published = { ...record, content: { ...record.content, title: "Published title", status: "published", effectiveDate: "2026-12-20", reviewBy: "2027-06-01",
      reviews: ["subject", "education", "accessibility", "publication"].map((role) => ({ reviewer: "Test reviewer", role, scope: "Test", date: "2026-12-20", outcome: "approved", findings: [] })) } };
    catalogue.academy = [published];
    const { simulations, missions } = await openPractice("2027-01-03");
    expect([simulations.length, missions.length]).toEqual([29, 25]);
    expect(findItem(simulations, "8-10", "sim-09-a")!.record.content.title).toBe("Published title");
    // The copy the page sends to the browser plays; a held, withdrawn or safeguarding one does not.
    const copy = forBrowser(findItem(simulations, "8-10", "sim-09-a")!.record);
    expect(prepareSimulation(copy)).not.toBeNull();
    expect(copy.content.reviews).toEqual([]);
    for (const change of [{ status: "withdrawn" }, { status: "in-review" }, { riskTier: "safeguarding" }, { holds: ["Test hold"] }]) {
      expect(prepareSimulation({ ...copy, content: { ...copy.content, ...change } }), JSON.stringify(change)).toBeNull();
    }
    // Past its review date the published copy is not used.
    expect(findItem((await openPractice("2027-06-02")).simulations, "8-10", "sim-09-a")!.record.content.title).not.toBe("Published title");
    vi.stubEnv("LAUNCH_ALL", "");
    expect(await openPractice("2027-01-03")).toEqual({ simulations: [], missions: [] });
  });

  it("drops a shown story as soon as its file is held, withdrawn, moved to safeguarding, replaced or broken", () => {
    const { record } = simFiles.find(({ file }) => file === "SIM-09-A.json")!;
    expect(admitSimulations([record])).toHaveLength(1);
    const changes = [{ holds: ["Review pending."] }, { status: "held" }, { riskTier: "safeguarding" }, { replacement: { id: "SIM-09-B", version: 1 } }, { title: "" }];
    for (const change of changes) expect(admitSimulations([{ ...record, content: { ...record.content, ...change } }])).toEqual([]);
    // Clearing the holds on a parked file is not enough to show it.
    const parked = simFiles.find(({ file }) => file === "SIM-07-B.json")!.record;
    expect(admitSimulations([{ ...parked, content: { ...parked.content, holds: [] } }])).toEqual([]);
  });

  it("gives a 404 for every held or parked id and for near misses", async () => {
    for (const { record } of simFiles.filter(out)) {
      for (const slug of [record.content.id, record.content.id.toLowerCase()]) await expect(simPage(slug), slug).rejects.toThrow(/404/);
    }
    for (const { record } of missionFiles.filter(out)) {
      for (const slug of [record.content.id, record.content.id.toLowerCase()]) await expect(missionPage(slug), slug).rejects.toThrow(/404/);
    }
    for (const slug of ["", "SIM-09-A", "sim-09-a.json", "sim-01-a.pre-teen", "mis-09-a", "__proto__"]) await expect(simPage(slug), slug).rejects.toThrow(/404/);
    for (const slug of ["teen/mis-05-a", "adult", "sim-09-a"]) await expect(missionPage(slug), slug).rejects.toThrow(/404/);
  });

  it("leaves held and parked items out of the indexes and links the rest once", async () => {
    for (const [page, items, files, base] of [
      [await PracticePage(), SIMULATIONS, simFiles, "practice"], [await MissionsPage(), MISSIONS, missionFiles, "missions"],
    ] as const) {
      const html = renderToStaticMarkup(page);
      const cards = [...html.matchAll(new RegExp(`href="(/library/academy/[^/"]+/${base}/([^"]+))"`, "g"))];
      const links = cards.map((match) => match[2]);
      expect(cards.map((match) => match[1]).sort()).toEqual(items.map(({ home, slug }) => itemPath(base, home, slug)).sort());
      for (const { record: { content } } of files.filter(out)) {
        expect(links).not.toContain(content.id.toLowerCase());
        if (!items.some(({ record }) => record.content.title === content.title)) expect(html).not.toContain(content.title);
      }
      expect(html).toContain(notice);
      expect(byTopic(items as never[]).flatMap(({ items: found }) => found)).toHaveLength(items.length);
    }
  });

  it("opens an item only under an age it was written for, and under adults", async () => {
    const band = (track: string) => track === "8-10" ? "5-10" : track;
    for (const [items, page] of [[SIMULATIONS, simPage], [MISSIONS, missionPage]] as const) {
      for (const { slug, home, tracks, record: { content } } of items) {
        for (const track of TRACK_IDS) {
          const fits = track === "adults" || (content.ageBands as readonly string[]).includes(band(track));
          expect((tracks as readonly string[]).includes(track), `${track}/${slug}`).toBe(fits);
          if (fits) expect(renderToStaticMarkup(await page(slug, track))).toContain(notice);
          else await expect(page(slug, track), `${track}/${slug}`).rejects.toThrow(/404/);
        }
        expect(tracks).toContain(home);
        // The addresses before ages were added now reach the lesson page, which knows no such track.
        for (const old of ["practice", "missions"]) {
          await expect(ActivityPage({ params: Promise.resolve({ track: old, activity: slug }) })).rejects.toThrow(/404/);
        }
      }
    }
    for (const track of ["", "practice", "9-10", "__proto__"]) await expect(simPage("sim-09-a", track)).rejects.toThrow(/404/);
  });

  it("asks for library access before showing anything", async () => {
    for (const page of [PracticePage, MissionsPage, () => simPage("sim-09-a"), () => missionPage("mis-09-a"), () => simPage("sim-10-c")]) {
      vi.mocked(requireLibraryAccess).mockRejectedValueOnce(new Error("Denied"));
      await expect(page()).rejects.toThrow("Denied");
    }
  });

  it("keeps the content list out of browser code", () => {
    for (const dir of ["app", "components", "features"]) {
      for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((name) => /\.tsx?$/.test(name))) {
        const source = readFileSync(`${dir}/${file}`, "utf8");
        if (/^["']use client["']/.test(source)) expect(source, file).not.toMatch(/practice-(content|library)/);
      }
    }
  });
});

describe("the pages", () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

  it.each(SIMULATIONS.map((item) => [item.id, item] as const))("%s has its notes, a playable story and every path on paper", async (_, item) => {
    const html = renderToStaticMarkup(await simPage(item.slug));
    expect(html).toContain(notice);
    expect(item.aim).toMatch(/^After this, you can /);
    expect(item.talk.length).toBeGreaterThanOrEqual(2);
    const seen = text(html);
    for (const words of [item.title, item.summary, item.aim, item.ifStuck, ...item.talk, "Discuss together"]) expect(seen).toContain(words);
    for (const node of item.record.nodes) {
      expect(seen).toContain(splitPrompt(node.prompt).story);
      for (const choice of node.choices) { expect(seen).toContain(choice.text); expect(seen).toContain(choice.feedback); }
      if (node.feedback) expect(seen).toContain(splitEnding(node.feedback).result);
    }
    expect(seen.match(/Go to (scene|ending) [1-9]\./g)).toHaveLength(item.record.nodes.flatMap(({ choices }) => choices).length);
    // The browser copy plays, and leaves the editorial record behind.
    const copy = forBrowser(item.record);
    expect(prepareSimulation(copy)).not.toBeNull();
    expect(copy.content).toMatchObject({ author: "KeepWise", claims: [], assessments: [], reviews: [], helpRoutes: [] });
    expect(renderToStaticMarkup(<SimulationPlayer title="Play the story" options={[{ label: "", simulation: copy, together: true }]} />)).not.toContain("unavailable");
  });

  it.each(MISSIONS.map((item) => [item.id, item] as const))("%s has its aim, steps, result, stop and privacy lines", async (_, item) => {
    const html = renderToStaticMarkup(await missionPage(item.slug));
    expect(html).toContain(notice);
    expect(html).not.toMatch(/<button|<input|<textarea|<form/);
    const seen = text(html);
    const { steps, expectedOutput, safeStop, privacyBoundary } = item.record;
    for (const words of [item.title, item.summary, item.aim, item.ifStuck, ...item.talk, expectedOutput, safeStop, privacyBoundary,
      ...steps.flatMap(({ instruction, alternative }) => [instruction, ...(alternative ? [alternative] : [])])]) expect(seen).toContain(words);
  });

  it("uses plain titles and summaries, one for each item shown", () => {
    expect(Object.keys(DISPLAY).sort()).toEqual([...SIMULATIONS, ...MISSIONS].map(({ id }) => id).sort());
    const lines = Object.values(DISPLAY).flatMap(({ title, summary }) => [title, summary]);
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) {
      expect(lintText(line, { filePath: "lib/academy/practice-display.ts", allow: [] }), line).toEqual([]);
      expect(line).not.toMatch(/['"—]|\b(safe|safely|protected|guarantee|coach|detects?|fictional|synthetic|secret)\b/i);
      expect(line.length, line).toBeLessThanOrEqual(110);
    }
  });

  it("draws the printed code as a picture instead of a block of characters", () => {
    const { story, code, recall } = splitPrompt(findItem(SIMULATIONS, "adults", "sim-04-c")!.record.nodes[0].prompt);
    expect(code).toHaveLength(29);
    expect(new Set(code.map((row) => row.length))).toEqual(new Set([29]));
    expect(story + recall).not.toMatch(/[█░]/);
  });
});

describe("links into practice and missions", () => {
  it("offers both from the academy home", async () => {
    const html = renderToStaticMarkup(await AcademyPage());
    expect(html).toContain('href="/library/academy/practice"');
    expect(html).toContain('href="/library/academy/missions"');
  });

  it("keeps the new addresses clear of the age tracks", () => {
    expect(TRACK_IDS as readonly string[]).not.toContain("practice");
    expect(TRACK_IDS as readonly string[]).not.toContain("missions");
  });

  it("maps real activities to items that are shown and fit the age", async () => {
    for (const [key, ids] of Object.entries(RELATED)) {
      const [trackId, activityId] = key.split("/");
      const track = TRACKS.find(({ id }) => id === trackId)!;
      expect(track.activities.map(({ id }) => id), key).toContain(activityId);
      const links = relatedTo(await openPractice(), track.id, activityId);
      expect(links, key).toHaveLength(ids!.length);
      const html = renderToStaticMarkup(await ActivityPage({ params: Promise.resolve({ track: trackId, activity: activityId }) }));
      for (const { href } of links) {
        const slug = href.split("/").pop()!;
        const item = (findItem(SIMULATIONS, track.id, slug) ?? findItem(MISSIONS, track.id, slug))!;
        if (track.id !== "adults") expect(item.record.content.ageBands, key).toContain(track.band);
        expect(html).toContain(`href="${href}"`);
      }
    }
  });
});
