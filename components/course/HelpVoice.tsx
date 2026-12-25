"use client";

import { useEffect, useRef, useState } from "react";
import { HelpStrip } from "./help";
import { localVoice } from "./voice";

/**
 * The Help now box that the in-lesson Help link reaches, with "Hear this section" and Pause, Resume and Stop beside
 * the section being read (Astra round 7, finding 21). Speech starts only from a button press, uses an on-device
 * voice, and only cancels a reading this box started.
 */
export function HelpVoice({ id, className, headingClass }: { id?: string; className?: string; headingClass?: string }) {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused" | "failed">("idle");
  const [section, setSection] = useState<number | undefined>(undefined);
  const reading = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance !== "function") return;
    if (![synth.speak, synth.cancel, synth.pause, synth.resume].every((method) => typeof method === "function")) return;
    const check = () => setAvailable(localVoice(synth) !== null);
    check();
    synth.addEventListener?.("voiceschanged", check);
    return () => {
      synth.removeEventListener?.("voiceschanged", check);
      cancel();
    };
  }, []);

  function cancel() {
    if (!reading.current) return;
    reading.current = null;
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    } catch {
      // An unavailable speech engine must not block reading on screen.
    }
  }

  function play(text: string, index: number) {
    cancel();
    const synth = window.speechSynthesis;
    const voice = localVoice(synth);
    setSection(index);
    if (!voice) {
      setAvailable(false);
      setState("failed");
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.95;
      const finish = (result: "idle" | "failed") => {
        if (reading.current !== utterance) return;
        reading.current = null;
        setState(result);
      };
      utterance.onend = () => finish("idle");
      utterance.onerror = () => finish("failed");
      reading.current = utterance;
      setState("playing");
      synth.speak(utterance);
    } catch {
      cancel();
      setState("failed");
    }
  }

  function togglePause() {
    if (!reading.current) return;
    try {
      if (state === "paused") window.speechSynthesis.resume();
      else window.speechSynthesis.pause();
      setState(state === "paused" ? "playing" : "paused");
    } catch {
      cancel();
      setState("failed");
    }
  }

  function stop() {
    cancel();
    setState("idle");
  }

  const active = state === "playing" || state === "paused";
  return (
    <>
      <HelpStrip id={id} className={className} headingClass={headingClass} brief
        onHear={available ? play : undefined}
        activeSection={active || state === "failed" ? section : undefined}
        controls={state === "failed"
          ? <span role="status"> Voice unavailable. You can keep reading on screen.</span>
          : <>
            {" "}
            <button type="button" onClick={togglePause}>{state === "paused" ? "Resume" : "Pause"}</button>{" "}
            <button type="button" onClick={stop}>Stop</button>
          </>} />
    </>
  );
}
