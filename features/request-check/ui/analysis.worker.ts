import { createRequestAnalyser } from "../logic/analyse";
import type { RequestCheckRun } from "./release";

self.onmessage = ({ data }: MessageEvent<RequestCheckRun>) => {
  const { rules, advice, text, runId, today } = data;
  const analyse = createRequestAnalyser(rules, advice);
  self.postMessage(analyse(text, { runId, today }));
};
