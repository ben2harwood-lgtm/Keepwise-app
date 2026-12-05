import { digest, oneOf, readRecord } from "../../contracts/primitives";

const sampleHeader = "HOUSEHOLD BACKUP DRILL v1";
const sampleVersion = /^HOUSEHOLD BACKUP DRILL v([1-9][0-9]{0,2})\r?\n/;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const maxSampleBytes = 256;
const maxReferenceBytes = 512;
const encoder = new TextEncoder();

export const restoreLocations = {
  "not-provided": "Not provided",
  "external-drive": "External drive",
  "cloud-backup": "Cloud backup",
  "another-device": "Another device",
  other: "Another backup location",
} as const;

export type RestoreLocation = keyof typeof restoreLocations;
export type RestoreOutcome = "match" | "missing" | "wrong-version" | "different" | "oversize" | "unreadable";

interface RestoreReference {
  version: 1;
  sampleId: string;
  sha256: string;
}

export interface RestoreReceipt {
  version: 1;
  check: "sample-file-comparison";
  checkedAt: string;
  sampleId: string;
  referenceSha256: string;
  adultReportedLocation: RestoreLocation;
  outcome: RestoreOutcome;
}

function sampleText(id: string) {
  return `${sampleHeader}\nSample: ${id}\nThis file contains only generated sample text.\n`;
}

async function sha256(bytes: BufferSource) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (part) => part.toString(16).padStart(2, "0")).join("");
}

export async function createRestoreSample() {
  const sampleId = crypto.randomUUID();
  const text = sampleText(sampleId);
  const reference: RestoreReference = { version: 1, sampleId, sha256: await sha256(encoder.encode(text)) };
  return {
    text,
    reference,
    sampleFilename: `household-restore-sample-${sampleId.slice(0, 8)}.txt`,
    referenceFilename: `household-restore-reference-${sampleId.slice(0, 8)}.json`,
  };
}

export async function readRestoreReference(file: Pick<File, "size" | "text">): Promise<RestoreReference | null> {
  if (file.size > maxReferenceBytes) return null;
  try {
    const value = await file.text();
    if (encoder.encode(value).byteLength > maxReferenceBytes) return null;
    return readRecord<RestoreReference>(JSON.parse(value), {
      version: oneOf([1]),
      sampleId: (input) => typeof input === "string" && input.length === 36 && uuidV4.test(input),
      sha256: (input) => digest(input) && input.length === 64,
    });
  } catch {
    return null;
  }
}

async function compareSelectedFile(reference: RestoreReference, file: Pick<File, "size" | "arrayBuffer"> | null): Promise<RestoreOutcome> {
  if (file === null) return "missing";
  if (file.size > maxSampleBytes) return "oversize";

  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return "unreadable";
  }
  if (bytes.byteLength > maxSampleBytes) return "oversize";

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return "different";
  }

  const version = sampleVersion.exec(text)?.[1];
  if (version !== undefined && version !== String(reference.version)) return "wrong-version";
  if (text !== sampleText(reference.sampleId)) return "different";

  try {
    return await sha256(bytes) === reference.sha256.toLowerCase() ? "match" : "different";
  } catch {
    return "unreadable";
  }
}

export async function checkRestoreSample(
  reference: RestoreReference,
  file: Pick<File, "size" | "arrayBuffer"> | null,
  adultReportedLocation: RestoreLocation,
  now?: Date,
): Promise<RestoreReceipt> {
  const outcome = await compareSelectedFile(reference, file);
  return {
    version: 1,
    check: "sample-file-comparison",
    checkedAt: (now ?? new Date()).toISOString(),
    sampleId: reference.sampleId,
    referenceSha256: reference.sha256,
    adultReportedLocation,
    outcome,
  };
}
