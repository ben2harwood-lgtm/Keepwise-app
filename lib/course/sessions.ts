/**
 * The ten sessions of "AI, Fakes & What to Trust" (FIN-FLAGSHIP, Team 8). Scripts of record:
 * docs/content/course/. `href` is set only for a session that has a playable page.
 */

export interface CourseSession {
  number: number;
  id: string;
  title: string;
  href?: string;
}

export const COURSE_TITLE = "AI, Fakes & What to Trust";

export const COURSE_SESSIONS: readonly CourseSession[] = [
  { number: 1, id: "the-voice-and-the-ask", title: "The voice and the ask", href: "/course/the-voice-and-the-ask" },
  { number: 2, id: "ai-writes-it-doesnt-know", title: "AI writes, it doesn't know", href: "/course/ai-writes-it-doesnt-know" },
  { number: 3, id: "a-source-can-exist", title: "A source can exist and still not back the claim", href: "/course/a-source-can-exist" },
  { number: 4, id: "what-never-goes-in", title: "What never goes in", href: "/course/what-never-goes-in" },
  { number: 5, id: "ai-and-schoolwork", title: "AI and schoolwork", href: "/course/ai-and-schoolwork" },
  { number: 6, id: "real-changed-or-cant-tell-yet", title: "Real, changed or can't tell yet", href: "/course/real-changed-or-cant-tell-yet" },
  { number: 7, id: "who-posted-it-first", title: "Who posted it first", href: "/course/who-posted-it-first" },
  { number: 8, id: "the-code-on-your-phone", title: "The code on your phone", href: "/course/the-code-on-your-phone" },
  { number: 9, id: "when-you-cant-tell", title: "When you can't tell", href: "/course/when-you-cant-tell" },
  { number: 10, id: "our-family-plan", title: "Our family plan", href: "/course/our-family-plan" },
];
