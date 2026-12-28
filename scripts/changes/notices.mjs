#!/usr/bin/env node
/**
 * Family updates: from a checked change to a notice (docs/trust/FAMILY-UPDATES.md). Reads only, writes nothing.
 *
 *   node scripts/changes/notices.mjs              what is live, waiting, due a check or already hidden
 *   node scripts/changes/notices.mjs --draft URL  a starting entry for the official page at URL, with a guess at who it affects
 *
 * The guess comes from the guides that rely on the page. A person or agent still reads the page and writes the words.
 */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url);
const json = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const SOON = 14;

/** Guide "platforms" that aren't an app on the household map. Anything else is tried as an app. */
const PLATFORM_USES = {
  "apple-screen-time": ["device:iphone", "device:ipad", "device:mac"],
  "google-family-link": ["device:android-phone", "device:android-tablet", "device:chromebook"],
  "ai-chatbots": ["ai:chatgpt", "ai:gemini", "ai:copilot", "ai:claude", "ai:meta-ai", "ai:my-ai", "ai:grok", "ai:perplexity"],
  "game-consoles": ["device:playstation", "device:xbox", "device:switch"],
  "school-devices": ["device:school-device"],
  "broadband-router": ["shared:router"],
};
const APP_IDS = new Set(["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit"]);

export function usesFor(platforms) {
  return [...new Set(platforms.flatMap((p) => PLATFORM_USES[p] ?? (APP_IDS.has(p) ? [`app:${p}`] : [])))];
}

/** Where one entry stands today, and what it needs. `published` and `screens` are the page's own answers (lib/changes/published.ts). */
export function status(entry, options) {
  const { state, needs } = standing(entry, options);
  // No open recheck means nothing for a page the watcher couldn't read, or hasn't read yet.
  const unseen = state === "withdrawn" ? [] : entry.sources.filter((s) => !(options.watched ?? (() => true))(s.url)).map((s) => s.url);
  return { state, needs: [needs, unseen.length && `a check by hand, because the watcher hasn't read ${unseen.join(" ")}`].filter(Boolean).join("; ") };
}

function standing(entry, { claims, rechecks, today, published, screens }) {
  const claim = claims.find((c) => c.owner === `KW-CHANGES/${entry.id}`);
  const days = Math.round((Date.parse(entry.reviewBy) - Date.parse(today)) / 86_400_000);
  if (entry.withdrawnOn) return { state: "withdrawn", needs: "" };
  if (entry.hold) return { state: "held", needs: `its hold lifted: ${entry.hold}` };
  if (days < 0) return { state: "hidden", needs: `its review day was ${entry.reviewBy}: check the sources again` };
  if (!entry.reviewedBy || entry.reviewedBy === entry.checkedBy) return { state: "waiting", needs: "a second reader of the sources" };
  if (claim?.status !== "approved") return { state: "waiting", needs: "Ben's approval of the wording" };
  if (!screens) return { state: "waiting", needs: "Ben's approval of the screens (KW-CHANGES/screen)" };
  if (entry.publishedOn > today) return { state: "waiting", needs: `nothing until ${entry.publishedOn}` };
  // The page has the last word: the exact claim, who approved it, its end date, the link and every check in lib/changes.
  if (!published(entry)) return { state: "waiting", needs: "its claim or entry fixed: the page won't show it (words, dates, audience, link, sources or approval)" };
  const needs = [];
  if (entry.sources.some((s) => rechecks.some((r) => r.url === s.url))) needs.push("an official page has changed: check it now");
  if (days <= SOON) needs.push(`a check by ${entry.reviewBy}`);
  return { state: "live", needs: needs.join("; ") };
}

function guidePlatforms(url) {
  const dir = new URL("content/guides/", root);
  return readdirSync(dir).filter((f) => f.endsWith(".mdx")).flatMap((file) => {
    const front = readFileSync(new URL(file, dir), "utf8").split(/^---\s*$/m)[1] ?? "";
    if (!front.includes(`"${url}"`)) return [];
    return JSON.parse(/^platforms:\s*(\[.*\])\s*$/m.exec(front)?.[1] ?? "[]");
  });
}

export function draft(url, { entries, today, platforms }) {
  const last = Math.max(0, ...entries.map(({ id }) => Number(id.slice(4))));
  const uses = usesFor(platforms);
  return {
    id: `CHG-${String(last + 1).padStart(3, "0")}`, kind: "app", state: "changed", date: "", title: "", changed: "", means: "", todo: "",
    affects: { who: "children", ...(uses.length ? { uses } : {}) },
    sources: [{ title: "", url, checkedOn: today }], publishedOn: today, reviewBy: "", checkedBy: "", reviewedBy: "",
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const today = new Date().toISOString().slice(0, 10);
  const { entries } = json("content/changes/log.json");
  const at = process.argv.indexOf("--draft");
  if (at > 0) {
    const url = process.argv[at + 1];
    if (!/^https:\/\//.test(url ?? "")) throw new Error("Give the official page's https address after --draft");
    console.log(JSON.stringify(draft(url, { entries, today, platforms: guidePlatforms(url) }), null, 2));
  } else {
    const { rechecks } = json("content/watch/rechecks.json");
    const { claims } = json("content/claims/register.json");
    const { sources, lastRun } = json("content/watch/state.json");
    const failed = new Set((lastRun?.failures ?? []).map(({ url }) => url));
    const watched = (url) => Boolean(sources[url]) && !failed.has(url);
    // The page's own rules, loaded from its TypeScript.
    const { createServer } = await import("vite");
    const vite = await createServer({ root: fileURLToPath(root), configFile: false, logLevel: "error", server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom" });
    const { publishedChanges, screenApproved } = await vite.ssrLoadModule("/lib/changes/published.ts");
    const published = (entry) => publishedChanges(today, { entries: [entry] }).length === 1;
    for (const entry of entries) {
      const { state, needs } = status(entry, { claims, rechecks, today, watched, published, screens: screenApproved() });
      console.log(`${entry.id}  ${state.padEnd(9)}  ${entry.title}${needs ? `\n         needs ${needs}` : ""}`);
    }
    await vite.close();
    const covered = new Set(entries.flatMap((e) => e.sources.map((s) => s.url)));
    const open = rechecks.filter((r) => !covered.has(r.url));
    if (open.length) console.log(`\nOfficial pages that changed and have no notice (decide whether families need one):\n${open.map((r) => `- ${r.url}`).join("\n")}`);
  }
}
