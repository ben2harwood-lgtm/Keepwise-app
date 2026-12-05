import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { buildRequestCheck, requestPath } from "./build.mjs";

/** @param {Awaited<ReturnType<typeof buildRequestCheck>>} site
 * @param {(entry: { status: number, path: string | null }) => void} [onResponse]
 */
export async function serveRequestCheck(site, onResponse = () => {}) {
  const server = createServer((request, response) => {
    const method = request.method;
    const file = site.files.get(request.url);
    const headers = { ...site.headers };
    let status = 200;
    if (request.headers.host !== `127.0.0.1:${server.address().port}`) status = 421;
    else if (request.headers.cookie || request.headers.authorization) status = 400;
    else if (method !== "GET" && method !== "HEAD") {
      status = 405;
      headers.Allow = "GET, HEAD";
    } else if (!file) status = 404;

    if (status === 200) headers["Content-Type"] = file.type;
    response.writeHead(status, headers);
    response.end(status === 200 && method === "GET" ? file.body : undefined);
    // Request-targets and rejected headers may contain arbitrary text. Log a known path only.
    onResponse({ status, path: file && status === 200 ? request.url : null });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    url: origin + requestPath,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const listener = await serveRequestCheck(await buildRequestCheck());
  console.log(`Local request checker preview: ${listener.url}`);
}
