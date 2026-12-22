/**
 * The academy addresses that members can open, one by one. Empty until Ben approves the wording of each page.
 *
 * Add an address here only with his approval of every line on it: tests/academy/unreviewed-stays-closed.test.ts fails
 * for a page with a line no age-group reviewer passed or Ben hasn't approved. List pages (the academy home, an age
 * track, the practice and mission lists) show only what is open here, so the academy can open a few lessons at a time.
 * Stories and missions also need their record published (content/_schema/README.md).
 */
export const ACADEMY_OPEN: readonly string[] = [];

/** True for an open address, and for the list pages above it. */
export const academyOpens = (path: string, open: readonly string[] = ACADEMY_OPEN) =>
  /^\/library\/(academy|advanced)(\/|$)/.test(path) && open.some((address) => address === path || address.startsWith(`${path}/`)
    || (path === `/library/academy/${address.split("/")[4]}` && address.split("/").length === 6));
