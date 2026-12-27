"use client";
import React, { useState } from "react";
import { CODE_WORD_SHARE } from "../../lib/launch";
import { BlankNumbers, CALLBACK_RULE } from "./CallbackCard";
import { ShareToFamily } from "./ShareToFamily";
import styles from "./FreeTools.module.css";
import { PrintButton } from "./PrintButton";
import { CODE_WORD_FIXES as FIX, LANDLINE, SIGNED_999 } from "../../lib/free-tools/code-word-fixes";

/**
 * Family code word and callback card (signature moment 1, free, no account).
 *
 * PRIVACY: everything typed here stays in this component's memory and is gone when the tab closes.
 * Nothing is saved to the browser, sent to a server, or logged. The code word itself is never typed
 * into this page at all, and never printed: the cards carry trusted numbers and the callback rule only.
 * (Plan of record: any option to print the word waits for domestic-abuse and older-adult testing.)
 */

const WORDS_A = [
  "amber", "anchor", "apple", "badger", "biscuit", "blossom", "bramble", "candle", "canyon", "cobalt",
  "comet", "copper", "crumpet", "daisy", "dolphin", "ember", "falcon", "fern", "harbour", "hazel",
  "heron", "kettle", "lantern", "lemon", "maple", "marble", "meadow", "mitten", "nutmeg", "orchard",
] as const;
const WORDS_B = [
  "pebble", "pepper", "pickle", "pillow", "plum", "puffin", "quarry", "raven", "ribbon", "river",
  "saddle", "sailor", "spruce", "teapot", "thistle", "timber", "toffee", "tulip", "velvet", "violin",
  "walnut", "willow", "wombat", "yarrow", "zebra", "lighthouse", "parsnip", "glacier", "carousel", "pumpkin",
] as const;

function pick<T>(list: readonly T[]): T {
  const n = new Uint32Array(1);
  globalThis.crypto.getRandomValues(n);
  return list[n[0] % list.length];
}

/** Two unrelated everyday words, picked on this device. */
export function suggestWord(): string {
  return `${pick(WORDS_A)} ${pick(WORDS_B)}`;
}

type Person = { name: string; number: string };
const EMPTY: Person[] = [
  { name: "", number: "" },
  { name: "", number: "" },
  { name: "", number: "" },
  { name: "", number: "" },
];

export { CALLBACK_RULE };

/** A row with only a name or only a number can't be used on a frightening call (Astra B35 J01-B9). */
export const halfFilled = (p: Person) => !p.name.trim() !== !p.number.trim();

/** `fixed`: Astra B35 and B36 corrections (lib/free-tools/code-word-fixes.ts), held by the page until Ben signs them. */
export function CodeWordBuilder({ fixed = false }: { fixed?: boolean } = {}) {
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [family, setFamily] = useState("");
  const [people, setPeople] = useState<Person[]>(EMPTY);
  const [backup, setBackup] = useState("");

  const filled = people.filter((p) => p.name.trim() || p.number.trim());
  const heading = family.trim() ? `${family.trim()}: our callback rule` : "Our family callback rule";

  function update(index: number, key: keyof Person, value: string) {
    setPeople((current) => current.map((p, i) => (i === index ? { ...p, [key]: value } : p)));
  }

  return (
    <>
      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="step-word">
        <div className={styles.panelHead}>
          <span className={styles.stepNumber} aria-hidden="true">1</span>
          <h2 id="step-word" className={styles.panelTitle}>Choose your word together, out loud</h2>
        </div>
        <div className={styles.panelBody}>
          <p className={styles.doFirst}>Sit together for two minutes and agree one word or short phrase.</p>
          {fixed ? (
            <ul>
              <li><strong>Good:</strong> two everyday words that don&apos;t go together, like &ldquo;kettle zebra&rdquo;. {FIX.REMEMBER} Don&apos;t use the examples on this page as your own word.</li>
              <li><strong>Avoid:</strong> pet names, birthdays, street names, football teams, or anything that has ever been posted online or in a group chat.</li>
              <li><strong>Keep it spoken:</strong> don&apos;t text it, email it or type it into an app, including this one. Tell new people face to face.</li>
              <li><strong>{FIX.HANG_UP_FIRST.lead}</strong> {FIX.HANG_UP_FIRST.rest}</li>
              <li>{FIX.PRIVATELY}</li>
            </ul>
          ) : (
          <ul>
            <li><strong>Good:</strong> two everyday words that don&apos;t go together, like &ldquo;kettle zebra&rdquo;. Easy to remember when you&apos;re frightened. Don&apos;t use the examples on this page as your own word.</li>
            <li><strong>Avoid:</strong> pet names, birthdays, street names, football teams, or anything that has ever been posted online or in a group chat.</li>
            <li><strong>Keep it spoken:</strong> don&apos;t text it, email it or type it into an app, including this one. Tell new people face to face.</li>
            <li><strong>Ask, never offer:</strong> if a call worries you, ask them for the word. Never say it for them.</li>
            <li><strong>Change it</strong> if you think someone outside the family has heard it.</li>
          </ul>
          )}
          <div className={styles.actions}>
            <button type="button" className={`button button-secondary ${styles.toolButton}`} onClick={() => setSuggestion(suggestWord())}>
              {suggestion ? "Suggest another" : "Suggest a word pair"}
            </button>
            {fixed && suggestion && (
              <button type="button" className={`button button-secondary ${styles.toolButton}`} onClick={() => setSuggestion(null)}>
                {FIX.HIDE}
              </button>
            )}
          </div>
          <div aria-live="polite">
            {suggestion && (
              <>
                <output className={styles.suggestion}>{suggestion}</output>
                <p className={styles.privacyNote}>
                  Picked at random on this device. It isn&apos;t saved or sent anywhere, and it won&apos;t appear on your card. Use it, change it, or pick your own.
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="step-rule">
        <div className={styles.panelHead}>
          <span className={styles.stepNumber} aria-hidden="true">2</span>
          <h2 id="step-rule" className={styles.panelTitle}>Agree the callback rule</h2>
        </div>
        <div className={styles.panelBody}>
          <p className={styles.doFirst}>The word is a second check. The callback is the routine.</p>
          <p>
            A voice can be copied from a few seconds of video, and a word can be overheard or said under pressure. So the rule is the same every time: hang up, then call back on a number you already have saved. Not the number that called you, and not one they give you.
          </p>
          <div className={styles.callout}>
            <p><strong>Our rule:</strong> {CALLBACK_RULE}</p>
          </div>
          {fixed && <p>{FIX.NO_ANSWER}</p>}
          {fixed && <p className={styles.privacyNote}>{FIX.CARDS_SEEN}</p>}
          <label className={styles.field} style={{ marginTop: "var(--kw-space-4)" }}>
            <span>Who do you call if you can&apos;t reach them? (optional)</span>
            <input className={styles.input} value={backup} onChange={(e) => setBackup(e.target.value)} placeholder={fixed ? "For example: Auntie Sam" : "For example: Auntie Sam, or their school office"} autoComplete="off" maxLength={60} />
          </label>
        </div>
      </section>

      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="step-numbers">
        <div className={styles.panelHead}>
          <span className={styles.stepNumber} aria-hidden="true">3</span>
          <h2 id="step-numbers" className={styles.panelTitle}>Add the numbers you&apos;d call back</h2>
        </div>
        <div className={styles.panelBody}>
          <p>
            Copy them from your own contacts, not from a message. Up to four people. These go on the cards only, so leave out anyone who shouldn&apos;t be on a card that might be seen by others.
          </p>
          <label className={styles.field}>
            <span>Card title (optional)</span>
            <input className={styles.input} value={family} onChange={(e) => setFamily(e.target.value)} placeholder="For example: The Okafor family" autoComplete="off" maxLength={40} />
          </label>
          {people.map((person, index) => {
            const half = fixed && halfFilled(person);
            return (
            <div className={styles.personRow} key={index} role="group" aria-label={`Person ${index + 1}`}>
              <label className={styles.field}>
                <span>Name {index + 1}</span>
                <input className={styles.input} value={person.name} onChange={(e) => update(index, "name", e.target.value)} aria-describedby={half ? `check-${index}` : undefined} placeholder={index === 0 ? "Mum" : index === 1 ? "Grandad" : ""} autoComplete="off" maxLength={30} />
              </label>
              <label className={styles.field}>
                <span>Number {index + 1}</span>
                <input className={styles.input} type="tel" inputMode="tel" value={person.number} onChange={(e) => update(index, "number", e.target.value)} aria-describedby={half ? `check-${index}` : undefined} autoComplete="off" maxLength={20} />
              </label>
              {half && <p id={`check-${index}`} className={styles.privacyNote}>{FIX.CHECK_ROW}</p>}
            </div>
            );
          })}
          <p className={styles.privacyNote}>
            Nothing you type here is saved or sent. Close the page and it&apos;s gone, so print before you leave.
          </p>
        </div>
      </section>

      <section className={`kw-glass ${styles.panel}`} aria-labelledby="step-print">
        <div className={`${styles.panelHead} ${styles.screenOnly}`}>
          <span className={styles.stepNumber} aria-hidden="true">4</span>
          <h2 id="step-print" className={styles.panelTitle}>Print your cards</h2>
        </div>
        <div className={styles.panelBody}>
          <p className={styles.screenOnly}>
            One for each wallet or phone case, and one for the fridge. Your code word is not on either card.
          </p>
          <div className={styles.preview}>
            <div>
              <div className={`${styles.printCard} ${styles.walletCard}${fixed ? ` ${styles.walletFixed}` : ""}`} aria-label="Wallet card preview">
                <h3>Stop. Hang up. Call back.</h3>
                {fixed && <p><strong>{SIGNED_999}</strong></p>}
                {fixed
                  ? <p>{FIX.WALLET_ASKED}</p>
                  : <p>Money, codes or secrecy asked for? Call back on a saved number, even if they sound right or know our word.</p>}
                <Numbers people={filled} />
                {backup.trim() && <p>Can&apos;t reach them? Call {backup.trim()}.</p>}
                {fixed && <p>{FIX.NO_ANSWER}</p>}
                {/* Shared words, part 11: Ben's landline line goes above the bank's number and 159. */}
                {fixed && <p>{LANDLINE}</p>}
                <p>Worried about your bank? Call <strong>159</strong>.</p>
              </div>
              <p className={`${styles.cardCaption} ${styles.screenOnly}`}>Wallet card, 85 × 54 mm</p>
            </div>
            <div>
              <div className={`${styles.printCard} ${styles.fridgeCard}`} aria-label="Fridge card preview">
                <h3>{heading}</h3>
                {fixed && <p><strong>{SIGNED_999}</strong></p>}
                <ol>
                  <li><strong>Stop.</strong> Money, a code, a password or &ldquo;don&apos;t tell anyone&rdquo;? That&apos;s the signal.</li>
                  {fixed
                    ? <li><strong>{FIX.HANG_UP_FIRST.lead}</strong> {FIX.HANG_UP_FIRST.rest}</li>
                    : <li><strong>Hang up.</strong> Ask for our word if you like, but never say it for them.</li>}
                  <li><strong>Call back</strong> on a number we already have. Even if they knew the word.</li>
                </ol>
                <Numbers people={filled} />
                {backup.trim() && <p>If we can&apos;t reach them, we call {backup.trim()}.</p>}
                {fixed && <p>{FIX.NO_ANSWER}</p>}
                {fixed && <p>{FIX.NEVER_TELL}</p>}
                <p>No one in this family gets told off for checking.</p>
                {fixed && <p>{LANDLINE}</p>}
                <p>Bank worries: 159. Report a scam: Report Fraud 0300 123 2040, or Police Scotland on 101 in Scotland.</p>
                {fixed && <p>{FIX.NORTHERN_IRELAND}</p>}
              </div>
              <p className={`${styles.cardCaption} ${styles.screenOnly}`}>Fridge card, A5</p>
            </div>
          </div>
          <div className={`${styles.actions} ${styles.screenOnly}`}>
            <PrintButton label="Print both cards" />
          </div>
        </div>
      </section>

      {CODE_WORD_SHARE && <ShareToFamily />}
    </>
  );
}

function Numbers({ people }: { people: Person[] }) {
  if (people.length === 0) return <BlankNumbers />;
  return (
    <dl className={styles.numbers}>
      {people.map((p, i) => (
        <div key={i}>
          <dt>{p.name.trim() || " "}</dt>
          <dd>{p.number.trim() || " "}</dd>
        </div>
      ))}
    </dl>
  );
}
