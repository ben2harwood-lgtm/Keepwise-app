import { isLaunchPath } from "../launch";
import type { Course, PreparedCourse } from "./types";

/**
 * What a parent may see under a course. The prepared courses also list the drafts we wrote them from, and those
 * file names stay on the server. A web page shows only if it is listed here, with its publisher and the date the
 * page itself gives. Leave the date out where the page has none. Checked 22 December 2026.
 */
const officialPages: Record<string, Course["sources"][number]> = Object.fromEntries([
  { title: "Use Screen Time to manage your child’s iPhone or iPad", publisher: "Apple Support", date: "2026-10-28",
    url: "https://support.apple.com/en-gb/108806" },
  { title: "Manage your child’s app permissions", publisher: "Google For Families Help",
    url: "https://support.google.com/families/answer/10436839?hl=en" },
  { title: "Taking photos in schools", publisher: "Information Commissioner’s Office",
    url: "https://ico.org.uk/for-the-public/schools/photos/" },
  { title: "Generative artificial intelligence (AI) in education", publisher: "Department for Education, for England", date: "2025-08-12",
    url: "https://www.gov.uk/government/publications/generative-artificial-intelligence-in-education/generative-artificial-intelligence-ai-in-education" },
].map((page) => [page.url, page]));

/** Our own guides open as pages, so they become links. Every other file is dropped. */
const ownGuide = /^content\/(platforms|playbooks)\/([a-z\d-]+)\.mdx$/;

export function publicCourse({ sources, ...course }: PreparedCourse): Course {
  return {
    ...course,
    sources: sources.flatMap(({ url }) => (url && officialPages[url]) || []),
    guides: sources.flatMap(({ title, file }) => {
      const match = ownGuide.exec(file ?? "");
      const href = match && `/library/${match[1]}/${match[2]}`;
      return href && isLaunchPath(href) ? [{ title, href }] : [];
    }),
  };
}
