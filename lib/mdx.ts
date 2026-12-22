import { createHash } from "node:crypto";
import type { ComponentType, ReactNode } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import docs from "./content.generated.mjs";
import others from "./mdx.generated.mjs";
import type { MdxNode } from "./mdx.generated.mjs";

/**
 * Precompiled MDX bodies, so the server bundle carries no MDX compiler and evaluates no code from a string (a
 * Worker refuses that). scripts/generate-mdx.mjs compiles every body the app renders at build time, with the
 * options next-mdx-remote/rsc used at request time, and stores the element tree the compiled code builds as JSON:
 * beside each document's source in lib/content.generated.mjs, and keyed by the SHA-256 of the body in
 * lib/mdx.generated.mjs for bodies with no content/ file. This turns a tree back into the same React elements the
 * compiled code made. Server code only: the modules hold member content.
 */
export type MdxContent = ComponentType<{ components?: Record<string, unknown> }>;
export type { MdxNode };

const loaded = new Map<string, MdxContent>();
let trees: Map<string, MdxNode> | null = null;

export function mdxKey(source: string): string {
  return createHash("sha256").update(source, "utf8").digest("hex");
}

/** Adds compiled bodies that are not in content/, for tests that render other MDX through <Mdx>. */
export function addCompiledMdx(entries: Record<string, MdxNode>): void {
  for (const [key, tree] of Object.entries(entries)) loaded.set(key, mdxContent(tree));
}

function compiledTrees(): Map<string, MdxNode> {
  if (trees) return trees;
  trees = new Map(Object.entries(others));
  for (const doc of docs) trees.set(mdxKey(doc.body), doc.mdx);
  return trees;
}

const own = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

/** One node, as the compiled code built it: jsx for no or one child, jsxs for several. */
function element(node: MdxNode, components: Record<string, unknown>): ReactNode {
  if (typeof node === "string") return node;
  const [name, ...rest] = node;
  const props = rest.length && typeof rest[0] === "object" && !Array.isArray(rest[0]) ? (rest.shift() as Record<string, unknown>) : {};
  // The compiled code's `_components = { p: "p", ...props.components }`: the components prop replaces Markdown
  // elements. An element written as JSX in the MDX ("=" in the tree) is never replaced.
  const type = name === "" ? Fragment : name.startsWith("=") ? name.slice(1) : own(components, name) ? components[name] : name;
  const children = (rest as MdxNode[]).map((child) => element(child, components));
  if (children.length === 0) return jsx(type as never, { ...props });
  if (children.length === 1) return jsx(type as never, { ...props, children: children[0] });
  return jsxs(type as never, { ...props, children });
}

/** The MDXContent component @mdx-js/mdx exports, for one stored tree. */
function mdxContent(tree: MdxNode): MdxContent {
  function MdxBody(props: { components?: Record<string, unknown> }): ReactNode {
    return element(tree, props.components ?? {});
  }
  return function MDXContent(props: { components?: Record<string, unknown> } = {}) {
    const { wrapper: MDXLayout } = (props.components || {}) as { wrapper?: ComponentType<Record<string, unknown>> };
    return MDXLayout ? jsx(MDXLayout, { ...props, children: jsx(MdxBody, { ...props }) }) : MdxBody(props);
  };
}

export function compiledMdx(source: string): MdxContent {
  const key = mdxKey(source);
  const cached = loaded.get(key);
  if (cached) return cached;
  const tree = compiledTrees().get(key);
  if (tree === undefined) {
    throw new Error("This MDX body was not precompiled. Run node scripts/generate-mdx.mjs (build, dev and test run it).");
  }
  const content = mdxContent(tree);
  loaded.set(key, content);
  return content;
}
