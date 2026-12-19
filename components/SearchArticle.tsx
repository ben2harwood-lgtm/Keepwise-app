import React from "react";
import { brand } from "../lib/brand";
import { isSearchPage, liveSearchOrigin } from "../lib/search";

// Last catalogue edits in #120 and #135. Update alongside topic copy changes.
export const TOPICS_MODIFIED = "2026-12-13";

type Crumb = { path: string; name: string };

export function SearchArticle({ path, headline, dateModified, parent }: {
  path: string;
  headline: string;
  dateModified: string;
  parent?: Crumb;
}) {
  const origin = liveSearchOrigin();
  if (!origin || !isSearchPage(path)) return null;

  const crumbs = [{ path: "/", name: brand.name }];
  if (parent && isSearchPage(parent.path)) crumbs.push(parent);
  crumbs.push({ path, name: headline });

  // The trust centre names the founder. There are no individual article bylines.
  const organization = { "@type": "Organization", "@id": origin + "/#organization", name: brand.name };
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { ...organization, url: origin, founder: { "@type": "Person", name: "Ben" } },
      { "@type": "Article", headline, dateModified, url: origin + path, author: organization },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map(({ path, name }, index) => ({
          "@type": "ListItem", position: index + 1, name, item: origin + path,
        })),
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{
    __html: JSON.stringify(data).replace(/</g, "\\u003c"),
  }} />;
}
