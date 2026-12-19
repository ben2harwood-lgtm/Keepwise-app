// Single source for company facts. icoRef stays unset until the ICO register entry exists; nothing renders while unset.
export const company = {
  legalName: "FRM SYSTEMS LTD",
  tradingName: "KeepWise",
  number: "17364736",
  registeredOffice: "27 Ambleside Gardens, Wembley HA9 8TL",
  contactEmail: "hello@keepwise.uk",
  icoRef: undefined as string | undefined,
} as const;
