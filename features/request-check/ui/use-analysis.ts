import { useCallback, useEffect, useRef, useState } from "react";
import { parseScamAnalysisResult, type ScamAnalysisResult } from "../../../contracts/scam-analysis";
import type { RequestCheckRelease, RequestCheckRun } from "./release";

type Analysis = ScamAnalysisResult | "working" | "failed" | "timeout" | "cancelled" | null;

// This includes worker startup. SC2 separately bounds time spent in the analyser.
const WORKER_DEADLINE_MS = 2_000;

export function useRequestAnalysis(createWorker: () => Worker) {
  const [outcome, setOutcome] = useState<Analysis>(null);
  const stop = useRef<(() => void) | null>(null);
  const sequence = useRef(0);

  const terminate = useCallback(() => {
    stop.current?.();
    stop.current = null;
  }, []);

  useEffect(() => terminate, [terminate]);

  const clear = useCallback(() => {
    terminate();
    setOutcome(null);
  }, [terminate]);

  function cancel() {
    terminate();
    setOutcome("cancelled");
  }

  function run(text: string, release: RequestCheckRelease) {
    terminate();
    try {
      const worker = createWorker();
      const runId = `run-${++sequence.current}`;
      const textLength = text.length;
      const timeout = window.setTimeout(() => finish("timeout"), WORKER_DEADLINE_MS);
      function dispose() {
        window.clearTimeout(timeout);
        worker.onmessage = null;
        worker.onmessageerror = null;
        worker.onerror = null;
        worker.terminate();
      }

      function finish(next: Analysis) {
        if (stop.current !== dispose) return;
        terminate();
        setOutcome(next);
      }

      stop.current = dispose;
      worker.onmessage = ({ data }) => {
        const result = parseScamAnalysisResult(data, textLength);
        finish(result?.runId === runId && result.ruleVersion === release.rules.version
          && result.contentVersion === release.advice.version ? result : "failed");
      };
      worker.onmessageerror = () => finish("failed");
      worker.onerror = (event) => {
        event.preventDefault();
        finish("failed");
      };
      setOutcome("working");
      const request: RequestCheckRun = { ...release, text, runId, today: new Date().toISOString().slice(0, 10) };
      worker.postMessage(request);
    } catch {
      terminate();
      setOutcome("failed");
    }
  }

  return { outcome, run, clear, cancel };
}
