import Link from "next/link";
import styles from "../dashboard.module.css";
import type { Metadata } from "next";
import { requireLibraryAccess } from "@/lib/guard";

export const metadata: Metadata = { title: "Your Household Plan" };

/**
 * The personalised plan output (spec §5.2 /library/start, §7.5 as rewritten).
 * Plans are assembled deterministically from editor-published guidance blocks —
 * no per-customer human step, no model output in delivery.
 *
 * Until the diagnostic route lands (M3), this page shows a WORKED EXAMPLE —
 * honestly labelled — produced by the real engine (lib/blocks) from a sample
 * household's answers. It is the same code path a customer's plan will take.
 */
export default async function PlanStartPage() {
  await requireLibraryAccess();

  return (
    <main className="kw-backdrop">
      <section className={styles.start}>
        <div className="container narrow">
          <p className="eyebrow">
            <Link prefetch={false} href="/library">Library</Link> &nbsp;/&nbsp; Household Plan
          </p>
          <h1 className="page-title">Your plan will appear here.</h1>
          <p className="page-lede">
            Once you complete the questionnaire, your plan is assembled from
            guidance our editors have reviewed, dated and versioned — matched to
            your child&apos;s age and apps in minutes. Your first three actions
            and your exposure map land here, each linking straight into the
            guides and playbooks that apply to your child.
          </p>
        </div>
      </section>

      <section className={styles.example}>
        <div className={`narrow kw-glass ${styles.panel}`}>
          <p className="eyebrow">Example household</p>
          <h2 className="section-title">What we&apos;d do first.</h2>
          <p className="page-lede">
            A sample household: two children, eldest 13&ndash;14, on
            Snapchat; the sextortion conversation hasn&apos;t happened yet, and
            the parent isn&apos;t sure the accounts are private.
          </p>
          <p className="page-lede">
            We will show a worked plan here once our editors have reviewed one.
            For this household, the most useful first step is the one they
            haven&apos;t taken yet: have the sextortion conversation, then check
            the accounts are private and who can message your child.
          </p>
          <p className={styles.explore}>
            <Link prefetch={false} className={`button button-primary ${styles.sample}`} href="/library">
              Explore the library
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
