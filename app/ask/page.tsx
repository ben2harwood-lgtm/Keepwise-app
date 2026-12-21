import { notFound } from "next/navigation";
import { askEntitled } from "../../lib/ask/entitlement";
import { askEnabled } from "../../lib/ask/flag";
import { askCopy, reusedCopy } from "../../lib/ask/copy";
import { getAdultSession } from "../../lib/auth/session";
import { SIGNPOST, verifySignpost } from "../../lib/signpost";
import { Ask } from "./Ask";
import { askAction } from "./action";

export const dynamic = "force-dynamic";
export const metadata = {
  title: process.env.LAUNCH_ALL === "1" ? askCopy.heading : "Adult sign in",
  robots: { index: false, follow: false },
};

function Unavailable() {
  return <main className="kw-home-section"><div className="container narrow">
    <div className="kw-glass kw-home-card">
      <h1 className="page-title">{askCopy.unavailable}</h1>
    </div>
  </div></main>;
}

/** Dark (KW-ASK1): 404 unless the flag, a development or test build and a named tester all hold. Never in search. */
export default async function Page() {
  const preview = process.env.LAUNCH_ALL === "1";
  if (!askEnabled()) return preview ? <Unavailable /> : notFound();
  const session = await getAdultSession();
  if (session.status !== "authenticated") {
    if (preview) return <Unavailable />;
    return <main className="container narrow">
      <h1 className="page-title">{reusedCopy.signInHeading.text}</h1>
      <p>{askCopy.signIn}</p>
      <a className="button button-primary" href="/sign-in" target="_blank" rel="noreferrer">{reusedCopy.signInButton.text}</a>
    </main>;
  }
  if (!askEntitled(session.user)) return preview ? <Unavailable /> : notFound();
  verifySignpost();
  // The hash-pinned signpost, verbatim, without its markdown emphasis.
  return <Ask callAction={askAction} signpost={SIGNPOST.split("\n").map(line => line.replace(/\*\*/g, ""))} />;
}
