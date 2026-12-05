import { nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";

export const previewMissionVersion = 1;
export const previewRevisitId = "SIM-01-A";

/** This draft slice records one adult mission revision and whether its first practice case was opened. */
export type MissionProgress = {
  version: 1;
  missionVersion: typeof previewMissionVersion;
  completedOn: string | null;
  openedCase: typeof previewRevisitId | null;
};

export const blankProgress: MissionProgress = {
  version: 1, missionVersion: previewMissionVersion, completedOn: null, openedCase: null,
};

export function readSlice(value: unknown): MissionProgress | null {
  const record = readRecord<MissionProgress>(value, {
    version: oneOf([1]),
    missionVersion: oneOf([previewMissionVersion]),
    completedOn: nullable(validDay),
    openedCase: nullable(oneOf([previewRevisitId])),
  });
  return record?.openedCase && !record.completedOn ? null : record;
}
