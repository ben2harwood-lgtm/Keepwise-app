import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Mdx, mdxComponents } from "../components/Mdx";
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

  it("refuses a body that was not compiled at build time", () => {
    expect(() => Mdx({ source: "Not in content/." })).toThrow(/not precompiled/);
  });
});
