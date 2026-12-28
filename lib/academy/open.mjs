/**
 * The academy addresses that members can open, one by one. Empty until Ben approves the wording of each page.
 *
 * Add an address here only once every line on it is recorded as approved in the claims register. No test checks that
 * yet: tests/academy/unreviewed-stays-closed.test.ts only fails for a line no age-group reviewer passed. List pages (the academy home, an age
 * track, the practice and mission lists) show only what is open here, so the academy can open a few lessons at a time.
 * Stories and missions also need their record published (content/_schema/README.md).
 * Plain JavaScript because the Node launch gate loads it too.
 *
 * @type {readonly string[]}
 */
export const ACADEMY_OPEN = [];

/**
 * True for an open address, and for the list pages above it.
 * @param {string} path
 * @param {readonly string[]} open
 */
export const academyOpens = (path, open = ACADEMY_OPEN) =>
  /^\/library\/(academy|advanced)(\/|$)/.test(path) && open.some((address) => address === path || address.startsWith(`${path}/`)
    || (path === `/library/academy/${address.split("/")[4]}` && address.split("/").length === 6));
