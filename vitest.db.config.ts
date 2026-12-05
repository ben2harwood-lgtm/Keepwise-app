import { defineConfig } from "vitest/config";

/**
 * Database tests (`npm run test:db`): real PostgreSQL and the stand-in from scripts/local-stack,
 * one worker. Kept apart from the fast suite (vitest.config.ts), which never loads the database.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests-db/**/*.test.ts"],
    fileParallelism: false,
    maxWorkers: 1,
    minWorkers: 1,
    testTimeout: 30_000,
    hookTimeout: 180_000,
  },
});
