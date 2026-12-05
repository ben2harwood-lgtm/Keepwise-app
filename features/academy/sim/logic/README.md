# Academy simulation logic

`checkSimulationGraph` reads the S1 graph fields `startNodeId`, `nodes`,
`exitNodeIds` and `maxDepth`. A decision node has a prompt and choices. Each
choice has an ID unique within its node, a label (`text`), written `feedback`
and an authored `nextNodeId`. An exit has no choices and has written feedback
and an outcome (`completed`, `inconclusive` or `stop-and-seek-help`).

Every node must be reachable from the start. The graph rejects cycles, including
cycles with an optional way out, because repeatedly choosing the cycle could
prevent an authored exit. `maxDepth` limits the longest start-to-exit path in
choice transitions. Pause, resume and retry are player controls and do not
count against that limit.

`createSimulationPlayer` validates and copies the graph. Call `start()` to get
the initial screen state and give that player's states to `transition`.
`choose` reveals feedback and `continue` moves to the authored destination.
`retry` returns to the same decision unless the feedback leads to a help exit.
These three actions carry the current `nodeId` and `choiceId`. `pause`, `resume`
and `stop` take only a `type`. Stop and exit end the session. Create a fresh
player when changing content or starting another exercise.

Treat prompts, labels and feedback as plain text in the player. Resolve asset
IDs through a local bundled asset registry. Asset IDs are symbols made of
letters, numbers, dots, underscores and hyphens.

The S1 `parseSimulation` reader checks the complete record, including editorial
metadata and publication state. Run it alongside this graph check before
compiling content, and give the player only the content admitted by that flow.
`node scripts/validate-sims.mjs` checks graphs in `content/academy/sims/` at every
status. Pass file paths to check individual records, including synthetic samples.
