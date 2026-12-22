import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The checker's classification, scoring and rule files, hashed at f66fcdf3: the commit the sealed v7 run tested.
 * Display-only files and wording are left out (components/check-anything, features/check-anything/ui, the copy
 * constants in CheckAnything.tsx), so a wording change doesn't need a new sealed run. Any change to a file below does.
 * Only update a hash after a new sealed run has passed on the new code, and say which run in the commit.
 */
const SEALED_AT_F66FCDF3: Record<string, string> = {
  "features/check-anything/logic/brands.ts": "967509928b7286c2a0671c6a712035181d183965dbcb34e6d4007a611c8e859e",
  "features/check-anything/logic/call.ts": "ccba6218ccf06bfb39b0b05222a69222a32e0fee83a7f60e5236542df5e9ac39",
  "features/check-anything/logic/check.ts": "ea249e9bc07fa6e19612a37ed16d4813688f764923a7d875d4b60b5c8dfd0ac3",
  "features/check-anything/logic/links.ts": "82b00d4fa3d4b4565765bc18ece2786db83641720f378a568c8414f7fbbc049b",
  "features/check-anything/logic/normalise.ts": "b2f3d999e91dfd29e8ff4a1bff9ca20a6a325d089765d585e4d2c37aa11ce433",
  "features/check-anything/logic/reader.ts": "bd06a34aa52ff97563ba0b597a278fca72081e61cdfd3435d70fad4304a258f7",
  "features/check-anything/logic/signals.ts": "8a5c140e64d3c97467fc963042480cd37180684eb29c4ee88a73b299e004be58",
  "features/check-anything/model/features.ts": "a83be2e6013967f659b6812300872fed03e72dae8b4162db40adf9a14301be2f",
  "features/check-anything/model/score.ts": "dfe7c23f9c9ceeccd7d3025c095a5d2004c6239164c02eafc5392b446a5f2c9e",
  "features/check-anything/model/weights-reader.generated.ts": "4eb8f0e507d4a127adc187f2b86516071a1a9a23421a7635dbe10ee21e591d26",
  "features/check-anything/model/weights-rules.generated.ts": "5ba5f1fcde3794150b5ea0899fc715d3c57749a2b96064d32a6fe36cdb6f14f1",
  "features/check-anything/release.ts": "e6b65b583d79e297e98f13a80c23ae6f8c4e5b31f4c596062415c2f87d9c9cb1",
  "features/check-anything/publication.generated.ts": "16c50c14cc37426e846ff5dd72dd7618310df6ff9b54010ddddcc8e2ab808fc8",
  "features/request-check/logic/analyse.ts": "55c2b84d52aa00162ad782c096f1607d3431c0896e99e55e56dd82b5a52678e9",
  "features/request-check/logic/bundle.ts": "389578fa3895c94399663d246e0c6e19efdee1e05b8ad0e9e009eb8a0026c2ac",
  "features/request-check/logic/matching.ts": "940b027de34981c2de232f5cc712bd0e4e222b607b5da8b2ffc7b26207904294",
  // #384 moved text-span.ts byte for byte to features/_kit (same hash); the old path is now a one-line re-export.
  "features/_kit/text-span.ts": "551de8935c1f0f8e430da7dbda2b2ad520610668c9c54c32adf67e8ec5b3a9d8",
  "features/request-check/logic/text-span.ts": "7513da6151af40ce441672afaa19ef8c096af02f61338541ba4526f04416114c",
  "features/request-check/logic/english-words.generated.ts": "4e855308f0473f0f096cdec769dcb52430db5f6adedd0cef928e83bf3cc2a515",
  "features/request-check/ui/present-result.ts": "604b5134067b0bbb42dce90dacb7e1891acb44cdf92d8702b00a345e3aa2cdc9",
  "features/link-and-qr/logic/address.ts": "938b29941f2cb010f7ef7aa253e01be030cd382ea15ab3f0d25b51f066360ddf",
  "contracts/primitives.ts": "bf92b745cfded09d4e69aa5451e589140dbff5ea7bca817bc1fc553f912f905a",
};

const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("checker logic is the sealed v7 logic", () => {
  it.each(Object.keys(SEALED_AT_F66FCDF3))("%s is unchanged since f66fcdf3", (path) => {
    expect(hash(path), `${path}: logic changed since sealed v7 (f66fcdf3): a new sealed run is needed before the checker opens`)
      .toBe(SEALED_AT_F66FCDF3[path]);
  });
});
