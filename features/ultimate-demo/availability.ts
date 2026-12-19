import type { CapabilityManifest } from "../../contracts/capability";
import { isLaunchPath } from "../../lib/launch";
import { isFreeSiteOnly, isFreeSitePath } from "../../lib/release";

/** Existing journeys predate capability registrations. Their route settings are the only claim here. */
const legacy = [
  { title: "First-phone sample", href: "/sample", access: "Public route" },
  { title: "First-phone set-up", href: "/library/first-phone", access: "Member route" },
  { title: "Courses", href: "/library/courses", access: "Member route" },
  { title: "Household tools", href: "/library/tools", access: "Member route" },
  { title: "Emergency signposting", href: "/emergency", access: "Public route" },
] as const;

export function getAvailability(
  manifests: readonly CapabilityManifest[],
  { launchPath = isLaunchPath, preview = false }: { launchPath?: typeof isLaunchPath; preview?: boolean } = {},
) {
  const freeOnly = isFreeSiteOnly();
  const configured = legacy.filter(({ href }) => launchPath(href) && (!freeOnly || isFreeSitePath(href)));
  const capabilities = manifests
    .filter(({ reviewStatus }) => reviewStatus === "draft" || reviewStatus === "published")
    .map((manifest) => {
      const href = `/library/x/${manifest.slug}`;
      // Content approval (published) and the build's release switch are separate facts; neither is a hosted release.
      const approved = manifest.reviewStatus === "published";
      const published = approved && manifest.release === "enabled";
      const launched = !freeOnly && published && launchPath(href);
      return {
        id: manifest.id,
        title: manifest.title,
        state: launched ? "Included in launch configuration"
          : published ? "Awaiting an open launch route"
          : approved ? "Content approved, switched off in this build"
          : "Preview",
        href: launched || (preview && !freeOnly) ? href : undefined,
      };
    }).sort((a, b) => a.title.localeCompare(b.title, "en-GB"));
  return { configured, capabilities };
}
