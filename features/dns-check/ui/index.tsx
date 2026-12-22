"use client";

import React, { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { MAX_PROBE_RESULT_FILE_CHARS } from "@/contracts/probe-result";
import { ResultCard } from "@/features/_kit/result";
import { cloudflareFamiliesAdapter } from "../adapter/cloudflare-families";
import { classifyProbeResultFile, type DnsCheckDecision } from "../logic/classify";
import {
  datedRun, method, nextStepsFor, outcomes, readResultsFile, reasonText, receiptFor, receiptText,
  syntheticDecision, untested, type LocalReceipt, type ReceiptSource,
} from "./result";
import styles from "./check.module.css";
import { appSaveClick } from "../../../lib/files/output";

type Screen =
  | { step: "explain" | "choose" }
  | { step: "result"; decision: DnsCheckDecision; source: ReceiptSource; receipt: LocalReceipt | null };

const maxReceipts = 10;

export default function DnsCheckScreen() {
  const headingId = useId();
  const [screen, setScreen] = useState<Screen>({ step: "explain" });
  const [receipts, setReceipts] = useState<LocalReceipt[]>([]);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const request = useRef(0);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (moveFocus.current) {
      document.getElementById(headingId)?.focus();
      moveFocus.current = false;
    }
  }, [headingId, screen]);

  function moveTo(next: Screen) {
    request.current += 1;
    moveFocus.current = true;
    setProblem("");
    setReading(false);
    setScreen(next);
  }

  function showResult(decision: DnsCheckDecision, source: ReceiptSource) {
    const previous = receipts.find((receipt) => receipt.source === source);
    const receipt = receiptFor(decision, source, previous);
    if (decision.scope && !receipt) {
      setProblem("This run is already in your receipts or is older. Choose a later run to continue.");
      return;
    }
    if (receipt) setReceipts((history) => [receipt, ...history].slice(0, maxReceipts));
    moveTo({ step: "result", decision, source, receipt });
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    event.currentTarget.value = "";
    const activeRequest = ++request.current;
    setProblem("");
    setReading(true);
    const read = await readResultsFile(file);
    if (activeRequest !== request.current) return;
    setReading(false);
    if ("error" in read) {
      setProblem(read.error);
      return;
    }
    showResult(classifyProbeResultFile(read.text), "file");
  }

  const history = screen.step === "result" && screen.receipt ? receipts.slice(1) : receipts;
  const latestSyntheticReceipt = receipts.find((receipt) => receipt.source === "synthetic");

  return (
    <div className={styles.check}>
      {screen.step === "explain" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Before you continue</h2>
        <p>The draft covers one {method} for the Cloudflare Families malware preset. Real Mac support is pending. Use fictional results files for this preview.</p>
        <p>
          The separate probe is designed for two fixed lookups, <code>{cloudflareFamiliesAdapter.test.hostname}</code> and{" "}
          <code>{cloudflareFamiliesAdapter.controls.dns.hostname}</code>, and a small HTTPS connection check. Those services can
          see connection information such as the source IP address. The requests carry no account or device identifier.
        </p>
        <p>
          This page opens the results file in this tab. It leaves settings alone and sends no file or result.
          Receipts stay in the tab until you clear them or leave. You can download a copy.
        </p>
        <button className={styles.control} type="button" onClick={() => moveTo({ step: "choose" })}>
          I agree to continue locally
        </button>
      </section>}

      {screen.step === "choose" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Open a results file</h2>
        <label htmlFor={`${headingId}-file`}>Choose a JSON results file</label>
        <p id={`${headingId}-limit`}>Maximum {MAX_PROBE_RESULT_FILE_CHARS} bytes. The file stays in this tab.</p>
        <input
          className={styles.file}
          id={`${headingId}-file`}
          type="file"
          accept=".json,application/json"
          aria-describedby={`${headingId}-limit`}
          onChange={importFile}
          disabled={reading}
        />
        {reading && <p role="status">Reading the file…</p>}
        {problem && <p role="alert">{problem}</p>}
        <h3>Synthetic examples</h3>
        <p>These made-up runs demonstrate the result screens. They describe no actual device or network.</p>
        <div className={styles.actions}>
          {!latestSyntheticReceipt && <>
            <button className={styles.control} type="button" disabled={reading} onClick={() => showResult(syntheticDecision("blocked"), "synthetic")}>
              Open synthetic block example
            </button>
            <button className={styles.control} type="button" disabled={reading} onClick={() => showResult(syntheticDecision("ordinary"), "synthetic")}>
              Open synthetic missing block example
            </button>
          </>}
          {latestSyntheticReceipt && !latestSyntheticReceipt.previousFinishedAt && <button
            className={styles.control}
            type="button"
            disabled={reading}
            onClick={() => showResult(syntheticDecision("retest"), "synthetic")}
          >Open synthetic retest</button>}
          <button className={styles.control} type="button" onClick={() => moveTo({ step: "explain" })}>Back to explanation</button>
        </div>
      </section>}

      {screen.step === "result" && <CheckResult
        {...screen}
        headingId={headingId}
        onRetest={() => moveTo({ step: "explain" })}
      />}

      <details>
        <summary>Set-up references</summary>
        <p>For your own Mac, check the active network service and compare the intended Families malware preset with the provider's list. The standard 1.1.1.1 preset has filtering off.</p>
        <p>Keep a copy of your previous settings somewhere private so you can restore them. Ask your administrator about any work or managed Mac.</p>
        <ul>
          <li><a href={cloudflareFamiliesAdapter.evidence.providerDocumentation.url}>Cloudflare Families preset list</a></li>
          <li><a href="https://developers.cloudflare.com/1.1.1.1/setup/macos/">Cloudflare guide for Mac network services</a></li>
        </ul>
        <p>Sources last checked <time dateTime="2026-11-27">27 November 2026</time>.</p>
      </details>

      {history.length > 0 && <section className={styles.section}>
        <h2>Earlier receipts</h2>
        <p>The last {maxReceipts} dated runs can stay in this tab.</p>
        <ul className={styles.history}>
          {history.map((receipt) => <li key={`${receipt.source}-${receipt.finishedAt}`}>
            {receipt.source === "synthetic" ? "Synthetic example" : "Imported file"} · {outcomes[receipt.outcome]} ·{" "}
            <time dateTime={receipt.finishedAt}>{datedRun(receipt.finishedAt)}</time>{" "}
            <ReceiptDownload receipt={receipt} label={`Download ${receipt.source === "synthetic" ? "synthetic" : "imported"} receipt from ${datedRun(receipt.finishedAt)}`}>
              Download
            </ReceiptDownload>
          </li>)}
        </ul>
      </section>}
      {receipts.length > 0 && <button className={styles.control} type="button" onClick={() => {
        setReceipts([]);
        moveTo({ step: "explain" });
      }}>Reset and clear receipts</button>}
    </div>
  );
}

function ReceiptDownload({ receipt, label, children }: {
  receipt: LocalReceipt;
  label?: string;
  children: React.ReactNode;
}) {
  return <a
    href={`data:text/plain;charset=utf-8,${encodeURIComponent(receiptText(receipt))}`}
    download="set-up-check-receipt.txt"
    data-kw-save
    onClick={(event) => void appSaveClick(event, "set-up-check-receipt.txt", "text/plain")}
    aria-label={label}
  >{children}</a>;
}

function CheckResult({ decision, source, receipt, headingId, onRetest }: {
  decision: DnsCheckDecision;
  source: ReceiptSource;
  receipt: LocalReceipt | null;
  headingId: string;
  onRetest: () => void;
}) {
  const synthetic = source === "synthetic";
  const reason = reasonText(decision);
  const steps = nextStepsFor(decision);
  const date = receipt ? datedRun(receipt.finishedAt) : null;
  return (
    <ResultCard
      headingId={headingId}
      title={`${synthetic ? "Synthetic example · " : ""}${outcomes[decision.outcome]}`}
      examined={date ? `${method}, single fixed malware test. Reported run ended ${date}.` : "The supplied file had no usable run details."}
      observations={decision.outcome === "could-not-verify" ? [] : [{
        id: "dns-test",
        mode: "observed-test",
        name: synthetic ? "synthetic Mac DNS fixture" : "the Mac DNS run described in the file",
        text: reason,
      }]}
      unknown={untested}
      next={<>
        {decision.outcome === "could-not-verify" && <p>{reason}</p>}
        {steps.length > 0 && <p>{steps.join(" ")}</p>}
        {decision.outcome === "block-observed" && <p>Keep a copy if you want to refer to this run later.</p>}
      </>}
      repeat={synthetic
        ? receipt?.previousFinishedAt
          ? "Use Reset and clear receipts to start the synthetic examples again."
          : "Open the synthetic retest to see how a later result appears."
        : "If the set-up changes, use a file from a later run. This page only opens the file."}
      actions={<>
        <button type="button" onClick={onRetest}>Start a retest</button>
        {receipt && <ReceiptDownload receipt={receipt}>Download dated receipt</ReceiptDownload>}
      </>}
    />
  );
}
