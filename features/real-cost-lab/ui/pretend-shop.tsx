"use client";

import React, { useState } from "react";
import { memberInput } from "../../../lib/member/ui";
import { bundleCost, bundles, items, paidPeriods, pounds, trialCost, trials } from "../logic/cost";
import styles from "./lab.module.css";

export function PretendShop() {
  const [itemIndex, setItemIndex] = useState(0);
  const [bundleIndex, setBundleIndex] = useState(0);
  const [trialIndex, setTrialIndex] = useState(0);
  const [periodIndex, setPeriodIndex] = useState(2);
  const item = items[itemIndex];
  const bundle = bundles[bundleIndex];
  const trial = trials[trialIndex];
  const periods = paidPeriods[periodIndex];
  const purchase = bundleCost(item, bundle);
  const renewal = trialCost(trial, periods);

  return <section aria-labelledby="cost-shop" className={styles.panel}>
    <h2 id="cost-shop">Pretend shop</h2>
    <p>These are made-up examples in pounds. Changing a choice only changes the calculation.</p>
    <fieldset className={styles.group}>
      <legend>Work out the cost of game credits</legend>
      <label>Item
        <select style={memberInput} value={itemIndex} onChange={(event) => setItemIndex(Number(event.target.value))}>
          {items.map(({ name, credits }, index) => <option key={name} value={index}>{name} · {credits} credits</option>)}
        </select>
      </label>
      <label>Credit bundle
        <select style={memberInput} value={bundleIndex} onChange={(event) => setBundleIndex(Number(event.target.value))}>
          {bundles.map(({ credits, price }, index) => <option key={credits} value={index}>{credits} credits · {pounds(price)}</option>)}
        </select>
      </label>
    </fieldset>
    <div role="status" className={styles.result}>
      <p>{item.credits} credits needed. Assume you start at zero and use whole bundles of {bundle.credits} credits.</p>
      <p>{purchase.quantity} {purchase.quantity === 1 ? "bundle" : "bundles"} × {pounds(bundle.price)} = {pounds(purchase.subtotal)}. {purchase.creditsLeft} credits left over.</p>
      <p>{purchase.total === null ? "Taxes and fees are unknown. The final total is unknown." : `Taxes are included and there are no extra fees in this example. Total ${pounds(purchase.total)}.`}</p>
    </div>
    <fieldset className={styles.group}>
      <legend>Work out what happens after a trial</legend>
      <label>Fictional subscription
        <select style={memberInput} value={trialIndex} onChange={(event) => setTrialIndex(Number(event.target.value))}>
          {trials.map(({ name }, index) => <option key={name} value={index}>{name}</option>)}
        </select>
      </label>
      <label>Paid billing periods to model
        <select style={memberInput} value={periodIndex} onChange={(event) => setPeriodIndex(Number(event.target.value))}>
          {paidPeriods.map((count, index) => <option key={count} value={index}>{count}</option>)}
        </select>
      </label>
    </fieldset>
    <div role="status" className={styles.result}>
      <p>{trial.trialDays === null ? "Trial length and trial charge are unknown." : `The first ${trial.trialDays} days are free.`}</p>
      <p>{trial.autoRenews ? `The example rolls into ${pounds(trial.rate)} per ${trial.interval} at the end of the trial unless renewal is stopped.` : "Whether the trial renews, its price and the billing interval are unknown."}</p>
      {periods === 0 ? <p>With zero paid periods, the renewal cost is {pounds(0)}. This assumes zero renewal charges.</p> :
        renewal.subtotal === null || trial.rate === null ? <p>The cost of {periods} paid {periods === 1 ? "period" : "periods"} is unknown.</p> :
          <p>{periods} × {pounds(trial.rate)} = {pounds(renewal.subtotal)} after the trial, assuming the rate stays the same.</p>}
      {trial.taxesIncluded && renewal.total !== null ? <p>Taxes are included and there are no extra fees in this example. Renewal total {pounds(renewal.total)}.</p> :
        <p>Taxes and fees are unknown.{periods > 0 && " The all-in renewal total is unknown."}</p>}
      <p>Check the terms to find out how and when to stop renewal.</p>
    </div>
  </section>;
}
