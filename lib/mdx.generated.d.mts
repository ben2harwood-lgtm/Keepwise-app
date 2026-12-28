// Types for lib/mdx.generated.mjs, which scripts/generate-mdx.mjs writes (gitignored).

/**
 * A compiled MDX node: text, or an element's name ("=" first for an element written as JSX in the MDX), then its
 * props if it has any, then its children. A fragment is named "".
 */
export type MdxNode = string | [string, ...unknown[]];

/** The compiled bodies with no content/ file, keyed by the SHA-256 of the body. */
declare const compiled: Record<string, MdxNode>;
export default compiled;
