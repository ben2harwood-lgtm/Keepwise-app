// Types for lib/content.generated.mjs, which scripts/generate-mdx.mjs writes (gitignored).

/** One published content/ MDX file: its path from the repository root, gray-matter's frontmatter and body. */
export interface ContentSource {
  file: string;
  data: Record<string, any>;
  body: string;
}

declare const sources: ContentSource[];
export default sources;
