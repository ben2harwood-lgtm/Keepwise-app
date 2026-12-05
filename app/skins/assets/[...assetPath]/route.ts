import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml; charset=utf-8",
  ".webp": "image/webp",
};

export async function GET(
  _req: Request,
  props: { params: Promise<{ assetPath: string[] }> },
) {
  const params = await props.params;
  const parts = params.assetPath.filter(Boolean);
  if (parts.length === 0 || parts.some((part) => part.includes(".."))) {
    return NextResponse.json({ error: "invalid_asset" }, { status: 400 });
  }

  const assetPath = path.join(
    process.cwd(),
    "brand-design",
    "assets",
    ...parts,
  );

  try {
    const body = await readFile(assetPath);
    return new NextResponse(body, {
      headers: {
        "content-type":
          CONTENT_TYPES[path.extname(assetPath).toLowerCase()] ??
          "application/octet-stream",
        "cache-control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "asset_not_found" }, { status: 404 });
  }
}
