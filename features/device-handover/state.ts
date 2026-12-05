import { list, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";
import {
  ALL_HANDOVER_STEPS, boundaries, handoverDevices, handoverKinds, handoverRoles, stepsFor,
  type BoundaryId, type HandoverDevice, type HandoverKind, type HandoverMark, type HandoverRole, type StepId,
} from "./model";

type BoundaryChoice = { example: BoundaryId; day: string };

export type HandoverState = {
  version: 1;
  kind: HandoverKind;
  device: HandoverDevice;
  role: HandoverRole;
  marks: { donor: HandoverMark[]; recipient: HandoverMark[] };
  boundary: BoundaryChoice | null;
};

export function emptyHandover(): HandoverState {
  return { version: 1, kind: "lend", device: "apple", role: "donor", marks: { donor: [], recipient: [] }, boundary: null };
}

const kinds = Object.keys(handoverKinds) as HandoverKind[];
const devices = Object.keys(handoverDevices) as HandoverDevice[];
const roles = Object.keys(handoverRoles) as HandoverRole[];
const examples = Object.keys(boundaries) as BoundaryId[];

function readMark(value: unknown) {
  return readRecord<HandoverMark>(value, { step: oneOf(ALL_HANDOVER_STEPS), day: validDay });
}
const marks = list((value) => readMark(value) !== null, 4);

export function readSlice(value: unknown): HandoverState | null {
  const state = readRecord<HandoverState>(value, {
    version: oneOf([1]),
    kind: oneOf(kinds),
    device: oneOf(devices),
    role: oneOf(roles),
    marks: (entry) => readRecord<HandoverState["marks"]>(entry, { donor: marks, recipient: marks }) !== null,
    boundary: nullable((entry) => readRecord<BoundaryChoice>(entry, { example: oneOf(examples), day: validDay }) !== null),
  });
  if (!state) return null;
  for (const role of roles) {
    const steps = state.marks[role].map(({ step }) => step);
    if (new Set(steps).size !== steps.length || !steps.every((step) => stepsFor(state.kind, role).includes(step))) return null;
  }
  return state;
}

export function changeScenario(state: HandoverState, kind: HandoverKind, device: HandoverDevice): HandoverState {
  return state.kind === kind && state.device === device
    ? state
    : { ...emptyHandover(), role: state.role, kind, device };
}

export function toggleStep(state: HandoverState, step: StepId, day: string): HandoverState {
  const { kind, role } = state;
  if (!stepsFor(kind, role).includes(step) || !validDay(day)) return state;
  const old = state.marks[role];
  const filtered = old.filter((mark) => mark.step !== step);
  return { ...state, marks: { ...state.marks, [role]: filtered.length === old.length ? [...old, { step, day }] : filtered } };
}
