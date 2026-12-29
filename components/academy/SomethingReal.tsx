import React from "react";
import { Numbers } from "../safety/Dial";
import styles from "./academy.module.css";

/**
 * What an adult says and does if a child tells them something worrying. The same words on every academy page. They
 * came from the course (components/course/help.tsx). Three lines changed here on 29 December 2026 after the academy's
 * own outside check, and the Northern Ireland number was added. 999 comes first, and each line is its own paragraph.
 */
const FIRST = [
  "If anyone is in immediate danger or someone is threatening violence, call 999 now. Call 999 now if there may have been an overdose or serious self-injury, or if you can’t keep them from harm.",
  "If none of those emergencies applies, but they need urgent mental health help and you can keep them from harm for now, stay with them and get urgent advice today. For urgent mental health help in England, Scotland or Wales, call 111 and choose the mental health option. In Northern Ireland, call Lifeline on 0808 808 8000.",
] as const;
const SAY = "Thank you for telling me. I’m listening. You did the right thing. If someone has hurt you, it isn’t your fault.";
const STEPS = [
  "Let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger. Don’t investigate or confront anyone, and don’t promise to keep it secret. Tell them who you’ll tell and what happens next.",
  "Don’t open, view, ask to see, save, screenshot, copy, download or forward any pictures or videos that are, or might be, intimate or sexual.",
  "If they’re frightened of you, or of someone at home or school, help them reach another adult they trust, or Childline. Don’t tell the person they fear.",
  "If a child may be unsafe, don’t wait for a helpline to open. Call the police on 101, or contact children’s social services where the child lives. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Gateway team in office hours, and the Regional Emergency Social Work Service on 0800 197 9995 at other times.",
  "In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101.",
  "For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm.",
  "Children and young people under 19 can call Childline free, any time, on 0800 1111.",
  "If they’re 18, they can still call Childline until their 19th birthday. If the person telling you is 18 or over, you suspect abuse, exploitation or neglect, and it isn’t an emergency, help them call the police on 101 or contact the council’s adult social care team. In Scotland, that’s the council’s social work service. In Northern Ireland, that’s the Adult Protection Gateway Service at the local Health and Social Care Trust. Don’t involve anyone who may be harming them.",
  "Afterwards, write down what they said, in their words, and when. Keep the note private and somewhere anyone who may be harming them can’t find it. Don’t use a shared device or account, or the family sheet.",
] as const;

/** The signed line stays in view. The rest opens on a tap, so a young child doesn't read the adult's job as theirs. */
export function SomethingReal() {
  const line = { margin: "var(--kw-space-3) 0 0" };
  return <div id="if-something-real" tabIndex={-1} style={{ marginTop: "var(--kw-space-5)" }}>
    <p style={{ margin: 0 }}><strong>If anyone is in immediate danger or someone is threatening violence, call 999 now.</strong></p>
    <details className={styles.help} data-print-open>
      <summary>For the adult: what to do if a child tells you something worrying</summary>
      {FIRST.map((text, index) => <p key={text} style={line}>{index === 0 ? <strong>{text}</strong> : <Numbers>{text}</Numbers>}</p>)}
      <p style={line}>Stop the activity and say: “{SAY}”</p>
      {STEPS.map((text) => <p key={text} style={line}><Numbers>{text}</Numbers></p>)}
      <p style={line}><a href="/emergency">See what to do next</a>.</p>
    </details>
  </div>;
}
