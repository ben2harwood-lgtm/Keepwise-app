/** Local repository flags only. Identity never grants editorial or publication approval. */
export interface VersionEvidence {
  id: string;
  /** SHA-256 of CURRENT complete file bytes, not a derivation-time source pin. */
  fileHash: string | null;
  version: number | null;
  review: "unknown" | "unreviewed" | "rejected" | "reviewed";
  /** Exact bytes covered by the explicit review; no inference from dates or names. */
  reviewedHash: string | null;
  publication: "unknown" | "draft" | "published" | "withdrawn";
  eligible: boolean;
}
export interface SourcePin {
  sourceId: string;
  /** Historical derivation evidence only. Never populate from today's observation. */
  pin: { fileHash: string; version: number | null } | null;
}
export interface DerivedAsset extends VersionEvidence {
  dependencies: readonly SourcePin[];
  downloaded: boolean;
}
export type Currentness = "current" | "stale" | "held" | "unknown";
export interface AssetFlag {
  assetId: string;
  state: Currentness;
  reasons: string[];
  requirement: string;
  remoteRetractable: false;
  downloadedCopyAdvisory: string | null;
}
const hashPattern = /^[a-f0-9]{64}$/;
export function assertIdentity(id: string): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(id) || id.split("/").some(p => p === "." || p === "..")) {
    throw new Error(`Invalid exact identity: ${id}`);
  }
}
function validate(rows: readonly VersionEvidence[]): void {
  const seen = new Set<string>();
  for (const row of rows) {
    assertIdentity(row.id);
    if (seen.has(row.id)) throw new Error(`Duplicate identity: ${row.id}`);
    seen.add(row.id);
    for (const hash of [row.fileHash, row.reviewedHash]) {
      if (hash !== null && !hashPattern.test(hash)) throw new Error(`Invalid hash: ${row.id}`);
    }
    if (row.version !== null && (!Number.isSafeInteger(row.version) || row.version < 1)) {
      throw new Error(`Invalid version: ${row.id}`);
    }
  }
}
function approved(row: VersionEvidence): boolean {
  return row.fileHash !== null && row.review === "reviewed" && row.reviewedHash === row.fileHash &&
    row.publication === "published" && row.eligible === true;
}
function validateAssets(assets: readonly DerivedAsset[]): void {
  validate(assets);
  for (const asset of assets) {
    const seen = new Set<string>();
    for (const dep of asset.dependencies) {
      assertIdentity(dep.sourceId);
      if (seen.has(dep.sourceId)) throw new Error(`Duplicate dependency: ${asset.id}/${dep.sourceId}`);
      seen.add(dep.sourceId);
      if (dep.pin) validate([{ ...asset, id: dep.sourceId, fileHash: dep.pin.fileHash,
        reviewedHash: null, version: dep.pin.version }]);
    }
  }
}
function assess(asset: DerivedAsset, sources: ReadonlyMap<string, VersionEvidence>): AssetFlag {
  const reasons: string[] = [];
  let held = !asset.fileHash || asset.publication === "withdrawn" || asset.review === "rejected";
  let stale = false;
  let unknown = asset.dependencies.length === 0;
  if (!asset.dependencies.length) reasons.push("Historical source identity unknown");
  if (!approved(asset)) reasons.push("Derivative requires exact-byte review and publication eligibility");
  for (const dep of asset.dependencies) {
    const source = sources.get(dep.sourceId);
    if (!source?.fileHash || source.publication === "withdrawn" || source.review === "rejected") {
      held = true;
      reasons.push(`${dep.sourceId}: source missing, withdrawn or rejected`);
    }
    if (!dep.pin) {
      unknown = true;
      reasons.push(`${dep.sourceId}: historical derivation pin unknown`);
    } else if (source?.fileHash && (source.fileHash !== dep.pin.fileHash || source.version !== dep.pin.version)) {
      stale = true;
      reasons.push(`${dep.sourceId}: source revision differs from derivation pin`);
    }
    if (source && !approved(source)) {
      reasons.push(`${dep.sourceId}: source requires exact-byte review and publication eligibility`);
      // Unknown provenance remains unknown even when current bytes happen to match.
      if (dep.pin) held = true;
    }
  }
  const state: Currentness = held ? "held" : stale ? "stale" : unknown ? "unknown" :
    approved(asset) ? "current" : "held";
  return {
    assetId: asset.id, state, reasons: reasons.sort(),
    requirement: state === "current" ? "Identity matches within the supplied review/publication scope; retain its limits" :
      "Recheck named sources and derivative; recover genuine derivation pins or prepare and independently review a replacement before publication",
    remoteRetractable: false,
    downloadedCopyAdvisory: asset.downloaded ?
      "Downloaded copies cannot be remotely retracted; provide a reviewed replacement advisory when authorised" : null,
  };
}
/** No clock, IO, mutation, delivery or transitive graph. Missing sources fail closed. */
export function assetCurrentness(asset: DerivedAsset, sources: readonly VersionEvidence[]): AssetFlag {
  validateAssets([asset]);
  validate(sources);
  return assess(asset, new Map(sources.map(s => [s.id, s])));
}
export function affectedAssets(
  assets: readonly DerivedAsset[], sources: readonly VersionEvidence[], changedSourceIds: readonly string[],
): AssetFlag[] {
  validateAssets(assets);
  validate(sources);
  changedSourceIds.forEach(assertIdentity);
  const changed = new Set(changedSourceIds);
  const byId = new Map(sources.map(s => [s.id, s]));
  return assets.filter(a => a.dependencies.some(d => changed.has(d.sourceId)))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0).map(a => assess(a, byId));
}
/** Candidate must cover the same explicit direct sources. No URL or approval is invented. */
export function replacementFlag(
  original: DerivedAsset, candidate: DerivedAsset | undefined, sources: readonly VersionEvidence[],
): { replacementId: string | null; state: Currentness; requirement: string } {
  validateAssets(candidate ? [original, candidate] : [original]);
  validate(sources);
  if (!candidate) return { replacementId: null, state: "unknown", requirement: "Identify and independently review a replacement" };
  const ids = (a: DerivedAsset) => a.dependencies.map(d => d.sourceId).sort().join("\n");
  if (ids(original) !== ids(candidate)) return { replacementId: candidate.id, state: "held", requirement: "Establish replacement coverage of the same exact sources" };
  const flag = assetCurrentness(candidate, sources);
  return { replacementId: candidate.id, state: flag.state, requirement: flag.requirement };
}
