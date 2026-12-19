"use client";

// The isolated checker does not load the Next.js root stylesheet.
import "../../../app/tokens.css";
import React, { useCallback, useEffect, useId, useRef, useState, type ClipboardEvent } from "react";
import { flushSync } from "react-dom";
import { MAX_INPUT_CHARACTERS } from "../logic/analyse";
import type { TextSpan } from "../logic/text-span";
import { RequestResult, type RequestFailure } from "./RequestResult";
import type { RequestCheckRelease } from "./release";
import { countWithinLimit, REDACTION, replaceSelection } from "./selection";
import { useRequestAnalysis } from "./use-analysis";
import styles from "./request-check.module.css";

interface RequestCheckProps {
  release: RequestCheckRelease | null;
  /** The isolated host provides fresh workers from preloaded local code without requesting an asset. */
  createWorker: () => Worker;
}

export function RequestCheck({ release, createWorker }: RequestCheckProps) {
  const [text, setText] = useState("");
  const [count, setCount] = useState(0);
  const [language, setLanguage] = useState("");
  const [issue, setIssue] = useState<RequestFailure | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const { outcome, run, cancel, clear: clearAnalysis } = useRequestAnalysis(createWorker);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const headingId = `${id}-result`;
  const result = typeof outcome === "object" ? outcome : null;
  const failure = issue ?? (outcome === "working" || typeof outcome === "object" ? null : outcome);
  const available = release?.rules.status === "published" && release.advice.status === "published";

  const clearEditor = useCallback(() => {
    clearAnalysis();
    setText("");
    setCount(0);
    setLanguage("");
    setIssue(null);
    setEditorKey((previous) => previous + 1);
  }, [clearAnalysis]);

  useEffect(() => {
    // Clear before the browser can keep a living page in its back/forward cache.
    const clearOnExit = () => flushSync(clearEditor);
    const clearOnRestore = (event: PageTransitionEvent) => {
      if (event.persisted) clearOnExit();
    };
    window.addEventListener("pagehide", clearOnExit);
    window.addEventListener("pageshow", clearOnRestore);
    return () => {
      window.removeEventListener("pagehide", clearOnExit);
      window.removeEventListener("pageshow", clearOnRestore);
    };
  }, [clearEditor]);

  useEffect(() => {
    if (issue === "unsupported-language" || (outcome && outcome !== "working")) {
      document.getElementById(headingId)?.focus();
    }
  }, [outcome, issue, headingId]);

  function rejectInput(reason: RequestFailure) {
    clearAnalysis();
    setIssue(reason);
  }

  function edit(next: string): boolean {
    const length = countWithinLimit(next);
    if (length === null) {
      rejectInput("input-too-long");
      return false;
    }
    clearAnalysis();
    setIssue(null);
    if (next !== text) setLanguage("");
    setText(next);
    setCount(length);
    return true;
  }

  function select(start: number, end: number) {
    const input = textarea.current;
    input?.focus();
    input?.setSelectionRange(start, end);
  }

  function insert(input: HTMLTextAreaElement, value: string) {
    if (value.length > MAX_INPUT_CHARACTERS * 2) {
      rejectInput("input-too-long");
      return;
    }
    const { selectionStart: start, selectionEnd: end } = input;
    const next = replaceSelection(text, start, end, value);
    let accepted = false;
    flushSync(() => { accepted = edit(next); });
    if (accepted) {
      const caret = next.length - (text.length - end);
      select(caret, caret);
    }
  }

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    event.preventDefault();
    const data = event.clipboardData;
    const plainText = data.getData("text/plain");
    if (!plainText || data.files.length) {
      rejectInput("unsupported-format");
      return;
    }
    insert(event.currentTarget, plainText);
  }

  function runCheck() {
    if (!available || issue || !language) return;
    if (language !== "en") rejectInput("unsupported-language");
    else if (text.trim()) run(text, release);
    else rejectInput("empty-input");
  }

  return (
    <section className={`kw-glass ${styles.checker}`} aria-labelledby={`${id}-title`} translate="no">
      <h1 id={`${id}-title`}>Check a request in a message</h1>
      <p>For adults. Choose the words you want to check. The checker cannot tell who sent the message.</p>
      {available ? (
        <>
          <p className={styles.note}>
            Runs on this device, including offline once the page is open.
            {" "}Rules {release.rules.version} · Guidance {release.advice.version}
          </p>
          <div className={styles.editor}>
            <label htmlFor={`${id}-text`}>Message text</label>
            <p id={`${id}-instructions`}>
              Paste or type English plain text. Select names, numbers or other private details to redact them.
              Leave out private conversations involving children.
            </p>
            <textarea
              key={editorKey}
              ref={textarea}
              id={`${id}-text`}
              value={text}
              rows={7}
              dir="auto"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={issue !== null && issue !== "unsupported-language"}
              aria-describedby={`${id}-instructions ${id}-limit`}
              onChange={(event) => edit(event.currentTarget.value)}
              onPaste={paste}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => event.preventDefault()}
            />
            <p className={styles.note} id={`${id}-limit`}>
              {count.toLocaleString("en-GB")} of {MAX_INPUT_CHARACTERS.toLocaleString("en-GB")} characters
            </p>
            <label htmlFor={`${id}-language`}>Language of the selected text</label>
            <p className={styles.note} id={`${id}-language-help`}>The rules cover English. KeepWise does not detect the language.</p>
            <select
              id={`${id}-language`} aria-describedby={`${id}-language-help`} value={language}
              onChange={(event) => {
                clearAnalysis();
                if (issue === "unsupported-language") setIssue(null);
                setLanguage(event.currentTarget.value);
              }}
            >
              <option value="">Choose the language</option>
              <option value="en">English</option>
              <option value="other">Another language or I’m not sure</option>
            </select>
            <div className={styles.buttons}>
              {outcome === "working" ? <button type="button" className="button button-secondary" onClick={cancel}>Cancel check</button> : (
                <button type="button" className="button button-primary" onClick={runCheck} disabled={issue !== null || !language}>Run check</button>
              )}
              <button type="button" className="button button-secondary" disabled={!text} onClick={() => {
                const input = textarea.current;
                if (input && input.selectionStart !== input.selectionEnd) insert(input, REDACTION);
                else input?.focus();
              }}>Redact selected text</button>
              <button type="button" className="button button-secondary" onClick={() => {
                flushSync(clearEditor);
                textarea.current?.focus();
              }}>Clear</button>
            </div>
          </div>
          <div role="status">{outcome === "working" && "Checking the text on this device…"}</div>
          {issue && issue !== "unsupported-language" && <p role="alert">Edit the text or choose Clear before trying again.</p>}
          {(result || failure) && (
            <>
              <RequestResult
                text={text} release={release} result={result} failure={failure} headingId={headingId}
                onSelect={({ start, end }: TextSpan) => select(start, end)}
              />
              <details className={`card ${styles.family}`}>
                <summary>Review our urgent-request checking routine</summary>
                <p>When a message asks for something urgent, pause and check with the person through a contact you already use.</p>
                <p>Practise together with a made-up request. Agree who you’d contact and how you’d start a fresh conversation.</p>
              </details>
            </>
          )}
        </>
      ) : (
        <p>Couldn’t analyse. The current checking rules and guidance are unavailable.</p>
      )}
    </section>
  );
}
