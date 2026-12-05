export const chooserFields = {
  category: { phone: "First phone", watch: "Smartwatch", console: "Console", app: "App" },
  purpose: { contact: "Keep in touch", play: "Play together" },
  upfront: { low: "Low band", medium: "Medium band", high: "High band" },
  recurring: { no: "No recurring cost", yes: "Recurring cost is acceptable" },
  communication: { contacts: "Approved contacts only", off: "Communication off" },
  ecosystem: { ios: "iOS", android: "Android" },
  control: { time: "Configured time limits", spending: "Configured spending approval" },
} as const;

export type Requirements = { [K in keyof typeof chooserFields]: keyof (typeof chooserFields)[K] };

export const sampleRequirements: Requirements = {
  category: "phone", purpose: "contact", upfront: "low", recurring: "no",
  communication: "contacts", ecosystem: "ios", control: "time",
};

type Unavailable = "unknown" | "conflicting" | "unsupported";
type Fact<T> = T | Unavailable;

interface Scope {
  category: Requirements["category"];
  purpose: Requirements["purpose"];
  variant: string;
  os: string;
  account: string;
  region: string;
}

export interface SyntheticOption {
  id: string;
  scope: Scope;
  evidence: {
    scope: Scope;
    observedOn: string;
    validThrough: string;
    prerequisite: Fact<"met" | "unmet">;
    upfront: Fact<Requirements["upfront"]>;
    recurring: Fact<"required" | "none">;
    communication: Fact<Requirements["communication"]>;
    ecosystem: Fact<Requirements["ecosystem"]>;
    control: Fact<Requirements["control"]>;
  } | null;
}

export const fixtureAsOf = "2026-11-08";

function fixture(category: Requirements["category"], purpose: Requirements["purpose"], edition: "A" | "B"): SyntheticOption {
  const first = edition === "A";
  const scope = {
    category, purpose, variant: `Edition ${edition}`, os: `Fixture OS ${edition}.1`,
    account: `Fixture family account ${edition}`, region: "Fixture region",
  };
  return {
    id: `${category}-${edition}`,
    scope,
    evidence: {
      scope: { ...scope }, observedOn: "2026-11-07", validThrough: "2026-11-30",
      prerequisite: "met", upfront: first ? "low" : "medium",
      recurring: first ? "none" : "required",
      communication: first ? "contacts" : "off",
      ecosystem: first ? "ios" : "android",
      control: first ? "time" : "spending",
    },
  };
}

export const syntheticOptions = [
  fixture("phone", "contact", "A"), fixture("phone", "contact", "B"),
  fixture("watch", "contact", "A"), fixture("watch", "contact", "B"),
  fixture("console", "play", "A"), fixture("console", "play", "B"),
  fixture("app", "play", "A"), fixture("app", "play", "B"),
];

interface Finding {
  label: string;
  status: "met" | "unmet" | "unconfirmed";
  detail: string;
}

function criterion<T extends string>(
  label: string, fact: Fact<T>, descriptions: Record<T, string>, meets: (value: T) => boolean,
): Finding {
  if (fact === "unknown" || fact === "conflicting" || fact === "unsupported") {
    return { label, status: "unconfirmed", detail: `Evidence is ${fact}.` };
  }
  if (typeof fact !== "string" || !Object.prototype.hasOwnProperty.call(descriptions, fact)) {
    return { label, status: "unconfirmed", detail: "Evidence has no supported value." };
  }
  const value = fact as T;
  return { label, status: meets(value) ? "met" : "unmet", detail: descriptions[value] };
}

const scopeFields = ["category", "purpose", "variant", "os", "account", "region"] as const;
const budgetBands = ["low", "medium", "high"] as const;

function isDay(value: unknown) {
  if (typeof value !== "string") return false;
  const day = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(day.valueOf()) && day.toISOString().slice(0, 10) === value;
}

function assess(option: SyntheticOption, requirements: Requirements, asOf: string) {
  const { evidence, scope } = option;
  const unconfirmed = (detail: string) => ({
    option, status: "unconfirmed" as const, observedOn: null,
    findings: [{ label: "Configuration evidence", status: "unconfirmed" as const, detail }],
  });
  if (!evidence) return unconfirmed("Evidence is missing.");
  const evidenceScope = evidence.scope;
  if (!evidenceScope) return unconfirmed("Evidence configuration is missing.");
  if (!scopeFields.every((key) => {
    const value = scope[key];
    return typeof value === "string" && value.trim() !== "" && value === evidenceScope[key];
  })) {
    return unconfirmed("Evidence is for a different configuration.");
  }
  if (![asOf, evidence.observedOn, evidence.validThrough].every(isDay)
    || asOf < evidence.observedOn || asOf > evidence.validThrough) {
    return unconfirmed("Evidence is outside its validity window.");
  }

  const findings = [
    criterion("Setup prerequisites", evidence.prerequisite,
      { met: "The fixture setup requirements are met.", unmet: "A fixture setup requirement is unmet." },
      (value) => value === "met"),
    criterion("Total required upfront cost", evidence.upfront, chooserFields.upfront,
      (value) => budgetBands.indexOf(value) <= budgetBands.indexOf(requirements.upfront)),
    criterion("Required recurring cost", evidence.recurring,
      { none: "No recurring cost required.", required: "Recurring cost required." },
      (value) => value === "none" || requirements.recurring === "yes"),
    criterion("Communication", evidence.communication, chooserFields.communication,
      (value) => value === requirements.communication),
    criterion("Adult device ecosystem", evidence.ecosystem, chooserFields.ecosystem,
      (value) => value === requirements.ecosystem),
    criterion("Control", evidence.control, chooserFields.control,
      (value) => value === requirements.control),
  ];
  const status = findings.some((finding) => finding.status === "unmet") ? "non-match"
    : findings.some((finding) => finding.status === "unconfirmed") ? "unconfirmed" : "match";
  return { option, status, findings, observedOn: evidence.observedOn } as const;
}

export function compareSyntheticOptions(options: readonly SyntheticOption[], requirements: Requirements, asOf: string) {
  return options
    .filter(({ scope }) => scope?.category === requirements.category && scope.purpose === requirements.purpose)
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    .map((option) => assess(option, requirements, asOf));
}
