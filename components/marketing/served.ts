import { shouldServe } from "../../lib/launch";
import { isFreeSitePath, salesShown } from "../../lib/release";

/**
 * A link target only if this deployment serves it: on the launch list (lib/launch.ts, or LAUNCH_ALL), and on the
 * free-only R0 site only the free pages. Marketing pages never point at a page that would 404.
 */
export function servedPath(path: string | undefined, sales: boolean = salesShown()): string | undefined {
  if (!path || !shouldServe(path, process.env.LAUNCH_ALL)) return undefined;
  return sales || isFreeSitePath(path) ? path : undefined;
}
