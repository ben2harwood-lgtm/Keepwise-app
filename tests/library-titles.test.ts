/** A03 J02-4 and A04 J02-6: a member guide's title is not given to someone who can't open the guide. */
import { beforeEach, expect, it, vi } from "vitest";
import { getPlatform, getPlaybookOrModule, byType } from "../lib/content";

let access = false;
vi.mock("../lib/guard", () => ({
  canAccessLibrary: async () => access,
  requireLibraryAccess: async () => { if (!access) throw new Error("redirect:/library"); },
}));
beforeEach(() => { access = false; });

const platform = byType("platform")[0];
const playbook = byType("playbook")[0];
const title = async (path: string, slug: string) => {
  const page = await import(path);
  return (await page.generateMetadata({ params: Promise.resolve({ slug }) })).title;
};

it("shows a generic title until access is established", async () => {
  expect(platform && getPlatform(platform.slug)).toBeTruthy();
  expect(playbook && getPlaybookOrModule(playbook.slug)).toBeTruthy();
  expect(await title("../app/library/platforms/[slug]/page", platform.slug)).toBe("App guide");
  expect(await title("../app/library/playbooks/[slug]/page", playbook.slug)).toBe("Playbook");
});

it("shows the real title to a member", async () => {
  access = true;
  expect(await title("../app/library/platforms/[slug]/page", platform.slug)).toBe(platform.title);
  expect(await title("../app/library/playbooks/[slug]/page", playbook.slug)).toBe(playbook.title);
});
