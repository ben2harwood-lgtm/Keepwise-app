"use client";
import React from "react";
import { Numbers } from "./safety/Dial";
import { useMember } from "../lib/member/browser";
import { urgentLine } from "../lib/safety/line-fixes";
import type { Conversation, MemberSchema } from "../lib/member/types";

export function MemberPractice({ conversation, schema }: { conversation: Conversation; schema: MemberSchema }) {
  const { state, ready, update, message } = useMember(schema);
  const selected = state.practice[conversation.id];
  return <MemberPracticeView conversation={conversation} selected={selected} ready={ready} message={message}
    onChoose={(branch) => update((current) => ({ ...current, practice: { ...current.practice, [conversation.id]: branch } }))} />;
}
/** On every conversation, before and after an opening is chosen: a pretend one can turn into a real disclosure. */
function IfItBecomesReal() {
  return <section><h2>If it turns out to be real</h2>
    <p><strong>{urgentLine()}</strong></p>
    <p>If your child tells you something worrying, stop practising and listen. Tell them you’re glad they told you. Don’t promise to keep it secret, and don’t press them for details.</p>
    <p><Numbers>If anyone is in immediate danger or someone is threatening violence, call 999 now. Also call 999 now if a serious crime is happening or has just happened. If you suspect abuse, blackmail or sexual pressure and it’s not an emergency, call the police on 101 now. In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101. Don’t wait for the school. For suspected online child sexual abuse or grooming, you can also <a href="https://www.ceop.police.uk/ceop-reporting/">report to CEOP</a>.</Numbers></p>
    <p>If your child is frightened of someone at home or school, find another trusted adult together. Don’t tell the person they fear.</p>
    <p>Don’t open, save, screenshot, copy, download or forward a nude or sexual image or video of an under-18, and don’t ask a child to show or resend it.</p>
    <p>Under-19s can call Childline free, any time, on <a href="tel:08001111">0800 1111</a>. Adults can call the NSPCC on <a href="tel:08088005000">0808 800 5000</a>, 10am to 4pm, Monday to Friday. Don’t wait for a helpline to open if a child may be unsafe.</p>
    <p><a href="/emergency">Get official help, including for a sexual picture or a child who may hurt themselves</a></p>
  </section>;
}
export function MemberPracticeView({ conversation, selected, ready = true, message = "", onChoose }: {
  conversation: Conversation; selected?: string; ready?: boolean; message?: string; onChoose: (branch: string) => void;
}) {
  const branch = selected === undefined ? null : conversation.choices[Number(selected)];
  return <>
    <p>Fictional practice for an adult. There is no score or single right opening.</p>
    <p>{conversation.situation}</p>
    <fieldset disabled={!ready} style={{ minWidth: 0 }}><legend>Choose an opening to explore</legend>
      {conversation.choices.map((choice, index) => <label key={index} style={{ display: "block", padding: "1rem 0" }}>
        <input type="radio" name="opening" checked={selected === String(index)} onChange={() => onChoose(String(index))} /> {choice.opening}
      </label>)}
    </fieldset>
    {branch && <section aria-live="polite"><h2>A fictional reply</h2><p>{branch.reply}</p><h3>Why this opening may help</h3><p>{branch.why}</p>
      <h3>A possible next line</h3><p>{branch.followUp}</p><h3>Try next</h3><p>{conversation.nextStep}</p></section>}
    <IfItBecomesReal />
    <p role="status">{message}</p>
    <p>Prepared 12 November 2026.</p>
    <p><a href="/library/practice">Choose another situation</a> · <a href="/library/household#keep-a-copy">Download or restore your choices</a></p>
  </>;
}
