import type { MetadataRoute } from "next";
import { brand } from "../../lib/brand";
import { pwaEnabled } from "../../lib/pwa/config";

export const dynamic = "force-static";

export function GET() {
  if (!pwaEnabled()) return new Response(null, { status: 404 });

  // Share-sheet intake belongs to the native apps only.
  const manifest: MetadataRoute.Manifest = {
    name: brand.name,
    short_name: brand.name,
    display: "standalone",
    scope: "/",
    start_url: "/guides",
    icons: [192, 512].map(size => ({
      src: `/keepwise-${size}.png`, sizes: `${size}x${size}`, type: "image/png",
    })),
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
