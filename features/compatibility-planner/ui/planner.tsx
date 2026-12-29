"use client";

import React, { useMemo, useState, type FormEvent } from "react";
import { todayLocal } from "../../../lib/first-phone/progress";
import { useMember } from "../../../lib/member/browser";
import { afterSave, type Saving } from "../../../lib/member/saving";
import type { MemberSchema } from "../../../lib/member/types";
import { sliceReaders } from "../../_shell/generated-state";
import { comparePlans, parsePounds, updateSchedule, withinDraftWindow } from "../logic";
import { chromeVersions, goals, models, networks, profiles, routerChoices, subscriptions } from "../models";
import { chromeSchedule, extendedUpdates, previewSources } from "../preview-sources";
import { emptyPlanner, newDevice, readSlice, slots, type Costs, type Device, type Planner } from "../state";
import styles from "./planner.module.css";

const SLICE = "compatibility-planner";
const BUTTON = "button button-secondary";
const modelLabels = Object.fromEntries(Object.entries(models).map(([id, item]) => [id, item.label])) as Record<Device["model"], string>;
const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const monthName = new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "long", timeZone: "UTC" });
const dayName = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const longDay = (day: string) => dayName.format(new Date(`${day}T00:00:00Z`));
const slotNames = { first: "First device", second: "Second device", third: "Third device" } as const;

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
    <h3>Automatic update schedule</h3>
    {schedule.month ? <p>Google lists <time dateTime={schedule.month}>{monthName.format(new Date(schedule.month + "-01T00:00:00Z"))}</time> for this model. The table gives a month only.</p>
      : models[model].updateMonth ? <p>Unknown. The source is due for another check.</p>
        : <p>Unknown. There is no date for this exact model in this planner.</p>}
    {schedule.month && schedule.requiresOptIn && <p>{"Google gives this month only if the Chromebook is opted into extended updates. On an eligible Chromebook you can opt in in Settings, under About ChromeOS. It can’t be undone: it erases all Android data on the device and removes Google Play and its Android apps. Without opting in, the month doesn’t apply, so check the date on the device itself. A school or work Chromebook is opted in by its administrator."} <a href={extendedUpdates.url} rel="noreferrer">{"Read Google’s extended updates help"}</a>.</p>}
    {schedule.state === "listed" && <p>Review the schedule again before handing over or replacing this device.</p>}
    {schedule.state === "approaching" && <p>The listed update month is within six months. Plan a backup, and think about a replacement before updates stop.</p>}
    {schedule.state === "this-month" && <p>This is the listed update month. Plan a backup, and a replacement or a narrower use for the device.</p>}
    {schedule.state === "passed" && <p>{"The listed month has passed. After the last update, Google says the device stops getting ChromeOS and browser updates, including security fixes, and it may show a “Final software update” notice. Make a backup plan and think about replacing it or keeping it to offline, non-sensitive tasks."}</p>}
    {model !== "other" && withinDraftWindow(chromeSchedule, day) && <p>{"On the Chromebook: Settings, About ChromeOS, Additional details, then Update schedule."} <a href={chromeSchedule.url} rel="noreferrer">{"Google’s guide to finding the update schedule on a Chromebook"}</a></p>}
  </div>;
}

function DeviceCard({ device, day, change, remove }: {
  device: Device; day: string; change: (values: Partial<Device>) => void; remove: () => void;
}) {
  return <fieldset>
    <legend>{slotNames[device.slot]}</legend>
    <Choice label="Model code" choices={modelLabels} value={device.model}
      change={(model) => change({ model, version: "unknown", profile: "unknown", network: "unknown", router: "unknown" })} />
    {device.model !== "other" && <>
      <Choice label="Operating system" choices={chromeVersions} value={device.version} change={(version) => change({ version })} />
      <Choice label="Account used to browse" choices={profiles} value={device.profile} change={(profile) => change({ profile })} />
    </>}
    <Choice label="Where this device browses" choices={networks} value={device.network} change={(network) => change({ network })} />
    <Choice label="Home router and DNS" choices={routerChoices} value={device.router} change={(router) => change({ router })} />
    <SupportSchedule model={device.model} day={day} />
    <button type="button" className={BUTTON} onClick={remove}>Remove this device</button>
  </fieldset>;
}

function CostForm({ costs, hasSubscription, day, save }: {
  costs: Costs | null; hasSubscription: boolean; day: string; save: (cost: Costs) => Saving;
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
    void afterSave(save({ day, subscriptionMonthly, routerUpfront, limitAnnual }), () => undefined);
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
    <button type="submit" className={BUTTON}>Save cost estimates</button>
    {error && <p role="alert">{error}</p>}
    {costs && <p>Amounts entered <time dateTime={costs.day}>{longDay(costs.day)}</time>.</p>}
  </form>;
}

const accountResult = {
  "documented-fit": "Google documents Family Link site controls in Chrome for a supervised account on ChromeOS 71 or later.",
  "out-of-scope": "The selected version or account is outside Google’s Family Link set-up for Chromebooks.",
  unknown: "Unknown. Check the ChromeOS version and which account browses. For a school or work device, ask the organisation that manages it.",
};
const routerResult = {
  "documented-fit": "Possible fit for domain filtering on home Wi-Fi, if the device uses the router’s DNS.",
  "out-of-scope": "This home-router option does not cover the selected location or DNS route.",
  "home-only": "Possible fit at home only. Browsing away from home is outside this route.",
  unknown: "Unknown. Confirm where the device browses and which DNS service it would use.",
};

export function Comparison({ planner, day }: { planner: Planner; day: string }) {
  const { deviceFits, options, overlap } = comparePlans(planner, day);
  const approved = planner.goal !== "category";
  const category = planner.goal !== "approved";

  return <section className={styles.panel} aria-labelledby="options-heading">
    <h2 id="options-heading">Compare your options</h2>
    {deviceFits.length === 0 ? <p>Add a device to see how these options apply.</p> : <>
      <div className={styles.options}>
        {options.map((option) => <article key={option.id}>
          <h3>{option.title}</h3>
          {option.id === "existing" ? <p>{"Coverage is based on your selection. Check the subscription’s actual device, account and network scope."}</p>
            : <ul>
              {approved && <li>{option.account ? "Account site rules for the supervised account in Chrome, where the set-up fits." : "This option has no account-specific site rules."}</li>}
              {category && <li>{option.account && "Chrome can try to block explicit sites for a supervised account. Google says no filter is perfect. "}{option.router
                ? "The home-network option filters by category when a domain is looked up, if the device uses the router’s DNS."
                : "This option has no home-network domain filter."}</li>}
            </ul>}
          <p>First-year estimate {option.annual === null ? "unknown" : money.format(option.annual / 100)}
            {option.overBudget === true ? " · over your limit" : option.overBudget === false ? " · within your limit" : ""}.</p>
        </article>)}
      </div>
      <p>{"The estimates count the router cost you entered, or 12 months of the subscription you entered. The built-in option assumes a compatible device and account you already have, with no extra cost. Allow for any hardware, internet or changeover fees separately."}</p>
      {(overlap.account || overlap.category) && <p>Your reported subscription overlaps with {overlap.account && "account site rules"}{overlap.account && overlap.category && " and "}{overlap.category && "domain filtering"}. Compare where each works before paying for both.</p>}
      {approved && category && <p>{"Chrome and home DNS can overlap on adult-site filtering. Chrome applies rules to an account and browser. The router route covers domain lookups that use its DNS at home."}</p>}
      <ul>
        {deviceFits.map(({ device, account, router }) => <li key={device.slot}>
          <strong>{slotNames[device.slot]}: {models[device.model].label}</strong>
          <dl>
            <dt>Account and browser</dt><dd>{accountResult[account]}</dd>
            <dt>Home network</dt><dd>{routerResult[router]}</dd>
          </dl>
        </li>)}
      </ul>
    </>}
  </section>;
}

export function CompatibilityPlanner({ baseSchema }: { baseSchema: MemberSchema }) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [cleared, setCleared] = useState(false);
  // Bumped on each clear, so the cost form remounts and unsaved amounts go too (Astra roll-109 Q03 J01-7).
  const [clears, setClears] = useState(0);
  const stored = state.version === 2 ? state.slices[SLICE] : undefined;
  // Saved choices that can't be read never reach here: useMember rejects the whole record, says so, and changes
  // nothing. change() below still refuses to overwrite a planner it can't read.
  const planner = (stored !== undefined && readSlice(stored)) || emptyPlanner;

  function change(edit: (current: Planner) => Planner): Saving {
    setCleared(false);
    return update((current) => {
      if (current.version !== 2) return current;
      const saved = current.slices[SLICE];
      const readable = saved === undefined ? emptyPlanner : readSlice(saved);
      return readable ? { ...current, slices: { ...current.slices, [SLICE]: edit(readable) } } : current;
    });
  }

  function clear() {
    void afterSave(update((current) => {
      if (current.version !== 2) return current;
      const { [SLICE]: _removed, ...slices } = current.slices;
      return { ...current, slices };
    }), (saved) => {
      setCleared(saved);
      if (saved) setClears((count) => count + 1);
    });
  }

  if (!ready) return <p role="status">Reading choices saved in this browser…</p>;
  const day = todayLocal();
  const consulted = previewSources[0].consulted;

  return <>
    <p>{"This planner uses Google’s and Cloudflare’s own documentation and the choices you enter. Update dates cover four Acer Chromebook model families. For any other device the date stays unknown."}</p>
    <p>{"What this browser keeps: the models, answers, goal, subscription choice and cost estimates you enter here. They are included in the household backup file when you download it from Household. Anyone who uses this browser profile can see them. To remove them, choose “Clear the planner”."}</p>
    <section className={styles.panel} aria-labelledby="devices-heading">
      <h2 id="devices-heading">Device list</h2>
      <p>Select exact model codes. Changing a model clears its operating system, account, network and DNS answers.</p>
      {[...planner.devices].sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)).map((device) =>
        <DeviceCard key={device.slot} device={device} day={day}
          change={(values) => void change((current) => ({
            ...current, devices: current.devices.map((item) => item.slot === device.slot ? { ...item, ...values } : item),
          }))}
          remove={() => void change((current) => ({ ...current, devices: current.devices.filter((item) => item.slot !== device.slot) }))} />,
      )}
      <button type="button" className={BUTTON} disabled={planner.devices.length >= slots.length} onClick={() => void change((current) => {
        const slot = slots.find((key) => !current.devices.some((device) => device.slot === key));
        return slot ? { ...current, devices: [...current.devices, newDevice(slot)] } : current;
      })}>Add a device</button>
    </section>
    <section className={styles.panel} aria-labelledby="choices-heading">
      <h2 id="choices-heading">Goals and costs</h2>
      <Choice label="Household goal" choices={goals} value={planner.goal} change={(goal) => void change((current) => ({ ...current, goal }))} />
      <Choice label="Existing subscription as you understand it" choices={subscriptions} value={planner.subscription}
        change={(subscription) => void change((current) => ({
          ...current,
          subscription,
          costs: subscription === "none" && current.costs ? { ...current.costs, subscriptionMonthly: null } : current.costs,
        }))} />
      <CostForm key={clears} costs={planner.costs} hasSubscription={planner.subscription !== "none"} day={day}
        save={(costs) => change((current) => ({ ...current, costs }))} />
    </section>
    <p role="status">{cleared ? "The planner was cleared from this browser." : message}</p>
    <Comparison planner={planner} day={day} />
    <section className={styles.panel} aria-labelledby="sources-heading">
      <h2 id="sources-heading">Sources</h2>
      <p>Provider documentation, read on <time dateTime={consulted}>{longDay(consulted)}</time>.</p>
      <ul>
        {previewSources.map((source) => <li key={source.id}>
          <a href={source.url} rel="noreferrer">{source.title}</a>
          {source.sourceUpdated && <> · provider update <time dateTime={source.sourceUpdated}>{longDay(source.sourceUpdated)}</time></>}
          {!withinDraftWindow(source, day) && " · due for another check before you rely on it"}
        </li>)}
      </ul>
    </section>
    {(stored !== undefined) && <p><button type="button" className={BUTTON} onClick={clear}>Clear the planner</button></p>}
  </>;
}
