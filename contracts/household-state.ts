import { AGE_BANDS, APP_IDS, type AgeBand, type AppId } from "../lib/first-phone/choices";
import { localLabel, parseEvidenceReceipt, type EvidenceReceipt } from "./evidence-receipt";
import { parseLearningResult, type LearningResult } from "./learning-result";
import {
  id, list, oneOf, readRecord, uniqueTextList, validDay, versionRefs, type VersionRef,
} from "./primitives";
import { parseTaskAction, type TaskAction } from "./task";

const DEVICE_KINDS = ["phone", "tablet", "computer", "console", "wearable", "router", "other"] as const;

interface DeviceSlot {
  id: string;
  label: string;
  kind: (typeof DEVICE_KINDS)[number];
}

interface ReviewDate {
  id: string;
  date: string;
}

/** Local household slice. Existing MemberState and backup readers remain the migration inputs. */
export interface HouseholdStateV2 {
  version: 2;
  ageBands: AgeBand[];
  devices: DeviceSlot[];
  adultAppSelections: AppId[];
  tasks: TaskAction[];
  reviewDates: ReviewDate[];
  learning: LearningResult[];
  agreements: VersionRef[];
  receipts?: EvidenceReceipt[];
}

export function parseHouseholdStateV2(value: unknown): HouseholdStateV2 | null {
  const state = readRecord<HouseholdStateV2>(value, {
    version: oneOf([2]),
    ageBands: uniqueTextList(oneOf(AGE_BANDS), AGE_BANDS.length),
    devices: list((entry) => readRecord<DeviceSlot>(entry, {
      id, label: localLabel, kind: oneOf(DEVICE_KINDS),
    }) !== null, 24),
    adultAppSelections: uniqueTextList(oneOf(APP_IDS), APP_IDS.length),
    tasks: list((entry) => parseTaskAction(entry) !== null, 200),
    reviewDates: list((entry) => readRecord<ReviewDate>(entry, { id, date: validDay }) !== null, 100),
    learning: list((entry) => parseLearningResult(entry) !== null, 200),
    agreements: versionRefs(24),
    receipts: list((entry) => parseEvidenceReceipt(entry) !== null, 60),
  }, ["receipts"]);
  if (!state) return null;

  // IDs may overlap across separate collections. Duplicates within one collection break reference resolution.
  const collections = [state.devices, state.tasks, state.reviewDates, state.learning, state.receipts ?? []];
  return collections.every((entries) => new Set(entries.map((entry) => entry.id)).size === entries.length)
    ? state : null;
}
