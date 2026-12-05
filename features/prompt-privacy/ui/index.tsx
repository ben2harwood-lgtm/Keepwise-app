"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { sliceTextSpan } from "../../request-check/logic/text-span";
import { checkPrompt, MAX_PROMPT_LENGTH, replaceFinding, type PromptCheck } from "../logic/check";

const example = "Help me write a polite note to the club. My contact is organiser@example.test. Login code: 123456.";
const statusCopy = {
  empty: "Add a fictional extract before checking.",
  "too-long": "The new extract was too long and was not kept or checked. Your previous text is still in the editor. Use 4,000 characters or fewer, or review the extract yourself.",
  "too-many-matches": "The check stopped before it could finish. Try a shorter extract.",
  incomplete: "The check could not finish. Try a shorter extract or read it through yourself.",
};

export default function PromptPrivacyScreen() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<PromptCheck | null>(null);
  const [message, setMessage] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);

  function updateText(next: string, notice = "") {
    const tooLong = next.length > MAX_PROMPT_LENGTH;
    if (!tooLong) setText(next);
    setResult(tooLong ? { status: "too-long" } : null);
    setMessage(notice);
  }

  useEffect(() => {
    const discard = () => {
      setText("");
      setResult(null);
      setMessage("");
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) discard();
    };
    window.addEventListener("pagehide", discard);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", discard);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  function runCheck() {
    try {
      setResult(checkPrompt(text));
    } catch {
      setResult({ status: "incomplete" });
    }
    setMessage("");
  }

  const summary = result?.status === "complete"
    ? result.findings.length
      ? `${result.findings.length} ${result.findings.length === 1 ? "detail to review" : "details to review"}.`
      : "No supported pattern was found. Read through the whole extract for other private details."
    : result ? statusCopy[result.status] : message;

  return <section aria-label="Check a fictional prompt">
    <p>Type or paste only the fictional extract you want to check. The check runs on this page only when you choose Check this text. It does not read other text or send your extract to an AI service.</p>
    <p id="prompt-privacy-limits">This checks a small set of patterns and can miss secrets, names and other identifying details. Review the whole extract yourself before sharing. You can edit any text and check it again.</p>
    <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
      updateText(example, "Fictional example loaded. Choose Check this text to scan it.");
      editor.current?.focus();
    }}>Load a fictional example</button>
    <p><label htmlFor="prompt-privacy-text"><strong>Text to check</strong></label></p>
    <textarea
      id="prompt-privacy-text"
      ref={editor}
      rows={6}
      style={memberInput}
      aria-describedby="prompt-privacy-note prompt-privacy-limits"
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      value={text}
      onChange={(event) => updateText(event.currentTarget.value)}
    />
    <p id="prompt-privacy-note">Use up to 4,000 characters. Leave out real messages, passwords and private information.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
      <button type="button" className="button button-secondary" style={memberButton} onClick={runCheck}>Check this text</button>
      <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
        updateText("", "Text and results cleared.");
        editor.current?.focus();
      }}>Clear text and results</button>
    </div>
    <p role="status">{summary}</p>
    {result?.status === "complete" && result.findings.length > 0 && <section aria-labelledby="prompt-privacy-findings">
      <h2 id="prompt-privacy-findings">Review the highlights</h2>
      <ol>
        {result.findings.map((finding, index) => <li key={finding.start}>
          <p><strong>{finding.labels.join(", ")}</strong><br /><mark style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {sliceTextSpan(text, finding)}
          </mark></p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
              editor.current?.focus();
              editor.current?.setSelectionRange(finding.start, finding.end);
            }}>Edit detail {index + 1} in text</button>
            <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
              updateText(replaceFinding(text, finding), "Detail replaced. Check the edited text again.");
              editor.current?.focus();
            }}>Replace detail {index + 1} with [removed]</button>
          </div>
        </li>)}
      </ol>
    </section>}
  </section>;
}
