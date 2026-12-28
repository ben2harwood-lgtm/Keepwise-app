"use client";

import { useMemo, useState } from "react";
import { BedtimeAgreement } from "./BedtimeAgreement";
import styles from "./BedtimeAgreement.module.css";
import { printPage } from "../lib/files/output";
import { PrintLabel } from "@/components/files/PrintLabel";

/**
 * Family AI Safety Agreement builder (spec §7.10 and Phase 3 tools spec).
 * Choose age band → tick suggested clauses → edit the wording → add your own
 * household rule → print to PDF.
 *
 * GUARDRAIL: stores NOTHING about the child. Entirely client-side, with no network
 * calls and no browser storage. State lives in memory only; "Print" uses the
 * browser's own print-to-PDF.
 */

type Band = "5-10" | "11-12" | "13-14" | "15-16" | "17-18";
const BANDS: Band[] = ["5-10", "11-12", "13-14", "15-16", "17-18"];
const ALL: Band[] = BANDS;

interface Clause {
  id: string;
  text: string;
  /** Bands for which this clause is suggested (pre-ticked). */
  bands: Band[];
}

const CLAUSES: Clause[] = [
  {
    id: "private-stays-private",
    text: "Private information stays out of AI tools unless a parent or carer has checked the purpose, settings and need.",
    bands: ALL,
  },
  {
    id: "private-examples",
    text: "Private information includes names, school, location, routines, contact details, account details, health, family conflict, private images, voice, messages, schoolwork and live-incident details.",
    bands: ALL,
  },
  {
    id: "tool-not-person",
    text: "AI is a tool, not a person: it is not a private friend, therapist, judge or secret-keeper.",
    bands: ALL,
  },
  {
    id: "trusted-people",
    text: "Worries, secrets, threats or upsetting content move to trusted people, not into a private chatbot.",
    bands: ALL,
  },
  {
    id: "co-use",
    text: "AI tools are used with a parent or carer, or after asking first, and we try new tools together before using them alone.",
    bands: ["5-10"],
  },
  {
    id: "co-set",
    text: "New AI tools get a quick chat before use, so we can agree what they are for, what stays private and when to ask for help.",
    bands: ["11-12", "13-14"],
  },
  {
    id: "consult",
    text: "For new AI tools, we check purpose, privacy settings, school rules and any wellbeing concerns before making them part of normal use.",
    bands: ["15-16", "17-18"],
  },
  {
    id: "verify-before-trust",
    text: "Before believing, sharing, buying, submitting or acting on AI output, we check who says it, what evidence there is, how current it is and what happens if it is wrong.",
    bands: ALL,
  },
  {
    id: "schoolwork",
    text: "School policy comes first: try first, ask before assessed work, check sources and do not submit hidden AI-authored work as your own.",
    bands: ["11-12", "13-14", "15-16", "17-18"],
  },
  {
    id: "generated-media",
    text: "Convincing images, audio, screenshots and videos still need source and context checks before we share or act on them.",
    bands: ALL,
  },
  {
    id: "image-risk",
    text: "For suspected nude or sexual images of under-18s: do not save, screenshot, copy, download, forward or ask anyone to resend; use the routing card instead.",
    bands: ["11-12", "13-14", "15-16", "17-18"],
  },
  {
    id: "contact-pressure",
    text: "Unknown person plus secrecy, pressure, gifts, platform switching, threats or sexualised contact means stop and show a trusted adult.",
    bands: ALL,
  },
  {
    id: "scams-money",
    text: "Codes, logins, money, gift cards, crypto, payment links and urgent help requests are ask-first and checked through another route before anyone acts.",
    bands: ["11-12", "13-14", "15-16", "17-18"],
  },
  {
    id: "review",
    text: "We review this agreement after new tools, school-policy changes or a Stay Current update.",
    bands: ALL,
  },
];

function defaultsFor(band: Band): Record<string, boolean> {
  return Object.fromEntries(CLAUSES.map((c) => [c.id, c.bands.includes(band)]));
}

interface CustomClause {
  id: string;
  text: string;
}

type AgreementMode = "ai" | "shorts" | "bedtime";

export function FamilyAgreementScreen({ initialMode = "ai", preview = true }: {
  initialMode?: AgreementMode; preview?: boolean;
}) {
  return <main className={styles.screen}>
    <section className="page-hero no-print">
      <div className="container narrow">
        <p className="eyebrow"><a href="/library">Library</a> &nbsp;/&nbsp; Family Agreement</p>
        <h1 className="page-title">Our Family Agreement.</h1>
        <p className="page-lede">
          {preview ? "Choose AI safety, Shorts or school-night rest." : "Choose Shorts or school-night rest."}
          {" "}Agree one practical change together and print a plan to review.
          Do not enter names, schools, account handles or details of anything
          already happening. Nothing you type is saved or sent.
        </p>
      </div>
    </section>
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="container"><FamilyAgreementBuilder initialMode={initialMode} preview={preview} /></div>
    </section>
  </main>;
}

export function FamilyAgreementBuilder({ initialMode = "ai", preview = true }: {
  initialMode?: AgreementMode; preview?: boolean;
} = {}) {
  const [mode, setMode] = useState(initialMode);
  // Entry eligibility constrains rendering too, even if a stale/forged selection requests AI.
  const activeMode = !preview && mode === "ai" ? "shorts" : mode;
  return <div className={styles.builder}>
    <div className="form-row no-print">
      <label htmlFor="fa-mode">Choose an agreement</label>
      <select id="fa-mode" value={activeMode} onChange={(e) => {
        const next = e.target.value;
        if (next === "shorts" || next === "bedtime" || (preview && next === "ai")) setMode(next);
      }}>
        {preview && <option value="ai">Family AI safety</option>}
        <option value="shorts">Shorts and evenings</option>
        <option value="bedtime">School-night rest</option>
      </select>
      <p className="fine">Use fictional examples together. Choices last only while this screen is open. Switching agreement clears its entries.</p>
    </div>
    {activeMode === "ai" ? <AIAgreement /> : <BedtimeAgreement key={activeMode} journey={activeMode} preview={preview} />}
  </div>;
}

function AIAgreement() {
  const [band, setBand] = useState<Band>("13-14");
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    defaultsFor("13-14"),
  );
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<CustomClause[]>([]);
  const [reviewDate, setReviewDate] = useState("in 6 months");
  const [customSeed, setCustomSeed] = useState(0);

  function pickBand(next: Band) {
    setBand(next);
    setChecked(defaultsFor(next));
  }

  const textFor = (c: Clause) => edits[c.id] ?? c.text;

  const selected = useMemo(() => {
    const base = CLAUSES.filter((c) => checked[c.id]).map((c) => textFor(c));
    const extra = custom.map((c) => c.text).filter((t) => t.trim().length > 0);
    return [...base, ...extra];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked, edits, custom]);

  function print() {
    if (typeof window !== "undefined") void printPage();
  }

  return (
    <div className="two-col" style={{ alignItems: "start" }}>
      {/* ---------- Controls (not printed) ---------- */}
      <div className="no-print">
        <div className="form-row">
          <label htmlFor="fa-band">Child&apos;s age band</label>
          <select
            id="fa-band"
            value={band}
            onChange={(e) => pickBand(e.target.value as Band)}
          >
            {BANDS.map((b) => (
              <option key={b} value={b}>
                Ages {b}
              </option>
            ))}
          </select>
        </div>

        <p className="fine" style={{ margin: "20px 0 10px" }}>
          Tick the clauses that fit your household, edit the wording, and add your
          own household rule. Do not enter names, schools, account handles or
          details of anything already happening. Nothing here is saved or sent.
        </p>

        <div className="action-list">
          {CLAUSES.map((c) => (
            <div className="action-item" key={c.id} style={{ gridTemplateColumns: "28px 1fr" }}>
              <div>
                <input
                  type="checkbox"
                  aria-label={`Include clause: ${c.text.slice(0, 40)}`}
                  checked={!!checked[c.id]}
                  onChange={(e) =>
                    setChecked((s) => ({ ...s, [c.id]: e.target.checked }))
                  }
                  style={{ width: "auto", marginTop: 4 }}
                />
              </div>
              <div>
                <textarea
                  aria-label={`Edit clause: ${c.text.slice(0, 40)}`}
                  rows={2}
                  value={textFor(c)}
                  disabled={!checked[c.id]}
                  onChange={(e) =>
                    setEdits((s) => ({ ...s, [c.id]: e.target.value }))
                  }
                  style={{ opacity: checked[c.id] ? 1 : 0.5 }}
                />
              </div>
            </div>
          ))}
        </div>

        {custom.map((c, i) => (
          <div className="form-row" key={c.id}>
            <label htmlFor={`fa-rule-${c.id}`}>Your own rule {i + 1}</label>
            <textarea
              id={`fa-rule-${c.id}`}
              rows={2}
              value={c.text}
              placeholder="Add a household rule, not names, schools or incident details."
              onChange={(e) =>
                setCustom((list) =>
                  list.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x)),
                )
              }
            />
          </div>
        ))}

        <div style={{ display: "flex", gap: 12, marginTop: 20, flexWrap: "wrap" }}>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setCustom((l) => [...l, { id: `custom-${customSeed}`, text: "" }]);
              setCustomSeed((n) => n + 1);
            }}
          >
            Add your own rule
          </button>
          <button type="button" className="button button-primary" data-kw-print onClick={print}>
            <PrintLabel>Print / save as PDF</PrintLabel>
          </button>
        </div>

        <div className="form-row" style={{ marginTop: 20 }}>
          <label htmlFor="fa-review">We&apos;ll review it again…</label>
          <input
            id="fa-review"
            value={reviewDate}
            onChange={(e) => setReviewDate(e.target.value)}
          />
        </div>
      </div>

      {/* ---------- Printable agreement ---------- */}
      <div className="agreement-sheet card">
        <p className="eyebrow">Our Family AI Safety Agreement</p>
        <p className="fine">
          A starting point to adapt together. Change anything that doesn&apos;t fit your family.
          We&apos;ll review it again {reviewDate}.
        </p>
        {selected.length === 0 ? (
          <p className="fine">Tick a clause to start building your agreement.</p>
        ) : (
          <ol style={{ paddingLeft: 22, marginTop: 18 }}>
            {selected.map((text, i) => (
              <li key={i} style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
                {text}
              </li>
            ))}
          </ol>
        )}
        <div style={{ marginTop: 32, color: "var(--muted)" }}>
          <p style={{ margin: "0 0 18px" }}>
            Signed: ______________________ (young person)
          </p>
          <p style={{ margin: 0 }}>
            ______________________ (parent / carer)
          </p>
        </div>
        <p className="fine" style={{ marginTop: 24 }}>
          This agreement is an education and planning tool. It does not assess a
          child, judge a live situation, monitor anyone or guarantee outcomes. If
          something is happening now, stop using the tool and use the emergency
          signpost.
        </p>
      </div>
    </div>
  );
}
