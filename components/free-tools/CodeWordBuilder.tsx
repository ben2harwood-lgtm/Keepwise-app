"use client";
import React, { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { CODE_WORD_SHARE } from "../../lib/launch";
import { BlankNumbers, CALLBACK_RULE } from "./CallbackCard";
import { ShareToFamily } from "./ShareToFamily";
import styles from "./FreeTools.module.css";
import { PrintButton } from "./PrintButton";
import { printPage } from "../../lib/files/output";
import { forgetOnLeave } from "../../features/library-search/ui/forget";
import { CODE_WORD_FIXES as FIX, HELD_BANK, LANDLINE, SIGNED_999 } from "../../lib/free-tools/code-word-fixes";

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

/**
 * A number nobody could dial: letters, or too few or too many digits ("abc", "1"). Spaces, dashes, dots, brackets and
 * one leading + are allowed, so UK and international formats pass (Astra R41 J01-13). type="tel" checks none of this.
 */
export function unusableNumber(number: string): boolean {
  const n = number.trim();
  if (!n) return false;
  if (!/^\+?[\d\s().-]+$/.test(n)) return true;
  const digits = n.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return true;
  return incompleteUkMobile(n, digits);
}

/**
 * A UK mobile with too few or too many digits (Astra Q18 J01-5: "07700 90" passed the seven-digit minimum). UK mobiles
 * are 07 and 9 more digits: 11 digits from 07, 12 after + from +44 7 (a "(0)" after +44 is allowed), 14 from 0044 7
 * (Ofcom's numbering notification). Other UK and international numbers keep the 7 to 15 digit check.
 */
function incompleteUkMobile(n: string, digits: string): boolean {
  const national = n.startsWith("+") ? (digits.startsWith("44") ? digits.slice(2) : null)
    : digits.startsWith("0044") ? digits.slice(4) : digits.startsWith("0") ? digits : null;
  if (national === null) return false;
  const local = national.startsWith("0") ? national.slice(1) : national;
  return local.startsWith("7") && local.length !== 10;
}

/** A row to check before printing: half filled, or a number that can't be dialled. Blank rows are fine. */
export const needsCheck = (p: Person) => halfFilled(p) || unusableNumber(p.number);

/** The contacts that go on the cards: corrected, a row to check never does (Astra R41 J01-13). Blank rows never do. */
export const cardPeople = (people: readonly Person[], fixed: boolean) =>
  people.filter((p) => (p.name.trim() || p.number.trim()) && !(fixed && needsCheck(p)));

/** Which card a print button prints: both, or one of them (Astra R41 J01-12: different contacts on each card). */
type Only = "wallet" | "fridge" | null;

/** `fixed`: Astra B35 and B36 corrections (lib/free-tools/code-word-fixes.ts), held by the page until Ben signs them. */
export function CodeWordBuilder({ fixed = false }: { fixed?: boolean } = {}) {
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [family, setFamily] = useState("");
  const [people, setPeople] = useState<Person[]>(EMPTY);
  const [backup, setBackup] = useState("");
  const [only, setOnly] = useState<Only>(null);
  const [blocked, setBlocked] = useState(false);

  // Corrected: a row to check never goes on a card, and printing waits until it is fixed or emptied (Astra R41 J01-13).
  const check = fixed && people.some(needsCheck);
  const filled = cardPeople(people, fixed);
  function clear() {
    setSuggestion(null); setFamily(""); setPeople(EMPTY); setBackup(""); setBlocked(false);
  }
  // Corrected: what was typed goes when the page is left, so the browser's back button doesn't bring it back (Astra R41 J01-14).
  useEffect(() => (fixed ? forgetOnLeave(window, clear) : undefined), [fixed]);
  function print(which: Only) {
    if (check) { setBlocked(true); return; }
    setBlocked(false);
    flushSync(() => setOnly(which));
    // Some browsers return from print() before printing, so the choice is reset only once printing is over.
    window.addEventListener("afterprint", () => setOnly(null), { once: true });
    void printPage();
  }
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
              <li><strong>Keep it spoken:</strong> don&apos;t text it, email it or type it into an app, including this one. Tell only family or close friends you trust, face to face.</li>
              {/* Hang up, the landline check, then call back (Astra R41 J01-8). */}
              <li><strong>{FIX.HANG_UP_FIRST.lead}</strong> {LANDLINE} {FIX.HANG_UP_FIRST.rest}</li>
              <li>{FIX.PRIVATELY}</li>
            </ul>
          ) : (
          <ul>
            <li><strong>Good:</strong> two everyday words that don&apos;t go together, like &ldquo;kettle zebra&rdquo;. Easy to remember when you&apos;re frightened. Don&apos;t use the examples on this page as your own word.</li>
            <li><strong>Avoid:</strong> pet names, birthdays, street names, football teams, or anything that has ever been posted online or in a group chat.</li>
            <li><strong>Keep it spoken:</strong> don&apos;t text it, email it or type it into an app, including this one. Only tell close family who are part of the plan, face to face.</li>
            {/* No "ask them for the word" while still on the call (Astra R41 J01-6): the corrected list says hang up first. */}
            <li><strong>Change it</strong> if you think someone outside the family has heard it.</li>
          </ul>
          )}
          {fixed && <p className={styles.privacyNote}>{FIX.LISTENERS}</p>}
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
          {fixed ? (
            // Hang up, Ben's landline line, then call back. The landline line is above the shared rule too (Astra R41 J01-8).
            <>
              <p>{FIX.RULE_WHY.lead}</p>
              <p>{LANDLINE}</p>
              <p>{FIX.RULE_WHY.callBack}</p>
            </>
          ) : (
          <p>
            A voice can be copied from a few seconds of video, and a word can be overheard or said under pressure. So the rule is the same every time: hang up, then call back on a number you already have saved. Not the number that called you, and not one they give you. If the landline they rang is your only phone, first ring someone whose voice you know, or wait at least 10 to 15 minutes.
          </p>
          )}
          {/* Corrected: no "Our rule" box. The shared rule (unchanged, other pages use it) goes from hanging up straight to
              calling back, so here the three lines above say it in order instead (Astra Q18 J01-1, fresh reader). */}
          {!fixed && (
            <div className={styles.callout}>
              <p><strong>Our rule:</strong> {CALLBACK_RULE}</p>
            </div>
          )}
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
            const half = fixed && needsCheck(person);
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
          {fixed ? (
            <>
              <p className={styles.privacyNote}>Nothing you type here is saved or sent. {FIX.COPIES}</p>
              <div className={styles.actions}>
                <button type="button" className={`button button-secondary ${styles.toolButton}`} onClick={clear}>{FIX.PRINT.clear}</button>
              </div>
            </>
          ) : (
            <p className={styles.privacyNote}>We don’t save or receive what you type here. Print before you leave. On a shared device, clear the boxes when you finish.</p>
          )}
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
          {fixed && <p className={styles.screenOnly}>{FIX.PREVIEW}</p>}
          <div className={styles.preview} data-kw-print-only={only ?? undefined}>
            <div className={styles.walletSlot}>
              {/* Both versions: Ben's signed 999 line comes before anything else (Astra R41 J01-7, B36 J02-B1). */}
              {fixed ? (
                // Corrected: two faces, each 85.6 x 54 mm, folded on the dotted line. Every line a relative needs fits at a
                // readable size only that way (Astra R41 J01-9, J01-16; tests/free-tools/code-word-print-fit.mjs).
                <div className={`${styles.printCard} ${styles.walletCard} ${styles.walletFixed} ${styles.walletFold}`} aria-label="Wallet card preview">
                  <div className={styles.walletFace}>
                    <p><strong>{SIGNED_999}</strong></p>
                    {/* Someone coming to collect goes to 999 before any landline wait: shared words item 2 (Astra Q18 J01-2). */}
                    <p>{FIX.STILL_HAPPENING}</p>
                    {/* 999 first, then hang up, the landline check and only then call back, heading included (Astra R41 J01-8, J01-9, Q18 J01-1). */}
                    <h3>{FIX.WALLET_HEAD}</h3>
                    <p>{FIX.WALLET_ASKED}</p>
                    <p>{LANDLINE}</p>
                    <p>{FIX.WALLET_CALL}</p>
                  </div>
                  <div className={styles.walletFace}>
                    <p>{FIX.NEVER_TELL}</p>
                    <Numbers people={filled} />
                    {backup.trim() && <p>Can&apos;t reach them? Call {backup.trim()}.</p>}
                    <p>{FIX.NO_ANSWER}</p>
                    <p>{FIX.CARD_BANK}</p>
                  </div>
                </div>
              ) : (
                <div className={`${styles.printCard} ${styles.walletCard} ${styles.walletFixed}`} aria-label="Wallet card preview">
                  <p><strong>{SIGNED_999}</strong></p>
                  <h3>Stop. Hang up. Call back.</h3>
                  <p>Never share a code or password. Asked for money? Call back on a saved number, even if they know our word.</p>
                  <p>Landline? Use another line or wait 10 to 15 minutes before calling back.</p>
                  <Numbers people={filled} />
                  {backup.trim() && <p>Can&apos;t reach them? Call {backup.trim()}.</p>}
                  <p>{HELD_BANK}</p>
                </div>
              )}
              <p className={`${styles.cardCaption} ${styles.screenOnly}`}>Wallet card</p>
            </div>
            <div className={styles.fridgeSlot}>
              <div className={`${styles.printCard} ${styles.fridgeCard}${fixed ? ` ${styles.fridgeFixed}` : ""}`} aria-label="Fridge card preview">
                {/* Corrected: Ben's 999 line before anything else, the heading too (Astra Q18 J01-1). Then a scam still
                    happening (shared words item 2), before the landline wait and the bank (shared words item 5: the wait never
                    comes before a 999 call), and the network line right after its 101 (item 4). */}
                {fixed && <p><strong>{SIGNED_999}</strong></p>}
                {fixed && <p>{FIX.STILL_HAPPENING}</p>}
                {fixed && <p>{FIX.NI_NETWORK}</p>}
                <h3>{heading}</h3>
                {!fixed && <p><strong>{SIGNED_999}</strong></p>}
                <ol>
                  <li><strong>Stop.</strong> Money, a code, a password or &ldquo;don&apos;t tell anyone&rdquo;? That&apos;s the signal.</li>
                  {fixed
                    ? <li><strong>{FIX.HANG_UP_FIRST.lead}</strong> {LANDLINE}</li>
                    : <li><strong>Hang up,</strong> even if they know our word. Never say it for them, and never share a code.</li>}
                  {fixed
                    ? <li><strong>Call back</strong> on a number we already have. Even if they knew the word.</li>
                    : <li><strong>Call back</strong> on a number we already have. On the same landline, wait at least 10 to 15 minutes first.</li>}
                </ol>
                <Numbers people={filled} />
                {backup.trim() && <p>If we can&apos;t reach them, we call {backup.trim()}.</p>}
                {fixed && <p>{FIX.NO_ANSWER}</p>}
                {fixed && <p>{FIX.NEVER_TELL}</p>}
                {/* No promise that nobody gets told off: not every home is safe (Astra R41 J01-12). */}
                {fixed ? (
                  <>
                    <p>{FIX.CARD_BANK}</p>
                    {/* Where to report, Scotland and Northern Ireland included: shared words item 3 (Astra Q18 J01-2). */}
                    <p>{FIX.REPORT}</p>
                  </>
                ) : (
                  <>
                    <p>{HELD_BANK}</p>
                    <p>Report a scam: Report Fraud 0300 123 2040, or Police Scotland on 101 in Scotland.</p>
                  </>
                )}
              </div>
              <p className={`${styles.cardCaption} ${styles.screenOnly}`}>Fridge card</p>
            </div>
          </div>
          {fixed ? (
            <>
              <div className={`${styles.actions} ${styles.screenOnly}`}>
                <button type="button" className="button button-primary" data-kw-print onClick={() => print(null)}>Print both cards</button>
                <button type="button" className="button button-secondary" onClick={() => print("wallet")}>{FIX.PRINT.wallet}</button>
                <button type="button" className="button button-secondary" onClick={() => print("fridge")}>{FIX.PRINT.fridge}</button>
              </div>
              <div aria-live="polite" className={styles.screenOnly}>{blocked && check && <p className={styles.privacyNote}>{FIX.CHECK_FIRST}</p>}</div>
            </>
          ) : (
            <div className={`${styles.actions} ${styles.screenOnly}`}>
              <PrintButton label="Print both cards" />
            </div>
          )}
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
