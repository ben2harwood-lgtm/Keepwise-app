/**
 * G3-SYNC cryptography (docs/sync/G3-SYNC-DESIGN.md §3). WebCrypto only; runs in the browser and in tests.
 *
 * - Device keys: ECDH P-256. The private key is made non-extractable and never leaves the device.
 * - Household key: 32 random bytes per epoch, used as AES-256-GCM. Only ever stored wrapped.
 * - Wrapping: ephemeral-static ECDH → HKDF-SHA-256 → AES-256-GCM over the raw household key.
 * - Records: JSON padded to a fixed size, AES-256-GCM, additional data binds household, epoch and version.
 *
 * The server only ever sees public keys, wrapped keys and ciphertext.
 */

export const RECORD_BYTES = 24 * 1024;
const KEY_BYTES = 32;
const IV_BYTES = 12;
const SALT_BYTES = 32;
const SPKI_P256_BYTES = 91;

const subtle = () => {
  const value = globalThis.crypto?.subtle;
  if (!value) throw new Error("crypto_unavailable");
  return value;
};
const random = (length: number) => globalThis.crypto.getRandomValues(new Uint8Array(length));
const utf8 = (text: string) => new TextEncoder().encode(text);
const bytes = (value: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(value);

/* ---------- Strict base64 (standard alphabet, padded) ---------- */

const B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
export function toBase64(data: Uint8Array): string {
  let text = "";
  for (let index = 0; index < data.length; index += 0x8000) text += String.fromCharCode(...data.subarray(index, index + 0x8000));
  return btoa(text);
}
export function fromBase64(text: unknown, expectedLength?: number): Uint8Array<ArrayBuffer> | null {
  if (typeof text !== "string" || !B64.test(text)) return null;
  let decoded: string;
  try { decoded = atob(text); } catch { return null; }
  const out = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) out[index] = decoded.charCodeAt(index);
  if (expectedLength !== undefined && out.length !== expectedLength) return null;
  // Reject non-canonical encodings so one value has one spelling.
  return toBase64(out) === text ? out : null;
}

/** Additional data and HKDF info: a JSON array, so no two field lists can encode to the same bytes. */
const context = (...parts: (string | number)[]) => utf8(JSON.stringify(parts));

/* ---------- Device keys ---------- */

export interface DeviceKeys { privateKey: CryptoKey; publicKey: string }
const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;

export async function makeDeviceKeys(): Promise<DeviceKeys> {
  const pair = await subtle().generateKey(ECDH, false, ["deriveBits"]) as CryptoKeyPair;
  const spki = new Uint8Array(await subtle().exportKey("spki", pair.publicKey));
  return { privateKey: pair.privateKey, publicKey: toBase64(spki) };
}
async function importPublic(publicKey: string): Promise<CryptoKey> {
  const spki = fromBase64(publicKey, SPKI_P256_BYTES);
  if (!spki) throw new Error("invalid_public_key");
  return subtle().importKey("spki", spki, ECDH, false, []);
}
export function isPublicKey(value: unknown): value is string {
  return fromBase64(value, SPKI_P256_BYTES) !== null;
}

/* ---------- Household key ---------- */

/** Raw household key bytes. Callers wrap them at once and then drop them (see `forget`). */
export function makeHouseholdKey(): Uint8Array<ArrayBuffer> { return random(KEY_BYTES); }
export function forget(raw: Uint8Array): void { raw.fill(0); }
export function importHouseholdKey(raw: Uint8Array): Promise<CryptoKey> {
  if (raw.length !== KEY_BYTES) throw new Error("invalid_key");
  return subtle().importKey("raw", bytes(raw), "AES-GCM", false, ["encrypt", "decrypt"]);
}

export interface WrapContext { household: string; device: string; epoch: number }
export interface Wrapped { v: 1; epk: string; salt: string; iv: string; ct: string }

async function wrappingKey(ownPrivate: CryptoKey, otherPublic: CryptoKey, salt: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, usage: KeyUsage) {
  const shared = await subtle().deriveBits({ name: "ECDH", public: otherPublic }, ownPrivate, 256);
  const material = await subtle().importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "HKDF", hash: "SHA-256", salt, info }, material, { name: "AES-GCM", length: 256 }, false, [usage]);
}
const wrapInfo = ({ household, device, epoch }: WrapContext) => context("keepwise-sync wrap v1", household, device, epoch);

/** Wrap the household key to one device's public key. */
export async function wrapForDevice(raw: Uint8Array, devicePublicKey: string, ctx: WrapContext): Promise<Wrapped> {
  if (raw.length !== KEY_BYTES) throw new Error("invalid_key");
  const recipient = await importPublic(devicePublicKey);
  const ephemeral = await subtle().generateKey(ECDH, false, ["deriveBits"]) as CryptoKeyPair;
  const salt = random(SALT_BYTES); const iv = random(IV_BYTES); const info = wrapInfo(ctx);
  const key = await wrappingKey(ephemeral.privateKey, recipient, salt, info, "encrypt");
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: info }, key, bytes(raw)));
  const epk = new Uint8Array(await subtle().exportKey("spki", ephemeral.publicKey));
  return { v: 1, epk: toBase64(epk), salt: toBase64(salt), iv: toBase64(iv), ct: toBase64(ct) };
}

export function readWrapped(value: unknown): Wrapped | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join() !== "ct,epk,iv,salt,v" || record.v !== 1) return null;
  if (!fromBase64(record.epk, SPKI_P256_BYTES) || !fromBase64(record.salt, SALT_BYTES) || !fromBase64(record.iv, IV_BYTES)) return null;
  if (!fromBase64(record.ct, KEY_BYTES + 16)) return null;
  return record as unknown as Wrapped;
}

/** Unwrap with this device's private key. Returns the raw bytes: import with `importHouseholdKey`, then `forget` them. */
export async function unwrapForDevice(wrapped: unknown, privateKey: CryptoKey, ctx: WrapContext): Promise<Uint8Array<ArrayBuffer>> {
  const value = readWrapped(wrapped);
  if (!value) throw new Error("invalid_wrapped_key");
  const info = wrapInfo(ctx);
  const key = await wrappingKey(privateKey, await importPublic(value.epk), fromBase64(value.salt)!, info, "decrypt");
  try {
    return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: fromBase64(value.iv)!, additionalData: info }, key, fromBase64(value.ct)!));
  } catch { throw new Error("unwrap_failed"); }
}

/* ---------- Records ---------- */

export interface RecordContext { household: string; epoch: number; version: number }
export interface Sealed { iv: string; ct: string }
const recordAad = ({ household, epoch, version }: RecordContext) => context("keepwise-sync record v1", household, epoch, version);
export const SEALED_CT_CHARS = Math.ceil((RECORD_BYTES + 16) / 3) * 4;

/** Fixed size: 4-byte length, the JSON, then zeros. Size says nothing about the household. */
function pad(json: string): Uint8Array<ArrayBuffer> {
  const body = utf8(json);
  if (body.length > RECORD_BYTES - 4) throw new Error("record_too_large");
  const out = new Uint8Array(RECORD_BYTES);
  new DataView(out.buffer).setUint32(0, body.length);
  out.set(body, 4);
  return out;
}
function unpad(data: Uint8Array): string {
  if (data.length !== RECORD_BYTES) throw new Error("invalid_record");
  const length = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(0);
  if (length > RECORD_BYTES - 4 || data.subarray(4 + length).some((byte) => byte !== 0)) throw new Error("invalid_record");
  return new TextDecoder("utf-8", { fatal: true }).decode(data.subarray(4, 4 + length));
}

export async function sealRecord(key: CryptoKey, value: unknown, ctx: RecordContext): Promise<Sealed> {
  const iv = random(IV_BYTES);
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: recordAad(ctx) }, key, pad(JSON.stringify(value))));
  return { iv: toBase64(iv), ct: toBase64(ct) };
}
export function isSealed(value: unknown): value is Sealed {
  if (typeof value !== "object" || value === null) return false;
  const { iv, ct } = value as Record<string, unknown>;
  return fromBase64(iv, IV_BYTES) !== null && typeof ct === "string" && ct.length === SEALED_CT_CHARS && fromBase64(ct, RECORD_BYTES + 16) !== null;
}
/** Throws on any tampering, a wrong key or a context (household, epoch, version) that does not match. */
export async function openRecord(key: CryptoKey, sealed: Sealed, ctx: RecordContext): Promise<unknown> {
  const iv = fromBase64(sealed.iv, IV_BYTES); const ct = fromBase64(sealed.ct, RECORD_BYTES + 16);
  if (!iv || !ct) throw new Error("invalid_record");
  let plain: Uint8Array;
  try { plain = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv, additionalData: recordAad(ctx) }, key, ct)); }
  catch { throw new Error("record_rejected"); }
  return JSON.parse(unpad(plain));
}

/* ---------- Safety code ---------- */

/** 20 digits in five groups (about 66 bits): both screens show it; people compare before approving. */
export async function safetyCode(household: string, publicKey: string): Promise<string> {
  if (!isPublicKey(publicKey)) throw new Error("invalid_public_key");
  const digest = new Uint8Array(await subtle().digest("SHA-256", context("keepwise-sync safety v1", household, publicKey)));
  let number = 0n;
  for (const byte of digest.subarray(0, 12)) number = (number << 8n) | BigInt(byte);
  const digits = (number % 10n ** 20n).toString().padStart(20, "0");
  return digits.match(/.{4}/g)!.join(" ");
}

/* ---------- Recovery code (optional, printed) ---------- */

const BASE32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 symbols, no I, O, 0 or 1.
export const RECOVERY_CHARS = 26;
export function makeRecoveryCode(): string {
  const data = random(RECOVERY_CHARS);
  return Array.from(data, (byte) => BASE32[byte & 31]).join("").match(/.{1,5}/g)!.join("-");
}
/** Accepts the printed code with any spacing, dashes or case. Returns the canonical 26 characters. */
export function normaliseRecoveryCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  return code.length === RECOVERY_CHARS && [...code].every((char) => BASE32.includes(char)) ? code : null;
}
export interface RecoveryWrap { v: 1; salt: string; iv: string; ct: string }
async function recoveryKey(code: string, salt: Uint8Array<ArrayBuffer>, household: string, epoch: number, usage: KeyUsage) {
  const canonical = normaliseRecoveryCode(code);
  if (!canonical) throw new Error("invalid_recovery_code");
  const material = await subtle().importKey("raw", utf8(canonical), "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "HKDF", hash: "SHA-256", salt, info: context("keepwise-sync recovery v1", household, epoch) },
    material, { name: "AES-GCM", length: 256 }, false, [usage]);
}
export async function wrapForRecovery(raw: Uint8Array, code: string, household: string, epoch: number): Promise<RecoveryWrap> {
  const salt = random(SALT_BYTES); const iv = random(IV_BYTES);
  const key = await recoveryKey(code, salt, household, epoch, "encrypt");
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, bytes(raw)));
  return { v: 1, salt: toBase64(salt), iv: toBase64(iv), ct: toBase64(ct) };
}
export function readRecoveryWrap(value: unknown): RecoveryWrap | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join() !== "ct,iv,salt,v" || record.v !== 1) return null;
  if (!fromBase64(record.salt, SALT_BYTES) || !fromBase64(record.iv, IV_BYTES) || !fromBase64(record.ct, KEY_BYTES + 16)) return null;
  return record as unknown as RecoveryWrap;
}
export async function unwrapWithRecovery(wrap: unknown, code: string, household: string, epoch: number): Promise<Uint8Array<ArrayBuffer>> {
  const value = readRecoveryWrap(wrap);
  if (!value) throw new Error("invalid_recovery_wrap");
  const key = await recoveryKey(code, fromBase64(value.salt)!, household, epoch, "decrypt");
  try { return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: fromBase64(value.iv)! }, key, fromBase64(value.ct)!)); }
  catch { throw new Error("unwrap_failed"); }
}

/**
 * Proof of the printed code, separate from the key that opens the wrap: the server keeps only a hash of it
 * (`recoveryCheck`) and asks for the proof before a recovery may change anything. Derived with its own label,
 * so neither the proof nor its hash helps to open the wrap.
 */
export async function recoveryProof(code: string, wrap: unknown, household: string, epoch: number): Promise<string> {
  const value = readRecoveryWrap(wrap);
  const canonical = normaliseRecoveryCode(code);
  if (!value || !canonical) throw new Error("invalid_recovery_code");
  const material = await subtle().importKey("raw", utf8(canonical), "HKDF", false, ["deriveBits"]);
  const bits = await subtle().deriveBits({ name: "HKDF", hash: "SHA-256", salt: fromBase64(value.salt)!,
    info: context("keepwise-sync recovery-proof v1", household, epoch) }, material, 256);
  return toBase64(new Uint8Array(bits));
}
/** What the server stores for a proof: hex SHA-256 of its bytes. */
export async function recoveryCheck(proof: string): Promise<string> {
  const data = fromBase64(proof, 32);
  if (!data) throw new Error("invalid_recovery_proof");
  return Array.from(new Uint8Array(await subtle().digest("SHA-256", data)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/* ---------- Key fingerprints, join check and key links (Codex P1, PR 38) ---------- */

/** Full fingerprint of one epoch's key: kept on each device to spot a key the server swapped. */
export async function keyFingerprint(raw: Uint8Array, household: string, epoch: number): Promise<string> {
  const label = context("keepwise-sync fingerprint v1", household, epoch);
  const data = new Uint8Array(label.length + raw.length); data.set(label); data.set(raw, label.length);
  const digest = new Uint8Array(await subtle().digest("SHA-256", data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
/**
 * Eight digits both adults compare after an approval: the joiner's device shows them from the key it received,
 * the approver's from the key it sent. A server that swapped the key cannot know them.
 */
export function checkDigits(fingerprint: string): string {
  const digits = (BigInt(`0x${fingerprint.slice(0, 16)}`) % 100_000_000n).toString().padStart(8, "0");
  return `${digits.slice(0, 4)} ${digits.slice(4)}`;
}

/**
 * A link from one epoch to the next: the new key's fingerprint sealed under the previous key. A device accepts
 * a new key only if its previous key opens a link naming that key. The link holds a hash, never the key, so
 * someone who kept an old key learns nothing about the next one from it.
 */
export interface KeyLink { v: 1; iv: string; ct: string }
const linkAad = (household: string, epoch: number) => context("keepwise-sync link v2", household, epoch);
const hexBytes = (hex: string) => new Uint8Array(hex.match(/../g)!.map((pair) => parseInt(pair, 16)));
export async function sealKeyLink(previous: CryptoKey, rawNext: Uint8Array, household: string, epoch: number): Promise<KeyLink> {
  if (rawNext.length !== KEY_BYTES) throw new Error("invalid_key");
  const iv = random(IV_BYTES);
  const fp = hexBytes(await keyFingerprint(rawNext, household, epoch));
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: linkAad(household, epoch) }, previous, fp));
  return { v: 1, iv: toBase64(iv), ct: toBase64(ct) };
}
export function readKeyLink(value: unknown): KeyLink | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join() !== "ct,iv,v" || record.v !== 1) return null;
  return fromBase64(record.iv, IV_BYTES) && fromBase64(record.ct, KEY_BYTES + 16) ? record as unknown as KeyLink : null;
}
/** True only if `previous` opens the link and it names exactly this key. */
export async function verifyKeyLink(previous: CryptoKey, link: unknown, rawNext: Uint8Array, household: string, epoch: number): Promise<boolean> {
  const value = readKeyLink(link);
  if (!value) return false;
  try {
    const named = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: fromBase64(value.iv)!, additionalData: linkAad(household, epoch) },
      previous, fromBase64(value.ct)!));
    return sameKey(named, hexBytes(await keyFingerprint(rawNext, household, epoch)));
  } catch { return false; }
}
/** Constant-time comparison of two raw keys. */
export function sameKey(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}

/** A short code for one browser, from its public key: shown in the device list and on that browser itself. */
export async function deviceCode(publicKey: string): Promise<string> {
  const digest = new Uint8Array(await subtle().digest("SHA-256", context("keepwise-sync device v1", publicKey)));
  return Array.from(digest.subarray(0, 4), (byte) => BASE32[byte & 31]).join("");
}
