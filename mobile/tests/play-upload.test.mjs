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

test("only the exact token endpoint is accepted, including when token_uri is omitted", () => {
  assert.equal(serviceAccountJwt({ ...account, token_uri: undefined }).tokenUri, account.token_uri);
  for (const token_uri of ["/other", "/token?q=x", ":8443/token", "/token#fragment"].map(s => "https://oauth2.googleapis.com" + s)
    .concat(["", "https://user@oauth2.googleapis.com/token"])) {
    assert.throws(() => serviceAccountJwt({ ...account, token_uri }), /unexpected token_uri/);
  }
});

test("the token exchange and every Play request reject redirects", async (t) => {
  const { upload } = await import("../scripts/play-upload.mjs");
  t.mock.method(console, "log", () => {}); // The upload is simulated.
  const calls = [];
  const replies = [{ access_token: "fixture" }, { id: "edit" }, { versionCode: 7 }, {}, {}];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.redirect]);
    return Response.json(replies.shift());
  });
  await upload(new URL(import.meta.url), "test", account);
  assert.equal(calls[0][0], account.token_uri);
  assert.deepEqual(calls.map(([, redirect]) => redirect), Array(5).fill("error"));
});
