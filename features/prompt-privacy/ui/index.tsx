"use client";

import React, { useEffect, useRef, useState } from "react";
import { memberButton } from "../../../lib/member/ui";
import { sliceTextSpan } from "../../_kit/text-span";
import styles from "./prompt.module.css";
import { watchedDeviceHeld } from "../../../lib/safety/watched-device";
import { BY_HAND, byHandOnly, checkPrompt, MAX_PROMPT_LENGTH, NEXT_STEP, needsCrisisLine, REPLACEMENTS, replaceFinding, type PromptCheck } from "../logic/check";

const example = "Help me write a polite note to the club. My contact is organiser@example.test. Login code: 123456.";
const cannotSpot = [
  "A person's story or situation that others would recognise.",
  "First names on their own, nicknames and usernames.",
  "Towns, clubs, teams and events that point to where you live.",
  "Photos, screenshots and files you attach to the AI tool.",
  "Details that are misspelt or written in an unusual way.",
];
const before = "Robin Example is 11 and goes to Pretend Primary School. He has ADHD. We live at 14 Pretend Road, ZZ99 9ZZ. Help me plan a homework routine.";
const after = "My 11-year-old has ADHD. Help me plan a homework routine that works after school.";

/** shared-words.md item 20, word for word. Emergency wording: Astra, then Ben. */
const SELF_HARM_HELP = "Call 999 now for a serious injury or possible overdose, even if the person seems well. Call 999 if you can't keep yourself or someone else safe. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000. To talk to someone, any time: call Samaritans on 116 123, or text SHOUT to 85258. Under 19? Call Childline free on 0800 1111.";

const statusCopy = {
  empty: "Add some text before checking.",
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
      ? `${result.findings.length} ${result.findings.length === 1 ? "detail to review" : "details to review"}. This is not a full list, so read the rest too.`
      : "No supported pattern was found. That does not mean it is fine to share. Read through the whole extract for other private details."
    : result ? statusCopy[result.status] : message;

  // Text about self-harm or suicide gets the shared self-harm and suicide line (shared-words.md item 20), word for word,
  // in that order. Held with the shared safety warning: hidden until Ben signs it (lib/safety/watched-device.ts). CLM-422-522.
  const crisis = result?.status === "complete" && needsCrisisLine(text);

  return <section aria-label="Check text before you share it">
    <p>Paste the text you are about to give an AI tool, such as a message, an email or notes about your child. It stays in this browser. KeepWise does not save or send your text. Choose Clear text and results before leaving.</p>
    <p>The check runs on this page only when you choose Check this text. It does not read other text or send your extract to an AI service.</p>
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
      className={styles.editor}
      aria-describedby="prompt-privacy-note prompt-privacy-limits"
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      value={text}
      onChange={(event) => updateText(event.currentTarget.value)}
    />
    <p id="prompt-privacy-note">Use up to 4,000 characters. Some characters, including many emoji, count as more than one.</p>
    <div className={styles.actions}>
      <button type="button" className="button button-primary" style={memberButton} onClick={runCheck}>Check this text</button>
      <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
        updateText("", "Text and results cleared.");
        editor.current?.focus();
      }}>Clear text and results</button>
    </div>
    <p role="status">{summary}</p>
    {crisis && !watchedDeviceHeld() && <p className="no-print">{SELF_HARM_HELP}</p>}
    {result?.status === "complete" && <section className={`kw-glass ${styles.findings} ${styles.gap}`} aria-labelledby="prompt-privacy-cannot">
      <h2 id="prompt-privacy-cannot">What this check can’t spot</h2>
      <ul className={styles.list}>{cannotSpot.map((line) => <li key={line}>{line}</li>)}</ul>
      <p>Review the whole extract yourself before sharing.</p>
    </section>}
    {result?.status === "complete" && result.findings.length > 0 && <section className={`kw-glass ${styles.findings} ${styles.gap}`} aria-labelledby="prompt-privacy-findings">
      <h2 id="prompt-privacy-findings">Review the highlights</h2>
      <ol>
        {result.findings.map((finding, index) => <li key={finding.start}>
          <p><strong>{finding.labels.join(", ")}</strong><br /><mark className={styles.match}>
            {sliceTextSpan(text, finding)}
          </mark></p>
          <p>{NEXT_STEP[finding.labels[0]]}</p>
          {byHandOnly(finding) && <p>{BY_HAND}</p>}
          <div className={styles.actions}>
            <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
              editor.current?.focus();
              editor.current?.setSelectionRange(finding.start, finding.end);
            }}>Edit detail {index + 1} in text</button>
            {!byHandOnly(finding) && <button type="button" className="button button-secondary" style={memberButton} onClick={() => {
              updateText(replaceFinding(text, finding, REPLACEMENTS[finding.labels[0]]), "Detail replaced. Check the edited text again.");
              editor.current?.focus();
            }}>Replace detail {index + 1} with “{REPLACEMENTS[finding.labels[0]]}”</button>}
          </div>
        </li>)}
      </ol>
    </section>}
    {result?.status === "complete" && <section className={`kw-glass ${styles.findings} ${styles.gap}`} aria-labelledby="prompt-privacy-next">
      <h2 id="prompt-privacy-next">What to do next</h2>
      <p>Swap each detail for a general word, then check again. For example, write “my 11-year-old” instead of a name and age, and “a school in our town” instead of the school’s name.</p>
      <dl className={styles.example}>
        <dt>Before</dt>
        <dd>{before}</dd>
        <dt>After</dt>
        <dd>{after}</dd>
      </dl>
    </section>}
  </section>;
}
