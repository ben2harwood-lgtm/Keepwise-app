import { list, oneOf, readRecord, utcTime } from "../../contracts/primitives";
import { CHILD_PHONES, parseChoices, type FirstPhoneChoices } from "../first-phone/choices";
import {
  CHILD_NUMBERS, EMPTY_PROGRESS, STAGE_ORDER, isJulySetupKey, parseProgress, planKey,
  type JulyProgress, type PhonePlans, type Progress,
} from "../first-phone/progress";
import type { MemberSchema, MemberSliceValue, Tool, ToolField } from "./types";

export const MEMBER_KEY = "member:choices:v1";
export const MEMBER_SLICES_KEY = "member:slices:v2";
export const MAX_MEMBER_FILE_CHARS = 64000;
const MAX_SLICE_CHARS = 8000;
export const MAX_SLICES_CHARS = 32000;
type Slice = Exclude<MemberSliceValue, null>;
interface BaseMemberState {
  lessons: Record<string, string>;
  tools: Record<string, Record<string, string>>;
  practice: Record<string, string>;
}
type LegacyMemberState = BaseMemberState & { version: 1 };
type SlicedMemberState = BaseMemberState & { version: 2; slices: Record<string, Slice> };
export type MemberState = LegacyMemberState | SlicedMemberState;
/** savedOn: the day a download was made (B03 F4, 25 Dec). Files made before then have none. */
export type MemberBackup = { choices: FirstPhoneChoices | null; progress: Progress | PhonePlans; savedOn?: string } & (
  { version: 1; member: LegacyMemberState } | { version: 2; member: SlicedMemberState }
);
export function emptyMember(schema?: MemberSchema): MemberState {
  const base = { lessons: {}, tools: {}, practice: {} };
  return schema?.sliceReaders ? { version: 2, ...base, slices: {} } : { version: 1, ...base };
}
function record(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null;
}
function exact(value: Record<string, unknown>, keys: string[]) {
  return Reflect.ownKeys(value).length === keys.length
    && keys.every((key) => ownValue(value, key));
}
function ownValue(value: object, key: PropertyKey): PropertyDescriptor | undefined {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  return descriptor?.enumerable && "value" in descriptor ? descriptor : undefined;
}
function safeKey(key: string) {
  return key !== "__proto__" && key !== "constructor" && key !== "prototype";
}
/** Check the JSON boundary before a feature reader runs, and again on its projection. */
function boundedSlice(value: unknown): value is Slice {
  let remaining = MAX_SLICE_CHARS;
  function visit(item: unknown, depth: number): boolean {
    if (--remaining < 0 || depth > 12) return false;
    if (item === null || typeof item === "boolean") return true;
    if (typeof item === "number") return Number.isFinite(item) && !Object.is(item, -0);
    if (typeof item === "string") {
      remaining -= item.length;
      return remaining >= 0;
    }
    if (Array.isArray(item)) {
      if (Object.getPrototypeOf(item) !== Array.prototype || item.length > remaining) return false;
      if (Reflect.ownKeys(item).length !== item.length + 1) return false;
      for (let i = 0; i < item.length; i++) {
        const entry = ownValue(item, i);
        if (!entry || !visit(entry.value, depth + 1)) return false;
      }
      return true;
    }
    if (!record(item)) return false;
    for (const key of Reflect.ownKeys(item)) {
      if (typeof key !== "string" || !safeKey(key)) return false;
      remaining -= key.length;
      const entry = ownValue(item, key);
      if (!entry || !visit(entry.value, depth + 1)) return false;
    }
    return true;
  }
  return value !== null && visit(value, 0) && JSON.stringify(value).length <= MAX_SLICE_CHARS;
}
function parseSlices(value: unknown, readers: NonNullable<MemberSchema["sliceReaders"]>): Record<string, Slice> | null {
  if (!record(value)) return null;
  const slices: Record<string, Slice> = {};
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(key) || !safeKey(key)) return null;
    const entry = ownValue(value, key);
    const reader = ownValue(readers, key)?.value as unknown;
    if (typeof reader !== "function" || !entry) return null;
    try {
      if (!boundedSlice(entry.value)) return null;
      const parsed: unknown = reader(entry.value);
      if (!boundedSlice(parsed)) return null;
      slices[key] = parsed;
    } catch {
      return null;
    }
  }
  return JSON.stringify(slices).length <= MAX_SLICES_CHARS ? slices : null;
}
export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // The shared first-phone date renderer supports years 0100–9999 (Date.UTC maps 00–99 to 1900–1999).
  if (Number(value.slice(0, 4)) < 100) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
export function validField(field: ToolField, value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (field.choices) return field.choices.some(([id]) => id === value);
  return field.type === "currency" && /^(0|[1-9]\d{0,4})\.\d{2}$/.test(value)
    && Number(value) >= field.min! && Number(value) <= field.max!;
}
export function toolDefaults(tool: Tool): Record<string, string> {
  return Object.fromEntries((tool.fields ?? []).map((field) => [field.key,
    field.choices ? field.choices[0][0] : (field.default ?? 0).toFixed(2)]));
}
export function toolPrint(tool: Tool, values: Record<string, string>) {
  const labels = Object.fromEntries((tool.fields ?? []).map((field) => [field.key,
    field.choices?.find(([id]) => id === values[field.key])?.[1] ?? values[field.key]]));
  return (tool.print ?? []).map(([title, text]) => [title, text.replace(/\{([a-z]+)\}/g, (_, key: string) => labels[key] ?? "")]);
}
export function parseMember(value: unknown, schema: MemberSchema): MemberState | null {
  if (!record(value)) return null;
  const baseKeys = ["version", "lessons", "tools", "practice"];
  const storedVersion = ownValue(value, "version")?.value;
  if (storedVersion === 1) {
    if (!exact(value, baseKeys)) return null;
  } else if (storedVersion !== 2 || !schema.sliceReaders || !exact(value, [...baseKeys, "slices"])) {
    return null;
  }
  if (!record(value.lessons) || !record(value.tools) || !record(value.practice)) return null;
  if (Object.entries(value.lessons).some(([key, day]) => !schema.lessonKeys.includes(key) || !validDay(day))) return null;
  for (const [id, fields] of Object.entries(value.tools)) {
    const tool = schema.tools.find((item) => item.id === id);
    if (!tool || !record(fields) || !exact(fields, tool.fields.map((field) => field.key))) return null;
    if (tool.fields.some((field) => !validField(field, fields[field.key]))) return null;
  }
  if (Object.entries(value.practice).some(([id, branch]) => {
    const item = schema.practice.find((item) => item.id === id);
    return typeof branch !== "string" || !item?.branches.includes(branch);
  })) return null;
  const base = { lessons: value.lessons, tools: value.tools, practice: value.practice } as BaseMemberState;
  if (!schema.sliceReaders) return { version: 1, ...base };
  const slices = storedVersion === 1 ? {} : parseSlices(value.slices, schema.sliceReaders);
  return slices ? { version: 2, ...base, slices } : null;
}
type PhoneSchema = Pick<MemberSchema, "phoneStepKeys">;

/** Validate the bounded July wire record, then use the walkthrough's existing key migration. */
function readJulyProgress(value: unknown, schema: PhoneSchema): Progress | null {
  const july = readRecord<JulyProgress>(value, {
    version: oneOf([1]),
    activeStage: oneOf(STAGE_ORDER),
    device: oneOf(CHILD_PHONES),
    completedAt: utcTime,
    completed: list((key) => typeof key === "string" && (schema.phoneStepKeys.includes(key) || isJulySetupKey(key)), 64),
  }, ["activeStage", "device", "completedAt"]);
  if (!july || new Set(july.completed).size !== july.completed.length) return null;
  return parsePhoneProgress(parseProgress(JSON.stringify(july)), schema);
}

/** Import/export carries current keys and the fixed, undated legacy keys, without free text. */
export function parsePhoneProgress(value: unknown, schema: PhoneSchema): Progress | null {
  if (!record(value)) return null;
  if (ownValue(value, "version")?.value === 1) return readJulyProgress(value, schema);
  if (!exact(value, ["version", "activeStage", "completed"]) || value.version !== 2 || !record(value.completed)) return null;
  if (!STAGE_ORDER.includes(value.activeStage as Progress["activeStage"])) return null;
  for (const key of Reflect.ownKeys(value.completed)) {
    const mark = ownValue(value.completed, key);
    if (typeof key !== "string" || !mark) return null;
    if (schema.phoneStepKeys.includes(key)) {
      if (mark.value !== null && !validDay(mark.value)) return null;
    } else if (mark.value !== null || !isJulySetupKey(key)) return null;
  }
  return value as unknown as Progress;
}

/** Both browser edits and backups must validate every plan, including the recovery copy. */
export function parseStoredProgress(value: unknown, schema: PhoneSchema): PhonePlans | Progress | null {
  if (!record(value) || ownValue(value, "version")?.value !== 3) return parsePhoneProgress(value, schema);
  return readRecord<PhonePlans>(value, {
    version: oneOf([3]),
    child: oneOf(CHILD_NUMBERS),
    original: (saved) => parsePhoneProgress(saved, schema) !== null,
    completed: (plans) => {
      if (!record(plans)) return false;
      return Reflect.ownKeys(plans).every((key) => {
        const phone = CHILD_PHONES.find((p) => CHILD_NUMBERS.some((n) => key === planKey(n, p)));
        const entry = ownValue(plans, key)?.value;
        if (!phone || !record(entry) || ownValue(entry, "version")?.value !== 2) return false;
        const progress = parsePhoneProgress(entry, schema);
        return progress !== null && Object.keys(progress.completed).every((tick) =>
          !tick.startsWith("today:") || tick.startsWith(`today:${phone}-`) || isJulySetupKey(tick));
      });
    },
  }, ["original"]);
}

export function parseBackup(value: unknown, schema: MemberSchema): MemberBackup | null {
  const dated = record(value) && ownValue(value, "savedOn") !== undefined;
  if (dated && !validDay(value.savedOn)) return null;
  if (!record(value) || !exact(value, ["version", "member", "choices", "progress", ...(dated ? ["savedOn"] : [])])
    || (value.version !== 1 && value.version !== 2)
    || !record(value.member) || ownValue(value.member, "version")?.value !== value.version) return null;
  const member = parseMember(value.member, schema);
  const choices = value.choices === null ? null : parseChoices(value.choices);
  const progress = parseStoredProgress(value.progress, schema);
  if (!member || !progress || (value.choices !== null && !choices)) return null;
  const backup: MemberBackup = member.version === 1
    ? { version: 1, member, choices, progress }
    : { version: 2, member, choices, progress };
  if (dated) backup.savedOn = value.savedOn as string;
  return JSON.stringify(backup, null, 2).length <= MAX_MEMBER_FILE_CHARS ? backup : null;
}

/** The newest YYYY-MM-DD day anywhere in a copy's saved choices and steps (lessons, ticks, map marks), or null. */
function newestDay(backup: MemberBackup): string | null {
  let newest: string | null = null;
  const visit = (value: unknown, depth: number): void => {
    if (depth > 12) return;
    if (typeof value === "string") {
      const day = value.slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}/.test(value) && validDay(day) && (newest === null || day > newest)) newest = day;
    } else if (value && typeof value === "object") {
      for (const item of Object.values(value)) visit(item, depth + 1);
    }
  };
  visit(backup.member, 0);
  visit(backup.progress, 0);
  return newest;
}

/**
 * True when this browser holds a change dated after the copy was saved, so restoring the copy would lose it (B03 F4).
 * A copy without a saved date is judged by its own newest dated record. With nothing dated, it is not called older.
 */
export function copyIsOlder(copy: MemberBackup, current: MemberBackup): boolean {
  const saved = copy.savedOn ?? newestDay(copy);
  const changed = newestDay(current);
  return saved !== null && changed !== null && changed > saved;
}
export function parseBackupFile(text: unknown, schema: MemberSchema): MemberBackup | null {
  if (typeof text !== "string" || text.length > MAX_MEMBER_FILE_CHARS) return null;
  try { return parseBackup(JSON.parse(text), schema); } catch { return null; }
}
export function emptyBackup(schema?: MemberSchema): MemberBackup & { progress: Progress } {
  const member = emptyMember(schema);
  const progress = { ...EMPTY_PROGRESS, completed: {} };
  return member.version === 1 ? { version: 1, member, choices: null, progress }
    : { version: 2, member, choices: null, progress };
}
