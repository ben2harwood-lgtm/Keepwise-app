import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { BULLYING_HELP, PICTURE_HELP, pictureHelpHeld } from "../../lib/safety/picture-help";
import { WatchedDevice } from "../../components/safety/WatchedDevice";
import { HOME_ABUSE_HELP, homeAbuseHelpHeld } from "../../lib/safety/home-abuse-help";
import { EMERGENCY_ORDER } from "../../lib/safety/emergency-order";
import { EMERGENCY_LINES as NEW, HURT_CHILD_HELP, helpPageLinesHeld } from "../../lib/safety/help-page-lines";
import { urgentLine } from "../../lib/safety/line-fixes";
import { MISSING_CHILD_HELP, missingChildHelpHeld } from "../../lib/safety/missing-child-help";
import { LeavePage } from "../../components/free-tools/LeavePage";
import { WhatNext } from "../../components/free-tools/WhatNext";
import styles from "./print.module.css";

export const metadata: Metadata = {
  ...searchMetadata("/emergency"),
  title: "Emergency signpost — who to contact right now",
  description:
    "A calm list of the right place to go for each online-safety situation. Free, ungated routing to the UK services set up to help.",
};

/** Changed 21 December 2026. Each line is registered word for word in content/claims/register.json. */
const NOW = {
  NEVER_SEEN: "You can report the threat even if you have never seen the image or video.",
  NUDIFY: 'Including fake or AI-generated "nudify" images or videos.',
  IMG_WARNING: "Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image or video of an under-18.",
  REPORT_REMOVE: "(Childline + Internet Watch Foundation) can help under-18s remove a sexual image or video of themselves that is online.",
  TAKE_IT_DOWN: "can help the person pictured stop a sexual image or video spreading on platforms that take part, if they were under 18 when it was taken. That includes one they're worried will be shared.",
  GROOMING_WHO: "Someone contacting a child sexually, or pressuring them to move to a private or secret app. It could be a stranger, someone they know or someone their own age.",
  CEOP_SCOPE: "CEOP is for online child sexual abuse and grooming, not bullying, fake accounts or hacking. For those, use the harmful content card below.",
  SCAM_SCREEN: "Can someone see or control your screen? Disconnect that device from the internet now.",
  SCAM_PHONE: "On a call with them? Hang up, and use a different phone for your bank if you can. If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to them.",
  SCAM_BANK: "Sent money, approved a payment, or shared a bank login, bank code or card details? Call your bank or card provider now on the number on your card or statement, even if nothing has left your account.",
  SCAM_RECEIVED: "Money arrived that you weren't expecting, and someone wants it passed on? Don't send it. Tell your bank now.",
  HARM_KINDS: "Bullying, fake accounts, or harmful material.",
  SHOUT: "text SHOUT to 85258",
  CRISIS: "For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
  FREE: "This page is free to read.",
  SUPPORT: "If anyone has harmed themselves or might, call 999 now. If you or your child are struggling to cope, call Samaritans free, any time, on 116 123.",
  STOP: "Stop replying. Don't pay, and don't send any more images or videos.",
  PROOF: "Before you block them, write down their usernames, what they said and any payment details, because blocking can hide the chat. Don't delete the chat, and never screenshot a nude or sexual image or video. Then block them.",
  STILL_REPORT: "If you've already blocked them or deleted the chat, still report it.",
  NOT_FAULT: "It is not your fault, or your child's.",
  UNDER_18: "If you're under 18, or anyone pictured was under 18 when it was taken",
  ALREADY_HAVE: "If you already have it, in a message or on your device, ask the police straight away what to do with it, and don't keep it longer than they tell you to.",
  TELL_ADULT: "If you're under 18, tell a trusted adult.",
  ADULT: "If you're 18 or over, and everyone pictured was 18 or over when it was taken",
  ADULT_HELPLINE: "The Revenge Porn Helpline supports adults anywhere in the UK: 0345 6000 459, 10am to 4pm, Monday to Friday. It closes on bank holidays and for longer at Christmas, so check its website for holiday hours. Don't wait for it to open before you call the police.",
  ADULT_STOPNCII: "StopNCII can help stop an intimate image or video of you being shared on platforms that take part, even if it is only a threat so far. You need to already have a copy (don't ask the blackmailer for one), and to have been 18 or over when it was taken. If you were under 18 when it was taken, use Take It Down instead.",
  HACKED: "Hacked account? Use the service's own account recovery, from a device you trust. Report Harmful Content does not review hacked accounts.",
} as const;

/** The corrections from 26 December are off until Ben signs them. Then delete each old line above that a new one replaces. */
const fixed = !helpPageLinesHeld();
const COPY = fixed ? { ...NOW, SUPPORT: NEW.SUPPORT, STOP: NEW.STOP, PROOF: NEW.PROOF, IMG_WARNING: NEW.IMG_WARNING, TELL_ADULT: NEW.TELL_ADULT, SCAM_SCREEN: NEW.SCAM_SCREEN, ADULT_HELPLINE: NEW.ADULT_HELPLINE } : NOW;

/**
 * /emergency — the emergency signpost (spec §2 + §7.7). HARD GUARDRAILS:
 *  - UNGATED: reachable without login or purchase (this is a public route with no
 *    auth check anywhere in its tree).
 *  - NON-MONETISED: NO upsell, NO pricing/checkout/quiz CTA. It therefore uses a
 *    minimal header/footer (Home + Privacy only), NOT the marketing SiteHeader.
 *  - ROUTING ONLY: signposts to the proper authorities; no bespoke incident advice.
 *  - Numbers/links match the current route-source log (checked 2026-06-27;
 *    distress routes re-checked 2026-11-20; a closed crisis line was removed;
 *    scam, image, grooming and harmful content cards re-checked 2026-12-21).
 *
 * NSPCC Helpline hours: phone 0808 800 5000, 10am to 4pm, Monday to Friday; email 11am to 4pm, seven days.
 * Source: https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline/ (read 18 Dec 2026 by the
 * coordinator for the red-team fix, finding K1). Keep "Mon–Fri 10am–4pm" exactly; recheck before any change.
 *
 * Do not add tracking beyond the plain global pageview, and do not add any
 * purchase prompt to this file — both are tested guardrails.
 */
/** A phone number that dials when tapped. The visible text is always the number dialled. */
function Tel({ n }: { n: string }) {
  return <a className={styles.tel} href={`tel:${n.replace(/ /g, "")}`}>{n}</a>;
}

/** Words in the lines above that open an official page, or another card on this one. */
const LINKS: Record<string, string> = {
  "check its website": "https://revengepornhelpline.org.uk/",
  "StopNCII": "https://stopncii.org/",
  "Take It Down": "https://takeitdown.ncmec.org/",
  "victimsupport.org.uk": "https://www.victimsupport.org.uk/help-and-support/get-help/support-near-you/live-chat/",
  "dsahelpline.org": "https://dsahelpline.org/",
  "999bsl.co.uk": "https://999bsl.co.uk/",
  "childline.org.uk": "https://www.childline.org.uk/get-support/1-2-1-counsellor-chat/",
  "Internet Watch Foundation": "https://www.iwf.org.uk/en/uk-report/",
  "picture help": "#image-shared",
  "bullying help": "#bullying",
  "harmful content help": "#platform",
  "missing child help": "#missing",
  "domestic abuse advice": "#support-options",
};

/** Numbers that take texts here, so tapping one never starts a call. */
const TEXTS: Record<string, string> = {
  "85258": "sms:85258",
  "07860 077333": "sms:07860077333",
  "07401 288595": "sms:07401288595",
};

/** One of the lines above, word for word, with its phone numbers and official sites made tappable. */
function Tappable({ line }: { line: string }) {
  return line.split(/\b(999|(?<!instead of |, not )101|111|116 123|0345 6000 459|0808 808 8000|0800 1111|0808 800 5000|0808 2000 247|0800 027 1234|0808 80 10 800|0808 802 1414|0808 801 0327|0808 168 9111|0800 197 9995|028 9065 0222|0300 426 0101|07860 077333|07401 288595|85258|check its website|StopNCII|Take It Down|victimsupport\.org\.uk|dsahelpline\.org|childline\.org\.uk|Internet Watch Foundation|picture help|bullying help|harmful content help|missing child help|domestic abuse advice)\b/).map((part, i) => {
    if (i % 2 === 0) return part;
    if (TEXTS[part]) return <a key={i} className={styles.tel} href={TEXTS[part]}>{part}</a>;
    return LINKS[part] ? <a key={i} href={LINKS[part]}>{part}</a> : <Tel key={i} n={part} />;
  });
}

const SITUATIONS = [
  { id: "image-shared", label: "A nude or sexual image or video of an under-18 — shared or threatened" },
  { id: "grooming", label: "Suspected grooming" },
  { id: "scam", label: "A scam, fraud, or money lost" },
  { id: "platform", label: "Harmful content or abuse on a platform" },
  { id: "distress", label: "Your child is distressed, or at risk of self-harm" },
  { id: "school", label: "A concern connected to school" },
  { id: "worried", label: "Worried about a child in general" },
] as const;

/** The links to each card. The order of the page decides where they go. */
function Situations() {
  const blackmailLink = !EMERGENCY_ORDER.linksFirst.held && !EMERGENCY_ORDER.blackmailLink.held;
  return (
    <nav className={EMERGENCY_ORDER.linksFirst.held ? `container narrow ${styles.jump}` : `container narrow ${styles.jump} ${styles.jumpFirst}`} aria-labelledby="situations-title">
      <h2 id="situations-title" className={styles.jumpTitle}>{blackmailLink ? EMERGENCY_ORDER.blackmailLink.title : "Something else? Find your situation"}</h2>
      <ul>
        {!missingChildHelpHeld() && <li><a href="#missing">{MISSING_CHILD_HELP.TITLE}</a></li>}
        {fixed && <li><a href="#hurt">{HURT_CHILD_HELP.TITLE}</a></li>}
        {blackmailLink && <li><a href="#child-threatened">{EMERGENCY_ORDER.blackmailLink.label}</a></li>}
        {!pictureHelpHeld() && <li><a href="#bullying">{BULLYING_HELP.TITLE}</a></li>}
        {SITUATIONS.map((s) => (
          <li key={s.id}><a href={`#${s.id}`}>{s.id === "image-shared" && !pictureHelpHeld() ? PICTURE_HELP.TITLE : s.label}</a></li>
        ))}
        {!homeAbuseHelpHeld() && <li><a href="#more-help">{HOME_ABUSE_HELP.TITLE}</a></li>}
      </ul>
    </nav>
  );
}

export default function EmergencyPage() {
  const linksFirst = !EMERGENCY_ORDER.linksFirst.held;
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand-mark" href="/">
            <strong>{brand.name}</strong>
            <span>Emergency signpost</span>
          </Link>
          <nav className="nav">
            <Link href="/">Home</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </div>
      </header>

      <div className={`emergency-band ${styles.urgent}`} role="region" aria-labelledby="danger-now">
        <div className="container" id="danger-now">
          <Tappable line={urgentLine()} />
        </div>
      </div>

      <main className={fixed ? `${styles.sheet} ${styles.fourSheets}` : styles.sheet}>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow" style={{ color: "var(--emergency)" }}>
              Emergency signpost
            </p>
            <h1 className="page-title">
              If something is happening right now, use the right route first.
            </h1>
            <p className="page-lede">
              {fixed && `${NEW.FIND} `}This page tells you who to contact. {brand.name} doesn&apos;t
              handle emergencies or give bespoke incident advice — it points you
              to the services set up to help. We don&apos;t monitor, investigate,
              or intervene.
            </p>
            {!missingChildHelpHeld() && <p><strong>{fixed ? <Tappable line={NEW.MISSING} /> : <a href="#missing">{MISSING_CHILD_HELP.TITLE}</a>}</strong></p>}
            {fixed && <p><Tappable line={NEW.NI_101} /></p>}
            <WatchedDevice />
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }} aria-labelledby="who-to-contact">
          {linksFirst && <Situations />}
          <h2 id="who-to-contact" className="visually-hidden">Who to contact</h2>
          {/* One block for every age, before the other cards, in the same words as the offline copy. The start
              page links to #child-threatened. */}
          <div id="child-threatened" className={`container narrow ${styles.crisis}`}>
            <article id="sextortion" className="emergency-card">
              <h3>Sextortion or blackmail in progress</h3>
              <p>
                {fixed ? NEW.WHO : "Someone threatening to share a nude or intimate image or video unless you pay or do what they want."}
              </p>
              <p>
                <strong>
                  If anyone is in immediate danger or someone is threatening
                  violence, call <Tel n="999" /> now.
                </strong>
              </p>
              {/* Again here, because links from other pages go straight to this card. */}
              <WatchedDevice />
              <p><Tappable line={COPY.SUPPORT} /> {COPY.NOT_FAULT}</p>
              <p><strong>{COPY.STOP}</strong> Paying tends to invite more demands.</p>
              {fixed && <p><Tappable line={NEW.PAID} /></p>}
              <p>{COPY.PROOF}</p>
              <p>
                If there is no immediate danger, report the blackmail to police on{" "}
                <Tel n="101" /> now. {COPY.NEVER_SEEN} {COPY.STILL_REPORT}
              </p>
              <h4>{COPY.UNDER_18}</h4>
              <p>{COPY.IMG_WARNING} {COPY.ALREADY_HAVE}</p>
              <p>
                {COPY.TELL_ADULT} <a href="https://www.childline.org.uk/">Childline</a> (under-19s): <Tel n="0800 1111" />.
              </p>
              <p>
                For suspected online child sexual abuse or grooming, you can also
                report to{" "}
                <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a>.
              </p>
              <p>
                <a href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">Report Remove</a>{" "}
                {COPY.REPORT_REMOVE}{" "}
                <a href="https://takeitdown.ncmec.org/">Take It Down</a> {COPY.TAKE_IT_DOWN}{fixed && ` ${NEW.OWN_COPY}`}
              </p>
              <h4>{COPY.ADULT}</h4>
              <p><Tappable line={COPY.ADULT_HELPLINE} /></p>
              <p><Tappable line={COPY.ADULT_STOPNCII} /></p>
            </article>
          </div>

          {!linksFirst && <Situations />}

          <div className="container two-card-grid">
            {!missingChildHelpHeld() && (
              <article id="missing" className="emergency-card">
                <h3>{MISSING_CHILD_HELP.TITLE}</h3>
                <p><strong><Tappable line={MISSING_CHILD_HELP.EMERGENCY} /></strong></p>
                <p><Tappable line={MISSING_CHILD_HELP.YOUNG} /></p>
                <p><Tappable line={MISSING_CHILD_HELP.OTHERWISE} /></p>
                <p>{MISSING_CHILD_HELP.NO_WAIT}</p>
              </article>
            )}

            {fixed && (
              <article id="hurt" className="emergency-card">
                <h3>{HURT_CHILD_HELP.TITLE}</h3>
                <p><strong><Tappable line={HURT_CHILD_HELP.EMERGENCY} /></strong></p>
                <p><Tappable line={NEW.ARE_YOU_THE_CHILD} /></p>
                <p><Tappable line={HURT_CHILD_HELP.OTHERWISE} /></p>
                <p>{HURT_CHILD_HELP.CHILD}</p>
              </article>
            )}

            <article id="image-shared" className="emergency-card">
              <h3>{pictureHelpHeld() ? "A nude or sexual image or video of an under-18 — shared or threatened" : PICTURE_HELP.TITLE}</h3>
              {pictureHelpHeld() ? <p>{COPY.NUDIFY}</p> : <>
                <p><strong><Tappable line={PICTURE_HELP.DANGER} /></strong></p>
                <p><Tappable line={PICTURE_HELP.SELF_HARM.ask} /> <a href="#distress">{PICTURE_HELP.SELF_HARM.link}</a></p>
                <p>{PICTURE_HELP.BLACKMAIL.ask} <a href="#child-threatened">{PICTURE_HELP.BLACKMAIL.link}</a></p>
                <p><Tappable line={PICTURE_HELP.CHILD} /></p>
                <p>
                  <strong>{PICTURE_HELP.ORDINARY.lead}</strong> <Tappable line={PICTURE_HELP.ORDINARY.rest} />{" "}
                  <a href="#bullying">{PICTURE_HELP.ORDINARY.link}</a>.
                </p>
                <p><strong>{PICTURE_HELP.UNSURE.lead}</strong> {PICTURE_HELP.UNSURE.rest}</p>
              </>}
              <p>
                <strong>{COPY.IMG_WARNING}</strong>
              </p>
              {!pictureHelpHeld() && <>
                <p>{COPY.ALREADY_HAVE}</p>
                <p><strong><Tappable line={PICTURE_HELP.POLICE.lead} /></strong> <Tappable line={PICTURE_HELP.POLICE.rest} /></p>
                <p><Tappable line={PICTURE_HELP.ADVICE} /></p>
                <p><strong>{PICTURE_HELP.YOU.lead}</strong> {PICTURE_HELP.YOU.rest}</p>
                <p><Tappable line={PICTURE_HELP.STAFF} /></p>
                <p><strong>{PICTURE_HELP.SCHOOL.lead}</strong> {PICTURE_HELP.SCHOOL.rest}</p>
                <p><Tappable line={PICTURE_HELP.SAYS_NO} /></p>
              </>}
              <p>
                <a href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">
                  Report Remove
                </a>{" "}
                {COPY.REPORT_REMOVE}{" "}
                <a href="https://takeitdown.ncmec.org/">Take It Down</a>{" "}
                {COPY.TAKE_IT_DOWN}{fixed && ` ${NEW.OWN_COPY}`}
              </p>
              {!pictureHelpHeld() && <p>{PICTURE_HELP.LIMIT}</p>}
            </article>

            {!pictureHelpHeld() && (
              <article id="bullying" className="emergency-card">
                <h3>{BULLYING_HELP.TITLE}</h3>
                <p><strong><Tappable line={BULLYING_HELP.DANGER} /></strong></p>
                <p><Tappable line={BULLYING_HELP.SELF_HARM.ask} /> <a href="#distress">{BULLYING_HELP.SELF_HARM.link}</a></p>
                <p>{BULLYING_HELP.BLACKMAIL.ask} <a href="#child-threatened">{BULLYING_HELP.BLACKMAIL.link}</a></p>
                <p><Tappable line={BULLYING_HELP.YOU} /></p>
                <p><strong><Tappable line={BULLYING_HELP.POLICE.lead} /></strong> <Tappable line={BULLYING_HELP.POLICE.rest} /></p>
                <p><Tappable line={BULLYING_HELP.ADULT} /></p>
                <p>{BULLYING_HELP.CHILD}</p>
                <p><strong>{BULLYING_HELP.SEXUAL.ask}</strong> <a href="#image-shared">{BULLYING_HELP.SEXUAL.link}</a></p>
                <p>{BULLYING_HELP.RECORD}</p>
                <p><Tappable line={BULLYING_HELP.SCHOOL} /></p>
                <p><Tappable line={BULLYING_HELP.TALK} /></p>
                <p><Link href="/guides/cyberbullying">{BULLYING_HELP.GUIDE}</Link></p>
              </article>
            )}

            <article id="grooming" className="emergency-card">
              <h3>Suspected grooming</h3>
              <p>{COPY.GROOMING_WHO}</p>
              {fixed && <>
                <p><strong><Tappable line={NEW.GROOMING_NOW} /></strong></p>
                <p><Tappable line={NEW.ARE_YOU_THE_CHILD} /></p>
              </>}
              {fixed ? <p><strong><Tappable line={NEW.GROOMING_POLICE} /></strong></p> : (
                <p>
                  <strong>If a child is in immediate danger, call <Tel n="999" /> now.</strong>{" "}
                  To report suspected abuse to the police when there is no immediate
                  danger, call <Tel n="101" />.
                </p>
              )}
              <p>
                You can also report to{" "}
                <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a>.{" "}
                {pictureHelpHeld() ? COPY.CEOP_SCOPE : <Tappable line={BULLYING_HELP.CEOP_SCOPE} />}
              </p>
            </article>

            <article id="scam" className="emergency-card">
              <h3>A scam, fraud, or money lost</h3>
              {fixed && <>
                <p><strong><Tappable line={NEW.STILL_HAPPENING} /></strong></p>
                <p>{NEW.SCAM_STOP}</p>
                {/* A neutral name, because it shows in the address bar and the browser history. */}
                <p id="support-options">{NEW.WATCHED}</p>
                <p><Tappable line={NEW.ABUSE_LINES} /></p>
              </>}
              <p>{COPY.SCAM_SCREEN}</p>
              <p>{fixed ? NEW.SCAM_PHONE : COPY.SCAM_PHONE}</p>
              <p>
                <strong>{COPY.SCAM_BANK}</strong>
              </p>
              <p>{COPY.SCAM_RECEIVED}</p>
              <p>
                Then report it:{" "}
                <a href="https://www.reportfraud.police.uk/">
                  Report Fraud (formerly Action Fraud)
                </a>{" "}
                · <Tel n="0300 123 2040" /> (England, Wales, Northern Ireland).{" "}
                {fixed ? <Tappable line={NEW.SCOTLAND} /> : <>In Scotland, report to Police Scotland on <Tel n="101" />.</>}
              </p>
              {fixed && <p><Tappable line={NEW.NI_POLICE} /></p>}
              <p>
                <Link href="/first-hour">What to do in the first hour after a scam</Link>
              </p>
            </article>

            <article id="platform" className="emergency-card">
              <h3>Harmful content or abuse on a platform</h3>
              <p>{pictureHelpHeld() ? COPY.HARM_KINDS : <Tappable line={BULLYING_HELP.HARM_KINDS} />}</p>
              {fixed && <p><Tappable line={NEW.HARM_FIRST} /></p>}
              <p>
                {fixed ? NEW.HARM_OTHER : "Report it to the platform first."} If that doesn&apos;t resolve it,
                use{" "}
                <a href="https://reportharmfulcontent.com/">
                  Report Harmful Content
                </a>{" "}
                for platform-reporting guidance.{" "}
                {pictureHelpHeld() ? "It is not the route for sexual images of under-18s; use the image route above for that." : <Tappable line={PICTURE_HELP.HARM_ROUTE} />}
              </p>
              <p>{COPY.HACKED}</p>
            </article>

            <article id="distress" className={pictureHelpHeld() ? "emergency-card" : `emergency-card ${styles.whole}`}>
              <h3>Your child is distressed, or at risk of self-harm</h3>
              <p>
                <strong>
                  Call <Tel n="999" /> if their life is at risk: a possible overdose, serious
                  self-injury, or you feel unable to keep them from harm.
                </strong>
              </p>
              <p>
                If your child is thinking about hurting themselves or ending their
                life and you can keep them from harm for now, stay with them and
                seek urgent advice today from their GP, out-of-hours service or
                mental health team. If you become unsure you can keep them from
                harm, call <Tel n="999" />.
              </p>
              <p><Tappable line={COPY.CRISIS} /></p>
              <p>
                <a href="https://www.childline.org.uk/">Childline</a> (under-19s):{" "}
                <Tel n="0800 1111" />
              </p>
              <p>
                Shout (24/7 text): <strong><Tappable line={COPY.SHOUT} /></strong>
              </p>
              <p>Samaritans (anyone, 24/7): <Tel n="116 123" /></p>
            </article>

            <article id="school" className="emergency-card">
              <h3>A concern connected to school</h3>
              <p>{pictureHelpHeld() ? "Peer-on-peer abuse, image-sharing among classmates, bullying." : <Tappable line={BULLYING_HELP.SCHOOL_KINDS} />}</p>
              {fixed ? <p><Tappable line={NEW.SCHOOL_POLICE} /></p> : (
                <p>
                  If a child is in immediate danger, call <Tel n="999" />. Report blackmail,
                  sexual pressure or suspected abuse to the police (<Tel n="101" /> when
                  there&apos;s no immediate danger) without waiting for school.
                </p>
              )}
              {!pictureHelpHeld() && <p><Tappable line={PICTURE_HELP.SCHOOL_STAFF} /></p>}
              <p>
                {pictureHelpHeld()
                  ? "If pupils are involved, tell the school's safeguarding or child-protection lead today."
                  : <>{PICTURE_HELP.SCHOOL_CARD.ask} <a href="#image-shared">{PICTURE_HELP.SCHOOL_CARD.link}</a>. <Tappable line={PICTURE_HELP.SCHOOL_CARD.rest} /></>}{" "}
                {fixed ? <Tappable line={NEW.SCHOOL_SERVICES} /> : <>If you need to report a
                child-protection concern, contact local children&apos;s social
                services. In Northern Ireland, contact the Gateway team at your
                local Health and Social Care Trust. Use CEOP for online sexual
                abuse or grooming.</>}
              </p>
            </article>

            <article id="worried" className="emergency-card">
              <h3>Worried about a child in general</h3>
              {fixed && <p><strong><Tappable line={NEW.NIGHT} /></strong></p>}
              <p>
                <a href="https://www.nspcc.org.uk/">
                  NSPCC Helpline
                </a>
                : <Tel n="0808 800 5000" /> (phone Mon–Fri 10am–4pm).
              </p>
              <p>
                The NSPCC receives email at help@nspcc.org.uk from 11am to 4pm
                every day. Email sent outside those hours will not be received.{!fixed && <> If
                a child may be at risk and help can&apos;t wait, contact the police
                or local children&apos;s social services (in Northern Ireland, the
                Gateway team at your Health and Social Care Trust).</>}
              </p>
            </article>

            {/* Not printed: its button and its line about browser history only make sense on a screen, and a sheet at home can be seen. */}
            {/* The id can show in the address bar and the browser history, so it doesn't say what the card is about. */}
            {!homeAbuseHelpHeld() && (
              <article id="more-help" className="emergency-card no-print">
                <h3>{HOME_ABUSE_HELP.TITLE}</h3>
                {/* Stays in view while the card is on screen, so there is always a way out. */}
                <p className={styles.leave}>
                  <LeavePage className="button button-dark">{HOME_ABUSE_HELP.LEAVE}</LeavePage>
                </p>
                <p><strong><Tappable line={HOME_ABUSE_HELP.DANGER.lead} /></strong> {HOME_ABUSE_HELP.DANGER.rest}</p>
                <p>{HOME_ABUSE_HELP.SILENT}</p>
                <p>{HOME_ABUSE_HELP.ADDRESS}</p>
                <p>{HOME_ABUSE_HELP.TRACES}</p>
                {/* Only the sign language site is a link. A tap on 999 would start a voice call, and this is for people who can't make one. */}
                <p>
                  {HOME_ABUSE_HELP.BSL.split("999bsl.co.uk")[0]}<a href={LINKS["999bsl.co.uk"]}>999bsl.co.uk</a>
                  {HOME_ABUSE_HELP.BSL.split("999bsl.co.uk").slice(1).join("999bsl.co.uk")}
                </p>
                <p>{HOME_ABUSE_HELP.RELAY}</p>
                <p>{HOME_ABUSE_HELP.TEXT_999}</p>
                <p>{HOME_ABUSE_HELP.ANY_TIME}</p>
                <ul>
                  {[HOME_ABUSE_HELP.ENGLAND, HOME_ABUSE_HELP.ENGLAND_ANYONE, HOME_ABUSE_HELP.SCOTLAND, HOME_ABUSE_HELP.WALES, HOME_ABUSE_HELP.NI].map((line) => (
                    <li key={line}><Tappable line={line} /></li>
                  ))}
                </ul>
                <p><Tappable line={HOME_ABUSE_HELP.MEN} /></p>
                <p><Tappable line={HOME_ABUSE_HELP.NO_CALL} /></p>
                <p><Tappable line={HOME_ABUSE_HELP.UNDER_18} /></p>
                <p><strong>{HOME_ABUSE_HELP.REGISTER.lead}</strong> {HOME_ABUSE_HELP.REGISTER.rest}</p>
              </article>
            )}
          </div>
        </section>

        <section className="section section-soft no-print">
          <div className="container narrow">
            <h2 className="section-title">There&apos;s nothing to sell you here.</h2>
            <p className="page-lede" style={{ fontSize: 19 }}>
              {COPY.FREE} If something urgent is
              happening, the routes above are the right ones — use them first.
            </p>
            <p>
              When you&apos;re ready, you can read about{" "}
              <Link href="/guides/picture-help">fake pictures or videos of your child</Link>,{" "}
              <Link href="/guides/ai-photo-apps">“nudify” apps</Link> or{" "}
              <Link href="/guides/ai-companions">AI companions</Link>.
            </p>
            <WhatNext page="/emergency" />
          </div>
        </section>
      </main>

      <footer className={`footer ${styles.sources}`}>
        <div className="container footer-grid">
          <p>
            Last checked 3 July 2026 against the National Crime Agency / CEOP,
            Internet Watch Foundation, NSPCC, Childline, Samaritans, Shout,
            Report Fraud, GOV.UK police guidance, and the UK Safer Internet
            Centre. Distress routes (Childline, Shout, Samaritans, NSPCC)
            re-checked 20 November 2026. Scam, image, grooming and harmful
            content cards re-checked 21 December 2026, including Take It Down
            and Report Harmful Content. This is general signposting, not
            professional, legal, clinical, or emergency advice. {brand.name} is
            not an emergency service, safeguarding authority, legal adviser or
            clinical service.
          </p>
          <p className="no-print">
            <Link href="/">Home</Link>
            {" / "}
            <Link href="/privacy">Privacy</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
