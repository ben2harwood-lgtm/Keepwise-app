// Types for lib/content.generated.mjs, which scripts/generate-mdx.mjs writes (gitignored).
import type { MdxNode } from "./mdx.generated.mjs";

/**
 * One published content/ MDX file: its path from the repository root, gray-matter's frontmatter and body, and the
 * body's compiled element tree (lib/mdx.ts).
 */
export interface ContentSource {
  file: string;
  data: Record<string, any>;
  /** A guide's confirmed source-check day (lib/trust/source-review.ts), or absent. */
  checkedOn?: string;
  body: string;
  mdx: MdxNode;
}

declare const sources: ContentSource[];
export default sources;
