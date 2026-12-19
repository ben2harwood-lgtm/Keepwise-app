import { createReferenceCheck } from "@/features/browser-check/logic/reference";

const reference = createReferenceCheck();

/** Browser set-up check: can KeepWise reach Cloudflare's test images right now? No input, nothing stored. */
export async function GET(): Promise<Response> {
  return Response.json(await reference(), {
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
