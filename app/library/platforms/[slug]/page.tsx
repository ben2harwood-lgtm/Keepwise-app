import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPlatform } from "../../../../lib/content";
import { ContentArticle } from "../../../../components/ContentArticle";
import { canAccessLibrary, requireLibraryAccess } from "../../../../lib/guard";
import { getAddedGuides } from "../../../../lib/member/content";
import { MemberFrame } from "../../../../lib/member/ui";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  // The title is member content too: the page guard below does not cover this separate lookup.
  const doc = (await canAccessLibrary()) ? getPlatform(params.slug) : undefined;
  return { title: doc ? doc.title : "App guide" };
}

/** Platform setting guide (`16`). Slug must be in the `07` slug table. */
export default async function PlatformPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const params = await props.params;
  await requireLibraryAccess();
  const doc = getPlatform(params.slug);
  if (!doc) {
    const guide = getAddedGuides().find((item) => item.id === params.slug);
    if (!guide) notFound();
    const sections = [
      ["What it is", guide.whatItIs], ["Why they may want it", guide.whyTheyWantIt],
      ["What parents can choose", guide.whatParentsCanChoose], ["Limits", guide.limits],
      ["Talk together", guide.conversation], ["Account eligibility", guide.eligibility],
    ];
    return <MemberFrame title={guide.title}>
      <p>{guide.category} · Prepared 12 November 2026</p>
      {sections.map(([title, text]) => <section key={title}><h2>{title}</h2><p>{text}</p></section>)}
      <p>Pointer to the maker’s help · {guide.source.url ? <a href={guide.source.url} rel="noreferrer">{guide.source.title}</a> : guide.source.title}</p>
      <p>Source consulted <time dateTime={guide.source.consulted}>{guide.source.consulted}</time></p>
      <p>Menus and eligibility can change. Follow the provider’s current help if a screen differs. No device testing is recorded for this guide.</p>
      <p><Link href="/library/platforms" prefetch={false}>Back to all app guides</Link></p>
    </MemberFrame>;
  }
  const article = <ContentArticle doc={doc} kicker="Platform guide" backLabel="Library" />;
  const isApple = doc.slug === "apple-screen-time";
  if (!isApple && doc.slug !== "google-family-link") return article;

  const platform = isApple ? "Apple Screen Time" : "Google Family Link";
  const supportUrl = isApple
    ? "https://support.apple.com/en-gb/108806"
    : "https://support.google.com/families/answer/7101025";

  return (
    <>
      <aside className="container narrow py-4" aria-label={`${platform} troubleshooting`}>
        <details>
          <summary className="cursor-pointer py-3 font-semibold">My screen looks different</summary>
          <p>Pause at the step that differs. Keep existing protections in place while you check the provider’s help.</p>
          <dl className="my-4 space-y-3">
            <div>
              <dt className="font-semibold">Version mismatch</dt>
              <dd>
                {isApple
                  ? "Check the iOS or iPadOS version on the device and look for Apple’s instructions for that version."
                  : "Check the Family Link app version and the supervised device’s operating system. Look for Google’s instructions for that combination."}
                {" If you can’t find matching steps, pause that change."}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Setting unavailable</dt>
              <dd>Look up the specific control in the provider’s help and check its device requirements. If the control is missing or greyed out, leave it unconfirmed and use the provider’s support before relying on it.</dd>
            </div>
            <div>
              <dt className="font-semibold">Account type differs</dt>
              <dd>
                {isApple
                  ? "Check Apple’s Family Sharing and Child Account requirements. If another adult manages the family group, ask them to check the control."
                  : "Check Google’s requirements for a supervised account. For a school-managed account or device, ask the school administrator which controls they manage."}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Region differs</dt>
              <dd>Check the provider’s availability and account requirements for your country or region. If the control is unavailable there, skip that step and check the local support guidance before relying on it.</dd>
            </div>
          </dl>
          <p><a className="underline" href={supportUrl} rel="noreferrer">Official help for {platform}</a>. We haven’t checked your device or settings.</p>
        </details>
      </aside>
      {article}
    </>
  );
}
