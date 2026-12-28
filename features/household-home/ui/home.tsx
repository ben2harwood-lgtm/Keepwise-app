"use client";

import React, { useEffect, useMemo, useState } from "react";
import { sliceReaders } from "../../_shell/generated-state";
import { readAnswers } from "../../../lib/first-phone/browser";
import { EMPTY_PROGRESS, progressFor, todayLocal } from "../../../lib/first-phone/progress";
import { allKeys } from "../../../components/FirstPhoneWalkthrough";
import { answersBelong, readSavedProgress } from "../../../lib/member/first-phone";
import { useMember } from "../../../lib/member/browser";
import { afterSave, type Saving } from "../../../lib/member/saving";
import type { MemberSchema } from "../../../lib/member/types";
import { buildProgramme, type PhoneContext } from "../programme";
import { downloadCalendarReminder } from "../../calendar-reminders/download";
import { startPlan } from "../first-run";
import { toggleGoal } from "../recheck";
import { assignOwner, emptyHome, moveAction, readSlice, setConfirmedBy, setReview, toggleConfirmation, toggleSkipped, type HouseholdHomeState } from "../state";
import { HouseholdHomeView } from "./home-view";
import { fileMessage } from "../../../lib/files/output";
import { approved } from "../../../lib/household/copy";
import { CALENDAR_DONE } from "../../calendar-reminders/ui/button";

const SLICE = "household-home";
const emptyPhone = { choices: null, progress: EMPTY_PROGRESS };

export function HouseholdHome({ baseSchema, facts, consultations }: Pick<PhoneContext, "facts" | "consultations"> & {
  baseSchema: MemberSchema;
}) {
  const schema = useMemo(() => ({ ...baseSchema, sliceReaders }), [baseSchema]);
  const { state, ready, message, update } = useMember(schema);
  const [note, setNote] = useState("");
  const home = state.version === 2 ? readSlice(state.slices[SLICE]) ?? emptyHome() : emptyHome();
  const [phone, setPhone] = useState<Pick<PhoneContext, "choices" | "progress">>(emptyPhone);
  const showPhone = home.event === "first-phone";

  useEffect(() => {
    if (!showPhone) return;
    function load() {
      try {
        const choices = readAnswers();
        const plans = choices && readSavedProgress(allKeys(facts), choices.childPhone).plans;
        // No ticks until an adult has said that these answers are for the child they belong to.
        setPhone({ choices, progress: plans && answersBelong(plans, choices) ? progressFor(plans, choices.childPhone) : EMPTY_PROGRESS });
      } catch {
        setPhone(emptyPhone);
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [showPhone, facts]);

  function change(changeHome: (current: HouseholdHomeState) => HouseholdHomeState): Saving {
    setNote("");
    return update((member) => member.version === 2 ? {
      ...member,
      slices: { ...member.slices, [SLICE]: changeHome(readSlice(member.slices[SLICE]) ?? emptyHome()) },
    } : member);
  }

  const today = todayLocal();
  const programme = buildProgramme(home, { ...(showPhone ? phone : emptyPhone), facts, consultations }, today);
  const visible = programme.actions.flatMap((item) => item.localId ? [item.localId] : []);
  return <HouseholdHomeView
    home={home} programme={programme}
    ready={ready} message={note || message} today={ready ? today : null}
    onEvent={(event) => change((current) => ({ ...current, event }))}
    onFocus={(focus) => change((current) => ({ ...current, focus }))}
    onToggle={(id) => change((current) => toggleConfirmation(current, id, todayLocal()))}
    onSkip={(id) => change((current) => toggleSkipped(current, id))}
    onMove={(id, by) => change((current) => moveAction(current, visible, id, by))}
    onOwner={(id, owner) => change((current) => assignOwner(current, id, owner))}
    onReview={(id, day) => change((current) => setReview(current, id, day))}
    onConfirmedBy={(id, by) => change((current) => setConfirmedBy(current, id, by))}
    onGoal={(goal) => change((current) => toggleGoal(current, goal))}
    onStart={(event, starter, day) => {
      void afterSave(change((current) => startPlan(current, event, starter, day) ?? current), (saved) => {
        if (saved) setNote("Plan started. It is saved in this browser only.");
      });
    }}
    onCalendar={async (day) => {
      try {
        setNote(fileMessage(await downloadCalendarReminder(day, "review"),
          approved("calendar-words") ? CALENDAR_DONE : "Calendar file prepared. Nothing was sent anywhere.", "Could not prepare a calendar file in this browser."));
      } catch {
        setNote("Could not prepare a calendar file in this browser.");
      }
    }}
  />;
}
