// The exact r1 build walk (tests/gate/exact-release.ts) uses these against a real signed-in member.
import { expect, it } from "vitest";
import { checkSignedIn, signedInSeeds } from "../../scripts/gate/signed-in-claims.mjs";

const base = "http://localhost:3101";
const pending = { id: "CLM-123", status: "pending-ben", surfaces: ["/library"], wording: "Nobody has **approved** this line." };

function site(pages: Record<string, { copy: string; links?: string[] }>) {
  const visited: string[] = [];
  const newPage = async () => {
    let at = "";
    const here = () => pages[at.slice(base.length)];
    return {
      goto: async (href: string) => { at = href; visited.push(href.slice(base.length)); return { ok: () => !!here(), status: () => here() ? 200 : 404 }; },
      url: () => at,
      locator: () => ({
        innerText: async () => here().copy,
        evaluateAll: async (read: (all: { href: string }[]) => string[]) => read((here()?.links ?? []).map((path) => ({ href: new URL(path, base).href }))),
      }),
      close: async () => {},
    };
  };
  return { newPage, visited };
}

it("starts from the member pages and from public pages that are built on each request", () => {
  const seeds = signedInSeeds({ "/guides/a": {}, "/trust": {}, "/library/courses/a": {}, "/library/academy": {} });
  expect(seeds).toEqual(expect.arrayContaining(["/library", "/account", "/library/courses/a", "/terms"]));
  for (const path of ["/guides/a", "/trust", "/library/academy", "/library/playbooks/grooming"]) expect(seeds).not.toContain(path);
});

it("finds pending wording on a member page that only a link reaches", async () => {
  const { newPage, visited } = site({
    "/library": { copy: "Your library.", links: ["/library/courses/a#top", "/account/delete", "/guides/a", "/library/academy", "/library", "https://example.test/library/x"] },
    "/library/courses/a": { copy: "Nobody has approved this line." },
    "/account/delete": { copy: "Delete my account" },
  });
  const { pages, problems } = await checkSignedIn({ newPage, base, seeds: ["/library"], claims: [pending] });
  expect(pages).toEqual(["/account/delete", "/library", "/library/courses/a"]);
  expect(visited.sort()).toEqual(pages);
  expect(problems).toEqual([expect.stringContaining("signed in, /library/courses/a: CLM-123 is pending-ben")]);
});

it("opens a page with its query and fails when a page doesn't open", async () => {
  const { newPage, visited } = site({ "/account/receipt?purchase=1": { copy: "Paid." } });
  const run = await checkSignedIn({ newPage, base, seeds: ["/account/receipt", "/library/gone"], claims: [], query: { "/account/receipt": "?purchase=1" } });
  expect(visited.sort()).toEqual(["/account/receipt?purchase=1", "/library/gone"]);
  expect(run.problems).toEqual(["signed in, /library/gone: HTTP 404"]);
});
