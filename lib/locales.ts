import { parseFrontmatter } from "./frontmatter";
import { contentHash } from "./blocks/publish";
import { assetCurrentness, type DerivedAsset, type VersionEvidence } from "./derived-assets";

export const SOURCE_LOCALE = "en";
export const FIXTURE_LOCALE = "und-x-fixture";

export interface LocaleInput {
  /** Current exact UTF-8 MDX and its evidence, supplied together by the caller. */
  source?: { raw: string; evidence: VersionEvidence };
  /** A single candidate, with trusted KW-018 evidence supplied separately from its text. */
  candidate?: { text: string; evidence: DerivedAsset };
}

export function resolveLocale({ source, candidate }: LocaleInput, requested: string) {
  const fallback = {
    lang: SOURCE_LOCALE,
    text: source ? parseFrontmatter(source.raw).content : "",
    notice: "",
  };
  if (!fallback.text.trim()) return { ...fallback, text: "", notice: "Source content is unavailable." };
  if (requested === SOURCE_LOCALE) return fallback;
  fallback.notice = "That language version is unavailable. Showing the original English text.";
  if (requested !== FIXTURE_LOCALE || !source || !candidate || !candidate.text.trim()) return fallback;

  const { evidence: current, raw } = source;
  const { evidence: asset, text } = candidate;
  const [dependency] = asset.dependencies;
  if (asset.id === current.id || asset.dependencies.length !== 1 ||
    dependency.sourceId !== current.id || !dependency.pin ||
    Buffer.from(raw, "utf8").toString("utf8") !== raw || contentHash(raw) !== current.fileHash) return fallback;

  // The reviewed fixture artifact is the UTF-8 JSON tuple, with no trailing newline.
  // Include the binding in the hashed bytes so metadata cannot retarget reviewed text.
  const artifact = JSON.stringify([
    asset.id, asset.version, requested, dependency.sourceId,
    dependency.pin.fileHash, dependency.pin.version, text,
  ]);
  if (contentHash(artifact) !== asset.fileHash) return fallback;

  try {
    if (assetCurrentness(asset, [current]).state !== "current") return fallback;
  } catch {
    // Invalid evidence cannot qualify a candidate for rendering.
    return fallback;
  }
  return { lang: FIXTURE_LOCALE, text, notice: "Synthetic fixture text. This is not an approved translation." };
}
