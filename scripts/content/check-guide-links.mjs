#!/usr/bin/env node
import { lookup } from "node:dns/promises";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { isPrivateAddress, isWatchableUrl } from "../sources/watch.mjs";

const report = "docs/content/guides-qa-2026-12.md";
const start = "<!-- guide-link-results:start -->";
const end = "<!-- guide-link-results:end -->";

export function parseGuideLinks(mdx, file = "Guide") {
  const { sourceLinks } = matter(mdx).data;
  if (!Array.isArray(sourceLinks) || !sourceLinks.length) throw new Error(`${file} has no sourceLinks`);
  return sourceLinks.map((link) => {
    if (!isWatchableUrl(link?.url)) throw new Error(`${file} has an invalid sourceLinks URL`);
    return link.url;
  });
}

async function check(url) {
  const statuses = [];
  const signal = AbortSignal.timeout(15_000);
  try {
    // Check each destination before following a redirect, as in the source watcher.
    for (let hop = 0; hop <= 5; hop++) {
      if (!isWatchableUrl(url)) return [...statuses, "Skipped destination"];
      const addresses = await lookup(new URL(url).hostname, { all: true });
      if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
        return [...statuses, "Skipped host"];
      }
      const response = await fetch(url, { redirect: "manual", signal });
      statuses.push(response.status);
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (!location || response.status < 300 || response.status >= 400) return statuses;
      url = new URL(location, url).href;
    }
    statuses.push("Redirect limit");
  } catch (error) {
    statuses.push(signal.aborted ? "Timeout" : `Unverified (${error.code ?? error.cause?.code ?? "request failed"})`);
  }
  return statuses;
}

async function main() {
  const audit = readFileSync(report, "utf8");
  const before = audit.indexOf(start);
  const after = audit.indexOf(end);
  if (before < 0 || after <= before) throw new Error(`Missing results markers in ${report}`);

  const guides = readdirSync("content/guides").filter((name) => name.endsWith(".mdx")).sort();
  if (!guides.length) throw new Error("No guides found");
  const sources = new Map();
  for (const file of guides) {
    const mdx = readFileSync(`content/guides/${file}`, "utf8");
    for (const url of parseGuideLinks(mdx, file)) {
      if (!sources.has(url)) sources.set(url, new Set());
      sources.get(url).add(file.slice(0, -4));
    }
  }

  const rows = ["| Checked (UTC) | HTTP status | Guide | Source |", "| --- | --- | --- | --- |"];
  const urls = [...sources.keys()];
  let responded = 0;
  for (let i = 0; i < urls.length; i += 4) {
    const batch = urls.slice(i, i + 4);
    const results = await Promise.all(batch.map(async (url) => {
      const statuses = await check(url);
      if (typeof statuses[0] === "number") responded++;
      const date = new Date().toISOString().slice(0, 10);
      const slugs = [...sources.get(url)].map((slug) => `\`${slug}\``).join(", ");
      return `| ${date} | ${statuses.join(" → ")} | ${slugs} | <${url.replaceAll("|", "%7C")}> |`;
    }));
    rows.push(...results);
  }
  const summary = `Checked ${urls.length} distinct URLs across ${guides.length} guides. Received HTTP responses from ${responded}.`;
  const results = [summary, "", ...rows].join("\n");
  writeFileSync(report, `${audit.slice(0, before + start.length)}\n${results}\n${audit.slice(after)}`);
  console.log(summary);
}

if (fileURLToPath(import.meta.url) === process.argv[1]) await main();
