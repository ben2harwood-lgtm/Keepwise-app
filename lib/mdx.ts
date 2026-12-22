import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ComponentType } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

/**
 * Precompiled MDX bodies, so the server bundle carries no MDX compiler. scripts/generate-mdx.mjs compiles every
 * body the app renders at build time, with the options next-mdx-remote/rsc used at request time, into
 * lib/mdx.generated.json (keyed by the SHA-256 of the body). That file is read from disk at run time, like the MDX
 * files themselves, and each body is evaluated the way next-mdx-remote evaluated it.
 */
export type MdxContent = ComponentType<{ components?: Record<string, unknown> }>;

const COMPILED_FILE = path.join("lib", "mdx.generated.json");
let codes: Record<string, string> | null = null;
const loaded = new Map<string, MdxContent>();

function readCodes(): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), COMPILED_FILE), "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

export function mdxKey(source: string): string {
  return createHash("sha256").update(source, "utf8").digest("hex");
}

function evaluate(code: string): MdxContent {
  // The compiled function body takes the JSX runtime as its first argument and returns { default: MDXContent }.
  return (new Function(code)({ Fragment, jsx, jsxs }) as { default: MdxContent }).default;
}

/** Adds compiled bodies that are not in content/, for tests that render other MDX through <Mdx>. */
export function addCompiledMdx(entries: Record<string, string>): void {
  for (const [key, code] of Object.entries(entries)) loaded.set(key, evaluate(code));
}

export function compiledMdx(source: string): MdxContent {
  const key = mdxKey(source);
  const cached = loaded.get(key);
  if (cached) return cached;
  codes ??= readCodes();
  if (!(key in codes)) codes = readCodes(); // Rebuilt during dev.
  const code = codes[key];
  if (code === undefined) {
    throw new Error("This MDX body was not precompiled. Run node scripts/generate-mdx.mjs (build, dev and test run it).");
  }
  const content = evaluate(code);
  loaded.set(key, content);
  return content;
}
