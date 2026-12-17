import { test } from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { serviceAccountJwt, trackBody, checkTrack, TRACK } from "../scripts/play-upload.mjs";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const account = { client_email: "release@example.iam.gserviceaccount.com", private_key: privateKey, token_uri: "https://oauth2.googleapis.com/token" };

test("the service-account JWT is a valid RS256 token for the Play scope", () => {
  const { jwt, tokenUri } = serviceAccountJwt(account, 1_800_000_000);
  const [head, claims, sig] = jwt.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url")), { alg: "RS256", typ: "JWT" });
  const c = JSON.parse(Buffer.from(claims, "base64url"));
  assert.equal(c.iss, account.client_email);
  assert.equal(c.scope, "https://www.googleapis.com/auth/androidpublisher");
  assert.equal(c.aud, tokenUri);
  assert.equal(c.exp - c.iat, 3000);
  assert.ok(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, Buffer.from(sig, "base64url")));
});

test("the key is only ever sent to Google's token endpoint", () => {
  for (const uri of ["https://evil.example/token", "http://oauth2.googleapis.com/token", "https://oauth2.googleapis.com.evil.example/token"]) {
    assert.throws(() => serviceAccountJwt({ ...account, token_uri: uri }), /unexpected token_uri/);
  }
  assert.throws(() => serviceAccountJwt({ client_email: "x" }), /missing/);
});

test("only the internal track, one version, draft or completed", () => {
  assert.equal(TRACK, "internal");
  assert.doesNotThrow(() => checkTrack("internal"));
  for (const t of ["production", "beta", "alpha", ""]) assert.throws(() => checkTrack(t), /only the internal track/);
  assert.deepEqual(trackBody({ versionCode: 7, name: "KeepWise 1.0", status: "draft" }),
    { track: "internal", releases: [{ name: "KeepWise 1.0", versionCodes: ["7"], status: "draft" }] });
  assert.throws(() => trackBody({ versionCode: 0, name: "x", status: "draft" }), /version code/);
  assert.throws(() => trackBody({ versionCode: 1, name: "x", status: "inProgress" }), /draft or completed/);
});
