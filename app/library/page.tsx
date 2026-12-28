import type { ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AGE_BANDS, byType } from "@/lib/content";
import { canAccessLibrary } from "@/lib/guard";
import { getCurrentUser } from "@/lib/access";
import { renewalNotice } from "@/components/RenewalNotice";
import { AdultPage } from "@/components/household/AdultPage";
import { adultTag } from "@/lib/household/adult-tag";
import { LibraryLocked } from "@/components/LibraryLocked";
import { getPlatformCatalogue } from "@/lib/catalogue";
import { PlatformExplorer } from "@/components/PlatformExplorer";
import { RefundRequest } from "@/components/RefundRequest";
import { refundablePurchase } from "@/lib/billing/refund";
import styles from "./dashboard.module.css";
import { FamilyAgreementScreen } from "@/components/FamilyAgreementBuilder";
import { HouseholdGlance } from "@/components/household/HouseholdGlance";
import { StorageNotice } from "@/components/household/StorageNotice";
import { forgetPlanKept, markPlanKept } from "@/lib/household/plan-kept";
import { getMemberSchema } from "@/lib/member/content";
import { approved } from "@/lib/household/copy";
import { DESIGN_CHANGES } from "@/lib/household/design-changes";
import { servedPath } from "@/lib/release";
import { MEMBER_AREAS } from "@/lib/member/areas";
import { FamilyChangesGlance } from "@/components/changes/FamilyChanges";
import { familyChanges } from "@/lib/changes/published";
import { childCardShown } from "@/lib/household/kids";
import { loadSearchIndex } from "@/features/library-search/index-source";
import { getCapabilities } from "@/features/_shell";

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
          <Link prefetch={false} className="card" href="/library/first-phone" style={{ textDecoration: "none" }}>
            <h3>First phone walkthrough</h3>
            <p>Set up the phone, agree the ground rules and check in after three days.</p>
          </Link>
          <Link prefetch={false} className="card" href="/library/conversations" style={{ textDecoration: "none" }}>
            <h3>Conversation library</h3>
            <p>The words to use — and the &quot;what not to say&quot; card.</p>
          </Link>
          <Link prefetch={false} className="card" href="/library/whats-changing" style={{ textDecoration: "none" }}>
            <h3>What&apos;s changing</h3>
            <p>Monthly notes on what changed and what to check next.</p>
          </Link>
          <Link prefetch={false} className="card" href="/library/family-agreement" style={{ textDecoration: "none" }}>
            <h3>Family Agreement builder</h3>
            <p>Build and print a household agreement together.</p>
          </Link>
          <Link prefetch={false} className="card" href="/library/start" style={{ textDecoration: "none" }}>
            <h3>Your Household Plan</h3>
            <p>Your personalised plan and first three actions.</p>
          </Link>
        </div>
      </section>
    </main>
  );
}


/**
 * Show the same membership status as the plan, including the legacy one-off renewal window.
 * The refund request shows only during the promised UK refund window (KW-REFUND-REQ).
 */
/** Decorative line icons for the member areas (stroke drawn in dashboard.module.css). */
const AREA_ICONS: Record<string, ReactNode> = {
  rhythm: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  devices: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
  ai: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  money: <><circle cx="12" cy="12" r="9" /><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 3 5 2 5 5a2.5 2.5 0 0 1-5 0M12 5.5v1.5M12 17v1.5" /></>,
  growing: <path d="M5 19c0-6 3-10 9-11M14 8c0 4 2 6 5 6M14 8c-1 4-4 6-9 6" />,
  household: <path d="M4 11l8-7 8 7v9H4zM10 20v-5h4v5" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16v.5" /></>,
};

async function MemberHome() {
  const user = await getCurrentUser();
  // The dashboard links to the account beside its title, so the notice never repeats that link underneath.
  const notice = await renewalNotice(user, { accountLinked: !!servedPath("/account") });
  const refund = await refundablePurchase(user);
  const changes = servedPath("/library/whats-changing") ? familyChanges() : null;
  // The renewal and refund details are this adult's own, so the page is marked with whose it is (R73 J01-1).
  const page = (
    <main className={`kw-backdrop ${styles.dashboard}`} data-member-home>
      <div className="container">
        <div className={styles.intro}>
          <h1 className={`page-title ${styles.title}`}>Your family dashboard</h1>
          {servedPath("/account") && <Link prefetch={false} href="/account">Your account</Link>}
        </div>
        {notice}
        <RefundRequest purchase={refund} />

        <StorageNotice baseSchema={getMemberSchema()} markKept={markPlanKept} forgetKept={forgetPlanKept} />
        {/* With the menu open and Ben's yes to eveningBesideTimes (lib/household/design-changes.ts), the calmer-evening
            links sit beside Our phone times, and the list of links at the foot of the page goes: the menu holds them.
            Otherwise the page is exactly as approved on 20 December. */}
        <HouseholdGlance baseSchema={getMemberSchema()} childCard={childCardShown()}
          updates={changes && changes.length > 0 && <FamilyChangesGlance changes={changes} baseSchema={getMemberSchema()} sharingEnabled />}
          search={approved("search") ? loadSearchIndex(getCapabilities(false)) : undefined}
          evening={eveningMoved() ? <EveningLinks /> : undefined} />

        {!eveningMoved() && <EveningJourneys />}

        {approved("directory") ? <section aria-labelledby="everything-heading" className={styles.areas}>
          <h2 id="everything-heading" className={styles.areasTitle}>Family tools and guides</h2>
          <div className="card-grid">
            {MEMBER_AREAS.map(({ id, title, text, links }) => {
              const [primary, ...others] = links.filter(link => servedPath(link.href));
              if (!primary) return null;
              return <article className={`kw-glass ${styles.action} ${styles.area}`} key={id} aria-labelledby={`area-${id}`}>
                <span className={styles.icon} aria-hidden="true"><svg viewBox="0 0 24 24">{AREA_ICONS[id]}</svg></span>
                <h3 id={`area-${id}`}>{title}</h3>
                <p>{text}</p>
                <Link className={styles.primary} href={primary.href}>{primary.label}<span aria-hidden="true">→</span></Link>
                {others.length > 0 && <details>
                  <summary>More · {title}</summary>
                  <ul>{others.map(({ href, label }) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
                </details>}
              </article>;
            })}
          </div>
        </section> : !eveningMoved() && <div className={styles.featured}>
          {[
            ["/plan", "Your plan"], ["/library/first-phone", "Set-up steps"],
            ["/library/first-phone/pack", "Your printable pack"], ["/library/tools", "Browse household tools"],
            ["/library/platforms", "Find an app or device guide"],
            ["/library/courses", "Browse parent courses"], ["/library/practice", "Practise a conversation"],
            ["/library/whats-changing", "Read the updates"], ["/emergency", "Find official help"],
          ].map(([href, label]) => servedPath(href) && <Link key={href} href={href}>{label}</Link>)}
        </div>}
      </div>
    </main>
  );
  return user ? <AdultPage owner={adultTag(user.id)}>{page}</AdultPage> : page;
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

/**
 * The menu's change to Today's foot (menu group open and design switch eveningBesideTimes on). Before it opens, the menu
 * needs four foot links it lacks: your plan, set-up steps, printable pack, household tools (EVENING_FOOT_LINKS_NOT_IN_MENU).
 */
const eveningMoved = () => approved("menu") && DESIGN_CHANGES.eveningBesideTimes;

function EveningLinks() {
  return <ul>
    <li><Link prefetch={false} href="/library?agreement=shorts">Shorts swallows the evening</Link></li>
    <li><Link prefetch={false} href="/library?agreement=bedtime">The class chat wakes them, but the phone is essential</Link></li>
  </ul>;
}

function EveningJourneys() {
  return <section className={`kw-glass ${styles.action} ${styles.evening}`} aria-labelledby="evening-heading">
    <h2 id="evening-heading">Make room for a calmer evening</h2>
    <p>Keep an activity you value, try one change for seven days and review it together.</p>
    <EveningLinks />
  </section>;
}
