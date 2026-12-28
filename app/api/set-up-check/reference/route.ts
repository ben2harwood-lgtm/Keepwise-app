import { referenceOpen } from "@/features/browser-check/gate";
import { createReferenceCheck } from "@/features/browser-check/logic/reference";

const reference = createReferenceCheck();

/** Browser set-up check: can KeepWise reach Cloudflare's test images right now? No input, nothing stored.
 * Closed (404) while the tool is dark. */
export async function GET(): Promise<Response> {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!referenceOpen()) return new Response(null, { status: 404, headers });
  return Response.json(await reference(), { headers });
}
