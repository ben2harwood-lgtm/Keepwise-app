/**
 * A warning for a child, or anyone else, whose phone or computer is being checked, beside sensitive help. It answers Astra's
 * check of the children's privacy assessment (27 December 2026, R09 J01-1 and answer 3). It uses "a device they can't check"
 * instead of "a safe device", as the other shared lines do.
 *
 * HELD. It shows nowhere until the outside check is clean and Ben has signed it. The change that sets this to false records
 * that approval too; tests/safety/watched-device.test.tsx fails otherwise.
 */
export const watchedDeviceHeld = (): boolean => true;

export const WATCHED_DEVICE = "If you're in immediate danger, call 999. Someone who checks this device may see pages you visit or calls you make. If you can, use a device they can't check. If you're under 19, you can call Childline free on 0800 1111, day or night.";

/** The free guides about bullying, sexual pictures and AI companions. There is no free guide about blackmail: that help is on /emergency. */
const GUIDES = ["cyberbullying", "nudify-apps", "deepfake-of-your-child", "ai-companions",
  // The new addresses of the second and third, once the site guides move them.
  "ai-photo-apps", "picture-help"];
export const guideNeedsWarning = (slug: string): boolean => GUIDES.includes(slug);
