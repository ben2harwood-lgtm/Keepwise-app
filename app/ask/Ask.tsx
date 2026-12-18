"use client";

import { useState } from "react";
import type { AskResult } from "../../lib/ask/answer";
import { askCopy, reusedCopy } from "../../lib/ask/copy";
import { MAX_QUESTION } from "../../lib/ask/rules";

type Props = { callAction: (request: unknown) => Promise<AskResult>; signpost: string[] };

const declineCopy = {
  unsure: askCopy.unsure, ambiguous: askCopy.ambiguous, length: askCopy.length, personal: askCopy.personal,
  advice: askCopy.advice, person: askCopy.person, check: askCopy.check, offTopic: askCopy.offTopic,
} as const;

export function Result({ result, signpost }: { result: AskResult; signpost: string[] }) {
  switch (result.status) {
    case "answer":
      return <section aria-live="polite">
        <p>{askCopy.answerLead}</p>
        <ol>{result.sentences.map((s, i) => <li key={i}>{s.text} <a href={"#" + s.cite.replace(/[^a-z0-9-]/gi, "-")}>
          [{result.sources.findIndex(src => src.id === s.cite) + 1}]</a></li>)}</ol>
        <p>{askCopy.boundary}</p>
        {typeof result.remaining === "number" && <p>{result.remaining} {askCopy.remaining}</p>}
        <h2>{askCopy.sourcesHeading}</h2>
        <ol>{result.sources.map(src => <li key={src.id} id={src.id.replace(/[^a-z0-9-]/gi, "-")}>
          <a href={src.url}>{src.title}</a>: {src.heading}
          {src.checkedOn && <> ({reusedCopy.lastChecked.text} {src.checkedOn})</>}
          {src.official.length > 0 && <><br />{askCopy.officialSources}:{" "}
            {src.official.map((o, i) => <span key={o.url}>{i > 0 && ", "}<a href={o.url} rel="noreferrer">{o.title}</a></span>)}</>}
        </li>)}</ol>
      </section>;
    case "emergency":
      // 999 and the contact numbers come first; the "Ask KeepWise can't help" line follows them.
      return <section aria-live="assertive">
        <p className="emergency-band"><strong>{reusedCopy.emergencyBand.text}</strong></p>
        {signpost.map(line => <p key={line}>{line}</p>)}
        <p>{askCopy.emergencyLead}</p>
        <p><a href="/emergency">{askCopy.emergencyLink}</a></p>
      </section>;
    case "decline":
      return <section aria-live="polite"><p>{declineCopy[result.reason]}</p><p>{askCopy.boundary}</p></section>;
    case "capped":
      return <section aria-live="polite"><p>{result.which === "month" ? askCopy.cappedMonth : askCopy.cappedDay}</p></section>;
    default:
      return <section aria-live="polite"><p>{askCopy.unavailable}</p></section>;
  }
}

export function Ask({ callAction, signpost }: Props) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult>();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try { setResult(await callAction({ question })); }
    catch { setResult({ status: "unavailable" }); }
    finally { setBusy(false); }
  }

  // kw-home-section sets padding: X 0, so the container (and its side padding) sits inside it, not on the same element.
  return <main className="kw-home-section"><div className="container narrow">
    <h1 className="page-title">{askCopy.heading}</h1>
    <p>{askCopy.intro}</p>
    <p>{askCopy.privacy}</p>
    <form onSubmit={submit}>
      <label htmlFor="ask-question">{askCopy.label}</label>
      <textarea id="ask-question" value={question} maxLength={MAX_QUESTION} rows={3}
        onChange={event => setQuestion(event.target.value)} autoComplete="off" spellCheck />
      <button className="button button-primary" type="submit" disabled={busy || !question.trim()}>{askCopy.heading}</button>
    </form>
    {result && <Result result={result} signpost={signpost} />}
  </div></main>;
}
