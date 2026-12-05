// @ts-check

const OUTCOMES = /** @type {const} */ (["completed", "inconclusive", "stop-and-seek-help"]);

/** @typedef {{id: string, text: string, feedback: string, nextNodeId: string}} Choice */
/** @typedef {{id: string, prompt: string, choices: Choice[], outcome: typeof OUTCOMES[number] | null, feedback: string | null, assetIds: string[]}} Node */
/** @typedef {{startNodeId: string, nodes: Map<string, Node>}} Graph */
/** @typedef {{ok: true, graph: Graph} | {ok: false, errors: string[]}} GraphCheck */

/** @param {unknown} value @param {readonly string[]} fields @returns {value is Record<string, unknown>} */
export function hasOnlyDataFields(value, fields) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  return Reflect.ownKeys(value).every((key) => typeof key === "string" && fields.includes(key)
    && isDataField(value, key));
}

/** @param {object} value @param {string | number} key */
function isDataField(value, key) {
  const property = Object.getOwnPropertyDescriptor(value, key);
  return property?.enumerable === true && "value" in property;
}

/** @param {unknown} value @returns {value is unknown[]} */
function isDataList(value) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype
    || Reflect.ownKeys(value).length !== value.length + 1) return false;
  for (let index = 0; index < value.length; index++) {
    if (!isDataField(value, index)) return false;
  }
  return true;
}

/** @param {unknown} value @returns {value is string} */
function isId(value) {
  return typeof value === "string" && /^[a-z\d][a-z\d._:-]*$/i.test(value);
}

/** @param {unknown} value @returns {value is string} */
function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/** @param {unknown} value @returns {value is typeof OUTCOMES[number]} */
function isOutcome(value) {
  return OUTCOMES.some((outcome) => outcome === value);
}

/** @param {unknown} value @param {string} path @returns {Choice} */
function readChoice(value, path) {
  if (!hasOnlyDataFields(value, ["id", "text", "feedback", "nextNodeId", "rationale", "kind"])) {
    throw new Error(`${path} must be a choice with only authored fields`);
  }
  const { id, text, feedback, nextNodeId } = value;
  if (!isId(id) || !isId(nextNodeId) || !hasText(text)) {
    throw new Error(`${path} requires a choice ID, text and next node ID`);
  }
  if (!hasText(feedback)) throw new Error(`${path} requires written feedback`);
  if (("rationale" in value && !hasText(value.rationale)) || ("kind" in value && !hasText(value.kind))) {
    throw new Error(`${path} has invalid authoring fields`);
  }
  return { id, text, feedback, nextNodeId };
}

/** @param {unknown} value @param {number} index @returns {Node} */
function readNode(value, index) {
  const path = `nodes[${index}]`;
  if (!hasOnlyDataFields(value, ["id", "prompt", "choices", "outcome", "feedback", "assetIds"])) {
    throw new Error(`${path} must be a node with only authored fields`);
  }
  const { id, prompt, choices, outcome, feedback, assetIds } = value;
  if (!isId(id) || !hasText(prompt) || !isDataList(choices)) {
    throw new Error(`${path} requires a node ID, prompt and choice list`);
  }
  if (!isDataList(assetIds) || !assetIds.every(isId) || assetIds.some((asset) => asset.includes(":"))
    || new Set(assetIds).size !== assetIds.length) {
    throw new Error(`${path}.assetIds must contain distinct inert asset IDs`);
  }
  if (outcome !== null && !isOutcome(outcome)) {
    throw new Error(`${path} has an unknown outcome`);
  }
  if (outcome === null ? choices.length === 0 : choices.length !== 0 || !hasText(feedback)) {
    throw new Error(`${path} must have choices or be an exit with written feedback`);
  }
  if (feedback !== null && !hasText(feedback)) throw new Error(`${path} has invalid feedback`);

  const authoredChoices = choices.map((choice, choiceIndex) => readChoice(choice, `${path}.choices[${choiceIndex}]`));
  if (new Set(authoredChoices.map((choice) => choice.id)).size !== authoredChoices.length) {
    throw new Error(`${path} has duplicate choice IDs`);
  }
  return { id, prompt, choices: authoredChoices, outcome, feedback, assetIds: [...assetIds] };
}

/**
 * Checks a JSON-like S1 graph. The S1 reader separately checks the complete
 * editorial record. Only graph data needed by the engine is returned here.
 * @param {unknown} value @returns {GraphCheck}
 */
export function checkSimulationGraph(value) {
  if (!hasOnlyDataFields(value, ["startNodeId", "nodes", "exitNodeIds", "maxDepth", "content", "replay", "notice"])) {
    return { ok: false, errors: ["Expected a simulation record with only authored fields"] };
  }
  const { startNodeId, nodes: authoredNodes, exitNodeIds, maxDepth } = value;
  if (!isId(startNodeId) || !isDataList(authoredNodes) || !isDataList(exitNodeIds)
    || !exitNodeIds.every(isId) || new Set(exitNodeIds).size !== exitNodeIds.length || exitNodeIds.length === 0
    || typeof maxDepth !== "number" || !Number.isSafeInteger(maxDepth) || maxDepth < 1) {
    return { ok: false, errors: ["Expected a start ID, node list, distinct exit IDs and positive maxDepth"] };
  }
  let nodes;
  try {
    nodes = new Map(authoredNodes.map(readNode).map((node) => [node.id, node]));
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return { ok: false, errors: [error.message] };
  }
  if (nodes.size !== authoredNodes.length) return { ok: false, errors: ["Duplicate node IDs"] };
  if (nodes.get(startNodeId)?.outcome !== null) return { ok: false, errors: ["Start must be a decision node"] };

  const exits = new Set(exitNodeIds);
  const incoming = new Map([...nodes.keys()].map((id) => [id, 0]));
  const errors = [];
  for (const exit of exits) {
    if (!nodes.has(exit)) errors.push(`Unknown exit node ${exit}`);
  }
  for (const node of nodes.values()) {
    if ((node.outcome !== null) !== exits.has(node.id)) errors.push(`Exit declaration differs from outcome at ${node.id}`);
    for (const choice of node.choices) {
      const count = incoming.get(choice.nextNodeId);
      if (count === undefined) errors.push(`Unknown target ${choice.nextNodeId} for ${node.id}/${choice.id}`);
      else incoming.set(choice.nextNodeId, count + 1);
    }
  }
  if (errors.length > 0) return { ok: false, errors };

  const queue = [...nodes.values()].filter((node) => incoming.get(node.id) === 0);
  const depth = new Map([[startNodeId, 0]]);
  // Topological order lets each branch contribute to the longest path before
  // a shared destination is visited. Every sink has already been checked as an exit.
  for (let index = 0; index < queue.length; index++) {
    const node = queue[index];
    const distance = depth.get(node.id);
    for (const { nextNodeId } of node.choices) {
      if (distance !== undefined) depth.set(nextNodeId, Math.max(depth.get(nextNodeId) ?? 0, distance + 1));
      const remaining = /** @type {number} */ (incoming.get(nextNodeId)) - 1;
      incoming.set(nextNodeId, remaining);
      if (remaining === 0) queue.push(/** @type {Node} */ (nodes.get(nextNodeId)));
    }
  }
  if (queue.length !== nodes.size) return { ok: false, errors: ["Graph contains a cycle"] };
  for (const id of nodes.keys()) {
    if (!depth.has(id)) errors.push(`Unreachable node ${id}`);
  }
  for (const id of exits) {
    const distance = depth.get(id);
    if (distance !== undefined && distance > maxDepth) errors.push(`Exit ${id} exceeds maxDepth (${distance} > ${maxDepth})`);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, graph: { startNodeId, nodes } };
}
