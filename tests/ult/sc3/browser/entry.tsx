import React from "react";
import { createRoot } from "react-dom/client";
import InlineWorker from "../../../../features/request-check/ui/analysis.worker?worker&inline";
import { RequestCheck } from "../../../../features/request-check/ui/RequestCheck";
import "../../../../app/brand.css";
import { fictionalRelease } from "../fictional-release";

const variant = new URLSearchParams(location.search).get("fixture");
const release = variant === "unavailable" ? null : variant === "expired" ? {
  ...fictionalRelease,
  advice: {
    ...fictionalRelease.advice,
    blocks: fictionalRelease.advice.blocks.map((block) => ({ ...block, expiresOn: "2020-01-02" })),
  },
} : fictionalRelease;

function createWorker() {
  if (variant === "error") throw new Error("synthetic worker failure");
  if (variant === "pending") {
    const url = URL.createObjectURL(new Blob(["self.onmessage = () => {}"], { type: "text/javascript" }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    return worker;
  }
  return new InlineWorker();
}

createRoot(document.getElementById("root")!).render(<RequestCheck release={release} createWorker={createWorker} />);
