import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Android print protects adapter creation and submission and settles once (source only)", () => {
  const file = new URL("../android/app/src/main/java/uk/keepwise/app/StoreRulesPlugin.java", import.meta.url);
  const source = readFileSync(file, "utf8");
  const method = source.match(/public void print\(PluginCall call\) \{[\s\S]*?\n    \}/)?.[0];
  assert.ok(method);
  const compact = text => text.replace(/\/\/[^\n]*/g, "").replace(/\s+/g, " ").trim();
  const body = compact(method);
  assert.ok(body.includes(compact(`
    printing = call;
    PrintJob job;
    try {
      PrintDocumentAdapter adapter = new BoundPrintAdapter(view().createPrintDocumentAdapter(jobName), tickets,
        operation, () -> {
          Activity activity = getActivity();
          if (activity != null) activity.runOnUiThread(() -> printSheetClosed(call));
        });
      job = manager.print(jobName, adapter, new PrintAttributes.Builder().build());
    } catch (RuntimeException e) {
      job = null;
    }
    if (printing != call) return;
    if (job == null) {
      printing = null;
      printJob = null;
      call.reject("failed");
      return;
    }
    printJob = job;
  `)), "both operations must share the guarded failure path");
  assert.equal(body.split('call.reject("failed")').length - 1, 1);
});
