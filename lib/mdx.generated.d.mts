// Types for lib/mdx.generated.mjs, which scripts/generate-mdx.mjs writes (gitignored).
import type { ComponentType } from "react";

type CompiledBody = (runtime: { Fragment: unknown; jsx: unknown; jsxs: unknown }) => {
  default: ComponentType<{ components?: Record<string, unknown> }>;
};

declare const compiled: Record<string, CompiledBody>;
export default compiled;
