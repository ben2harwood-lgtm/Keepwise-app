import type { RecoveryMap } from "../state";

export const example: RecoveryMap = {
  startingPoints: {
    "primary-phone": "dependent",
    "primary-email": "dependent",
    "spare-device": "independent",
    "recovery-method": "independent",
    "cloud-account": "dependent",
    "mobile-account": "dependent",
    "usual-helper": "independent",
  },
  routes: [
    { target: "primary-phone", required: "primary-email", also: null, certainty: "known" },
    { target: "primary-email", required: "primary-phone", also: null, certainty: "known" },
    { target: "primary-email", required: "spare-device", also: "recovery-method", certainty: "known" },
    { target: "cloud-account", required: "primary-email", also: null, certainty: "known" },
    { target: "mobile-account", required: "usual-helper", also: null, certainty: "known" },
    { target: "cloud-account", required: "backup-email", also: null, certainty: "unknown" },
  ],
  access: [
    { resource: "location", recipient: "usual-helper", owner: "me", purpose: "coordination", reviewOn: "2026-12-01", certainty: "known" },
    { resource: "location", recipient: "usual-helper", owner: "unknown", purpose: "temporary", reviewOn: null, certainty: "unknown" },
    { resource: "recovery-role", recipient: "usual-helper", owner: "me", purpose: "recovery", reviewOn: null, certainty: "known" },
  ],
};
