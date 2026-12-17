// Uploads a signed .aab to Google Play's INTERNAL testing track through the Play Developer API. No dependencies.
// Used by .github/workflows/mobile-release.yml. Refuses every other track: moving a build to closed testing or
// production is done by Ben in the Play Console.
// Env: PLAY_SERVICE_ACCOUNT_JSON (the whole key file), PLAY_PACKAGE (default uk.keepwise.app), PLAY_STATUS (draft|completed).
// Usage: node scripts/play-upload.mjs path/to/app-release.aab [releaseName]
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const TRACK = "internal";
const API = "https://androidpublisher.googleapis.com";
const b64url = (input) => Buffer.from(input).toString("base64url");

/** A signed service-account JWT for the Play API (RS256). */
export function serviceAccountJwt(account, now = Math.floor(Date.now() / 1000)) {
  if (!account || !account.client_email || !account.private_key) throw new Error("service account JSON is missing client_email or private_key");
  // The key only ever goes to Google's token endpoint.
  const tokenUri = new URL(account.token_uri || "https://oauth2.googleapis.com/token");
  if (tokenUri.protocol !== "https:" || tokenUri.hostname !== "oauth2.googleapis.com") throw new Error("unexpected token_uri: " + tokenUri.hostname);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: tokenUri.href,
    iat: now,
    exp: now + 3000,
  }));
  const signature = createSign("RSA-SHA256").update(`${head}.${claims}`).sign(account.private_key).toString("base64url");
  return { jwt: `${head}.${claims}.${signature}`, tokenUri: tokenUri.href };
}

/** The track update body. Only the internal track, a draft or completed release of exactly one version code. */
export function trackBody({ versionCode, name, status }) {
  if (!Number.isInteger(versionCode) || versionCode < 1) throw new Error("bad version code");
  if (!["draft", "completed"].includes(status)) throw new Error("status must be draft or completed");
  return { track: TRACK, releases: [{ name, versionCodes: [String(versionCode)], status }] };
}

export function checkTrack(track) {
  if (track !== TRACK) throw new Error(`only the ${TRACK} track is allowed here, not ${track}`);
}

async function call(method, url, token, body, headers = {}) {
  const res = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, ...headers }, body });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${new URL(url).pathname} failed: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

async function main() {
  const [aabPath, releaseName = "KeepWise"] = process.argv.slice(2);
  if (!aabPath) throw new Error("usage: play-upload.mjs app-release.aab [releaseName]");
  const pkg = process.env.PLAY_PACKAGE || "uk.keepwise.app";
  const status = process.env.PLAY_STATUS || "draft";
  const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON || "null");
  const { jwt, tokenUri } = serviceAccountJwt(account);
  const tokenRes = await fetch(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const tokenJson = await tokenRes.json();
  if (!tokenJson.access_token) throw new Error("no access token: " + (tokenJson.error || tokenRes.status));
  const token = tokenJson.access_token;

  const base = `${API}/androidpublisher/v3/applications/${pkg}`;
  const edit = await call("POST", `${base}/edits`, token, "{}", { "content-type": "application/json" });
  const bundle = await call("POST", `${API}/upload/androidpublisher/v3/applications/${pkg}/edits/${edit.id}/bundles?uploadType=media`,
    token, readFileSync(aabPath), { "content-type": "application/octet-stream" });
  checkTrack(TRACK);
  await call("PUT", `${base}/edits/${edit.id}/tracks/${TRACK}`, token,
    JSON.stringify(trackBody({ versionCode: bundle.versionCode, name: releaseName, status })), { "content-type": "application/json" });
  await call("POST", `${base}/edits/${edit.id}:commit`, token, "", {});
  console.log(`Uploaded version code ${bundle.versionCode} to the ${TRACK} track (${status}).`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
}
