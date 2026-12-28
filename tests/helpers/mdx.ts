import { addCompiledMdx, mdxKey } from "../../lib/mdx";
import { compileMdxBody, mdxTree } from "../../scripts/generate-mdx.mjs";

/** Compiles MDX that is not in content/ (an inline example, a household plan) exactly as the build compiles content. */
export async function precompileMdx(...sources: string[]): Promise<void> {
  for (const source of sources) {
    // The build stores each body's element tree in the generated modules. A test stores the same tree here.
    addCompiledMdx({ [mdxKey(source)]: mdxTree(await compileMdxBody(source)) });
  }
}
