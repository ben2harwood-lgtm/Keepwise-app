import Link from "next/link";
import { compiledMdx } from "../lib/mdx";
import { servedPath } from "../lib/release";
import type { ComponentProps } from "react";

/**
 * Renders a library MDX body (spec §7.6). GFM enabled for the markdown tables in
 * the content. Bodies are compiled at build time (scripts/generate-mdx.mjs, lib/mdx.ts).
 * Internal links (the plan's /library/** deep-links) become client Link
 * navigations; external links open safely in a new tab.
 */

function MdxLink({ href = "", ...props }: ComponentProps<"a">) {
  if (href.startsWith("/")) {
    if (!servedPath(href)) return <>{props.children}</>;
    return <Link href={href} {...props} />;
  }
  return <a href={href} target="_blank" rel="noopener noreferrer" {...props} />;
}

export const mdxComponents = { a: MdxLink };

export function Mdx({ source }: { source: string }) {
  const Content = compiledMdx(source);
  return (
    <div className="doc">
      <Content components={mdxComponents} />
    </div>
  );
}
