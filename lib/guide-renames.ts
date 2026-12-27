/**
 * Guides whose old address could give away a watched child (Astra roll-11 Q04 J01-1, 27 December 2026). The old
 * address sends the visitor to the new one with a temporary redirect that no browser or shared cache keeps, so the
 * old address isn't stored as a cached answer and the redirect can change later.
 */
export const RENAMED_GUIDES: Readonly<Record<string, string>> = {
  "/guides/nudify-apps": "/guides/ai-photo-apps",
  "/guides/deepfake-of-your-child": "/guides/picture-help",
};

/** The new address for an old guide address, or null. Ignores a trailing slash. */
export function renamedGuide(pathname: string): string | null {
  return RENAMED_GUIDES[pathname.replace(/\/+$/, "")] ?? null;
}
