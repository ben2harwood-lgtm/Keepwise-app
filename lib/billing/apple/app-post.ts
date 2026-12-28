const MOST = 65_536;

/** A small JSON object, or null. Apple's longest signed message is well under this size. */
export async function readAppPost(request: Request): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MOST) return null;
  const text = await request.text();
  if (text.length > MOST) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}
