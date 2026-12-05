import type { Manifest, ManifestStore } from "@contentauth/c2pa-types";

export const maxCredentialFileBytes = 8 * 1024 * 1024;
const maxInspectionMs = 12_000;

type Outcome = "absent" | "unsupported" | "external" | "unverified" | "checked";
type Details = { origin?: string; signer?: string; edits: string[] };
export type CredentialResult = { outcome: Outcome; details?: Details };
type C2pa = Awaited<ReturnType<typeof import("@contentauth/c2pa-web/inline")["createC2pa"]>>;

type JpegPreview = { outcome: "local"; possibleManifest: boolean } | CredentialResult;
const sources: Record<string, string> = {
  digitalCapture: "Digital capture",
  digitalCreation: "Digital creation",
  trainedAlgorithmicMedia: "Generative media",
  composite: "Composite",
  humanEdits: "Human edits",
};
const edits: Record<string, string> = {
  "c2pa.created": "Created",
  "c2pa.opened": "Opened",
  "c2pa.cropped": "Cropped",
  "c2pa.edited": "Edited",
  "c2pa.resized": "Resized",
  "c2pa.placed": "Placed content",
  "c2pa.color_adjustments": "Colour adjusted",
  "c2pa.filtered": "Filtered",
  "c2pa.converted": "Converted",
  "c2pa.published": "Published",
};

function safeText(value: unknown): string | undefined {
  return typeof value === "string" ? value.replace(/[\p{Cc}\p{Cf}]/gu, "").trim().slice(0, 100) || undefined : undefined;
}
function object(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function manifestDetails(manifest: Manifest): Details {
  const result: Details = {
    signer: safeText(manifest.signature_info?.common_name),
    edits: [],
  };
  const assertions = Array.isArray(manifest.assertions) ? manifest.assertions.slice(0, 50) : [];
  for (const assertion of assertions) {
    if (assertion.label !== "c2pa.actions" && assertion.label !== "c2pa.actions.v2") continue;
    const data = object(assertion.data);
    const actions = data && Array.isArray(data.actions) ? data.actions.slice(0, 25) : [];
    for (const entry of actions) {
      const action = object(entry);
      const label = action && safeText(action.action);
      const sourceType = action && safeText(action.digitalSourceType);
      const id = sourceType?.split("/").at(-1);
      if (id && Object.prototype.hasOwnProperty.call(sources, id)) result.origin ??= sources[id];
      if (label && Object.prototype.hasOwnProperty.call(edits, label) && !result.edits.includes(edits[label])) {
        result.edits.push(edits[label]);
      }
    }
  }
  return result;
}

export function resultForStore(store: ManifestStore): CredentialResult {
  const label = store.active_manifest;
  const manifest = typeof label === "string" && store.manifests && Object.prototype.hasOwnProperty.call(store.manifests, label)
    ? store.manifests[label] : undefined;
  if (!manifest || !object(manifest)) return { outcome: "unverified" };
  const active = store.validation_results?.activeManifest;
  const details = manifestDetails(manifest);
  const localChecks = (store.validation_state === "Valid" || store.validation_state === "Trusted")
    // In the pinned SDK, an untrusted certificate is reported separately even when both local checks pass.
    && (active?.failure ?? []).every(({ code }) => code === "signingCredential.untrusted")
    && active?.success?.some(({ code }) => code === "claimSignature.validated")
    && active.success.some(({ code }) => code === "assertion.dataHash.match");
  return { outcome: localChecks ? "checked" : "unverified", details };
}

/** Inspect only JPEG container headers here. The SDK reads the original bytes in its private worker. */
export function inspectJpegHeader(bytes: Uint8Array): JpegPreview {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return { outcome: "unsupported" };
  if (bytes.length < 4 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) return { outcome: "unverified" };
  let cursor = 2;
  let possibleManifest = false;
  while (cursor < bytes.length - 3) {
    if (bytes[cursor] !== 0xff) return { outcome: "unverified" };
    while (bytes[cursor] === 0xff) cursor += 1;
    const marker = bytes[cursor++];
    const length = (bytes[cursor] << 8) | bytes[cursor + 1];
    if (length < 2 || cursor + length > bytes.length) return { outcome: "unverified" };
    if (marker === 0xda) return { outcome: "local", possibleManifest };
    const payload = bytes.subarray(cursor + 2, cursor + length);
    if (marker === 0xeb && payload[0] === 0x4a && payload[1] === 0x50) possibleManifest = true;
    if (marker === 0xe1) {
      const metadata = new TextDecoder().decode(payload);
      if (metadata.startsWith("http://ns.adobe.com/xmp/extension/")) return { outcome: "external" };
      if (metadata.startsWith("http://ns.adobe.com/xap/1.0/")) {
        const refs = [...metadata.matchAll(/(?:[\w.-]+:)?provenance\s*=\s*["']([^"']*)["']|<(?:[\w.-]+:)?provenance(?:\s[^>]*)?>([^<]*)</gi)];
        if ((/provenance/i.test(metadata) && refs.length === 0)
          || refs.some((ref) => !/^self#jumbf=/.test((ref[1] ?? ref[2]).trim()))) return { outcome: "external" };
      }
    }
    cursor += length;
  }
  return { outcome: "unverified" };
}

export async function checkCredentials(file: Blob, signal: AbortSignal): Promise<CredentialResult> {
  if (file.size === 0 || file.size > maxCredentialFileBytes) return { outcome: "unsupported" };
  let sdk: C2pa | undefined;
  let done = false;
  function dispose() {
    sdk?.dispose();
    sdk = undefined;
  }
  return new Promise((resolve) => {
    function complete(result: CredentialResult) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      try { dispose(); } finally { resolve(result); }
    }
    function cancel() { complete({ outcome: "unverified" }); }
    const timeout = setTimeout(cancel, maxInspectionMs);
    if (signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });

    void (async () => {
      const input = inspectJpegHeader(new Uint8Array(await file.arrayBuffer()));
      if (input.outcome !== "local" || done) {
        if (input.outcome !== "local") complete(input);
        return;
      }
      // The inline SDK and its WASM load only after the adult starts an eligible JPEG check.
      const { Context, Reader, createC2pa } = await import("@contentauth/c2pa-web/inline");
      if (done) return;
      const engine = await createC2pa();
      if (done) {
        engine.dispose();
        return;
      }
      sdk = engine;
      // The 0.17.1 Context JS type has no core section. The local SDK sends toJson()
      // directly to its WASM context. A bounded, empty host list denies SDK resolver access.
      class OfflineContext extends Context {
        override async toJson() {
          const settings = JSON.parse(await super.toJson());
          return JSON.stringify({
            ...settings,
            core: { allowed_network_hosts: [], decode_identity_assertions: false, max_decompressed_manifest_size_in_mb: 4 },
          });
        }
      }
      const context = new OfflineContext({
        verify: { verifyAfterReading: true, verifyTrust: true, verifyTimestampTrust: true, remoteManifestFetch: false, ocspFetch: false },
      }, { maxSizeInBytes: maxCredentialFileBytes }, {
        trustFetch: { fetch: async () => { throw new Error("Trust resource URLs are disabled"); }, maxRetries: 0 },
      });
      const reader = await Reader.fromBlob(engine, "image/jpeg", file, context);
      if (!reader) {
        complete({ outcome: input.possibleManifest ? "unverified" : "absent" });
        return;
      }
      let result: CredentialResult;
      try {
        result = resultForStore(await reader.manifestStore());
      } finally {
        if (!done) await reader.free();
      }
      complete(result);
    })().catch(() => complete({ outcome: "unverified" }));
  });
}
