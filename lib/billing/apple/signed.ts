import { X509Certificate, createHash } from "node:crypto";

/**
 * Reads something Apple has signed (a JWS), or throws. Apple's own library makes the same checks but is too big for our server
 * package, so they are made here with the platform's own cryptography: the certificate chain up to Apple's root, what each
 * certificate is for, its dates, and the signature. A payload is believed only after all of them.
 * What the payload says (which app, which product) is checked by its caller, lib/billing/apple/store.ts.
 */

/** Apple Root CA - G3, SHA-256, as Apple lists it (https://support.apple.com/126047, checked 28 Dec 2026). */
export const APPLE_ROOT = "63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179";
/** Marks a certificate that signs App Store receipts and messages, and the Apple authority that issues them. */
const SIGNS_APP_STORE = "2a864886f76364060b01", ISSUES_FOR_APPLE = "2a864886f76364060201";
const MAX_LENGTH = 32_768, SKEW_MS = 60_000;

export class NotSigned extends Error {
  constructor(why: string) { super(`apple_not_signed: ${why}`); this.name = "NotSigned"; }
}

/** One DER value: its tag, where its contents start and where it ends. */
function der(bytes: Buffer, at: number): { tag: number; start: number; end: number } {
  const tag = bytes[at]; let length = bytes[at + 1]; let start = at + 2;
  if (length > 127) {
    const size = length & 127;
    if (size < 1 || size > 3) throw new NotSigned("certificate");
    length = bytes.readUIntBE(start, size); start += size;
  }
  if (!(start + length <= bytes.length)) throw new NotSigned("certificate");
  return { tag, start, end: start + length };
}
/** The ids of a certificate's extensions, read from the extension list itself. Text elsewhere in it, such as a name, can't stand in for one. */
function extensions(cert: X509Certificate): string[] {
  const bytes = Buffer.from(cert.raw); const found: string[] = [];
  const body = der(bytes, der(bytes, 0).start);
  for (let at = body.start; at < body.end;) {
    const part = der(bytes, at); at = part.end;
    if (part.tag !== 0xa3) continue;
    const list = der(bytes, part.start);
    for (let item = list.start; item < list.end;) {
      const extension = der(bytes, item); const id = der(bytes, extension.start); item = extension.end;
      if (id.tag === 6) found.push(bytes.subarray(id.start, id.end).toString("hex"));
    }
  }
  return found;
}

const json = (part: string): Record<string, unknown> => {
  const value: unknown = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new NotSigned("shape");
  return value as Record<string, unknown>;
};
const inDate = (cert: X509Certificate, at: number) => Date.parse(cert.validFrom) <= at + SKEW_MS && Date.parse(cert.validTo) >= at - SKEW_MS;

export async function readSigned(signed: unknown, { root = APPLE_ROOT, now = Date.now(), dated = "signedDate" } = {}): Promise<Record<string, unknown>> {
  if (typeof signed !== "string" || signed.length > MAX_LENGTH || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(signed)) throw new NotSigned("shape");
  const [head, body, signature] = signed.split(".");
  try {
    const header = json(head); const payload = json(body); const chain = header.x5c;
    if (header.alg !== "ES256" || !Array.isArray(chain) || chain.length !== 3 || !chain.every(c => typeof c === "string")) throw new NotSigned("header");
    const [leaf, issuer, top] = chain.map(c => new X509Certificate(Buffer.from(c, "base64")));
    if (createHash("sha256").update(top.raw).digest("hex") !== root) throw new NotSigned("root");
    const signedAt = payload[dated];
    if (typeof signedAt !== "number" || !Number.isFinite(signedAt) || signedAt > now + 5 * SKEW_MS) throw new NotSigned("date");
    if (!issuer.ca || leaf.ca || issuer.issuer !== top.subject || leaf.issuer !== issuer.subject ||
        !issuer.verify(top.publicKey) || !leaf.verify(issuer.publicKey)) throw new NotSigned("chain");
    if (![leaf, issuer, top].every(cert => inDate(cert, signedAt))) throw new NotSigned("certificate dates");
    if (!extensions(leaf).includes(SIGNS_APP_STORE) || !extensions(issuer).includes(ISSUES_FOR_APPLE)) throw new NotSigned("purpose");
    const key = await crypto.subtle.importKey("jwk", leaf.publicKey.export({ format: "jwk" }) as JsonWebKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, Buffer.from(signature, "base64url"), Buffer.from(`${head}.${body}`))) throw new NotSigned("signature");
    return payload;
  } catch (error) {
    throw error instanceof NotSigned ? error : new NotSigned("unreadable");
  }
}
