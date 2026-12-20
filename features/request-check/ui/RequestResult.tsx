import React from "react";
import type { ScamAnalysisResult } from "../../../contracts/scam-analysis";
import { ResultCard } from "../../_kit/result";
import type { TextSpan } from "../logic/text-span";
import { presentMatches } from "./present-result";
import type { RequestCheckRelease } from "./release";
import styles from "./request-check.module.css";

const independentCheck = "If you need to follow up, start a new conversation using contact details you already use, or find the organisation’s official contact details yourself.";

const failureCopy = {
  failed: "The check could not finish or the current guidance was unavailable.",
  timeout: "The check took too long to finish.",
  "analysis-timeout": "The check took too long to finish.",
  cancelled: "You stopped the check.",
  "empty-input": "Paste or type some message text first.",
  "input-too-long": "Choose a section of up to 8,000 characters and try again.",
  "unsupported-format": "Choose plain text from the message. Images and files aren’t supported.",
  "unsupported-language": "Choose a message in English.",
  "insufficient-context": "Choose a section that includes the request, or use the independent-check steps below.",
} as const;

export type RequestFailure = keyof typeof failureCopy;

export function RequestResult({ text, result, failure, release, headingId, onSelect }: {
  text: string;
  result: ScamAnalysisResult | null;
  failure: RequestFailure | null;
  release: RequestCheckRelease;
  headingId: string;
  onSelect: (span: TextSpan) => void;
}) {
  const matches = result?.state === "requests-to-check" ? presentMatches(text, result, release) : null;
  const reason = result?.uncertaintyReasons[0];
  const unsupported = reason && Object.prototype.hasOwnProperty.call(failureCopy, reason)
    ? failureCopy[reason as RequestFailure] : failureCopy.failed;
  const couldNotAnalyse = failure !== null || result?.state === "could-not-analyse" || (!matches && result?.state === "requests-to-check");
  const title = couldNotAnalyse ? "Couldn’t analyse"
    : matches ? "Requests to check" : "No supported request identified";

  return (<>
    <ResultCard
      title={title}
      headingId={headingId}
      examined={couldNotAnalyse ? "The check did not complete." : result?.coverage === "partial"
        ? "The available words in your selected text. Redactions or language may limit what the rules can check."
        : "Your selected text under the bundled English request rules."}
      observations={matches ? [{
        id: "matched-requests", mode: "observed-test", name: "the request checker",
        text: "The highlighted words below matched supported request patterns.",
      }] : []}
      unknown={couldNotAnalyse ? (failure ? failureCopy[failure] : unsupported)
        : "The checker cannot tell who sent the message or whether the request is genuine. It can miss requests outside its rules."}
      next={matches ? (
        <ul className={styles.steps} role="list">
          {matches.actions.map((action) => <li key={action}>{action}</li>)}
        </ul>
      ) : independentCheck}
      repeat={failure === "unsupported-language" ? "Choose English if the selected text is in English."
        : "Edit or redact the text, then choose Run check again."}
    />
    {matches && <MatchedRequests matches={matches} onSelect={onSelect} />}
  </>);
}

function MatchedRequests({ matches, onSelect }: {
  matches: NonNullable<ReturnType<typeof presentMatches>>;
  onSelect: (span: TextSpan) => void;
}) {
  return (
    <section className={`card ${styles.matches}`}>
      <h3>Exact words matched</h3>
      <ol className={styles.requests}>
        {matches.requests.map((request, index) => (
          <li key={`${request.start}:${request.end}`}>
            <p><mark dir="auto" className="kw-mark">{request.quote}</mark></p>
            {request.explanations.map((explanation) => <p key={explanation}>{explanation}</p>)}
            <button type="button" className="button button-secondary" onClick={() => onSelect(request)}>Select request {index + 1} in text</button>
          </li>
        ))}
      </ol>
    </section>
  );
}
