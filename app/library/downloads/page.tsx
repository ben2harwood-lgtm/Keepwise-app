import React from "react";
import type { Metadata } from "next";
import { GuidanceAudio } from "@/components/GuidanceAudio";
import { requireLibraryAccess } from "@/lib/guard";
import { libraryMedia } from "@/lib/media-manifest";

export const metadata: Metadata = { title: "Guidance downloads" };

export default async function DownloadsPage() {
  await requireLibraryAccess();
  const items = libraryMedia();

  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <h1 className="page-title">Guidance downloads</h1>
          {items.length === 0 && <p>No approved recordings or transcripts are available to download yet.</p>}
          {items.map((media, index) => <GuidanceAudio key={index} media={media} />)}
        </div>
      </section>
    </main>
  );
}
