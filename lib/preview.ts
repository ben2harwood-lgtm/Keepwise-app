/**
 * Preview site (zero-spend click-around build for Ben, not a release). With KEEPWISE_PREVIEW=1 at build time:
 * every page is served (unpublished ones too), a "Preview" banner sits on every page, robots.txt disallows
 * everything, every response carries `X-Robots-Tag: noindex, nofollow`, and payments are always off
 * (stripeConfig() returns null whatever else is set). Fixed at build time (next.config.mjs `env`), like R0.
 */
export function isPreviewSite(value: string | undefined = process.env.KEEPWISE_PREVIEW): boolean {
  return value?.trim() === "1";
}

export const PREVIEW_ROBOTS_TXT = "User-agent: *\nDisallow: /\n";
export const PREVIEW_ROBOTS_HEADER = "noindex, nofollow, noarchive";
