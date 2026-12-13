import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import { servedPath } from "../lib/release";
import type { ComponentProps } from "react";

/**
 * Renders a library MDX body (spec §7.6). GFM enabled for the markdown tables in
 * the content. Internal links (the plan's /library/** deep-links) become client
 * Link navigations; external links open safely in a new tab.
 */

function MdxLink({ href = "", ...props }: ComponentProps<"a">) {
  if (href.startsWith("/")) {
    if (!servedPath(href)) return <>{props.children}</>;
    return <Link href={href} {...props} />;
  }
  return <a href={href} target="_blank" rel="noopener noreferrer" {...props} />;
}

const components = { a: MdxLink };

export function Mdx({ source }: { source: string }) {
  return (
    <div className="doc">
      <MDXRemote
        source={source}
        components={components}
        options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
      />
    </div>
  );
}
