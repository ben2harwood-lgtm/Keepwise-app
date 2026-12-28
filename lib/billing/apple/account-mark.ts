import { createHash } from "node:crypto";

/** Short, one way, and the same each time: it lets the app see that the answer is about the account it asked for. */
export const accountMark = (id: string) => createHash("sha256").update(`keepwise:apple-account:v1:${id}`).digest("hex").slice(0, 16);
