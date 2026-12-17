import { notFound } from "next/navigation";
import { isLocalAdminEnabled } from "../../../lib/blocks/admin-gate";
import { getDb } from "../../../lib/db";
import { funnelEnabled } from "../../../lib/funnel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Free tool counts", robots: { index: false, follow: false } };

type Count = { day: string; metric: string; total: number };

async function readCounts(): Promise<Count[] | null> {
  try {
    const result = await getDb()?.rpc("kw_funnel_counts");
    return result && !result.error && Array.isArray(result.data) ? result.data : null;
  } catch { return null; }
}

export default async function FunnelPage() {
  if (!funnelEnabled() || !isLocalAdminEnabled()) notFound();
  const counts = await readCounts();
  return (
    <main className="narrow">
      <h1>Free tool counts</h1>
      <p>UK days, newest first. Repeat actions count again. Print includes cancelled dialogues.</p>
      {!counts ? <p>Counts unavailable.</p> : !counts.length ? <p>No counts recorded.</p> :
        <table>
          <caption>Recorded actions over the last 90 days</caption>
          <thead><tr><th scope="col">Day</th><th scope="col">Action</th><th scope="col">Count</th></tr></thead>
          <tbody>{counts.map(({ day, metric, total }) =>
            <tr key={day + metric}><th scope="row">{day}</th><td>{metric.replace(/_/g, " ")}</td><td>{total}</td></tr>
          )}</tbody>
        </table>}
    </main>
  );
}
