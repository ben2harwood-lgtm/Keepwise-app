/** The deletion steps in docs/launch/SUPPORT_DRILL.md are run by hand, so their SQL is run here word for word (`npm run test:db`). */
import { afterAll, beforeAll, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { startStack } from "../scripts/local-stack/stack.mjs";
let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "drill"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3994", reset: false });
});
afterAll(async () => { await stack?.stop(); });
it("the drill's own SQL works in order", async () => {
  const subject = randomUUID(), email = `d-${subject}@example.test`;
  await stack.sql("insert into auth.users (id, email, created_at) values ($1,$2,now())", [subject, email]);
  await stack.sql("insert into users (email, auth_subject) values ($1,$2)", [email, subject]);
  const block = readFileSync("docs/launch/SUPPORT_DRILL.md", "utf8").split("```sql")[1].split("```")[0].split("SIGN-IN-NUMBER").join(subject).split("person@example.com").join(email);
  // Found, deleted, our record gone, the sign-in record waiting for the daily job, and nothing in the lists.
  const parts = block.replace(/^\s*--.*$/gm, "").split(";").map((x: string) => x.trim()).filter(Boolean);
  const out: unknown[][] = [];
  for (const q of parts) { const r = await stack.sql(q, []); out.push((Array.isArray(r) ? r : r.rows) as unknown[]); }
  expect(out.map(r => r.length)).toEqual([1, 1, 0, 1, 0]);
  const jobs = await stack.sql("select subject from kwe_erasure_jobs where subject = $1", [subject]);
  expect((Array.isArray(jobs) ? jobs : jobs.rows).length).toBe(1);
});
