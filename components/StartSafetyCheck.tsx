"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { brand } from "@/lib/brand";
import { track } from "@/lib/events";

const ageBands = ["5-10", "11-12", "13-14", "15-16", "17-18"] as const;

const startingPoints = [
  {
    id: "first_phone",
    title: "First phone or new device",
    copy: "You want the first settings, rules and conversations in the right order.",
  },
  {
    id: "social_apps",
    title: "Social apps and group chats",
    copy: "You want privacy, contact and location checks without turning it into surveillance.",
  },
  {
    id: "ai_homework",
    title: "AI homework and fake media",
    copy: "You want sensible home rules for AI tools, sources, images and schoolwork.",
  },
  {
    id: "privacy_reset",
    title: "Privacy and location reset",
    copy: "You want a calm check of who can find, message, tag or locate them.",
  },
  {
    id: "guided_setup",
    title: "Whole-household setup",
    copy: "You want one plan that covers several children, devices or apps in one go.",
  },
  {
    id: "active_concern",
    title: "Something may be happening now",
    copy: "Use the emergency signpost first. This flow is prevention planning, not incident handling.",
  },
] as const;

const tools = [
  { id: "phone", label: "Phone or tablet" },
  { id: "gaming", label: "Gaming or voice chat" },
  { id: "social", label: "Social apps" },
  { id: "ai_tools", label: "AI tools" },
  { id: "video", label: "Video or livestreaming" },
  { id: "sleep", label: "Sleep and overnight use" },
  { id: "family_rules", label: "Family rules" },
  { id: "education_rules", label: "Homework expectations" },
] as const;

type AgeBand = (typeof ageBands)[number];
type StartingPoint = (typeof startingPoints)[number]["id"];
type ToolId = (typeof tools)[number]["id"];

export function StartSafetyCheck() {
  const [step, setStep] = useState(0);
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [startingPoint, setStartingPoint] = useState<StartingPoint | null>(null);
  const [selectedTools, setSelectedTools] = useState<ToolId[]>([]);

  useEffect(() => {
    void track({ type: "intake_data_boundary_view" });
    void track({ type: "what_we_ask_view" });
  }, []);

  useEffect(() => {
    if (step === 3) {
      void track({
        type: "plan_recommendation_view",
        props: {
          ageBand,
          startingPoint,
          selectedTools,
        },
      });
    }
  }, [ageBand, selectedTools, startingPoint, step]);

  const isActiveConcern = startingPoint === "active_concern";
  const isWiderScope =
    startingPoint === "guided_setup" || selectedTools.length >= 5;
  const recommendation = useMemo(() => {
    if (isActiveConcern) {
      return {
        label: "Use the free emergency signpost first",
        body: `${brand.name} is not incident handling. If something is happening now, start with the route that fits the situation, then come back to planning when the urgent step is handled.`,
        primaryHref: "/emergency",
        primaryLabel: "Open emergency signpost",
        event: "emergency_signpost_click" as const,
      };
    }

    if (isWiderScope) {
      return {
        label: "Start with the Household System",
        body: "With several devices, apps or children in scope, the Household System still covers you: your plan and first actions, your guidance library and plan hub — instant access — plus the Family Agreement builder, platform guides and your first year of updates.",
        primaryHref: "/checkout/system",
        primaryLabel: "Start Household System checkout",
        event: "plan_select_household" as const,
      };
    }

    return {
      label: "Start with the Household System",
      body: "The Household System gives you your plan and first actions, your guidance library and plan hub — instant access — plus the Family Agreement builder, platform guides and your first year of updates.",
      primaryHref: "/checkout/system",
      primaryLabel: "Start Household System checkout",
      event: "plan_select_household" as const,
    };
  }, [isActiveConcern, isWiderScope]);

  function start() {
    void track({ type: "start_safety_check_click" });
    void track({ type: "intake_start" });
    setStep(1);
  }

  function next() {
    void track({ type: "intake_step_complete", props: { step } });
    setStep((s) => s + 1);
  }

  function toggleTool(id: ToolId) {
    setSelectedTools((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <div className="safety-check">
      <div className="safety-check__meta">
        <span className={`step-dot ${step >= 0 ? "is-active" : ""}`}>1</span>
        <span className={`step-dot ${step >= 1 ? "is-active" : ""}`}>2</span>
        <span className={`step-dot ${step >= 2 ? "is-active" : ""}`}>3</span>
        <span className={`step-dot ${step >= 3 ? "is-active" : ""}`}>4</span>
      </div>

      {step === 0 && (
        <section className="card safety-check__panel">
          <p className="eyebrow">Before you start</p>
          <h2>What we ask, and what we never ask.</h2>
          <div className="boundary-grid boundary-grid--compact">
            <div>
              <h3>We ask</h3>
              <p>
                Age band, broad devices, platforms and the household priority you
                want to plan around.
              </p>
            </div>
            <div>
              <h3>We never ask</h3>
              <p>
                Child names, school, photos, screenshots, messages, account
                passwords or incident details.
              </p>
            </div>
          </div>
          <div className="notice-panel">
            <strong>Current concern?</strong>
            <span>
              If something is happening now, use the free emergency signpost
              first. This check is for prevention planning.
            </span>
            <Link
              href="/emergency"
              onClick={() => void track({ type: "emergency_signpost_click" })}
            >
              Open signpost
            </Link>
          </div>
          <button className="button button-primary" type="button" onClick={start}>
            Continue to safety check
          </button>
        </section>
      )}

      {step === 1 && (
        <section className="card safety-check__panel">
          <p className="eyebrow">Age band</p>
          <h2>Which age band are you planning around first?</h2>
          <div className="choice-grid choice-grid--small">
            {ageBands.map((band) => (
              <button
                key={band}
                type="button"
                className={`choice-card ${ageBand === band ? "is-selected" : ""}`}
                aria-pressed={ageBand === band}
                onClick={() => setAgeBand(band)}
              >
                <strong>{band}</strong>
                <span>years</span>
              </button>
            ))}
          </div>
          <button
            className="button button-primary"
            type="button"
            disabled={!ageBand}
            onClick={next}
          >
            Continue
          </button>
        </section>
      )}

      {step === 2 && (
        <section className="card safety-check__panel">
          <p className="eyebrow">Starting point</p>
          <h2>What are you trying to sort first?</h2>
          <div className="choice-grid">
            {startingPoints.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`choice-card ${
                  startingPoint === item.id ? "is-selected" : ""
                }`}
                aria-pressed={startingPoint === item.id}
                onClick={() => setStartingPoint(item.id)}
              >
                <strong>{item.title}</strong>
                <span>{item.copy}</span>
              </button>
            ))}
          </div>
          {isActiveConcern && (
            <div className="route-panel">
              <strong>Pause the buying journey.</strong>
              <span>
                If there is pressure, blackmail, image-sharing, grooming, self-harm
                risk or immediate danger, use the signpost route before buying
                planning help.
              </span>
              <Link
                href="/emergency"
                onClick={() => void track({ type: "emergency_signpost_click" })}
              >
                Open emergency signpost
              </Link>
            </div>
          )}
          <button
            className="button button-primary"
            type="button"
            disabled={!startingPoint}
            onClick={next}
          >
            Continue
          </button>
        </section>
      )}

      {step === 3 && (
        <section className="card safety-check__panel">
          <p className="eyebrow">Scope</p>
          <h2>Which areas should the plan account for?</h2>
          <div className="choice-grid choice-grid--small">
            {tools.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`choice-card ${
                  selectedTools.includes(item.id) ? "is-selected" : ""
                }`}
                aria-pressed={selectedTools.includes(item.id)}
                onClick={() => toggleTool(item.id)}
              >
                <strong>{item.label}</strong>
              </button>
            ))}
          </div>
          <button
            className="button button-primary"
            type="button"
            disabled={selectedTools.length === 0}
            onClick={next}
          >
            See the best next step
          </button>
        </section>
      )}

      {step === 4 && (
        <section className="card safety-check__panel">
          <p className="eyebrow">Recommended next step</p>
          <h2>{recommendation.label}</h2>
          <p>{recommendation.body}</p>
          <div className="summary-list">
            <span>Age band: {ageBand}</span>
            <span>
              Scope: {selectedTools.length} area
              {selectedTools.length === 1 ? "" : "s"} selected
            </span>
          </div>
          <p className="fine">
            No payment has been taken and nothing child-identifiable has been
            collected in this check.
          </p>
          <p style={{ marginTop: 22 }}>
            <Link
              className="button button-primary"
              href={recommendation.primaryHref}
              data-kw-buy={recommendation.primaryHref.startsWith("/checkout") ? "" : undefined}
              onClick={() => void track({ type: recommendation.event })}
            >
              {recommendation.primaryLabel}
            </Link>{" "}
            {!isActiveConcern && (
              <Link className="button button-secondary" href="/sample">
                Preview plan and tools
              </Link>
            )}
          </p>
        </section>
      )}
    </div>
  );
}
