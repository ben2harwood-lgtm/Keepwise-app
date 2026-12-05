import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import type { VersionRef } from "../../contracts/primitives";
import { requireLibraryAccess } from "../../lib/guard";
import { selectContent, type ContentContext } from "./catalogue";
import { openCatalogue } from "./read-catalogue";

/** Call inside a dynamic server page after checking that its capability is released. */
export async function loadPublishedContent(ref: VersionRef, context: ContentContext) {
  noStore();
  await requireLibraryAccess();
  const catalogue = await openCatalogue();
  return selectContent(catalogue, ref, context, new Date().toISOString().slice(0, 10));
}
