"use client";
import React, { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { CODE_WORD_SHARE } from "../../lib/launch";
import { BlankNumbers, CALLBACK_RULE } from "./CallbackCard";
import { ShareToFamily } from "./ShareToFamily";
import styles from "./FreeTools.module.css";
import { PrintButton } from "./PrintButton";
import { printPage } from "../../lib/files/output";
import { forgetOnLeave, forgetWhenHidden } from "../../features/library-search/ui/forget";
import { type CODE_WORD_FIXES, CODE_WORD_LANDLINE, HELD_BANK, SIGNED_999 } from "../../lib/free-tools/code-word-fixes";

/**
 * Family code word and callback card (signature moment 1, free, no account).
 *
 * PRIVACY: everything typed here stays in this component's memory and is gone when the tab closes.
 * KeepWise saves nothing to the browser, sends nothing to a server and logs nothing. A keyboard, spellchecker or screen
 * reader can still keep what it sees, so the corrected version says so and turns off spellcheck and autocorrect (Astra Q03 J01-4). The code word itself is never typed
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

/** The page's own example, "kettle zebra": families are told never to use it, so it is never suggested (Astra Q03 J01-7). */
export const isExamplePair = (a: string, b: string) => a === "kettle" && b === "zebra";

/** Two unrelated everyday words, picked on this device. Never the page's example pair. */
export function suggestWord(): string {
  for (;;) {
    const a = pick(WORDS_A);
    const b = pick(WORDS_B);
    if (!isExamplePair(a, b)) return `${a} ${b}`;
  }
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
 * The numbers that have only nine digits after the zero: 016977, and the listed blocks in Bolton (01204), Blackburn (01254) and a few other
 * areas. Anywhere else a digit is missing, also where the start looks the same: 017683 2345 is an Appleby number cut short, not a Penrith one
 * (Astra roll-106 Q11 J01-5, roll-113 Q03 J01-1), and only 016977 numbers that go on with 2 or 3 are this short (roll-115 Q04 J01-1). From Google's libphonenumber metadata for the UK (GB, fixedLine), read 29 December 2026,
 * which follows Ofcom's numbering data. No new number is this short.
 */
const SHORT_AREA = /^(?:1(?:2(?:0(?:46[1-4]|87[2-9])|545[1-79]|76(?:2\d|3[1-8]|6[1-6])|9(?:7(?:2[0-4]|3[2-5])|8(?:2[2-8]|7[0-47-9]|8[3-5])))|3(?:6(?:38[2-5]|47[23])|8(?:47[04-9]|64[0157-9]))|4(?:044[1-7]|20(?:2[23]|8\d)|6(?:0(?:30|5[2-57]|6[1-8]|7[2-8])|140)|8(?:052|87[1-3]))|5(?:2(?:4(?:3[2-79]|6\d)|76\d)|6(?:26[06-9]|686))|6(?:06(?:4\d|7[4-79])|295[5-7]|35[34]\d|47(?:24|61)|59(?:5[08]|6[67]|74)|9(?:55[0-4]|77[23]))|7(?:26(?:6[13-9]|7[0-7])|(?:442|688)\d|50(?:2[0-3]|[3-68]2|76))|8(?:27[56]\d|37(?:5[2-5]|8[239])|843[2-58])|9(?:0(?:0(?:6[1-8]|85)|52\d)|3583|4(?:66[1-8]|9(?:2[01]|81))|63(?:23|3[1-4])|9561))\d{3})$/;

/**
 * A complete UK number's national digits, without the domestic zero ("7700900123"), or null (Astra R41 J01-13, Q18
 * J01-5, Q03 J01-5, roll-39 Q02 J01-2 to J01-4). Spaces, dashes, dots and brackets are allowed. Accepted: 0 then 10
 * digits starting 1, 2, 3 or 7, or 0 then 9 digits in the few areas that have them (SHORT_AREA), or the same after +44 or 0044, with or without the domestic zero ("+44 (0)", "+44 (020)").
 * Other countries aren't accepted: their lengths need numbering data this page doesn't carry (FIX.UK_ONLY says so).
 */
export function ukNational(number: string): string | null {
  const n = number.trim();
  if (!/^\+?[\d\s().-]+$/.test(n)) return null;
  const digits = n.replace(/\D/g, "");
  const international = n.startsWith("+") ? digits : digits.startsWith("00") ? digits.slice(2) : null;
  let national: string;
  if (international === null) {
    if (!digits.startsWith("0")) return null;
    national = digits.slice(1);
  } else {
    if (!international.startsWith("44")) return null;
    national = international.slice(2).replace(/^0/, "");
  }
  return /^[1237]\d{9}$/.test(national) || SHORT_AREA.test(national) ? national : null;
}

/** A number nobody could dial, or one that isn't a complete UK number. Blank is fine. type="tel" checks none of this. */
export function unusableNumber(number: string): boolean {
  const n = number.trim();
  return n !== "" && ukNational(n) === null;
}

/**
 * UK grouping of the national digits (no leading zero), the same digits in every case: 020 xxxx xxxx, 03xx xxx xxxx,
 * 07xxx xxxxxx, 011x and 01x1 as 0121 xxx xxxx, other 01 as 01xxx xxxxxx, and 10-digit 01 as 016977 xxxx.
 */
const grouped = (d: string) => d.startsWith("7") ? `${d.slice(0, 4)} ${d.slice(4)}`
  : d.startsWith("2") ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`
  : d.startsWith("3") ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`
  : d.length === 9 ? `${d.slice(0, 5)} ${d.slice(5)}`
  : /^1(?:1\d|\d1)/.test(d) ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : `${d.slice(0, 4)} ${d.slice(4)}`;

/**
 * A number as the cards print it, from the same digits the check reads (Astra roll-39 Q02 J01-3): "+44 (0)7700 900123"
 * and "+44 (07700) 900123" print as "+44 7700 900123", "020.7946.0000" as "020 7946 0000". Anything else as typed.
 */
export function cardNumber(number: string): string {
  const n = number.trim();
  const national = ukNational(n);
  if (!national) return n;
  return n.startsWith("+") || n.replace(/\D/g, "").startsWith("00") ? `+44 ${grouped(national)}` : `0${grouped(national)}`;
}

/** A row to check before printing: half filled, or a number that can't be dialled. Blank rows are fine. */
export const needsCheck = (p: Person) => halfFilled(p) || unusableNumber(p.number);

/** The contacts that go on the cards: corrected, a row to check never does (Astra R41 J01-13). Blank rows never do. */
export const cardPeople = (people: readonly Person[], fixed: boolean) =>
  people.filter((p) => (p.name.trim() || p.number.trim()) && !(fixed && needsCheck(p)));

/** Which card a print button prints: both, or one of them (Astra R41 J01-12: different contacts on each card). */
type Only = "wallet" | "fridge" | null;

/** Only the corrected server page sends the new wording to the browser. */
export function CodeWordBuilder({ fixes: FIX }: { fixes?: typeof CODE_WORD_FIXES } = {}) {
  const fixed = FIX !== undefined;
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
  // A suggested word goes when the parent switches app or tab too. Names and numbers stay (Astra roll-96 Q14 J01-5).
  useEffect(() => (fixed ? forgetWhenHidden(document, () => setSuggestion(null)) : undefined), [fixed]);
  function print(which: Only) {
    if (check) { setBlocked(true); return; }
    setBlocked(false);
    flushSync(() => setOnly(which));
    // Some browsers return from print() before printing, so the choice is reset only once printing is over.
    window.addEventListener("afterprint", () => setOnly(null), { once: true });
    void printPage();
  }
  // Corrected: no spellcheck, autocorrect or capitals for names, numbers and titles (Astra Q03 J01-4).
  const quiet = fixed ? { spellCheck: false, autoCorrect: "off", autoCapitalize: "off" } : {};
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
              <li><strong>{FIX.HANG_UP_FIRST.lead}</strong> {FIX.LINE_CHECK} {FIX.HANG_UP_FIRST.rest}</li>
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
          {/* Before any suggestion or box: KeepWise keeps nothing, but a keyboard or screen reader might (Astra Q03 J01-4). */}
          {fixed && <p className={styles.privacyNote}>{FIX.PRIVACY} {FIX.LISTENERS}</p>}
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
                {fixed ? <p className={styles.privacyNote}>{FIX.SUGGESTED}</p> : (
                <p className={styles.privacyNote}>
                  Picked at random on this device. It isn&apos;t saved or sent anywhere, and it won&apos;t appear on your card. Use it, change it, or pick your own.
                </p>
                )}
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
              <p>{FIX.LINE_CHECK}</p>
              <p>{FIX.RULE_WHY.callBack}</p>
            </>
          ) : (
          <p>
            A voice can be copied from a few seconds of video, and a word can be overheard or said under pressure. So the rule is the same every time: hang up, then call back on a number you already have saved. Not the number that called you, and not one they give you. {CODE_WORD_LANDLINE}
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
            <input className={styles.input} value={backup} onChange={(e) => setBackup(e.target.value)} placeholder={fixed ? "For example: Auntie Sam" : "For example: Auntie Sam, or their school office"} autoComplete="off" {...quiet} maxLength={60} />
          </label>
        </div>
      </section>

      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="step-numbers">
        <div className={styles.panelHead}>
          <span className={styles.stepNumber} aria-hidden="true">3</span>
          <h2 id="step-numbers" className={styles.panelTitle}>Add the numbers you&apos;d call back</h2>
        </div>
        <div className={styles.panelBody}>
          {fixed && <p className={styles.privacyNote}>{FIX.PRIVACY}</p>}
          <p>
            Copy them from your own contacts, not from a message. Up to four people. These go on the cards only, so leave out anyone who shouldn&apos;t be on a card that might be seen by others.
          </p>
          {fixed && <p className={styles.privacyNote}>{FIX.UK_ONLY}</p>}
          <label className={styles.field}>
            <span>Card title (optional)</span>
            <input className={styles.input} value={family} onChange={(e) => setFamily(e.target.value)} placeholder="For example: The Okafor family" autoComplete="off" {...quiet} maxLength={40} />
          </label>
          {people.map((person, index) => {
            const half = fixed && needsCheck(person);
            return (
            <div className={styles.personRow} key={index} role="group" aria-label={`Person ${index + 1}`}>
              <label className={styles.field}>
                <span>Name {index + 1}</span>
                <input className={styles.input} value={person.name} onChange={(e) => update(index, "name", e.target.value)} aria-describedby={half ? `check-${index}` : undefined} placeholder={index === 0 ? "Mum" : index === 1 ? "Grandad" : ""} autoComplete="off" {...quiet} maxLength={30} />
              </label>
              <label className={styles.field}>
                <span>Number {index + 1}</span>
                <input className={styles.input} type="tel" inputMode="tel" value={person.number} onChange={(e) => update(index, "number", e.target.value)} aria-describedby={half ? `check-${index}` : undefined} autoComplete="off" {...quiet} maxLength={20} />
              </label>
              {half && <p id={`check-${index}`} className={styles.privacyNote}>{FIX.CHECK_ROW}</p>}
            </div>
            );
          })}
          {fixed ? (
            <>
              <p className={styles.privacyNote}>{FIX.COPIES}</p>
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
                // Corrected: four faces, each 85.6 x 54 mm, folded on the dotted lines. Every line a relative needs fits at a
                // readable 8pt only that way (Astra R41 J01-9, J01-16; fresh reader on e264201c8; tests/free-tools/code-word-print-fit.mjs).
                <div className={`${styles.printCard} ${styles.walletCard} ${styles.walletFixed} ${styles.walletFold}`} aria-label="Wallet card preview">
                  {/* Both cards, short, in this order and nothing else about reporting (Astra Q03 J01-1 to J01-3): 999, crimes
                      happening now and someone coming to collect included; hang up and check the line; the bank if money or
                      details have gone; the callback; never a password, PIN or code. No 101 before the line check, so none at all. */}
                  <div className={styles.walletFace}>
                    <p><strong>{FIX.EMERGENCY.now}</strong> {FIX.EMERGENCY.collect}</p>
                    <p>{FIX.WALLET_ASKED}</p>
                  </div>
                  {/* The line check opens the second face: on the first its last words, "Never wait to call 999", were cut off in print. */}
                  <div className={styles.walletFace}>
                    <p>{FIX.LINE_CHECK}</p>
                    <p>{FIX.PAID}</p>
                    <p>{FIX.ORIGINAL}</p>
                  </div>
                  <div className={styles.walletFace}>
                    <Numbers people={filled} fixed />
                    {backup.trim() && <p>Can&apos;t reach them? Call {backup.trim()}.</p>}
                    <p>{FIX.NO_ANSWER}</p>
                  </div>
                  {/* A fourth face: the recovery line (roll-124 J01-3) doesn't fit on the third with every box full. */}
                  <div className={styles.walletFace}>
                    <p>{FIX.PASSWORD_OR_CODE}</p>
                    <p>{FIX.NEVER_TELL}</p>
                  </div>
                </div>
              ) : (
                <div className={`${styles.printCard} ${styles.walletCard} ${styles.walletFixed}`} aria-label="Wallet card preview">
                  <p><strong>{SIGNED_999}</strong></p>
                  <h3>Stop. Hang up. Call back.</h3>
                  <p>Never share a code or password. Asked for money? Call their original number, even if they know our word.</p>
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
                {fixed ? (
                  // The wallet card's lines in the same order, under the family's heading (Astra Q03 J01-1 to J01-3).
                  <>
                    <p><strong>{FIX.EMERGENCY.now}</strong> {FIX.EMERGENCY.collect}</p>
                    <h3>{heading}</h3>
                    <p>{FIX.WALLET_ASKED}</p>
                    <p>{FIX.LINE_CHECK}</p>
                    <p>{FIX.PAID}</p>
                    <p>{FIX.ORIGINAL}</p>
                    <Numbers people={filled} fixed />
                    {backup.trim() && <p>If we can&apos;t reach them, we call {backup.trim()}.</p>}
                    <p>{FIX.NO_ANSWER}</p>
                    <p>{FIX.PASSWORD_OR_CODE}</p>
                    <p>{FIX.NEVER_TELL}</p>
                  </>
                ) : (
                  <>
                    <h3>{heading}</h3>
                    <p><strong>{SIGNED_999}</strong></p>
                    <ol>
                      <li><strong>Stop.</strong> Money, a code, a password or &ldquo;don&apos;t tell anyone&rdquo;? That&apos;s the signal.</li>
                      <li><strong>Hang up,</strong> even if they know our word. Never say it for them, and never share a code.</li>
                      <li><strong>Call back</strong> on a number we already have. On the same landline, wait at least 10 to 15 minutes first.</li>
                    </ol>
                    <Numbers people={filled} />
                    {backup.trim() && <p>If we can&apos;t reach them, we call {backup.trim()}.</p>}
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

/** `fixed`: a UK number in international format prints without its domestic zero (Astra Q03 J01-5). */
function Numbers({ people, fixed = false }: { people: Person[]; fixed?: boolean }) {
  if (people.length === 0) return <BlankNumbers />;
  return (
    <dl className={styles.numbers}>
      {people.map((p, i) => (
        <div key={i}>
          <dt>{p.name.trim() || " "}</dt>
          <dd>{(fixed ? cardNumber(p.number) : p.number.trim()) || " "}</dd>
        </div>
      ))}
    </dl>
  );
}
