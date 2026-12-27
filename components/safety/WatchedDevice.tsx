import React from "react";
import { WATCHED_DEVICE, watchedDeviceHeld } from "../../lib/safety/watched-device";

/** The warning in lib/safety/watched-device.ts, near the top of a page with sensitive help. Not on paper, where it doesn't apply. */
export function WatchedDevice() {
  if (watchedDeviceHeld()) return null;
  return (
    <p className="no-print">
      {WATCHED_DEVICE.split(/\b(999|0800 1111)\b/).map((part, i) => (
        i % 2 ? <a key={part} href={`tel:${part.replace(/ /g, "")}`}>{part}</a> : part
      ))}
    </p>
  );
}
