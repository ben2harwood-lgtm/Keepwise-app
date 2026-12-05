import { integer, list, nullable, oneOf, parseVersionRef, readRecord, validDay, type VersionRef } from "../../contracts/primitives";
import { ACTIONS, type ActionId } from "../household-home/journeys";

export const taskIds = Object.keys(ACTIONS) as ActionId[];
export const packSlug = "portable-household-pack";
export const maxPackBytes = 8192;
type Observation = { day: string; sourceVersion: number };
export type PackItem = {
  task: ActionId;
  ownerRole: "adult";
  source: Readonly<VersionRef>;
  observation: Observation | null;
};
export type PortablePack = { version: 1; items: PackItem[] };
const sourceVersion = integer(1, 100);

function readItem(input: unknown): PackItem | null {
  const item = readRecord<PackItem>(input, {
    task: oneOf(taskIds),
    ownerRole: oneOf(["adult"]),
    source: (value) => parseVersionRef(value) !== null,
    observation: nullable((value) => readRecord<Observation>(value, {
      day: validDay, sourceVersion,
    }) !== null),
  });
  if (!item || item.source.id !== ACTIONS[item.task].contentId || !sourceVersion(item.source.version)
    || (item.observation && item.observation.sourceVersion > item.source.version)) return null;

  const { task, ownerRole, source: { id, version }, observation } = item;
  return {
    task, ownerRole, source: { id, version },
    observation: observation ? { day: observation.day, sourceVersion: observation.sourceVersion } : null,
  };
}

export function readSlice(input: unknown): PortablePack | null {
  const pack = readRecord<PortablePack>(input, {
    version: oneOf([1]), items: list((item) => readItem(item) !== null, taskIds.length, 1),
  });
  if (!pack || new Set(pack.items.map(({ task }) => task)).size !== pack.items.length) return null;
  return { version: 1, items: pack.items.map((item) => readItem(item)!) };
}

export async function readPackFile(file: Pick<File, "size" | "arrayBuffer">): Promise<PortablePack | null> {
  if (file.size < 1 || file.size > maxPackBytes) return null;
  try {
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength !== file.size) return null;
    return readSlice(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return null;
  }
}
