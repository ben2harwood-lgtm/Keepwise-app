import { beforeEach, expect, it, vi } from "vitest";
import { loadPublishedContent } from "../../../content/_schema/server";

const { canAccess, opened } = vi.hoisted(() => ({ canAccess: vi.fn(), opened: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_noStore: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("Redirect to library"); } }));
vi.mock("../../../lib/access", () => ({ getCurrentUser: vi.fn(), hasLibraryAccess: canAccess }));
vi.mock("../../../content/_schema/read-catalogue", () => ({ openCatalogue: () => {
  opened();
  return { academy: [], sources: [] };
} }));

const ref = { id: "CUR-01-L1", version: 1 };
const context = { locale: "en-GB", variant: "adult", platform: "synthetic-desktop" } as const;

beforeEach(() => {
  canAccess.mockReset();
  opened.mockClear();
});

it("runs the existing server entitlement check before opening the membership catalogue", async () => {
  canAccess.mockReturnValue(false);
  await expect(loadPublishedContent(ref, context)).rejects.toThrow("Redirect to library");
  expect(opened).not.toHaveBeenCalled();

  canAccess.mockReturnValue(true);
  await expect(loadPublishedContent(ref, context)).resolves.toBeUndefined();
  expect(opened).toHaveBeenCalledOnce();

  canAccess.mockReturnValue(false);
  await expect(loadPublishedContent(ref, context)).rejects.toThrow("Redirect to library");
  expect(opened).toHaveBeenCalledOnce();
});
