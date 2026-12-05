/**
 * Starts the local test stack and keeps it running until Ctrl+C. Development only.
 *   node scripts/local-stack/start.mjs            start (keeps the made-up data from last time)
 *   node scripts/local-stack/start.mjs --reset    rebuild the made-up database from the SQL files
 * Ports: LOCAL_STACK_PG_PORT (54329) and LOCAL_STACK_API_PORT (54321). APP_URL is where the app runs.
 */
import { API_PORT, PG_PORT, STACK_DIR } from "./config.mjs";
import { startStack } from "./stack.mjs";

const appUrl = process.env.APP_URL ?? "http://localhost:3101";
let stack;
try {
  stack = await startStack({
    dir: STACK_DIR, pgPort: PG_PORT, apiPort: API_PORT, appUrl,
    reset: process.argv.includes("--reset"), log: (line) => console.log(`[local-stack] ${line}`),
  });
} catch (error) {
  console.error(`Local test stack did not start: ${error.message}`);
  process.exit(1);
}
console.log(`
Local test stack is up. Made-up data only; nothing leaves this Mac.
  Database  real PostgreSQL on localhost:${PG_PORT}, data in .local-stack/pg
  Stand-in  ${stack.apiUrl}
  Outbox    ${stack.apiUrl}/outbox  (sign-in links land here; no email is sent)

Put these lines in .env.local, then run: npx next dev -p ${new URL(appUrl).port || 80}
${Object.entries(stack.env).map(([name, value]) => `${name}=${value}`).join("\n")}

Made-up events: node scripts/local-stack/billing-event.mjs paid <email>   (or: refunded <email>)
Ctrl+C stops the stack.`);
// embedded-postgres stops PostgreSQL when this process is told to end; the stand-in ends with it.
