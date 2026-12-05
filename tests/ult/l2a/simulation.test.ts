import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { checkSimulationGraph } from "../../../features/academy/sim/logic/graph.mjs";
import { createSimulationPlayer } from "../../../features/academy/sim/logic/player";

function choice(id: string, nextNodeId: string, feedback: string) {
  return { id, text: `Choose ${id}`, nextNodeId, feedback, kind: "repair", rationale: "Fictional practice" };
}

function exit(id: string, outcome: string) {
  return { id, prompt: "End of practice", choices: [], outcome, feedback: `Exercise ended at ${id}.`, assetIds: [] };
}

function fixture() {
  const start = {
    id: "start", prompt: "A pretend request arrives.", feedback: null, outcome: null,
    assetIds: ["fictional-message"],
    choices: [
      choice("compare", "compare", "Look at the pretend sender details."),
      choice("finish", "done", "You spotted a clue in the sample."),
      choice("help", "help", "This is where the practice ends for getting help."),
    ],
  };
  const compare = {
    id: "compare", prompt: "What can you tell from the pretend details?", feedback: null, outcome: null, assetIds: [],
    choices: [choice("finish", "done", "The clue matches."), choice("unclear", "unclear", "The clues leave doubt.")],
  };
  const done = exit("done", "completed");
  const unclear = exit("unclear", "inconclusive");
  const help = exit("help", "stop-and-seek-help");
  return {
    startNodeId: "start", exitNodeIds: ["done", "unclear", "help"], maxDepth: 2,
    nodes: [start, compare, done, unclear, help],
  };
}

function issues(value: unknown) {
  const result = checkSimulationGraph(value);
  return result.ok ? [] : result.errors;
}

describe("simulation graph validation", () => {
  it("allows a branching graph with a shared exit and all three authored outcomes", () => {
    expect(issues(fixture())).toEqual([]);
  });

  it("checks the longest authored path even when a shorter path reaches the same exit", () => {
    const graph = fixture();
    graph.maxDepth = 1;
    expect(issues(graph)).toContain("Exit done exceeds maxDepth (2 > 1)");
  });

  it("rejects a self-loop and a longer cycle even with another way to an exit", () => {
    const selfLoop = fixture();
    selfLoop.nodes[0].choices[0].nextNodeId = "start";
    const cycle = fixture();
    cycle.nodes[1].choices[0].nextNodeId = "start";
    expect(issues(selfLoop)).toContain("Graph contains a cycle");
    expect(issues(cycle)).toContain("Graph contains a cycle");
    expect(createSimulationPlayer(cycle)).toMatchObject({ ok: false });
  });

  it("rejects a closed trap cycle and reachable dead ends", () => {
    const graph = fixture();
    graph.nodes[1].choices = [choice("loop", "compare", "A loop")];
    expect(issues(graph)).toContain("Graph contains a cycle");
    graph.nodes[1].choices = [];
    expect(issues(graph)[0]).toContain("must have choices or be an exit");
  });

  it("rejects dangling destinations, missing exits and unreachable mandatory outcomes", () => {
    const dangling = fixture();
    dangling.nodes[0].choices[0].nextNodeId = "missing";
    expect(issues(dangling)).toContain("Unknown target missing for start/compare");
    dangling.exitNodeIds.push("missing");
    expect(issues(dangling)).toContain("Unknown exit node missing");

    const unreachable = fixture();
    unreachable.nodes[1].choices.pop();
    expect(issues(unreachable)).toContain("Unreachable node unclear");
    unreachable.exitNodeIds.pop();
    expect(issues(unreachable)).toContain("Exit declaration differs from outcome at help");
  });

  it("rejects missing feedback, invalid start and ambiguous IDs", () => {
    const blank = fixture();
    blank.nodes[0].choices[0].feedback = " \n ";
    expect(issues(blank)[0]).toContain("requires written feedback");
    const blankExit = fixture();
    blankExit.nodes[2].feedback = null;
    expect(issues(blankExit)[0]).toContain("be an exit with written feedback");

    const graph = fixture();
    expect(issues({ ...graph, startNodeId: "missing" })).toContain("Start must be a decision node");
    expect(issues({ ...graph, startNodeId: "done" })).toContain("Start must be a decision node");
    expect(issues({ ...graph, nodes: [...graph.nodes, graph.nodes[0]] })).toContain("Duplicate node IDs");
    graph.nodes[0].choices[1].id = graph.nodes[0].choices[0].id;
    expect(issues(graph)[0]).toContain("duplicate choice IDs");
  });

  it("rejects action fields, accessor fields and URL-shaped asset references", () => {
    const graph = fixture();
    const authored = graph.nodes[0].choices[0];
    Object.assign(authored, { action: { type: "send" } });
    expect(issues(graph)[0]).toContain("only authored fields");
    Object.defineProperty(authored, "feedback", { get() { throw new Error("Feedback accessor ran"); } });
    expect(issues(graph)[0]).toContain("only authored fields");
    expect(issues({ ...fixture(), url: "https://example.invalid" })[0]).toContain("only authored fields");

    for (const url of ["https://example.invalid/message", "mailto:practice@example.invalid", "javascript:example"]) {
      const remoteAsset = fixture();
      remoteAsset.nodes[0].assetIds = [url];
      expect(issues(remoteAsset)[0]).toContain("distinct inert asset IDs");
    }
  });
});

describe("simulation player", () => {
  function player(graph = fixture()) {
    const instance = createSimulationPlayer(graph);
    if (!instance.ok) throw new Error(instance.errors.join("\n"));
    return instance;
  }

  it("shows feedback before each transition and preserves distinct exits", () => {
    const graph = fixture();
    const { start, transition } = player(graph);
    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    function traverse(state: ReturnType<typeof start>, remaining: number) {
      expect(remaining).toBeGreaterThan(0);
      for (const choice of byId.get(state.nodeId)!.choices) {
        const selection = { nodeId: state.nodeId, choiceId: choice.id };
        const feedback = transition(state, { type: "choose", ...selection });
        expect(feedback).toMatchObject({ stage: "feedback", feedback: choice.feedback });
        const next = transition(feedback, { type: "continue", ...selection });
        const destination = byId.get(choice.nextNodeId)!;
        expect(next).toMatchObject({ nodeId: destination.id });
        if (destination.outcome === null && next.stage === "choices") {
          traverse(next, remaining - 1);
        } else {
          expect(next).toMatchObject({ stage: "exit", outcome: destination.outcome, feedback: destination.feedback });
          expect(transition(next, { type: "resume" })).toBe(next);
        }
      }
    }
    traverse(start(), graph.maxDepth);
  });

  it("supports pause, resume, retry and stop without retaining an active choice after stop", () => {
    const { start, transition } = player();
    const initial = start();
    const selection = { nodeId: "start", choiceId: "compare" };
    const feedback = transition(initial, { type: "choose", ...selection });
    for (const active of [initial, feedback]) {
      const paused = transition(active, { type: "pause" });
      expect(paused).toMatchObject({ stage: "paused" });
      expect(transition(paused, { type: "continue", ...selection })).toBe(paused);
      expect(transition(paused, { type: "resume" })).toBe(active);
      const stopped = transition(paused, { type: "stop" });
      expect(stopped).toEqual({ stage: "stopped" });
      expect(transition(stopped, { type: "resume" })).toBe(stopped);
    }
    expect(transition(feedback, { type: "retry", ...selection })).toEqual(initial);
    const help = { nodeId: "start", choiceId: "help" };
    const helpFeedback = transition(initial, { type: "choose", ...help });
    expect(helpFeedback).toMatchObject({ stage: "feedback", canRetry: false });
    expect(transition(helpFeedback, { type: "retry", ...help })).toBe(helpFeedback);
  });

  it("ignores stale and foreign choices, unlisted actions and extra action fields", () => {
    const { start, transition } = player();
    const state = start();
    const pair = { nodeId: "start", choiceId: "compare" };
    for (const action of [null, { type: "pay" }, { type: "open-url" }, { type: "continue", ...pair },
      { type: "choose", ...pair, payment: "fictional" }, { type: "choose", ...pair, choiceId: "missing" },
      { type: "choose", ...pair, nodeId: "compare" }, { type: "pause", ...pair }]) {
      expect(transition(state, action)).toBe(state);
    }
    const feedback = transition(state, { type: "choose", ...pair });
    expect(transition(feedback, { type: "continue", ...pair, choiceId: "finish" })).toBe(feedback);
    const next = transition(feedback, { type: "continue", ...pair });
    expect(transition(next, { type: "choose", nodeId: "start", choiceId: "finish" })).toBe(next);
  });

  it("copies the validated graph and keeps feedback as inert text", () => {
    const graph = fixture();
    const authored = "An illustrated message says <button>Open</button>.";
    graph.nodes[0].choices[0].feedback = authored;
    const { start, transition } = player(graph);
    graph.nodes[0].choices[0].feedback = "Changed after validation";
    graph.nodes[0].choices.length = 0;
    expect(transition(start(), { type: "choose", nodeId: "start", choiceId: "compare" })).toMatchObject({
      stage: "feedback", feedback: authored,
    });
  });
});

it("the CLI reports invalid authored files and keeps checking the other inputs", () => {
  const dir = mkdtempSync(join(tmpdir(), "keepwise-l2a-"));
  const good = join(dir, "good.json");
  const invalid = join(dir, "invalid.json");
  const broken = join(dir, "broken.json");
  try {
    writeFileSync(good, JSON.stringify(fixture()));
    writeFileSync(invalid, JSON.stringify({ ...fixture(), startNodeId: "missing" }));
    writeFileSync(broken, "{");
    const passed = spawnSync(process.execPath, ["scripts/validate-sims.mjs", good], { encoding: "utf8" });
    expect(passed.status).toBe(0);
    expect(passed.stdout).toContain("1/1 simulation graph(s) passed");
    const failed = spawnSync(process.execPath, ["scripts/validate-sims.mjs", invalid, good, broken], { encoding: "utf8" });
    expect(failed.status).toBe(1);
    expect(failed.stdout).toContain("1/3 simulation graph(s) passed");
    expect(failed.stderr).toContain("invalid.json: Start must be a decision node");
    expect(failed.stderr).toContain("broken.json:");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
