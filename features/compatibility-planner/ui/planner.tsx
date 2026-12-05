"use client";

import React, { useMemo, useState, type FormEvent } from "react";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { comparePlans, parsePounds, updateSchedule, withinDraftWindow } from "../logic";
import { chromeVersions, goals, models, networks, profiles, routerChoices, subscriptions } from "../models";
import { chromeSchedule, extendedUpdates, previewSources } from "../preview-sources";
import { emptyPlanner, newDevice, readSlice, slots, type Costs, type Device, type Planner } from "../state";
import styles from "./planner.module.css";

const SLICE = "compatibility-planner";
const modelLabels = Object.fromEntries(Object.entries(models).map(([id, item]) => [id, item.label])) as Record<Device["model"], string>;
const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const monthName = new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "long", timeZone: "UTC" });

function Choice<T extends string>({ label, choices, value, change }: {
  label: string; choices: Record<T, string>; value: T; change: (value: T) => void;
}) {
  return <label>{label}
    <select value={value} onChange={(event) => change(event.currentTarget.value as T)}>
      {Object.entries(choices).map(([id, text]) => <option key={id} value={id}>{text as string}</option>)}
    </select>
  </label>;
}

function SupportSchedule({ model, day }: { model: Device["model"]; day: string }) {
  const schedule = updateSchedule(model, day);

  return <div>
    <h4>Automatic update schedule</h4>
    {schedule.month ? <p>Google lists <time dateTime={schedule.month}>{monthName.format(new Date(schedule.month + "-01T00:00:00Z"))}</time> for this model.{schedule.requiresOptIn ? " The date depends on opting into extended updates." : " The table gives a month only."}</p>
      : <p>Unknown. {models[model].updateMonth ? "The draft source is due for another check." : "There is no date for this exact model in this tracker."}</p>}
    {schedule.month && schedule.requiresOptIn && <p>Google says opting in removes Google Play and erases Android data on these older devices. <a href={extendedUpdates.url}>Read Google’s extended update conditions</a>.</p>}
    {schedule.state === "listed" && <p>Review the schedule again before handing over or replacing this device.</p>}
    {schedule.state === "approaching" && <p>The listed update month is approaching. Plan a backup and consider replacement before the schedule changes.</p>}
    {schedule.state === "this-month" && <p>This is the listed update month. Check the device’s schedule and plan a backup and replacement or a narrower use.</p>}
    {schedule.state === "passed" && <p>The listed month has passed. Check for the final-update notice, make a backup plan and consider replacement or limiting the device to offline, non-sensitive tasks.</p>}
    {model !== "other" && withinDraftWindow(chromeSchedule, day) && <p><a href={chromeSchedule.url}>Google’s guide to finding the update schedule on a Chromebook</a></p>}
  </div>;
}

function DeviceCard({ device, day, change, remove }: {
  device: Device; day: string; change: (values: Partial<Device>) => void; remove: () => void;
}) {
  return <fieldset>
    <legend>{device.slot === "first" ? "First device" : device.slot === "second" ? "Second device" : "Third device"}</legend>
    <Choice label="Model code" choices={modelLabels} value={device.model}
      change={(model) => change({ model, version: "unknown", profile: "unknown" })} />
    {device.model !== "other" && <>
      <Choice label="Operating system" choices={chromeVersions} value={device.version} change={(version) => change({ version })} />
      <Choice label="Account used to browse" choices={profiles} value={device.profile} change={(profile) => change({ profile })} />
    </>}
    <Choice label="Where this device browses" choices={networks} value={device.network} change={(network) => change({ network })} />
    <Choice label="Home router and DNS" choices={routerChoices} value={device.router} change={(router) => change({ router })} />
    <SupportSchedule model={device.model} day={day} />
    <button type="button" onClick={remove}>Remove {device.slot} device</button>
  </fieldset>;
}

function CostForm({ costs, hasSubscription, day, save }: {
  costs: Costs | null; hasSubscription: boolean; day: string; save: (cost: Costs) => void;
}) {
  const [error, setError] = useState("");
  const initial = (pence: number | null | undefined) => pence == null ? "" : (pence / 100).toFixed(2);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subscriptionMonthly = parsePounds(String(data.get("monthly") ?? ""));
    const routerUpfront = parsePounds(String(data.get("upfront") ?? ""));
    const limitAnnual = parsePounds(String(data.get("limit") ?? ""));
    if (subscriptionMonthly === undefined || routerUpfront === undefined || limitAnnual === undefined) {
      setError("Enter an amount in pounds with up to two decimal places, or leave it blank.");
      return;
    }
    setError("");
    save({ day, subscriptionMonthly, routerUpfront, limitAnnual });
  }

  return <form onSubmit={submit}>
    <p>Use your own estimates in pounds. Enter 0 for no extra cost and leave unknown amounts blank.</p>
    {hasSubscription && <label>Existing subscription per month (£)
      <input key={costs?.subscriptionMonthly} name="monthly" type="text" inputMode="decimal" maxLength={8} defaultValue={initial(costs?.subscriptionMonthly)} />
    </label>}
    <label>Extra router cost up front (£)
      <input key={costs?.routerUpfront} name="upfront" type="text" inputMode="decimal" maxLength={8} defaultValue={initial(costs?.routerUpfront)} />
    </label>
    <label>First-year spending limit (£)
      <input key={costs?.limitAnnual} name="limit" type="text" inputMode="decimal" maxLength={8} defaultValue={initial(costs?.limitAnnual)} />
    </label>
    <button type="submit">Save cost assumptions</button>
    {error && <p role="alert">{error}</p>}
    {costs && <p>Amounts entered <time dateTime={costs.day}>{costs.day}</time>.</p>}
  </form>;
}

const accountResult = {
  "documented-fit": "Google documents site controls for the selected supervised Chrome setup on this ChromeOS version.",
  "out-of-scope": "The selected version or profile is outside this Chromebook Family Link setup.",
  unknown: "Unknown. Check the ChromeOS version and supervised Chrome profile. For a managed device, ask the organisation that manages it.",
};
const routerResult = {
  "documented-fit": "Potential fit for domain filtering on home Wi-Fi if requests use the selected router’s filter.",
  "out-of-scope": "This home-router option does not cover the selected location or DNS route.",
  "home-only": "Potential fit at home only. Browsing away from home is outside this route.",
  unknown: "Unknown. Confirm where the device browses and which DNS service it would use.",
};

function Comparison({ planner, day }: { planner: Planner; day: string }) {
  const { deviceFits, options, overlap } = comparePlans(planner, day);
  const approved = planner.goal !== "category";
  const category = planner.goal !== "approved";

  return <section className={styles.panel} aria-labelledby="options-heading">
    <h2 id="options-heading">Compare your options</h2>
    {deviceFits.length === 0 && <p>Add a device to see how these options apply.</p>}
    <div className={styles.options}>
      {options.map((option) => <article key={option.id}>
        <h3>{option.title}</h3>
        {option.id === "existing" ? <p>Coverage is based on your selection. Check the subscription’s actual device, account and network scope.</p>
          : <ul>
            {approved && <li>{option.account ? "Account site rules for the supervised Chrome profile where the set-up fits." : "This option contains no account-specific site rules."}</li>}
            {category && <li>{option.account && "Chrome can try to filter explicit sites where the supervised profile fits. "}{option.router
              ? "The home-network option filters categories at the domain lookup stage, where the device uses the router’s DNS."
              : "The option contains no home-network domain filter."}</li>}
          </ul>}
        <p>First-year estimate {option.annual === null ? "unknown" : money.format(option.annual / 100)}
          {option.overBudget === true ? " · over your limit" : option.overBudget === false ? " · within your limit" : ""}.</p>
      </article>)}
    </div>
    <p>The estimates count the entered router cost or 12 months of the entered subscription. The built-in option assumes an existing compatible device and account with no extra cost included. Allow for any hardware, internet or changeover fees separately.</p>
    {(overlap.account || overlap.category) && <p>Your reported subscription overlaps with {overlap.account && "account site rules"}{overlap.account && overlap.category && " and "}{overlap.category && "domain filtering"}. Compare where each works before paying for both.</p>}
    {approved && category && <p>Chrome and home DNS can overlap on adult-site filtering. Chrome applies rules to an account and browser. The router route covers domain lookups that use its DNS at home.</p>}
    {deviceFits.length > 0 && <ul>
      {deviceFits.map(({ device, account, router }) => <li key={device.slot}>
        <strong>{models[device.model].label} ({device.slot} device)</strong>
        <dl>
          <dt>Account and browser</dt><dd>{accountResult[account]}</dd>
          <dt>Home network</dt><dd>{routerResult[router]}</dd>
        </dl>
      </li>)}
    </ul>}
  </section>;
}

export function CompatibilityPlanner({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const planner = state.version === 2 ? readSlice(state.slices[SLICE]) ?? emptyPlanner : emptyPlanner;

  function change(edit: (current: Planner) => Planner) {
    update((current) => current.version === 2 ? {
      ...current,
      slices: { ...current.slices, [SLICE]: edit(readSlice(current.slices[SLICE]) ?? emptyPlanner) },
    } : current);
  }

  if (!ready) return <p role="status">Reading choices saved in this browser…</p>;
  const day = todayLocal();

  return <>
    <p>This draft uses provider documentation and the choices you enter. Choices are saved in this browser and included in its household backup. Use sample choices on a shared device.</p>
    <section className={styles.panel} aria-labelledby="devices-heading">
      <h2 id="devices-heading">Device list</h2>
      <p>Select exact model codes. Changing a model clears its version and profile assumptions.</p>
      {[...planner.devices].sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)).map((device) =>
        <DeviceCard key={device.slot} device={device} day={day}
          change={(values) => change((current) => ({
            ...current, devices: current.devices.map((item) => item.slot === device.slot ? { ...item, ...values } : item),
          }))}
          remove={() => change((current) => ({ ...current, devices: current.devices.filter((item) => item.slot !== device.slot) }))} />,
      )}
      <button type="button" disabled={planner.devices.length >= slots.length} onClick={() => change((current) => {
        const slot = slots.find((key) => !current.devices.some((device) => device.slot === key));
        return slot ? { ...current, devices: [...current.devices, newDevice(slot)] } : current;
      })}>Add a device</button>
    </section>
    <section className={styles.panel} aria-labelledby="choices-heading">
      <h2 id="choices-heading">Goals and costs</h2>
      <Choice label="Household goal" choices={goals} value={planner.goal} change={(goal) => change((current) => ({ ...current, goal }))} />
      <Choice label="Existing subscription as you understand it" choices={subscriptions} value={planner.subscription}
        change={(subscription) => change((current) => ({
          ...current,
          subscription,
          costs: subscription === "none" && current.costs ? { ...current.costs, subscriptionMonthly: null } : current.costs,
        }))} />
      <CostForm costs={planner.costs} hasSubscription={planner.subscription !== "none"} day={day}
        save={(costs) => change((current) => ({ ...current, costs }))} />
    </section>
    <p role="status">{message}</p>
    <Comparison planner={planner} day={day} />
    <section className={styles.panel} aria-labelledby="sources-heading">
      <h2 id="sources-heading">Draft sources</h2>
      <p>Provider documentation only. Independent review is pending.</p>
      <ul>
        {previewSources.map((source) => <li key={source.id}>
          <a href={source.url}>{source.title}</a> · consulted <time dateTime={source.consulted}>{source.consulted}</time>
          {source.sourceUpdated && <> · provider update <time dateTime={source.sourceUpdated}>{source.sourceUpdated}</time></>}
          {!withinDraftWindow(source, day) && " · recheck due before relying on this reference"}
        </li>)}
      </ul>
    </section>
  </>;
}
