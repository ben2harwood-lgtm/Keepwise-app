import { createHash } from "node:crypto";

/** The opaque name the browser knows an adult by (browser-session.ts). Never an email address or an account id. */
export const adultTag = (userId: string, purpose = "browser") =>
  createHash("sha256").update(`keepwise:${purpose}:v1:${userId}`).digest("base64");
