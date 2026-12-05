import { list, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";

export const items = {
  "primary-phone": "Primary phone",
  "spare-device": "Spare device",
  "primary-email": "Primary email account",
  "backup-email": "Backup email account",
  "usual-helper": "Usual helper",
  "backup-helper": "Backup helper",
  "recovery-method": "Separate recovery method",
  "mobile-account": "Mobile service account",
  "cloud-account": "Cloud account",
  "other-account": "Other account category",
} as const;

export const resources = {
  invitation: "Invitation",
  camera: "Camera access",
  location: "Location sharing",
  photos: "Shared photos",
  calendar: "Shared calendar",
  "recovery-role": "Recovery role",
  "app-permissions": "App permissions",
} as const;

export const recipients = {
  "usual-helper": items["usual-helper"],
  "backup-helper": items["backup-helper"],
  "other-adult": "Another adult",
  app: "An app",
  unknown: "Unknown role",
} as const;

export const owners = { me: "Me", adult: "Another adult", unknown: "Unknown owner" } as const;
export const purposes = {
  recovery: "Account recovery",
  coordination: "Household coordination",
  viewing: "Shared viewing",
  "app-feature": "App feature",
  temporary: "Temporary access",
  unknown: "Unknown reason",
} as const;

export const startingPoints = {
  independent: "Available independently in this model",
  dependent: "Needs a route",
  unknown: "Availability unknown",
} as const;

export const certainty = { known: "Known in my map", unknown: "Uncertain" } as const;
export const itemIds = Object.keys(items) as ItemId[];
export const MAX_ROUTES = 24;
export const MAX_ACCESS = 16;

export type ItemId = keyof typeof items;
type StartingPoint = keyof typeof startingPoints;

export type Route = {
  target: ItemId;
  required: ItemId;
  also: ItemId | null;
  certainty: keyof typeof certainty;
};

export type Access = {
  resource: keyof typeof resources;
  recipient: keyof typeof recipients;
  owner: keyof typeof owners;
  purpose: keyof typeof purposes;
  reviewOn: string | null;
  certainty: keyof typeof certainty;
};

export type RecoveryMap = {
  startingPoints: Partial<Record<ItemId, StartingPoint>>;
  routes: Route[];
  access: Access[];
};

export const emptyMap: RecoveryMap = { startingPoints: {}, routes: [], access: [] };

const itemId = oneOf(itemIds);

function validRoute(value: unknown) {
  const route = readRecord<Route>(value, {
    target: itemId,
    required: itemId,
    also: nullable(itemId),
    certainty: oneOf(Object.keys(certainty)),
  });
  return route !== null && route.required !== route.also;
}

function validAccess(value: unknown) {
  return readRecord<Access>(value, {
    resource: oneOf(Object.keys(resources)),
    recipient: oneOf(Object.keys(recipients)),
    owner: oneOf(Object.keys(owners)),
    purpose: oneOf(Object.keys(purposes)),
    reviewOn: nullable(validDay),
    certainty: oneOf(Object.keys(certainty)),
  }) !== null;
}

export function routeKey({ target, required, also }: Route) {
  return [target, ...[required, also ?? ""].sort()].join("/");
}

export function accessKey({ resource, recipient, owner, purpose }: Access) {
  return [resource, recipient, owner, purpose].join("/");
}

const startingPoint = oneOf(Object.keys(startingPoints));
const pointChecks = Object.fromEntries(itemIds.map((id) => [id, startingPoint])) as
  Record<ItemId, typeof startingPoint>;

/** The saved slice accepts only fixed categories and review dates. */
export function readSlice(value: unknown): RecoveryMap | null {
  const map = readRecord<RecoveryMap>(value, {
    startingPoints: (entry) => readRecord(entry, pointChecks, itemIds) !== null,
    routes: list(validRoute, MAX_ROUTES),
    access: list(validAccess, MAX_ACCESS),
  });
  if (!map || new Set(map.routes.map(routeKey)).size !== map.routes.length
    || new Set(map.access.map(accessKey)).size !== map.access.length) return null;
  return map;
}
