import React from "react";
import { courseRoutes } from "../../../../components/course/worked-examples";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PaperSession } from "../../../../components/course/PaperSession";
import { mixedReview } from "../../../../components/course/mixed-review";
import { SESSION_ROUTES } from "../../../../components/course/sessions";
import { COURSE_SESSIONS } from "../../../../lib/course/sessions";
import styles from "../../../../components/course/PaperSession.module.css";

/** /course/[session]/paper — paper version of sessions 2 to 10 (Team 8). No script needed to read it. */
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(SESSION_ROUTES).map((session) => ({ session }));
}

export async function generateMetadata({ params }: { params: Promise<{ session: string }> }): Promise<Metadata> {
  const id = (await params).session;
  const meta = COURSE_SESSIONS.find((s) => s.id === id);
  return meta ? { title: `${meta.title}: paper version`, description: `Every case from session ${meta.number}, with answers for the adult.` } : {};
}

export default async function CourseSessionPaperPage({ params }: { params: Promise<{ session: string }> }) {
  const id = (await params).session;
  const meta = COURSE_SESSIONS.find((s) => s.id === id);
  const content = SESSION_ROUTES[id];
  if (!meta || !content) notFound();
  const routes = courseRoutes(meta.number, content.routes);
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <PaperSession number={meta.number} title={meta.title} routes={routes} review={mixedReview(meta.number)} />
      </main>
      <SiteFooter />
    </>
  );
}
