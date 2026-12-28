/**
 * What the opening version leaves out. All three are off until an outside check of the full version is clean.
 *
 * keep: keeping a record on the device, coming back to it, its line on the dashboard and its clean-up. Off, nothing is
 *   written or read, and the page clears when the adult leaves it or comes back to it with Back.
 * people: a plan each for several people, side by side. Off, there is one plan at a time, and starting one for another
 *   person or problem asks first, then starts blank.
 * dates: days we work out. Off, the page gives each rule in words and shows only the days the adult was given.
 *
 * Read when they are needed, never copied into a constant, so the tests can run both versions.
 */
export const SWITCHES: { keep: boolean; people: boolean; dates: boolean } = { keep: false, people: false, dates: false };
