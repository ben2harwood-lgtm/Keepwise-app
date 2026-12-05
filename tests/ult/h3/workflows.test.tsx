import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import { parseWorkflow, type Workflow } from "../../../contracts/workflow";
import { manifest } from "../../../features/request-workflows/manifest";
import { requestWorkflowPreview } from "../../../features/request-workflows/preview";
import { viewWorkflow } from "../../../features/request-workflows/runner";
import Preview from "../../../features/request-workflows/ui";

const folder = join(process.cwd(), "content", "workflows", "request-workflows");
const files = (directory: string) => readdirSync(directory)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")) as unknown);

function workflow(id: string): Workflow {
  const raw = JSON.parse(readFileSync(join(folder, id + ".json"), "utf8")) as unknown;
  const checked = parseWorkflow(raw);
  if (!checked) throw new Error("Invalid authored workflow: " + id);
  return checked;
}

describe("request workflow records", () => {
  it("covers KW011–015 with traceable sources and holds the sensitive record", () => {
    const records = files(folder).map(parseWorkflow);
    const sources = files(join(process.cwd(), "content", "sources", "request-workflows")).map(parseSourceRecord);
    expect(records.every(Boolean)).toBe(true);
    expect(sources.every(Boolean)).toBe(true);
    expect(records.map((record) => record?.capabilityId).sort()).toEqual(["KW011", "KW012", "KW013", "KW014", "KW015"]);
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest.release).toBe("dark");
    expect(workflow("impersonation").status).toBe("held");

    const sourceById = new Map(sources.flatMap((entry) => entry ? [[entry.id, entry]] : []));
    for (const record of records) {
      for (const ref of record!.sources) {
        expect(sourceById.get(ref.id)?.version).toBe(ref.version);
        if (sourceById.get(ref.id)?.status === "held") expect(record!.status).toBe("held");
      }
    }
    expect(records.filter((record) => record?.status === "published")).toEqual([]);
  });

  it("preserves the payment action and requires a separately obtained contact", () => {
    const payment = workflow("payment-request");
    const onHold = viewWorkflow(payment, ["changed-details", "request-contact"]);
    expect(onHold?.step.completion).toBe("pause");
    expect(onHold?.selections[0]).toMatch(/new bank details/);

    const confirmed = viewWorkflow(payment, ["new-payee", "separate-contact", "details-match"]);
    expect(confirmed?.step.guidance).toContain("You reported");
    expect(confirmed?.step.guidance).toContain("cannot establish who owns an account");
    expect(viewWorkflow(payment, ["details-match"])).toBeNull();
  });

  it("keeps seller confirmation uncertain and calls for a separate callback", () => {
    const seller = workflow("seller");
    expect(viewWorkflow(seller, ["shop", "known", "line-up"])?.step.guidance).toContain("delivery uncertain");
    expect(viewWorkflow(seller, ["off-platform"])?.step.completion).toBe("pause");
    expect(viewWorkflow(workflow("call"), ["information", "known-person"])?.step.guidance).toContain("number you already had");
    expect(viewWorkflow(workflow("call"), ["access", "organisation"])?.step.guidance).toContain("official directory");
  });

  it.each([
    ["shopping", "retailer or marketplace"],
    ["job", "employer’s careers page"],
    ["rental", "view the property"],
    ["investment", "FCA website"],
  ])("gives the %s advert its own checking route", (selection, check) => {
    expect(viewWorkflow(workflow("offer"), [selection])?.step.guidance).toContain(check);
  });

  it("does not use a profile signal as identity proof or investigate the person", () => {
    const impersonation = workflow("impersonation");
    expect(viewWorkflow(impersonation, ["personal", "existing"])?.step.guidance).toContain("cannot settle who sent it");
    expect(viewWorkflow(impersonation, ["money", "online-only"])?.step.completion).toBe("pause");
    expect(viewWorkflow(impersonation, ["money", "online-only"])?.step.guidance).toContain("without making an allegation");
  });
});

describe("neutral preview and inert runner", () => {
  it("accepts the neutral book club fixture and follows its two possible endings", () => {
    expect(parseWorkflow(requestWorkflowPreview)).toEqual(requestWorkflowPreview);
    expect(viewWorkflow(requestWorkflowPreview, [])?.step.id).toBe("request");
    expect(viewWorkflow(requestWorkflowPreview, ["move-day", "calendar"])?.step.id).toBe("next-step");
    expect(viewWorkflow(requestWorkflowPreview, ["move-day", "no-calendar"])?.step.id).toBe("pause");
    expect(viewWorkflow(requestWorkflowPreview, ["unclear", "calendar"])).toBeNull();
  });

  it("renders semantic controls and keeps the authored records outside the preview", () => {
    const markup = renderToStaticMarkup(<Preview />);
    expect(markup).toContain("fictional book club message");
    expect(markup).toContain("<button type=\"button\">Book club time change</button>");
    expect(markup).toContain("aria-labelledby");
    expect(markup).not.toMatch(/<(?:form|input|textarea|a)\b|payment request|impersonation/);
  });
});
