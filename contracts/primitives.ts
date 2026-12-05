type Check = (value: unknown) => boolean;

/** Structural readers share the exact-key behaviour of the existing backup reader. */
export function readRecord<T extends object>(
  value: unknown,
  checks: { [Key in keyof T]-?: Check },
  optional: readonly (keyof T)[] = [],
): T | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const keys = Object.keys(checks) as (keyof T)[];
  if (Reflect.ownKeys(value).some((key) => !Object.prototype.hasOwnProperty.call(checks, key))) return null;
  for (const key of keys) {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (!property) {
      if (!optional.includes(key)) return null;
    } else if (!property.enumerable || !("value" in property) || !checks[key](property.value)) {
      return null;
    }
  }
  return value as T;
}

export function oneOf<const T extends readonly (string | number)[]>(allowed: T) {
  return (value: unknown): value is T[number] => allowed.some((entry) => entry === value);
}

export function nullable(check: Check): Check {
  return (value) => value === null || check(value);
}

export function list(check: Check, maximum: number, minimum = 0): Check {
  return (value) => {
    if (!Array.isArray(value) || value.length < minimum || value.length > maximum) return false;
    // Array.prototype.every alone skips holes in a non-JSON input.
    for (let index = 0; index < value.length; index += 1) {
      const property = Object.getOwnPropertyDescriptor(value, index);
      if (!property || !("value" in property) || !check(property.value)) return false;
    }
    return Reflect.ownKeys(value).length === value.length + 1;
  };
}

export function uniqueTextList(check: Check, maximum: number, minimum = 0): Check {
  const checkedList = list(check, maximum, minimum);
  return (value) => checkedList(value) && new Set(value as string[]).size === (value as string[]).length;
}

export function text(maximum: number) {
  return (value: unknown): value is string =>
    typeof value === "string" && value.length <= maximum && value.trim().length > 0
    && !/[\p{Cc}]/u.test(value.replace(/[\n\t]/g, ""));
}

export const id = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z\d][a-z\d._:-]{0,95}$/i.test(value);

export const slug = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 64 && /^[a-z\d]+(?:-[a-z\d]+)*$/.test(value);

export const versionTag = (value: unknown): value is string =>
  typeof value === "string" && /^[\da-z][\da-z._-]{0,31}$/i.test(value);

export const locale = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(value);

export const digest = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f\d]{64}$/i.test(value);

export function integer(minimum: number, maximum: number) {
  return (value: unknown): value is number =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

export const positiveVersion = integer(1, 2_147_483_647);
export const boolean = (value: unknown): value is boolean => typeof value === "boolean";

export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 100) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function utcTime(value: unknown): value is string {
  if (typeof value !== "string"
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
    || !validDay(value.slice(0, 10))) return false;
  const date = new Date(value);
  const canonical = value.length === 20 ? value.replace("Z", ".000Z") : value;
  return Number.isFinite(date.valueOf()) && date.toISOString() === canonical;
}

export function httpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048 || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

export interface VersionRef {
  id: string;
  version: number;
}

export function parseVersionRef(value: unknown): VersionRef | null {
  return readRecord<VersionRef>(value, { id, version: positiveVersion });
}

export const versionRefs = (maximum: number, minimum = 0) =>
  list((value) => parseVersionRef(value) !== null, maximum, minimum);
