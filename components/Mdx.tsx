import Link from "next/link";
import { compiledMdx } from "../lib/mdx";
import { servedPath } from "../lib/release";
import type { ComponentProps } from "react";
import { Numbers } from "./safety/Dial";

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

// Phone numbers in a guide's text dial (components/safety/Dial.tsx).
const P = ({ children, ...props }: ComponentProps<"p">) => <p {...props}><Numbers>{children}</Numbers></p>;
const Li = ({ children, ...props }: ComponentProps<"li">) => <li {...props}><Numbers>{children}</Numbers></li>;
const Td = ({ children, ...props }: ComponentProps<"td">) => <td {...props}><Numbers>{children}</Numbers></td>;

export const mdxComponents = { a: MdxLink, p: P, li: Li, td: Td };

export function Mdx({ source }: { source: string }) {
  const Content = compiledMdx(source);
  return (
    <div className="doc">
      <Content components={mdxComponents} />
    </div>
  );
}
