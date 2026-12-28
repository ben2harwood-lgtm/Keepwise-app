import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Mdx, mdxComponents } from "../components/Mdx";
import { allContent } from "../lib/content";
import { contentTrace } from "../scripts/content/legacy-trace.mjs";
import { collectMdx, generateMdx } from "../scripts/generate-mdx.mjs";

// MDX is compiled at build time (scripts/generate-mdx.mjs). The pages must render exactly what
// next-mdx-remote rendered when it compiled each body at request time.
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("precompiled MDX", () => {
  it("is up to date with content/", async () => {
    expect(await generateMdx({ check: true })).toEqual([]);
  });

  it.each(["", "1"])("renders every body exactly as request-time compilation did (LAUNCH_ALL=%s)", async (launchAll) => {
    vi.stubGlobal("React", React);
    vi.stubEnv("LAUNCH_ALL", launchAll);
    const { bodies } = await collectMdx();
    expect(bodies.length).toBeGreaterThan(80);
    for (const source of bodies) {
      const before = renderToStaticMarkup(
        <div className="doc">
          {await MDXRemote({ source, components: mdxComponents, options: { mdxOptions: { remarkPlugins: [remarkGfm] } } })}
        </div>,
      );
      expect(renderToStaticMarkup(<Mdx source={source} />)).toBe(before);
    }
  }, 60_000);

  it("serves only the published legacy library MDX and the public guides", async () => {
    const published = contentTrace().published.map((file: string) => file.slice(2)).filter((file: string) => file.startsWith("content/"));
    const { docs } = await collectMdx({ check: true });
    const files = docs.map((doc: { file: string }) => doc.file);
    expect(files.filter((file: string) => !file.startsWith("content/guides/")).sort()).toEqual(published.sort());
    expect(files.filter((file: string) => file.startsWith("content/guides/")).length).toBeGreaterThan(30);
    expect(allContent()).toHaveLength(files.length);
  });

  // A Worker has no project files and refuses code built from strings, so the member pages' loaders do neither.
  it.each(["lib/content.ts", "lib/mdx.ts", "lib/guides.ts", "lib/member/content.ts", "features/library-search/index-source.ts",
    "lib/trust/evidence.ts", "app/kw-offline.js/route.ts"])(
    "%s reads no file and builds no code at run time", (file) => {
      expect(readFileSync(file, "utf8")).not.toMatch(/node:fs|from "fs"|new Function|eval\(|process\.cwd\(\)/);
    });

  it("refuses a body that was not compiled at build time", () => {
    expect(() => Mdx({ source: "Not in content/." })).toThrow(/not precompiled/);
  });
});
