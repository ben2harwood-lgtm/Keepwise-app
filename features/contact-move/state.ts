import { boolean, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";

export const CHANNELS = ["phone", "email"] as const;
export type Channel = (typeof CHANNELS)[number];
export const STEPS = ["recovery", "authentication", "sign-in", "notifications", "invitations"] as const;
export type Step = (typeof STEPS)[number];
export const FALLBACKS = ["unknown", "depends-on-move", "works-separately"] as const;
export type Fallback = (typeof FALLBACKS)[number];

const statuses = ["open", "pending", "confirmed"] as const;
type Status = (typeof statuses)[number];

export type Track = {
  inventoried: boolean;
  fallback: Fallback;
  steps: Record<Step, Status>;
  updatedOn: string | null;
};
export type MoveState = { version: 1 } & Record<Channel, Track>;

export function emptyTrack(): Track {
  return {
    inventoried: false, fallback: "unknown", updatedOn: null,
    steps: { recovery: "open", authentication: "open", "sign-in": "open", notifications: "open", invitations: "open" },
  };
}

export function emptyMove(): MoveState {
  return { version: 1, phone: emptyTrack(), email: emptyTrack() };
}

function readTrack(value: unknown): Track | null {
  const status = oneOf(statuses);
  const track = readRecord<Track>(value, {
    inventoried: boolean,
    fallback: oneOf(FALLBACKS),
    steps: (entry) => readRecord(entry, {
      recovery: status, authentication: status, "sign-in": status,
      notifications: oneOf(["open", "confirmed"]), invitations: oneOf(["open", "confirmed"]),
    }) !== null,
    updatedOn: nullable(validDay),
  });
  if (!track) return null;
  const firstOpen = STEPS.findIndex((step) => track.steps[step] !== "confirmed");
  if (firstOpen >= 0 && STEPS.slice(firstOpen + 1).some((step) => track.steps[step] !== "open")) return null;
  if (!track.inventoried && (track.fallback !== "unknown" || STEPS.some((step) => track.steps[step] !== "open"))) return null;
  return track.inventoried === (track.updatedOn !== null) ? track : null;
}

export function readSlice(value: unknown): MoveState | null {
  return readRecord<MoveState>(value, {
    version: oneOf([1]), phone: (entry) => readTrack(entry) !== null, email: (entry) => readTrack(entry) !== null,
  });
}
