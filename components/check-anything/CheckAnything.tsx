"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { checkText, partlyReadScreenshot, type CheckOutcome, type Verdict } from "@/features/check-anything/logic/check";
import { CALL_QUESTIONS, callVerdict, type Answer, type CallQuestionId } from "@/features/check-anything/logic/call";
import type { LinkResult } from "@/features/check-anything/logic/links";
import type { SignalId } from "@/features/check-anything/logic/signals";
import { checkMode, checkModel, checkReader, checkRelease } from "@/features/check-anything/release";
import { CALL_NEXT_STEP, MESSAGE_NEXT_STEP } from "@/features/check-anything/ui/next-step";
import { readScreenshot, type ScreenshotRead } from "@/features/check-anything/ui/read-screenshot";
import { clearShareMarker, SHARE_IMAGE_EVENT, SHARE_TEXT_EVENT, shareImageKey, sharedImage, sharedTextDetail } from "@/features/check-anything/ui/share-image";
import styles from "./check-anything.module.css";

/**
 * Check anything: a message, a link, or a call or voice note. Everything runs in this page's memory.
 * Nothing typed or pasted is stored, sent, logged or put in the address bar, and the page clears itself
 * when you leave it. No result says a message is genuine or safe.
 */

type Mode = "message" | "screenshot" | "call";

export const VERDICT_COPY: Record<Exclude<Verdict, "could-not-check">, { title: string; line: string }> = {
  "check-first": {
    title: "Check this before you act",
    line: "This asks for something scammers often ask for, or it has a warning sign. It might still be genuine. Don't use anything in the message: check another way first.",
  },
  "second-look": {
    title: "Worth a second look",
    line: "Something here is worth checking. Before you do what it asks, check another way.",
  },
  "nothing-matched": {
    title: "Nothing matched our checks",
    line: "That doesn't mean it's genuine. Our checks can miss things. If it asks for money, codes or details, check another way first.",
  },
};

export const TEXT_ISSUES: Record<string, string> = {
  "empty-input": "Paste or type the message first.",
  "input-too-long": "That's longer than we can check. Paste the part that asks you to do something.",
  "disguised-text": "This message uses look-alike, hidden or reversed characters. Scammers use them to slip past checks, so treat it with care and check it another way.",
  "unsupported-language": "We can only read messages in English for now.",
  "unsupported-format": "Paste the words as plain text.",
  "insufficient-context": "Paste the part of the message that asks you to do something.",
  "too-many-links": "There were too many links to check them all. Paste the part that asks you to do something.",
  "shared-text-cut": "The app may have shared only part of this message. Copy the whole message and paste it in the box to check all of it.",
  "match-limit-reached": "There was too much to check at once. Paste the part that asks you to do something.",
  "analysis-timeout": "The check took too long. Paste the part that asks you to do something.",
  "screenshot-partly-read": "We could only read part of the picture. Check the words above, or paste the message instead.",
};

export const SCREENSHOT_ISSUES: Record<Exclude<ScreenshotRead["kind"], "read">, string> = {
  "too-large": "That picture is too big. Try a screenshot of just the message.",
  "unsupported-image": "Choose a PNG or JPEG screenshot.",
  "unreadable-image": "I could not read this. Try another screenshot or type the message below.",
  "reader-unavailable": "The reader didn't load. Check you're online for the first use, or paste the message instead.",
};

export const LINK_COPY: Record<string, (link: LinkResult) => string> = {
  "redirects-elsewhere": () => "Looks like it may pass you on to a different website.",
  "brand-name-elsewhere": (l) => `Uses the name ${l.brand}, but we don't recognise this as one of its own addresses.`,
  "brand-lookalike": (l) => `Looks similar to ${l.brand}'s address, but we don't recognise it as one of its own.`,
  "user-info": () => "Has an @ sign before the real address. The words before it are there to mislead.",
  "lookalike-characters": () => "Uses letters from other alphabets, which can make a fake address look real.",
  "ip-address": () => "Goes to a number, not a named website. Organisations rarely send links like this.",
  shortener: () => "Is a shortened link, so you can't see where it really goes.",
  "chat-redirect": () => "Looks like a link to a messaging account or chat.",
  "mentioned-brand-elsewhere": (l) => `The message mentions ${l.brand}, but we don't recognise this link as one of its own addresses.`,
  "not-encrypted": () => "Isn't a secure (https) address.",
  "unusual-port": () => "Uses an unusual technical setting (a port number).",
  "risky-host-words": () => "The address is made of words scam sites often use, like “verify”, “refund” or “redelivery”.",
  "cheap-domain-ending": () => "The address ends in a cheap ending that throwaway scam sites often use.",
  "user-hosted": () => "Is on a site where anyone can make a page, so the address doesn't show who made it.",
  "hidden-characters": () => "Has hidden characters or backslashes in it, a trick to slip past checks.",
  "unreadable-address": () => "Is written in a way we can't read. Web addresses that are hard to read are a warning sign.",
  official: (l) => `This is ${l.brand}'s own web address. Scam messages sometimes link to real sites too, so if it asks you to do something, open the ${l.brand} app or type their website yourself.`,
};

export const SIGNAL_COPY: Record<SignalId, string> = {
  "gift-card-or-crypto": "Mentions gift cards or crypto. Scammers often ask to be paid this way.",
  "family-new-number": "Sounds like someone you know on a new number. Call them on the number you've always had.",
  pressure: "Tries to rush you. Taking a few minutes to check is always fine.",
  secrecy: "Asks you to keep it quiet. Someone genuine won't mind you checking.",
  "parcel-fee": "Talks about a parcel or delivery fee, a common way in for scam texts.",
  "prize-or-refund": "Offers a prize, refund or payment, a common way in for scam messages.",
  "asks-for-money": "Asks you to pay, send or move money.",
  "asks-for-code": "Asks for a code, PIN or password. Nobody genuine needs you to pass one on.",
  "asks-for-details": "Asks you to confirm or give card, bank, login or personal details.",
  "asks-to-log-in-or-pay-by-link": "Asks you to log in, pay or confirm something through a link or website it gives you.",
  "remote-access": "Asks you to let someone into your computer or phone, or to share your screen.",
  "safe-account": `Talks about moving money to a "safe account" or handing over cash or cards. Banks and the police never ask for this.`,
  "changed-bank-details": "Says bank details have changed or gives new ones to pay into.",
  "call-a-mobile": "Asks you to call a mobile number. Banks and big organisations don't ask you to call a mobile.",
  "account-threat": "Warns that an account, card or service is in trouble, a common way to rush you.",
  "too-good-to-be-true": "Offers money, a reward or easy earnings that sound too good to be true.",
  "asks-to-click": "Asks you to tap a link, reply or call a number it gives. Use the website, app or number you already know instead.",
  "moves-to-private-chat": "Asks to carry on in a private chat app, a common step in job and investment scams.",
  "authority-story": "Says it's from the police, a fraud team or tech support. On a call with them? Hang up. Use a different phone line if you can. If you call your bank, a relative or any non-emergency number on the landline they rang, first ring someone else whose voice you know, not the person the caller said they were, to check the line is clear. Or wait at least 10 to 15 minutes after hanging up, because the scammer may still be connected. Never wait to call 999. In Scotland, call 999 if the scam is happening right now. Then contact the organisation on a number from a card, bill or statement, or its own website that you type in yourself. Don't use a number from a search advert. If they said they were the police, call 101. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  "payment-alert": "Asks about a payment or charge you may not know about. Check it in your banking app, or call the number on the back of your card, not through this message.",
  "job-offer": "Offers work out of the blue, a common start to job scams.",
  "famous-name": `Uses a famous name or a "mentor" to sell an investment. Scammers often fake these.`,
  "asks-for-images": "Asks for private pictures or videos. Never send them, and tell an adult you trust. You won't be in trouble.",
  "adult-approach": "This looks like the way someone who wants to harm young people starts: secrecy, pictures, meeting up or gifts. It could be a stranger, someone you know or someone your own age. You have done nothing wrong.",
  romance: "Sounds like a romance scam: someone you haven't met says they love you or need your trust, then asks for money, often for travel or a fee.",
  "image-threat": "Threatens to share pictures or videos. Don't pay or reply. Tell an adult you trust and report it: you won't be in trouble.",
  "reads-like-scam": "The way this message is written is very like scam messages we've learned from, even though no single phrase gave it away. Check it with the person or organisation, using a number or app you already know.",
  "game-freebie": "Offers free game money, skins or Nitro. These offers are a common way to steal accounts.",
  "asks-to-act": "Asks you to do something, like pay, sign or reply. If it matters, do it through a website, app or number you already know.",
  "asks-for-a-favour": "Asks for a favour. If it comes from a new number or with a worrying story, call them on the number you've always had before you help.",
  "dismisses-warning": "Tells you to ignore a warning. Warnings from your bank or phone are there to stop exactly this.",
  "sad-story": "Tells a story of trouble or hardship before asking. Scammers use stories to stop you checking.",
  "odd-payment-route": "Asks for money a roundabout way, like crypto, gift cards, a courier or someone else's account.",
  "avoids-a-call": "Tries to stop you calling. Calling them on the number you already have is the best check.",
};

export const SHARE_LIMIT = 4_000;

/**
 * Reads "#share=<encoded text>" from the phone apps' share sheet. The app marks a message it had to shorten with
 * a trailing "&cut=1"; text longer than the limit is also cut. Either way the result says so (cut: true), so the
 * page never presents part of a message as the whole. Anything else, or bad encoding, is ignored.
 */
export function readSharedText(hash: string): { text: string; cut: boolean } | null {
  if (!hash.startsWith("#share=")) return null;
  let body = hash.slice("#share=".length);
  let cut = false;
  if (body.endsWith("&cut=1")) {
    cut = true;
    body = body.slice(0, -"&cut=1".length);
  }
  try {
    const full = decodeURIComponent(body);
    if (full.length >= SHARE_LIMIT) cut = true; // older app builds cap at exactly SHARE_LIMIT without &cut=1
    const text = full.slice(0, SHARE_LIMIT);
    return text.trim() ? { text, cut } : null;
  } catch {
    return null;
  }
}

/** Clears any "#share=" fragment from the address bar (keeping the query and history state) and returns its text. */
export function takeSharedFragment(): { text: string; cut: boolean } | null {
  const hash = window.location.hash;
  if (!hash.startsWith("#share=")) return null;
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
  return readSharedText(hash);
}

export { SHARE_IMAGE_EVENT } from "@/features/check-anything/ui/share-image";

/** The screenshot reading confidence applies only to the words as read; once the person edits them, it doesn't. */
export function screenshotOption(mode: string, shot: { confidence: number } | null, edited: boolean) {
  return mode === "screenshot" && shot && !edited ? { screenshot: shot } : {};
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function CheckAnything() {
  const [mode, setMode] = useState<Mode>("message");
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState<CheckOutcome | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<CallQuestionId, Answer>>>({});
  const [editorKey, setEditorKey] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const [shot, setShot] = useState<{ confidence: number } | null>(null);
  const [shotIssue, setShotIssue] = useState<string | null>(null);
  // Set when the phone app could only share the first part of a message.
  const [sharedCut, setSharedCut] = useState(false);
  const [shotEdited, setShotEdited] = useState(false);
  const readRun = useRef({ cancelled: false });
  const id = useId();
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const clearAll = useCallback(() => {
    readRun.current.cancelled = true;
    setReading(null);
    setShot(null);
    setShotIssue(null);
    setShotEdited(false);
    setText("");
    setSharedCut(false);
    setOutcome(null);
    setAnswers({});
    setEditorKey((key) => key + 1);
  }, []);

  useEffect(() => {
    // Clear before the browser can keep the page in its back/forward cache.
    const onHide = () => flushSync(clearAll);
    const onShow = (event: PageTransitionEvent) => { if (event.persisted) onHide(); };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);
    const run = readRun;
    return () => {
      run.current.cancelled = true;
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
    };
  }, [clearAll]);

  useEffect(() => {
    if (outcome) resultHeading.current?.focus();
  }, [outcome]);

  useEffect(() => {
    // Share-to-check from the phone apps: /library/check#share=<text>. The fragment never reaches the server.
    // Fill the box without running the check, so the person sees what was shared, then clear the address,
    // also when the shared text is empty or can't be read. A share into an open tab arrives as a hashchange.
    const take = () => {
      const shared = takeSharedFragment();
      if (shared === null) return;
      clearAll();
      setMode("message");
      setText(shared.text);
      setSharedCut(shared.cut);
      setEditorKey((key) => key + 1);
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, [clearAll]);

  // Screenshot sharing from the phone apps. Anything on the page could send this event, so a valid picture is
  // only offered: nothing is cleared or read until the person taps "Read the shared screenshot". A newer share
  // replaces an older offer; an invalid one changes nothing. Each delivery is offered once: a repeat of one already
  // offered (same one-use id, or the same picture) is ignored, whether it was read or dismissed.
  const [offeredShare, setOfferedShare] = useState<File | null>(null);
  const handledShares = useRef(new Set<string>());
  useEffect(() => {
    // Text shared from the iPhone app (Q02 J01-8): in memory, never in the address, each delivery once. The app has
    // already asked the family before handing it over. Fills the box without running the check, as "#share=" does.
    const receiveText = (event: Event) => {
      const shared = sharedTextDetail((event as CustomEvent).detail);
      if (!shared || handledShares.current.has(shared.key)) return;
      handledShares.current.add(shared.key);
      clearShareMarker(window);
      clearAll();
      setOfferedShare(null);
      setMode("message");
      setText(shared.text);
      setSharedCut(shared.cut);
      setEditorKey((key) => key + 1);
    };
    const receive = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      const key = shareImageKey(detail);
      if (!key || handledShares.current.has(key)) return;
      const shared = sharedImage(detail);
      if (!shared) return;
      handledShares.current.add(key);
      clearShareMarker(window);
      setOfferedShare(shared.file);
    };
    // Leaving the page (or it going into the back-forward cache) stops any reading in progress.
    const leave = () => { readRun.current.cancelled = true; setOfferedShare(null); };
    window.addEventListener(SHARE_TEXT_EVENT, receiveText);
    window.addEventListener(SHARE_IMAGE_EVENT, receive);
    window.addEventListener("pagehide", leave);
    (window as { __kwShareImageReady?: boolean }).__kwShareImageReady = true;
    return () => {
      (window as { __kwShareImageReady?: boolean }).__kwShareImageReady = false;
      window.removeEventListener(SHARE_TEXT_EVENT, receiveText);
      window.removeEventListener(SHARE_IMAGE_EVENT, receive);
      window.removeEventListener("pagehide", leave);
    };
  }, [clearAll]);

  function readOfferedShare() {
    if (!offeredShare) return;
    const file = offeredShare;
    setOfferedShare(null);
    setMode("screenshot");
    void chooseScreenshot(file);
  }

  function runCheck() {
    setOutcome(checkText(text.trim() ? text : "", checkRelease, {
      today: today(), mode: checkMode, reader: checkReader, model: checkModel, ...screenshotOption(mode, shot, shotEdited),
      ...(sharedCut && mode === "message" ? { partOfMessage: true } : {}),
    }));
  }

  async function chooseScreenshot(file: File | undefined) {
    if (!file) return;
    clearAll();
    const run = { cancelled: false };
    readRun.current = run;
    setReading(0);
    const read = await readScreenshot(file, (fraction) => { if (!run.cancelled) setReading(fraction); }, run);
    if (run.cancelled) return;
    setReading(null);
    if (read.kind !== "read") {
      setShotIssue(SCREENSHOT_ISSUES[read.kind]);
      return;
    }
    const words = read.qr ? `${read.text}\n\nQR code in the picture: ${read.qr}`.trim() : read.text;
    if (!words.trim()) {
      setShotIssue(SCREENSHOT_ISSUES["unreadable-image"]);
      return;
    }
    setText(words);
    setShot({ confidence: read.confidence });
  }

  const call = callVerdict(answers);

  return (
    <div className={styles.check}>
      <p className={styles.lede}>
        Paste a message or a link, or answer a few questions about a call. We&apos;ll point out the risky asks and what to do next.
      </p>
      <p className={styles.privacy}>
        It all happens on this phone or computer. Nothing you paste is saved or sent anywhere, and it&apos;s cleared when you leave.
        {checkMode === "preview" && <> <span className={styles.badge}>Preview</span></>}
      </p>

      {offeredShare && (
        <div className={styles.shareOffer} role="status">
          <p>A screenshot was shared from the KeepWise app. It stays on this device.</p>
          <button type="button" className="button button-primary" onClick={readOfferedShare}>Read the shared screenshot</button>{" "}
          <button type="button" className="button" onClick={() => setOfferedShare(null)}>Not now</button>
        </div>
      )}

      <div className={styles.modes} role="radiogroup" aria-label="What do you want to check?">
        {([["message", "A message or link"], ["screenshot", "A screenshot"], ["call", "A call or voice note"]] as const).map(([value, label]) => (
          <label key={value} className={mode === value ? `${styles.mode} ${styles.modeOn}` : styles.mode}>
            <input type="radio" name={`${id}-mode`} value={value} checked={mode === value}
              onChange={() => { clearAll(); setMode(value); }} />
            {label}
          </label>
        ))}
      </div>

      {mode === "message" ? (
        <section aria-labelledby={`${id}-message`} className={styles.panel}>
          <h2 id={`${id}-message`} className={styles.h2}>Paste the message or link</h2>
          <label htmlFor={`${id}-text`} className={styles.label}>Message or link</label>
          <p id={`${id}-help`} className={styles.help}>
            English only. You can take out names and account numbers first: the check still works.
          </p>
          <textarea
            key={editorKey}
            id={`${id}-text`}
            className={styles.textarea}
            value={text}
            rows={6}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-describedby={`${id}-help`}
            // A shortened share stays marked through edits (taking out a name doesn't bring back the rest). Only
            // emptying the box, Clear, or pasting over the whole of it ends the mark.
            onChange={(event) => { const value = event.currentTarget.value; setText(value); if (!value) setSharedCut(false); setOutcome(null); }}
            onPaste={(event) => {
              const box = event.currentTarget;
              if (box.selectionStart === 0 && box.selectionEnd === box.value.length) setSharedCut(false);
            }}
          />
          {sharedCut && <p role="note">The app may have shared only part of this message. Paste the whole message here to check all of it.</p>}
          <div className={styles.buttons}>
            <button type="button" className="button button-primary" onClick={runCheck}>Check it</button>
            <button type="button" className="button button-secondary" onClick={clearAll} disabled={!text && !outcome}>Clear</button>
          </div>
          {outcome && <MessageResult outcome={outcome} text={text} headingRef={resultHeading} />}
        </section>
      ) : mode === "screenshot" ? (
        <section aria-labelledby={`${id}-shot`} className={styles.panel}>
          <h2 id={`${id}-shot`} className={styles.h2}>Choose a screenshot</h2>
          <p id={`${id}-shot-help`} className={styles.help}>
            The picture stays on this device: we read the words here, then you can check them. The first time, this
            downloads our reading tool (about 7 MB) from KeepWise.
            Rotate the picture so the words are upright. Crop out other chats, but keep the whole message and any links.
          </p>
          <label htmlFor={`${id}-file`} className={styles.label}>Screenshot (PNG or JPEG)</label>
          <input id={`${id}-file`} type="file" accept="image/png,image/jpeg" className={styles.file}
            aria-describedby={`${id}-shot-help`}
            onChange={(event) => { void chooseScreenshot(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
          <p role="status" className={styles.help}>
            {reading !== null ? `Reading the words on this device… ${Math.round(reading * 100)}%`
              : shot && !shotEdited && !outcome ? "Compare the text below with the screenshot. Correct any mistakes, then choose Check it." : ""}
          </p>
          {shotIssue && !shotEdited && <p role="alert">{shotIssue}</p>}
          {(shot || shotIssue) && (
            <>
              <label htmlFor={`${id}-shot-text`} className={styles.label}>{shot ? "The words we read" : "Message or link"}</label>
              <p id={`${id}-shot-text-help`} className={styles.help}>
                {shot ? "Check names, amounts and links carefully." : "Type or paste the message here, then choose Check it."}
              </p>
              <textarea key={editorKey} id={`${id}-shot-text`} className={styles.textarea} value={text} rows={6}
                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                aria-describedby={`${id}-shot-text-help`}
                onChange={(event) => { setText(event.currentTarget.value); setShotEdited(true); setOutcome(null); }} />
              {shot && !shotEdited && !outcome && partlyReadScreenshot(text, shot.confidence) &&
                <p role="alert">{TEXT_ISSUES["screenshot-partly-read"]}</p>}
              <div className={styles.buttons}>
                <button type="button" className="button button-primary" onClick={runCheck} disabled={!text.trim()}>Check it</button>
                <button type="button" className="button button-secondary" onClick={clearAll}>Clear</button>
              </div>
            </>
          )}
          {outcome && <MessageResult outcome={outcome} text={text} headingRef={resultHeading} />}
        </section>
      ) : (
        <section aria-labelledby={`${id}-call`} className={styles.panel}>
          <h2 id={`${id}-call`} className={styles.h2}>About the call or voice note</h2>
          <p className={styles.help}>Nothing is recorded or listened to. Answer what you can.</p>
          {CALL_QUESTIONS.map((question) => (
            <fieldset key={question.id} className={styles.question}>
              <legend>{question.text}</legend>
              <div className={styles.answers}>
                {([["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]] as const).map(([value, label]) => (
                  <label key={value} className={styles.answer}>
                    <input type="radio" name={`${id}-${question.id}`} value={value} checked={answers[question.id] === value}
                      onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: value }))} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div aria-live="polite">
            {call !== "unanswered" && <CallResult verdict={call} />}
          </div>
          <div className={styles.buttons}>
            <button type="button" className="button button-secondary" onClick={clearAll} disabled={Object.keys(answers).length === 0}>Start again</button>
          </div>
        </section>
      )}
    </div>
  );
}

function VerdictSummary({ looked, limit, action }: { looked: string; limit: string; action: string }) {
  return (
    <div className={styles.summary}>
      <p><strong>What I looked at</strong> {looked}</p>
      <p><strong>What I could not check</strong> {limit}</p>
      <p><strong>Do this now</strong> {action}</p>
    </div>
  );
}

function messageScope({ textIssue, links, coverage, signals }: CheckOutcome) {
  if (textIssue === "empty-input") return "No message text was entered.";
  if (links.length) return "The web addresses I found and any words I could read.";
  if (coverage === "none" && !signals.length) return "I tried to read the message but the check did not finish.";
  if (coverage !== "complete" || textIssue) return "Only the part of the message I could read.";
  return "The words in the message.";
}

/** The "Do this now" line for a message, by what the check found. Each one is registered (tests/check-anything/claims-coverage.test.tsx). */
export const MESSAGE_ACTIONS = {
  adult: "Do not reply or meet them. Show this to an adult you trust.",
  image: "Do not reply. Tell someone you trust.",
  family: "Call them on the number you've always had.",
  bank: "Call your bank on the number on your card or statement, or dial 159 yourself. 159 will never call you.",
  link: "Open the app yourself or type the web address you already know.",
} as const;

function messageAction({ textIssue, signals, links }: CheckOutcome) {
  const has = (id: SignalId) => signals.some((signal) => signal.id === id);
  if (has("adult-approach")) return MESSAGE_ACTIONS.adult;
  if (has("image-threat") || has("asks-for-images")) return MESSAGE_ACTIONS.image;
  if (has("family-new-number")) return MESSAGE_ACTIONS.family;
  if (has("payment-alert") || has("safe-account")) return MESSAGE_ACTIONS.bank;
  if (links.length) return MESSAGE_ACTIONS.link;
  if (textIssue === "empty-input") return TEXT_ISSUES[textIssue];
  return MESSAGE_NEXT_STEP;
}

export function MessageResult({ outcome, text, headingRef }: {
  outcome: CheckOutcome; text: string; headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const unreadable = outcome.coverage === "none" && !outcome.signals.length
    && ["input-too-long", "unsupported-language", "unsupported-format", "insufficient-context"].includes(outcome.textIssue ?? "");
  const title = outcome.verdict === "could-not-check"
    ? (unreadable ? "We couldn't check this" : "Check incomplete")
    : VERDICT_COPY[outcome.verdict].title;
  const issue = outcome.textIssue && TEXT_ISSUES[outcome.textIssue];
  const asks = outcome.requests.length > 0;
  return (
    <section className={`${styles.result} ${styles[outcome.verdict]}`} aria-live="polite" data-verdict={outcome.verdict}>
      <h2 ref={headingRef} tabIndex={-1} className={styles.verdict}>{title}</h2>
      <VerdictSummary
        looked={messageScope(outcome)}
        limit={outcome.links.length ? "Who sent the message or who runs the site." : "Who sent the message."}
        action={messageAction(outcome)}
      />
      {outcome.textIssue && outcome.textIssue !== "empty-input" && <p>{issue ?? "Something stopped the check from finishing."}</p>}
      {outcome.verdict !== "could-not-check" && <p>{VERDICT_COPY[outcome.verdict].line}</p>}

      {(asks || outcome.links.length > 0 || outcome.signals.length > 0) && (
        <>
          <h3 className={styles.h3}>What the check found</h3>
          <ul className={styles.findings}>
            {outcome.requests.map((request) => (
              <li key={`r${request.start}`}>
                <mark className={styles.mark}>{request.quote}</mark>
                {request.explanations.map((explanation) => <span key={explanation} className={styles.why}>{explanation}</span>)}
              </li>
            ))}
            {outcome.links.map((link) => (
              <li key={`l${link.start}`}>
                <span className={styles.link}>{link.host ? <>Link to <strong>{link.host}</strong></> : <>Link <strong>{link.text.slice(0, 80)}</strong></>}</span>
                {link.findings.length === 0
                  ? <span className={styles.why}>We don&apos;t know who runs this website. We haven&apos;t opened it, and you don&apos;t need to.</span>
                  : link.findings.map((finding) => <span key={finding} className={styles.why}>{LINK_COPY[finding](link)}</span>)}
              </li>
            ))}
            {outcome.signals.map((signal) => (
              <li key={`s${signal.id}`}>
                {signal.end > signal.start && <mark className={styles.mark}>{(outcome.read ?? text).slice(signal.start, signal.end)}</mark>}
                <span className={styles.why}>{SIGNAL_COPY[signal.id]}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {outcome.signals.some((s) => s.id === "image-threat") && <SextortionRoutes />}
      <NextSteps actions={outcome.actions} family={outcome.signals.some((s) => s.id === "family-new-number")} />
      {outcome.signals.some((s) => s.id === "adult-approach") && <TrustedAdult />}
      <AskSomeone verdict={outcome.verdict} />
      <ReportIt />
      <p className={styles.limits}>
        What this can&apos;t tell you: who sent it, or whether it&apos;s genuine. It reads only the words and the shape of links,
        and can miss scams that don&apos;t match its checks. Rules {outcome.versions.rules}, guidance {outcome.versions.guidance}.
      </p>
    </section>
  );
}

export function NextSteps({ actions, family }: { actions: string[]; family: boolean }) {
  return (
    <>
      <h3 className={styles.h3}>What to do now</h3>
      <ol className={styles.steps}>
        <li>Don&apos;t reply, call, or tap anything in the message.</li>
        <li className={family ? styles.stepStrong : undefined}>
          If it says it&apos;s family or a friend, call them on the number you&apos;ve always had. A family code word helps, but it never replaces calling back.
        </li>
        {actions.map((action) => <li key={action}>{action}</li>)}
      </ol>
    </>
  );
}

export function CallResult({ verdict }: { verdict: Exclude<ReturnType<typeof callVerdict>, "unanswered"> }) {
  const copy = VERDICT_COPY[verdict];
  return (
    <section className={`${styles.result} ${styles[verdict]}`} data-verdict={verdict}>
      <h3 className={styles.verdict}>{copy.title}</h3>
      <VerdictSummary
        looked="Your answers about the call or voice note."
        limit="Who called or whose voice you heard."
        action={`Hang up, or don't reply to the voice note. ${CALL_NEXT_STEP}`}
      />
      <p>{verdict === "check-first"
        ? "This sounds like the kind of call scammers make. It might still be genuine, so check another way before you do anything."
        : copy.line}</p>
      <h4 className={styles.h3}>What to do now</h4>
      <ol className={styles.steps} data-call-steps>
        {/* 999 first, as on /first-hour and /emergency (PR 374). */}
        <li>If someone is in danger right now, call <strong>999</strong>.</li>
        {/* Shared sentence S1, straight after the 999 line, before the bank (Astra roll-157 E502, CLM-422-966). */}
        <li>{"In Scotland, call 999 if the scam is happening right now."}</li>
        <li>Do not move money or share a code while you check.</li>
        <li>Your bank and the police will never ask you to move money to a &quot;safe account&quot;.</li>
        {/* The landline line first, then the bank's number, as in CALL_NEXT_STEP: shared words items 5 and 19, word for word
            (SAME-FAULT-landline.md, 28 Dec), in place of PR 374's lines (CLM-8309, CLM-8322), which Astra failed site-wide. */}
        <li>Use a different phone line if you can. If you call your bank on the landline they rang, first ring someone else whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them.</li>
        <li>Call your bank on the number on your card or statement, or dial 159 yourself.</li>
        <li>A voice you know can be copied from a short clip. Hearing their voice isn&apos;t proof on its own.</li>
        <li>Ask for your family code word if you have one. It helps, but it never replaces calling back.</li>
      </ol>
      <p>
        <a href="/code-word#step-rule">Read the callback rule</a>{" · "}
        <a href="/code-word#step-word">Choose a family code word</a>
      </p>
      <AskSomeone verdict={verdict} />
      <p className={styles.limits}>Nothing was recorded or listened to. These questions can&apos;t tell who called or whether it was genuine.</p>
    </section>
  );
}

function AskSomeone({ verdict }: { verdict: Verdict }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const note = verdict === "nothing-matched"
    ? "Can you help me check something before I act? I've had a message and I'd like a second opinion. Can we talk?"
    : "Can you help me check something before I act? I've had a message or call asking me to do something, and I want to check it another way first. Can we talk?";
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div className={styles.ask}>
      <h4 className={styles.h3}>Not sure? Ask someone before you act</h4>
      <p>Asking is always the right move. Nobody is told unless you choose to send this yourself.</p>
      {!open ? (
        <button type="button" className="button button-secondary" onClick={() => setOpen(true)}>Write a note to someone I trust</button>
      ) : (
        <>
          <p className={styles.help}>This is what they&apos;ll see. It doesn&apos;t include your message. It does tell them you&apos;re asking for help.</p>
          <blockquote className={styles.note}>{note}</blockquote>
          <div className={styles.buttons}>
            {canShare && (
              <button type="button" className="button button-primary" onClick={() => { navigator.share({ text: note }).catch(() => undefined); }}>
                Choose who to send it to
              </button>
            )}
            <button type="button" className="button button-secondary" onClick={() => {
              navigator.clipboard?.writeText(note).then(() => setCopied(true), () => setCopied(false));
            }}>Copy the note</button>
          </div>
          <p role="status" className={styles.help}>{copied ? "Copied. Paste it into a message to someone you trust." : ""}</p>
        </>
      )}
    </div>
  );
}

/**
 * Shown when a message threatens to share someone's pictures or videos. The final blackmail block (v3), word for word,
 * as Ben signed it off on 22 Dec 2026 for /emergency, the offline page and this checker: 999 first, then stop and don't
 * pay, then details and block, then 101, then the routes by age when the picture was taken (CLM-390-009 to CLM-390-021,
 * CLM-390-007, CLM-390-008; tests/check-anything/sextortion-routes.test.tsx).
 * Display only: which messages get it is decided by the "image-threat" signal, unchanged.
 */
export function SextortionRoutes() {
  return (
    <>
      <h3 className={styles.h3}>Sextortion or blackmail in progress</h3>
      <p>{"Someone threatening to share a nude or intimate image or video unless you pay or do what they want."}</p>
      <ul className={styles.report} data-sextortion-routes>
        <li><strong>If anyone is in immediate danger, call <a href="tel:999">999</a> now. If someone is threatening violence, call <a href="tel:999">999</a> now.</strong></li>
        <li>{"If anyone has harmed themselves or might, call 999 now. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123. It is not your fault, or your child's."}</li>
        <li><strong>Stop replying. Don&apos;t pay, and don&apos;t send any more images or videos.</strong> Paying tends to invite more demands.</li>
        <li>{"Before you block them, write down their usernames, what they said and any payment details, because blocking can hide the chat. Don't delete the chat, and never screenshot a nude or sexual image or video. Then block them."}</li>
        <li>If there is no immediate danger, report the blackmail to police on <a href="tel:101">101</a> now. You can report the threat even if you have never seen the image or video. If you&apos;ve already blocked them or deleted the chat, still report it.</li>
      </ul>
      <h4 className={styles.h3} data-sextortion-under-18>{"If you're under 18, or anyone pictured was under 18 when it was taken"}</h4>
      <ul className={styles.report}>
        <li>{"Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18. If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to."}</li>
        <li>{"If you're under 18, tell a trusted adult. Childline (under-19s): 0800 1111."}</li>
        <li>For suspected online child sexual abuse or grooming, you can also report to <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a>.</li>
        <li><a href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">Report Remove</a> (Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online. <a href="https://takeitdown.ncmec.org/">Take It Down</a> can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they&apos;re worried will be shared.</li>
      </ul>
      <h4 className={styles.h3} data-sextortion-adult>{"If you're 18 or over, and everyone pictured was 18 or over when it was taken"}</h4>
      <ul className={styles.report}>
        <li>{"The Revenge Porn Helpline supports adults anywhere in the UK: 0345 6000 459, 10am to 4pm, Monday to Friday. It closes on bank holidays and for longer at Christmas, so check its website for holiday hours. Don't wait for it to open before you call the police."}</li>
        <li>{"StopNCII can help stop an intimate image or video of you being shared on platforms that take part, even if it is only a threat so far. You need to already have a copy (don't ask the blackmailer for one), and to have been 18 or over when it was taken. If you were under 18 when it was taken, use Take It Down instead."}</li>
      </ul>
    </>
  );
}

function TrustedAdult() {
  return (
    <>
      <h3 className={styles.h3}>If this is about you, or a young person you know</h3>
      <ul className={styles.report}>
        <li>If someone is in danger right now, call <strong>999</strong>.</li>
        <li>You are not in trouble, and it is not your fault. Don&apos;t reply, and don&apos;t meet them.</li>
        <li>Tell a parent, carer, teacher or another adult you trust, today. Show them this message.</li>
        <li>{"Keep the messages, but don't save, screenshot or forward any picture or video in them."} Don&apos;t delete them.</li>
        <li>Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18.</li>
        <li>Childline is free and private, any time: <strong>0800 1111</strong>. It won&apos;t show on a phone bill.</li>
        <li>Report online child sexual abuse or grooming to <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a> (part of the National Crime Agency).</li>
      </ul>
    </>
  );
}

function ReportIt() {
  return (
    <>
      <p className={styles.stepStrong}>Sent money, approved a payment, or shared a bank login, bank code or card details? Call your bank or card provider now on the number on your card or statement, even if nothing has left your account. Then see <a href="/first-hour">the first hour after a scam</a>.</p>
      <h3 className={styles.h3}>Report it (optional)</h3>
      <ul className={styles.report}>
        <li>Scam text (SMS): forward the text only to <strong>7726</strong>, free on most UK networks. Never forward a nude or sexual image or video of anyone who may be under 18.</li>
        <li>Scam email: forward it to <strong>report@phishing.gov.uk</strong>.</li>
      </ul>
    </>
  );
}
