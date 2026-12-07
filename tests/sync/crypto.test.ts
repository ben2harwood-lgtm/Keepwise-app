import { describe, expect, it } from "vitest";
import {
  checkDigits, keyFingerprint, sealKeyLink, verifyKeyLink,
  RECORD_BYTES, SEALED_CT_CHARS, forget, fromBase64, isSealed, makeDeviceKeys, makeHouseholdKey, makeRecoveryCode,
  normaliseRecoveryCode, openRecord, readWrapped, safetyCode, sealRecord, toBase64, unwrapForDevice, unwrapWithRecovery,
  importHouseholdKey, wrapForDevice, wrapForRecovery, recoveryProof, recoveryCheck,
} from "../../lib/sync/crypto";

const H = "6f1c3c9e-4d0b-4b8a-9d6e-2a7f1c0e5b11";
const D = "0b5e7d2c-1a3f-4c6e-8b9d-7e2f4a6c8d10";

describe("sync crypto", () => {
  it("wraps the household key to a device and only that device and context can unwrap it", async () => {
    const device = await makeDeviceKeys(); const other = await makeDeviceKeys();
    const raw = makeHouseholdKey(); const copy = raw.slice();
    const wrapped = await wrapForDevice(raw, device.publicKey, { household: H, device: D, epoch: 1 });
    expect(readWrapped(wrapped)).not.toBeNull();
    expect(await unwrapForDevice(wrapped, device.privateKey, { household: H, device: D, epoch: 1 })).toEqual(copy);
    await expect(unwrapForDevice(wrapped, other.privateKey, { household: H, device: D, epoch: 1 })).rejects.toThrow("unwrap_failed");
    await expect(unwrapForDevice(wrapped, device.privateKey, { household: H, device: D, epoch: 2 })).rejects.toThrow("unwrap_failed");
    await expect(unwrapForDevice(wrapped, device.privateKey, { household: H, device: "x", epoch: 1 })).rejects.toThrow("unwrap_failed");
    forget(raw); expect(raw.every((b) => b === 0)).toBe(true);
  });

  it("keeps the device private key non-extractable", async () => {
    const device = await makeDeviceKeys();
    expect(device.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("pkcs8", device.privateKey)).rejects.toThrow();
  });

  it("seals records at a fixed size and rejects tampering or a different context", async () => {
    const key = await importHouseholdKey(makeHouseholdKey());
    const ctx = { household: H, epoch: 1, version: 3 };
    const small = await sealRecord(key, { a: 1 }, ctx);
    const big = await sealRecord(key, { a: "x".repeat(15000) }, ctx);
    expect(small.ct.length).toBe(SEALED_CT_CHARS); expect(big.ct.length).toBe(SEALED_CT_CHARS);
    expect(isSealed(small)).toBe(true);
    expect(await openRecord(key, small, ctx)).toEqual({ a: 1 });
    await expect(openRecord(key, small, { ...ctx, version: 2 })).rejects.toThrow("record_rejected");
    await expect(openRecord(key, small, { ...ctx, epoch: 2 })).rejects.toThrow("record_rejected");
    await expect(openRecord(key, small, { ...ctx, household: D })).rejects.toThrow("record_rejected");
    const ct = fromBase64(small.ct)!; ct[100] ^= 1;
    await expect(openRecord(key, { ...small, ct: toBase64(ct) }, ctx)).rejects.toThrow("record_rejected");
    await expect(openRecord(await importHouseholdKey(makeHouseholdKey()), small, ctx)).rejects.toThrow("record_rejected");
    await expect(sealRecord(key, { a: "x".repeat(RECORD_BYTES) }, ctx)).rejects.toThrow("record_too_large");
  });

  it("shows the same safety code for the same key and a different one otherwise", async () => {
    const a = await makeDeviceKeys(); const b = await makeDeviceKeys();
    const code = await safetyCode(H, a.publicKey);
    expect(code).toMatch(/^\d{4}( \d{4}){4}$/);
    expect(await safetyCode(H, a.publicKey)).toBe(code);
    expect(await safetyCode(H, b.publicKey)).not.toBe(code);
    expect(await safetyCode(D, a.publicKey)).not.toBe(code);
  });

  it("recovers the key with the printed code, in any spacing or case, and nothing else", async () => {
    const raw = makeHouseholdKey(); const code = makeRecoveryCode();
    expect(code).toMatch(/^[A-Z2-9]{5}(-[A-Z2-9]{1,5}){5}$/);
    const wrap = await wrapForRecovery(raw, code, H, 4);
    expect(await unwrapWithRecovery(wrap, code.toLowerCase().replace(/-/g, " "), H, 4)).toEqual(raw);
    await expect(unwrapWithRecovery(wrap, makeRecoveryCode(), H, 4)).rejects.toThrow("unwrap_failed");
    await expect(unwrapWithRecovery(wrap, code, H, 5)).rejects.toThrow("unwrap_failed");
    expect(normaliseRecoveryCode("too short")).toBeNull();
  });

  it("refuses non-canonical base64", () => {
    expect(fromBase64("QQ==")).toEqual(new Uint8Array([65]));
    expect(fromBase64("QR==")).toBeNull();
    expect(fromBase64("QQ")).toBeNull();
    expect(fromBase64(" QQ==")).toBeNull();
  });

  it("links a new key to the old one so only a holder of the old key can make it", async () => {
    const oldRaw = makeHouseholdKey(); const old = await importHouseholdKey(oldRaw);
    const next = makeHouseholdKey();
    const link = await sealKeyLink(old, next, H, 2);
    expect(await verifyKeyLink(old, link, next, H, 2)).toBe(true);
    expect(await verifyKeyLink(old, link, makeHouseholdKey(), H, 2)).toBe(false);
    expect(await verifyKeyLink(await importHouseholdKey(makeHouseholdKey()), link, next, H, 2)).toBe(false);
    expect(await verifyKeyLink(old, link, next, H, 3)).toBe(false);
    // The link names the key by its fingerprint only: opening it with the old key does not give the new key.
    const opened = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(link.iv)!,
      additionalData: new TextEncoder().encode(JSON.stringify(["keepwise-sync link v2", H, 2])) }, old, fromBase64(link.ct)!));
    expect(Buffer.from(opened).toString("hex")).toBe(await keyFingerprint(next, H, 2));
    expect(Buffer.from(opened).equals(Buffer.from(next))).toBe(false);
  });

  it("gives eight check digits that differ for different keys", async () => {
    const a = makeHouseholdKey(); const b = makeHouseholdKey();
    const fa = await keyFingerprint(a, H, 1);
    expect(fa).toMatch(/^[0-9a-f]{64}$/);
    expect(checkDigits(fa)).toMatch(/^\d{4} \d{4}$/);
    expect(await keyFingerprint(a, H, 1)).toBe(fa);
    expect(await keyFingerprint(b, H, 1)).not.toBe(fa);
    expect(await keyFingerprint(a, H, 2)).not.toBe(fa);
  });

  it("derives a recovery proof only the printed code gives, separate from the key that opens the wrap", async () => {
    const code = makeRecoveryCode(); const raw = makeHouseholdKey();
    const wrap = await wrapForRecovery(raw, code, H, 1);
    const proof = await recoveryProof(code.toLowerCase().replace(/-/g, " "), wrap, H, 1);
    expect(proof).toBe(await recoveryProof(code, wrap, H, 1));
    expect(fromBase64(proof, 32)).not.toBeNull();
    expect(await recoveryProof(makeRecoveryCode(), wrap, H, 1)).not.toBe(proof);
    expect(await recoveryProof(code, wrap, D, 1)).not.toBe(proof);
    expect(await recoveryCheck(proof)).toMatch(/^[a-f0-9]{64}$/);
    expect(await recoveryCheck(proof)).not.toBe(proof);
  });
});
