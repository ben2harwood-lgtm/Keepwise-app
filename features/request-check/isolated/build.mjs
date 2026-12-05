import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { build } from "vite";

export const requestPath = "/request-check/";
const root = fileURLToPath(new URL(".", import.meta.url));

const hash = (source) => `sha256-${createHash("sha256").update(source).digest("base64")}`;

function responseHeaders(entryHash) {
  return {
    "Content-Security-Policy": [
      "default-src 'none'", `script-src '${entryHash}'`, "script-src-attr 'none'",
      "style-src 'self'", "style-src-attr 'none'", "worker-src blob:", "connect-src 'none'",
      "object-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-read=(), clipboard-write=()",
  };
}

/** Build the local document in memory. A replacement module is used only by disposable tests.
 * @param {string} [publicationFixture]
 */
export async function buildRequestCheck(publicationFixture) {
  const built = await build({
    root,
    base: "./",
    configFile: false,
    envFile: false,
    publicDir: false,
    mode: "production",
    esbuild: { jsxDev: false },
    logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    resolve: publicationFixture ? {
      alias: [{ find: "./publication", replacement: publicationFixture }],
    } : undefined,
    build: { write: false, sourcemap: false, modulePreload: false, assetsInlineLimit: 0 },
  });

  if (Array.isArray(built) || !("output" in built)) throw new Error("Expected one static checker bundle");
  const document = built.output.find((asset) => asset.type === "asset" && asset.fileName === "index.html");
  const entries = built.output.filter((asset) => asset.type === "chunk");
  const entry = entries[0];
  if (!document || typeof document.source !== "string" || entries.length !== 1
    || !entry.isEntry || entry.imports.length || entry.dynamicImports.length) {
    throw new Error("The checker must load one self-contained script");
  }
  const entryHash = hash(entry.code);
  const script = `src="./${entry.fileName}"`;
  if (document.source.split(script).length !== 2) throw new Error("Unrecognised checker script");
  const html = document.source.replace(script, `${script} integrity="${entryHash}"`);
  const files = new Map([[requestPath, { type: "text/html; charset=utf-8", body: html }]]);
  for (const asset of built.output) {
    if (asset === document) continue;
    if (asset !== entry && !(asset.type === "asset" && asset.fileName.endsWith(".css"))) {
      throw new Error("Unexpected checker asset");
    }
    if (!/^assets\/[a-z\d._-]+\.(?:js|css)$/i.test(asset.fileName)) throw new Error("Unexpected checker asset path");
    files.set(requestPath + asset.fileName, asset === entry
      ? { type: "text/javascript; charset=utf-8", body: entry.code }
      : { type: "text/css; charset=utf-8", body: asset.source });
  }

  return { files, headers: responseHeaders(entryHash) };
}
