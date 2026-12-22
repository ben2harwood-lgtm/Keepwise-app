import { addCompiledMdx, mdxKey } from "../../lib/mdx";
import { compileMdxBody } from "../../scripts/generate-mdx.mjs";

/** Compiles MDX that is not in content/ (an inline example, a household plan) exactly as the build compiles content. */
export async function precompileMdx(...sources: string[]): Promise<void> {
  for (const source of sources) addCompiledMdx({ [mdxKey(source)]: await compileMdxBody(source) });
}
