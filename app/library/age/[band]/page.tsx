import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AGE_BANDS, getAgeBand, contentForBand } from "@/lib/content";
import { Mdx } from "@/components/Mdx";
import { requireLibraryAccess } from "@/lib/guard";

export async function generateMetadata(props: {
  params: Promise<{ band: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  return { title: `Ages ${params.band} pack` };
}

/**
 * Age-band pack (`19`) — the navigation spine. Renders the band's pack, then the
 * playbooks/platforms tagged for this band (the "do it this weekend" bundle).
 */
export default async function AgeBandPage(props: {
  params: Promise<{ band: string }>;
}) {
  const params = await props.params;
  await requireLibraryAccess();
  if (!AGE_BANDS.includes(params.band as (typeof AGE_BANDS)[number])) notFound();
  const pack = getAgeBand(params.band);
  const related = contentForBand(params.band);
  const platforms = related.filter((d) => d.type === "platform");
  const playbooks = related.filter(
    (d) => d.type === "playbook" || d.type === "module",
  );

  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">
            <Link href="/library">Library</Link> &nbsp;/&nbsp; Age-band pack
          </p>
          <h1 className="page-title">Ages {params.band}</h1>
          {pack?.summary && <p className="page-lede">{pack.summary}</p>}
          {pack?.updatedAt && (
            <div className="trust-rail">
              <span className="chip chip-green">Updated {pack.updatedAt}</span>
            </div>
          )}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container narrow">
          {pack ? (
            <Mdx source={pack.body} />
          ) : (
            <p className="page-lede">This pack is being prepared.</p>
          )}
        </div>
      </section>

      {playbooks.length > 0 && (
        <BandList eyebrow="For this age" title="Playbooks that apply." docs={playbooks} base="/library/playbooks" />
      )}
      {platforms.length > 0 && (
        <BandList eyebrow="For this age" title="Platform guides that apply." docs={platforms} base="/library/platforms" soft />
      )}
    </main>
  );
}

function BandList({
  eyebrow,
  title,
  docs,
  base,
  soft,
}: {
  eyebrow: string;
  title: string;
  docs: { slug: string; title: string; summary: string }[];
  base: string;
  soft?: boolean;
}) {
  return (
    <section className={`section${soft ? " section-soft" : ""}`}>
      <div className="container">
        <div className="section-header">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2 className="section-title">{title}</h2>
          </div>
        </div>
        <div className="card-grid">
          {docs.map((d) => (
            <Link key={d.slug} className="card" href={`${base}/${d.slug}`} style={{ textDecoration: "none" }}>
              <h3>{d.title}</h3>
              {d.summary && <p>{d.summary}</p>}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
