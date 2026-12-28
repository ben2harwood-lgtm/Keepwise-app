/** A database in which nobody has bought anything: every read works and finds no rows. */
export function emptyDb() {
  const none = { data: [], error: null };
  const eq = () => ({ ...none, eq: async () => none });
  return { from: () => ({ select: () => ({ eq }) }), rpc: async () => ({ data: null, error: null }) };
}
