import { accessKey, itemIds, routeKey, type Access, type ItemId, type RecoveryMap, type Route } from "../state";

export function requirements(route: Route): ItemId[] {
  return route.also ? [route.required, route.also] : [route.required];
}

export const availability = {
  available: "Available in this model",
  unknown: "Availability unknown",
  "no-route": "No starting route in this model",
  unavailable: "Unavailable in this scenario",
} as const;

type Availability = keyof typeof availability;

export function mappedItems(map: RecoveryMap) {
  const ids = new Set<ItemId>();
  for (const id of itemIds) if (map.startingPoints[id]) ids.add(id);
  for (const route of map.routes) {
    ids.add(route.target);
    for (const required of requirements(route)) ids.add(required);
  }
  return itemIds.filter((id) => ids.has(id));
}

function reachability(map: RecoveryMap, lost?: ItemId, target?: ItemId) {
  const known = new Set<ItemId>();
  const possible = new Set<ItemId>();
  const witnesses = new Map<ItemId, Route>();
  for (const id of itemIds) {
    if (id === lost || id === target) continue;
    const start = map.startingPoints[id];
    if (start === "independent") known.add(id);
    if (start !== "dependent") possible.add(id);
  }

  // Grow outwards from starting points. A cycle alone cannot make an item available.
  let changed = true;
  while (changed) {
    changed = false;
    for (const route of map.routes) {
      if (route.target === lost || route.target === target) continue;
      const needed = requirements(route);
      if (!possible.has(route.target) && needed.every((id) => possible.has(id))) {
        possible.add(route.target);
        changed = true;
      }
      if (route.certainty === "known" && !known.has(route.target) && needed.every((id) => known.has(id))) {
        known.add(route.target);
        witnesses.set(route.target, route);
        changed = true;
      }
    }
  }

  return { known, possible, witnesses };
}

export function simulateLoss(map: RecoveryMap, lost?: ItemId) {
  const { known, possible, witnesses } = reachability(map, lost);
  const withoutTarget = new Map<ItemId, ReturnType<typeof reachability>>();

  function status(id: ItemId): Availability {
    if (id === lost) return "unavailable";
    if (known.has(id)) return "available";
    return possible.has(id) ? "unknown" : "no-route";
  }

  /** Follow only proven witnesses. Their prerequisites were found in earlier steps. */
  function path(target: ItemId) {
    const visited = new Set<ItemId>();
    const routes: Route[] = [];
    const starts: ItemId[] = [];
    function visit(id: ItemId) {
      if (visited.has(id)) return;
      visited.add(id);
      const witness = witnesses.get(id);
      if (!witness) {
        starts.push(id);
        return;
      }
      routes.push(witness);
      for (const required of requirements(witness)) visit(required);
    }
    if (known.has(target)) visit(target);
    return { routes, starts };
  }

  function routeStatus(route: Route) {
    const needed = requirements(route);
    if (route.target === lost || needed.some((id) => !possible.has(id))) return availability.unavailable;
    // A route cannot use its own target to make a prerequisite available.
    let usable = withoutTarget.get(route.target);
    if (!usable) {
      usable = reachability(map, lost, route.target);
      withoutTarget.set(route.target, usable);
    }
    if (needed.some((id) => !usable.possible.has(id))) return availability["no-route"];
    if (route.certainty === "known" && needed.every((id) => usable.known.has(id))) return availability.available;
    return "Availability unknown";
  }

  return { status, path, routeStatus };
}

export function singlePoints(map: RecoveryMap) {
  const baseline = simulateLoss(map);
  const mapped = mappedItems(map);
  return mapped.flatMap((lost) => {
    const scenario = simulateLoss(map, lost);
    const affected = mapped.filter((id) =>
      id !== lost && baseline.status(id) === "available" && scenario.status(id) !== "available");
    return affected.length ? [{ lost, affected }] : [];
  });
}

type CycleStep = { route: Route; next: ItemId };

export function findCycles(map: RecoveryMap) {
  const edges = map.routes.flatMap((route) => requirements(route).map((next) => ({ route, next })));
  const byTarget = new Map<ItemId, CycleStep[]>();
  for (const edge of edges) {
    const source = edge.route.target;
    byTarget.set(source, [...(byTarget.get(source) ?? []), edge]);
  }
  const cycles = new Map<string, CycleStep[]>();

  function pathBack(from: ItemId, target: ItemId, seen: Set<ItemId>, knownOnly: boolean): CycleStep[] | null {
    if (from === target) return [];
    if (seen.has(from)) return null;
    seen.add(from);
    for (const edge of byTarget.get(from) ?? []) {
      if (knownOnly && edge.route.certainty !== "known") continue;
      const rest = pathBack(edge.next, target, seen, knownOnly);
      if (rest) return [edge, ...rest];
    }
    return null;
  }

  // Look for a return path for each dependency. Prefer a wholly recorded loop where one exists.
  for (const edge of edges) {
    const target = edge.route.target;
    const knownPath = edge.route.certainty === "known" ? pathBack(edge.next, target, new Set(), true) : null;
    const rest = knownPath ?? pathBack(edge.next, target, new Set(), false);
    if (!rest) continue;
    const cycle = [edge, ...rest];
    const key = cycle.map(({ route, next }) => `${routeKey(route)}:${next}`).sort().join("|");
    if (!cycles.has(key)) cycles.set(key, cycle);
  }
  return [...cycles.values()];
}

export function previewRemoval(access: Access[], selected: Access) {
  const others = access.filter((entry) => accessKey(entry) !== accessKey(selected) && entry.resource === selected.resource);
  return {
    sameRole: others.filter((entry) => entry.recipient === selected.recipient),
    unknownRole: others.some((entry) => entry.recipient === "unknown"),
  };
}
