import { servedPath } from "../release";
import { TRACKS, type Track } from "./tracks";

/** The tracks and lessons a member can open now. A closed lesson is left out, and so is a track with none open. */
export const openTracks = (): Track[] => TRACKS.flatMap((track) => {
  const activities = track.activities.filter(({ id }) => servedPath(`/library/academy/${track.id}/${id}`));
  return activities.length ? [{ ...track, activities }] : [];
});
