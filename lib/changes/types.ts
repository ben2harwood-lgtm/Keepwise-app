import type { AccountId, AgeBand, AiToolId, AppKey, DeviceId, SharedId } from "../household/catalogue";

/** Something on the household map, by kind: "app:roblox", "device:iphone". */
export type Use = `app:${AppKey}` | `ai:${AiToolId}` | `device:${DeviceId}` | `shared:${SharedId}` | `account:${AccountId}`;

export interface Affects {
  /** "children" keeps a notice about a child's account away from an adult who uses the same app. */
  who: "anyone" | "children";
  /** Only these age bands. Needs who: "children". */
  ages?: AgeBand[];
  /** Any one of these is enough. Leave out when the change doesn't depend on what someone uses. */
  uses?: Use[];
}

export interface ChangeEntry {
  id: string;
  kind: "law" | "app" | "device" | "ai";
  /** planned: not in force. announced: the company says so, we can't confirm it has reached everyone. changed: in place. */
  state: "planned" | "announced" | "changed";
  /** The day it took effect, was announced or is planned for. */
  date: string;
  title: string;
  changed: string;
  means: string;
  todo: string;
  link?: { href: string; label: string };
  affects: Affects;
  sources: { title: string; url: string; checkedOn: string }[];
  publishedOn: string;
  /** Last day it shows without being checked again. */
  reviewBy: string;
  checkedBy: string;
  /** Someone other than checkedBy who read the sources. */
  reviewedBy: string;
  withdrawnOn?: string;
  /** Why it may not show, even once its wording is approved. Take it out only when whoever set the rule lifts it. */
  hold?: string;
}

/** What the browser gets. The same for every member, so it says nothing about a household. */
export type FamilyChange = Pick<ChangeEntry, "id" | "kind" | "state" | "date" | "title" | "changed" | "means" | "todo" | "link" | "affects" | "sources" | "reviewBy"> & {
  /** One of its official pages has changed since we checked. */
  rechecking: boolean;
};
