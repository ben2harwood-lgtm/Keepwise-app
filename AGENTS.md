<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Short chats, fresh helpers (Ben, 28 December 2026)

Long chats re-read their whole history at every step, which used up most of a week's allowance. For every agent here:

- One small job per helper, briefed on one page with only the files it needs. When the job lands, or after about 150 steps, it commits, writes a handover of one page or less, and stops. Start a fresh helper for the next job. One build and its own repairs still count as one job.
- Coordinators hand over to a fresh chat at a clean point after their second automatic compaction.
- Send long test and build output to a file and read only the failures. Wait with one background command, not repeated checks.
- Reviews run at medium effort, at most four at once, with usage recorded. Re-check only what changed. This removes no required check or review.

`.claude/settings.json` sets the matching Claude limit (`autoCompactWindow`).
