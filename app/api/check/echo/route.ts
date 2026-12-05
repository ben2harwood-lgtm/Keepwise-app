const challengeBytes = 32;

function reply(status: number, body: string | null = null): Response {
  return new Response(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Echo only the fixed-width freshness challenge. The body holds no device or account data. */
export async function POST(request: Request): Promise<Response> {
  const mediaType = request.headers.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "text/plain") return reply(415);
  if (!request.body || new URL(request.url).search) return reply(400);

  const bytes = new Uint8Array(challengeBytes);
  const reader = request.body.getReader();
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.length > challengeBytes) {
        await reader.cancel();
        return reply(413);
      }
      bytes.set(value, received);
      received += value.length;
    }
  } catch {
    return reply(400);
  } finally {
    reader.releaseLock();
  }

  if (received !== challengeBytes) return reply(400);
  const challenge = new TextDecoder().decode(bytes);
  return /^[a-f0-9]{32}$/.test(challenge) ? reply(200, challenge) : reply(400);
}
