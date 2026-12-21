import { CourseOffline } from "@/components/course/CourseOffline";
import { ROUTES } from "@/components/course/session-01";
import { SESSION_ROUTES } from "@/components/course/sessions";
import { COURSE_SESSIONS } from "@/lib/course/sessions";
import { getGuides } from "@/lib/guides";
import { isLaunchPath } from "@/lib/launch";
import { isPreviewSite } from "@/lib/preview";
import { pwaEnabled } from "@/lib/pwa/config";
import { servedPath } from "@/lib/release";
import { getEvidenceCards } from "@/lib/trust/evidence";
import { Learn } from "./Learn";
import "./learn.css";

export const metadata = { title: "Learn" };

// Preview opens unpublished pages. Keep the reading lists on the public catalogue even there.
const published = ({ href }: { href: string }) => isLaunchPath(href) && !!servedPath(href);

function sessions() {
  if (!servedPath("/course")) return [];
  return COURSE_SESSIONS.flatMap(({ id, number, href, title }) => {
    if (!href || !servedPath(href)) return [];
    // The player gives different estimates by age. Only whole sessions are saved.
    const routes = number === 1 ? ROUTES : SESSION_ROUTES[id].routes;
    const minutes = routes.flatMap(({ how }) => {
      const range = how.match(/(\d+)(?: to (\d+))? min/);
      return range ? [Number(range[1]), Number(range[2] ?? range[1])] : [];
    });
    const duration = minutes.length ? `${Math.min(...minutes)}–${Math.max(...minutes)} min` : null;
    return [{ id, number, href, title, duration }];
  });
}

export default function LearnPage() {
  const guides = getGuides().map(({ slug, title }) => ({ href: `/guides/${slug}`, title })).filter(published);
  const research = getEvidenceCards().map(({ slug, advice }) => ({
    href: `/trust/evidence/${slug}`, title: advice,
  })).filter(published);
  const [heading, accent] = (isPreviewSite() ? "Learn together." : "Learn").split(" ");
  return (
    <main className="app-learn app-emerald">
      <h1>{heading}{accent && <span> {accent}</span>}</h1>
      <Learn sessions={sessions()} guides={guides} research={research} memberCourses={!!servedPath("/library/courses")} />
      {pwaEnabled() && <CourseOffline />}
    </main>
  );
}
