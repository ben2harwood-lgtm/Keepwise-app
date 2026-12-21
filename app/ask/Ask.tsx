"use client";

import { useState } from "react";
import type { AskResult } from "../../lib/ask/answer";
import { askCopy, reusedCopy } from "../../lib/ask/copy";
import { MAX_QUESTION, screen } from "../../lib/ask/rules";

type Props = { callAction: (request: unknown) => Promise<AskResult>; signpost: string[] };

const declineCopy = {
  unsure: askCopy.unsure, ambiguous: askCopy.ambiguous, length: askCopy.length, personal: askCopy.personal,
  advice: askCopy.advice, person: askCopy.person, check: askCopy.check, offTopic: askCopy.offTopic,
} as const;

export function Result({ result, signpost }: { result: AskResult; signpost: string[] }) {
  switch (result.status) {
    case "answer":
      return <section>
        <p>{askCopy.answerLead}</p>
        <ol>{result.sentences.map((s, i) => {
          const n = result.sources.findIndex(src => src.id === s.cite) + 1;
          return <li key={i}>{s.text} <a href={"#" + s.cite.replace(/[^a-z0-9-]/gi, "-")} aria-label={`Source ${n}`}>[{n}]</a></li>;
        })}</ol>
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
      return <section>
        <p className="emergency-band"><strong>{reusedCopy.emergencyBand.text}</strong></p>
        {signpost.map(line => <p key={line}>{line}</p>)}
        <p>{askCopy.emergencyLead}</p>
        <p><a href="/emergency">{askCopy.emergencyLink}</a></p>
      </section>;
    case "decline":
      return <section><p>{declineCopy[result.reason]}</p><p>{askCopy.boundary}</p></section>;
    case "capped":
      return <section><p>{result.which === "month" ? askCopy.cappedMonth : askCopy.cappedDay}</p></section>;
    default:
      return <section><p>{askCopy.unavailable}</p></section>;
  }
}

/** Without a usable server result, the browser can still show official help immediately. */
export function settle(question: string, result?: AskResult): AskResult {
  if ((!result || result.status === "unavailable") && screen(question).kind === "emergency") return { status: "emergency" };
  return result ?? { status: "unavailable" };
}

export function Ask({ callAction, signpost }: Props) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult>();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const fallback = settle(question);
    if (fallback.status === "emergency") {
      setResult(fallback);
      // Keep the authenticated outcome count best-effort. A late reply must never replace the signpost.
      void callAction({ question }).catch(() => {});
      return;
    }
    setBusy(true);
    try { setResult((await callAction({ question })) ?? fallback); }
    catch { setResult(fallback); }
    finally { setBusy(false); }
  }

  // kw-home-section sets padding: X 0, so the container (and its side padding) sits inside it, not on the same element.
  return <main className="kw-home-section"><div className="container narrow">
    <h1 className="page-title">{askCopy.heading}</h1>
    <p>{askCopy.intro}</p>
    <p id="ask-privacy">{askCopy.privacy}</p>
    <form onSubmit={submit} aria-busy={busy}>
      <label htmlFor="ask-question">{askCopy.label}</label>
      <textarea id="ask-question" aria-describedby="ask-privacy" value={question} maxLength={MAX_QUESTION} rows={3}
        onChange={event => setQuestion(event.target.value)} autoComplete="off" spellCheck />
      <button className="button button-primary" type="submit" disabled={busy || !question.trim()}>{askCopy.heading}</button>
    </form>
    {/* Both live regions are always in the page, so a screen reader announces what appears in them. */}
    <div role="alert" aria-live="assertive" aria-atomic="true">
      {result?.status === "emergency" && <Result result={result} signpost={signpost} />}
    </div>
    <div role="status" aria-live="polite" aria-atomic="true">
      {result && result.status !== "emergency" && <Result result={result} signpost={signpost} />}
    </div>
  </div></main>;
}
