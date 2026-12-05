"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { sameVersion } from "../../../content/_schema/catalogue";
import type { Lesson } from "../../../contracts/lesson";
import type { VersionRef } from "../../../contracts/primitives";
import type { Simulation } from "../../../contracts/simulation";
import { AGE_BAND_LABELS, type AgeBand } from "../../../lib/first-phone/choices";
import { memberButton, memberInput } from "../../../lib/member/ui";
import { SimulationPlayer } from "../sim/ui/player";
import { chooseSession, roleOptions } from "./session";

type Session = NonNullable<ReturnType<typeof chooseSession>>;

export function RoleSessionView({ lessons, simulations, missionLesson }: {
  lessons: readonly Lesson[]; simulations: readonly Simulation[]; missionLesson?: VersionRef;
}) {
  const [variant, setVariant] = useState("");
  const [ageBand, setAgeBand] = useState("");
  const [adultLeading, setAdultLeading] = useState(false);
  const [session, setSession] = useState<Session>();
  const heading = useRef<HTMLHeadingElement>(null);
  const focus = useRef(false);
  const id = useId();

  const choice = roleOptions.find((option) => option.variant === variant);
  const needsAge = Boolean(choice && !choice.ageBands.includes(null));
  const younger = choice?.variant === "younger-together";

  function end() {
    focus.current = true;
    setSession(undefined);
    setVariant("");
    setAgeBand("");
    setAdultLeading(false);
  }

  useEffect(() => {
    function restored(event: PageTransitionEvent) {
      if (event.persisted) end();
    }
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);

  useEffect(() => {
    if (!focus.current) return;
    focus.current = false;
    heading.current?.focus();
  }, [session]);

  if (!session) return <section>
    <h2 ref={heading} tabIndex={-1}>Choose a learning session</h2>
    <p>Use fictional examples. Your choices stay on this page until you leave or end the session.</p>
    <form onSubmit={(event) => {
      event.preventDefault();
      const next = chooseSession({ variant, ageBand: needsAge ? ageBand : null, adultLeading }, lessons, simulations);
      if (next) { focus.current = true; setSession(next); }
    }}>
      <p>
        <label htmlFor={`${id}-role`}>Who is taking part?</label><br />
        <select id={`${id}-role`} style={memberInput} value={variant} required onChange={(event) => {
          setVariant(event.target.value); setAgeBand(""); setAdultLeading(false);
        }}>
          <option value="">Choose a role</option>
          {roleOptions.map((item) => <option key={item.variant} value={item.variant}>{item.label}</option>)}
        </select>
      </p>
      {needsAge && <p>
        <label htmlFor={`${id}-age`}>Age band for the activity</label><br />
        <select id={`${id}-age`} style={memberInput} value={ageBand} required onChange={(event) => setAgeBand(event.target.value)}>
          <option value="">Choose an age band</option>
          {(choice?.ageBands ?? []).filter((band): band is AgeBand => band !== null).map((band) =>
            <option key={band} value={band}>{band === "5-10" ? "5 to 10" : AGE_BAND_LABELS[band]}</option>)}
        </select>
      </p>}
      {younger && <p><label>
        <input type="checkbox" checked={adultLeading} required onChange={(event) => setAdultLeading(event.target.checked)} />
        {" "}I’m an adult and will lead the activity.
      </label></p>}
      <button type="submit" className="button" style={memberButton} disabled={!choice || (needsAge && !ageBand) || (younger && !adultLeading)}>
        Start session
      </button>
    </form>
  </section>;

  const { lesson, practice, role } = session;
  return <section>
    <h2 ref={heading} tabIndex={-1}>{role.label}</h2>
    {role.variant === "younger-together" && <p>Read the story aloud together. Take turns suggesting what the pretend club could do.</p>}
    {lesson && <section lang={lesson.content.locale}>
      <h3>{lesson.content.title}</h3>
      {lesson.understand.map((line) => <p key={line}>{line}</p>)}
      {lesson.do.map((line) => <p key={line}>{line}</p>)}
      <p>{lesson.activity}</p>
      <details><summary>Read the feedback</summary><p>{lesson.feedback}</p></details>
      {role.variant === "adult" && missionLesson && sameVersion(lesson.content, missionLesson) &&
        <p><a href="/library/x/academy-missions">Open the related mission</a></p>}
    </section>}
    {practice.length > 0 && <SimulationPlayer options={practice} />}
    {!lesson && practice.length === 0 && <p role="status">There is no example for this role and age band yet.</p>}
    <button type="button" className="button button-secondary" style={memberButton} onClick={end}>End session</button>
  </section>;
}
