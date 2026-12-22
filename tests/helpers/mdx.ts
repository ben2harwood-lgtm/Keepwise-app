import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { addCompiledMdx, mdxKey, type MdxContent } from "../../lib/mdx";
import { compileMdxBody } from "../../scripts/generate-mdx.mjs";

/** Compiles MDX that is not in content/ (an inline example, a household plan) exactly as the build compiles content. */
export async function precompileMdx(...sources: string[]): Promise<void> {
  for (const source of sources) {
    // The build writes each body as a function in lib/mdx.generated.mjs. A test evaluates the same code here.
    const code = await compileMdxBody(source);
    const content = (new Function(code)({ Fragment, jsx, jsxs }) as { default: MdxContent }).default;
    addCompiledMdx({ [mdxKey(source)]: content });
  }
}
