import { createHash } from "node:crypto";
import type { ComponentType } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import compiled from "./mdx.generated.mjs";

/**
 * Precompiled MDX bodies, so the server bundle carries no MDX compiler and evaluates no code from a string (a
 * Worker refuses that). scripts/generate-mdx.mjs compiles every body the app renders at build time, with the
 * options next-mdx-remote/rsc used at request time, into lib/mdx.generated.mjs: one function per body, keyed by
 * the SHA-256 of the body. Server code only: the module holds member content.
 */
export type MdxContent = ComponentType<{ components?: Record<string, unknown> }>;

const loaded = new Map<string, MdxContent>();

export function mdxKey(source: string): string {
  return createHash("sha256").update(source, "utf8").digest("hex");
}

/** Adds compiled bodies that are not in content/, for tests that render other MDX through <Mdx>. */
export function addCompiledMdx(entries: Record<string, MdxContent>): void {
  for (const [key, content] of Object.entries(entries)) loaded.set(key, content);
}

export function compiledMdx(source: string): MdxContent {
  const key = mdxKey(source);
  const cached = loaded.get(key);
  if (cached) return cached;
  const body = Object.prototype.hasOwnProperty.call(compiled, key) ? compiled[key] : undefined;
  if (body === undefined) {
    throw new Error("This MDX body was not precompiled. Run node scripts/generate-mdx.mjs (build, dev and test run it).");
  }
  // Each compiled body takes the JSX runtime as its first argument and returns { default: MDXContent }.
  const content = body({ Fragment, jsx, jsxs }).default;
  loaded.set(key, content);
  return content;
}
