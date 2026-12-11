import Link from "next/link";
import type { Metadata } from "next";
import { AGE_BANDS, byType } from "@/lib/content";
import { canAccessLibrary } from "@/lib/guard";
import { getCurrentUser } from "@/lib/access";
import { endDateWords, renewalOpen } from "@/lib/membership";
import { RENEWAL_PATH } from "@/lib/launch";
import { LibraryLocked } from "@/components/LibraryLocked";
import { getPlatformCatalogue } from "@/lib/catalogue";
import { PlatformExplorer } from "@/components/PlatformExplorer";
import { RefundRequest } from "@/components/RefundRequest";
import { refundablePurchase } from "@/lib/billing/refund";
import styles from "./dashboard.module.css";
import { FamilyAgreementScreen } from "@/components/FamilyAgreementBuilder";

export const metadata: Metadata = { title: "Guidance library" };

/**
 * Library hub (spec §7.6). NAVIGATION SPINE = age band: the buyer's band leads,
 * everything else is one tap away. Playbooks preserve `18`'s grouping (Core Five
 * first). Gated: visitors without access get the locked view (no content); deep
 * pages redirect here when denied.
 */
export default async function LibraryHubPage(props: { searchParams?: Promise<{ checkout?: string | string[]; agreement?: string | string[] }> }) {
  const searchParams = await props.searchParams;
  if (!(await canAccessLibrary())) return <LibraryLocked returned={searchParams?.checkout === "returned"} />;
  if (searchParams?.agreement === "shorts" || searchParams?.agreement === "bedtime") {
    return <FamilyAgreementScreen initialMode={searchParams.agreement} preview={process.env.LAUNCH_ALL === "1"} />;
  }
  // The launch skeleton's member home. The July hub below stays in place for LAUNCH_ALL=1 (lib/launch.ts).
  if (process.env.LAUNCH_ALL !== "1") return <MemberHome />;

  const platforms = getPlatformCatalogue();
  const playbooks = byType("playbook");
  const modules = byType("module");

  const coreFive = playbooks.filter((p) => /core/i.test(p.group));
  const otherPlaybooks = playbooks.filter((p) => !/core/i.test(p.group));

  return (
    <main>
      <section className="page-hero">
        <div className="container">
          <p className="eyebrow">Guidance library</p>
          <h1 className="page-title">Start with your child&apos;s age.</h1>
          <p className="page-lede">
            Everything is navigable by age band. Open your band first — your plan
            links straight to the guides and playbooks that apply to your child.
          </p>
          <p><Link href="/library/x/ultimate-demo">Browse the KeepWise Ultimate preview</Link></p>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <div>
              <p className="eyebrow">By age band</p>
              <h2 className="section-title">Your age-band pack.</h2>
            </div>
          </div>
          <div className="card-grid">
            {AGE_BANDS.map((band) => (
              <Link
                key={band}
                className="card"
                href={`/library/age/${band}`}
                style={{ textDecoration: "none" }}
              >
                <h3>Ages {band}</h3>
                <p>The settings, conversations and risks that matter at this stage.</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="container"><EveningJourneys /></div>

      <LibrarySection
        eyebrow="Threat playbooks"
        title="The core five — start here."
        docs={coreFive}
        base="/library/playbooks"
      />
      <LibrarySection
        eyebrow="Threat playbooks"
        title="The full set."
        docs={otherPlaybooks}
        base="/library/playbooks"
        soft
      />
      <LibrarySection
        eyebrow="Foundations"
        title="Cross-cutting modules."
        docs={modules}
        base="/library/playbooks"
      />
      <PlatformExplorer catalogue={platforms} />

      <section className="section">
        <div className="container two-card-grid">
          <Link className="card" href="/library/first-phone" style={{ textDecoration: "none" }}>
            <h3>First phone walkthrough</h3>
            <p>Set up the phone, agree the ground rules and check in after three days.</p>
          </Link>
          <Link className="card" href="/library/conversations" style={{ textDecoration: "none" }}>
            <h3>Conversation library</h3>
            <p>The words to use — and the &quot;what not to say&quot; card.</p>
          </Link>
          <Link className="card" href="/library/whats-changing" style={{ textDecoration: "none" }}>
            <h3>What&apos;s changing</h3>
            <p>Monthly notes on what changed and what to check next.</p>
          </Link>
          <Link className="card" href="/library/family-agreement" style={{ textDecoration: "none" }}>
            <h3>Family Agreement builder</h3>
            <p>Build and print a household agreement together.</p>
          </Link>
          <Link className="card" href="/library/start" style={{ textDecoration: "none" }}>
            <h3>Your Household Plan</h3>
            <p>Your personalised plan and first three actions.</p>
          </Link>
        </div>
      </section>
    </main>
  );
}

const FAMILY_ACTIONS = [
  {
    title: "Check something",
    text: "Work through a decision about a new app or game.",
    links: [
      { href: "/library/tools/new-app-decision", label: "Check a new app or game" },
      { href: "/library/tools", label: "Browse household tools" },
    ],
  },
  {
    title: "Set something up",
    text: "Work through phone settings or find instructions for an app, device or console.",
    links: [
      { href: "/library/first-phone", label: "First-phone set-up" },
      { href: "/library/platforms", label: "Find an app or device guide" },
    ],
  },
  {
    title: "Learn and practise",
    text: "Take a short parent course or try a conversation with fictional replies.",
    links: [
      { href: "/library/courses", label: "Browse parent courses" },
      { href: "/library/practice", label: "Practise a conversation" },
    ],
  },
  {
    title: "Our family plan",
    text: "Open the household planner to see the progress saved in this browser.",
    links: [{ href: "/library/household", label: "Open household planner" }],
  },
  {
    title: "What’s changed",
    text: "Read dated updates and see what you may want to check again.",
    links: [{ href: "/library/whats-changing", label: "Read the updates" }],
  },
  {
    title: "Get help",
    text: "Find official help when something has happened or you’re worried about immediate harm.",
    links: [{ href: "/emergency", label: "Find official help" }],
  },
];

const MEMBER_CARDS = [
  { href: "/plan", title: "Your plan" },
  { href: "/library/first-phone", title: "Set-up steps" },
  { href: "/library/first-phone/pack", title: "Your printable pack" },
];

/**
 * The end date shows only while MEMBERSHIP_ACCESS_DAYS is on (KW-A8D), plainly and with no countdown.
 * The refund request shows only within 14 days of a paid, unrefunded purchase (KW-REFUND-REQ).
 */
async function MemberHome() {
  const user = await getCurrentUser();
  const endsAt = user?.accessEndsAt ?? null;
  const refund = await refundablePurchase(user);
  return (
    <main className={styles.dashboard} data-member-home>
      <div className="container">
        <div className={styles.intro}>
          <h1 className="page-title">Your family dashboard</h1>
          <Link href="/account">Your account</Link>
        </div>
        {endsAt && <p data-membership-end>
          {user?.viaHousehold ? `Your household's membership runs until ${endDateWords(endsAt)}.` : `Your membership runs until ${endDateWords(endsAt)}.`}
          {!user?.viaHousehold && renewalOpen(endsAt) && <span data-kw-buy> <Link href={RENEWAL_PATH}>Renew the membership</Link></span>}
        </p>}
        <RefundRequest purchase={refund} />

        <section className={styles.featured} aria-labelledby="household-heading" data-household-entry>
          <div>
            <h2 id="household-heading">Your household map</h2>
            <p>Three questions draw your household: each person, their devices, apps and AI tools. Then you get this week’s three actions, kept current as things change.</p>
            <Link className={`button button-primary ${styles.sample}`} href="/library/household">Open your household</Link>
          </div>
        </section>

        <section className={styles.featured} aria-labelledby="first-phone-heading">
          <div>
            <h2 id="first-phone-heading">Setting up a first phone?</h2>
            <p>Answer four questions, work through the settings together and print a checklist you can keep.</p>
            <Link className={`button button-primary ${styles.sample}`} href="/sample">Try a sample family plan</Link>
          </div>
          <nav aria-label="First-phone journey">
            <ol>
              {MEMBER_CARDS.map(({ href, title }) => (
                <li key={href}><Link href={href}>{title}</Link></li>
              ))}
            </ol>
          </nav>
        </section>

        <EveningJourneys />

        <div className="card-grid">
          {FAMILY_ACTIONS.map(({ title, text, links }) => (
            <article className={`card ${styles.action}`} key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
              <ul>
                {links.map(({ href, label }) => <li key={href}><Link href={href}>{label}</Link></li>)}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}

function LibrarySection({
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
  if (docs.length === 0) return null;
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
            <Link
              key={d.slug}
              className="card"
              href={`${base}/${d.slug}`}
              style={{ textDecoration: "none" }}
            >
              <h3>{d.title}</h3>
              {d.summary && <p>{d.summary}</p>}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function EveningJourneys() {
  return <section className="card" aria-labelledby="evening-heading">
    <h2 id="evening-heading">Make room for a calmer evening</h2>
    <p>Keep an activity you value, try one change for seven days and review it together.</p>
    <ul>
      <li><Link href="/library?agreement=shorts">Shorts swallows the evening</Link></li>
      <li><Link href="/library?agreement=bedtime">The class chat wakes them, but the phone is essential</Link></li>
    </ul>
  </section>;
}
