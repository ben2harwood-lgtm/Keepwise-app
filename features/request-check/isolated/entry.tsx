import React from "react";
import { createRoot } from "react-dom/client";
import "../../../app/brand.css";
import { RequestCheck } from "../ui/RequestCheck";
import InlineWorker from "../ui/analysis.worker?worker&inline";
import { release } from "./publication";

const root = document.getElementById("request-check");

if (root && window.isSecureContext && window.top === window.self
  && location.protocol === "http:" && location.hostname === "127.0.0.1"
  && location.pathname === "/request-check/") {
  createRoot(root).render(<RequestCheck release={release} createWorker={() => new InlineWorker()} />);
}
