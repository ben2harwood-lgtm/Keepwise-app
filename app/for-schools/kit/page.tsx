import React from "react";
import Link from "next/link";
import { KitPage, titles } from "./kit";

export default function Page() {
  return (
    <KitPage>
      <p>Choose a short item to copy, a demonstration to show or a sheet to print.</p>
      <ul>
        {Object.entries(titles).map(([slug, title]) => (
          <li key={slug}><Link href={`/for-schools/kit/${slug}`}>{title}</Link></li>
        ))}
      </ul>
    </KitPage>
  );
}
