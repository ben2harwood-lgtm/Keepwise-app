import { notFound } from "next/navigation";
import { getAdultSession } from "../../lib/auth/session";
import { circleEnabled, circlePayer, circleTester } from "../../lib/circle/entitlement";
import { Circle } from "./Circle";
import { circleAction } from "./action";

export const dynamic = "force-dynamic";
export const metadata = {
  title: process.env.LAUNCH_ALL === "1" ? "Circle" : "Adult sign in",
  robots: { index: false, follow: false },
};

function Unavailable() {
  return <main className="container narrow kw-home-section">
    <div className="kw-glass kw-home-card">
      <h1 className="page-title">Circle is not available yet</h1>
    </div>
  </main>;
}

export default async function Page() {
  const preview = process.env.LAUNCH_ALL === "1";
  if (!circleEnabled()) return preview ? <Unavailable /> : notFound();
  const session = await getAdultSession();
  if (session.status !== "authenticated") {
    if (preview) return <Unavailable />;
    return <main className="container narrow">
      <h1 className="page-title">Use your own adult account</h1>
      <p>Sign in or create a free login in a new tab. Then reopen your personal link in this browser.</p>
      <a className="button button-primary" href="/sign-in" target="_blank" rel="noreferrer">Adult sign in (new tab)</a>
    </main>;
  }
  const { user } = session;
  if (!circleTester(user.email)) return preview ? <Unavailable /> : notFound();
  return <Circle callAction={circleAction} payer={circlePayer(user)} />;
}
